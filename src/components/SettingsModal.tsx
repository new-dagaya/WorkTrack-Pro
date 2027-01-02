import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ThemeMode } from '../types';
import {
  APP_VERSION,
  compareSemver,
  DEFAULT_GITHUB_REPO,
  isNativeAndroid,
  openExternalDownloadUrl,
} from '../lib/apkUpdater';

import {
  hasDeviceCalendarPermission,
  isDeviceCalendarBridgeAvailable,
} from '../lib/deviceCalendar';

export { APP_VERSION, DEFAULT_GITHUB_REPO };

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  pinCode: string | null;
  onSavePin: (pin: string | null) => void;
  calendarSyncEnabled: boolean;
  onToggleCalendarSync: (nextEnabled: boolean) => Promise<void> | void;
  githubRepo: string;
  onSaveGithubRepo: (repo: string) => void;
  username: string;
  isDemoMode: boolean;
  onSignOut: () => void;
}

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: ReleaseAsset[];
}

interface UpdateState {
  type: 'latest' | 'available' | 'error' | 'opened';
  message: string;
  downloadUrl?: string;
  isDirectApk?: boolean;
  version?: string;
  releaseNotes?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  pinCode,
  onSavePin,
  calendarSyncEnabled,
  onToggleCalendarSync,
  githubRepo,
  onSaveGithubRepo,
  username,
  isDemoMode,
  onSignOut,
}) => {
  const [pinDraft, setPinDraft] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);
  const [repoInput, setRepoInput] = useState(githubRepo);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateState | null>(null);

  useEffect(() => {
    setRepoInput(githubRepo);
  }, [githubRepo]);

  if (!isOpen) return null;

  const handleEnablePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinFeedback('Please enter exactly 4 numeric digits.');
      return;
    }
    onSavePin(pinDraft);
    setPinDraft('');
    setPinFeedback('4-Digit PIN lock enabled.');
  };

  const handleDisablePin = () => {
    onSavePin(null);
    setPinDraft('');
    setPinFeedback('PIN lock disabled.');
  };

  const handleRepoChange = (value: string) => {
    setRepoInput(value);
    const clean = value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '');
    if (/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(clean)) {
      onSaveGithubRepo(clean);
    }
  };

  const handleCheckUpdates = async () => {
    const cleanRepo = repoInput.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '');
    if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(cleanRepo)) {
      setUpdateStatus({
        type: 'error',
        message: 'Enter a valid repository in OWNER/REPO format.',
      });
      return;
    }

    onSaveGithubRepo(cleanRepo);
    setCheckingUpdate(true);
    setUpdateStatus(null);

    try {
      const res = await fetch(`https://api.github.com/repos/${cleanRepo}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) {
        if (res.status === 404) {
          setUpdateStatus({
            type: 'error',
            message: `No published releases found for ${cleanRepo}.`,
          });
        } else {
          setUpdateStatus({
            type: 'error',
            message: `GitHub API returned status ${res.status}.`,
          });
        }
        return;
      }

      const data = (await res.json()) as GitHubReleaseResponse;
      const latestTag = data.tag_name || `v${APP_VERSION}`;
      const apkAsset = (data.assets || []).find((a) => a.name.toLowerCase().endsWith('.apk'));
      const downloadUrl = apkAsset?.browser_download_url || data.html_url;
      const releaseNotes = (data.body || '').trim();

      if (compareSemver(latestTag, APP_VERSION) > 0) {
        setUpdateStatus({
          type: 'available',
          version: latestTag,
          message: `New APK release ${latestTag} is available.`,
          downloadUrl,
          isDirectApk: Boolean(apkAsset),
          releaseNotes,
        });
      } else {
        setUpdateStatus({
          type: 'latest',
          version: latestTag,
          message: `You are running the latest version (v${APP_VERSION}).`,
        });
      }
    } catch {
      setUpdateStatus({
        type: 'error',
        message: 'Could not reach GitHub. Check your internet connection.',
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDownloadUpdate = () => {
    if (!updateStatus?.downloadUrl) return;
    const opened = openExternalDownloadUrl(updateStatus.downloadUrl);
    if (!opened) {
      setUpdateStatus((prev) =>
        prev
          ? {
              ...prev,
              type: 'error',
              message: 'Invalid APK download URL.',
            }
          : null
      );
      return;
    }

    setUpdateStatus((prev) =>
      prev
        ? {
            ...prev,
            type: 'opened',
            message: updateStatus.isDirectApk
              ? isNativeAndroid()
                ? `Opening direct APK download (${updateStatus.version}) in Chrome / your browser...`
                : `Direct APK download (${updateStatus.version}) opened in a new tab.`
              : `Release page (${updateStatus.version}) opened in your browser.`,
          }
        : null
    );
  };

  const showDownloadButton =
    updateStatus &&
    updateStatus.downloadUrl &&
    (updateStatus.type === 'available' || updateStatus.type === 'opened');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 safe-top">
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col glass-elevated rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-[#00ff88]/15">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 safe-bottom">
          {/* 1. Appearance */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Appearance
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#00b862]/12 dark:bg-[#00ff88]/15 flex items-center justify-center text-[#00a859] dark:text-[#00ff88]">
                  {theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {theme === 'dark' ? 'Neon Dark Mode' : 'Mint Light Mode'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Switch glassmorphism theme
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[40px] px-4 rounded-xl text-xs bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                {theme === 'dark' ? 'Use Light' : 'Use Dark'}
              </button>
            </div>
          </section>

          {/* 2. App Security (4-Digit PIN) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              App Security
            </h3>
            <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#00b862]/12 dark:bg-[#00ff88]/15 flex items-center justify-center text-[#00a859] dark:text-[#00ff88]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      4-Digit Launch PIN
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {pinCode ? 'PIN protection is active' : 'Disabled · Require PIN on launch'}
                    </p>
                  </div>
                </div>
                {pinCode && (
                  <button
                    type="button"
                    onClick={handleDisablePin}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/15"
                  >
                    Disable
                  </button>
                )}
              </div>

              <form onSubmit={handleEnablePin} className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinDraft}
                  onChange={(e) => {
                    setPinFeedback(null);
                    setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                  }}
                  placeholder={pinCode ? 'Enter new 4-digit PIN' : 'Set 4-digit PIN'}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular tracking-widest text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white/10 text-white hover:opacity-90 whitespace-nowrap"
                >
                  {pinCode ? 'Update PIN' : 'Enable PIN'}
                </button>
              </form>
              {pinFeedback && (
                <p className="text-xs font-medium text-[#00a859] dark:text-[#00ff88]">
                  {pinFeedback}
                </p>
              )}
            </div>
          </section>

          {/* 3. Calendar Sync (Android Native Google Calendar Reader) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Calendar Sync
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#ec4899]/12 dark:bg-[#ec4899]/15 flex items-center justify-center text-pink-600 dark:text-[#f472b6] shrink-0">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    Sync Google Calendar (Holidays &amp; Birthdays)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    {!isDeviceCalendarBridgeAvailable()
                      ? calendarSyncEnabled
                        ? 'Enabled · Reads synced calendars on Android APK'
                        : 'Reads phone calendars automatically on Android APK'
                      : calendarSyncEnabled && hasDeviceCalendarPermission()
                      ? 'Active · Showing holidays, birthdays & events'
                      : 'Show synced phone holidays, birthdays & events'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={calendarSyncEnabled}
                aria-label="Sync Google Calendar (Holidays & Birthdays)"
                onClick={() => onToggleCalendarSync(!calendarSyncEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-all ${
                  calendarSyncEnabled
                    ? 'bg-[#00ff88]/25 dark:bg-[#00ff88]/20 border-[#00c96b] dark:border-[#00ff88] shadow-[0_0_12px_rgba(0,255,136,0.3)]'
                    : 'bg-slate-300/70 dark:bg-white/10 border-slate-400/40 dark:border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                    calendarSyncEnabled
                      ? 'translate-x-6 bg-[#00a859] dark:bg-[#00ff88]'
                      : 'translate-x-1 bg-white dark:bg-slate-300'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 4. App Updates (Direct Browser / Chrome Download) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              App Updates
            </h3>
            <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Installed Version
                </span>
                <span className="text-xs font-mono-tabular font-bold text-[#00a859] dark:text-[#00ff88]">
                  v{APP_VERSION}
                </span>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  GitHub Releases Repository (OWNER/REPO)
                </label>
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => handleRepoChange(e.target.value)}
                  placeholder={DEFAULT_GITHUB_REPO}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-xs font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={handleCheckUpdates}
                disabled={checkingUpdate}
                className="w-full min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-xs font-bold border border-emerald-600/30 dark:border-[#00ff88]/30 text-slate-900 dark:text-[#00ff88] bg-emerald-500/5 dark:bg-[#00ff88]/10 hover:bg-emerald-500/12 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>{checkingUpdate ? 'Checking GitHub Releases...' : 'Check for Updates'}</span>
              </button>

              {updateStatus && (
                <div
                  className={`p-3.5 rounded-xl text-xs space-y-2.5 border ${
                    updateStatus.type === 'available' || updateStatus.type === 'opened'
                      ? 'bg-[#00b862]/10 dark:bg-[#00ff88]/12 border-[#00b862]/30 dark:border-[#00ff88]/35 text-slate-900 dark:text-white'
                      : updateStatus.type === 'latest'
                      ? 'bg-slate-900/5 dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 font-medium">
                    <div className="flex items-start gap-2 min-w-0">
                      {updateStatus.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#00a859] dark:text-[#00ff88] shrink-0 mt-0.5" />
                      )}
                      <span className="leading-relaxed">{updateStatus.message}</span>
                    </div>
                    {(updateStatus.type === 'available' || updateStatus.type === 'opened') &&
                      updateStatus.version && (
                        <span className="shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-mono-tabular font-bold bg-[#00ff88]/20 dark:bg-[#00ff88]/15 border border-[#00c96b]/60 dark:border-[#00ff88]/60 text-[#045d32] dark:text-[#00ff88]">
                          {updateStatus.version}
                        </span>
                      )}
                  </div>

                  {updateStatus.releaseNotes && (
                    <div className="rounded-lg bg-black/5 dark:bg-black/30 p-2.5 text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words max-h-28 overflow-y-auto">
                      {updateStatus.releaseNotes}
                    </div>
                  )}

                  {showDownloadButton && (
                    <button
                      type="button"
                      onClick={handleDownloadUpdate}
                      className="w-full min-h-[44px] px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.99] transition-all"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {updateStatus.isDirectApk ? 'Download Update' : 'Open Release Page'}
                      </span>
                    </button>
                  )}

                  {updateStatus.type === 'opened' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Open the downloaded APK from your browser Downloads when finished to update.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 4. Account */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Account
            </h3>
            <div className="p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-900/10 dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {username}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isDemoMode ? 'Local Sample Session' : 'Signed in'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[42px] px-4 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/15 shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" />
                <span>{isDemoMode ? 'Exit Demo' : 'Sign Out'}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
