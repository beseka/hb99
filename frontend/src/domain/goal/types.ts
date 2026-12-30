export type AreaKey =
  | 'learning'
  | 'health'
  | 'career'
  | 'finance'
  | 'projects'
  | 'relationships'
  | 'life'
  | 'growth';

export type Area = {
  key: AreaKey;
  name: string;
  color: string;
  tint: string;
  edge: string;
  position: number;
};

export type HabitFrequency = 'custom' | 'daily' | 'weekly' | 'monthly';
export type HabitPriority = 'low' | 'medium' | 'high';

export type HabitEntry = {
  date: string;
  note?: string;
  value?: number;
  minutes?: number;
  focusSessions?: { id: string; endedAt: string; seconds: number }[];
};

export type CustomRule = {
  kind: 'total' | 'weekdays' | 'interval';
  weekdays?: number[];
  intervalDays?: number;
  startDate?: string;
};

export type Habit = {
  title: string;
  target: number;
  dates: string[];
  entries?: Record<string, HabitEntry>;
  frequency?: HabitFrequency;
  frequencyCount?: number;
  customRule?: CustomRule;
  unit?: string;
  dailyGoal?: number;
  emoji?: string;
  tags?: string[];
  priority?: HabitPriority;
  subGoals?: string[];
};

export type ReviewEntry = {
  id: string;
  period: string;
  createdAt: string;
  wins: string;
  challenges: string;
  nextFocus: string;
};

export type Chart = {
  title: string;
  year: number;
  goals: Record<string, Habit>;
  areaNames: Partial<Record<AreaKey, string>>;
  areaColors?: Partial<Record<AreaKey, string>>;
  archived?: boolean;
  reviews?: ReviewEntry[];
};

export type Language = 'tr' | 'en';
export type ThemeMode = 'light' | 'dark';

export type AppSettings = {
  theme: ThemeMode;
  language: Language;
  lockFutureDates: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  onboardingDone: boolean;
};

export type AppData = {
  schemaVersion: 2;
  activeChartId: string;
  charts: Record<string, Chart>;
  settings: AppSettings;
};
