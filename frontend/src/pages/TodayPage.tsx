import { useState } from 'react';
import {
  AREAS,
  areaName,
  chartIsCurrentYear,
  compareTodayPriority,
  countInYear,
  focusSecondsToday,
  formatFocusDuration,
  periodCompletions,
  todayHabits,
} from '../domain/goal';
import type { AreaKey, Chart, Habit, Language, TodayHabit } from '../domain/goal';
import { fireConfetti } from '../shared/confetti';
import { dateString } from '../shared/date';
import { t } from '../shared/i18n';
import { Icon } from '../shared/ui/Icon';
import { FilterSelect } from '../shared/ui/FilterSelect';

function periodLabel(item: Habit, date: string, year: number, language: Language): string {
  if (item.frequency === 'weekly' || item.frequency === 'monthly') {
    const unit = item.frequency === 'weekly'
      ? language === 'en' ? 'this week' : 'bu hafta'
      : language === 'en' ? 'this month' : 'bu ay';
    return `${periodCompletions(item, date)}/${item.frequencyCount || 1} · ${unit}`;
  }
  if (!item.frequency || item.frequency === 'custom') {
    return item.customRule?.kind === 'total' || !item.customRule
      ? `${countInYear(item, year)}/${item.target}`
      : language === 'en' ? 'scheduled today' : 'bugün planlı';
  }
  return language === 'en' ? 'daily' : 'her gün';
}

