import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  AttendanceRecord,
  AttendanceStatus,
  JobProfile,
  LeaveCategory,
  OutingPass,
} from '../types';
import {
  formatDuration,
  getCurrentTimeHHMM,
  getOutingDurationMinutes,
  getTodayDateId,
  getTotalOutingsMinutes,
} from '../lib/calculations';
import { CustomSelect, SelectOption } from './CustomSelect';

interface AttendanceLogModalProps {
  isOpen: boolean;
  initialDateId: string | null;
  existingRecord: AttendanceRecord | null;
  job: JobProfile;
  onClose: () => void;
  onSave: (record: AttendanceRecord) => Promise<void> | void;
  onDelete?: (dateId: string) => Promise<void> | void;
}

const STATUS_OPTIONS: SelectOption<AttendanceStatus>[] = [
  { value: AttendanceStatus.PRESENT, label: 'Present', subtitle: 'Full working day' },
  {
    value: AttendanceStatus.HALF_DAY_MORNING,
    label: 'Half Day (Morning)',
    subtitle: 'Worked morning · Half leave',
  },
  {
    value: AttendanceStatus.HALF_DAY_EVENING,
    label: 'Half Day (Evening)',
    subtitle: 'Worked afternoon · Half leave',
  },
  {
    value: AttendanceStatus.SHORT_LEAVE,
    label: 'Short Leave',
    subtitle: 'Counts as working day · Uses short leave quota',
  },
  {
    value: AttendanceStatus.FULL_DAY_LEAVE,
    label: 'Full Day Leave',
    subtitle: 'Deducts 1 day from chosen leave quota',
  },
  {
    value: AttendanceStatus.HOLIDAY,
    label: 'Holiday',
    subtitle: 'Public / Company holiday · Does NOT deduct quota',
  },
];

const LEAVE_CATEGORY_OPTIONS: SelectOption<LeaveCategory>[] = [
  { value: LeaveCategory.CASUAL, label: 'Casual Leave' },
  { value: LeaveCategory.ANNUAL, label: 'Annual Leave' },
  { value: LeaveCategory.MEDICAL, label: 'Medical Leave' },
  { value: LeaveCategory.NO_PAY, label: 'No Pay Leave' },
];

