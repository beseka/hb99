import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaProgress,
  habit,
  habitProgress,
  todayStatus,
} from '../domain/goal';
import type { AreaKey, Chart, Habit, Language } from '../domain/goal';
import { FocusBoard } from '../features/board/components/FocusBoard';
import { FullBoard } from '../features/board/components/FullBoard';
import type { HabitAddress } from '../features/board/components/GoalTile';
import type { Selection } from '../features/board/types';
import { DetailPanel } from '../features/goals/components/DetailPanel';
import { AnalysisPanel } from '../features/progress/components/AnalysisPanel';
import { fireConfetti } from '../shared/confetti';
import { dateString } from '../shared/date';
import { t } from '../shared/i18n';
import { Icon } from '../shared/ui/Icon';
import { FilterSelect } from '../shared/ui/FilterSelect';

type ChartPageProps = {
  chart: Chart;
  language: Language;
  dark: boolean;
  lockFutureDates: boolean;
  readOnly?: boolean;
  onCloneShared?: () => void;
  onChartEdit: (patch: Partial<Chart>) => void;
  onAreaEdit: (key: AreaKey, title: string) => void;
  onAreaColorEdit: (key: AreaKey, color?: string) => void;
  onHabitEdit: (key: AreaKey, index: number, patch: Partial<Habit>) => void;
  onSwapHabits: (from: HabitAddress, to: HabitAddress) => void;
  onToggleLockFuture: (value: boolean) => void;
  onOpenReview?: () => void;
};

type FilterMode = 'all' | 'pending' | 'completed' | 'defined';

const today = new Date();
const initialDate = (year: number) =>
  new Date(
    year,
    today.getFullYear() === year ? today.getMonth() : 0,
    today.getFullYear() === year ? today.getDate() : 1,
  );

