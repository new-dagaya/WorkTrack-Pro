import { Capacitor, registerPlugin } from '@capacitor/core';
import { AttendanceRecord, AttendanceStatus, JobProfile } from '../types';
import { getTodayDateId, isRecordLate } from './calculations';

export interface PendingWidgetLog {
  dateId: string;
  action: 'in_now' | 'out_now' | 'status';
  status: string;
  inTime: string;
  outTime: string;
  updatedAt: number;
}

interface WorkTrackWidgetPluginInterface {
  syncTodayStatus(options: {
    dateId: string;
    status: string;
    isLate: boolean;
    inTime: string;
    outTime: string;
    shiftInTime: string;
    shiftOutTime: string;
    companyName: string;
  }): Promise<void>;
  drainPendingLogs(): Promise<{ logs: PendingWidgetLog[] }>;
}

const WorkTrackWidget = registerPlugin<WorkTrackWidgetPluginInterface>('WorkTrackWidget');

function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncTodayToWidget(
  record: AttendanceRecord | null,
  job: JobProfile | null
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
    });
  } catch {
    // Widget sync is best-effort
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
