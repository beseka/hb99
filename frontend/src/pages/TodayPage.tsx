import { useState } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaName,
  areaPalette,
  count,
  currentStreak,
  effectiveTarget,
  formatPercent,
  habit,
  habitProgress,
} from '../domain/goal';
import type { AreaKey, Chart, Habit, Language } from '../domain/goal';
import { fireConfetti } from '../shared/confetti';
import { dateString } from '../shared/date';
import { t } from '../shared/i18n';
import { Icon } from '../shared/ui/Icon';

export function TodayPage({
  chart,
  language,
  onHabitEdit,
  onOpenPlan,
}: {
  chart: Chart;
  language: Language;
  onHabitEdit: (area: AreaKey, index: number, patch: Partial<Habit>) => void;
  onOpenPlan: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [query, setQuery] = useState('');
  const today = dateString(new Date());

  const items = AREAS.flatMap((area) =>
    RING_POSITIONS.map((index) => {
      const item = habit(chart, area.key, index);
      return { area, index, item, doneToday: item.dates?.includes(today) || false };
    }),
  ).filter((entry) => entry.item.title.trim().length > 0);

  const doneCount = items.filter((e) => e.doneToday).length;
  const filtered = items.filter((entry) => {
    if (filter === 'pending' && entry.doneToday) return false;
    if (filter === 'done' && !entry.doneToday) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      const hay = `${entry.item.title} ${areaName(chart, entry.area)} ${(entry.item.tags || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const toggleToday = (area: AreaKey, index: number, item: Habit) => {
    const wasDone = item.dates?.includes(today);
    const dates = wasDone
      ? item.dates.filter((d) => d !== today)
      : [...(item.dates || []), today].sort();
    onHabitEdit(area, index, { dates });
    if (!wasDone) {
      const nextProgress = habitProgress({ ...item, dates }, chart.year);
      if (nextProgress >= 1 || doneCount + 1 === items.length) {
        fireConfetti();
      }
    }
  };

  return (
    <section className="subpage page-enter">
      <div className="subpage-head">
        <div>
          <span className="section-kicker">
            {chart.title.toUpperCase()} · {today}
          </span>
          <h1>{language === 'en' ? "Today's Checklist" : 'Bugünkü Adımların'}</h1>
        </div>
        <div className="today-summary-pill">
          <strong>
            {doneCount} / {items.length}
          </strong>
          <span>{language === 'en' ? 'completed today' : 'bugün tamamlandı'}</span>
        </div>
      </div>

      <div className="today-toolbar">
        <div className="search-input-wrap">
          <Icon name="search" size={15} />
          <input
            className="text-field"
            value={query}
            placeholder={t(language, 'searchHabits')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filter-pills">
          <button
            type="button"
            className={filter === 'all' ? 'is-active' : ''}
            onClick={() => setFilter('all')}
          >
            {t(language, 'filterAll')}
          </button>
          <button
            type="button"
            className={filter === 'pending' ? 'is-active' : ''}
            onClick={() => setFilter('pending')}
          >
            {t(language, 'filterPendingToday')}
          </button>
          <button
            type="button"
            className={filter === 'done' ? 'is-active' : ''}
            onClick={() => setFilter('done')}
          >
            {t(language, 'filterCompleted')}
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state-card">
          <h3>{language === 'en' ? 'No habits defined yet' : 'Henüz tanımlı alışkanlık yok'}</h3>
          <p>
            {language === 'en'
              ? 'Open the 9×9 Mandala board to add your first habits.'
              : 'İlk alışkanlıklarını eklemek için 9×9 Mandala tahtasını aç.'}
          </p>
          <button type="button" className="primary-button" onClick={onOpenPlan}>
            {t(language, 'plan')} <Icon name="arrow" size={16} />
          </button>
        </div>
      ) : (
        <div className="today-grid">
          {filtered.map(({ area, index, item, doneToday }) => {
            const pal = areaPalette(chart, area);
            const streak = currentStreak(item.dates);
            const prog = habitProgress(item, chart.year);
            const targetVal = effectiveTarget(item, chart.year);
            return (
              <div
                key={`${area.key}-${index}`}
                className={`today-card ${doneToday ? 'is-done' : ''}`}
                style={{ borderLeftColor: pal.color }}
              >
                <button
                  type="button"
                  className={`today-check ${doneToday ? 'is-checked' : ''}`}
                  aria-label={item.title}
                  onClick={() => toggleToday(area.key, index, item)}
                >
                  {doneToday && <Icon name="check" size={16} />}
                </button>
                <div className="today-card-body">
                  <div className="today-card-top">
                    <strong>
                      {item.emoji ? `${item.emoji} ` : ''}
                      {item.title}
                    </strong>
                    {item.priority === 'high' && (
                      <span className="prio-badge">{t(language, 'prioHigh')}</span>
                    )}
                  </div>
                  <div className="today-card-meta">
                    <span style={{ color: pal.color }}>{areaName(chart, area)}</span>
                    <span>
                      {count(item)} / {targetVal} ({formatPercent(prog)})
                    </span>
                    {streak > 0 && <span>🔥 {streak}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
