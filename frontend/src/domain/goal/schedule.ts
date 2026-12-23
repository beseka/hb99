import { dateString } from '../../shared/date';
import { AREAS, RING_POSITIONS } from './areas';
import { habit } from './progress';
import type { Area, Chart, Habit } from './types';

export type TodayStatus = 'due' | 'done' | 'period-complete' | 'optional' | 'not-due';
export type TodayHabit = { area: Area; index: number; item: Habit; status: TodayStatus };

const priorityRank = (item: Habit) => item.priority === 'high' ? 0 : item.priority === 'low' ? 2 : 1;

export const compareTodayPriority = (a: TodayHabit, b: TodayHabit) =>
  priorityRank(a.item) - priorityRank(b.item);

export function todayHabits(chart: Chart, date: string): TodayHabit[] {
  return AREAS.flatMap((area) => RING_POSITIONS.map((index) => {
    const item = habit(chart, area.key, index);
    return { area, index, item, status: todayStatus(item, date, chart.year) };
  })).filter(({ item }) => Boolean(item.title.trim()));
}

const dayNumber = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
};

export function todayStatus(item: Habit, date: string, chartYear: number): TodayStatus {
  if (Number(date.slice(0, 4)) !== chartYear) return 'not-due';
  if (item.dates?.includes(date)) return 'done';
  const frequency = item.frequency || 'custom';
  if (frequency === 'daily') return 'due';
  if (frequency === 'weekly' || frequency === 'monthly') {
    const completed = periodCompletions(item, date);
    return completed >= Math.max(1, item.frequencyCount || 1) ? 'period-complete' : 'due';
  }
  const rule = item.customRule;
  if (!rule || rule.kind === 'total') {
    return new Set((item.dates || []).filter((entry) => entry.startsWith(`${chartYear}-`))).size >= Math.max(1, item.target || 1)
      ? 'period-complete'
      : 'optional';
  }
  if (rule.kind === 'weekdays') {
    return (rule.weekdays || []).includes(new Date(`${date}T12:00:00`).getDay()) ? 'due' : 'not-due';
  }
  const start = rule.startDate || `${chartYear}-01-01`;
  const elapsed = dayNumber(date) - dayNumber(start);
  return elapsed >= 0 && elapsed % Math.max(1, rule.intervalDays || 1) === 0 ? 'due' : 'not-due';
}

export function periodCompletions(item: Habit, date: string): number {
  const current = new Date(`${date}T12:00:00`);
  const start = new Date(current);
  if (item.frequency === 'weekly') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  else start.setDate(1);
  const first = dateString(start);
  const prefix = `${date.slice(0, 4)}-`;
  return new Set((item.dates || []).filter((entry) => entry.startsWith(prefix) && entry >= first && entry <= date)).size;
}

export const chartIsCurrentYear = (chart: Chart) => chart.year === new Date().getFullYear();

export function focusSecondsToday(item: Habit, date: string): number {
  const entry = item.entries?.[date];
  if (!entry) return 0;
  if (entry.minutes !== undefined) return Math.round(entry.minutes * 60);
  return (entry.focusSessions || []).reduce((sum, session) => sum + session.seconds, 0);
}

export function formatFocusDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes} dk ${String(remainder).padStart(2, '0')} sn` : `${minutes} dk`;
}
