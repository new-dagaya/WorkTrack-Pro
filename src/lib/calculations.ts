import {
  AttendanceRecord,
  AttendanceStatus,
  JobProfile,
  LeaveCategory,
  MonthlyStats,
  OutingPass,
} from '../types';

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function getTodayDateId(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function getMonthKey(dateId: string): string {
  return dateId.slice(0, 7); // "YYYY-MM"
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'short' });
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function getRecentMonthKeys(anchorMonthKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(shiftMonthKey(anchorMonthKey, -i));
  }
  return keys;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return '--:--';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${pad2(h12)}:${pad2(m)} ${period}`;
}

export function formatDuration(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getOutingDurationMinutes(pass: OutingPass): number {
  const start = parseTimeToMinutes(pass.outTime);
  const end = parseTimeToMinutes(pass.returnTime);
  if (start === null || end === null || end < start) return 0;
  return end - start;
}

export function getTotalOutingsMinutes(outings: OutingPass[]): number {
  return outings.reduce((sum, item) => sum + getOutingDurationMinutes(item), 0);
}

export function getRecordWorkedMinutes(record: AttendanceRecord): number {
  const start = parseTimeToMinutes(record.inTime);
  const end = parseTimeToMinutes(record.outTime);
  if (start === null || end === null || end <= start) return 0;
  const outingMins = getTotalOutingsMinutes(record.outings || []);
  return Math.max(0, end - start - outingMins);
}

export function isRecordLate(
  record: Pick<AttendanceRecord, 'status' | 'inTime'> | undefined | null,
  job: Pick<JobProfile, 'defaultInTime'> | undefined | null
): boolean {
  if (!record || !job) return false;
  if (record.status !== AttendanceStatus.PRESENT) return false;
  const inMins = parseTimeToMinutes(record.inTime);
  const shiftInMins = parseTimeToMinutes(job.defaultInTime);
  if (inMins === null || shiftInMins === null) return false;
  return inMins > shiftInMins;
}

export function getDisplayStatusLabel(
  record: Pick<AttendanceRecord, 'status' | 'inTime'>,
  job: Pick<JobProfile, 'defaultInTime'>
): string {
  if (isRecordLate(record, job)) return 'Late';
  return record.status;
}

export function getRecordOtMinutes(record: AttendanceRecord, job: JobProfile): number {
  if (record.status !== AttendanceStatus.PRESENT) return 0;
  const shiftStart = parseTimeToMinutes(job.defaultInTime);
  const shiftEnd = parseTimeToMinutes(job.defaultOutTime);
  if (shiftStart === null || shiftEnd === null || shiftEnd <= shiftStart) return 0;
  const shiftDuration = shiftEnd - shiftStart;
  const worked = getRecordWorkedMinutes(record);
  if (worked <= shiftDuration) return 0;
  return worked - shiftDuration;
}

export function calculateMonthlyStats(
  recordsMap: Record<string, AttendanceRecord>,
  job: JobProfile,
  monthKey: string
): MonthlyStats {
  const monthRecords = Object.values(recordsMap).filter(
    (r) => getMonthKey(r.dateId) === monthKey
  );

  let presentDays = 0;
  let lateDays = 0;
  let halfDays = 0;
  let shortLeaveCount = 0;
  let fullLeaveDays = 0;
  let holidayDays = 0;
  let totalWorkedMinutes = 0;
  let totalOutingMinutes = 0;
  let otMinutes = 0;

  let annualUsed = 0;
  let casualUsed = 0;
  let medicalUsed = 0;
  let noPayDays = 0;

  for (const r of monthRecords) {
    totalWorkedMinutes += getRecordWorkedMinutes(r);
    totalOutingMinutes += getTotalOutingsMinutes(r.outings || []);
    otMinutes += getRecordOtMinutes(r, job);

    switch (r.status) {
      case AttendanceStatus.PRESENT:
        presentDays += 1;
        if (isRecordLate(r, job)) lateDays += 1;
        break;
      case AttendanceStatus.SHORT_LEAVE:
        presentDays += 1; // Worked the shift with a short leave
        shortLeaveCount += 1;
        break;
      case AttendanceStatus.HALF_DAY_MORNING:
      case AttendanceStatus.HALF_DAY_EVENING: {
        halfDays += 1;
        const cat = r.leaveCategory || LeaveCategory.CASUAL;
        if (cat === LeaveCategory.ANNUAL) annualUsed += 0.5;
        else if (cat === LeaveCategory.CASUAL) casualUsed += 0.5;
        else if (cat === LeaveCategory.MEDICAL) medicalUsed += 0.5;
        else if (cat === LeaveCategory.NO_PAY) noPayDays += 0.5;
        break;
      }
      case AttendanceStatus.FULL_DAY_LEAVE: {
        fullLeaveDays += 1;
        const cat = r.leaveCategory || LeaveCategory.CASUAL;
        if (cat === LeaveCategory.ANNUAL) annualUsed += 1;
        else if (cat === LeaveCategory.CASUAL) casualUsed += 1;
        else if (cat === LeaveCategory.MEDICAL) medicalUsed += 1;
        else if (cat === LeaveCategory.NO_PAY) noPayDays += 1;
        break;
      }
      case AttendanceStatus.HOLIDAY:
        // Holidays MUST NOT deduct from leave quotas
        holidayDays += 1;
        break;
    }
  }

  const workingDays = presentDays + halfDays * 0.5;

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    workingDays,
    presentDays,
    lateDays,
    halfDays,
    shortLeaveCount,
    fullLeaveDays,
    holidayDays,
    totalWorkedMinutes,
    totalOutingMinutes,
    otMinutes,
    annualUsed,
    casualUsed,
    medicalUsed,
    noPayDays,
  };
}

export function calculateAnnualQuotaUsage(
  recordsMap: Record<string, AttendanceRecord>,
  year: number
): { annual: number; casual: number; medical: number } {
  const prefix = `${year}-`;
  let annual = 0;
  let casual = 0;
  let medical = 0;

  for (const r of Object.values(recordsMap)) {
    if (!r.dateId.startsWith(prefix)) continue;
    if (r.status === AttendanceStatus.HOLIDAY) continue;

    let weight = 0;
    if (r.status === AttendanceStatus.FULL_DAY_LEAVE) weight = 1;
    else if (
      r.status === AttendanceStatus.HALF_DAY_MORNING ||
      r.status === AttendanceStatus.HALF_DAY_EVENING
    ) {
      weight = 0.5;
    }

    if (weight > 0) {
      const cat = r.leaveCategory || LeaveCategory.CASUAL;
      if (cat === LeaveCategory.ANNUAL) annual += weight;
      else if (cat === LeaveCategory.CASUAL) casual += weight;
      else if (cat === LeaveCategory.MEDICAL) medical += weight;
    }
  }

  return { annual, casual, medical };
}

export function getCalendarDotColor(
  status?: AttendanceStatus,
  isLate = false
): string | null {
  if (!status) return null;
  switch (status) {
    case AttendanceStatus.PRESENT:
      return isLate ? '#06b6d4' : '#00ff88'; // Cyan for Late, Green for On-Time Present
    case AttendanceStatus.HALF_DAY_MORNING:
    case AttendanceStatus.HALF_DAY_EVENING:
    case AttendanceStatus.SHORT_LEAVE:
      return '#ffaa00'; // Amber
    case AttendanceStatus.FULL_DAY_LEAVE:
      return '#ff4444'; // Red
    case AttendanceStatus.HOLIDAY:
      return '#a855f7'; // Purple
    default:
      return null;
  }
}

export function formatDayHeading(dateId: string): { dayName: string; formatted: string } {
  const [y, m, d] = dateId.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return {
    dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
    formatted: date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMonthlyCsv(
  job: JobProfile,
  recordsMap: Record<string, AttendanceRecord>,
  monthKey: string
): void {
  const monthRecords = Object.values(recordsMap)
    .filter((r) => getMonthKey(r.dateId) === monthKey)
    .sort((a, b) => a.dateId.localeCompare(b.dateId));

  const headers = [
    'Date',
    'Day',
    'Status',
    'Leave Category',
    'In Time',
    'Out Time',
    'Net Worked',
    'OT Duration',
    'Gate Passes Count',
    'Total Outing Duration',
    'Gate Pass Details',
    'Notes',
  ];

  const rows = monthRecords.map((r) => {
    const { dayName } = formatDayHeading(r.dateId);
    const worked = getRecordWorkedMinutes(r);
    const ot = getRecordOtMinutes(r, job);
    const outingMins = getTotalOutingsMinutes(r.outings || []);
    const outingDetails = (r.outings || [])
      .map(
        (o) =>
          `${o.outTime || '--'}-${o.returnTime || '--'} (${getOutingDurationMinutes(o)}m: ${o.reason || 'Personal'})`
      )
      .join(' | ');

    return [
      r.dateId,
      dayName,
      r.status,
      r.status === AttendanceStatus.FULL_DAY_LEAVE ||
      r.status === AttendanceStatus.HALF_DAY_MORNING ||
      r.status === AttendanceStatus.HALF_DAY_EVENING
        ? r.leaveCategory || LeaveCategory.CASUAL
        : '-',
      r.inTime ? formatTime12h(r.inTime) : '-',
      r.outTime ? formatTime12h(r.outTime) : '-',
      worked > 0 ? formatDuration(worked) : '-',
      ot > 0 ? formatDuration(ot) : '-',
      (r.outings || []).length,
      outingMins > 0 ? formatDuration(outingMins) : '0m',
      outingDetails || '-',
      r.notes || '',
    ].map(escapeCsvCell);
  });

  const stats = calculateMonthlyStats(recordsMap, job, monthKey);
  rows.push([]);
  rows.push(
    [
      'Monthly Summary',
      formatMonthLabel(monthKey),
      `Company: ${job.companyName}`,
      `Working Days: ${stats.workingDays}`,
      `Total Worked: ${formatDuration(stats.totalWorkedMinutes)}`,
      `Extra Hours: ${formatDuration(stats.otMinutes)}`,
      `Total Outings: ${formatDuration(stats.totalOutingMinutes)}`,
      `Full Leaves: ${stats.fullLeaveDays}`,
      `Half Days: ${stats.halfDays}`,
      `Short Leaves: ${stats.shortLeaveCount}`,
      `Holidays: ${stats.holidayDays}`,
    ].map(escapeCsvCell)
  );

  const csvContent =
    '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeCompany = job.companyName.replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `WorkTrack_${safeCompany}_${monthKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
