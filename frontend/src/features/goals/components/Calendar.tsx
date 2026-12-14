import type { ReactNode } from 'react';
import type { Habit, Language } from '../../../domain/goal';
import { dateString } from '../../../shared/date';
import { Icon } from '../../../shared/ui/Icon';

const WEEKDAYS = {
  tr: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

export function Calendar({
  item,
  month,
  selectedDate,
  year,
  language = 'tr',
  lockFutureDates = false,
  onMonth,
  onDate,
}: {
  item: Habit;
  month: Date;
  selectedDate: string;
  year: number;
  language?: Language;
  lockFutureDates?: boolean;
  onMonth: (offset: number) => void;
  onDate: (date: string) => void;
}) {
  const locale = language === 'en' ? 'en-US' : 'tr-TR';
  const todayIso = dateString(new Date());
  const first = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: ReactNode[] = Array.from({ length: first }, (_, index) => (
    <span className="calendar-empty" key={`empty-${index}`} />
  ));

  for (let day = 1; day <= total; day++) {
    const date = dateString(new Date(month.getFullYear(), month.getMonth(), day));
    const done = item.dates?.includes(date);
    const hasNote = Boolean(item.entries?.[date]?.note?.trim());
    const isFuture = lockFutureDates && date > todayIso;
    cells.push(
      <button
        key={date}
        type="button"
        disabled={isFuture}
        className={`calendar-day ${date === selectedDate ? 'selected' : ''} ${done ? 'done' : ''} ${hasNote ? 'has-note' : ''} ${isFuture ? 'is-locked' : ''}`}
        onClick={() => onDate(date)}
        aria-label={`${day} ${month.toLocaleDateString(locale, { month: 'long' })} ${year}${done ? ', done' : ''}`}
      >
        {day}
        {done && <span className="day-done-dot" />}
      </button>,
    );
  }

  return (
    <div className="calendar">
      <div className="calendar-head">
        <h3>{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h3>
        <div>
          <button
            className="calendar-nav"
            type="button"
            onClick={() => onMonth(-1)}
            disabled={month.getMonth() === 0}
            aria-label={language === 'en' ? 'Previous month' : 'Önceki ay'}
          >
            <Icon name="left" size={18} />
          </button>
          <button
            className="calendar-nav"
            type="button"
            onClick={() => onMonth(1)}
            disabled={month.getMonth() === 11}
            aria-label={language === 'en' ? 'Next month' : 'Sonraki ay'}
          >
            <Icon name="right" size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {WEEKDAYS[language].map((day) => (
          <span className="calendar-weekday" key={day}>
            {day}
          </span>
        ))}
        {cells}
      </div>
    </div>
  );
}
