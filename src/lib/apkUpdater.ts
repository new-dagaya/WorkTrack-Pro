import { Capacitor } from '@capacitor/core';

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

interface AndroidFileBridgeInterface {
  downloadAndInstallUpdate(apkUrl: string, fileName: string): void;
  cleanupCachedApks?(): number;
}

type ApkUpdateCustomEventDetail =
  | {
      type: 'progress';
      percent: number;
      bytesDownloaded: number;
      totalBytes: number;
    }
  | {
      type: 'result';
      status: 'installing' | 'permission_required' | 'error';
      message: string;
    };

declare global {
  interface Window {
    AndroidFileBridge?: AndroidFileBridgeInterface;
  }
}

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

function resolveFileName(url: string, explicitName?: string): string {
  if (explicitName && explicitName.trim().toLowerCase().endsWith('.apk')) {
    return explicitName.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  }
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split('/').pop() || '';
    const clean = segment.replace(/[^a-zA-Z0-9._-]/g, '_');
    if (clean.toLowerCase().endsWith('.apk') && clean.length > 4) {
      return clean;
    }
  } catch {
    // Fall back to default APK file name
  }
  return 'WorkTrack-update.apk';
}

export async function cleanupCachedApks(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    window.AndroidFileBridge?.cleanupCachedApks?.();
  } catch {
    // Native cleanup is best-effort
  }
}

export async function downloadAndInstallApk(
  url: string,
  onProgress: (event: DownloadProgressEvent) => void,
  fileName?: string
): Promise<InstallResult> {
  if (!isNativeAndroid()) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return {
      status: 'installing',
      message: 'APK download opened in your browser. On Android APK builds, updates install in-app.',
    };
  }

  const bridge = window.AndroidFileBridge;
  if (!bridge || typeof bridge.downloadAndInstallUpdate !== 'function') {
    return {
      status: 'error',
      message: 'AndroidFileBridge is unavailable in this app build. Please install the latest APK once.',
    };
  }

  const resolvedName = resolveFileName(url, fileName);

  return new Promise<InstallResult>((resolve) => {
    let settled = false;

    const handleEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<ApkUpdateCustomEventDetail>;
      const detail = customEv.detail;
      if (!detail) return;

      if (detail.type === 'progress') {
        onProgress({
          percent: detail.percent,
          bytesDownloaded: detail.bytesDownloaded,
          totalBytes: detail.totalBytes,
        });
      } else if (detail.type === 'result' && !settled) {
        settled = true;
        window.removeEventListener('worktrack-apk-update', handleEvent);
        resolve({
          status: detail.status,
          message: detail.message,
        });
      }
    };

    window.addEventListener('worktrack-apk-update', handleEvent);

    try {
      bridge.downloadAndInstallUpdate(url, resolvedName);
    } catch (err) {
      if (!settled) {
        settled = true;
        window.removeEventListener('worktrack-apk-update', handleEvent);
        resolve({
          status: 'error',
          message: err instanceof Error ? err.message : 'Unable to start APK download.',
        });
      }
    }
  });
}
