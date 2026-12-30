import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AttendanceRecord, AttendanceStatus, JobProfile, LeaveCategory } from '../types';
import {
  calculateMonthlyStats,
  formatDayHeading,
  formatDuration,
  formatMonthLabel,
  formatTime12h,
  getMonthKey,
  getRecordWorkedMinutes,
  getTotalOutingsMinutes,
  isRecordLate,
} from './calculations';

function formatExportStatus(record: AttendanceRecord, job: JobProfile): string {
  if (record.status === AttendanceStatus.PRESENT) {
    return isRecordLate(record, job) ? 'Late' : 'Present';
  }
  if (record.status === AttendanceStatus.FULL_DAY_LEAVE) {
    return record.leaveCategory
      ? `Full Leave (${record.leaveCategory})`
      : 'Full Leave';
  }
  if (
    record.status === AttendanceStatus.HALF_DAY_MORNING ||
    record.status === AttendanceStatus.HALF_DAY_EVENING
  ) {
    const cat = record.leaveCategory || LeaveCategory.CASUAL;
    return `Half Day (${cat})`;
  }
  return record.status;
}

export async function exportMonthlyExcel(
  job: JobProfile,
  recordsMap: Record<string, AttendanceRecord>,
  monthKey: string
): Promise<{ method: 'shared' | 'downloaded'; fileName: string }> {
  // Dynamically import xlsx so it stays in a lazy chunk and keeps initial app load tiny
  const XLSX = await import('xlsx');

  const monthRecords = Object.values(recordsMap)
    .filter((r) => getMonthKey(r.dateId) === monthKey)
    .sort((a, b) => a.dateId.localeCompare(b.dateId));

  const headers = [
    'Date',
    'Day',
    'Status',
    'In-Time',
    'Out-Time',
    'Worked Hours',
    'Outings Count',
    'Outing Duration',
    'Notes',
  ];

  const dataRows: Array<Array<string | number>> = monthRecords.map((r) => {
    const { dayName } = formatDayHeading(r.dateId);
    const workedMins = getRecordWorkedMinutes(r);
    const outings = r.outings || [];
    const outingMins = getTotalOutingsMinutes(outings);

    return [
      r.dateId,
      dayName,
      formatExportStatus(r, job),
      r.inTime ? formatTime12h(r.inTime) : '-',
      r.outTime ? formatTime12h(r.outTime) : '-',
      workedMins > 0 ? formatDuration(workedMins) : '-',
      outings.length,
      outingMins > 0 ? formatDuration(outingMins) : '0m',
      r.notes || '',
    ];
  });

  const stats = calculateMonthlyStats(recordsMap, job, monthKey);
  const sheetData: Array<Array<string | number>> = [
    [`WorkTrack Report — ${job.companyName} (${formatMonthLabel(monthKey)})`],
    [`Default Shift: ${formatTime12h(job.defaultInTime)} – ${formatTime12h(job.defaultOutTime)}`],
    [],
    headers,
    ...dataRows,
    [],
    ['Monthly Summary', 'Value'],
    ['Working Days', stats.workingDays],
    ['On-Time Present Days', stats.presentDays - stats.lateDays],
    ['Late Days', stats.lateDays],
    ['Half Days', stats.halfDays],
    ['Short Leaves', stats.shortLeaveCount],
    ['Full Day Leaves', stats.fullLeaveDays],
    ['Holidays', stats.holidayDays],
    ['Total Worked Hours', formatDuration(stats.totalWorkedMinutes)],
    ['Total Outing Duration', formatDuration(stats.totalOutingMinutes)],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 13 }, // Date
    { wch: 7 },  // Day
    { wch: 20 }, // Status
    { wch: 11 }, // In-Time
    { wch: 11 }, // Out-Time
    { wch: 14 }, // Worked Hours
    { wch: 14 }, // Outings Count
    { wch: 16 }, // Outing Duration
    { wch: 36 }, // Notes
  ];

  const wb = XLSX.utils.book_new();
  const safeSheetName = monthKey.slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);

  const safeJob = job.companyName.trim().replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Job';
  const fileName = `WorkTrack_${safeJob}_${monthKey}.xlsx`;

  if (Capacitor.isNativePlatform()) {
    const base64Data = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }) as string;
    const writeResult = await Filesystem.writeFile({
      path: `exports/${fileName}`,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    await Share.share({
      title: fileName,
      text: `WorkTrack attendance report for ${job.companyName} (${formatMonthLabel(monthKey)})`,
      url: writeResult.uri,
      dialogTitle: 'Export WorkTrack Excel Report',
    });

    return { method: 'shared', fileName };
  }

  XLSX.writeFile(wb, fileName);
  return { method: 'downloaded', fileName };
}
