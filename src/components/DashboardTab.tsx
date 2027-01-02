import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Hourglass,
  LogIn,
  LogOut,
  Timer,
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, JobProfile } from '../types';
import {
  calculateAnnualQuotaUsage,
  calculateMonthlyStats,
  formatDuration,
  formatMonthLabel,
  formatShortMonthLabel,
  formatTime12h,
  getCurrentTimeHHMM,
  getRecentMonthKeys,
  getTodayDateId,
  isRecordLate,
  pad2,
  parseTimeToMinutes,
  shiftMonthKey,
} from '../lib/calculations';
import {
  getHolidayEmoji,
  getSriLankaHoliday,
  HOLIDAYS_UPDATED_EVENT,
  syncSriLankaHolidays,
} from '../data/sriLankaHolidays';
import {
  DEVICE_CALENDAR_PERMISSION_EVENT,
  getMonthDeviceCalendarEvents,
} from '../lib/deviceCalendar';
import { DayDetailsModal } from './DayDetailsModal';

interface DashboardTabProps {
  job: JobProfile;
  jobs?: JobProfile[];
  recordsMap: Record<string, AttendanceRecord>;
  allAttendanceByJob?: Record<string, Record<string, AttendanceRecord>>;
  selectedMonthKey: string;
  calendarSyncEnabled?: boolean;
  onChangeMonth: (monthKey: string) => void;
  onOpenDateLog: (dateId: string) => void;
  onQuickClockIn: () => Promise<void> | void;
  onQuickClockOut: () => Promise<void> | void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  job,
  jobs,
  recordsMap,
  allAttendanceByJob,
  selectedMonthKey,
  calendarSyncEnabled = false,
  onChangeMonth,
  onOpenDateLog,
  onQuickClockIn,
  onQuickClockOut,
}) => {
  const [chartMetric, setChartMetric] = useState<'days' | 'hours'>('days');
  const [activeTrendIndex, setActiveTrendIndex] = useState<number>(5);
  const [selectedDetailDateId, setSelectedDetailDateId] = useState<string | null>(null);
  const [holidayVersion, setHolidayVersion] = useState<number>(0);
  const [deviceCalendarVersion, setDeviceCalendarVersion] = useState<number>(0);

  const todayId = getTodayDateId();
  const todayRecord = recordsMap[todayId];
  const currentTime = getCurrentTimeHHMM();

  const stats = useMemo(
    () => calculateMonthlyStats(recordsMap, job, selectedMonthKey),
    [recordsMap, job, selectedMonthKey]
  );

  const selectedYear = Number(selectedMonthKey.split('-')[0]) || new Date().getFullYear();

  useEffect(() => {
    const onHolidaysUpdated = () => setHolidayVersion((v) => v + 1);
    window.addEventListener(HOLIDAYS_UPDATED_EVENT, onHolidaysUpdated);
    return () => window.removeEventListener(HOLIDAYS_UPDATED_EVENT, onHolidaysUpdated);
  }, []);

  useEffect(() => {
    if (selectedYear >= new Date().getFullYear()) {
      syncSriLankaHolidays([selectedYear]);
    }
  }, [selectedYear]);

  useEffect(() => {
    const refreshDeviceCal = () => setDeviceCalendarVersion((v) => v + 1);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshDeviceCal();
    };
    window.addEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, refreshDeviceCal);
    window.addEventListener('focus', refreshDeviceCal);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, refreshDeviceCal);
      window.removeEventListener('focus', refreshDeviceCal);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const monthDeviceEvents = useMemo(() => {
    if (!calendarSyncEnabled) return {};
    return getMonthDeviceCalendarEvents(selectedMonthKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarSyncEnabled, selectedMonthKey, deviceCalendarVersion]);

  const masterDayEntries = useMemo(() => {
    const grouped: Record<
      string,
      Array<{ job: JobProfile; record: AttendanceRecord; isLate: boolean }>
    > = {};
    const jobList = jobs && jobs.length > 0 ? jobs : [job];
    for (const j of jobList) {
      const mapForJob = j.id === job.id ? recordsMap : allAttendanceByJob?.[j.id] || {};
      for (const [dateId, rec] of Object.entries(mapForJob)) {
        if (!rec?.status) continue;
        if (!grouped[dateId]) grouped[dateId] = [];
        grouped[dateId].push({
          job: j,
          record: rec,
          isLate: isRecordLate(rec, j),
        });
      }
    }
    return grouped;
  }, [jobs, job, recordsMap, allAttendanceByJob]);

  const annualUsage = useMemo(
    () => calculateAnnualQuotaUsage(recordsMap, selectedYear),
    [recordsMap, selectedYear]
  );

  const trendSeries = useMemo(() => {
    const keys = getRecentMonthKeys(selectedMonthKey, 6);
    return keys.map((k) => ({
      key: k,
      shortLabel: formatShortMonthLabel(k),
      ...calculateMonthlyStats(recordsMap, job, k),
    }));
  }, [recordsMap, job, selectedMonthKey]);

  const maxChartValue = useMemo(() => {
    if (chartMetric === 'hours') {
      const maxHrs = Math.max(...trendSeries.map((s) => s.totalWorkedMinutes / 60), 160);
      return maxHrs * 1.12;
    }
    return Math.max(...trendSeries.map((s) => s.workingDays), 24);
  }, [trendSeries, chartMetric]);

  // Calendar grid generation for selectedMonthKey (Sri Lankan week layout: Mon to Sun)
  const calendarCells = useMemo(() => {
    const [y, m] = selectedMonthKey.split('-').map(Number);
    const firstDayDow = new Date(y, (m || 1) - 1, 1).getDay(); // 0=Sun..6=Sat
    const mondayOffset = (firstDayDow + 6) % 7; // 0=Mon..6=Sun
    const totalDays = new Date(y, m || 1, 0).getDate();

    const cells: Array<{ day: number | null; dateId: string | null; isSunday: boolean }> = [];
    for (let i = 0; i < mondayOffset; i++) {
      cells.push({ day: null, dateId: null, isSunday: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      const colIndex = (mondayOffset + d - 1) % 7;
      cells.push({
        day: d,
        dateId: `${selectedMonthKey}-${pad2(d)}`,
        isSunday: colIndex === 6,
      });
    }
    return cells;
  }, [selectedMonthKey]);

  // Elapsed shift time for today if clocked in
  const todayElapsedText = useMemo(() => {
    if (!todayRecord?.inTime) return null;
    const inMins = parseTimeToMinutes(todayRecord.inTime);
    const outMins = todayRecord.outTime
      ? parseTimeToMinutes(todayRecord.outTime)
      : parseTimeToMinutes(currentTime);
    if (inMins === null || outMins === null || outMins < inMins) return null;
    return formatDuration(outMins - inMins);
  }, [todayRecord, currentTime]);

  const totalLeavesThisMonth =
    stats.fullLeaveDays + stats.halfDays * 0.5 + stats.shortLeaveCount;

  const remainingAnnual = Math.max(0, (job.quotas?.annual ?? 14) - annualUsage.annual);
  const remainingCasual = Math.max(0, (job.quotas?.casual ?? 7) - annualUsage.casual);
  const remainingMedical = Math.max(0, (job.quotas?.medical ?? 7) - annualUsage.medical);
  const remainingShort = Math.max(0, (job.quotas?.shortLeave ?? 2) - stats.shortLeaveCount);

  const selectedTrendPoint = trendSeries[activeTrendIndex] || trendSeries[trendSeries.length - 1];
  const avgDailyMinutes =
    stats.workingDays > 0 ? stats.totalWorkedMinutes / stats.workingDays : 0;

  return (
    <div className="space-y-5">
      {/* Top Grid: Attendance Calendar (very top) + Quick Clock In/Out */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* TOP ATTENDANCE CALENDAR */}
        <section className="lg:col-span-7 rounded-3xl p-4 sm:p-5 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/90 via-white/90 to-[#e3f9ed]/90 dark:from-[#081710]/90 dark:via-[#06110c]/90 dark:to-[#091a12]/90 border border-[#00c96b]/35 dark:border-[#00ff88]/25 shadow-[0_8px_24px_rgba(0,201,107,0.10)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.12)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonthKey, -1))}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-slate-900/5 dark:bg-white/5 hover:bg-emerald-500/15 dark:hover:bg-[#00ff88]/15 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight text-center">
              {formatMonthLabel(selectedMonthKey)}
            </h2>

            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonthKey, 1))}
              aria-label="Next month"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-slate-900/5 dark:bg-white/5 hover:bg-emerald-500/15 dark:hover:bg-[#00ff88]/15 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* 7-column Day Headers (Mon -> Sun, with Red Sunday) */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className={`text-center text-[11px] font-semibold py-1 ${
                  day === 'Sun'
                    ? 'text-[#ef4444]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          {/* 7-column Date Grid — Larger bold date, subtle cell borders, glowing Today border, attendance dots + mini emojis */}
          <div key={`${selectedMonthKey}-${holidayVersion}-${deviceCalendarVersion}-${calendarSyncEnabled ? '1' : '0'}`} className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateId) {
                return <div key={`empty-${idx}`} className="h-12 sm:h-[54px]" />;
              }

              const dayEntries = masterDayEntries[cell.dateId] || [];
              const rec = recordsMap[cell.dateId];
              const isLateDay = dayEntries.some((entry) => entry.isLate);
              const hasLoggedHoliday = dayEntries.some(
                (entry) => entry.record.status === AttendanceStatus.HOLIDAY
              );
              const holiday = getSriLankaHoliday(cell.dateId);
              const deviceDay = monthDeviceEvents[cell.dateId];
              const hasMergedHoliday = Boolean(
                holiday ||
                  (deviceDay && deviceDay.holidays.length > 0) ||
                  hasLoggedHoliday
              );
              const hasBirthday = Boolean(deviceDay && deviceDay.birthdays.length > 0);
              const hasPersonalEvent = Boolean(deviceDay && deviceDay.events.length > 0);
              const mergedHolidayName = holiday?.name || deviceDay?.holidays[0]?.title || null;
              const isToday = cell.dateId === todayId;
              const dotDelayMs = Math.min((cell.day - 1) * 14, 340);

              const statusDots: string[] = [];
              const pushDot = (color: string) => {
                if (!statusDots.includes(color)) statusDots.push(color);
              };
              const entriesForDots =
                dayEntries.length > 0
                  ? dayEntries
                  : rec
                  ? [{ job, record: rec, isLate: isRecordLate(rec, job) }]
                  : [];
              for (const entry of entriesForDots) {
                const st = entry.record.status;
                if (st === AttendanceStatus.PRESENT) {
                  pushDot('#00ff88'); // Neon Green: Present
                  if (entry.isLate) {
                    pushDot('#06b6d4'); // Electric Cyan: Late
                  }
                } else if (st === AttendanceStatus.SHORT_LEAVE) {
                  pushDot('#00ff88'); // Worked shift
                  pushDot('#ffaa00'); // Amber: Short Leave
                } else if (
                  st === AttendanceStatus.HALF_DAY_MORNING ||
                  st === AttendanceStatus.HALF_DAY_EVENING
                ) {
                  pushDot('#ffaa00'); // Amber: Half Day
                } else if (st === AttendanceStatus.FULL_DAY_LEAVE) {
                  pushDot('#ff4444'); // Red: Full Day Leave
                }
              }

              const cellEmojis: string[] = [];
              if (hasMergedHoliday) {
                const emoji = getHolidayEmoji(mergedHolidayName);
                if (!cellEmojis.includes(emoji)) cellEmojis.push(emoji);
              }
              if (hasBirthday && !cellEmojis.includes('🎂')) {
                cellEmojis.push('🎂');
              }
              if (hasPersonalEvent && !cellEmojis.includes('📅')) {
                cellEmojis.push('📅');
              }

              const cellSurfaceClass = isToday
                ? 'border-2 border-[#00ff88] bg-[#00ff88]/15 shadow-[0_0_14px_rgba(0,255,136,0.5)]'
                : hasMergedHoliday
                ? 'border border-[#a855f7]/45 bg-[#a855f7]/10 dark:bg-[#a855f7]/12 hover:bg-[#a855f7]/18'
                : 'border border-[#00c96b]/20 dark:border-[#00ff88]/15 hover:bg-slate-900/5 dark:hover:bg-white/5';

              const dateNumberClass = cell.isSunday
                ? 'text-[#ef4444]'
                : isToday
                ? 'text-[#008f4c] dark:text-[#00ff88]'
                : 'text-slate-800 dark:text-slate-100';

              return (
                <button
                  key={cell.dateId}
                  type="button"
                  onClick={() => setSelectedDetailDateId(cell.dateId!)}
                  title={mergedHolidayName || deviceDay?.birthdays[0]?.title || deviceDay?.events[0]?.title || undefined}
                  aria-label={`View details for ${cell.dateId}${mergedHolidayName ? ` (${mergedHolidayName})` : ''}${isLateDay ? ' (Late)' : ''}${hasBirthday ? ' (Birthday)' : ''}${hasPersonalEvent ? ' (Event)' : ''}`}
                  className={`group h-12 sm:h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${cellSurfaceClass}`}
                >
                  <span
                    className={`text-sm sm:text-base font-bold font-mono-tabular leading-none transition-transform duration-150 group-hover:scale-105 ${dateNumberClass}`}
                  >
                    {cell.day}
                  </span>
                  <div className="flex items-center justify-center gap-0.5 h-3 leading-none">
                    {statusDots.map((color, dotIdx) => (
                      <span
                        key={`${color}-${dotIdx}`}
                        className="w-1.5 h-1.5 rounded-full wt-calendar-dot"
                        style={{
                          backgroundColor: color,
                          boxShadow: `0 0 5px ${color}`,
                          animationDelay: `${dotDelayMs + dotIdx * 40}ms`,
                        }}
                      />
                    ))}
                    {cellEmojis.map((emoji) => (
                      <span
                        key={emoji}
                        aria-hidden="true"
                        className="text-[10px] leading-none"
                      >
                        {emoji}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Accessible Legend (Attendance Dots + Holiday/Event Mini Emojis) */}
          <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <span className="group inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span className="w-2 h-2 rounded-full bg-[#00ff88] wt-legend-dot" />
              <span>Present</span>
            </span>
            <span className="group inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span className="w-2 h-2 rounded-full bg-[#06b6d4] wt-legend-dot" />
              <span>Late</span>
            </span>
            <span className="group inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span className="w-2 h-2 rounded-full bg-[#ffaa00] wt-legend-dot" />
              <span>Half / Short</span>
            </span>
            <span className="group inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span className="w-2 h-2 rounded-full bg-[#ff4444] wt-legend-dot" />
              <span>Full Leave</span>
            </span>
            <span className="inline-flex items-center gap-1 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span aria-hidden="true" className="text-[11px] leading-none">🌕</span>
              <span>Poya</span>
            </span>
            <span className="inline-flex items-center gap-1 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span aria-hidden="true" className="text-[11px] leading-none">🎉</span>
              <span>Holiday</span>
            </span>
            <span className="inline-flex items-center gap-1 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span aria-hidden="true" className="text-[11px] leading-none">🎂</span>
              <span>Birthday</span>
            </span>
            <span className="inline-flex items-center gap-1 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span aria-hidden="true" className="text-[11px] leading-none">📅</span>
              <span>Event</span>
            </span>
          </div>
        </section>

        {/* QUICK CLOCK IN / CLOCK OUT CARD */}
        <section className="lg:col-span-5 rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Today&apos;s Shift
              </h2>
              <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {todayId}
              </span>
            </div>

            <div className="mt-3 p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/70 dark:border-[#00ff88]/15">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>
                  Status:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {todayRecord ? todayRecord.status : 'Not clocked in yet'}
                  </strong>
                  {isRecordLate(todayRecord, job) && (
                    <span className="ml-1.5 text-[11px] font-semibold text-cyan-600 dark:text-[#06b6d4]">
                      · Late
                    </span>
                  )}
                </span>
                {todayElapsedText && (
                  <span className="font-mono-tabular text-[#00a859] dark:text-[#00ff88] font-semibold">
                    {todayElapsedText}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Clock In
                  </span>
                  <span className="block text-base font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
                    {todayRecord?.inTime ? formatTime12h(todayRecord.inTime) : '--:--'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Clock Out
                  </span>
                  <span className="block text-base font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
                    {todayRecord?.outTime ? formatTime12h(todayRecord.outTime) : '--:--'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onQuickClockIn}
              className="min-h-[48px] px-3 rounded-2xl flex items-center justify-center gap-2 text-sm bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Clock In Now</span>
            </button>

            <button
              type="button"
              onClick={onQuickClockOut}
              className="min-h-[48px] px-3 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm bg-slate-900/8 dark:bg-white/8 text-slate-900 dark:text-white border border-slate-300 dark:border-[#00ff88]/30 hover:border-[#00b862] dark:hover:border-[#00ff88] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0 text-[#00b862] dark:text-[#00ff88]" />
              <span>Clock Out Now</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenDateLog(todayId)}
            className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#00b862] dark:hover:text-[#00ff88] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"
          >
            Add Gate Pass or Edit Today&apos;s Details
          </button>
        </section>
      </div>

      {/* MONTHLY SUMMARY CARDS */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="wt-summary-card wt-delay-0 rounded-2xl p-4 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Working Days</span>
            <CalendarCheck className="w-4 h-4 text-[#00b862] dark:text-[#00ff88] wt-summary-icon" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono-tabular text-slate-900 dark:text-white">
            {stats.workingDays}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.presentDays} full
            {stats.lateDays > 0 ? ` (${stats.lateDays} late)` : ''} · {stats.halfDays} half ·{' '}
            {stats.holidayDays} holiday
          </p>
        </div>

        <div className="wt-summary-card wt-delay-1 rounded-2xl p-4 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Leaves Taken</span>
            <Clock className="w-4 h-4 text-amber-500 wt-summary-icon" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono-tabular text-slate-900 dark:text-white">
            {totalLeavesThisMonth}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-snug">
            Rem: {remainingAnnual}A · {remainingCasual}C · {remainingMedical}M · {remainingShort}S
          </p>
        </div>

        <div className="wt-summary-card wt-delay-2 rounded-2xl p-4 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Outings</span>
            <Timer className="w-4 h-4 text-sky-500 dark:text-sky-400 wt-summary-icon" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono-tabular text-slate-900 dark:text-white">
            {formatDuration(stats.totalOutingMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            OT Logged: {formatDuration(stats.otMinutes)}
          </p>
        </div>

        <div className="wt-summary-card wt-delay-3 rounded-2xl p-4 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Worked Hours</span>
            <Hourglass className="w-4 h-4 text-[#00b862] dark:text-[#00ff88] wt-summary-icon" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold font-mono-tabular text-[#009950] dark:text-[#00ff88] truncate">
            {formatDuration(stats.totalWorkedMinutes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Avg {avgDailyMinutes > 0 ? formatDuration(avgDailyMinutes) : '0m'} / day
          </p>
        </div>
      </section>

      {/* 6-MONTH ATTENDANCE & WORKED HOURS TREND CHART (PURE SVG/CSS) */}
      <section className="rounded-3xl p-4 sm:p-6 backdrop-blur-xl bg-gradient-to-br from-[#e8fbf1]/85 via-white/88 to-[#e3f9ed]/85 dark:from-[#081710]/85 dark:via-[#06110c]/88 dark:to-[#091a12]/85 border border-[#00c96b]/25 dark:border-[#00ff88]/20 shadow-[0_8px_24px_rgba(0,201,107,0.08)] dark:shadow-[0_8px_24px_rgba(0,255,136,0.10)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              6-Month Attendance Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {selectedTrendPoint.monthLabel}:{' '}
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-[#00ff88]">
                {selectedTrendPoint.workingDays} working days
              </span>{' '}
              · {formatDuration(selectedTrendPoint.totalWorkedMinutes)} worked
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900/5 dark:bg-white/5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartMetric('days')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                chartMetric === 'days'
                  ? 'bg-white dark:bg-[#0f1d16] text-slate-900 dark:text-[#00ff88] shadow-sm border border-emerald-600/20 dark:border-[#00ff88]/30'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Working Days
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('hours')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                chartMetric === 'hours'
                  ? 'bg-white dark:bg-[#0f1d16] text-slate-900 dark:text-[#00ff88] shadow-sm border border-emerald-600/20 dark:border-[#00ff88]/30'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Worked Hours
            </button>
          </div>
        </div>

        {/* Pure CSS/SVG Responsive Bar Chart */}
        <div className="relative h-52 sm:h-56 w-full flex flex-col justify-end">
          {/* Subtle horizontal guide lines */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-[calc(100%-28px)] pointer-events-none"
            preserveAspectRatio="none"
          >
            {[0.25, 0.5, 0.75, 1].map((line) => (
              <line
                key={line}
                x1="0"
                y1={`${(1 - line) * 100}%`}
                x2="100%"
                y2={`${(1 - line) * 100}%`}
                stroke="currentColor"
                className="text-slate-300/60 dark:text-white/10"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            ))}
          </svg>

          <div className="relative z-10 grid grid-cols-6 gap-2 sm:gap-4 items-end h-[calc(100%-28px)] px-1">
            {trendSeries.map((item, idx) => {
              const rawVal =
                chartMetric === 'hours' ? item.totalWorkedMinutes / 60 : item.workingDays;
              const pct = Math.max(6, Math.min(100, Math.round((rawVal / maxChartValue) * 100)));
              const isActive = idx === activeTrendIndex;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTrendIndex(idx)}
                  className="h-full flex flex-col items-center justify-end group focus:outline-none"
                >
                  <span
                    className={`mb-1.5 text-[10px] sm:text-xs font-mono-tabular font-semibold transition-opacity ${
                      isActive
                        ? 'opacity-100 text-[#009950] dark:text-[#00ff88]'
                        : 'opacity-70 group-hover:opacity-100 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {chartMetric === 'hours'
                      ? `${Math.round(item.totalWorkedMinutes / 60)}h`
                      : `${item.workingDays}d`}
                  </span>
                  <div className="w-full max-w-[44px] h-full flex items-end justify-center">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 ${
                        isActive
                          ? 'bg-gradient-to-t from-[#00a859] to-[#00ff88] shadow-[0_0_18px_-3px_rgba(0,255,136,0.65)]'
                          : 'bg-[#00b862]/30 dark:bg-[#00ff88]/25 group-hover:bg-[#00b862]/55 dark:group-hover:bg-[#00ff88]/45'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 mt-2 px-1">
            {trendSeries.map((item, idx) => (
              <span
                key={item.key}
                className={`text-center text-xs font-medium ${
                  idx === activeTrendIndex
                    ? 'text-slate-900 dark:text-[#00ff88] font-bold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.shortLabel}
              </span>
            ))}
          </div>
        </div>
      </section>

      <DayDetailsModal
        dateId={selectedDetailDateId}
        record={selectedDetailDateId ? recordsMap[selectedDetailDateId] || null : null}
        entries={selectedDetailDateId ? masterDayEntries[selectedDetailDateId] || [] : []}
        job={job}
        deviceEvents={selectedDetailDateId ? monthDeviceEvents[selectedDetailDateId] || null : null}
        onClose={() => setSelectedDetailDateId(null)}
        onEditLog={onOpenDateLog}
      />
    </div>
  );
};
