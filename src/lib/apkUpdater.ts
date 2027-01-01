import { Capacitor } from '@capacitor/core';

export const APP_VERSION = String(import.meta.env.VITE_APP_VERSION || '1.0.0')
  .trim()
  .replace(/^v/i, '');

export const DEFAULT_GITHUB_REPO = 'new-dagaya/WorkTrack-Pro';

interface WorkTrackBrowserBridge {
  openExternalUrl(url: string): boolean;
}

declare global {
  interface Window {
    WorkTrackBrowser?: WorkTrackBrowserBridge;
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

/**
 * Opens the given HTTPS/HTTP URL (e.g. a direct GitHub release `.apk` browser_download_url)
 * externally in Android's system browser / Chrome so the file downloads directly
 * without any in-app installer or REQUEST_INSTALL_PACKAGES permission.
 */
export function openExternalDownloadUrl(url: string): boolean {
  const cleanUrl = url.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    return false;
  }

  if (isNativeAndroid()) {
    const bridge = window.WorkTrackBrowser;
    if (bridge && typeof bridge.openExternalUrl === 'function') {
      try {
        if (bridge.openExternalUrl(cleanUrl)) {
          return true;
        }
      } catch {
        // Fall through to window.open('_system')
      }
    }
    window.open(cleanUrl, '_system', 'noopener,noreferrer');
    return true;
  }

  window.open(cleanUrl, '_blank', 'noopener,noreferrer');
  return true;
}
