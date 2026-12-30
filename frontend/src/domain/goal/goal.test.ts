import { describe, expect, it } from 'vitest';
import {
  buildChartFromTemplate,
  chartProgress,
  countInYear,
  computeBadges,
  currentStreak,
  decodeShareChart,
  effectiveTarget,
  emptyChart,
  emptyHabit,
  encodeShareChart,
  generateIcsForChart,
  habitId,
  habitProgress,
  longestStreak,
  migrateData,
  paceForecast,
  todayStatus,
} from './index';

describe('progress & streak calculations', () => {
  it('calculates habit, area and chart progress accurately', () => {
    const chart = emptyChart('Test', 2027);
    chart.goals[habitId('learning', 0)] = {
      ...emptyHabit(),
      title: 'Read',
      target: 20,
      dates: ['2027-01-01'],
    };
    expect(habitProgress(chart.goals[habitId('learning', 0)], 2027)).toBeCloseTo(0.05);
    expect(chartProgress(chart)).toBeCloseTo(0.05 / 64);
  });

  it('computes effectiveTarget for daily/weekly/monthly frequencies', () => {
    expect(effectiveTarget({ ...emptyHabit(), frequency: 'daily' }, 2027)).toBe(365);
    expect(effectiveTarget({ ...emptyHabit(), frequency: 'daily' }, 2028)).toBe(366);
    expect(
      effectiveTarget({ ...emptyHabit(), frequency: 'weekly', frequencyCount: 3 }, 2027),
    ).toBe(156);
    expect(
      effectiveTarget({ ...emptyHabit(), frequency: 'monthly', frequencyCount: 4 }, 2027),
    ).toBe(48);
  });

  it('computes currentStreak and longestStreak accurately', () => {
    const dates = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-10', '2027-01-11'];
    expect(longestStreak(dates)).toBe(3);
    expect(currentStreak(dates, '2027-01-11')).toBe(2);
    expect(currentStreak(dates, '2027-01-12')).toBe(2);
    expect(currentStreak(dates, '2027-01-15')).toBe(0);
  });

  it('computes paceForecast and badges', () => {
    const chart = buildChartFromTemplate('developer-career', 'Dev', 2027);
    chart.goals[habitId('learning', 0)].dates = ['2027-01-01'];
    const forecast = paceForecast(chart, new Date(2027, 0, 10));
    expect(forecast.projected).toBeGreaterThan(0);
    const badges = computeBadges(chart);
    expect(badges.find((b) => b.id === 'first-step')?.unlocked).toBe(true);
  });
});

describe('today scheduling', () => {
  it('keeps weekly and monthly quotas due until enough separate days are completed', () => {
    const weekly = { ...emptyHabit(), frequency: 'weekly' as const, frequencyCount: 3,
      dates: ['2027-01-04', '2027-01-05'] };
    expect(todayStatus(weekly, '2027-01-06', 2027)).toBe('due');
    expect(todayStatus({ ...weekly, dates: [...weekly.dates, '2027-01-06'] }, '2027-01-06', 2027)).toBe('done');
    expect(todayStatus({ ...weekly, dates: [...weekly.dates, '2027-01-06'] }, '2027-01-07', 2027)).toBe('period-complete');
    expect(todayStatus(weekly, '2027-01-11', 2027)).toBe('due');
    const monthly = { ...emptyHabit(), frequency: 'monthly' as const, frequencyCount: 2,
      dates: ['2027-01-04', '2027-01-08'] };
    expect(todayStatus(monthly, '2027-01-09', 2027)).toBe('period-complete');
    expect(todayStatus(monthly, '2027-02-01', 2027)).toBe('due');
  });

  it('supports custom weekdays, intervals and unscheduled total goals', () => {
    expect(todayStatus({ ...emptyHabit(), customRule: { kind: 'weekdays', weekdays: [1, 3] } }, '2027-01-04', 2027)).toBe('due');
    expect(todayStatus({ ...emptyHabit(), customRule: { kind: 'weekdays', weekdays: [1, 3] } }, '2027-01-05', 2027)).toBe('not-due');
    const interval = { ...emptyHabit(), customRule: { kind: 'interval' as const, intervalDays: 2, startDate: '2027-01-04' } };
    expect(todayStatus(interval, '2027-01-05', 2027)).toBe('not-due');
    expect(todayStatus(interval, '2027-01-06', 2027)).toBe('due');
    const total = { ...emptyHabit(), target: 2, dates: ['2026-12-31', '2027-01-04'] };
    expect(todayStatus(total, '2027-01-05', 2027)).toBe('optional');
    expect(todayStatus({ ...total, dates: [...total.dates, '2027-01-05'] }, '2027-01-06', 2027)).toBe('period-complete');
  });

  it('does not count dates outside the chart year', () => {
    const item = { ...emptyHabit(), target: 2, dates: ['2026-12-31', '2027-01-04'] };
    expect(todayStatus(item, '2026-12-31', 2027)).toBe('not-due');
    expect(countInYear(item, 2027)).toBe(1);
    expect(habitProgress(item, 2027)).toBe(0.5);
  });
});

describe('storage migration, share link & ics export', () => {
  it('migrates v1 data to schema v2 cleanly', () => {
    const v1 = {
      activeChartId: 'chart-2027',
      charts: { 'chart-2027': { title: 'My Goal', year: 2027, goals: {}, areaNames: {} } },
    };
    const migrated = migrateData(v1);
    expect(migrated?.schemaVersion).toBe(2);
    expect(migrated?.settings.theme).toBe('light');
    expect(migrated?.charts['chart-2027'].title).toBe('My Goal');
  });

  it('encodes and decodes shared chart links round-trip', () => {
    const chart = buildChartFromTemplate('healthy-life', 'Sağlık 2027', 2027);
    const token = encodeShareChart(chart);
    const decoded = decodeShareChart(token);
    expect(decoded?.title).toBe('Sağlık 2027');
    expect(Object.keys(decoded?.goals || {}).length).toBeGreaterThan(0);
  });

  it('generates valid ICS calendar output', () => {
    const chart = buildChartFromTemplate('student-success', 'Öğrenci', 2027);
    chart.goals[habitId('learning', 0)].frequency = 'daily';
    const ics = generateIcsForChart(chart);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('BEGIN:VTODO');
    expect(ics).toContain('END:VCALENDAR');
  });
});
