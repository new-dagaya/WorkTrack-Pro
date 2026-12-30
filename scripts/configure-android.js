import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_APP_DIR = path.join(ROOT, 'android', 'app');
const MAIN_DIR = path.join(ANDROID_APP_DIR, 'src', 'main');
const APP_ID = 'com.worktrack.proattendance2026';
const JAVA_PKG_DIR = path.join(MAIN_DIR, 'java', 'com', 'worktrack', 'proattendance2026');
const RES_DIR = path.join(MAIN_DIR, 'res');
const RES_XML_DIR = path.join(RES_DIR, 'xml');
const RES_LAYOUT_DIR = path.join(RES_DIR, 'layout');
const RES_DRAWABLE_DIR = path.join(RES_DIR, 'drawable');
const RES_VALUES_DIR = path.join(RES_DIR, 'values');
const MANIFEST_PATH = path.join(MAIN_DIR, 'AndroidManifest.xml');
const FILE_PATHS_XML = path.join(RES_XML_DIR, 'file_paths.xml');
const MAIN_ACTIVITY_JAVA = path.join(JAVA_PKG_DIR, 'MainActivity.java');
const UPDATER_PLUGIN_JAVA = path.join(JAVA_PKG_DIR, 'ApkUpdaterPlugin.java');
const WIDGET_PROVIDER_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackQuickWidget.java');
const WIDGET_ACTIVITY_JAVA = path.join(JAVA_PKG_DIR, 'QuickLogWidgetActivity.java');
const WIDGET_PLUGIN_JAVA = path.join(JAVA_PKG_DIR, 'WorkTrackWidgetPlugin.java');
const BUILD_GRADLE = path.join(ANDROID_APP_DIR, 'build.gradle');
const BUILD_GRADLE_KTS = path.join(ANDROID_APP_DIR, 'build.gradle.kts');
const PROGUARD_RULES = path.join(ANDROID_APP_DIR, 'proguard-rules.pro');

const APP_VERSION = String(process.env.APP_VERSION || process.env.VITE_APP_VERSION || '1.0.0')
  .trim()
  .replace(/^v/i, '');
const APP_VERSION_CODE = Math.max(
  1,
  parseInt(String(process.env.APP_VERSION_CODE || '1').trim(), 10) || 1
);

