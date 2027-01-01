import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const HOLIDAYS_FILE = path.join(ROOT, 'public', 'sl-holidays.json');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FETCH_TIMEOUT_MS = 15000;

function resolveTargetYear() {
  const argIdx = process.argv.indexOf('--year');
  const rawArg = argIdx !== -1 ? process.argv[argIdx + 1] : process.env.TARGET_YEAR;
  if (rawArg) {
    const parsed = parseInt(String(rawArg).trim(), 10);
    if (Number.isInteger(parsed) && parsed >= 2026 && parsed <= 2100) {
      return parsed;
    }
  }
  return new Date().getUTCFullYear() + 1;
}

function normalizeEntries(payload, targetYear) {
  const result = {};
  const prefix = `${targetYear}-`;

  const add = (dateValue, nameValue) => {
    if (typeof dateValue !== 'string' || typeof nameValue !== 'string') return;
    const dateId = dateValue.trim().slice(0, 10);
    const name = nameValue.trim();
    if (!DATE_RE.test(dateId) || !dateId.startsWith(prefix) || !name) return;
    if (!result[dateId]) {
      result[dateId] = name;
    } else if (!result[dateId].toLowerCase().includes(name.toLowerCase())) {
      result[dateId] = `${result[dateId]} & ${name}`;
    }
  };

  const inspectList = (list) => {
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const date = item.date || item.start || item.dateId || item.day;
      const name = item.name || item.summary || item.title || item.description;
      if (typeof date === 'string' && typeof name === 'string') {
        add(date, name);
      } else if (item.start && typeof item.start === 'object' && typeof item.start.date === 'string') {
        add(item.start.date, name);
      }
    }
  };

  if (Array.isArray(payload)) {
    inspectList(payload);
  } else if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.holidays)) {
      inspectList(payload.holidays);
    } else if (Array.isArray(payload.data)) {
      inspectList(payload.data);
    } else if (payload.data && typeof payload.data === 'object') {
      for (const [k, v] of Object.entries(payload.data)) {
        if (DATE_RE.test(k) && typeof v === 'string') {
          add(k, v);
        } else if (DATE_RE.test(k) && v && typeof v === 'object') {
          add(k, v.name || v.summary || v.title);
        }
      }
    } else {
      for (const [k, v] of Object.entries(payload)) {
        if (DATE_RE.test(k) && typeof v === 'string') {
          add(k, v);
        } else if (DATE_RE.test(k) && v && typeof v === 'object') {
          add(k, v.name || v.summary || v.title);
        }
      }
    }
  }

  return result;
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'WorkTrack-Holiday-Updater/1.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const targetYear = resolveTargetYear();
  console.log(`Fetching Sri Lanka holidays for ${targetYear}...`);

  let existing = {};
  if (fs.existsSync(HOLIDAYS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(HOLIDAYS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        existing = parsed;
      }
    } catch (err) {
      console.warn('Warning: could not parse existing public/sl-holidays.json:', err.message);
    }
  }

  const sources = [
    `https://cdn.jsdelivr.net/npm/lk-holidays/data/${targetYear}.json`,
    `https://induwara.lk/api/v1/holidays?year=${targetYear}`,
  ];

  let fetchedMap = {};
  for (const url of sources) {
    try {
      console.log(`Trying source: ${url}`);
      const payload = await fetchJsonWithTimeout(url);
      const parsed = normalizeEntries(payload, targetYear);
      const count = Object.keys(parsed).length;
      console.log(`  -> parsed ${count} entries for ${targetYear}`);
      if (count > 0) {
        fetchedMap = { ...parsed, ...fetchedMap };
        if (count >= 12) break; // Official SL calendar has 20+ holidays (12+ Poya days)
      }
    } catch (err) {
      console.warn(`  -> failed (${url}): ${err.message}`);
    }
  }

  const fetchedCount = Object.keys(fetchedMap).length;
  if (fetchedCount === 0) {
    console.log(
      `No new holiday entries published yet for ${targetYear}; keeping public/sl-holidays.json unchanged.`
    );
    return;
  }

  const merged = { ...existing };
  let addedOrUpdated = 0;
  for (const [dateId, name] of Object.entries(fetchedMap)) {
    if (merged[dateId] !== name) {
      merged[dateId] = name;
      addedOrUpdated++;
    }
  }

  const sorted = Object.fromEntries(
    Object.keys(merged)
      .filter((k) => DATE_RE.test(k) && typeof merged[k] === 'string' && merged[k].trim())
      .sort()
      .map((k) => [k, merged[k].trim()])
  );

  fs.mkdirSync(path.dirname(HOLIDAYS_FILE), { recursive: true });
  fs.writeFileSync(HOLIDAYS_FILE, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
  console.log(
    `Updated public/sl-holidays.json for ${targetYear} (${addedOrUpdated} added/updated, ${Object.keys(sorted).length} total entries).`
  );
}

main().catch((err) => {
  console.error('Holiday updater encountered an unexpected error:', err);
  process.exit(1);
});
