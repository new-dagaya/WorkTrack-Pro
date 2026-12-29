import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_APP_DIR = path.join(ROOT, 'android', 'app');
const MAIN_DIR = path.join(ANDROID_APP_DIR, 'src', 'main');
const JAVA_PKG_DIR = path.join(MAIN_DIR, 'java', 'com', 'worktrack', 'app');
const RES_XML_DIR = path.join(MAIN_DIR, 'res', 'xml');
const MANIFEST_PATH = path.join(MAIN_DIR, 'AndroidManifest.xml');
const FILE_PATHS_XML = path.join(RES_XML_DIR, 'file_paths.xml');
const MAIN_ACTIVITY_JAVA = path.join(JAVA_PKG_DIR, 'MainActivity.java');
const PLUGIN_JAVA = path.join(JAVA_PKG_DIR, 'ApkUpdaterPlugin.java');
const BUILD_GRADLE = path.join(ANDROID_APP_DIR, 'build.gradle');
const BUILD_GRADLE_KTS = path.join(ANDROID_APP_DIR, 'build.gradle.kts');

const APP_VERSION = String(process.env.APP_VERSION || process.env.VITE_APP_VERSION || '1.0.0')
  .trim()
  .replace(/^v/i, '');
const APP_VERSION_CODE = Math.max(
  1,
  parseInt(String(process.env.APP_VERSION_CODE || '1').trim(), 10) || 1
);

