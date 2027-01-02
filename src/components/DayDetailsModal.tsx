import React, { useEffect } from 'react';
import { Pencil, X } from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, JobProfile } from '../types';
import { getSriLankaHoliday } from '../data/sriLankaHolidays';
import { DeviceCalendarDaySummary } from '../lib/deviceCalendar';
import {
  formatDuration,
  formatTime12h,
  getRecordWorkedMinutes,
  getTotalOutingsMinutes,
  isRecordLate,
} from '../lib/calculations';

interface DayDetailsModalProps {
  dateId: string | null;
  record: AttendanceRecord | null;
  job: JobProfile;
  deviceEvents?: DeviceCalendarDaySummary | null;
  onClose: () => void;
  onEditLog: (dateId: string) => void;
}

function getCompactDateLabel(dateId: string): {
  weekday: string;
  formatted: string;
  isSunday: boolean;
} {
  const [y, m, d] = dateId.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: date.toLocaleDateString('en-US', { weekday: 'long' }),
    formatted: date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    isSunday: date.getDay() === 0,
  };
}

interface StatusPill {
  label: string;
  className: string;
}

function buildStatusPills(
  record: AttendanceRecord | null,
  isLate: boolean,
  hasHoliday: boolean,
  holidayName: string | null
): StatusPill[] {
  const pills: StatusPill[] = [];

  if (hasHoliday) {
    pills.push({
      label: holidayName || 'Holiday',
      className:
        'bg-[#a855f7]/15 text-purple-700 dark:text-[#c084fc] border-[#a855f7]/45',
    });
  }

  if (!record) {
    if (!hasHoliday) {
      pills.push({
        label: 'No Log',
        className:
          'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-400/30',
      });
    }
    return pills;
  }

  if (record.status === AttendanceStatus.PRESENT) {
    pills.push({
      label: 'Present',
      className:
        'bg-[#00b862]/15 dark:bg-[#00ff88]/15 text-[#008f4c] dark:text-[#00ff88] border-[#00b862]/40 dark:border-[#00ff88]/40',
    });
    if (isLate) {
      pills.push({
        label: 'Late',
        className:
          'bg-[#06b6d4]/15 text-cyan-700 dark:text-[#22d3ee] border-[#06b6d4]/45',
      });
    }
  } else if (record.status === AttendanceStatus.FULL_DAY_LEAVE) {
    pills.push({
      label: record.leaveCategory ? `Leave · ${record.leaveCategory}` : 'Full Day Leave',
      className:
        'bg-red-500/15 text-red-700 dark:text-[#ff6b6b] border-red-500/40',
    });
  } else if (record.status === AttendanceStatus.SHORT_LEAVE) {
    pills.push({
      label: 'Present',
      className:
        'bg-[#00b862]/15 dark:bg-[#00ff88]/15 text-[#008f4c] dark:text-[#00ff88] border-[#00b862]/40 dark:border-[#00ff88]/40',
    });
    pills.push({
      label: 'Short Leave',
      className:
        'bg-amber-500/15 text-amber-800 dark:text-[#ffbe3b] border-amber-500/40',
    });
  } else if (
    record.status === AttendanceStatus.HALF_DAY_MORNING ||
    record.status === AttendanceStatus.HALF_DAY_EVENING
  ) {
    const label =
      record.status === AttendanceStatus.HALF_DAY_MORNING ? 'Half Day AM' : 'Half Day PM';
    pills.push({
      label: record.leaveCategory ? `${label} · ${record.leaveCategory}` : label,
      className:
        'bg-amber-500/15 text-amber-800 dark:text-[#ffbe3b] border-amber-500/40',
    });
  }

  return pills;
}

