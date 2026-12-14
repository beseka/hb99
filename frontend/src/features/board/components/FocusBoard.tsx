import { areaName } from '../../../domain/goal';
import type { Area, AreaKey, Chart } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';
import type { Selection } from '../types';
import { GoalTile } from './GoalTile';
import type { HabitAddress } from './GoalTile';

export function FocusBoard({
  chart,
  area,
  selected,
  onArea,
  onHabit,
  onMain,
  onSwapHabits,
  onBack,
  readOnly = false,
}: {
  chart: Chart;
  area: Area;
  selected: Selection | null;
  onArea: (key: AreaKey) => void;
  onHabit: (key: AreaKey, index: number) => void;
  onMain: () => void;
  onSwapHabits?: (from: HabitAddress, to: HabitAddress) => void;
  onBack: () => void;
  readOnly?: boolean;
}) {
  return (
    <div className="focus-workspace">
      <div className="focus-toolbar">
        <button className="focus-back" onClick={onBack}>
          <Icon name="back" size={17} /> Tüm plana dön
        </button>
      </div>
      <div className="focus-board-content">
        <div className="focus-main-group">
          <div className="focus-group-heading">
            <span className="section-kicker">KÜÇÜK HEDEF</span>
            <strong>{areaName(chart, area)}</strong>
          </div>
          <div className="goal-area focus-area">
            {Array.from({ length: 9 }, (_, index) => (
              <GoalTile
                key={index}
                chart={chart}
                group={area.key}
                index={index}
                onArea={onArea}
                onHabit={onHabit}
                onMain={onMain}
                onSwapHabits={onSwapHabits}
                selected={selected}
                readOnly={readOnly}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
