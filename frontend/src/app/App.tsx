import { useEffect, useRef, useState } from 'react';
import {
  buildChartFromTemplate,
  decodeShareChart,
  habit,
  habitId,
  loadData,
  saveData,
} from '../domain/goal';
import type { AppData, AppSettings, AreaKey, Chart, Habit, ReviewEntry } from '../domain/goal';
import type { HabitAddress } from '../features/board/components/GoalTile';
import { NewChartModal } from '../features/charts/components/NewChartModal';
import { ChartPage } from '../pages/ChartPage';
import { OverviewPage } from '../pages/OverviewPage';
import { PomodoroPage } from '../pages/PomodoroPage';
import { ReviewPage } from '../pages/ReviewPage';
import { TodayPage } from '../pages/TodayPage';
import { dateString } from '../shared/date';
import { Header } from './Header';
import { OnboardingModal } from './OnboardingModal';
import { ReminderModal } from './ReminderModal';
import { routeFromHash } from './routes';
import type { RouteInfo, View } from './routes';

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [route, setRoute] = useState<RouteInfo>(routeFromHash);
  const [newChartOpen, setNewChartOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [pomodoroHabitKey, setPomodoroHabitKey] = useState<string>();
  const lastNotifiedDay = useRef<string>('');

  const chart = data.charts[data.activeChartId] || Object.values(data.charts)[0];
  const sharedChart =
    route.view === 'share' && route.shareToken ? decodeShareChart(route.shareToken) : null;

  useEffect(() => saveData(data), [data]);

  // Apply theme & language to document
  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    document.documentElement.lang = data.settings.language;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', data.settings.theme === 'dark' ? '#161a16' : '#f6f6f4');
    }
  }, [data.settings.theme, data.settings.language]);

  // Hash routing listener (also supports #/plan/:id)
  useEffect(() => {
    const onHash = () => {
      const next = routeFromHash();
      setRoute(next);
      if (next.view === 'plan' && next.chartId) {
        setData((prev) =>
          prev.charts[next.chartId!] ? { ...prev, activeChartId: next.chartId! } : prev,
        );
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Daily browser notification scheduler
  useEffect(() => {
    if (!data.settings.reminderEnabled || typeof Notification === 'undefined') return;
    const check = () => {
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      if (chart.year !== now.getFullYear()) return;
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayIso = dateString(now);
      if (hhmm === data.settings.reminderTime && lastNotifiedDay.current !== todayIso) {
        lastNotifiedDay.current = todayIso;
        new Notification('BuildYou Mandala', {
          body:
            data.settings.language === 'en'
              ? `Keep your streak alive on "${chart.title}"!`
              : `"${chart.title}" hedefin için bugünkü alışkanlıklarını işaretle!`,
        });
      }
    };
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [
    data.settings.reminderEnabled,
    data.settings.reminderTime,
    data.settings.language,
    chart.title,
    chart.year,
  ]);

  function navigate(next: View, chartId?: string) {
    const targetHash =
      next === 'plan' && chartId ? `/plan/${encodeURIComponent(chartId)}` : `/${next}`;
    location.hash = targetHash;
    setRoute({ view: next, chartId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectChart(id: string) {
    setData((previous) => ({ ...previous, activeChartId: id }));
  }

  function openChart(id: string) {
    selectChart(id);
    navigate('plan', id);
  }

  function patchSettings(patch: Partial<AppSettings>) {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  function patchChart(patch: Partial<Chart>) {
    setData((previous) => ({
      ...previous,
      charts: {
        ...previous.charts,
        [previous.activeChartId]: { ...previous.charts[previous.activeChartId], ...patch },
      },
    }));
  }

  function patchArea(key: AreaKey, title: string) {
    setData((previous) => {
      const active = previous.charts[previous.activeChartId];
      return {
        ...previous,
        charts: {
          ...previous.charts,
          [previous.activeChartId]: {
            ...active,
            areaNames: { ...active.areaNames, [key]: title },
          },
        },
      };
    });
  }

  function patchAreaColor(key: AreaKey, color?: string) {
    setData((previous) => {
      const active = previous.charts[previous.activeChartId];
      const nextColors = { ...(active.areaColors || {}) };
      if (color) nextColors[key] = color;
      else delete nextColors[key];
      return {
        ...previous,
        charts: {
          ...previous.charts,
          [previous.activeChartId]: { ...active, areaColors: nextColors },
        },
      };
    });
  }

  function patchHabit(key: AreaKey, index: number, patch: Partial<Habit>) {
    setData((previous) => {
      const active = previous.charts[previous.activeChartId];
      const id = habitId(key, index);
      return {
        ...previous,
        charts: {
          ...previous.charts,
          [previous.activeChartId]: {
            ...active,
            goals: {
              ...active.goals,
              [id]: { ...habit(active, key, index), ...patch },
            },
          },
        },
      };
    });
  }

  function swapHabits(from: HabitAddress, to: HabitAddress) {
    setData((previous) => {
      const active = previous.charts[previous.activeChartId];
      const fromId = habitId(from.area, from.index);
      const toId = habitId(to.area, to.index);
      const fromHabit = habit(active, from.area, from.index);
      const toHabit = habit(active, to.area, to.index);
      return {
        ...previous,
        charts: {
          ...previous.charts,
          [previous.activeChartId]: {
            ...active,
            goals: {
              ...active.goals,
              [fromId]: toHabit,
              [toId]: fromHabit,
            },
          },
        },
      };
    });
  }

  function createChart(title: string, year: number, templateId = 'blank') {
    const id = `chart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setData((previous) => ({
      ...previous,
      activeChartId: id,
      charts: { ...previous.charts, [id]: buildChartFromTemplate(templateId, title, year) },
    }));
    setNewChartOpen(false);
    navigate('plan', id);
  }

  function duplicateChart(sourceId: string) {
    const source = data.charts[sourceId];
    if (!source) return;
    const id = `chart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const copy: Chart = JSON.parse(JSON.stringify(source));
    copy.title = `${source.title} (${data.settings.language === 'en' ? 'Copy' : 'Kopya'})`;
    copy.archived = false;
    setData((prev) => ({
      ...prev,
      activeChartId: id,
      charts: { ...prev.charts, [id]: copy },
    }));
  }

  function toggleArchiveChart(id: string) {
    setData((prev) => {
      const target = prev.charts[id];
      if (!target) return prev;
      return {
        ...prev,
        charts: { ...prev.charts, [id]: { ...target, archived: !target.archived } },
      };
    });
  }

  function deleteChart(id: string) {
    setData((prev) => {
      const ids = Object.keys(prev.charts);
      if (ids.length <= 1) return prev;
      const nextCharts = { ...prev.charts };
      delete nextCharts[id];
      const nextActive =
        prev.activeChartId === id ? Object.keys(nextCharts)[0] : prev.activeChartId;
      return { ...prev, activeChartId: nextActive, charts: nextCharts };
    });
  }

  function addReview(entry: ReviewEntry) {
    patchChart({ reviews: [entry, ...(chart.reviews || [])] });
  }

  function deleteReview(reviewId: string) {
    patchChart({ reviews: (chart.reviews || []).filter((r) => r.id !== reviewId) });
  }

  function cloneSharedChart() {
    if (!sharedChart) return;
    const id = `chart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setData((prev) => ({
      ...prev,
      activeChartId: id,
      charts: { ...prev.charts, [id]: sharedChart },
    }));
    navigate('plan', id);
  }

  return (
    <div className={`app-shell ${route.view === 'charts' ? 'view-charts' : 'view-plan'}`}>
      <Header
        view={route.view}
        data={data}
        onNavigate={(v) => navigate(v)}
        onSelect={selectChart}
        onNewChart={() => setNewChartOpen(true)}
        onToggleTheme={() =>
          patchSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onToggleLang={() =>
          patchSettings({ language: data.settings.language === 'tr' ? 'en' : 'tr' })
        }
        onOpenReminders={() => setRemindersOpen(true)}
        onImport={(imported) => setData(imported)}
      />
      <main>
        {route.view === 'charts' && (
          <OverviewPage
            data={data}
            onOpen={openChart}
            onNewChart={() => setNewChartOpen(true)}
            onDuplicate={duplicateChart}
            onToggleArchive={toggleArchiveChart}
            onDelete={deleteChart}
          />
        )}
        {route.view === 'plan' && (
          <ChartPage
            key={data.activeChartId}
            chart={chart}
            language={data.settings.language}
            dark={data.settings.theme === 'dark'}
            lockFutureDates={data.settings.lockFutureDates}
            onChartEdit={patchChart}
            onAreaEdit={patchArea}
            onAreaColorEdit={patchAreaColor}
            onHabitEdit={patchHabit}
            onSwapHabits={swapHabits}
            onToggleLockFuture={(val) => patchSettings({ lockFutureDates: val })}
            onOpenReview={() => navigate('review')}
          />
        )}
        {route.view === 'today' && (
          <TodayPage
            chart={chart}
            language={data.settings.language}
            onHabitEdit={patchHabit}
            onOpenPlan={() => navigate('plan', data.activeChartId)}
            onOpenPomodoro={(area, index) => {
              setPomodoroHabitKey(`${area}-${index}`);
              navigate('pomodoro');
            }}
          />
        )}
        {route.view === 'pomodoro' && (
          <PomodoroPage
            key={data.activeChartId}
            chart={chart}
            language={data.settings.language}
            initialHabitKey={pomodoroHabitKey}
            onHabitEdit={patchHabit}
            onOpenPlan={() => navigate('plan', data.activeChartId)}
          />
        )}
        {route.view === 'review' && (
          <ReviewPage
            chart={chart}
            language={data.settings.language}
            onAddReview={addReview}
            onDeleteReview={deleteReview}
          />
        )}
        {route.view === 'share' && (
          <ChartPage
            key="shared"
            chart={sharedChart || chart}
            language={data.settings.language}
            dark={data.settings.theme === 'dark'}
            lockFutureDates={false}
            readOnly
            onCloneShared={sharedChart ? cloneSharedChart : undefined}
            onChartEdit={() => {}}
            onAreaEdit={() => {}}
            onAreaColorEdit={() => {}}
            onHabitEdit={() => {}}
            onSwapHabits={() => {}}
            onToggleLockFuture={() => {}}
          />
        )}
      </main>
      {newChartOpen && (
        <NewChartModal
          year={chart.year}
          language={data.settings.language}
          onClose={() => setNewChartOpen(false)}
          onCreate={createChart}
        />
      )}
      {remindersOpen && (
        <ReminderModal
          settings={data.settings}
          onClose={() => setRemindersOpen(false)}
          onSave={patchSettings}
        />
      )}
      {!data.settings.onboardingDone && route.view !== 'share' && (
        <OnboardingModal
          language={data.settings.language}
          onDone={() => patchSettings({ onboardingDone: true })}
        />
      )}
    </div>
  );
}
