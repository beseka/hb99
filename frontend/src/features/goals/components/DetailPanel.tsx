import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaProgress,
  chartProgress,
  count,
  formatNumber,
  formatPercent,
  habit,
  habitProgress,
} from '../../../domain/goal';
import type { AreaKey, Chart, Habit } from '../../../domain/goal';
import type { Selection } from '../../board/types';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { Icon } from '../../../shared/ui/Icon';
import { Calendar } from './Calendar';

export function DetailPanel({
  chart,
  selection,
  open,
  selectedDate,
  month,
  onClose,
  onArea,
  onHabit,
  onChartEdit,
  onAreaEdit,
  onHabitEdit,
  onMonth,
  onDate,
  onToggleDay,
}: {
  chart: Chart;
  selection: Selection;
  open: boolean;
  selectedDate: string;
  month: Date;
  onClose: () => void;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onChartEdit: (patch: Partial<Chart>) => void;
  onAreaEdit: (key: AreaKey, title: string) => void;
  onHabitEdit: (key: AreaKey, index: number, patch: Partial<Habit>) => void;
  onMonth: (offset: number) => void;
  onDate: (date: string) => void;
  onToggleDay: () => void;
}) {
  if (selection.kind === 'main') {
    const value = chartProgress(chart);
    return (
      <aside
        className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
        style={{ '--selected-accent': '#4f5d53' } as CSSProperties}
        aria-label="Ana hedef ayrıntıları"
      >
        <div className="sidebar-top">
          <div>
            <span className="section-kicker">ANA HEDEF</span>
            <h2>{chart.title}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="sidebar-scroll detail-content">
          <label className="field-label" htmlFor="chart-title">
            Ana hedef adı
          </label>
          <input
            id="chart-title"
            className="text-field"
            defaultValue={chart.title}
            maxLength={64}
            onBlur={(event) => onChartEdit({ title: event.target.value.trim() || chart.title })}
          />
          <label className="field-label target-label" htmlFor="chart-year">
            Hedef yılı
          </label>
          <input
            id="chart-year"
            className="text-field"
            type="number"
            defaultValue={chart.year}
            min={2020}
            max={2100}
            onBlur={(event) =>
              onChartEdit({
                year: Math.max(2020, Math.min(2100, Number(event.target.value) || chart.year)),
              })
            }
          />
          <div className="goal-progress-block">
            <div>
              <span>ANA HEDEF İLERLEMESİ</span>
              <strong>{formatPercent(value)}</strong>
            </div>
            <div className="sidebar-progress-track">
              <span style={{ width: `${value * 100}%` }} />
            </div>
            <p>Sekiz küçük hedefin ortalaması.</p>
          </div>
          <h3 className="sidebar-section-title">Küçük hedefler</h3>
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
  if (selection.kind === 'area') {
    const value = areaProgress(chart, area.key);
    return (
      <aside
        className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
        style={{ '--selected-accent': area.color } as CSSProperties}
        aria-label="Küçük hedef ayrıntıları"
      >
        <div className="sidebar-top">
          <div>
            <span className="section-kicker">KÜÇÜK HEDEF</span>
            <h2>{areaName(chart, area)}</h2>
          </div>
          <button className="close-button" onClick={onClose} aria-label="Kapat">
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="sidebar-scroll detail-content">
          <label className="field-label" htmlFor="area-title">
            Küçük hedef adı
          </label>
          <input
            id="area-title"
            className="text-field"
            defaultValue={areaName(chart, area)}
            maxLength={64}
            onBlur={(event) => onAreaEdit(area.key, event.target.value.trim() || area.name)}
          />
          <div className="area-detail-summary">
            <ProgressRing value={value} secondary={`${formatNumber(value * 8)} / 8`} />
            <p>
              Çevresindeki sekiz alışkanlık bu hedefi ilerletir. Ana hedefe katkısı{' '}
              <strong>{formatPercent(value / 8)}</strong>.
            </p>
          </div>
          <h3 className="sidebar-section-title">Bu hedefi ilerleten alışkanlıklar</h3>
          {RING_POSITIONS.map((index, position) => {
            const item = habit(chart, area.key, index);
            return (
              <button key={index} className="linked-goal" onClick={() => onHabit(area.key, index)}>
                <span>{item.title || `${position + 1}. alışkanlık`}</span>
                <strong>{formatPercent(habitProgress(item))}</strong>
                <Icon name="right" size={16} />
              </button>
            );
          })}
        </div>
      </aside>
    );
  }
  const item = habit(chart, area.key, selection.index);
  const value = habitProgress(item);
  const done = item.dates?.includes(selectedDate);
  const date = new Date(`${selectedDate}T12:00:00`);
  return (
    <aside
      className={`goal-sidebar detail-panel ${open ? 'is-open' : ''}`}
      style={{ '--selected-accent': area.color } as CSSProperties}
      aria-label="Alışkanlık takvimi"
    >
      <div className="sidebar-top">
        <div>
          <span className="section-kicker">{areaName(chart, area).toUpperCase()} · ALIŞKANLIK</span>
          <h2>{item.title || 'Yeni alışkanlık'}</h2>
        </div>
        <button className="close-button" onClick={onClose} aria-label="Kapat">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className="sidebar-scroll detail-content">
        <label className="field-label" htmlFor="habit-title">
          Alışkanlık adı
        </label>
        <input
          id="habit-title"
          className="text-field"
          defaultValue={item.title}
          maxLength={64}
          placeholder="Örn. Her gün 20 sayfa oku"
          onBlur={(event) =>
            onHabitEdit(area.key, selection.index, { title: event.target.value.trim() })
          }
        />
        <label className="field-label target-label" htmlFor="habit-target">
          Kaç defa yapmayı hedefliyorsun?
        </label>
        <div className="target-field">
          <input
            id="habit-target"
            type="number"
            min={1}
            max={9999}
            defaultValue={item.target}
            onBlur={(event) =>
              onHabitEdit(area.key, selection.index, {
                target: Math.max(1, Math.min(9999, Number(event.target.value) || 1)),
              })
            }
          />
          <span>defa</span>
        </div>
        <div className="goal-progress-block">
          <div>
            <span>ALIŞKANLIK İLERLEMESİ</span>
            <strong>
              {count(item)} / {item.target}
            </strong>
          </div>
          <div className="sidebar-progress-track">
            <span style={{ width: `${value * 100}%` }} />
          </div>
          <p>
            {areaName(chart, area)} hedefine katkısı: <strong>{formatPercent(value / 8)}</strong> ·
            Ana hedefe katkısı: <strong>{formatPercent(value / 64)}</strong>
          </p>
        </div>
        <Calendar
          item={item}
          month={month}
          selectedDate={selectedDate}
          year={chart.year}
          onMonth={onMonth}
          onDate={onDate}
        />
        <div className="selected-day-card">
          <div>
            <span>SEÇİLİ GÜN</span>
            <strong>
              {date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
            </strong>
          </div>
          <button className={`done-button ${done ? 'is-done' : ''}`} onClick={onToggleDay}>
            <Icon name={done ? 'check' : 'plus'} size={17} />{' '}
            {done ? 'Yapıldı' : 'Yapıldı olarak işaretle'}
          </button>
        </div>
        <p className="sidebar-hint">Aynı güne tekrar basarak işareti kaldırabilirsin.</p>
      </div>
    </aside>
  );
}