export const AttendanceLogModal: React.FC<AttendanceLogModalProps> = ({
  isOpen,
  initialDateId,
  existingRecord,
  job,
  onClose,
  onSave,
  onDelete,
}) => {
  const [dateId, setDateId] = useState(getTodayDateId());
  const [status, setStatus] = useState<AttendanceStatus>(AttendanceStatus.PRESENT);
  const [leaveCategory, setLeaveCategory] = useState<LeaveCategory>(LeaveCategory.CASUAL);
  const [inTime, setInTime] = useState(job.defaultInTime);
  const [outTime, setOutTime] = useState(job.defaultOutTime);
  const [outings, setOutings] = useState<OutingPass[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (existingRecord) {
      setDateId(existingRecord.dateId);
      setStatus(existingRecord.status);
      setLeaveCategory(existingRecord.leaveCategory || LeaveCategory.CASUAL);
      setInTime(existingRecord.inTime || '');
      setOutTime(existingRecord.outTime || '');
      setOutings(existingRecord.outings ? [...existingRecord.outings] : []);
      setNotes(existingRecord.notes || '');
    } else {
      setDateId(initialDateId || getTodayDateId());
      setStatus(AttendanceStatus.PRESENT);
      setLeaveCategory(LeaveCategory.CASUAL);
      setInTime(job.defaultInTime);
      setOutTime(job.defaultOutTime);
      setOutings([]);
      setNotes('');
    }
  }, [isOpen, existingRecord, initialDateId, job]);

  if (!isOpen) return null;

  const needsLeaveCategory =
    status === AttendanceStatus.FULL_DAY_LEAVE ||
    status === AttendanceStatus.HALF_DAY_MORNING ||
    status === AttendanceStatus.HALF_DAY_EVENING;

  const isOffDay =
    status === AttendanceStatus.FULL_DAY_LEAVE || status === AttendanceStatus.HOLIDAY;

  const handleStatusChange = (nextStatus: AttendanceStatus) => {
    setStatus(nextStatus);
    if (
      nextStatus === AttendanceStatus.FULL_DAY_LEAVE ||
      nextStatus === AttendanceStatus.HOLIDAY
    ) {
      setInTime('');
      setOutTime('');
    } else if (!inTime && !outTime) {
      setInTime(job.defaultInTime);
      setOutTime(job.defaultOutTime);
    }
  };

  const addOutingPass = () => {
    const now = getCurrentTimeHHMM();
    setOutings((prev) => [
      ...prev,
      {
        id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        outTime: now,
        returnTime: '',
        reason: '',
      },
    ]);
  };

  const updateOuting = (id: string, patch: Partial<OutingPass>) => {
    setOutings((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  };

  const removeOuting = (id: string) => {
    setOutings((prev) => prev.filter((o) => o.id !== id));
  };

  const totalOutingsMins = getTotalOutingsMinutes(outings);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const record: AttendanceRecord = {
        dateId,
        status,
        ...(needsLeaveCategory ? { leaveCategory } : {}),
        inTime: isOffDay ? '' : inTime,
        outTime: isOffDay ? '' : outTime,
        outings,
        notes: notes.trim(),
        updatedAt: Date.now(),
      };
      await onSave(record);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 safe-top">
      <div className="w-full sm:max-w-xl max-h-[92vh] flex flex-col glass-elevated rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-[#00ff88]/15">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {existingRecord ? 'Edit Attendance Log' : 'Add Daily Log'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{job.companyName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={dateId}
                onChange={(e) => setDateId(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>

            <CustomSelect
              label="Day Status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={handleStatusChange}
            />
          </div>

          {needsLeaveCategory && (
            <CustomSelect
              label="Leave Quota Category"
              value={leaveCategory}
              options={LEAVE_CATEGORY_OPTIONS}
              onChange={setLeaveCategory}
            />
          )}

          {!isOffDay && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Office In-Time
                  </label>
                  <button
                    type="button"
                    onClick={() => setInTime(getCurrentTimeHHMM())}
                    className="text-xs font-bold text-[#00a859] dark:text-[#00ff88] hover:underline px-2 py-0.5"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="time"
                  value={inTime}
                  onChange={(e) => setInTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Office Out-Time
                  </label>
                  <button
                    type="button"
                    onClick={() => setOutTime(getCurrentTimeHHMM())}
                    className="text-xs font-bold text-[#00a859] dark:text-[#00ff88] hover:underline px-2 py-0.5"
                  >
                    Now
                  </button>
                </div>
                <input
                  type="time"
                  value={outTime}
                  onChange={(e) => setOutTime(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
                />
              </div>
            </div>
          )}

          {/* OUTING / GATE PASS TRACKER */}
          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Outings &amp; Gate Passes
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Total duration: <span className="font-mono-tabular">{formatDuration(totalOutingsMins)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={addOutingPass}
                className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold bg-[#00b862]/12 dark:bg-[#00ff88]/15 text-[#008f4c] dark:text-[#00ff88] border border-emerald-600/25 dark:border-[#00ff88]/30 hover:opacity-90"
              >
                <Plus className="w-4 h-4" />
                <span>Add Gate Pass</span>
              </button>
            </div>

            {outings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No temporary outings recorded for this day.
              </p>
            ) : (
              <div className="space-y-3">
                {outings.map((pass, idx) => {
                  const dur = getOutingDurationMinutes(pass);
                  return (
                    <div
                      key={pass.id}
                      className="p-3 rounded-2xl bg-slate-900/5 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Outing #{idx + 1} ·{' '}
                          <span className="font-mono-tabular text-[#00a859] dark:text-[#00ff88]">
                            {dur > 0 ? formatDuration(dur) : 'Pending return'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeOuting(pass.id)}
                          aria-label="Remove outing"
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Out Time
                            </span>
                            <button
                              type="button"
                              onClick={() => updateOuting(pass.id, { outTime: getCurrentTimeHHMM() })}
                              className="text-[11px] font-bold text-[#00a859] dark:text-[#00ff88]"
                            >
                              Now
                            </button>
                          </div>
                          <input
                            type="time"
                            value={pass.outTime}
                            onChange={(e) => updateOuting(pass.id, { outTime: e.target.value })}
                            className="w-full min-h-[42px] px-2.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/20 text-xs font-mono-tabular text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Return Time
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateOuting(pass.id, { returnTime: getCurrentTimeHHMM() })
                              }
                              className="text-[11px] font-bold text-[#00a859] dark:text-[#00ff88]"
                            >
                              Now
                            </button>
                          </div>
                          <input
                            type="time"
                            value={pass.returnTime}
                            onChange={(e) => updateOuting(pass.id, { returnTime: e.target.value })}
                            className="w-full min-h-[42px] px-2.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/20 text-xs font-mono-tabular text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        value={pass.reason}
                        onChange={(e) => updateOuting(pass.id, { reason: e.target.value })}
                        placeholder="Reason (e.g. Bank errand, client visit)"
                        className="w-full min-h-[40px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/20 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Notes / Remarks
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional shift notes, OT reason, or leave details..."
              className="w-full p-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between gap-3 safe-bottom">
            {existingRecord && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(existingRecord.dateId);
                  onClose();
                }}
                className="min-h-[44px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl text-sm font-bold bg-[#00b862] dark:bg-[#00ff88] text-white dark:text-[#04120b] neon-glow-btn disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Log'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
