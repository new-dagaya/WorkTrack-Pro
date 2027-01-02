import React, { Component, ErrorInfo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Pencil,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
  X,
} from 'lucide-react';
import {
  auth,
  deleteAttendanceRecord,
  deleteJobProfile,
  emailToUsername,
  logoutUser,
  onAuthStateChanged,
  saveAttendanceRecord,
  saveJobProfile,
  subscribeToAttendance,
  subscribeToJobs,
  User,
} from './lib/firebase';
import {
  getCurrentTimeHHMM,
  getTodayDateId,
} from './lib/calculations';
import { createDemoDataset } from './lib/demoData';
import {
  ActiveTab,
  AttendanceRecord,
  AttendanceStatus,
  JobProfile,
  ThemeMode,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { CustomSelect, SelectOption } from './components/CustomSelect';
import { DashboardTab } from './components/DashboardTab';
import { AttendanceTab } from './components/AttendanceTab';
import { JobProfileModal } from './components/JobProfileModal';
import { AttendanceLogModal } from './components/AttendanceLogModal';
import { SettingsModal } from './components/SettingsModal';
import { DEFAULT_GITHUB_REPO } from './lib/apkUpdater';
import {
  drainPendingWidgetLogs,
  normalizeWidgetStatus,
  syncCalendarToWidget,
  syncThemeToWidget,
  syncTodayToWidget,
} from './lib/widgetBridge';
import { HOLIDAYS_UPDATED_EVENT, syncSriLankaHolidays } from './data/sriLankaHolidays';
import {
  DEVICE_CALENDAR_AUTO_PROMPTED_KEY,
  DEVICE_CALENDAR_PERMISSION_EVENT,
  DEVICE_CALENDAR_SYNC_KEY,
  hasDeviceCalendarPermission,
  isDeviceCalendarBridgeAvailable,
  isDeviceCalendarSyncEnabled,
  requestDeviceCalendarPermission,
  setDeviceCalendarSyncEnabled,
} from './lib/deviceCalendar';
import { WorkTrackLogo } from './components/WorkTrackLogo';

const THEME_STORAGE_KEY = 'worktrack_theme';
const PIN_STORAGE_KEY = 'worktrack_pin_code';
const REPO_STORAGE_KEY = 'worktrack_github_repo';
const ACTIVE_JOB_STORAGE_KEY = 'worktrack_active_job';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('WorkTrack ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#050807] text-white flex items-center justify-center p-6 safe-top safe-bottom">
          <div className="w-full max-w-md rounded-3xl bg-[#0f1914]/90 border border-[#00ff88]/30 p-6 sm:p-8 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-slate-300 break-words leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] px-5 rounded-xl inline-flex items-center justify-center gap-2 text-sm bg-[#00ff88]/15 hover:bg-[#00ff88]/25 border border-[#00ff88] text-[#00ff88] font-semibold shadow-[0_0_16px_rgba(0,255,136,0.32)] transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function WorkTrackApp() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [pinCode, setPinCode] = useState<string | null>(() => {
    const saved = localStorage.getItem(PIN_STORAGE_KEY);
    return saved && /^\d{4}$/.test(saved) ? saved : null;
  });
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    const saved = localStorage.getItem(PIN_STORAGE_KEY);
    return !(saved && /^\d{4}$/.test(saved));
  });

  const [githubRepo, setGithubRepo] = useState<string>(() => {
    const saved = localStorage.getItem(REPO_STORAGE_KEY);
    if (!saved || saved === 'worktrack-app/worktrack') {
      return DEFAULT_GITHUB_REPO;
    }
    return saved;
  });

  const [calendarSyncEnabled, setCalendarSyncEnabled] = useState<boolean>(() =>
    isDeviceCalendarSyncEnabled()
  );

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [jobs, setJobs] = useState<JobProfile[]>([]);
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const [attendanceByJob, setAttendanceByJob] = useState<
    Record<string, Record<string, AttendanceRecord>>
  >({});

  const [activeJobId, setActiveJobId] = useState<string>(
    () => localStorage.getItem(ACTIVE_JOB_STORAGE_KEY) || ''
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getTodayDateId().slice(0, 7)
  );

  // Modals
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobProfile | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logModalDateId, setLogModalDateId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Toast notifications (used for background sync errors & export confirmations)
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    type: 'error' | 'success' | 'info';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: 'error' | 'success' | 'info' = 'error') => {
      const id = Date.now();
      setToast({ id, message, type });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 4200);
    },
    []
  );

  // Sync Tailwind dark class & browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#050807' : '#f4f9f6');
    }
    syncThemeToWidget(theme);
  }, [theme]);

  // Silently sync future Sri Lanka holidays on startup, listen for READ_CALENDAR, & auto-prompt once on Android
  useEffect(() => {
    syncSriLankaHolidays();
    const onCalendarPerm = (ev: Event) => {
      const granted = Boolean((ev as CustomEvent<{ granted?: boolean }>).detail?.granted);
      if (granted) {
        if (window.localStorage.getItem(DEVICE_CALENDAR_SYNC_KEY) !== 'false') {
          setCalendarSyncEnabled(true);
          setDeviceCalendarSyncEnabled(true);
        }
      } else {
        setCalendarSyncEnabled(false);
        setDeviceCalendarSyncEnabled(false);
      }
    };
    window.addEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, onCalendarPerm);

    if (isDeviceCalendarBridgeAvailable()) {
      const savedSyncPref = window.localStorage.getItem(DEVICE_CALENDAR_SYNC_KEY);
      if (savedSyncPref !== 'false') {
        if (hasDeviceCalendarPermission()) {
          setCalendarSyncEnabled(true);
          setDeviceCalendarSyncEnabled(true);
        } else if (window.localStorage.getItem(DEVICE_CALENDAR_AUTO_PROMPTED_KEY) !== 'true') {
          window.localStorage.setItem(DEVICE_CALENDAR_AUTO_PROMPTED_KEY, 'true');
          void requestDeviceCalendarPermission();
        }
      }
    }

    return () => window.removeEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, onCalendarPerm);
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser && !isDemoMode) {
        setJobs([]);
        setAttendanceByJob({});
        setJobsLoaded(false);
      }
    });
    return unsub;
  }, [isDemoMode]);

  // Subscribe to Firestore Jobs when signed in with Firebase
  useEffect(() => {
    if (isDemoMode || !user) return;
    setJobsLoaded(false);
    const unsub = subscribeToJobs(user.uid, (fetchedJobs) => {
      setJobs(fetchedJobs);
      setJobsLoaded(true);
      setActiveJobId((prev) => {
        if (prev && fetchedJobs.some((j) => j.id === prev)) return prev;
        return fetchedJobs[0]?.id || '';
      });
    });
    return unsub;
  }, [user, isDemoMode]);

  // Subscribe to Firestore Attendance for ALL job profiles (for unified master calendar & widgets)
  const jobIdsKey = useMemo(() => jobs.map((j) => j.id).join('|'), [jobs]);
  useEffect(() => {
    if (isDemoMode || !user || jobs.length === 0) return;
    const unsubs = jobs.map((j) =>
      subscribeToAttendance(user.uid, j.id, (recordsMap) => {
        setAttendanceByJob((prev) => ({
          ...prev,
          [j.id]: recordsMap,
        }));
      })
    );
    return () => {
      unsubs.forEach((unsub) => unsub());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isDemoMode, jobIdsKey]);

  // Persist active job selection locally for 0ms restore
  useEffect(() => {
    if (activeJobId) {
      localStorage.setItem(ACTIVE_JOB_STORAGE_KEY, activeJobId);
    }
  }, [activeJobId]);

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === activeJobId) || jobs[0] || null,
    [jobs, activeJobId]
  );

  const activeRecordsMap = useMemo(() => {
    if (!activeJob) return {};
    return attendanceByJob[activeJob.id] || {};
  }, [attendanceByJob, activeJob]);

  const jobOptions: SelectOption<string>[] = useMemo(
    () =>
      jobs.map((j) => ({
        value: j.id,
        label: j.companyName,
        subtitle: `Shift ${j.defaultInTime}–${j.defaultOutTime} · ${j.quotas?.annual ?? 14}A · ${j.quotas?.casual ?? 7}C · ${j.quotas?.medical ?? 7}M`,
      })),
    [jobs]
  );

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSavePin = (nextPin: string | null) => {
    setPinCode(nextPin);
    if (nextPin) {
      localStorage.setItem(PIN_STORAGE_KEY, nextPin);
    } else {
      localStorage.removeItem(PIN_STORAGE_KEY);
    }
  };

  const handleSaveGithubRepo = (repo: string) => {
    setGithubRepo(repo);
    localStorage.setItem(REPO_STORAGE_KEY, repo);
  };

  const handleToggleCalendarSync = async (nextEnabled: boolean) => {
    if (!nextEnabled) {
      setCalendarSyncEnabled(false);
      setDeviceCalendarSyncEnabled(false);
      return;
    }

    if (isDeviceCalendarBridgeAvailable()) {
      const granted = await requestDeviceCalendarPermission();
      if (granted) {
        setCalendarSyncEnabled(true);
        setDeviceCalendarSyncEnabled(true);
        showToast('Google Calendar sync enabled.', 'success');
      } else {
        setCalendarSyncEnabled(false);
        setDeviceCalendarSyncEnabled(false);
        showToast('Calendar permission is required to read synced phone calendars.', 'error');
      }
      return;
    }

    setCalendarSyncEnabled(true);
    setDeviceCalendarSyncEnabled(true);
    showToast('Preference saved. Synced calendars load automatically on Android APK.', 'info');
  };

  const handleStartDemo = () => {
    const demo = createDemoDataset();
    setIsDemoMode(true);
    setJobs(demo.jobs);
    setAttendanceByJob(demo.attendanceByJob);
    setActiveJobId(demo.jobs[0].id);
    setJobsLoaded(true);
    setSelectedMonthKey(getTodayDateId().slice(0, 7));
  };

  const handleSignOut = async () => {
    setSettingsOpen(false);
    if (isDemoMode) {
      setIsDemoMode(false);
      setJobs([]);
      setAttendanceByJob({});
      setActiveJobId('');
      setJobsLoaded(false);
      return;
    }
    await logoutUser();
  };

  const handleSaveJob = (job: JobProfile) => {
    // 0ms optimistic local state update
    setJobs((prev) => {
      const exists = prev.some((j) => j.id === job.id);
      return exists ? prev.map((j) => (j.id === job.id ? job : j)) : [...prev, job];
    });
    setActiveJobId(job.id);

    if (isDemoMode || !user) return;
    // Sync to Firestore asynchronously in the background (persistentLocalCache handles offline queuing)
    saveJobProfile(user.uid, job).catch((err: unknown) => {
      const detail = err instanceof Error ? err.message : 'Network error';
      showToast(`Cloud sync failed for "${job.companyName}": ${detail}`, 'error');
    });
  };

  const handleDeleteJob = (jobId: string) => {
    // 0ms optimistic local state update
    setJobs((prev) => {
      const remaining = prev.filter((j) => j.id !== jobId);
      if (activeJobId === jobId) {
        setActiveJobId(remaining[0]?.id || '');
      }
      return remaining;
    });

    if (isDemoMode || !user) return;
    deleteJobProfile(user.uid, jobId).catch((err: unknown) => {
      const detail = err instanceof Error ? err.message : 'Network error';
      showToast(`Could not delete job from cloud: ${detail}`, 'error');
    });
  };

  const handleSaveRecord = useCallback(
    (record: AttendanceRecord) => {
      if (!activeJob) return;
      // 0ms optimistic local state update
      setAttendanceByJob((prev) => ({
        ...prev,
        [activeJob.id]: {
          ...(prev[activeJob.id] || {}),
          [record.dateId]: record,
        },
      }));

      if (record.dateId === getTodayDateId()) {
        syncTodayToWidget(record, activeJob, theme);
      }

      if (isDemoMode || !user) return;
      // Fire-and-forget Firestore write (offline cache guarantees instant local persistence)
      saveAttendanceRecord(user.uid, activeJob.id, record).catch((err: unknown) => {
        const detail = err instanceof Error ? err.message : 'Network error';
        showToast(`Cloud sync failed for ${record.dateId}: ${detail}`, 'error');
      });
    },
    [activeJob, isDemoMode, user, showToast, theme]
  );

  const handleDeleteRecord = (dateId: string) => {
    if (!activeJob) return;
    // 0ms optimistic local state update
    setAttendanceByJob((prev) => {
      const nextMap = { ...(prev[activeJob.id] || {}) };
      delete nextMap[dateId];
      return { ...prev, [activeJob.id]: nextMap };
    });

    if (dateId === getTodayDateId()) {
      syncTodayToWidget(null, activeJob, theme);
    }

    if (isDemoMode || !user) return;
    deleteAttendanceRecord(user.uid, activeJob.id, dateId).catch((err: unknown) => {
      const detail = err instanceof Error ? err.message : 'Network error';
      showToast(`Could not delete log for ${dateId}: ${detail}`, 'error');
    });
  };

  // Two-way widget sync: drain logs queued from QuickLogWidgetActivity FIRST, then push current today status
  useEffect(() => {
    if (!activeJob) return;
    let cancelled = false;

    const syncFromWidgetThenPush = async () => {
      const pending = await drainPendingWidgetLogs();
      if (cancelled) return;

      if (pending.length > 0) {
        const latestByDate: Record<string, AttendanceRecord> = { ...activeRecordsMap };
        const todayId = getTodayDateId();
        let todayUpdated = false;

        for (const item of pending) {
          const targetJobId =
            item.jobId && jobs.some((j) => j.id === item.jobId) ? item.jobId : activeJob.id;
          const targetJobRecords =
            targetJobId === activeJob.id ? latestByDate : attendanceByJob[targetJobId] || {};
          const existing = targetJobRecords[item.dateId];
          const nextStatus = normalizeWidgetStatus(item.status);
          const isOffDay =
            nextStatus === AttendanceStatus.FULL_DAY_LEAVE ||
            nextStatus === AttendanceStatus.HOLIDAY;
          const merged: AttendanceRecord = {
            dateId: item.dateId,
            status: nextStatus,
            ...(existing?.leaveCategory ? { leaveCategory: existing.leaveCategory } : {}),
            inTime: item.inTime || (isOffDay ? '' : existing?.inTime || ''),
            outTime: item.outTime || (isOffDay ? '' : existing?.outTime || ''),
            outings: existing?.outings || [],
            notes: existing?.notes || '',
            updatedAt: item.updatedAt || Date.now(),
          };

          if (targetJobId === activeJob.id) {
            latestByDate[item.dateId] = merged;
            if (item.dateId === todayId) todayUpdated = true;
            handleSaveRecord(merged);
          } else {
            setAttendanceByJob((prev) => ({
              ...prev,
              [targetJobId]: {
                ...(prev[targetJobId] || {}),
                [item.dateId]: merged,
              },
            }));
            if (!isDemoMode && user) {
              saveAttendanceRecord(user.uid, targetJobId, merged).catch((err: unknown) => {
                const detail = err instanceof Error ? err.message : 'Network error';
                showToast(`Cloud sync failed for ${item.dateId}: ${detail}`, 'error');
              });
            }
          }
        }

        if (!todayUpdated) {
          syncTodayToWidget(latestByDate[todayId] || null, activeJob, theme);
        }
        return;
      }

      const todayRec = activeRecordsMap[getTodayDateId()] || null;
      syncTodayToWidget(todayRec, activeJob, theme);
      syncCalendarToWidget(activeRecordsMap, activeJob, theme, jobs, attendanceByJob);
    };

    syncFromWidgetThenPush();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromWidgetThenPush();
      }
    };
    const onFocus = () => {
      syncFromWidgetThenPush();
    };
    const onHolidaysUpdated = () => {
      syncCalendarToWidget(activeRecordsMap, activeJob, theme, jobs, attendanceByJob);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener(HOLIDAYS_UPDATED_EVENT, onHolidaysUpdated);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(HOLIDAYS_UPDATED_EVENT, onHolidaysUpdated);
    };
  }, [activeJob, activeRecordsMap, handleSaveRecord, theme, jobs, attendanceByJob, isDemoMode, user, showToast]);

  const handleQuickClockIn = () => {
    if (!activeJob) return;
    const todayId = getTodayDateId();
    const existing = activeRecordsMap[todayId];
    const now = getCurrentTimeHHMM();
    const record: AttendanceRecord = {
      dateId: todayId,
      status: existing?.status || AttendanceStatus.PRESENT,
      ...(existing?.leaveCategory ? { leaveCategory: existing.leaveCategory } : {}),
      inTime: now,
      outTime: existing?.outTime || '',
      outings: existing?.outings || [],
      notes: existing?.notes || '',
      updatedAt: Date.now(),
    };
    handleSaveRecord(record);
  };

  const handleQuickClockOut = () => {
    if (!activeJob) return;
    const todayId = getTodayDateId();
    const existing = activeRecordsMap[todayId];
    const now = getCurrentTimeHHMM();
    const record: AttendanceRecord = {
      dateId: todayId,
      status: existing?.status || AttendanceStatus.PRESENT,
      ...(existing?.leaveCategory ? { leaveCategory: existing.leaveCategory } : {}),
      inTime: existing?.inTime || activeJob.defaultInTime,
      outTime: now,
      outings: existing?.outings || [],
      notes: existing?.notes || '',
      updatedAt: Date.now(),
    };
    handleSaveRecord(record);
  };

  const handleOpenDateLog = (dateId: string) => {
    setLogModalDateId(dateId);
    setLogModalOpen(true);
  };

  // PIN Gate on launch
  if (pinCode && !isUnlocked) {
    return <PinLockScreen expectedPin={pinCode} onUnlock={() => setIsUnlocked(true)} />;
  }

  // Initial Firebase Auth hydration
  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#050807] flex flex-col items-center justify-center gap-3">
        <WorkTrackLogo size={52} />
        <div className="text-xl font-extrabold tracking-tight">
          <span className="text-white">Work</span>
          <span className="text-[#00ff88]">Track</span>
        </div>
      </div>
    );
  }

  // Unauthenticated -> AuthScreen
  if (!user && !isDemoMode) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onStartDemo={handleStartDemo}
      />
    );
  }

  const displayUsername = isDemoMode ? 'demo.user' : emailToUsername(user?.email);

  return (
    <div className="min-h-screen bg-[#f4f9f6] dark:bg-[#050807] text-slate-900 dark:text-white pb-24 md:pb-10 relative overflow-x-clip">
      {/* Atmospheric subtle glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-36 left-1/2 -translate-x-1/2 w-[620px] h-[300px] rounded-full bg-[#00ff88]/12 dark:bg-[#00ff88]/10 blur-[120px]"
      />

      {/* Sticky Top Header with Android safe-area top padding */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#f2fcf7]/85 dark:bg-[#050807]/85 border-b border-[#00c96b]/15 dark:border-[#00ff88]/10 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-[44px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <WorkTrackLogo size={32} />
            <span className="text-xl font-extrabold tracking-tight">
              <span className="text-slate-900 dark:text-white">Work</span>
              <span className="text-[#00b862] dark:text-[#00ff88]">Track</span>
            </span>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'dashboard'
                  ? 'border-[#00b862] dark:border-[#00ff88] text-slate-900 dark:text-[#00ff88]'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'attendance'
                  ? 'border-[#00b862] dark:border-[#00ff88] text-slate-900 dark:text-[#00ff88]'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Attendance &amp; Gate Passes
            </button>
          </nav>

          {/* Top-Right Settings Gear Icon */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open Settings"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/8 hover:text-[#00b862] dark:hover:text-[#00ff88] transition-colors shrink-0"
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 space-y-5 relative z-10">
        {/* MULTI-JOB PROFILE SWITCHER directly below top bar */}
        <section className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <div className="flex-1 min-w-[220px]">
            <CustomSelect
              value={activeJob?.id || ''}
              options={jobOptions}
              onChange={(id) => setActiveJobId(id)}
              placeholder="Select or create a job profile"
              leadingIcon={<Briefcase className="w-4 h-4" />}
              disabled={jobs.length === 0}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeJob && (
              <button
                type="button"
                onClick={() => {
                  setEditingJob(activeJob);
                  setJobModalOpen(true);
                }}
                aria-label="Edit active job profile"
                className="min-h-[44px] px-3.5 rounded-xl glass-card inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00b862]/50 dark:hover:border-[#00ff88]/50 whitespace-nowrap"
              >
                <Pencil className="w-4 h-4 text-[#00b862] dark:text-[#00ff88]" />
                <span>Edit Job</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingJob(null);
                setJobModalOpen(true);
              }}
              className="min-h-[44px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Job</span>
            </button>
          </div>
        </section>

        {/* Empty / Loading Jobs State */}
        {!jobsLoaded && !isDemoMode ? (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading your job profiles...
          </div>
        ) : !activeJob ? (
          <div className="glass-card rounded-3xl p-8 sm:p-10 text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#00b862]/15 dark:bg-[#00ff88]/15 text-[#00b862] dark:text-[#00ff88] flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Add your first Job Profile
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Set your company shift schedule and leave quotas to start tracking attendance and gate passes.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingJob(null);
                setJobModalOpen(true);
              }}
              className="mt-5 min-h-[48px] px-6 rounded-xl inline-flex items-center gap-2 text-sm bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create Job Profile</span>
            </button>
          </div>
        ) : activeTab === 'dashboard' ? (
          <DashboardTab
            job={activeJob}
            jobs={jobs}
            recordsMap={activeRecordsMap}
            allAttendanceByJob={attendanceByJob}
            selectedMonthKey={selectedMonthKey}
            calendarSyncEnabled={calendarSyncEnabled}
            onChangeMonth={setSelectedMonthKey}
            onOpenDateLog={handleOpenDateLog}
            onQuickClockIn={handleQuickClockIn}
            onQuickClockOut={handleQuickClockOut}
          />
        ) : (
          <AttendanceTab
            job={activeJob}
            recordsMap={activeRecordsMap}
            selectedMonthKey={selectedMonthKey}
            onChangeMonth={setSelectedMonthKey}
            onAddLog={(dateId) => handleOpenDateLog(dateId || getTodayDateId())}
            onEditLog={(rec) => handleOpenDateLog(rec.dateId)}
            onDeleteLog={handleDeleteRecord}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#f4f9f6]/92 dark:bg-[#050807]/92 backdrop-blur-xl border-t border-emerald-600/15 dark:border-[#00ff88]/15 safe-bottom"
      >
        <div className="grid grid-cols-2 h-14 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'dashboard'
                ? 'text-[#00a859] dark:text-[#00ff88]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[11px] font-semibold">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === 'attendance'
                ? 'text-[#00a859] dark:text-[#00ff88]'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span className="text-[11px] font-semibold">Attendance</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <JobProfileModal
        isOpen={jobModalOpen}
        editingJob={editingJob}
        canDelete={jobs.length > 1 || !isDemoMode}
        onClose={() => setJobModalOpen(false)}
        onSave={handleSaveJob}
        onDelete={handleDeleteJob}
      />

      {activeJob && (
        <AttendanceLogModal
          isOpen={logModalOpen}
          initialDateId={logModalDateId}
          existingRecord={logModalDateId ? activeRecordsMap[logModalDateId] || null : null}
          job={activeJob}
          onClose={() => setLogModalOpen(false)}
          onSave={handleSaveRecord}
          onDelete={handleDeleteRecord}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        pinCode={pinCode}
        onSavePin={handleSavePin}
        calendarSyncEnabled={calendarSyncEnabled}
        onToggleCalendarSync={handleToggleCalendarSync}
        githubRepo={githubRepo}
        onSaveGithubRepo={handleSaveGithubRepo}
        username={displayUsername}
        isDemoMode={isDemoMode}
        onSignOut={handleSignOut}
      />

      {/* Lightweight Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-sm"
        >
          <div
            className={`px-4 py-3 rounded-2xl glass-elevated shadow-2xl flex items-center gap-2.5 text-xs font-semibold border ${
              toast.type === 'error'
                ? 'border-red-500/40 text-red-700 dark:text-red-300'
                : 'border-[#00b862]/40 dark:border-[#00ff88]/40 text-slate-900 dark:text-[#00ff88]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00b862] dark:text-[#00ff88]" />
            )}
            <span className="flex-1 break-words">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkTrackApp />
    </ErrorBoundary>
  );
}