export const DayDetailsModal: React.FC<DayDetailsModalProps> = ({
  dateId,
  record,
  job,
  deviceEvents,
  onClose,
  onEditLog,
}) => {
  useEffect(() => {
    if (!dateId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dateId, onClose]);

  if (!dateId) return null;

  const { weekday, formatted, isSunday } = getCompactDateLabel(dateId);
  const holiday = getSriLankaHoliday(dateId);
  const googleHolidays = deviceEvents?.holidays || [];
  const googleBirthdays = deviceEvents?.birthdays || [];
  const googlePersonalEvents = deviceEvents?.events || [];
  const isLoggedHoliday = record?.status === AttendanceStatus.HOLIDAY;
  const primaryHolidayName = holiday?.name || googleHolidays[0]?.title || null;
  const hasHoliday = Boolean(holiday || googleHolidays.length > 0 || isLoggedHoliday);
  const isLate = isRecordLate(record, job);

  const pills = buildStatusPills(record, isLate, hasHoliday, primaryHolidayName);
  const seenHolidayLower = new Set<string>(
    primaryHolidayName ? [primaryHolidayName.toLowerCase()] : []
  );
  for (const gh of googleHolidays) {
    const key = gh.title.toLowerCase();
    if (seenHolidayLower.has(key)) continue;
    seenHolidayLower.add(key);
    pills.push({
      label: gh.title,
      className: 'bg-[#a855f7]/15 text-purple-700 dark:text-[#c084fc] border-[#a855f7]/45',
    });
  }
  for (const bday of googleBirthdays) {
    pills.push({
      label: `🎂 ${bday.title}`,
      className: 'bg-[#ec4899]/15 text-pink-700 dark:text-[#f472b6] border-[#ec4899]/45',
    });
  }
  for (const evt of googlePersonalEvents) {
    pills.push({
      label: `📅 ${evt.title}`,
      className: 'bg-[#ec4899]/12 text-pink-700 dark:text-[#f9a8d4] border-[#ec4899]/35',
    });
  }

  const outings = record?.outings || [];
  const outingsMins = getTotalOutingsMinutes(outings);
  const workedMins = record ? getRecordWorkedMinutes(record) : 0;
  const trimmedNotes = record?.notes?.trim() || '';
  const hasOutingsOrNotes = outings.length > 0 || trimmedNotes.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Attendance summary for ${formatted}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[86%] max-w-[300px] rounded-xl p-3.5 bg-[#e6fbf0]/75 dark:bg-[#07160f]/80 backdrop-blur-md border border-[#00c96b]/85 dark:border-[#00ff88]/80 shadow-[0_10px_28px_rgba(0,201,107,0.22)] dark:shadow-[0_10px_28px_rgba(0,255,136,0.25)] space-y-3"
      >
        {/* Compact Header */}
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#00c96b]/20 dark:border-[#00ff88]/20">
          <div className="min-w-0">
            <p
              className={`text-sm font-extrabold leading-tight ${
                isSunday ? 'text-[#ef4444]' : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatted}
            </p>
            <p
              className={`text-[11px] font-semibold leading-tight mt-0.5 ${
                isSunday ? 'text-[#ef4444]' : 'text-[#00a859] dark:text-[#00ff88]'
              }`}
            >
              {weekday}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close day details"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Holiday, Birthday, Event & Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto">
          {pills.map((pill, idx) => (
            <span
              key={`${pill.label}-${idx}`}
              className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold border leading-snug max-w-full break-words ${pill.className}`}
            >
              {pill.label}
            </span>
          ))}
        </div>

        {/* Compact 3-Column Time Row */}
        <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-white/55 dark:bg-[#00ff88]/5 border border-[#00c96b]/20 dark:border-[#00ff88]/20 text-center">
          <div>
            <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              In
            </span>
            <span className="block mt-0.5 text-[11px] font-bold font-mono-tabular text-slate-900 dark:text-white">
              {record?.inTime ? formatTime12h(record.inTime) : '--:--'}
            </span>
          </div>

          <div className="border-x border-[#00c96b]/20 dark:border-[#00ff88]/20 px-1">
            <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Out
            </span>
            <span className="block mt-0.5 text-[11px] font-bold font-mono-tabular text-slate-900 dark:text-white">
              {record?.outTime ? formatTime12h(record.outTime) : '--:--'}
            </span>
          </div>

          <div>
            <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Worked
            </span>
            <span className="block mt-0.5 text-[11px] font-bold font-mono-tabular text-[#045d32] dark:text-[#00ff88]">
              {workedMins > 0 ? formatDuration(workedMins) : '--'}
            </span>
          </div>
        </div>

        {/* Compact Outings / Notes Line (only when recorded) */}
        {hasOutingsOrNotes && (
          <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 px-0.5">
            {outings.length > 0 && (
              <p className="truncate">
                <span className="font-semibold text-sky-600 dark:text-[#06b6d4]">
                  Outings:
                </span>{' '}
                {outings.length} ({formatDuration(outingsMins)})
              </p>
            )}
            {trimmedNotes && (
              <p className="line-clamp-2 break-words">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Notes:
                </span>{' '}
                {trimmedNotes}
              </p>
            )}
          </div>
        )}

        {/* Slim Edit / Log Button */}
        <button
          type="button"
          onClick={() => {
            const target = dateId;
            onClose();
            onEditLog(target);
          }}
          className="w-full min-h-[38px] py-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs bg-[#00ff88]/20 hover:bg-[#00ff88]/30 dark:bg-[#00ff88]/15 dark:hover:bg-[#00ff88]/25 border border-[#00c96b] dark:border-[#00ff88] text-[#045d32] dark:text-[#00ff88] font-semibold shadow-[0_0_14px_rgba(0,255,136,0.25)] dark:shadow-[0_0_16px_rgba(0,255,136,0.32)] active:scale-[0.98] transition-all"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Edit / Log</span>
        </button>
      </div>
    </div>
  );
};
