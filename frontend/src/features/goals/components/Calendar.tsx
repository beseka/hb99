import type { ReactNode } from 'react';
import type { Habit } from '../../../domain/goal';
import { dateString } from '../../../shared/date';
import { Icon } from '../../../shared/ui/Icon';

const weekdays = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export function Calendar({
  item,
  month,
  selectedDate,
  year,
  onMonth,
  onDate,
}: {
  item: Habit;
  month: Date;
  selectedDate: string;
  year: number;
  onMonth: (offset: number) => void;
  onDate: (date: string) => void;
}) {
  const first = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7;
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: ReactNode[] = Array.from({ length: first }, (_, index) => (
    <span className="calendar-empty" key={`empty-${index}`} />
  ));
  for (let day = 1; day <= total; day++) {
    const date = dateString(new Date(month.getFullYear(), month.getMonth(), day));
    const done = item.dates?.includes(date);
    cells.push(
      <button
        key={date}
        type="button"
        className={`calendar-day ${date === selectedDate ? 'selected' : ''} ${done ? 'done' : ''}`}
        onClick={() => onDate(date)}
        aria-label={`${day} ${month.toLocaleDateString('tr-TR', { month: 'long' })} ${year}${done ? ', yapıldı' : ''}`}
      >
        {day}
        {done && <span className="day-done-dot" />}
      </button>,
    );
  }
  return (
    <div className="calendar">
      <div className="calendar-head">
        <h3>{month.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })}</h3>
        <div>
          <button
            className="calendar-nav"
            type="button"
            onClick={() => onMonth(-1)}
            disabled={month.getMonth() === 0}
            aria-label="Önceki ay"
          >
            <Icon name="left" size={18} />
          </button>
          <button
            className="calendar-nav"
            type="button"
            onClick={() => onMonth(1)}
            disabled={month.getMonth() === 11}
            aria-label="Sonraki ay"
          >
            <Icon name="right" size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {weekdays.map((day) => (
          <span className="calendar-weekday" key={day}>
            {day}
          </span>
        ))}
        {cells}
      </div>
    </div>
  );
}
