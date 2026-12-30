import type { AreaKey, Chart } from '../../../domain/goal';
import type { Selection } from '../types';
import { GoalTile } from './GoalTile';
import type { HabitAddress } from './GoalTile';

export function FullBoard({
  chart,
  onArea,
  onHabit,
  onMain,
  onSwapHabits,
  selected,
  isHabitDimmed,
  readOnly = false,
}: {
  chart: Chart;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onMain: () => void;
  onSwapHabits?: (from: HabitAddress, to: HabitAddress) => void;
  selected: Selection | null;
  isHabitDimmed?: (area: AreaKey, index: number) => boolean;
  readOnly?: boolean;
}) {
  const groups: (AreaKey | 'main')[] = [
    'learning',
    'health',
    'career',
    'finance',
    'main',
    'projects',
    'relationships',
    'life',
    'growth',
  ];
  return (
    <div className="goal-grid" role="group" aria-label="81 kareli hedef planı">
      {groups.map((group) => (
        <div className={`goal-area ${group === 'main' ? 'is-main' : ''}`} key={group}>
          {Array.from({ length: 9 }, (_, index) => (
            <GoalTile
              key={index}
              chart={chart}
              group={group}
              index={index}
              onArea={onArea}
              onHabit={onHabit}
              onMain={onMain}
              onSwapHabits={onSwapHabits}
              selected={selected}
              dimmed={group !== 'main' && index !== 4 && Boolean(isHabitDimmed?.(group, index))}
              readOnly={readOnly}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
