export type AreaKey =
  'learning' | 'health' | 'career' | 'finance' | 'projects' | 'relationships' | 'life' | 'growth';

export type Area = {
  key: AreaKey;
  name: string;
  color: string;
  tint: string;
  edge: string;
  position: number;
};
export type Habit = { title: string; target: number; dates: string[] };
export type Chart = {
  title: string;
  year: number;
  goals: Record<string, Habit>;
  areaNames: Partial<Record<AreaKey, string>>;
};
export type AppData = { activeChartId: string; charts: Record<string, Chart> };
