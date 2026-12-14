import { AREAS, areaName, areaPalette, areaProgress, formatPercent } from '../../../domain/goal';
import type { Chart } from '../../../domain/goal';

export function AreaBars({ chart }: { chart: Chart }) {
  return (
    <div className="area-bars">
      {AREAS.map((area) => {
        const value = areaProgress(chart, area.key);
        const pal = areaPalette(chart, area);
        return (
          <div className="area-bar-row" key={area.key}>
            <div className="area-bar-head">
              <span>{areaName(chart, area)}</span>
              <strong>{formatPercent(value)}</strong>
            </div>
            <div className="area-bar-track">
              <span style={{ width: `${value * 100}%`, background: pal.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
