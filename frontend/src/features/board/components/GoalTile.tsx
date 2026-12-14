import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaPalette,
  areaProgress,
  chartProgress,
  currentStreak,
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

export type HabitAddress = { area: AreaKey; index: number };

export function GoalTile({
  chart,
  group,
  index,
  onArea,
  onHabit,
  onMain,
  onSwapHabits,
  selected,
  dimmed = false,
  readOnly = false,
}: {
  chart: Chart;
  group: AreaKey | 'main';
  index: number;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onMain: () => void;
  onSwapHabits?: (from: HabitAddress, to: HabitAddress) => void;
  selected: Selection | null;
  dimmed?: boolean;
  readOnly?: boolean;
}) {
  let tileArea: Area;
  let palette: { color: string; tint: string; edge: string };
  let title: string;
  let emoji = '';
  let value: number;
  let kind: 'main-cell' | 'center-cell' | 'habit-cell';
  let action: () => void;
  let dataProps: Record<string, string> = {};
  let streak = 0;
  let priority: 'low' | 'medium' | 'high' | undefined;

  if (group === 'main' && index === 4) {
    tileArea = { ...AREAS[0], color: '#4f5d53', tint: '#e6e8e1', edge: '#c4caba' };
    palette = { color: tileArea.color, tint: tileArea.tint, edge: tileArea.edge };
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
    palette = areaPalette(chart, tileArea);
    title = areaName(chart, tileArea);
    value = areaProgress(chart, tileArea.key);
    kind = 'center-cell';
    action = () => onArea(tileArea.key);
    dataProps = { 'data-area': tileArea.key };
  } else {
    tileArea = areaByKey(group);
    palette = areaPalette(chart, tileArea);
    const item = habit(chart, group, index);
    title = item.title;
    emoji = item.emoji || '';
    value = habitProgress(item, chart.year);
    streak = currentStreak(item.dates);
    priority = item.priority;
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
    '--tile-accent': palette.color,
    '--tile-tint': palette.tint,
    '--tile-edge': palette.edge,
    '--cell-progress': `${value * 100}%`,
  };

  const canDrag = !readOnly && kind === 'habit-cell' && Boolean(onSwapHabits);

  return (
    <button
      type="button"
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag || group === 'main') return;
        e.dataTransfer.setData('application/x-buildyou-habit', JSON.stringify({ area: group, index }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        if (!canDrag) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        if (!canDrag || group === 'main' || !onSwapHabits) return;
        e.preventDefault();
        try {
          const from = JSON.parse(
            e.dataTransfer.getData('application/x-buildyou-habit'),
          ) as HabitAddress;
          if (from?.area && typeof from.index === 'number') {
            if (from.area !== group || from.index !== index) {
              onSwapHabits(from, { area: group, index });
            }
          }
        } catch {
          /* ignore non-habit drops */
        }
      }}
      className={`goal-cell ${kind} ${value >= 1 ? 'is-done' : ''} ${kind === 'center-cell' && value >= 1 ? 'is-bloom' : ''} ${value > 0 ? 'has-progress' : ''} ${isSelected ? 'is-selected' : ''} ${dimmed ? 'is-dimmed' : ''}`}
      style={style}
      onClick={action}
      aria-label={`${title || `${areaName(chart, tileArea)} alışkanlığı`}, ${formatPercent(value)} tamamlandı`}
      {...dataProps}
    >
      {priority === 'high' && kind === 'habit-cell' && <span className="cell-priority-dot" />}
      {emoji && <span className="cell-emoji">{emoji}</span>}
      <span className="cell-label">{title}</span>
      {kind === 'habit-cell' && !title && (
        <span className="cell-plus">
          <Icon name="plus" size={15} />
        </span>
      )}
      {streak >= 3 && kind === 'habit-cell' && (
        <span className="cell-streak" title={`${streak} gün seri`}>
          🔥{streak}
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
