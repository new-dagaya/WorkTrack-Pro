import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { DeductionRule, JobProfile } from '../types';
import { getTodayDateId } from '../lib/calculations';
import { CustomSelect, SelectOption } from './CustomSelect';

interface JobProfileModalProps {
  isOpen: boolean;
  editingJob: JobProfile | null;
  canDelete: boolean;
  onClose: () => void;
  onSave: (job: JobProfile) => Promise<void> | void;
  onDelete?: (jobId: string) => Promise<void> | void;
}

const DEDUCTION_OPTIONS: SelectOption<DeductionRule>[] = [
  {
    value: DeductionRule.STANDARD_30,
    label: 'Basic Salary / 30 days',
    subtitle: 'Standard calendar month deduction rate',
  },
  {
    value: DeductionRule.WORKING_22,
    label: 'Basic Salary / 22 days',
    subtitle: 'Working-day pro-rata deduction rate',
  },
  {
    value: DeductionRule.FIXED_DAILY,
    label: 'Fixed Daily Deduction (LKR)',
    subtitle: 'Specify custom daily deduction amount',
  },
];

export const JobProfileModal: React.FC<JobProfileModalProps> = ({
  isOpen,
  editingJob,
  canDelete,
  onClose,
  onSave,
  onDelete,
}) => {
  const [companyName, setCompanyName] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateId());
  const [defaultInTime, setDefaultInTime] = useState('08:30');
  const [defaultOutTime, setDefaultOutTime] = useState('17:00');
  const [basicSalary, setBasicSalary] = useState('120000');
  const [otHourlyRate, setOtHourlyRate] = useState('1000');
  const [deductionRule, setDeductionRule] = useState<DeductionRule>(DeductionRule.STANDARD_30);
  const [fixedDailyDeduction, setFixedDailyDeduction] = useState('4000');
  const [annualQuota, setAnnualQuota] = useState('14');
  const [casualQuota, setCasualQuota] = useState('7');
  const [medicalQuota, setMedicalQuota] = useState('7');
  const [shortLeaveQuota, setShortLeaveQuota] = useState('2');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmDelete(false);
    if (editingJob) {
      setCompanyName(editingJob.companyName || '');
      setStartDate(editingJob.startDate || getTodayDateId());
      setDefaultInTime(editingJob.defaultInTime || '08:30');
      setDefaultOutTime(editingJob.defaultOutTime || '17:00');
      setBasicSalary(String(editingJob.basicSalary ?? 0));
      setOtHourlyRate(String(editingJob.otHourlyRate ?? 0));
      setDeductionRule(editingJob.deductionRule || DeductionRule.STANDARD_30);
      setFixedDailyDeduction(String(editingJob.fixedDailyDeduction || 0));
      setAnnualQuota(String(editingJob.quotas?.annual ?? 14));
      setCasualQuota(String(editingJob.quotas?.casual ?? 7));
      setMedicalQuota(String(editingJob.quotas?.medical ?? 7));
      setShortLeaveQuota(String(editingJob.quotas?.shortLeave ?? 2));
    } else {
      setCompanyName('');
      setStartDate(getTodayDateId());
      setDefaultInTime('08:30');
      setDefaultOutTime('17:00');
      setBasicSalary('100000');
      setOtHourlyRate('850');
      setDeductionRule(DeductionRule.STANDARD_30);
      setFixedDailyDeduction('3500');
      setAnnualQuota('14');
      setCasualQuota('7');
      setMedicalQuota('7');
      setShortLeaveQuota('2');
    }
  }, [isOpen, editingJob]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError('Company / Job name is required.');
      return;
    }
    setSaving(true);
    try {
      const job: JobProfile = {
        id: editingJob ? editingJob.id : `job_${Date.now()}`,
        companyName: companyName.trim(),
        startDate: startDate || getTodayDateId(),
        defaultInTime: defaultInTime || '08:30',
        defaultOutTime: defaultOutTime || '17:00',
        basicSalary: Math.max(0, Number(basicSalary) || 0),
        otHourlyRate: Math.max(0, Number(otHourlyRate) || 0),
        deductionRule,
        fixedDailyDeduction: Math.max(0, Number(fixedDailyDeduction) || 0),
        quotas: {
          annual: Math.max(0, Number(annualQuota) || 0),
          casual: Math.max(0, Number(casualQuota) || 0),
          medical: Math.max(0, Number(medicalQuota) || 0),
          shortLeave: Math.max(0, Number(shortLeaveQuota) || 0),
        },
        createdAt: editingJob ? editingJob.createdAt : Date.now(),
      };
      await onSave(job);
      onClose();
    } catch {
      setError('Failed to save job profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4 safe-top">
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col glass-elevated rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/70 dark:border-[#00ff88]/15">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingJob ? 'Edit Job Profile' : 'New Job Profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Company / Job Name
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Apex Tech Solutions"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Shift In-Time
              </label>
              <input
                type="time"
                value={defaultInTime}
                onChange={(e) => setDefaultInTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Shift Out-Time
              </label>
              <input
                type="time"
                value={defaultOutTime}
                onChange={(e) => setDefaultOutTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Basic Monthly Salary (LKR)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={basicSalary}
                onChange={(e) => setBasicSalary(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                OT Rate (LKR / hr)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={otHourlyRate}
                onChange={(e) => setOtHourlyRate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
          </div>

          <CustomSelect
            label="Unpaid Leave Deduction Rule"
            value={deductionRule}
            options={DEDUCTION_OPTIONS}
            onChange={(val) => setDeductionRule(val)}
          />

          {deductionRule === DeductionRule.FIXED_DAILY && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Fixed Daily Deduction (LKR)
              </label>
              <input
                type="number"
                min="0"
                value={fixedDailyDeduction}
                onChange={(e) => setFixedDailyDeduction(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00b862] dark:focus:ring-[#00ff88]"
              />
            </div>
          )}

          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Leave Quotas (Annual / Monthly)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Annual / yr
                </label>
                <input
                  type="number"
                  min="0"
                  value={annualQuota}
                  onChange={(e) => setAnnualQuota(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Casual / yr
                </label>
                <input
                  type="number"
                  min="0"
                  value={casualQuota}
                  onChange={(e) => setCasualQuota(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Medical / yr
                </label>
                <input
                  type="number"
                  min="0"
                  value={medicalQuota}
                  onChange={(e) => setMedicalQuota(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  Short Leave / mo
                </label>
                <input
                  type="number"
                  min="0"
                  value={shortLeaveQuota}
                  onChange={(e) => setShortLeaveQuota(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/85 dark:bg-[#08100c]/90 border border-slate-300 dark:border-[#00ff88]/25 text-sm font-mono-tabular text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-red-500/12 border border-red-500/30 text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Footer actions */}
          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 safe-bottom">
            {editingJob && canDelete && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(editingJob.id);
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors"
                >
                  Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Job</span>
                </button>
              )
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
                {saving ? 'Saving...' : editingJob ? 'Save Changes' : 'Create Job'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
