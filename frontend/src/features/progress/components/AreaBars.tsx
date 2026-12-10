import type { CSSProperties } from 'react';
import { AREAS, areaName, areaProgress, formatNumber } from '../../../domain/goal';
import type { Chart } from '../../../domain/goal';

export function AreaBars({ chart, compact = false }: { chart: Chart; compact?: boolean }) {
  return (
    <div className={`area-bars ${compact ? 'compact' : ''}`}>
      {AREAS.map((area) => {
        const value = areaProgress(chart, area.key);
        return (
          <div
            className="area-bar"
            key={area.key}
            style={{ '--row-accent': area.color } as CSSProperties}
          >
            <span>{areaName(chart, area)}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${value * 100}%` }} />
            </div>
            <em>{formatNumber(value * 8)} / 8</em>
          </div>
        );
      })}
    </div>
  );
}
