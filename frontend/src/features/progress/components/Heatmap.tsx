import { dailyActivityMap } from '../../../domain/goal';
import type { Chart, Language } from '../../../domain/goal';
import { dateString } from '../../../shared/date';
import { t } from '../../../shared/i18n';

export function Heatmap({ chart, language }: { chart: Chart; language: Language }) {
  const activity = dailyActivityMap(chart);
  const start = new Date(chart.year, 0, 1);
  const startDay = (start.getDay() + 6) % 7; // Monday = 0
  const cells: { date: string; count: number; col: number; row: number }[] = [];

  const daysInYear =
    (chart.year % 4 === 0 && chart.year % 100 !== 0) || chart.year % 400 === 0 ? 366 : 365;

  for (let i = 0; i < daysInYear; i++) {
    const d = new Date(chart.year, 0, 1 + i);
    const iso = dateString(d);
    const offset = startDay + i;
    cells.push({
      date: iso,
      count: activity[iso] || 0,
      col: Math.floor(offset / 7),
      row: offset % 7,
    });
  }

  const weeks = Math.ceil((startDay + daysInYear) / 7);
  const cell = 6;
  const gap = 2;
  const width = weeks * (cell + gap);
  const height = 7 * (cell + gap);

  const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);

  return (
    <div className="heatmap-card">
      <div className="mini-section-head">
        <h3>{t(language, 'heatmapTitle')}</h3>
        <span>{chart.year}</span>
      </div>
      <div className="heatmap-scroll">
        <svg
          className="heatmap-svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t(language, 'heatmapTitle')}
        >
          {cells.map((c) => (
            <rect
              key={c.date}
              x={c.col * (cell + gap)}
              y={c.row * (cell + gap)}
              width={cell}
              height={cell}
              rx={1.5}
              className={`heat-l${level(c.count)}`}
            >
              <title>
                {c.date}: {c.count}
              </title>
            </rect>
          ))}
        </svg>
      </div>
    </div>
  );
}
