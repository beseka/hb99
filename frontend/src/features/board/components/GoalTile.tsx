import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaProgress,
  chartProgress,
  formatPercent,
  habit,
  habitProgress,
} from '../../../domain/goal';
import type { Area, AreaKey, Chart } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';
import type { Selection } from '../types';

type TileStyle = CSSProperties & {
  '--tile-accent': string;
  '--tile-tint': string;
  '--tile-edge': string;
  '--cell-progress': string;
};

export function GoalTile({
  chart,
  group,
  index,
  onArea,
  onHabit,
  onMain,
  selected,
}: {
  chart: Chart;
  group: AreaKey | 'main';
  index: number;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onMain: () => void;
  selected: Selection | null;
}) {
  let tileArea: Area;
  let title: string;
  let value: number;
  let kind: 'main-cell' | 'center-cell' | 'habit-cell';
  let action: () => void;
  let dataProps: Record<string, string> = {};
  if (group === 'main' && index === 4) {
    tileArea = { ...AREAS[0], color: '#4f5d53', tint: '#e6e8e1', edge: '#c4caba' };
    title = chart.title;
    value = chartProgress(chart);
    kind = 'main-cell';
    action = onMain;
    dataProps = { 'data-main': 'true' };
  } else if (group === 'main' || index === 4) {
    tileArea =
      group === 'main'
        ? AREAS[RING_POSITIONS.indexOf(index as (typeof RING_POSITIONS)[number])]
        : areaByKey(group);
    title = areaName(chart, tileArea);
    value = areaProgress(chart, tileArea.key);
    kind = 'center-cell';
    action = () => onArea(tileArea.key);
    dataProps = { 'data-area': tileArea.key };
  } else {
    tileArea = areaByKey(group);
    const item = habit(chart, group, index);
    title = item.title;
    value = habitProgress(item);
    kind = 'habit-cell';
    action = () => onHabit(group, index);
    dataProps = { 'data-goal': `${group}:${index}` };
  }
  const isSelected =
    kind === 'habit-cell'
      ? selected?.kind === 'habit' && selected.area === group && selected.index === index
      : kind === 'center-cell'
        ? selected?.kind === 'area' && selected.area === tileArea.key
        : selected?.kind === 'main';
  const style: TileStyle = {
    '--tile-accent': tileArea.color,
    '--tile-tint': tileArea.tint,
    '--tile-edge': tileArea.edge,
    '--cell-progress': `${value * 100}%`,
  };
  return (
    <button
      type="button"
      className={`goal-cell ${kind} ${value >= 1 ? 'is-done' : ''} ${value > 0 ? 'has-progress' : ''} ${isSelected ? 'is-selected' : ''}`}
      style={style}
      onClick={action}
      aria-label={`${title || `${areaName(chart, tileArea)} alışkanlığı`}, ${formatPercent(value)} tamamlandı`}
      {...dataProps}
    >
      <span className="cell-label">{title}</span>
      {kind === 'habit-cell' && !title && (
        <span className="cell-plus">
          <Icon name="plus" size={15} />
        </span>
      )}
      {value > 0 && (
        <>
          <span className="cell-metric" aria-hidden="true">
            {value >= 1 ? <Icon name="check" size={12} /> : formatPercent(value)}
          </span>
          <span className="cell-progress" />
        </>
      )}
    </button>
  );
}