const APK_UPDATER_PLUGIN_SOURCE = `package com.worktrack.proattendance2026;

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
    private static final String DEFAULT_APK_NAME = "WorkTrack-update.apk";
    private static final int MAX_REDIRECTS = 10;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 60000;

    private static volatile boolean awaitingPostInstallCleanup = false;
    private static volatile long installerLaunchedAtMs = 0L;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private static String resolveApkFileName(String urlString) {
        try {
            String path = Uri.parse(urlString).getLastPathSegment();
            if (path != null) {
                String clean = path.replaceAll("[^a-zA-Z0-9._-]", "_");
                if (clean.toLowerCase().endsWith(".apk") && clean.length() > 4) {
                    return clean;
                }
            }
        } catch (Exception ignored) {
            // Fall back to default name
        }
        return DEFAULT_APK_NAME;
    }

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

            apkFile = new File(updatesDir, resolveApkFileName(initialUrl));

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

const WORKTRACK_QUICK_WIDGET_SOURCE = `package com.worktrack.proattendance2026;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class WorkTrackQuickWidget extends AppWidgetProvider {
    public static final String PREFS_NAME = "worktrack_widget_prefs";
    public static final String KEY_DATE_ID = "date_id";
    public static final String KEY_STATUS = "status";
    public static final String KEY_IS_LATE = "is_late";
    public static final String KEY_IN_TIME = "in_time";
    public static final String KEY_OUT_TIME = "out_time";
    public static final String KEY_SHIFT_IN = "shift_in_time";
    public static final String KEY_SHIFT_OUT = "shift_out_time";
    public static final String KEY_COMPANY = "company_name";
    public static final String KEY_PENDING_LOGS = "pending_widget_logs";

    public static String getTodayDateId() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static String getShortDateLabel() {
        return new SimpleDateFormat("MMM d", Locale.US).format(new Date()).toUpperCase(Locale.US);
    }

    public static int getStatusColor(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) {
            return Color.parseColor("#64748b"); // Unlogged (Gray)
        }
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) {
            return isLate ? Color.parseColor("#06b6d4") : Color.parseColor("#00ff88");
        }
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) {
            return Color.parseColor("#ff4444");
        }
        if ("Holiday".equalsIgnoreCase(s)) {
            return Color.parseColor("#a855f7");
        }
        if (s.toLowerCase(Locale.US).contains("half") || s.toLowerCase(Locale.US).contains("short")) {
            return Color.parseColor("#ffaa00");
        }
        return Color.parseColor("#64748b");
    }

    public static String getShortStatusTag(String status, boolean isLate) {
        if (status == null || status.trim().isEmpty()) return "TAP";
        String s = status.trim();
        if ("Present".equalsIgnoreCase(s)) return isLate ? "LATE" : "IN";
        if ("Full Day Leave".equalsIgnoreCase(s) || "Leave".equalsIgnoreCase(s)) return "LEAVE";
        if ("Holiday".equalsIgnoreCase(s)) return "HOLIDAY";
        if (s.toLowerCase(Locale.US).contains("half")) return "HALF";
        if (s.toLowerCase(Locale.US).contains("short")) return "SHORT";
        return "TAP";
    }

    public static void updateAllWidgets(Context context) {
        if (context == null) return;
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WorkTrackQuickWidget.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int appWidgetId : ids) {
                updateAppWidget(context, manager, appWidgetId);
            }
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String today = getTodayDateId();
        String savedDate = prefs.getString(KEY_DATE_ID, "");
        String status = "";
        boolean isLate = false;
        if (today.equals(savedDate)) {
            status = prefs.getString(KEY_STATUS, "");
            isLate = prefs.getBoolean(KEY_IS_LATE, false);
        }

        int dotColor = getStatusColor(status, isLate);
        String shortTag = getShortStatusTag(status, isLate);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_worktrack_quick);
        views.setTextViewText(R.id.widget_date_text, getShortDateLabel());
        views.setTextViewText(R.id.widget_status_text, shortTag);
        views.setTextColor(R.id.widget_status_text, dotColor);
        views.setInt(R.id.widget_status_dot, "setColorFilter", dotColor);

        Intent intent = new Intent(context, QuickLogWidgetActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        manager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction())) {
            updateAllWidgets(context);
        }
    }
}
`;

const QUICK_LOG_WIDGET_ACTIVITY_SOURCE = `package com.worktrack.proattendance2026;