const APK_UPDATER_PLUGIN_SOURCE = `package com.worktrack.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {
    private static final String UPDATES_DIR_NAME = "updates";
    private static final String UPDATE_APK_NAME = "WorkTrack-update.apk";
    private static final int MAX_REDIRECTS = 10;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 60000;

    private static volatile boolean awaitingPostInstallCleanup = false;
    private static volatile long installerLaunchedAtMs = 0L;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    public static int cleanupCachedApks(Context context) {
        if (context == null) return 0;
        int deleted = 0;
        try {
            File updatesDir = new File(context.getCacheDir(), UPDATES_DIR_NAME);
            if (!updatesDir.exists() || !updatesDir.isDirectory()) {
                return 0;
            }
            File[] files = updatesDir.listFiles();
            if (files != null) {
                for (File file : files) {
                    if (file.isFile() && file.getName().toLowerCase().endsWith(".apk")) {
                        if (file.delete()) {
                            deleted++;
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // Cleanup is best-effort
        }
        return deleted;
    }

    public static void cleanupIfReturningFromInstaller(Context context) {
        if (!awaitingPostInstallCleanup) return;
        long elapsed = System.currentTimeMillis() - installerLaunchedAtMs;
        if (elapsed > 1200L) {
            awaitingPostInstallCleanup = false;
            installerLaunchedAtMs = 0L;
            cleanupCachedApks(context);
        }
    }

    @PluginMethod
    public void cleanupApks(PluginCall call) {
        int deleted = cleanupCachedApks(getContext());
        JSObject ret = new JSObject();
        ret.put("deletedCount", deleted);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String downloadUrl = call.getString("url");
        if (downloadUrl == null || downloadUrl.trim().isEmpty()) {
            call.reject("A valid APK download URL is required.");
            return;
        }
        final String cleanUrl = downloadUrl.trim();
        if (!cleanUrl.startsWith("https://") && !cleanUrl.startsWith("http://")) {
            call.reject("Download URL must use http or https.");
            return;
        }

        Context context = getContext();
        if (context == null) {
            call.reject("Android context is unavailable.");
            return;
        }

        // Check Android 8+ "Install unknown apps" permission
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!context.getPackageManager().canRequestPackageInstalls()) {
                try {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(permIntent);
                } catch (Exception ex) {
                    call.reject("Unable to open Install Unknown Apps settings: " + ex.getMessage());
                    return;
                }

                JSObject ret = new JSObject();
                ret.put("status", "permission_required");
                ret.put(
                    "message",
                    "Please enable 'Install unknown apps' for WorkTrack, then return and tap Download & Install Update again."
                );
                call.resolve(ret);
                return;
            }
        }

        executor.execute(() -> performDownloadAndInstall(context, cleanUrl, call));
    }

    private void performDownloadAndInstall(Context context, String initialUrl, PluginCall call) {
        HttpURLConnection connection = null;
        InputStream input = null;
        FileOutputStream output = null;
        File apkFile = null;

        try {
            cleanupCachedApks(context);

            File updatesDir = new File(context.getCacheDir(), UPDATES_DIR_NAME);
            if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                call.reject("Could not create update cache directory.");
                return;
            }

            apkFile = new File(updatesDir, UPDATE_APK_NAME);

            String currentUrl = initialUrl;
            int redirectCount = 0;

            while (true) {
                if (redirectCount > MAX_REDIRECTS) {
                    throw new IOException("Too many redirects while downloading APK.");
                }

                URL url = new URL(currentUrl);
                connection = (HttpURLConnection) url.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                connection.setReadTimeout(READ_TIMEOUT_MS);
                connection.setRequestProperty("User-Agent", "WorkTrack-Android-Updater");
                connection.setRequestProperty("Accept", "application/octet-stream, */*");
                connection.connect();

                int statusCode = connection.getResponseCode();
                if (
                    statusCode == HttpURLConnection.HTTP_MOVED_PERM ||
                    statusCode == HttpURLConnection.HTTP_MOVED_TEMP ||
                    statusCode == HttpURLConnection.HTTP_SEE_OTHER ||
                    statusCode == 307 ||
                    statusCode == 308
                ) {
                    String location = connection.getHeaderField("Location");
                    connection.disconnect();
                    if (location == null || location.trim().isEmpty()) {
                        throw new IOException("Redirect response missing Location header.");
                    }
                    URL resolved = new URL(url, location);
                    currentUrl = resolved.toString();
                    redirectCount++;
                    continue;
                }

                if (statusCode < 200 || statusCode >= 300) {
                    throw new IOException("Download failed with HTTP " + statusCode);
                }
                break;
            }

            long totalBytes = connection.getContentLengthLong();
            if (totalBytes <= 0) {
                String contentLen = connection.getHeaderField("Content-Length");
                if (contentLen != null) {
                    try {
                        totalBytes = Long.parseLong(contentLen.trim());
                    } catch (NumberFormatException ignored) {
                        totalBytes = -1;
                    }
                }
            }

            input = new BufferedInputStream(connection.getInputStream());
            output = new FileOutputStream(apkFile);

            byte[] buffer = new byte[8192];
            long downloaded = 0;
            int bytesRead;
            int lastPercent = -1;
            long lastNotifyTime = 0L;

            emitProgress(0, 0, Math.max(0, totalBytes));

            while ((bytesRead = input.read(buffer)) != -1) {
                output.write(buffer, 0, bytesRead);
                downloaded += bytesRead;

                long now = System.currentTimeMillis();
                int percent = totalBytes > 0
                    ? (int) Math.min(100, Math.round((downloaded * 100.0) / totalBytes))
                    : 0;

                if (percent != lastPercent && (now - lastNotifyTime >= 100L || percent == 100)) {
                    lastPercent = percent;
                    lastNotifyTime = now;
                    emitProgress(percent, downloaded, Math.max(0, totalBytes));
                }
            }

            output.flush();
            output.close();
            output = null;
            input.close();
            input = null;
            connection.disconnect();
            connection = null;

            emitProgress(100, downloaded, Math.max(downloaded, totalBytes));

            Uri apkUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                apkFile
            );

            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

            awaitingPostInstallCleanup = true;
            installerLaunchedAtMs = System.currentTimeMillis();
            context.startActivity(installIntent);

            JSObject ret = new JSObject();
            ret.put("status", "installing");
            ret.put("message", "Download complete. Launching Android package installer...");
            call.resolve(ret);
        } catch (Exception ex) {
            if (apkFile != null && apkFile.exists()) {
                apkFile.delete();
            }
            awaitingPostInstallCleanup = false;
            installerLaunchedAtMs = 0L;
            call.reject("Update download failed: " + ex.getMessage());
        } finally {
            try {
                if (output != null) output.close();
            } catch (IOException ignored) {}
            try {
                if (input != null) input.close();
            } catch (IOException ignored) {}
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private void emitProgress(int percent, long bytesDownloaded, long totalBytes) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("bytesDownloaded", bytesDownloaded);
        data.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", data);
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        executor.shutdownNow();
    }
}
`;

