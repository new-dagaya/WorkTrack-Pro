import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileSpreadsheet,
  Palmtree,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, JobProfile } from '../types';
import {
  formatDayHeading,
  formatDuration,
  formatMonthLabel,
  formatTime12h,
  getMonthKey,
  getOutingDurationMinutes,
  getRecordOtMinutes,
  getRecordWorkedMinutes,
  getTodayDateId,
  getTotalOutingsMinutes,
  isRecordLate,
  shiftMonthKey,
} from '../lib/calculations';
import { exportMonthlyExcel } from '../lib/excelExport';

interface AttendanceTabProps {
  job: JobProfile;
  recordsMap: Record<string, AttendanceRecord>;
  selectedMonthKey: string;
  onChangeMonth: (monthKey: string) => void;
  onAddLog: (dateId?: string) => void;
  onEditLog: (record: AttendanceRecord) => void;
  onDeleteLog: (dateId: string) => void;
  onNotify?: (message: string, type?: 'error' | 'success' | 'info') => void;
}

type StatusFilter = 'all' | 'present' | 'late' | 'leaves' | 'outings' | 'holidays';

function getStatusVisuals(status: AttendanceStatus) {
  switch (status) {
    case AttendanceStatus.PRESENT:
      return {
        colorClass:
          'text-[#008f4c] dark:text-[#00ff88] bg-[#00b862]/12 dark:bg-[#00ff88]/12 border-[#00b862]/25 dark:border-[#00ff88]/25',
        icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
      };
    case AttendanceStatus.HALF_DAY_MORNING:
    case AttendanceStatus.HALF_DAY_EVENING:
    case AttendanceStatus.SHORT_LEAVE:
      return {
        colorClass:
          'text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-500/30',
        icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
      };
    case AttendanceStatus.FULL_DAY_LEAVE:
      return {
        colorClass: 'text-red-700 dark:text-red-300 bg-red-500/12 border-red-500/30',
        icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
      };
    case AttendanceStatus.HOLIDAY:
      return {
        colorClass:
          'text-purple-700 dark:text-purple-300 bg-purple-500/12 border-purple-500/30',
        icon: <Palmtree className="w-3.5 h-3.5 shrink-0" />,
      };
    default:
      return {
        colorClass: 'text-slate-700 dark:text-slate-300 bg-slate-500/10 border-slate-500/20',
        icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />,
      };
  }
}

