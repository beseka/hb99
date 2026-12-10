import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { areaByKey, habit } from '../domain/goal';
import type { AreaKey, Chart, Habit } from '../domain/goal';
import { FocusBoard } from '../features/board/components/FocusBoard';
import { FullBoard } from '../features/board/components/FullBoard';
import type { Selection } from '../features/board/types';
import { DetailPanel } from '../features/goals/components/DetailPanel';
import { AnalysisPanel } from '../features/progress/components/AnalysisPanel';
import { dateString } from '../shared/date';

type ChartPageProps = {
  chart: Chart;
  onChartEdit: (patch: Partial<Chart>) => void;
  onAreaEdit: (key: AreaKey, title: string) => void;
  onHabitEdit: (key: AreaKey, index: number, patch: Partial<Habit>) => void;
};

const today = new Date();
const initialDate = (year: number) =>
  new Date(
    year,
    today.getFullYear() === year ? today.getMonth() : 0,
    today.getFullYear() === year ? today.getDate() : 1,
  );

export function ChartPage({ chart, onChartEdit, onAreaEdit, onHabitEdit }: ChartPageProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [displaySelection, setDisplaySelection] = useState<Selection | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [focusArea, setFocusArea] = useState<AreaKey | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [month, setMonth] = useState(
    () => new Date(chart.year, initialDate(chart.year).getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(() => dateString(initialDate(chart.year)));
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (selection) {
      setDisplaySelection(selection);
      const frame = requestAnimationFrame(() => setPanelOpen(true));
      return () => cancelAnimationFrame(frame);
    }
    setPanelOpen(false);
    const timer = setTimeout(() => setDisplaySelection(null), 360);
    return () => clearTimeout(timer);
  }, [selection]);

  useEffect(() => {
    if (!focusArea) return;
    const frame = requestAnimationFrame(() => setFocusVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [focusArea]);

  useEffect(
    () => () => {
      if (focusTimer.current) clearTimeout(focusTimer.current);
    },
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (focusArea) closeFocus();
      else setSelection(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  function clearFocusTimer() {
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = null;
  }

  function closeFocus() {
    clearFocusTimer();
    setFocusVisible(false);
    setSelection(null);
    focusTimer.current = setTimeout(() => setFocusArea(null), 460);
  }

  function openArea(key: AreaKey) {
    clearFocusTimer();
    if (focusArea !== key) {
      setFocusVisible(false);
      setFocusArea(key);
    } else {
      setFocusVisible(true);
    }
    setSelection({ kind: 'area', area: key });
  }

  function openHabit(key: AreaKey, index: number) {
    clearFocusTimer();
    if (focusArea) {
      setFocusVisible(false);
      focusTimer.current = setTimeout(() => setFocusArea(null), 460);
    }
    setSelection({ kind: 'habit', area: key, index });
    const date = initialDate(chart.year);
    setMonth(new Date(chart.year, date.getMonth(), 1));
    setSelectedDate(dateString(date));
  }

  function closeSidebar() {
    if (focusArea) closeFocus();
    else setSelection(null);
  }

  function changeMonth(offset: number) {
    setMonth((current) => {
      const next = new Date(current.getFullYear(), current.getMonth() + offset, 1);
      return next.getFullYear() === chart.year ? next : current;
    });
  }

  function toggleDay() {
    if (selection?.kind !== 'habit') return;
    const item = habit(chart, selection.area, selection.index);
    const dates = item.dates?.includes(selectedDate)
      ? item.dates.filter((date) => date !== selectedDate)
      : [...(item.dates || []), selectedDate].sort();
    onHabitEdit(selection.area, selection.index, { dates });
  }

  const focusPosition = focusArea ? areaByKey(focusArea).position : 4;
  const focusStyle = {
    '--focus-x': `${(((focusPosition % 3) + 0.5) / 3) * 100}%`,
    '--focus-y': `${((Math.floor(focusPosition / 3) + 0.5) / 3) * 100}%`,
  } as CSSProperties;
  const panelKey =
    displaySelection?.kind === 'habit'
      ? `${displaySelection.area}-${displaySelection.index}`
      : displaySelection?.kind === 'area'
        ? displaySelection.area
        : 'main';

  return (
    <section className="plan-page page-enter">
      <div className="plan-heading">
        <div>
          <span className="section-kicker">
            {chart.year} · {chart.title.toUpperCase()}
          </span>
          <h1>
            {focusArea ? chart.areaNames?.[focusArea] || areaByKey(focusArea).name : 'Hedef planın'}
          </h1>
        </div>
        <p>
          {focusArea
            ? 'Sekiz alışkanlık küçük hedefini, küçük hedefin de ana hedefini ilerletir.'
            : 'Bir küçük hedef seçerek ona odaklan; alışkanlıklarını takvimde yönet.'}
        </p>
      </div>
      <div className="plan-layout">
        <div className="board-shell focus-host" style={focusStyle}>
          <div
            className={`full-board ${focusArea ? 'is-receded' : ''}`}
            aria-hidden={!!focusArea}
            inert={!!focusArea}
          >
            <FullBoard
              chart={chart}
              onArea={openArea}
              onHabit={openHabit}
              onMain={() => setSelection({ kind: 'main' })}
              selected={selection}
            />
          </div>
          {focusArea && (
            <div className={`focus-view ${focusVisible ? 'is-visible' : ''}`} inert={!focusVisible}>
              <FocusBoard
                chart={chart}
                area={areaByKey(focusArea)}
                selected={selection}
                onArea={openArea}
                onHabit={openHabit}
                onMain={() => setSelection({ kind: 'main' })}
                onBack={closeFocus}
              />
            </div>
          )}
        </div>
        <div className="side-stage">
          <AnalysisPanel chart={chart} hidden={!!selection} />
          {displaySelection && (
            <DetailPanel
              key={panelKey}
              chart={chart}
              selection={displaySelection}
              open={panelOpen}
              selectedDate={selectedDate}
              month={month}
              onClose={closeSidebar}
              onArea={openArea}
              onHabit={openHabit}
              onChartEdit={onChartEdit}
              onAreaEdit={onAreaEdit}
              onHabitEdit={onHabitEdit}
              onMonth={changeMonth}
              onDate={setSelectedDate}
              onToggleDay={toggleDay}
            />
          )}
        </div>
      </div>
      <div className="board-note">
        <span className="note-star">✳</span> Küçük hedefler çevresindeki sekiz alışkanlıkla ilerler.
      </div>
    </section>
  );
}
