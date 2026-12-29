import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export const APP_VERSION = String(import.meta.env.VITE_APP_VERSION || '1.0.0')
  .trim()
  .replace(/^v/i, '');

export const DEFAULT_GITHUB_REPO = 'new-dagaya/WorkTrack-Pro';

export interface DownloadProgressEvent {
  percent: number;
  bytesDownloaded: number;
  totalBytes: number;
}

export interface InstallResult {
  status: 'installing' | 'permission_required' | 'error';
  message: string;
}

export interface CleanupResult {
  deletedCount: number;
}

interface ApkUpdaterPluginInterface {
  downloadAndInstall(options: { url: string }): Promise<InstallResult>;
  cleanupApks(): Promise<CleanupResult>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

const ApkUpdater = registerPlugin<ApkUpdaterPluginInterface>('ApkUpdater');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function compareSemver(latest: string, current: string): number {
  const cleanA = latest
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const cleanB = current
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length);
  for (let i = 0; i < len; i++) {
    const a = cleanA[i] || 0;
    const b = cleanB[i] || 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
}

export async function cleanupCachedApks(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await ApkUpdater.cleanupApks();
  } catch {
    // Native cleanup is best-effort
  }
}

export async function downloadAndInstallApk(
  url: string,
  onProgress: (event: DownloadProgressEvent) => void
): Promise<InstallResult> {
  if (!isNativeAndroid()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return {
      status: 'installing',
      message: 'APK download opened in your browser. On Android APK builds, updates install in-app.',
    };
  }

  let handle: PluginListenerHandle | null = null;
  try {
    handle = await ApkUpdater.addListener('downloadProgress', onProgress);
    const result = await ApkUpdater.downloadAndInstall({ url });
    return result;
  } finally {
    if (handle) {
      await handle.remove().catch(() => {});
    }
  }
}
