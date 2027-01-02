export type HolidayCategory = 'Public' | 'Bank' | 'Mercantile' | 'Poya';

export interface SriLankaHoliday {
  dateId: string; // "YYYY-MM-DD"
  name: string;
  categories: HolidayCategory[];
  isPoya?: boolean;
}

export const HOLIDAY_CACHE_STORAGE_KEY = 'worktrack_cached_sl_holidays';
export const HOLIDAYS_UPDATED_EVENT = 'worktrack-holidays-updated';

const PRIMARY_HOLIDAY_FEED =
  'https://raw.githubusercontent.com/new-dagaya/WorkTrack-Pro/main/public/sl-holidays.json';
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const FETCH_TIMEOUT_MS = 10000;

// Offline baseline dataset: Official Sri Lanka Holidays for 2026 & 2027
const BASELINE_HOLIDAY_LIST: SriLankaHoliday[] = [
  // Official Sri Lanka Holidays — 2026
  { dateId: '2026-01-03', name: 'Duruthu Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-01-15', name: 'Tamil Thai Pongal Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-02-01', name: 'Nawam Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-02-04', name: 'Independence Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-02-15', name: 'Maha Sivarathri Day', categories: ['Public', 'Bank'] },
  { dateId: '2026-03-02', name: 'Medin Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-03-21', name: 'Id-Ul-Fitr (Ramazan Festival Day)', categories: ['Public', 'Bank'] },
  { dateId: '2026-04-01', name: 'Bak Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-04-03', name: 'Good Friday', categories: ['Public', 'Bank'] },
  { dateId: '2026-04-13', name: 'Day Prior to Sinhala & Tamil New Year Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-04-14', name: 'Sinhala & Tamil New Year Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-05-01', name: 'Vesak Full Moon Poya Day & May Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-05-02', name: 'Day Following Vesak Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-05-28', name: 'Id-Ul-Alha (Hadji Festival Day)', categories: ['Public', 'Bank'] },
  { dateId: '2026-05-30', name: 'Adhi Poson Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-06-29', name: 'Poson Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-07-29', name: 'Esala Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-08-26', name: "Milad-Un-Nabi (Holy Prophet's Birthday)", categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2026-08-27', name: 'Nikini Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-09-26', name: 'Binara Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-10-25', name: 'Vap Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-11-08', name: 'Deepavali Festival Day', categories: ['Public', 'Bank'] },
  { dateId: '2026-11-24', name: 'Il Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-12-23', name: 'Unduvap Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2026-12-25', name: 'Christmas Day', categories: ['Public', 'Bank', 'Mercantile'] },

  // Official Sri Lanka Holidays — 2027 (Gazette No. 2493/05)
  { dateId: '2027-01-15', name: 'Tamil Thai Pongal Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-01-22', name: 'Duruthu Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-02-04', name: 'Independence Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-02-20', name: 'Navam Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-03-06', name: 'Maha Sivarathri Day', categories: ['Public', 'Bank'] },
  { dateId: '2027-03-10', name: 'Id-Ul-Fitr (Ramazan Festival Day)', categories: ['Public', 'Bank'] },
  { dateId: '2027-03-22', name: 'Medin Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-03-26', name: 'Good Friday', categories: ['Public', 'Bank'] },
  { dateId: '2027-04-13', name: 'Day Prior to Sinhala & Tamil New Year Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-04-14', name: 'Sinhala & Tamil New Year Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-04-20', name: 'Bak Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-05-01', name: "May Day (International Workers' Day)", categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-05-17', name: 'Id-Ul-Alha (Hadji Festival Day)', categories: ['Public', 'Bank'] },
  { dateId: '2027-05-19', name: 'Vesak Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile', 'Poya'], isPoya: true },
  { dateId: '2027-05-20', name: 'Day Following Vesak Full Moon Poya Day', categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-06-18', name: 'Poson Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-07-18', name: 'Esala Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-08-15', name: "Milad-Un-Nabi (Holy Prophet's Birthday)", categories: ['Public', 'Bank', 'Mercantile'] },
  { dateId: '2027-08-16', name: 'Nikini Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-09-15', name: 'Binara Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-10-15', name: 'Vap Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-10-28', name: 'Deepavali Festival Day', categories: ['Public', 'Bank'] },
  { dateId: '2027-11-13', name: 'Il Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-12-13', name: 'Unduvap Full Moon Poya Day', categories: ['Public', 'Bank', 'Poya'], isPoya: true },
  { dateId: '2027-12-25', name: 'Christmas Day', categories: ['Public', 'Bank', 'Mercantile'] },
];

const BASELINE_HOLIDAY_MAP: Record<string, SriLankaHoliday> = Object.fromEntries(
  BASELINE_HOLIDAY_LIST.map((holiday) => [holiday.dateId, holiday])
);

function inferHolidayRecord(dateId: string, name: string): SriLankaHoliday {
  const baseline = BASELINE_HOLIDAY_MAP[dateId];
  if (baseline) {
    return {
      ...baseline,
      name: name.trim() || baseline.name,
    };
  }
  const isPoya = /poya/i.test(name);
  const categories: HolidayCategory[] = isPoya
    ? ['Public', 'Bank', 'Poya']
    : ['Public', 'Bank'];
  return {
    dateId,
    name: name.trim(),
    categories,
    ...(isPoya ? { isPoya: true } : {}),
  };
}

function readCachedHolidayMap(): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(HOLIDAY_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (DATE_KEY_RE.test(key) && typeof value === 'string' && value.trim()) {
        clean[key] = value.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeCachedHolidayMap(map: Record<string, string>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sorted = Object.fromEntries(
      Object.keys(map)
        .filter((k) => DATE_KEY_RE.test(k) && map[k]?.trim())
        .sort()
        .map((k) => [k, map[k].trim()])
    );
    window.localStorage.setItem(HOLIDAY_CACHE_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors
  }
}

let cachedHolidayNames: Record<string, string> = readCachedHolidayMap();

export const SRI_LANKA_HOLIDAYS: Record<string, SriLankaHoliday> = {};

function rebuildHolidayMap(): void {
  for (const key of Object.keys(SRI_LANKA_HOLIDAYS)) {
    delete SRI_LANKA_HOLIDAYS[key];
  }
  for (const holiday of BASELINE_HOLIDAY_LIST) {
    SRI_LANKA_HOLIDAYS[holiday.dateId] = holiday;
  }
  for (const [dateId, name] of Object.entries(cachedHolidayNames)) {
    SRI_LANKA_HOLIDAYS[dateId] = inferHolidayRecord(dateId, name);
  }
}

rebuildHolidayMap();

export function getAllSriLankaHolidayDates(): string[] {
  return Object.keys(SRI_LANKA_HOLIDAYS).sort();
}

export function getAllSriLankaHolidayMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const key of Object.keys(SRI_LANKA_HOLIDAYS).sort()) {
    const name = SRI_LANKA_HOLIDAYS[key]?.name?.trim();
    if (name) map[key] = name;
  }
  return map;
}

export function getHolidayEmoji(name: string | null | undefined): string {
  const lower = (name || '').toLowerCase();
  if (lower.includes('poya')) return '🌕';
  if (lower.includes('christmas')) return '🎄';
  if (lower.includes('deepavali') || lower.includes('diwali')) return '🪔';
  return '🎉';
}

export const SRI_LANKA_HOLIDAY_DATES: string[] = getAllSriLankaHolidayDates();

export function getSriLankaHoliday(dateId: string | null | undefined): SriLankaHoliday | null {
  if (!dateId) return null;
  return SRI_LANKA_HOLIDAYS[dateId] || null;
}

function hasYearInMap(map: Record<string, string>, year: number): boolean {
  const prefix = `${year}-`;
  return Object.keys(map).some((k) => k.startsWith(prefix));
}

function normalizeHolidayPayload(
  payload: unknown,
  filterYear?: number
): Record<string, string> {
  const result: Record<string, string> = {};
  const prefix = filterYear ? `${filterYear}-` : null;

  const addEntry = (dateVal: unknown, nameVal: unknown) => {
    if (typeof dateVal !== 'string' || typeof nameVal !== 'string') return;
    const dateId = dateVal.trim().slice(0, 10);
    const name = nameVal.trim();
    if (!DATE_KEY_RE.test(dateId) || !name) return;
    if (prefix && !dateId.startsWith(prefix)) return;
    if (!result[dateId]) {
      result[dateId] = name;
    } else if (!result[dateId].toLowerCase().includes(name.toLowerCase())) {
      result[dateId] = `${result[dateId]} & ${name}`;
    }
  };

  const scanArray = (items: unknown[]) => {
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const name = obj.name ?? obj.summary ?? obj.title ?? obj.description;
      const dateField = obj.date ?? obj.dateId ?? obj.day;
      if (typeof dateField === 'string') {
        addEntry(dateField, name);
      } else if (typeof obj.start === 'string') {
        addEntry(obj.start, name);
      } else if (obj.start && typeof obj.start === 'object') {
        addEntry((obj.start as Record<string, unknown>).date, name);
      }
    }
  };

  if (Array.isArray(payload)) {
    scanArray(payload);
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.holidays)) {
      scanArray(obj.holidays);
    } else if (Array.isArray(obj.data)) {
      scanArray(obj.data);
    } else {
      const source =
        obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
          ? (obj.data as Record<string, unknown>)
          : obj;
      for (const [key, val] of Object.entries(source)) {
        if (!DATE_KEY_RE.test(key)) continue;
        if (typeof val === 'string') {
          addEntry(key, val);
        } else if (val && typeof val === 'object') {
          const item = val as Record<string, unknown>;
          addEntry(key, item.name ?? item.summary ?? item.title ?? item.description);
        }
      }
    }
  }

  return result;
}

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