import android.app.Activity;
import android.app.TimePickerDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class QuickLogWidgetActivity extends Activity {
    private SharedPreferences prefs;
    private String todayId;
    private String currentStatus = "";
    private boolean currentIsLate = false;
    private String currentInTime = "";
    private String currentOutTime = "";
    private String selectedInTime = "";
    private String selectedOutTime = "";
    private String shiftInTime = "08:30";
    private String shiftOutTime = "17:00";

    private TextView summaryView;
    private TextView inTimeValueView;
    private TextView outTimeValueView;

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    private static int parseMinutes(String hhmm) {
        if (hhmm == null || !hhmm.contains(":")) return -1;
        String[] parts = hhmm.trim().split(":");
        if (parts.length < 2) return -1;
        try {
            return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
        } catch (NumberFormatException ignored) {
            return -1;
        }
    }

    private static int[] parseHourMinute(String hhmm, String fallback) {
        String target = (hhmm != null && hhmm.contains(":")) ? hhmm : fallback;
        int mins = parseMinutes(target);
        if (mins < 0) mins = 8 * 60 + 30;
        return new int[] { mins / 60, mins % 60 };
    }

    private static String formatHHMM(int hour, int minute) {
        return String.format(Locale.US, "%02d:%02d", hour, minute);
    }

    private static String formatDisplayTime(String hhmm) {
        int mins = parseMinutes(hhmm);
        if (mins < 0) return "--:--";
        int h = mins / 60;
        int m = mins % 60;
        String suffix = h >= 12 ? "PM" : "AM";
        int h12 = h % 12;
        if (h12 == 0) h12 = 12;
        return String.format(Locale.US, "%02d:%02d %s", h12, m, suffix);
    }

    private boolean computeIsLate(String status, String inTime) {
        if (!"Present".equalsIgnoreCase(status)) return false;
        int inMins = parseMinutes(inTime);
        int shiftMins = parseMinutes(shiftInTime);
        return inMins >= 0 && shiftMins >= 0 && inMins > shiftMins;
    }

    private String getNowTime() {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
    }

    private void refreshSummaryBanner() {
        if (summaryView == null) return;
        boolean previewLate = currentStatus.isEmpty()
            ? computeIsLate("Present", selectedInTime)
            : computeIsLate(currentStatus, selectedInTime);
        int statusColor = currentStatus.isEmpty()
            ? (previewLate ? Color.parseColor("#06B6D4") : Color.parseColor("#94A3B8"))
            : WorkTrackQuickWidget.getStatusColor(currentStatus, previewLate);

        String statusText;
        if (currentStatus == null || currentStatus.isEmpty()) {
            statusText = previewLate
                ? "Not logged yet  •  In time is after " + formatDisplayTime(shiftInTime) + " (Late)"
                : "Not logged yet today  •  Shift starts " + formatDisplayTime(shiftInTime);
        } else {
            statusText = currentStatus + (previewLate ? " (Late)" : "")
                + "  •  " + formatDisplayTime(selectedInTime)
                + " → " + formatDisplayTime(selectedOutTime);
        }
        summaryView.setText(statusText);
        summaryView.setTextColor(statusColor);

        GradientDrawable summaryBg = new GradientDrawable();
        summaryBg.setColor(Color.parseColor("#18FFFFFF"));
        summaryBg.setCornerRadius(dp(10));
        summaryBg.setStroke(dp(1), statusColor & 0x55FFFFFF);
        summaryView.setBackground(summaryBg);
    }

    private void openTimePicker(boolean isInTime) {
        String initial = isInTime ? selectedInTime : selectedOutTime;
        String now = getNowTime();
        int[] hm = parseHourMinute(initial, now);
        boolean is24Hour = DateFormat.is24HourFormat(this);

        TimePickerDialog dialog = new TimePickerDialog(
            this,
            android.R.style.Theme_DeviceDefault_Dialog_Alert,
            (view, hourOfDay, minute) -> {
                String chosen = formatHHMM(hourOfDay, minute);
                if (isInTime) {
                    selectedInTime = chosen;
                    if (inTimeValueView != null) {
                        inTimeValueView.setText(formatDisplayTime(chosen));
                    }
                } else {
                    selectedOutTime = chosen;
                    if (outTimeValueView != null) {
                        outTimeValueView.setText(formatDisplayTime(chosen));
                    }
                }
                refreshSummaryBanner();
            },
            hm[0],
            hm[1],
            is24Hour
        );
        dialog.setTitle(isInTime ? "Select In-Time" : "Select Out-Time");
        dialog.show();
    }

    private LinearLayout buildTimePill(String caption, String hhmm, boolean isInTime) {
        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.VERTICAL);
        pill.setPadding(dp(12), dp(8), dp(12), dp(8));
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setOnClickListener(v -> openTimePicker(isInTime));

        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#1400FF88"));
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.parseColor(isInTime ? "#5500FF88" : "#5506B6D4"));
        pill.setBackground(bg);

        TextView label = new TextView(this);
        label.setText(caption);
        label.setTextColor(Color.parseColor("#94A3B8"));
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        pill.addView(label);

        TextView value = new TextView(this);
        value.setText(formatDisplayTime(hhmm));
        value.setTextColor(Color.parseColor(isInTime ? "#00FF88" : "#06B6D4"));
        value.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        value.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams valLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        valLp.topMargin = dp(2);
        value.setLayoutParams(valLp);
        pill.addView(value);

        if (isInTime) inTimeValueView = value;
        else outTimeValueView = value;

        return pill;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);

        prefs = getSharedPreferences(WorkTrackQuickWidget.PREFS_NAME, MODE_PRIVATE);
        todayId = WorkTrackQuickWidget.getTodayDateId();
        shiftInTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_IN, "08:30");
        shiftOutTime = prefs.getString(WorkTrackQuickWidget.KEY_SHIFT_OUT, "17:00");
        String company = prefs.getString(WorkTrackQuickWidget.KEY_COMPANY, "WorkTrack");

        String savedDate = prefs.getString(WorkTrackQuickWidget.KEY_DATE_ID, "");
        if (todayId.equals(savedDate)) {
            currentStatus = prefs.getString(WorkTrackQuickWidget.KEY_STATUS, "");
            currentIsLate = prefs.getBoolean(WorkTrackQuickWidget.KEY_IS_LATE, false);
            currentInTime = prefs.getString(WorkTrackQuickWidget.KEY_IN_TIME, "");
            currentOutTime = prefs.getString(WorkTrackQuickWidget.KEY_OUT_TIME, "");
        }

        String nowTime = getNowTime();
        selectedInTime = (currentInTime != null && !currentInTime.trim().isEmpty()) ? currentInTime : nowTime;
        selectedOutTime = (currentOutTime != null && !currentOutTime.trim().isEmpty()) ? currentOutTime : nowTime;

        Window window = getWindow();
        if (window != null) {
            window.setBackgroundDrawableResource(android.R.color.transparent);
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.width = WindowManager.LayoutParams.MATCH_PARENT;
            lp.height = WindowManager.LayoutParams.WRAP_CONTENT;
            lp.gravity = Gravity.CENTER;
            lp.dimAmount = 0.6f;
            window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
            window.setAttributes(lp);
        }

        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setPadding(dp(20), dp(12), dp(20), dp(12));
        outer.setOnClickListener(v -> finish());

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(18), dp(16), dp(18), dp(16));
        card.setOnClickListener(v -> { /* consume click inside card */ });
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#EC08110D"));
        cardBg.setCornerRadius(dp(20));
        cardBg.setStroke(dp(1), Color.parseColor("#5500FF88"));
        card.setBackground(cardBg);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView brand = new TextView(this);
        brand.setText("WorkTrack Quick Log");
        brand.setTextColor(Color.parseColor("#00FF88"));
        brand.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        brand.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(brand);

        TextView dateTitle = new TextView(this);
        String prettyDate = new SimpleDateFormat("EEE, MMM d", Locale.US).format(new Date());
        dateTitle.setText(prettyDate + (company != null && !company.isEmpty() ? "  •  " + company : ""));
        dateTitle.setTextColor(Color.WHITE);
        dateTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        dateTitle.setTypeface(Typeface.DEFAULT_BOLD);
        titleCol.addView(dateTitle);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.parseColor("#94A3B8"));
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        closeBtn.setPadding(dp(10), dp(4), dp(4), dp(4));
        closeBtn.setOnClickListener(v -> finish());

        header.addView(titleCol);
        header.addView(closeBtn);
        card.addView(header);

        summaryView = new TextView(this);
        summaryView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        summaryView.setPadding(dp(10), dp(6), dp(10), dp(6));
        LinearLayout.LayoutParams summaryLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        summaryLp.topMargin = dp(10);
        summaryLp.bottomMargin = dp(10);
        summaryView.setLayoutParams(summaryLp);
        refreshSummaryBanner();
        card.addView(summaryView);

        // Interactive manual In-Time / Out-Time pills (tap to open Android TimePickerDialog)
        LinearLayout timeRow = new LinearLayout(this);
        timeRow.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams timeRowLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        timeRowLp.bottomMargin = dp(10);
        timeRow.setLayoutParams(timeRowLp);

        LinearLayout inPill = buildTimePill("IN TIME (TAP TO EDIT)", selectedInTime, true);
        LinearLayout outPill = buildTimePill("OUT TIME (TAP TO EDIT)", selectedOutTime, false);
        timeRow.addView(inPill, pillParams(true));
        timeRow.addView(outPill, pillParams(false));
        card.addView(timeRow);

        // Quick clock buttons: In Now / Out Now
        LinearLayout row1 = new LinearLayout(this);
        row1.setOrientation(LinearLayout.HORIZONTAL);
        row1.addView(buildActionButton("In Now", "#00FF88", "#050807", true, v -> {
            String now = getNowTime();
            selectedInTime = now;
            if (inTimeValueView != null) inTimeValueView.setText(formatDisplayTime(now));
            String outToSave = (currentOutTime != null && !currentOutTime.trim().isEmpty())
                ? currentOutTime
                : "";
            saveWidgetLog("in_now", "Present", selectedInTime, outToSave, "Clocked IN at " + formatDisplayTime(now));
        }), buttonParams(true));
        row1.addView(buildActionButton("Out Now", "#06B6D4", "#041418", true, v -> {
            String now = getNowTime();
            selectedOutTime = now;
            if (outTimeValueView != null) outTimeValueView.setText(formatDisplayTime(now));
            saveWidgetLog("out_now", "Present", selectedInTime, selectedOutTime, "Clocked OUT at " + formatDisplayTime(now));
        }), buttonParams(false));
        card.addView(row1);

        // Status buttons: Present / Leave / Holiday (saves chosen status + edited In/Out times)
        LinearLayout row2 = new LinearLayout(this);
        row2.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams row2Lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        row2Lp.topMargin = dp(10);
        row2.setLayoutParams(row2Lp);

        row2.addView(buildActionButton("Present", "#1E00FF88", "#00FF88", false, v -> {
            saveWidgetLog("status", "Present", selectedInTime, selectedOutTime, "Marked Present");
        }), tripleParams(0));

        row2.addView(buildActionButton("Leave", "#22FF4444", "#FF6B6B", false, v -> {
            saveWidgetLog("status", "Full Day Leave", selectedInTime, selectedOutTime, "Marked Leave");
        }), tripleParams(1));

        row2.addView(buildActionButton("Holiday", "#22A855F7", "#C084FC", false, v -> {
            saveWidgetLog("status", "Holiday", selectedInTime, selectedOutTime, "Marked Holiday");
        }), tripleParams(2));

        card.addView(row2);

        outer.addView(card);
        setContentView(outer);
    }

    private LinearLayout.LayoutParams pillParams(boolean left) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        if (left) lp.rightMargin = dp(6);
        else lp.leftMargin = dp(6);
        return lp;
    }

    private LinearLayout.LayoutParams buttonParams(boolean left) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(46), 1f);
        if (left) lp.rightMargin = dp(6);
        else lp.leftMargin = dp(6);
        return lp;
    }

    private LinearLayout.LayoutParams tripleParams(int index) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        if (index == 0) lp.rightMargin = dp(4);
        else if (index == 1) {
            lp.leftMargin = dp(4);
            lp.rightMargin = dp(4);
        } else {
            lp.leftMargin = dp(4);
        }
        return lp;
    }

    private TextView buildActionButton(
        String label,
        String bgHex,
        String textHex,
        boolean solid,
        View.OnClickListener listener
    ) {
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setGravity(Gravity.CENTER);
        btn.setTextColor(Color.parseColor(textHex));
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, solid ? 14 : 13);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setOnClickListener(listener);

        GradientDrawable gd = new GradientDrawable();
        gd.setColor(Color.parseColor(bgHex));
        gd.setCornerRadius(dp(12));
        if (!solid) {
            gd.setStroke(dp(1), Color.parseColor(textHex) & 0x66FFFFFF);
        }
        btn.setBackground(gd);
        return btn;
    }

    private void saveWidgetLog(
        String action,
        String status,
        String inTime,
        String outTime,
        String toastMessage
    ) {
        boolean isLate = computeIsLate(status, inTime);
        long nowMs = System.currentTimeMillis();

        SharedPreferences.Editor editor = prefs.edit();
        editor.putString(WorkTrackQuickWidget.KEY_DATE_ID, todayId);
        editor.putString(WorkTrackQuickWidget.KEY_STATUS, status);
        editor.putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, isLate);
        editor.putString(WorkTrackQuickWidget.KEY_IN_TIME, inTime == null ? "" : inTime);
        editor.putString(WorkTrackQuickWidget.KEY_OUT_TIME, outTime == null ? "" : outTime);

        try {
            String existing = prefs.getString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]");
            JSONArray arr = new JSONArray(existing);
            JSONObject entry = new JSONObject();
            entry.put("dateId", todayId);
            entry.put("action", action);
            entry.put("status", status);
            entry.put("inTime", inTime == null ? "" : inTime);
            entry.put("outTime", outTime == null ? "" : outTime);
            entry.put("updatedAt", nowMs);
            arr.put(entry);
            editor.putString(WorkTrackQuickWidget.KEY_PENDING_LOGS, arr.toString());
        } catch (Exception ignored) {
            // Keep widget responsive even if JSON append fails
        }

        editor.apply();
        WorkTrackQuickWidget.updateAllWidgets(this);
        Toast.makeText(this, "WorkTrack: " + toastMessage + (isLate ? " (Late)" : ""), Toast.LENGTH_SHORT).show();
        finish();
    }
}
`;

const WORKTRACK_WIDGET_PLUGIN_SOURCE = `package com.worktrack.proattendance2026;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "WorkTrackWidget")
public class WorkTrackWidgetPlugin extends Plugin {
    @PluginMethod
    public void syncTodayStatus(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(
            WorkTrackQuickWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString(WorkTrackQuickWidget.KEY_DATE_ID, call.getString("dateId", WorkTrackQuickWidget.getTodayDateId()))
            .putString(WorkTrackQuickWidget.KEY_STATUS, call.getString("status", ""))
            .putBoolean(WorkTrackQuickWidget.KEY_IS_LATE, Boolean.TRUE.equals(call.getBoolean("isLate", false)))
            .putString(WorkTrackQuickWidget.KEY_IN_TIME, call.getString("inTime", ""))
            .putString(WorkTrackQuickWidget.KEY_OUT_TIME, call.getString("outTime", ""))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_IN, call.getString("shiftInTime", "08:30"))
            .putString(WorkTrackQuickWidget.KEY_SHIFT_OUT, call.getString("shiftOutTime", "17:00"))
            .putString(WorkTrackQuickWidget.KEY_COMPANY, call.getString("companyName", "WorkTrack"))
            .apply();

        WorkTrackQuickWidget.updateAllWidgets(context);
        call.resolve();
    }

