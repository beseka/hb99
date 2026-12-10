import { AREAS, RING_POSITIONS } from './areas';
import type { Area, AreaKey, Chart, Habit } from './types';

export const habitId = (area: AreaKey, index: number) => `${area}-${index}`;
export const emptyHabit = (): Habit => ({ title: '', target: 1, dates: [] });
export const habit = (chart: Chart, area: AreaKey, index: number): Habit =>
  chart.goals[habitId(area, index)] || emptyHabit();
export const count = (item: Habit) => new Set(item.dates || []).size;
export const habitProgress = (item: Habit) =>
  Math.min(count(item) / Math.max(1, Number(item.target) || 1), 1);
export const areaProgress = (chart: Chart, area: AreaKey) =>
  RING_POSITIONS.reduce<number>((sum, index) => sum + habitProgress(habit(chart, area, index)), 0) /
  8;
export const chartProgress = (chart: Chart) =>
  AREAS.reduce((sum, area) => sum + areaProgress(chart, area.key), 0) / 8;
export const completedHabits = (chart: Chart) =>
  AREAS.reduce(
    (sum, area) =>
      sum +
      RING_POSITIONS.filter((index) => habitProgress(habit(chart, area.key, index)) >= 1).length,
    0,
  );
export const areaName = (chart: Chart, area: Area) => chart.areaNames?.[area.key] || area.name;
export const formatNumber = (value: number) =>
  new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(value);
export const formatPercent = (value: number) => `${formatNumber(value * 100)}%`;
