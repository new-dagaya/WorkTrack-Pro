import { Capacitor } from '@capacitor/core';
import { pad2 } from './calculations';

export const DEVICE_CALENDAR_SYNC_KEY = 'worktrack_device_calendar_sync';
export const DEVICE_CALENDAR_AUTO_PROMPTED_KEY = 'worktrack_device_calendar_auto_prompted';
export const DEVICE_CALENDAR_PERMISSION_EVENT = 'worktrack-calendar-permission';

export interface DeviceCalendarEvent {
  title: string;
  dateId?: string;
  startMs: number;
  endMs: number;
  allDay: boolean;
  calendarName: string;
  isBirthday: boolean;
  isHoliday: boolean;
}

export interface DeviceCalendarDaySummary {
  holidays: DeviceCalendarEvent[];
  birthdays: DeviceCalendarEvent[];
  events: DeviceCalendarEvent[];
}

interface AndroidCalendarBridgeInterface {
  hasCalendarPermission(): boolean;
  requestCalendarPermission(): void;
  getDeviceCalendarEvents(startMillis: number, endMillis: number): string;
}

declare global {
  interface Window {
    AndroidFileBridge?: AndroidCalendarBridgeInterface;
  }
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isDeviceCalendarBridgeAvailable(): boolean {
  return (
    isNativeAndroid() &&
    typeof window !== 'undefined' &&
    Boolean(window.AndroidFileBridge) &&
    typeof window.AndroidFileBridge?.getDeviceCalendarEvents === 'function'
  );
}

export function isDeviceCalendarSyncEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  return window.localStorage.getItem(DEVICE_CALENDAR_SYNC_KEY) === 'true';
}

export function setDeviceCalendarSyncEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(DEVICE_CALENDAR_SYNC_KEY, enabled ? 'true' : 'false');
}

export function hasDeviceCalendarPermission(): boolean {
  if (!isDeviceCalendarBridgeAvailable()) return false;
  try {
    return Boolean(window.AndroidFileBridge?.hasCalendarPermission?.());
  } catch {
    return false;
  }
}

export function requestDeviceCalendarPermission(): Promise<boolean> {
  if (!isDeviceCalendarBridgeAvailable()) {
    return Promise.resolve(false);
  }
  const bridge = window.AndroidFileBridge!;
  if (hasDeviceCalendarPermission()) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (granted: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, onEvent);
      resolve(granted);
    };

    const onEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ granted?: boolean }>).detail;
      finish(Boolean(detail?.granted));
    };

    const timer = window.setTimeout(() => {
      finish(hasDeviceCalendarPermission());
    }, 30000);

    window.addEventListener(DEVICE_CALENDAR_PERMISSION_EVENT, onEvent);

    try {
      bridge.requestCalendarPermission();
    } catch {
      finish(false);
    }
  });
}

function toUtcDateId(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function toLocalDateId(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function enumerateEventDates(event: DeviceCalendarEvent, monthKey: string): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const lastDay = new Date(y, m || 1, 0).getDate();
  const minId = `${monthKey}-01`;
  const maxId = `${monthKey}-${pad2(lastDay)}`;

  const dates: string[] = [];
  const rawStart = event.startMs;
  const rawEnd = event.endMs > event.startMs ? event.endMs - 1 : event.startMs;

  if (
    event.allDay &&
    event.dateId &&
    /^\d{4}-\d{2}-\d{2}$/.test(event.dateId) &&
    event.endMs <= event.startMs + 86400000
  ) {
    return event.dateId >= minId && event.dateId <= maxId ? [event.dateId] : [];
  }

  if (event.allDay) {
    const startUtc = new Date(rawStart);
    const cursor = Date.UTC(
      startUtc.getUTCFullYear(),
      startUtc.getUTCMonth(),
      startUtc.getUTCDate()
    );
    const endUtc = new Date(rawEnd);
    const endDay = Date.UTC(
      endUtc.getUTCFullYear(),
      endUtc.getUTCMonth(),
      endUtc.getUTCDate()
    );
    let step = cursor;
    let guard = 0;
    while (step <= endDay && guard < 366) {
      const id = toUtcDateId(step);
      if (id >= minId && id <= maxId) {
        dates.push(id);
      }
      step += 86400000;
      guard++;
    }
  } else {
    const startLocal = new Date(rawStart);
    const cursor = new Date(
      startLocal.getFullYear(),
      startLocal.getMonth(),
      startLocal.getDate()
    );
    const endLocal = new Date(rawEnd);
    const endDay = new Date(
      endLocal.getFullYear(),
      endLocal.getMonth(),
      endLocal.getDate()
    );
    let guard = 0;
    while (cursor <= endDay && guard < 366) {
      const id = toLocalDateId(cursor.getTime());
      if (id >= minId && id <= maxId) {
        dates.push(id);
      }
      cursor.setDate(cursor.getDate() + 1);
      guard++;
    }
  }

  return dates;
}

export function getMonthDeviceCalendarEvents(
  monthKey: string
): Record<string, DeviceCalendarDaySummary> {
  if (!isDeviceCalendarBridgeAvailable() || !hasDeviceCalendarPermission()) {
    return {};
  }

  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return {};

  // Pad by 1 day on both ends so UTC all-day instances never clip across timezones (e.g. Sri Lanka UTC+5:30)
  const startMillis = Date.UTC(y, m - 1, 0, 0, 0, 0);
  const endMillis = Date.UTC(y, m, 2, 23, 59, 59);

  let parsed: unknown = [];
  try {
    const raw = window.AndroidFileBridge!.getDeviceCalendarEvents(startMillis, endMillis);
    parsed = raw ? JSON.parse(raw) : [];
  } catch {
    return {};
  }

  if (!Array.isArray(parsed)) return {};

  const map: Record<string, DeviceCalendarDaySummary> = {};
  const seen = new Set<string>();

  for (const rawItem of parsed) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const obj = rawItem as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const startMs = Number(obj.startMs);
    if (!title || !Number.isFinite(startMs) || startMs <= 0) continue;

    const endMs = Number.isFinite(Number(obj.endMs)) ? Number(obj.endMs) : startMs;
    const event: DeviceCalendarEvent = {
      title,
      ...(typeof obj.dateId === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateId)
        ? { dateId: obj.dateId }
        : {}),
      startMs,
      endMs,
      allDay: Boolean(obj.allDay),
      calendarName: typeof obj.calendarName === 'string' ? obj.calendarName : '',
      isBirthday: Boolean(obj.isBirthday),
      isHoliday: Boolean(obj.isHoliday),
    };

    const dateIds = enumerateEventDates(event, monthKey);
    for (const dateId of dateIds) {
      const category = event.isBirthday ? 'bday' : event.isHoliday ? 'hol' : 'evt';
      const dedupeKey = `${dateId}|${category}|${title.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      if (!map[dateId]) {
        map[dateId] = { holidays: [], birthdays: [], events: [] };
      }
      if (event.isBirthday) {
        map[dateId].birthdays.push(event);
      } else if (event.isHoliday) {
        map[dateId].holidays.push(event);
      } else {
        map[dateId].events.push(event);
      }
    }
  }

  return map;
}
