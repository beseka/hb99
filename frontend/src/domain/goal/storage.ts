import type { AppData, Chart, Habit } from './types';

const STORAGE_KEY = 'buildyou-plan-v1';

export function emptyChart(title = '2027 Ana Hedef', year = 2027): Chart {
  return { title, year, goals: {}, areaNames: {} };
}

export function loadData(): AppData {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.charts && saved?.activeChartId && saved.charts[saved.activeChartId])
      return saved as AppData;
    if (saved?.plans) {
      const charts: Record<string, Chart> = {};
      for (const [year, oldPlan] of Object.entries(
        saved.plans as Record<string, { goals?: Record<string, Habit> }>,
      )) {
        charts[`chart-${year}`] = {
          ...emptyChart(`${year} Ana Hedef`, Number(year)),
          goals: oldPlan.goals || {},
        };
      }
      if (!Object.keys(charts).length) charts['chart-2027'] = emptyChart();
      const activeChartId = charts[`chart-${saved.year}`]
        ? `chart-${saved.year}`
        : Object.keys(charts)[0];
      return { activeChartId, charts };
    }
  } catch {
    /* Invalid local data starts a fresh chart. */
  }
  return { activeChartId: 'chart-2027', charts: { 'chart-2027': emptyChart() } };
}

export function saveData(data: AppData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* The current session still works. */
  }
}