export function TodayPage({ chart, language, onHabitEdit, onOpenPlan, onOpenPomodoro }: {
  chart: Chart;
  language: Language;
  onHabitEdit: (area: AreaKey, index: number, patch: Partial<Habit>) => void;
  onOpenPlan: () => void;
  onOpenPomodoro: (area: AreaKey, index: number) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [query, setQuery] = useState('');
  const today = dateString(new Date());
  const inYear = chartIsCurrentYear(chart);
  const isFutureYear = chart.year > new Date().getFullYear();
  const items = inYear ? todayHabits(chart, today) : [];
  const matching = items.filter(({ area, item, status }) => {
    if (filter === 'pending' && status !== 'due') return false;
    if (filter === 'done' && status !== 'done' && status !== 'period-complete') return false;
    const q = query.trim().toLocaleLowerCase(language === 'en' ? 'en' : 'tr');
    return !q || `${item.title} ${areaName(chart, area)} ${(item.tags || []).join(' ')}`
      .toLocaleLowerCase(language === 'en' ? 'en' : 'tr').includes(q);
  });
  const due = matching.filter((entry) => entry.status === 'due').sort(compareTodayPriority);
  const highDue = due.filter((entry) => entry.item.priority === 'high');
  const regularDue = due.filter((entry) => entry.item.priority !== 'high' && entry.item.priority !== 'low');
  const lowDue = due.filter((entry) => entry.item.priority === 'low');
  const done = matching.filter((entry) => entry.status === 'done').sort(compareTodayPriority);
  const periodComplete = matching.filter((entry) => entry.status === 'period-complete').sort(compareTodayPriority);
  const optional = matching.filter((entry) => entry.status === 'optional').sort(compareTodayPriority);
  const todayTotal = items.filter((entry) => entry.status === 'due' || entry.status === 'done').length;
  const doneTotal = items.filter((entry) => entry.status === 'done').length;

  const toggle = ({ area, index, item }: TodayHabit) => {
    const wasDone = item.dates?.includes(today);
    onHabitEdit(area.key, index, {
      dates: wasDone ? item.dates.filter((day) => day !== today) : [...(item.dates || []), today].sort(),
    });
    if (!wasDone && doneTotal + 1 === todayTotal) fireConfetti();
  };

  const row = (entry: TodayHabit, showArea = false) => {
    const { area, index, item, status } = entry;
    const checked = status === 'done' || status === 'period-complete';
    const seconds = focusSecondsToday(item, today);
    return (
      <div key={`${area.key}-${index}`} className={`daily-row ${checked ? 'is-done' : ''}`}>
        <button type="button" className={`daily-check ${checked ? 'is-checked' : ''}`}
          aria-label={`${item.title}: ${status === 'period-complete' ? 'Dönem hedefi tamamlandı' : checked ? 'Yapıldı' : 'Yapıldı olarak işaretle'}`}
          aria-pressed={checked} disabled={status === 'period-complete'} onClick={() => toggle(entry)}>
          {checked && <Icon name="check" size={16} />}
        </button>
        <div className="daily-row-copy">
          <strong>{item.priority === 'high' && <span className="daily-priority-dot" aria-hidden="true" />}{item.title}</strong>
          <small>{showArea ? `${areaName(chart, area)} · ` : ''}{periodLabel(item, today, chart.year, language)}{seconds > 0 ? ` · ${formatFocusDuration(seconds)}` : ''}</small>
        </div>
        <button type="button" className="daily-focus-link" onClick={() => onOpenPomodoro(area.key, index)}
          title={language === 'en' ? 'Work on this habit' : 'Bu alışkanlıkta çalış'}>
          <Icon name="timer" size={17} />
        </button>
      </div>
    );
  };

  return (
    <section className="subpage page-enter today-page-new">
      <div className="subpage-head">
        <div><span className="section-kicker">{chart.title.toUpperCase()} · {today}</span>
          <h1>{language === 'en' ? "Today's habits" : 'Bugünkü alışkanlıkların'}</h1></div>
        {inYear && <div className="today-summary-pill"><strong>{doneTotal}/{todayTotal}</strong>
          <span>{language === 'en' ? 'done today' : 'bugün yapıldı'}</span></div>}
      </div>
      {!inYear ? (
        <div className="empty-state-card year-prep-card">
          <Icon name="calendar" size={28} />
          <h2>{isFutureYear ? language === 'en' ? `${chart.year} plan is in preparation` : `${chart.year} planı hazırlık aşamasında`
            : language === 'en' ? `${chart.year} plan has ended` : `${chart.year} planı sona erdi`}</h2>
          <p>{isFutureYear
            ? language === 'en' ? 'Daily check-ins and focus logs are available during the plan year.' : 'Günlük işaretlemeler ve çalışma kayıtları planın yılı başladığında açılır.'
            : language === 'en' ? 'Open the plan or select a current-year chart to continue tracking.' : 'İlerlemeyi görmek için planı aç veya kayıt tutmak için bu yılın chartını seç.'}</p>
          <button type="button" className="primary-button" onClick={onOpenPlan}>{language === 'en' ? 'Edit plan' : 'Planı düzenle'}</button>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state-card"><h3>{language === 'en' ? 'No habits yet' : 'Henüz alışkanlık yok'}</h3>
          <button type="button" className="primary-button" onClick={onOpenPlan}>{t(language, 'plan')}</button></div>
      ) : (
        <>
          <div className="today-toolbar">
            <div className="search-input-wrap"><Icon name="search" size={15} />
              <input className="text-field" value={query} placeholder={t(language, 'searchHabits')}
                onChange={(event) => setQuery(event.target.value)} /></div>
            <FilterSelect<'all' | 'pending' | 'done'> value={filter} language={language} onChange={setFilter}
              options={[{ value: 'all', label: t(language, 'filterAll') }, { value: 'pending', label: t(language, 'filterPendingToday') }, { value: 'done', label: t(language, 'filterCompleted') }]} />
          </div>
          <div className="daily-sections">
            <section className="daily-section">
              <div className="daily-section-head"><h2>{language === 'en' ? 'To do today' : 'Bugün yapılacaklar'}</h2><span>{due.length}</span></div>
              {due.length === 0 ? <p className="daily-empty">{language === 'en' ? 'Nothing left on your list today.' : 'Bugün için bekleyen alışkanlık kalmadı.'}</p> : <>
                {highDue.length > 0 && <div className="daily-priority-block">
                  <h3><span className="daily-priority-dot" />{language === 'en' ? 'High priority' : 'Öncelikli'} <small>{highDue.length}</small></h3>
                  <div>{highDue.map((entry) => row(entry, true))}</div>
                </div>}
                {AREAS.map((area) => {
                  const group = regularDue.filter((entry) => entry.area.key === area.key);
                  if (!group.length) return null;
                  return <details className="daily-area" key={area.key} open={area.key === regularDue[0]?.area.key}>
                    <summary><span className="daily-area-dot" style={{ background: area.color }} />{areaName(chart, area)} <em>{group.length}</em><Icon name="chevron" size={16} /></summary>
                    <div>{group.map((entry) => row(entry))}</div>
                  </details>;
                })}
                {lowDue.length > 0 && <details className="daily-area daily-low">
                  <summary>{language === 'en' ? 'Low priority' : 'Düşük öncelik'} <em>{lowDue.length}</em><Icon name="chevron" size={16} /></summary>
                  <div>{lowDue.map((entry) => row(entry, true))}</div>
                </details>}
              </>}
            </section>
            {done.length > 0 && <details className="daily-section daily-completed" open>
              <summary><h2>{language === 'en' ? 'Done today' : 'Bugün yapılanlar'}</h2><span>{done.length}</span><Icon name="chevron" size={16} /></summary>
              <div>{done.map((entry) => row(entry))}</div>
            </details>}
            {periodComplete.length > 0 && <details className="daily-section daily-completed">
              <summary><h2>{language === 'en' ? 'Period goals complete' : 'Dönem hedefi tamamlananlar'}</h2><span>{periodComplete.length}</span><Icon name="chevron" size={16} /></summary>
              <div>{periodComplete.map((entry) => row(entry))}</div>
            </details>}
            {optional.length > 0 && <details className="daily-section daily-optional">
              <summary><h2>{language === 'en' ? 'Unscheduled habits' : 'Planlanmamış alışkanlıklar'}</h2><span>{optional.length}</span><Icon name="chevron" size={16} /></summary>
              <div>{optional.map((entry) => row(entry))}</div>
            </details>}
          </div>
        </>
      )}
    </section>
  );
}
