import { Capacitor, registerPlugin } from '@capacitor/core';
import { AttendanceRecord, AttendanceStatus, JobProfile, ThemeMode } from '../types';
import { getTodayDateId, isRecordLate } from './calculations';
import { getAllSriLankaHolidayDates, getAllSriLankaHolidayMap } from '../data/sriLankaHolidays';

export interface PendingWidgetLog {
  dateId: string;
  jobId?: string;
  action: 'in_now' | 'out_now' | 'status';
  status: string;
  inTime: string;
  outTime: string;
  updatedAt: number;
}

interface CompactWidgetRecord {
  status: string;
  isLate: boolean;
  inTime: string;
  outTime: string;
}

interface WorkTrackWidgetPluginInterface {
  syncTheme(options: { theme: ThemeMode }): Promise<void>;
  syncTodayStatus(options: {
    dateId: string;
    status: string;
    isLate: boolean;
    inTime: string;
    outTime: string;
    shiftInTime: string;
    shiftOutTime: string;
    companyName: string;
    theme?: ThemeMode;
  }): Promise<void>;
  syncCalendarRecords(options: {
    recordsJson: string;
    allRecordsJson?: string;
    jobsJson?: string;
    activeJobId?: string;
    holidaysJson: string;
    holidaysMapJson: string;
    companyName: string;
    theme?: ThemeMode;
  }): Promise<void>;
  drainPendingLogs(): Promise<{ logs: PendingWidgetLog[] }>;
}

const WorkTrackWidget = registerPlugin<WorkTrackWidgetPluginInterface>('WorkTrackWidget');

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncThemeToWidget(theme: ThemeMode): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await WorkTrackWidget.syncTheme({ theme });
  } catch {
    // Widget theme sync is best-effort
  }
}

export async function syncTodayToWidget(
  record: AttendanceRecord | null,
  job: JobProfile | null,
  theme?: ThemeMode
): Promise<void> {
  if (!isNativeAndroid() || !job) return;
  try {
    await WorkTrackWidget.syncTodayStatus({
      dateId: getTodayDateId(),
      status: record?.status || '',
      isLate: record ? isRecordLate(record, job) : false,
      inTime: record?.inTime || '',
      outTime: record?.outTime || '',
      shiftInTime: job.defaultInTime || '08:30',
      shiftOutTime: job.defaultOutTime || '17:00',
      companyName: job.companyName || 'WorkTrack',
      ...(theme ? { theme } : {}),
    });
  } catch {
    // Widget sync is best-effort
  }
}

function compactRecordsForJob(
  recordsMap: Record<string, AttendanceRecord>,
  job: JobProfile,
  minYear: number,
  maxYear: number
): Record<string, CompactWidgetRecord> {
  const compact: Record<string, CompactWidgetRecord> = {};
  for (const [dateId, rec] of Object.entries(recordsMap || {})) {
    const year = Number(dateId.slice(0, 4));
    if (year >= minYear && year <= maxYear && rec?.status) {
      compact[dateId] = {
        status: rec.status,
        isLate: isRecordLate(rec, job),
        inTime: rec.inTime || '',
        outTime: rec.outTime || '',
      };
    }
  }
  return compact;
}

export async function syncCalendarToWidget(
  recordsMap: Record<string, AttendanceRecord>,
  job: JobProfile | null,
  theme?: ThemeMode,
  jobs?: JobProfile[],
  allAttendanceByJob?: Record<string, Record<string, AttendanceRecord>>
): Promise<void> {
  if (!isNativeAndroid() || !job) return;
  try {
    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 1;
    const maxYear = currentYear + 1;
    const compactActive = compactRecordsForJob(recordsMap, job, minYear, maxYear);

    const jobProfiles = jobs && jobs.length > 0 ? jobs : [job];
    const jobsPayload = jobProfiles.map((j) => ({
      id: j.id,
      name: j.companyName || 'WorkTrack',
      shiftInTime: j.defaultInTime || '08:30',
      shiftOutTime: j.defaultOutTime || '17:00',
    }));

    const allCompact: Record<string, Record<string, CompactWidgetRecord>> = {};
    for (const j of jobProfiles) {
      const mapForJob =
        j.id === job.id ? recordsMap : allAttendanceByJob?.[j.id] || {};
      allCompact[j.id] = compactRecordsForJob(mapForJob, j, minYear, maxYear);
    }

    await WorkTrackWidget.syncCalendarRecords({
      recordsJson: JSON.stringify(compactActive),
      allRecordsJson: JSON.stringify(allCompact),
      jobsJson: JSON.stringify(jobsPayload),
      activeJobId: job.id,
      holidaysJson: JSON.stringify(getAllSriLankaHolidayDates()),
      holidaysMapJson: JSON.stringify(getAllSriLankaHolidayMap()),
      companyName: job.companyName || 'WorkTrack',
      ...(theme ? { theme } : {}),
    });
  } catch {
    // Calendar widget sync is best-effort
  }
}

export async function drainPendingWidgetLogs(): Promise<PendingWidgetLog[]> {
  if (!isNativeAndroid()) return [];
  try {
    const res = await WorkTrackWidget.drainPendingLogs();
    if (!res || !Array.isArray(res.logs)) return [];
    return res.logs;
  } catch {
    return [];
  }
}

export function normalizeWidgetStatus(rawStatus: string): AttendanceStatus {
  switch (rawStatus) {
    case AttendanceStatus.FULL_DAY_LEAVE:
    case 'Leave':
      return AttendanceStatus.FULL_DAY_LEAVE;
    case AttendanceStatus.HOLIDAY:
    case 'Holiday':
      return AttendanceStatus.HOLIDAY;
    case AttendanceStatus.HALF_DAY_MORNING:
      return AttendanceStatus.HALF_DAY_MORNING;
    case AttendanceStatus.HALF_DAY_EVENING:
      return AttendanceStatus.HALF_DAY_EVENING;
    case AttendanceStatus.SHORT_LEAVE:
      return AttendanceStatus.SHORT_LEAVE;
    default:
      return AttendanceStatus.PRESENT;
  }
}
