import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  LogOut,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ThemeMode } from '../types';

export const APP_VERSION = '1.0.0';
export const DEFAULT_GITHUB_REPO = 'worktrack-app/worktrack';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  pinCode: string | null;
  onSavePin: (pin: string | null) => void;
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
  html_url?: string;
  assets?: ReleaseAsset[];
}

function compareSemver(latest: string, current: string): number {
  const cleanA = latest.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = current.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length);
  for (let i = 0; i < len; i++) {
    const a = cleanA[i] || 0;
    const b = cleanB[i] || 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  pinCode,
  onSavePin,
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
  const [updateStatus, setUpdateStatus] = useState<{
    type: 'latest' | 'available' | 'error';
    message: string;
    downloadUrl?: string;
    version?: string;
  } | null>(null);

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
      const latestTag = data.tag_name || 'v1.0.0';
      const apkAsset = (data.assets || []).find((a) => a.name.toLowerCase().endsWith('.apk'));
      const downloadUrl = apkAsset?.browser_download_url || data.html_url;

      if (compareSemver(latestTag, APP_VERSION) > 0) {
        setUpdateStatus({
          type: 'available',
          version: latestTag,
          message: `New APK release ${latestTag} is available.`,
          downloadUrl,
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
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold bg-[#00b862] dark:bg-[#00ff88] text-white dark:text-[#04120b] whitespace-nowrap"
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

          {/* 3. In-App APK Update Checker */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              In-App APK Updates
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
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="owner/worktrack"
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
                  className={`p-3 rounded-xl text-xs space-y-2 border ${
                    updateStatus.type === 'available'
                      ? 'bg-[#00b862]/10 dark:bg-[#00ff88]/12 border-[#00b862]/30 dark:border-[#00ff88]/35 text-slate-900 dark:text-white'
                      : updateStatus.type === 'latest'
                      ? 'bg-slate-900/5 dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200'
                      : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {updateStatus.type !== 'error' && (
                      <CheckCircle2 className="w-4 h-4 text-[#00a859] dark:text-[#00ff88] shrink-0" />
                    )}
                    <span>{updateStatus.message}</span>
                  </div>
                  {updateStatus.type === 'available' && updateStatus.downloadUrl && (
                    <a
                      href={updateStatus.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 font-bold bg-[#00b862] dark:bg-[#00ff88] text-white dark:text-[#04120b]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download APK ({updateStatus.version})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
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