    @PluginMethod
    public void drainPendingLogs(PluginCall call) {
        Context context = getContext();
        JSArray outLogs = new JSArray();
        if (context != null) {
            SharedPreferences prefs = context.getSharedPreferences(
                WorkTrackQuickWidget.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            String raw = prefs.getString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null) {
                        outLogs.put(obj);
                    }
                }
            } catch (Exception ignored) {
                // Return empty list if corrupted
            }
            prefs.edit().putString(WorkTrackQuickWidget.KEY_PENDING_LOGS, "[]").apply();
        }
        JSObject ret = new JSObject();
        ret.put("logs", outLogs);
        call.resolve(ret);
    }
}
`;

const MAIN_ACTIVITY_SOURCE = `package com.worktrack.proattendance2026;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class);
        registerPlugin(WorkTrackWidgetPlugin.class);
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

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#EB050807" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#4400FF88" />
</shape>
`;

const WIDGET_STATUS_DOT_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="oval">
    <solid android:color="#64748B" />
    <size
        android:width="10dp"
        android:height="10dp" />
</shape>
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="4dp">

    <TextView
        android:id="@+id/widget_date_text"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:includeFontPadding="false"
        android:maxLines="1"
        android:text="DEC 30"
        android:textColor="#FFFFFF"
        android:textSize="11sp"
        android:textStyle="bold" />

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <ImageView
            android:id="@+id/widget_status_dot"
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:contentDescription="Attendance status indicator"
            android:src="@drawable/widget_status_dot" />

        <TextView
            android:id="@+id/widget_status_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="3dp"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:text="TAP"
            android:textColor="#64748B"
            android:textSize="8sp"
            android:textStyle="bold" />
    </LinearLayout>
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/widget_worktrack_quick"
    android:minWidth="40dp"
    android:minHeight="40dp"
    android:previewLayout="@layout/widget_worktrack_quick"
    android:resizeMode="horizontal|vertical"
    android:targetCellWidth="1"
    android:targetCellHeight="1"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`;