export function ChartPage({
  chart,
  language,
  dark,
  lockFutureDates,
  readOnly = false,
  onCloneShared,
  onChartEdit,
  onAreaEdit,
  onAreaColorEdit,
  onHabitEdit,
  onSwapHabits,
  onToggleLockFuture,
  onOpenReview,
}: ChartPageProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [displaySelection, setDisplaySelection] = useState<Selection | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [focusArea, setFocusArea] = useState<AreaKey | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [month, setMonth] = useState(
    () => new Date(chart.year, initialDate(chart.year).getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(() => dateString(initialDate(chart.year)));
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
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

  // Keyboard shortcuts: Esc to close, Arrow keys to navigate habits, Space to toggle selected habit today
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (event.key === 'Escape') {
        if (focusArea) closeFocus();
        else setSelection(null);
        return;
      }
      if (inInput) return;
      if (target?.closest('.goal-sidebar')) return;

      if (event.key === ' ' && selection?.kind === 'habit' && !readOnly) {
        event.preventDefault();
        toggleDay();
        return;
      }

      if (
        (event.key === 'ArrowRight' ||
          event.key === 'ArrowLeft' ||
          event.key === 'ArrowDown' ||
          event.key === 'ArrowUp') &&
        selection?.kind === 'habit'
      ) {
        event.preventDefault();
        const posIdx = RING_POSITIONS.indexOf(selection.index as (typeof RING_POSITIONS)[number]);
        const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        const nextPosIdx = posIdx + delta;
        if (nextPosIdx >= 0 && nextPosIdx < RING_POSITIONS.length) {
          openHabit(selection.area, RING_POSITIONS[nextPosIdx]);
        } else {
          const areaIdx = AREAS.findIndex((a) => a.key === selection.area);
          const nextArea = AREAS[(areaIdx + (delta > 0 ? 1 : AREAS.length - 1)) % AREAS.length];
          openHabit(nextArea.key, RING_POSITIONS[delta > 0 ? 0 : RING_POSITIONS.length - 1]);
        }
      }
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
    if (readOnly || selection?.kind !== 'habit') return;
    if (chart.year !== new Date().getFullYear()) return;
    if (lockFutureDates && selectedDate > dateString(new Date())) return;
    const item = habit(chart, selection.area, selection.index);
    const prevHabitProg = habitProgress(item, chart.year);
    const prevAreaProg = areaProgress(chart, selection.area);
    const wasDone = item.dates?.includes(selectedDate);
    const dates = wasDone
      ? item.dates.filter((date) => date !== selectedDate)
      : [...(item.dates || []), selectedDate].sort();
    onHabitEdit(selection.area, selection.index, { dates });

    if (!wasDone) {
      const nextItem = { ...item, dates };
      const nextHabitProg = habitProgress(nextItem, chart.year);
      if (
        (prevHabitProg < 1 && nextHabitProg >= 1) ||
        (prevAreaProg < 1 && prevAreaProg + 1 / 8 >= 1)
      ) {
        fireConfetti();
      }
    }
  }

  const todayIso = dateString(new Date());
  const isHabitDimmed = (areaKey: AreaKey, index: number): boolean => {
    if (!searchQuery.trim() && filterMode === 'all') return false;
    const item = habit(chart, areaKey, index);
    const area = areaByKey(areaKey);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay =
        `${item.title} ${areaName(chart, area)} ${(item.tags || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return true;
    }
    if (filterMode === 'defined' && !item.title.trim()) return true;
    if (filterMode === 'completed' && habitProgress(item, chart.year) < 1) return true;
    if (filterMode === 'pending' && (!item.title.trim() || todayStatus(item, todayIso, chart.year) !== 'due')) {
      return true;
    }
    return false;
  };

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
      {readOnly && (
        <div className="readonly-banner">
          <span>🔗 {t(language, 'readOnlyBanner')}</span>
          {onCloneShared && (
            <button type="button" className="ghost-pill" onClick={onCloneShared}>
              <Icon name="copy" size={14} /> {t(language, 'cloneShared')}
            </button>
          )}
        </div>
      )}
      <div className="plan-heading">
        <div>
          <span className="section-kicker">
            {chart.year} · {chart.title.toUpperCase()}
          </span>
          <h1>
            {focusArea
              ? chart.areaNames?.[focusArea] || areaByKey(focusArea).name
              : language === 'en'
                ? 'Your Mandala Plan'
                : 'Hedef planın'}
          </h1>
        </div>
        <div className="board-filter-bar">
          <div className="search-input-wrap compact">
            <Icon name="search" size={14} />
            <input
              className="text-field"
              value={searchQuery}
              placeholder={t(language, 'searchHabits')}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <FilterSelect<FilterMode>
            value={filterMode}
            language={language}
            onChange={setFilterMode}
            options={[
              { value: 'all', label: t(language, 'filterAll') },
              { value: 'pending', label: t(language, 'filterPendingToday') },
              { value: 'completed', label: t(language, 'filterCompleted') },
              { value: 'defined', label: t(language, 'filterDefined') },
            ]}
          />
        </div>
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
              onSwapHabits={onSwapHabits}
              selected={selection}
              isHabitDimmed={isHabitDimmed}
              readOnly={readOnly}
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
                onSwapHabits={onSwapHabits}
                onBack={closeFocus}
                readOnly={readOnly}
              />
            </div>
          )}
        </div>
        <div className="side-stage">
          <AnalysisPanel
            chart={chart}
            hidden={!!selection}
            language={language}
            onOpenReview={onOpenReview}
          />
          {displaySelection && (
            <DetailPanel
              key={panelKey}
              chart={chart}
              selection={displaySelection}
              open={panelOpen}
              selectedDate={selectedDate}
              month={month}
              language={language}
              dark={dark}
              lockFutureDates={lockFutureDates}
              readOnly={readOnly}
              onClose={closeSidebar}
              onArea={openArea}
              onHabit={openHabit}
              onChartEdit={onChartEdit}
              onAreaEdit={onAreaEdit}
              onAreaColorEdit={onAreaColorEdit}
              onHabitEdit={onHabitEdit}
              onMonth={changeMonth}
              onDate={setSelectedDate}
              onToggleDay={toggleDay}
              onToggleLockFuture={onToggleLockFuture}
            />
          )}
        </div>
      </div>
      <div className="board-note">
        <span className="note-star">✳</span> {t(language, 'shortcutsHint')}
      </div>
    </section>
  );
}
