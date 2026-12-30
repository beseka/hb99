import { AREAS, RING_POSITIONS } from './areas';
import { dateString } from '../../shared/date';
import type { Area, AreaKey, Chart, Habit } from './types';

export const habitId = (area: AreaKey, index: number) => `${area}-${index}`;

export const emptyHabit = (): Habit => ({
  title: '',
  target: 1,
  dates: [],
  entries: {},
  frequency: 'custom',
  frequencyCount: 1,
  priority: 'medium',
  tags: [],
  subGoals: [],
});

export const habit = (chart: Chart, area: AreaKey, index: number): Habit =>
  chart.goals[habitId(area, index)] || emptyHabit();

export const count = (item: Habit) => new Set(item.dates || []).size;
export const countInYear = (item: Habit, year: number) =>
  new Set((item.dates || []).filter((date) => date.startsWith(`${year}-`))).size;

export const isLeapYear = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export const effectiveTarget = (item: Habit, year = new Date().getFullYear()): number => {
  const freq = item.frequency || 'custom';
  const perPeriod = Math.max(1, Number(item.frequencyCount) || 1);
  if (freq === 'daily') return isLeapYear(year) ? 366 : 365;
  if (freq === 'weekly') return Math.min(366, perPeriod * 52);
  if (freq === 'monthly') return Math.min(366, perPeriod * 12);
  if (item.customRule?.kind === 'weekdays') {
    const weekdays = item.customRule.weekdays || [];
    let total = 0;
    for (let day = new Date(year, 0, 1); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
      if (weekdays.includes(day.getDay())) total += 1;
    }
    return Math.max(1, total);
  }
  if (item.customRule?.kind === 'interval') {
    const interval = Math.max(1, item.customRule.intervalDays || 1);
    const start = item.customRule.startDate ? new Date(`${item.customRule.startDate}T12:00:00`) : new Date(year, 0, 1);
    const yearEnd = new Date(year + 1, 0, 1);
    let total = 0;
    for (let day = new Date(start); day < yearEnd; day.setDate(day.getDate() + interval)) {
      if (day.getFullYear() === year) total += 1;
    }
    return Math.max(1, total);
  }
  return Math.max(1, Number(item.target) || 1);
};

export const habitProgress = (item: Habit, year?: number) =>
  Math.min((year ? countInYear(item, year) : count(item)) / Math.max(1, year ? effectiveTarget(item, year) : Math.max(1, Number(item.target) || 1)), 1);

export const areaProgress = (chart: Chart, area: AreaKey) =>
  RING_POSITIONS.reduce<number>(
    (sum, index) => sum + habitProgress(habit(chart, area, index), chart.year),
    0,
  ) / 8;

export const chartProgress = (chart: Chart) =>
  AREAS.reduce((sum, area) => sum + areaProgress(chart, area.key), 0) / 8;

export const completedHabits = (chart: Chart) =>
  AREAS.reduce(
    (sum, area) =>
      sum +
      RING_POSITIONS.filter(
        (index) => habitProgress(habit(chart, area.key, index), chart.year) >= 1,
      ).length,
    0,
  );

export const definedHabits = (chart: Chart) =>
  AREAS.reduce(
    (sum, area) =>
      sum + RING_POSITIONS.filter((index) => Boolean(habit(chart, area.key, index).title.trim())).length,
    0,
  );

export const areaName = (chart: Chart, area: Area) => chart.areaNames?.[area.key] || area.name;

export function areaPalette(chart: Chart, area: Area): { color: string; tint: string; edge: string } {
  const custom = chart.areaColors?.[area.key];
  if (!custom) return { color: area.color, tint: area.tint, edge: area.edge };
  return {
    color: custom,
    tint: `${custom}22`,
    edge: `${custom}55`,
  };
}

export const formatNumber = (value: number) =>
  new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(value);

export const formatPercent = (value: number) => `${formatNumber(value * 100)}%`;

function parseDayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
}

export function currentStreak(dates: string[] = [], referenceDate?: string): number {
  const unique = Array.from(new Set(dates)).sort();
  if (!unique.length) return 0;
  const now = referenceDate || dateString(new Date());
  const todayNum = parseDayNumber(now);
  const daySet = new Set(unique.map(parseDayNumber));
  let cursor = daySet.has(todayNum) ? todayNum : daySet.has(todayNum - 1) ? todayNum - 1 : -1;
  if (cursor === -1) return 0;
  let streak = 0;
  while (daySet.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

export function longestStreak(dates: string[] = []): number {
  const nums = Array.from(new Set(dates))
    .map(parseDayNumber)
    .sort((a, b) => a - b);
  if (!nums.length) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

export function dailyActivityMap(chart: Chart): Record<string, number> {
  const map: Record<string, number> = {};
  for (const area of AREAS) {
    for (const index of RING_POSITIONS) {
      const item = habit(chart, area.key, index);
      for (const date of new Set((item.dates || []).filter((entry) => entry.startsWith(`${chart.year}-`)))) {
        map[date] = (map[date] || 0) + 1;
      }
    }
  }
  return map;
}

export function chartCurrentStreak(chart: Chart, referenceDate?: string): number {
  return currentStreak(Object.keys(dailyActivityMap(chart)), referenceDate);
}

export function chartLongestStreak(chart: Chart): number {
  return longestStreak(Object.keys(dailyActivityMap(chart)));
}

export function monthlyTrend(chart: Chart): { month: number; count: number }[] {
  const counts = Array.from({ length: 12 }, (_, month) => ({ month, count: 0 }));
  const prefix = `${chart.year}-`;
  const map = dailyActivityMap(chart);
  for (const [date, n] of Object.entries(map)) {
    if (!date.startsWith(prefix)) continue;
    const m = Number(date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) counts[m].count += n;
  }
  return counts;
}

export type PaceForecast = {
  projected: number;
  elapsedRatio: number;
  status: 'not-started' | 'ahead' | 'on-track' | 'behind';
};

export function paceForecast(chart: Chart, now = new Date()): PaceForecast {
  const progress = chartProgress(chart);
  if (progress === 0) return { projected: 0, elapsedRatio: 0, status: 'not-started' };
  const yearStart = new Date(chart.year, 0, 1).getTime();
  const yearEnd = new Date(chart.year + 1, 0, 1).getTime();
  const clampedNow = Math.max(yearStart, Math.min(yearEnd, now.getTime()));
  const elapsedRatio = Math.max(1 / 365, (clampedNow - yearStart) / (yearEnd - yearStart));
  const projected = Math.min(1, progress / elapsedRatio);
  const status =
    projected >= 0.95 ? 'ahead' : projected >= 0.7 ? 'on-track' : 'behind';
  return { projected, elapsedRatio, status };
}

export function totalHabitValue(item: Habit): number {
  if (!item.entries) return 0;
  return Object.values(item.entries).reduce((sum, e) => sum + (Number(e.value) || 0), 0);
}

export function totalHabitMinutes(item: Habit): number {
  if (!item.entries) return 0;
  return Object.values(item.entries).reduce((sum, e) => sum + (Number(e.minutes) || 0), 0);
}
