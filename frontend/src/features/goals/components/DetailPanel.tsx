import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaPalette,
  areaProgress,
  chartProgress,
  count,
  currentStreak,
  effectiveTarget,
  encodeShareChart,
  formatNumber,
  formatPercent,
  generateIcsForChart,
  habit,
  habitProgress,
  longestStreak,
  totalHabitMinutes,
  totalHabitValue,
} from '../../../domain/goal';
import type {
  AreaKey,
  Chart,
  Habit,
  HabitFrequency,
  HabitPriority,
  Language,
} from '../../../domain/goal';
import type { Selection } from '../../board/types';
import { downloadTextFile, exportMandalaPng } from '../../../shared/exportBoard';
import { t } from '../../../shared/i18n';
import { Icon } from '../../../shared/ui/Icon';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { Calendar } from './Calendar';
import { PomodoroTimer } from './PomodoroTimer';

const QUICK_EMOJIS = ['✨', '📚', '🏃', '💧', '🧘', '💻', '🎯', '💰', '🥗', '🌙', '✍️', '🎵'];

export function DetailPanel({
  chart,
  selection,
  open,
  selectedDate,
  month,
  language,
  dark,
  lockFutureDates,
  readOnly = false,
  onClose,
  onArea,
  onHabit,
  onChartEdit,
  onAreaEdit,
  onAreaColorEdit,
  onHabitEdit,
  onMonth,
  onDate,
  onToggleDay,
  onToggleLockFuture,
}: {
  chart: Chart;
  selection: Selection;
  open: boolean;
  selectedDate: string;
  month: Date;
  language: Language;
  dark: boolean;
  lockFutureDates: boolean;
  readOnly?: boolean;
  onClose: () => void;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onChartEdit: (patch: Partial<Chart>) => void;
  onAreaEdit: (key: AreaKey, title: string) => void;
  onAreaColorEdit: (key: AreaKey, color?: string) => void;
  onHabitEdit: (key: AreaKey, index: number, patch: Partial<Habit>) => void;
  onMonth: (offset: number) => void;
  onDate: (date: string) => void;
  onToggleDay: () => void;
  onToggleLockFuture: (value: boolean) => void;
}) {
  const [shareMsg, setShareMsg] = useState(false);
  const [newSubGoal, setNewSubGoal] = useState('');

  if (selection.kind === 'main') {
    const value = chartProgress(chart);
    const copyShare = async () => {
      const token = encodeShareChart(chart);
      const url = `${location.origin}${location.pathname}#/share?data=${token}`;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        window.prompt('Link:', url);
      }
      setShareMsg(true);
      setTimeout(() => setShareMsg(false), 2600);
    };

    return (
      <aside
        className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
        style={{ '--selected-accent': '#4f5d53' } as CSSProperties}
        aria-label="Ana hedef ayrıntıları"
      >
        <div className="sidebar-top">
          <div>
            <span className="section-kicker">{language === 'en' ? 'MAIN GOAL' : 'ANA HEDEF'}</span>
            <h2>{chart.title}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="sidebar-scroll detail-content">
          <label className="field-label" htmlFor="chart-title">
            {language === 'en' ? 'Main goal title' : 'Ana hedef adı'}
          </label>
          <input
            id="chart-title"
            className="text-field"
            disabled={readOnly}
            defaultValue={chart.title}
            maxLength={64}
            onBlur={(event) => onChartEdit({ title: event.target.value.trim() || chart.title })}
          />
          <label className="field-label target-label" htmlFor="chart-year">
            {language === 'en' ? 'Target year' : 'Hedef yılı'}
          </label>
          <input
            id="chart-year"
            className="text-field"
            type="number"
            disabled={readOnly}
            defaultValue={chart.year}
            min={2020}
            max={2100}
            onBlur={(event) =>
              onChartEdit({
                year: Math.max(2020, Math.min(2100, Number(event.target.value) || chart.year)),
              })
            }
          />
          <div className="export-actions">
            <button type="button" className="ghost-pill" onClick={() => exportMandalaPng(chart, dark)}>
              <Icon name="image" size={14} /> {t(language, 'exportPng')}
            </button>
            <button
              type="button"
              className="ghost-pill"
              onClick={() =>
                downloadTextFile(
                  `${chart.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.ics`,
                  generateIcsForChart(chart),
                  'text/calendar;charset=utf-8',
                )
              }
            >
              <Icon name="calendar" size={14} /> {t(language, 'exportIcs')}
            </button>
            <button type="button" className="ghost-pill" onClick={() => void copyShare()}>
              <Icon name="share" size={14} /> {t(language, 'shareLink')}
            </button>
          </div>
          {shareMsg && <p className="inline-notice">{t(language, 'shareCopied')}</p>}

          <div className="goal-progress-block">
            <div>
              <span>{language === 'en' ? 'MAIN GOAL PROGRESS' : 'ANA HEDEF İLERLEMESİ'}</span>
              <strong>{formatPercent(value)}</strong>
            </div>
            <div className="sidebar-progress-track">
              <span style={{ width: `${value * 100}%` }} />
            </div>
            <p>
              {language === 'en'
                ? 'Average of all eight sub-goals.'
                : 'Sekiz küçük hedefin ortalaması.'}
            </p>
          </div>
          <h3 className="sidebar-section-title">
            {language === 'en' ? 'Sub-goals' : 'Küçük hedefler'}
          </h3>
          {AREAS.map((area) => (
            <button key={area.key} className="linked-goal" onClick={() => onArea(area.key)}>
              <span>{areaName(chart, area)}</span>
              <strong>{formatPercent(areaProgress(chart, area.key))}</strong>
              <Icon name="right" size={16} />
            </button>
          ))}
        </div>
      </aside>
    );
  }

  const area = areaByKey(selection.area);
  const pal = areaPalette(chart, area);

  if (selection.kind === 'area') {
    const value = areaProgress(chart, area.key);
    return (
      <aside
        className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
        style={{ '--selected-accent': pal.color } as CSSProperties}
        aria-label="Küçük hedef ayrıntıları"
      >
        <div className="sidebar-top">
          <div>
            <span className="section-kicker">{language === 'en' ? 'SUB-GOAL' : 'KÜÇÜK HEDEF'}</span>
            <h2>{areaName(chart, area)}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="sidebar-scroll detail-content">
          <label className="field-label" htmlFor="area-title">
            {language === 'en' ? 'Sub-goal title' : 'Küçük hedef adı'}
          </label>
          <input
            id="area-title"
            className="text-field"
            disabled={readOnly}
            defaultValue={areaName(chart, area)}
            maxLength={64}
            onBlur={(event) => onAreaEdit(area.key, event.target.value.trim() || area.name)}
          />
          {!readOnly && (
            <div className="color-picker-row">
              <label className="field-label" htmlFor="area-color">
                {language === 'en' ? 'Area color' : 'Alan rengi'}
              </label>
              <div className="color-picker-controls">
                <input
                  id="area-color"
                  type="color"
                  value={pal.color}
                  onChange={(e) => onAreaColorEdit(area.key, e.target.value)}
                />
                {chart.areaColors?.[area.key] && (
                  <button
                    type="button"
                    className="ghost-pill"
                    onClick={() => onAreaColorEdit(area.key, undefined)}
                  >
                    {language === 'en' ? 'Reset' : 'Varsayılan'}
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="area-detail-summary">
            <ProgressRing value={value} secondary={`${formatNumber(value * 8)} / 8`} />
            <p>
              {language === 'en'
                ? 'Eight habits drive this sub-goal. Contribution to main goal: '
                : 'Çevresindeki sekiz alışkanlık bu hedefi ilerletir. Ana hedefe katkısı '}
              <strong>{formatPercent(value / 8)}</strong>.
            </p>
          </div>
          <h3 className="sidebar-section-title">
            {language === 'en' ? 'Habits driving this goal' : 'Bu hedefi ilerleten alışkanlıklar'}
          </h3>
          {RING_POSITIONS.map((index, position) => {
            const item = habit(chart, area.key, index);
            return (
              <button key={index} className="linked-goal" onClick={() => onHabit(area.key, index)}>
                <span>
                  {item.emoji ? `${item.emoji} ` : ''}
                  {item.title || `${position + 1}. ${language === 'en' ? 'habit' : 'alışkanlık'}`}
                </span>
                <strong>{formatPercent(habitProgress(item, chart.year))}</strong>
                <Icon name="right" size={16} />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  const item = habit(chart, area.key, selection.index);
  const targetVal = effectiveTarget(item, chart.year);
  const value = habitProgress(item, chart.year);
  const done = item.dates?.includes(selectedDate);
  const date = new Date(`${selectedDate}T12:00:00`);
  const streak = currentStreak(item.dates);
  const best = longestStreak(item.dates);
  const entry = item.entries?.[selectedDate] || { date: selectedDate };
  const totalVal = totalHabitValue(item);
  const totalMins = totalHabitMinutes(item);
  const subGoals = item.subGoals || [];

  const patchEntry = (patch: { note?: string; value?: number; minutes?: number }) => {
    const nextEntry = { ...entry, ...patch, date: selectedDate };
    onHabitEdit(area.key, selection.index, {
      entries: { ...(item.entries || {}), [selectedDate]: nextEntry },
    });
  };

  const logPomodoroMinutes = (minutes: number) => {
    const nextMinutes = (entry.minutes || 0) + minutes;
    const nextDates = item.dates?.includes(selectedDate)
      ? item.dates
      : [...(item.dates || []), selectedDate].sort();
    onHabitEdit(area.key, selection.index, {
      dates: nextDates,
      entries: {
        ...(item.entries || {}),
        [selectedDate]: { ...entry, date: selectedDate, minutes: nextMinutes },
      },
    });
  };

  return (
    <aside
      className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
      style={{ '--selected-accent': pal.color } as CSSProperties}
      aria-label="Alışkanlık takvimi"
    >
      <div className="sidebar-top">
        <div>
          <span className="section-kicker">
            {areaName(chart, area).toUpperCase()} · {language === 'en' ? 'HABIT' : 'ALIŞKANLIK'}
          </span>
          <h2>
            {item.emoji ? `${item.emoji} ` : ''}
            {item.title || (language === 'en' ? 'New habit' : 'Yeni alışkanlık')}
          </h2>
        </div>
        <button className="close-button" onClick={onClose} aria-label="Kapat">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="sidebar-scroll detail-content">
        <div className="streak-strip">
          <span>
            🔥 <strong>{streak}</strong> {t(language, 'streakDays')}
          </span>
          <span>
            🏆 {t(language, 'bestStreak')}: <strong>{best}</strong>
          </span>
          {totalVal > 0 && item.unit && (
            <span>
              📊 <strong>{formatNumber(totalVal)}</strong> {item.unit}
            </span>
          )}
        </div>

        <label className="field-label" htmlFor="habit-title">
          {language === 'en' ? 'Habit title' : 'Alışkanlık adı'}
        </label>
        <input
          id="habit-title"
          className="text-field"
          disabled={readOnly}
          defaultValue={item.title}
          maxLength={64}
          placeholder={language === 'en' ? 'e.g. Read 20 pages daily' : 'Örn. Her gün 20 sayfa oku'}
          onBlur={(event) =>
            onHabitEdit(area.key, selection.index, { title: event.target.value.trim() })
          }
        />

        {!readOnly && (
          <div className="emoji-row">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                className={item.emoji === em ? 'is-active' : ''}
                onClick={() =>
                  onHabitEdit(area.key, selection.index, { emoji: item.emoji === em ? '' : em })
                }
              >
                {em}
              </button>
            ))}
          </div>
        )}

        <div className="two-col-fields">
          <div>
            <label className="field-label" htmlFor="habit-freq">
              {t(language, 'frequency')}
            </label>
            <select
              id="habit-freq"
              className="text-field"
              disabled={readOnly}
              value={item.frequency || 'custom'}
              onChange={(e) => {
                const frequency = e.target.value as HabitFrequency;
                const nextTarget = effectiveTarget(
                  { ...item, frequency, frequencyCount: item.frequencyCount || 1 },
                  chart.year,
                );
                onHabitEdit(area.key, selection.index, { frequency, target: nextTarget });
              }}
            >
              <option value="custom">{t(language, 'freqCustom')}</option>
              <option value="daily">{t(language, 'freqDaily')}</option>
              <option value="weekly">{t(language, 'freqWeekly')}</option>
              <option value="monthly">{t(language, 'freqMonthly')}</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="habit-prio">
              {t(language, 'priority')}
            </label>
            <select
              id="habit-prio"
              className="text-field"
              disabled={readOnly}
              value={item.priority || 'medium'}
              onChange={(e) =>
                onHabitEdit(area.key, selection.index, {
                  priority: e.target.value as HabitPriority,
                })
              }
            >
              <option value="low">{t(language, 'prioLow')}</option>
              <option value="medium">{t(language, 'prioMedium')}</option>
              <option value="high">{t(language, 'prioHigh')}</option>
            </select>
          </div>
        </div>

        {(item.frequency === 'weekly' || item.frequency === 'monthly') && (
          <div className="target-field" style={{ marginTop: 8 }}>
            <input
              type="number"
              disabled={readOnly}
              min={1}
              max={item.frequency === 'weekly' ? 7 : 31}
              value={item.frequencyCount || 1}
              onChange={(e) => {
                const frequencyCount = Math.max(1, Number(e.target.value) || 1);
                const nextTarget = effectiveTarget({ ...item, frequencyCount }, chart.year);
                onHabitEdit(area.key, selection.index, { frequencyCount, target: nextTarget });
              }}
            />
            <span>
              {item.frequency === 'weekly'
                ? language === 'en'
                  ? 'times / week'
                  : 'kez / hafta'
                : language === 'en'
                  ? 'times / month'
                  : 'kez / ay'}{' '}
              ({targetVal} / {chart.year})
            </span>
          </div>
        )}

        {(!item.frequency || item.frequency === 'custom') && (
          <>
            <label className="field-label target-label" htmlFor="habit-target">
              {language === 'en' ? 'Target repetitions' : 'Kaç defa yapmayı hedefliyorsun?'}
            </label>
            <div className="target-field">
              <input
                id="habit-target"
                type="number"
                disabled={readOnly}
                min={1}
                max={9999}
                defaultValue={item.target}
                onBlur={(event) =>
                  onHabitEdit(area.key, selection.index, {
                    target: Math.max(1, Math.min(9999, Number(event.target.value) || 1)),
                  })
                }
              />
              <span>{language === 'en' ? 'times' : 'defa'}</span>
            </div>
          </>
        )}

        <div className="two-col-fields" style={{ marginTop: 8 }}>
          <div>
            <label className="field-label" htmlFor="habit-unit">
              {t(language, 'unit')}
            </label>
            <input
              id="habit-unit"
              className="text-field"
              disabled={readOnly}
              defaultValue={item.unit || ''}
              placeholder="sayfa / km / dk"
              maxLength={16}
              onBlur={(e) => onHabitEdit(area.key, selection.index, { unit: e.target.value.trim() })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="habit-tags">
              {t(language, 'tags')}
            </label>
            <input
              id="habit-tags"
              className="text-field"
              disabled={readOnly}
              defaultValue={(item.tags || []).join(', ')}
              placeholder="sabah, odak"
              onBlur={(e) =>
                onHabitEdit(area.key, selection.index, {
                  tags: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
            />
          </div>
        </div>

        <div className="goal-progress-block">
          <div>
            <span>{language === 'en' ? 'HABIT PROGRESS' : 'ALIŞKANLIK İLERLEMESİ'}</span>
            <strong>
              {count(item)} / {targetVal}
            </strong>
          </div>
          <div className="sidebar-progress-track">
            <span style={{ width: `${value * 100}%` }} />
          </div>
          <p>
            {areaName(chart, area)}: <strong>{formatPercent(value / 8)}</strong> ·{' '}
            {language === 'en' ? 'Main goal' : 'Ana hedef'}:{' '}
            <strong>{formatPercent(value / 64)}</strong>
          </p>
        </div>

        <Calendar
          item={item}
          month={month}
          selectedDate={selectedDate}
          year={chart.year}
          language={language}
          lockFutureDates={lockFutureDates}
          onMonth={onMonth}
          onDate={onDate}
        />

        {!readOnly && (
          <label className="lock-future-toggle">
            <input
              type="checkbox"
              checked={lockFutureDates}
              onChange={(e) => onToggleLockFuture(e.target.checked)}
            />
            <span>{t(language, 'lockFuture')}</span>
          </label>
        )}

        <div className="selected-day-card">
          <div>
            <span>{language === 'en' ? 'SELECTED DAY' : 'SEÇİLİ GÜN'}</span>
            <strong>
              {date.toLocaleDateString(language === 'en' ? 'en-US' : 'tr-TR', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </strong>
          </div>
          {!readOnly && (
            <button className={`done-button ${done ? 'is-done' : ''}`} onClick={onToggleDay}>
              <Icon name={done ? 'check' : 'plus'} size={17} />{' '}
              {done
                ? language === 'en'
                  ? 'Done'
                  : 'Yapıldı'
                : language === 'en'
                  ? 'Mark done'
                  : 'Yapıldı olarak işaretle'}
            </button>
          )}
        </div>

        {!readOnly && (
          <div className="day-journal-box">
            {item.unit && (
              <div className="day-value-row">
                <label className="field-label" htmlFor="day-value">
                  {t(language, 'dailyValue')} ({item.unit})
                </label>
                <input
                  id="day-value"
                  type="number"
                  className="text-field"
                  min={0}
                  value={entry.value ?? ''}
                  placeholder="0"
                  onChange={(e) =>
                    patchEntry({ value: e.target.value === '' ? undefined : Number(e.target.value) })
                  }
                />
              </div>
            )}
            <label className="field-label" htmlFor="day-note">
              {t(language, 'dailyNote')}
            </label>
            <textarea
              id="day-note"
              className="text-field day-note-area"
              rows={2}
              value={entry.note || ''}
              placeholder={
                language === 'en' ? 'How did it go today?' : 'Bugün nasıl geçti? Kısa not...'
              }
              onChange={(e) => patchEntry({ note: e.target.value })}
            />
          </div>
        )}

        {!readOnly && (
          <PomodoroTimer
            language={language}
            totalMinutes={totalMins}
            onLogMinutes={logPomodoroMinutes}
          />
        )}

        <div className="fractal-box">
          <h3 className="sidebar-section-title">
            {t(language, 'subGoals')} ({subGoals.length}/8)
          </h3>
          <div className="fractal-list">
            {subGoals.map((sg, i) => (
              <div key={i} className="fractal-item">
                <span>
                  {i + 1}. {sg}
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    aria-label="Sil"
                    onClick={() =>
                      onHabitEdit(area.key, selection.index, {
                        subGoals: subGoals.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    <Icon name="close" size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!readOnly && subGoals.length < 8 && (
            <form
              className="fractal-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSubGoal.trim()) return;
                onHabitEdit(area.key, selection.index, {
                  subGoals: [...subGoals, newSubGoal.trim()],
                });
                setNewSubGoal('');
              }}
            >
              <input
                className="text-field"
                value={newSubGoal}
                maxLength={60}
                placeholder={t(language, 'addSubGoal')}
                onChange={(e) => setNewSubGoal(e.target.value)}
              />
              <button type="submit" className="ghost-pill">
                <Icon name="plus" size={14} />
              </button>
            </form>
          )}
        </div>
      </div>
    </aside>
  );
}