const attemptedYearsInSession = new Set<number>();
let primaryFeedAttempted = false;
let inFlightSync: Promise<boolean> | null = null;

/**
 * Silently fetches future Sri Lanka holidays over-the-air:
 *  1) Primary: GitHub raw `public/sl-holidays.json`
 *  2) Fallback per year: jsDelivr `lk-holidays` and `induwara.lk`
 * Merges results into `localStorage` (`worktrack_cached_sl_holidays`) and notifies UI + widget.
 */
export function syncSriLankaHolidays(targetYears?: number[]): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return Promise.resolve(false);
  }

  const currentYear = new Date().getFullYear();
  const requestedYears = Array.from(
    new Set(
      (targetYears && targetYears.length > 0 ? targetYears : [currentYear, currentYear + 1]).filter(
        (y) => Number.isInteger(y) && y >= 2026 && y <= 2100
      )
    )
  );

  // Skip redundant requests if every requested year has already been fetched this session
  const needsPrimary = !primaryFeedAttempted;
  const yearsToCheck = requestedYears.filter((y) => !attemptedYearsInSession.has(y));
  if (!needsPrimary && yearsToCheck.length === 0) {
    return Promise.resolve(false);
  }

  if (inFlightSync) {
    return inFlightSync.then(() => {
      const remaining = requestedYears.filter((y) => !attemptedYearsInSession.has(y));
      if (remaining.length > 0) {
        return syncSriLankaHolidays(remaining);
      }
      return false;
    });
  }

  inFlightSync = (async () => {
    const incoming: Record<string, string> = {};

    // 1. Primary OTA feed hosted in the WorkTrack-Pro GitHub repo
    if (!primaryFeedAttempted) {
      primaryFeedAttempted = true;
      try {
        const rawPrimary = await fetchJsonWithTimeout(PRIMARY_HOLIDAY_FEED);
        Object.assign(incoming, normalizeHolidayPayload(rawPrimary));
      } catch {
        // Offline or unreachable — proceed silently to fallback feeds
      }
    }

    // 2. Fallback feeds for current / next / explicitly requested years missing from primary feed
    for (const year of yearsToCheck) {
      attemptedYearsInSession.add(year);
      if (hasYearInMap(incoming, year)) continue;

      const fallbacks = [
        `https://cdn.jsdelivr.net/npm/lk-holidays/data/${year}.json`,
        `https://induwara.lk/api/v1/holidays?year=${year}`,
      ];
      for (const url of fallbacks) {
        try {
          const payload = await fetchJsonWithTimeout(url);
          const parsed = normalizeHolidayPayload(payload, year);
          if (Object.keys(parsed).length > 0) {
            Object.assign(incoming, parsed);
            break;
          }
        } catch {
          // Silently try next fallback source
        }
      }
    }

    let changed = false;
    const nextCache = { ...cachedHolidayNames };
    for (const [dateId, name] of Object.entries(incoming)) {
      if (nextCache[dateId] !== name) {
        nextCache[dateId] = name;
        changed = true;
      }
    }

    if (changed) {
      cachedHolidayNames = nextCache;
      writeCachedHolidayMap(cachedHolidayNames);
      rebuildHolidayMap();
      window.dispatchEvent(new CustomEvent(HOLIDAYS_UPDATED_EVENT));
    }

    return changed;
  })().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}
