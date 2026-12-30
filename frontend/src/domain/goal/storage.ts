import { AREAS, RING_POSITIONS } from './areas';
import { areaName, habit } from './progress';
import type { AppData, AppSettings, Chart, Habit } from './types';

export const STORAGE_KEY = 'buildyou-plan-v2';
const LEGACY_STORAGE_KEY = 'buildyou-plan-v1';

export const defaultSettings = (): AppSettings => ({
  theme: 'light',
  language: 'tr',
  lockFutureDates: false,
  reminderEnabled: false,
  reminderTime: '20:00',
  onboardingDone: false,
});

export function emptyChart(title = '2027 Ana Hedef', year = 2027): Chart {
  return { title, year, goals: {}, areaNames: {}, areaColors: {}, reviews: [] };
}

function normalizeChart(raw: Partial<Chart>, fallbackYear = 2027): Chart {
  return {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : `${fallbackYear} Ana Hedef`,
    year: typeof raw.year === 'number' && raw.year >= 2020 && raw.year <= 2100 ? raw.year : fallbackYear,
    goals: raw.goals && typeof raw.goals === 'object' ? raw.goals : {},
    areaNames: raw.areaNames && typeof raw.areaNames === 'object' ? raw.areaNames : {},
    areaColors: raw.areaColors && typeof raw.areaColors === 'object' ? raw.areaColors : {},
    archived: Boolean(raw.archived),
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
  };
}

export function migrateData(saved: unknown): AppData | null {
  if (!saved || typeof saved !== 'object') return null;
  const obj = saved as Record<string, unknown>;

  if (obj.charts && typeof obj.charts === 'object') {
    const rawCharts = obj.charts as Record<string, Partial<Chart>>;
    const charts: Record<string, Chart> = {};
    for (const [id, ch] of Object.entries(rawCharts)) {
      if (ch && typeof ch === 'object') charts[id] = normalizeChart(ch);
    }
    const ids = Object.keys(charts);
    if (!ids.length) charts['chart-2027'] = emptyChart();
    const activeChartId =
      typeof obj.activeChartId === 'string' && charts[obj.activeChartId]
        ? obj.activeChartId
        : Object.keys(charts)[0];
    const settings: AppSettings = {
      ...defaultSettings(),
      ...((obj.settings && typeof obj.settings === 'object'
        ? obj.settings
        : {}) as Partial<AppSettings>),
    };
    return { schemaVersion: 2, activeChartId, charts, settings };
  }

  if (obj.plans && typeof obj.plans === 'object') {
    const charts: Record<string, Chart> = {};
    for (const [year, oldPlan] of Object.entries(
      obj.plans as Record<string, { goals?: Record<string, Habit> }>,
    )) {
      charts[`chart-${year}`] = {
        ...emptyChart(`${year} Ana Hedef`, Number(year) || 2027),
        goals: oldPlan?.goals || {},
      };
    }
    if (!Object.keys(charts).length) charts['chart-2027'] = emptyChart();
    const activeChartId = charts[`chart-${obj.year}`]
      ? `chart-${obj.year}`
      : Object.keys(charts)[0];
    return { schemaVersion: 2, activeChartId, charts, settings: defaultSettings() };
  }

  return null;
}

export function loadData(): AppData {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const migrated = migrateData(JSON.parse(rawV2));
      if (migrated) return migrated;
    }
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const migrated = migrateData(JSON.parse(rawV1));
      if (migrated) return migrated;
    }
  } catch {
    /* Invalid local data starts a fresh chart. */
  }
  return {
    schemaVersion: 2,
    activeChartId: 'chart-2027',
    charts: { 'chart-2027': emptyChart() },
    settings: defaultSettings(),
  };
}

export function saveData(data: AppData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* The current session still works. */
  }
}

export function exportAppDataJson(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function parseImportData(jsonText: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonText);
    return migrateData(parsed);
  } catch {
    return null;
  }
}

export function encodeShareChart(chart: Chart): string {
  const json = JSON.stringify(chart);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareChart(token: string): Chart | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeChart(parsed as Partial<Chart>);
  } catch {
    return null;
  }
}

export function generateIcsForChart(chart: Chart): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BuildYou//Mandala Chart//TR',
    `X-WR-CALNAME:${chart.title.replace(/[\r\n,;]/g, ' ')}`,
  ];
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const startDay = `${chart.year}0101`;

  for (const area of AREAS) {
    for (const index of RING_POSITIONS) {
      const item = habit(chart, area.key, index);
      if (!item.title.trim()) continue;
      const summary = `${item.title} (${areaName(chart, area)})`.replace(
        /[\r\n,;]/g,
        ' ',
      );
      let rrule = '';
      let firstDay = startDay;
      if (item.frequency === 'daily') rrule = 'FREQ=DAILY';
      else if (item.frequency === 'custom' && item.customRule?.kind === 'weekdays') {
        const dayNames = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
        const selected = (item.customRule.weekdays || []).map((day) => dayNames[day]).filter(Boolean);
        if (selected.length) rrule = `FREQ=WEEKLY;BYDAY=${selected.join(',')}`;
      } else if (item.frequency === 'custom' && item.customRule?.kind === 'interval') {
        rrule = `FREQ=DAILY;INTERVAL=${Math.max(1, item.customRule.intervalDays || 1)}`;
        if (item.customRule.startDate?.startsWith(`${chart.year}-`)) firstDay = item.customRule.startDate.replace(/-/g, '');
      }
      if (!rrule) {
        const description = item.frequency === 'weekly' || item.frequency === 'monthly'
          ? `${item.frequencyCount || 1} different days per ${item.frequency === 'weekly' ? 'week' : 'month'}`
          : `${item.target} completed days in ${chart.year}`;
        lines.push('BEGIN:VTODO', `UID:buildyou-${chart.year}-${area.key}-${index}@buildyou.app`,
          `DTSTAMP:${nowStamp}`, `SUMMARY:${summary}`, `DESCRIPTION:${description}`, 'END:VTODO');
        continue;
      }
      lines.push(
        'BEGIN:VEVENT',
        `UID:buildyou-${chart.year}-${area.key}-${index}@buildyou.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${firstDay}`,
        `RRULE:${rrule};UNTIL=${chart.year}1231`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:BuildYou Mandala Chart - ${chart.title}`,
        'END:VEVENT',
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