export const AttendanceTab: React.FC<AttendanceTabProps> = ({
  job,
  recordsMap,
  selectedMonthKey,
  onChangeMonth,
  onAddLog,
  onEditLog,
  onDeleteLog,
  onNotify,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [exporting, setExporting] = useState(false);

  const monthRecords = useMemo(() => {
    return Object.values(recordsMap)
      .filter((r) => getMonthKey(r.dateId) === selectedMonthKey)
      .filter((r) => {
        if (filter === 'all') return true;
        if (filter === 'present') return r.status === AttendanceStatus.PRESENT;
        if (filter === 'late') return isRecordLate(r, job);
        if (filter === 'leaves') {
          return (
            r.status === AttendanceStatus.FULL_DAY_LEAVE ||
            r.status === AttendanceStatus.HALF_DAY_MORNING ||
            r.status === AttendanceStatus.HALF_DAY_EVENING ||
            r.status === AttendanceStatus.SHORT_LEAVE
          );
        }
        if (filter === 'outings') return (r.outings || []).length > 0;
        if (filter === 'holidays') return r.status === AttendanceStatus.HOLIDAY;
        return true;
      })
      .sort((a, b) => b.dateId.localeCompare(a.dateId));
  }, [recordsMap, selectedMonthKey, filter, job]);

  const filterButtons: Array<{ key: StatusFilter; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'present', label: 'Present' },
    { key: 'late', label: 'Late' },
    { key: 'leaves', label: 'Leaves' },
    { key: 'outings', label: 'Gate Passes' },
    { key: 'holidays', label: 'Holidays' },
  ];

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await exportMonthlyExcel(job, recordsMap, selectedMonthKey);
      if (result.method === 'downloaded') {
        onNotify?.(`Exported ${result.fileName}`, 'success');
      }
    } catch (err) {
      console.error('Excel export failed:', err);
      onNotify?.('Failed to export Excel report. Please try again.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <section className="glass-card rounded-3xl p-4 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Month Switcher */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonthKey, -1))}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-slate-900/5 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15 dark:hover:bg-[#00ff88]/15"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-slate-900 dark:text-white px-2 whitespace-nowrap">
              {formatMonthLabel(selectedMonthKey)}
            </h2>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonthKey, 1))}
              aria-label="Next month"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-slate-900/5 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15 dark:hover:bg-[#00ff88]/15"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting}
              className="min-h-[44px] px-3.5 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-semibold border border-emerald-600/25 dark:border-[#00ff88]/30 text-slate-800 dark:text-[#00ff88] bg-emerald-500/5 dark:bg-[#00ff88]/8 hover:bg-emerald-500/12 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>{exporting ? 'Exporting...' : 'Export Excel'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAddLog(getTodayDateId())}
              className="min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>Add Log</span>
            </button>
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filterButtons.map((btn) => {
            const active = filter === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => setFilter(btn.key)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)]'
                    : 'bg-slate-900/5 dark:bg-white/5 border border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mobile Vertical Card Feed (NO horizontal tables) */}
      {monthRecords.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No logs found for {formatMonthLabel(selectedMonthKey)}
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Tap &ldquo;Add Log&rdquo; or click any date on the calendar to record attendance or gate passes.
          </p>
          <button
            type="button"
            onClick={() => onAddLog(getTodayDateId())}
            className="mt-4 min-h-[44px] px-5 rounded-xl inline-flex items-center gap-2 text-sm bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Log First Entry</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {monthRecords.map((record) => {
            const { dayName, formatted } = formatDayHeading(record.dateId);
            const visuals = getStatusVisuals(record.status);
            const workedMins = getRecordWorkedMinutes(record);
            const otMins = getRecordOtMinutes(record, job);
            const outings = record.outings || [];
            const totalOutingMins = getTotalOutingsMinutes(outings);
            const isLate = isRecordLate(record, job);

            return (
              <article
                key={record.dateId}
                className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3"
              >
                {/* Top row: Date/Day + Status Badge + Edit/Delete */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span>{dayName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{record.dateId}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatted}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 ${visuals.colorClass} px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap`}
                      >
                        {visuals.icon}
                        <span>
                          {record.status}
                          {record.leaveCategory ? ` · ${record.leaveCategory}` : ''}
                        </span>
                      </span>
                      {isLate && (
                        <span className="inline-flex items-center gap-1 text-cyan-700 dark:text-[#06b6d4] bg-[#06b6d4]/12 border border-[#06b6d4]/35 px-2 py-1 rounded-lg text-xs font-semibold whitespace-nowrap">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Late</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditLog(record)}
                      aria-label={`Edit log for ${record.dateId}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5 hover:text-[#00b862] dark:hover:text-[#00ff88] transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(record.dateId)}
                      aria-label={`Delete log for ${record.dateId}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-red-500/10 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* In / Out Times */}
                {(record.inTime || record.outTime) && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs">
                    <span className="px-2.5 py-1.5 rounded-xl bg-slate-900/5 dark:bg-white/[0.05] font-mono-tabular text-slate-800 dark:text-slate-100">
                      In: <strong>{record.inTime ? formatTime12h(record.inTime) : '--:--'}</strong>
                    </span>
                    <span className="px-2.5 py-1.5 rounded-xl bg-slate-900/5 dark:bg-white/[0.05] font-mono-tabular text-slate-800 dark:text-slate-100">
                      Out: <strong>{record.outTime ? formatTime12h(record.outTime) : '--:--'}</strong>
                    </span>
                    {workedMins > 0 && (
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-300 ml-auto">
                        Worked {formatDuration(workedMins)}
                        {otMins > 0 && (
                          <span className="text-[#009950] dark:text-[#00ff88] font-semibold">
                            {' '}
                            (+{formatDuration(otMins)} OT)
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                )}

                {/* Outings Summary */}
                {outings.length > 0 && (
                  <div className="rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>Gate Passes ({outings.length})</span>
                      <span className="font-mono-tabular text-[#00a859] dark:text-[#00ff88]">
                        Total {formatDuration(totalOutingMins)}
                      </span>
                    </div>
                    <ul className="space-y-1">
                      {outings.map((o) => (
                        <li
                          key={o.id}
                          className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <span className="font-mono-tabular">
                            {o.outTime ? formatTime12h(o.outTime) : '--:--'} →{' '}
                            {o.returnTime ? formatTime12h(o.returnTime) : 'Out'}
                            {o.reason ? ` · ${o.reason}` : ''}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {formatDuration(getOutingDurationMinutes(o))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Wrapped Notes */}
                {record.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                    {record.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