const MAIN_ACTIVITY_SOURCE = `package com.worktrack.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        ApkUpdaterPlugin.cleanupCachedApks(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        ApkUpdaterPlugin.cleanupIfReturningFromInstaller(this);
    }
}
`;

function ensureFilePathsXml() {
  fs.mkdirSync(RES_XML_DIR, { recursive: true });
  const cacheEntry = '    <cache-path name="apk_updates" path="updates/" />';

  if (fs.existsSync(FILE_PATHS_XML)) {
    let xml = fs.readFileSync(FILE_PATHS_XML, 'utf8');
    if (!xml.includes('path="updates/"')) {
      xml = xml.replace('</paths>', `${cacheEntry}\n</paths>`);
      fs.writeFileSync(FILE_PATHS_XML, xml, 'utf8');
      console.log('Updated res/xml/file_paths.xml with cache-path updates/');
    } else {
      console.log('res/xml/file_paths.xml already contains cache-path updates/');
    }
  } else {
    const content = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="my_cache_images" path="." />
${cacheEntry}
</paths>
`;
    fs.writeFileSync(FILE_PATHS_XML, content, 'utf8');
    console.log('Created res/xml/file_paths.xml with cache-path updates/');
  }
}

function updateAndroidManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`AndroidManifest.xml not found at ${MANIFEST_PATH}`);
  }
  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');

  if (!manifest.includes('android.permission.INTERNET')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application'
    );
    console.log('Added INTERNET permission to AndroidManifest.xml');
  }

  if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application'
    );
    console.log('Added REQUEST_INSTALL_PACKAGES permission to AndroidManifest.xml');
  }

  // Ensure FileProvider exists (avoid duplicating Capacitor's default FileProvider)
  if (!manifest.includes('${applicationId}.fileprovider')) {
    const providerBlock = `
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>`;
    manifest = manifest.replace('</application>', providerBlock);
    console.log('Added FileProvider to AndroidManifest.xml');
  } else {
    console.log('FileProvider already configured in AndroidManifest.xml');
  }

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
}

function updateBuildGradleVersion() {
  if (fs.existsSync(BUILD_GRADLE)) {
    let gradle = fs.readFileSync(BUILD_GRADLE, 'utf8');
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${APP_VERSION_CODE}`);
    gradle = gradle.replace(/versionName\s+["'][^"']*["']/, `versionName "${APP_VERSION}"`);
    fs.writeFileSync(BUILD_GRADLE, gradle, 'utf8');
    console.log(`Updated android/app/build.gradle -> versionCode ${APP_VERSION_CODE}, versionName "${APP_VERSION}"`);
  } else if (fs.existsSync(BUILD_GRADLE_KTS)) {
    let gradle = fs.readFileSync(BUILD_GRADLE_KTS, 'utf8');
    gradle = gradle.replace(/versionCode\s*=\s*\d+/, `versionCode = ${APP_VERSION_CODE}`);
    gradle = gradle.replace(/versionName\s*=\s*["'][^"']*["']/, `versionName = "${APP_VERSION}"`);
    fs.writeFileSync(BUILD_GRADLE_KTS, gradle, 'utf8');
    console.log(`Updated android/app/build.gradle.kts -> versionCode = ${APP_VERSION_CODE}, versionName = "${APP_VERSION}"`);
  } else {
    console.log('build.gradle not found; skipping version sync.');
  }
}

function main() {
  if (!fs.existsSync(MAIN_DIR)) {
    console.log('android/app/src/main not found yet; skipping native updater injection.');
    return;
  }

  console.log('Setting up WorkTrack native Android APK updater...');
  fs.mkdirSync(JAVA_PKG_DIR, { recursive: true });
  fs.writeFileSync(PLUGIN_JAVA, APK_UPDATER_PLUGIN_SOURCE, 'utf8');
  console.log('Wrote ApkUpdaterPlugin.java');

  fs.writeFileSync(MAIN_ACTIVITY_JAVA, MAIN_ACTIVITY_SOURCE, 'utf8');
  console.log('Updated MainActivity.java with plugin registration and auto-cleanup hooks');

  ensureFilePathsXml();
  updateAndroidManifest();
  updateBuildGradleVersion();

  console.log('Native Android APK updater setup complete.');
}

main();
