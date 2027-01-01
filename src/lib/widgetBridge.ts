import { Capacitor, registerPlugin } from '@capacitor/core';
import { AttendanceRecord, AttendanceStatus, JobProfile, ThemeMode } from '../types';
import { getTodayDateId, isRecordLate } from './calculations';
import { getAllSriLankaHolidayDates, getAllSriLankaHolidayMap } from '../data/sriLankaHolidays';

export interface PendingWidgetLog {
  dateId: string;
  action: 'in_now' | 'out_now' | 'status';
  status: string;
  inTime: string;
  outTime: string;
  updatedAt: number;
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

export async function syncCalendarToWidget(
  recordsMap: Record<string, AttendanceRecord>,
  job: JobProfile | null,
  theme?: ThemeMode
): Promise<void> {
  if (!isNativeAndroid() || !job) return;
  try {
    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 1;
    const maxYear = currentYear + 1;
    const compact: Record<
      string,
      { status: string; isLate: boolean; inTime: string; outTime: string }
    > = {};

    for (const [dateId, rec] of Object.entries(recordsMap)) {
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

    await WorkTrackWidget.syncCalendarRecords({
      recordsJson: JSON.stringify(compact),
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
