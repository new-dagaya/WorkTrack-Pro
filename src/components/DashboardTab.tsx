import React, { useMemo, useState } from 'react';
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
import { AttendanceRecord, JobProfile } from '../types';
import {
  calculateAnnualQuotaUsage,
  calculateMonthlyStats,
  formatDuration,
  formatMonthLabel,
  formatShortMonthLabel,
  formatTime12h,
  getCalendarDotColor,
  getCurrentTimeHHMM,
  getRecentMonthKeys,
  getTodayDateId,
  isRecordLate,
  pad2,
  parseTimeToMinutes,
  shiftMonthKey,
} from '../lib/calculations';

interface DashboardTabProps {
  job: JobProfile;
  recordsMap: Record<string, AttendanceRecord>;
  selectedMonthKey: string;
  onChangeMonth: (monthKey: string) => void;
  onOpenDateLog: (dateId: string) => void;
  onQuickClockIn: () => Promise<void> | void;
  onQuickClockOut: () => Promise<void> | void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  job,
  recordsMap,
  selectedMonthKey,
  onChangeMonth,
  onOpenDateLog,
  onQuickClockIn,
  onQuickClockOut,
}) => {
  const [chartMetric, setChartMetric] = useState<'days' | 'hours'>('days');
  const [activeTrendIndex, setActiveTrendIndex] = useState<number>(5);

  const todayId = getTodayDateId();
  const todayRecord = recordsMap[todayId];
  const currentTime = getCurrentTimeHHMM();

  const stats = useMemo(
    () => calculateMonthlyStats(recordsMap, job, selectedMonthKey),
    [recordsMap, job, selectedMonthKey]
  );

  const selectedYear = Number(selectedMonthKey.split('-')[0]) || new Date().getFullYear();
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

  // Calendar grid generation for selectedMonthKey
  const calendarCells = useMemo(() => {
    const [y, m] = selectedMonthKey.split('-').map(Number);
    const firstDayDow = new Date(y, (m || 1) - 1, 1).getDay();
    const totalDays = new Date(y, m || 1, 0).getDate();

    const cells: Array<{ day: number | null; dateId: string | null }> = [];
    for (let i = 0; i < firstDayDow; i++) {
      cells.push({ day: null, dateId: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        dateId: `${selectedMonthKey}-${pad2(d)}`,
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
        <section className="lg:col-span-7 glass-card rounded-3xl p-4 sm:p-5">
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

          {/* 7-column Day Headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 py-1"
              >
                {day}
              </div>
            ))}
          </div>

          {/* 7-column Date Grid — Strictly ONLY date number + single centered dot underneath */}
          <div key={selectedMonthKey} className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateId) {
                return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
              }

              const rec = recordsMap[cell.dateId];
              const isLateDay = isRecordLate(rec, job);
              const dotColor = getCalendarDotColor(rec?.status, isLateDay);
              const isToday = cell.dateId === todayId;
              const dotDelayMs = Math.min((cell.day - 1) * 14, 340);

              return (
                <button
                  key={cell.dateId}
                  type="button"
                  onClick={() => onOpenDateLog(cell.dateId!)}
                  aria-label={`Open attendance log for ${cell.dateId}${isLateDay ? ' (Late)' : ''}`}
                  className={`group h-11 sm:h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                    isToday
                      ? 'bg-[#00b862]/15 dark:bg-[#00ff88]/15 ring-1 ring-[#00b862] dark:ring-[#00ff88]'
                      : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span
                    className={`text-xs sm:text-sm font-semibold font-mono-tabular leading-none transition-transform duration-150 group-hover:scale-105 ${
                      isToday
                        ? 'text-[#008f4c] dark:text-[#00ff88] font-bold'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {cell.day}
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${dotColor ? 'wt-calendar-dot' : ''}`}
                    style={{
                      backgroundColor: dotColor ?? 'transparent',
                      boxShadow: dotColor ? `0 0 6px ${dotColor}` : 'none',
                      animationDelay: dotColor ? `${dotDelayMs}ms` : undefined,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Accessible Legend */}
          <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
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
            <span className="group inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white">
              <span className="w-2 h-2 rounded-full bg-[#a855f7] wt-legend-dot" />
              <span>Holiday</span>
            </span>
          </div>
        </section>

        {/* QUICK CLOCK IN / CLOCK OUT CARD */}
        <section className="lg:col-span-5 glass-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4">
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
              className="min-h-[48px] px-3 rounded-2xl flex items-center justify-center gap-2 font-bold text-sm bg-[#00b862] dark:bg-[#00ff88] text-white dark:text-[#04120b] neon-glow-btn hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap"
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
        <div className="glass-card wt-summary-card wt-delay-0 rounded-2xl p-4">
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

        <div className="glass-card wt-summary-card wt-delay-1 rounded-2xl p-4">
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

        <div className="glass-card wt-summary-card wt-delay-2 rounded-2xl p-4">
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

        <div className="glass-card wt-summary-card wt-delay-3 rounded-2xl p-4">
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
      <section className="glass-card rounded-3xl p-4 sm:p-6">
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
    </div>
  );
};
