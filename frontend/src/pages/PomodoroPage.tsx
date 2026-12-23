import { useState } from 'react';
import {
  areaName,
  chartIsCurrentYear,
  compareTodayPriority,
  focusSecondsToday,
  formatFocusDuration,
  todayHabits,
} from '../domain/goal';
import type { AreaKey, Chart, Habit, Language, TodayHabit } from '../domain/goal';
import { PomodoroTimer } from '../features/goals/components/PomodoroTimer';
import { dateString } from '../shared/date';
import { Icon } from '../shared/ui/Icon';

export function PomodoroPage({ chart, language, initialHabitKey, onHabitEdit, onOpenPlan }: {
  chart: Chart;
  language: Language;
  initialHabitKey?: string;
  onHabitEdit: (area: AreaKey, index: number, patch: Partial<Habit>) => void;
  onOpenPlan: () => void;
}) {
  const today = dateString(new Date());
  const inYear = chartIsCurrentYear(chart);
  const isFutureYear = chart.year > new Date().getFullYear();
  const items = inYear ? todayHabits(chart, today) : [];
  const selectable = items.filter((entry) => entry.status !== 'not-due');
  const [selectedKey, setSelectedKey] = useState(initialHabitKey || '');
  const [query, setQuery] = useState('');
  const [engaged, setEngaged] = useState(false);
  const keyFor = (entry: TodayHabit) => `${entry.area.key}-${entry.index}`;
  const selected = selectable.find((entry) => keyFor(entry) === selectedKey) || selectable[0];
  const selectedSessions = selected?.item.entries?.[today]?.focusSessions || [];
  const legacySeconds = selected ? Math.max(0, focusSecondsToday(selected.item, today)
    - selectedSessions.reduce((sum, session) => sum + session.seconds, 0)) : 0;
  const visible = selectable.filter(({ area, item }) =>
    `${item.title} ${areaName(chart, area)}`.toLocaleLowerCase(language === 'en' ? 'en' : 'tr')
      .includes(query.toLocaleLowerCase(language === 'en' ? 'en' : 'tr')),
  );
  const due = visible.filter((entry) => entry.status === 'due').sort(compareTodayPriority);
  const done = visible.filter((entry) => entry.status === 'done').sort(compareTodayPriority);
  const other = visible.filter((entry) => entry.status === 'period-complete' || entry.status === 'optional').sort(compareTodayPriority);
  const allSeconds = items.reduce((sum, entry) => sum + focusSecondsToday(entry.item, today), 0);

  const logSeconds = (seconds: number) => {
    if (!selected) return;
    const { area, index, item } = selected;
    const existing = item.entries?.[today];
    const session = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, endedAt: new Date().toISOString(), seconds };
    onHabitEdit(area.key, index, {
      entries: {
        ...(item.entries || {}),
        [today]: {
          ...existing,
          date: today,
          minutes: (Number(existing?.minutes) || 0) + seconds / 60,
          focusSessions: [...(existing?.focusSessions || []), session],
        },
      },
    });
  };

  const toggle = ({ area, index, item }: TodayHabit) => {
    const wasDone = item.dates?.includes(today);
    onHabitEdit(area.key, index, {
      dates: wasDone ? item.dates.filter((day) => day !== today) : [...(item.dates || []), today].sort(),
    });
  };

  const row = (entry: TodayHabit) => {
    const active = selected && keyFor(entry) === keyFor(selected);
    const seconds = focusSecondsToday(entry.item, today);
    return <div key={keyFor(entry)} className={`focus-task-row ${active ? 'is-selected' : ''}`}>
      <button type="button" className="focus-task-select" aria-pressed={Boolean(active)} disabled={engaged && !active}
        onClick={() => setSelectedKey(keyFor(entry))}>
        <span>{entry.item.priority === 'high' && <i className="daily-priority-dot" aria-hidden="true" />}{entry.item.title}</span>
        <small>{areaName(chart, entry.area)}{seconds ? ` · ${formatFocusDuration(seconds)}` : ''}</small>
      </button>
      <button type="button" className={`daily-check ${entry.status === 'done' || entry.status === 'period-complete' ? 'is-checked' : ''}`}
        aria-label={`${entry.item.title}: ${entry.status === 'period-complete' ? 'Dönem hedefi tamamlandı' : entry.status === 'done' ? 'Yapıldı' : 'Yapıldı olarak işaretle'}`}
        aria-pressed={entry.status === 'done' || entry.status === 'period-complete'}
        disabled={entry.status === 'period-complete'} onClick={() => toggle(entry)}>
        {(entry.status === 'done' || entry.status === 'period-complete') && <Icon name="check" size={15} />}
      </button>
    </div>;
  };

  return <section className="subpage page-enter pomodoro-page">
    <div className="subpage-head">
      <div><span className="section-kicker">{chart.title.toUpperCase()} · {today}</span>
        <h1>Pomodoro</h1></div>
      {inYear && allSeconds > 0 && <div className="today-summary-pill"><strong>{formatFocusDuration(allSeconds)}</strong>
        <span>{language === 'en' ? 'focused today' : 'bugün çalışıldı'}</span></div>}
    </div>
    {!inYear ? <div className="empty-state-card year-prep-card">
      <Icon name="calendar" size={28} />
      <h2>{isFutureYear ? language === 'en' ? `${chart.year} plan is in preparation` : `${chart.year} planı hazırlık aşamasında`
        : language === 'en' ? `${chart.year} plan has ended` : `${chart.year} planı sona erdi`}</h2>
      <p>{isFutureYear ? language === 'en' ? 'Focus logs open during the plan year.' : 'Çalışma kayıtları planın yılı başladığında açılır.'
        : language === 'en' ? 'Select a current-year chart to track new work.' : 'Yeni çalışma kaydetmek için bu yılın chartını seç.'}</p>
      <button type="button" className="primary-button" onClick={onOpenPlan}>{language === 'en' ? 'Edit plan' : 'Planı düzenle'}</button>
    </div> : !selected ? <div className="empty-state-card">
      <h2>{language === 'en' ? 'Add a habit to start' : 'Başlamak için alışkanlık ekle'}</h2>
      <button type="button" className="primary-button" onClick={onOpenPlan}>{language === 'en' ? 'Open plan' : 'Planı aç'}</button>
    </div> : <div className="pomodoro-layout">
      <div className="pomodoro-workspace">
        <div className="pomodoro-current">
          <span className="section-kicker">{language === 'en' ? 'WORKING ON' : 'ÜZERİNDE ÇALIŞILAN'}</span>
          <h2>{selected.item.title}</h2>
          <p>{areaName(chart, selected.area)} · {language === 'en' ? 'Today' : 'Bugün'} {formatFocusDuration(focusSecondsToday(selected.item, today))}</p>
        </div>
        <PomodoroTimer language={language} onLogSeconds={logSeconds} onEngagedChange={setEngaged} />
        <p className="pomodoro-help">{language === 'en'
          ? 'Saving work adds time to the log. Marking the habit done is a separate action.'
          : 'Çalışmayı kaydetmek süreyi günlüğe ekler. Alışkanlığı tamamlamak ayrı bir işlemdir.'}</p>
        <div className="focus-log">
          <h3>{language === 'en' ? "Today's work log" : 'Bugünkü çalışma günlüğü'}</h3>
          {selectedSessions.length === 0 && legacySeconds === 0
            ? <p>{language === 'en' ? 'No saved sessions yet.' : 'Henüz kaydedilmiş çalışma yok.'}</p>
            : [...selectedSessions].reverse().map((session) =>
              <div key={session.id}><span>{new Date(session.endedAt).toLocaleTimeString(language === 'en' ? 'en-US' : 'tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
                <strong>{formatFocusDuration(session.seconds)}</strong></div>)}
          {legacySeconds > 0 && <div><span>{language === 'en' ? 'Earlier work' : 'Önceki çalışma'}</span>
            <strong>{formatFocusDuration(legacySeconds)}</strong></div>}
        </div>
      </div>
      <div className="focus-task-list">
        <div className="focus-task-head"><div><span className="section-kicker">{language === 'en' ? 'TODAY' : 'BUGÜN'}</span>
          <h2>{language === 'en' ? 'Choose a habit' : 'Alışkanlık seç'}</h2></div><span>{due.length} {language === 'en' ? 'left' : 'kaldı'}</span></div>
        <div className="search-input-wrap"><Icon name="search" size={15} />
          <input className="text-field" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder={language === 'en' ? 'Search habits' : 'Alışkanlık ara...'} /></div>
        <div className="focus-task-group"><h3>{language === 'en' ? 'To do' : 'Yapılacaklar'}</h3>{due.map(row)}</div>
        {done.length > 0 && <div className="focus-task-group"><h3>{language === 'en' ? 'Done today' : 'Bugün yapılanlar'}</h3>{done.map(row)}</div>}
        {other.length > 0 && <details className="focus-task-group"><summary>{language === 'en' ? 'Other habits' : 'Diğer alışkanlıklar'} · {other.length}</summary><div>{other.map(row)}</div></details>}
      </div>
    </div>}
  </section>;
}