const WIDGET_STYLES_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="WorkTrackWidgetDialog" parent="android:Theme.DeviceDefault.Dialog.NoActionBar">
        <item name="android:windowBackground">@android:color/transparent</item>
        <item name="android:windowIsTranslucent">true</item>
        <item name="android:windowNoTitle">true</item>
        <item name="android:backgroundDimEnabled">true</item>
        <item name="android:windowAnimationStyle">@android:style/Animation.Dialog</item>
    </style>
</resources>
`;

const PROGUARD_RULES_CONTENT = `# WorkTrack ProGuard / R8 Keep Rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep WorkTrack app classes, Capacitor plugins, and Android widgets
-keep class com.worktrack.proattendance2026.** { *; }
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
    @com.getcapacitor.PluginMethod <methods>;
}

# Keep Android AppWidget receivers and Activities
-keep public class * extends android.appwidget.AppWidgetProvider
-keep public class * extends android.app.Activity

# Keep Firebase / Play Services reflection targets
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**
-dontwarn org.apache.http.**
-dontwarn android.net.http.**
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

function setApplicationAttribute(manifest, attrName, attrValue) {
  const attrRegex = new RegExp(`(<application\\b[^>]*?\\s)${attrName}="[^"]*"`, 's');
  if (attrRegex.test(manifest)) {
    return manifest.replace(attrRegex, `$1${attrName}="${attrValue}"`);
  }
  return manifest.replace(/<application\b/, `<application\n        ${attrName}="${attrValue}"`);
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
  }

  if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
    manifest = manifest.replace(
      '<application',
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application'
    );
  }

  // Enforce Android security hardening on <application>
  manifest = setApplicationAttribute(manifest, 'android:allowBackup', 'false');
  manifest = setApplicationAttribute(manifest, 'android:usesCleartextTraffic', 'false');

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
  }

  // Ensure MainActivity launcher explicitly stays exported="true"
  manifest = manifest.replace(
    /(<activity\b[^>]*android:name="(?:\.MainActivity|com\.worktrack\.proattendance2026\.MainActivity)"[^>]*android:exported=")[^"]*"/s,
    '$1true"'
  );

  if (!manifest.includes('android:name=".WorkTrackQuickWidget"')) {
    const receiverBlock = `
        <receiver
            android:name=".WorkTrackQuickWidget"
            android:exported="true"
            android:label="WorkTrack Quick Log">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/worktrack_quick_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', receiverBlock);
  } else {
    manifest = manifest.replace(
      /(<receiver\b[^>]*android:name="\.WorkTrackQuickWidget"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  if (!manifest.includes('android:name=".QuickLogWidgetActivity"')) {
    const activityBlock = `
        <activity
            android:name=".QuickLogWidgetActivity"
            android:excludeFromRecents="true"
            android:exported="true"
            android:taskAffinity=""
            android:theme="@style/WorkTrackWidgetDialog" />
    </application>`;
    manifest = manifest.replace('</application>', activityBlock);
  } else {
    manifest = manifest.replace(
      /(<activity\b[^>]*android:name="\.QuickLogWidgetActivity"[^>]*android:exported=")[^"]*"/s,
      '$1true"'
    );
  }

  // Ensure internal components (FileProvider or any other non-allowlisted receiver/activity/service) stay exported="false"
  manifest = manifest.replace(
    /(<provider\b[^>]*android:exported=")[^"]*"/gs,
    '$1false"'
  );
  manifest = manifest.replace(/<(activity|receiver)\b[^>]*>/gs, (tag) => {
    const isAllowlisted =
      tag.includes('MainActivity') ||
      tag.includes('.WorkTrackQuickWidget') ||
      tag.includes('.QuickLogWidgetActivity');
    if (isAllowlisted) return tag;
    if (/android:exported="[^"]*"/.test(tag)) {
      return tag.replace(/android:exported="[^"]*"/, 'android:exported="false"');
    }
    return tag.replace(/\/?>/, (end) => ` android:exported="false"${end}`);
  });

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
  console.log(
    'Updated AndroidManifest.xml (allowBackup=false, usesCleartextTraffic=false, explicit exported rules, permissions, FileProvider & widget)'
  );
}

function findMatchingBrace(text, openBraceIndex) {
  let depth = 0;
  for (let i = openBraceIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function updateBuildGradle() {
  if (!fs.existsSync(BUILD_GRADLE)) {
    if (fs.existsSync(BUILD_GRADLE_KTS)) {
      console.log('Detected build.gradle.kts; skipping Groovy patch.');
    } else {
      console.log('android/app/build.gradle not found; skipping Gradle patch.');
    }
    return;
  }

  let gradle = fs.readFileSync(BUILD_GRADLE, 'utf8');

  // 1. Permanent production applicationId/namespace and dynamic versionCode/versionName
  if (/namespace\s+["'][^"']*["']/.test(gradle)) {
    gradle = gradle.replace(/namespace\s+["'][^"']*["']/, `namespace "${APP_ID}"`);
  }
  if (/applicationId\s+["'][^"']*["']/.test(gradle)) {
    gradle = gradle.replace(/applicationId\s+["'][^"']*["']/, `applicationId "${APP_ID}"`);
  }
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${APP_VERSION_CODE}`);
  gradle = gradle.replace(/versionName\s+["'][^"']*["']/, `versionName "${APP_VERSION}"`);

  // 2. Restrict native libraries to arm64-v8a inside defaultConfig
  if (!gradle.includes("abiFilters 'arm64-v8a'") && !gradle.includes('abiFilters "arm64-v8a"')) {
    const dcMatch = /defaultConfig\s*\{/.exec(gradle);
    if (dcMatch) {
      const insertPos = dcMatch.index + dcMatch[0].length;
      gradle =
        gradle.slice(0, insertPos) +
        `\n        ndk {\n            abiFilters 'arm64-v8a'\n        }` +
        gradle.slice(insertPos);
    }
  }

  // 3. Inject signingConfigs.release immediately before buildTypes (reads from env vars, no hardcoded secrets)
  if (!gradle.includes('signingConfigs {') && !gradle.includes('signingConfigs{')) {
    const signingBlock = `signingConfigs {
        release {
            def ksPath = System.getenv('WORKTRACK_KEYSTORE_PATH') ?: '../../android-signing/worktrack-release.keystore'
            def ksFile = file(ksPath)
            if (ksFile.exists() && System.getenv('WORKTRACK_KEYSTORE_PASS')) {
                storeFile ksFile
                storePassword System.getenv('WORKTRACK_KEYSTORE_PASS')
                keyAlias System.getenv('WORKTRACK_KEY_ALIAS') ?: 'worktrack'
                keyPassword System.getenv('WORKTRACK_KEY_PASS') ?: System.getenv('WORKTRACK_KEYSTORE_PASS')
            }
        }
    }
    `;
    const btIndex = gradle.search(/buildTypes\s*\{/);
    if (btIndex !== -1) {
      gradle = gradle.slice(0, btIndex) + signingBlock + gradle.slice(btIndex);
    }
  }

  // 4. Configure release buildType with signingConfig, R8 minifyEnabled, shrinkResources & proguard
  const btMatch = /buildTypes\s*\{/.exec(gradle);
  if (btMatch) {
    const openIdx = btMatch.index + btMatch[0].length - 1;
    const closeIdx = findMatchingBrace(gradle, openIdx);
    if (closeIdx !== -1) {
      let btBody = gradle.slice(openIdx + 1, closeIdx);
      const releaseBlock = `
        release {
            def ksPath = System.getenv('WORKTRACK_KEYSTORE_PATH') ?: '../../android-signing/worktrack-release.keystore'
            if (file(ksPath).exists() && System.getenv('WORKTRACK_KEYSTORE_PASS')) {
                signingConfig signingConfigs.release
            }
            minifyEnabled true
            shrinkResources true
            debuggable false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }`;

      const relMatch = /release\s*\{/.exec(btBody);
      if (relMatch) {
        const relOpen = relMatch.index + relMatch[0].length - 1;
        const relClose = findMatchingBrace(btBody, relOpen);
        if (relClose !== -1) {
          btBody = btBody.slice(0, relMatch.index) + releaseBlock.trim() + btBody.slice(relClose + 1);
        }
      } else {
        btBody = `${releaseBlock}\n${btBody}`;
      }

      gradle = gradle.slice(0, openIdx + 1) + btBody + gradle.slice(closeIdx);
    }
  }

  fs.writeFileSync(BUILD_GRADLE, gradle, 'utf8');
  fs.writeFileSync(PROGUARD_RULES, PROGUARD_RULES_CONTENT, 'utf8');
  console.log(
    `Configured build.gradle (v${APP_VERSION} / code ${APP_VERSION_CODE}, arm64-v8a, R8 shrink, release signing) and proguard-rules.pro`
  );
}

function main() {
  if (!fs.existsSync(MAIN_DIR)) {
    console.log('android/app/src/main not found yet; skipping Android configuration.');
    return;
  }

  console.log('Configuring WorkTrack Android project (widget, OTA updater, signing & R8)...');

  fs.mkdirSync(JAVA_PKG_DIR, { recursive: true });
  fs.mkdirSync(RES_XML_DIR, { recursive: true });
  fs.mkdirSync(RES_LAYOUT_DIR, { recursive: true });
  fs.mkdirSync(RES_DRAWABLE_DIR, { recursive: true });
  fs.mkdirSync(RES_VALUES_DIR, { recursive: true });

  // Java sources
  fs.writeFileSync(UPDATER_PLUGIN_JAVA, APK_UPDATER_PLUGIN_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_PROVIDER_JAVA, WORKTRACK_QUICK_WIDGET_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_ACTIVITY_JAVA, QUICK_LOG_WIDGET_ACTIVITY_SOURCE, 'utf8');
  fs.writeFileSync(WIDGET_PLUGIN_JAVA, WORKTRACK_WIDGET_PLUGIN_SOURCE, 'utf8');
  fs.writeFileSync(MAIN_ACTIVITY_JAVA, MAIN_ACTIVITY_SOURCE, 'utf8');

  // XML resources
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_bg.xml'), WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(RES_DRAWABLE_DIR, 'widget_status_dot.xml'), WIDGET_STATUS_DOT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_LAYOUT_DIR, 'widget_worktrack_quick.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(RES_XML_DIR, 'worktrack_quick_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  fs.writeFileSync(path.join(RES_VALUES_DIR, 'styles_widget.xml'), WIDGET_STYLES_XML, 'utf8');

  ensureFilePathsXml();
  updateAndroidManifest();
  updateBuildGradle();

  console.log('WorkTrack Android configuration complete.');
}

main();
