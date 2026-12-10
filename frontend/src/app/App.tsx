import { useEffect, useState } from 'react';
import { emptyChart, habit, habitId, loadData, saveData } from '../domain/goal';
import type { AreaKey, Chart, Habit } from '../domain/goal';
import { NewChartModal } from '../features/charts/components/NewChartModal';
import { ChartPage } from '../pages/ChartPage';
import { OverviewPage } from '../pages/OverviewPage';
import { Header } from './Header';
import { viewFromHash } from './routes';
import type { View } from './routes';

export default function App() {
  const [data, setData] = useState(loadData);
  const [view, setView] = useState<View>(viewFromHash);
  const [newChartOpen, setNewChartOpen] = useState(false);
  const chart = data.charts[data.activeChartId] || Object.values(data.charts)[0];

  useEffect(() => saveData(data), [data]);
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  function navigate(next: View) {
    setView(next);
    location.hash = `/${next}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function selectChart(id: string) {
    setData((previous) => ({ ...previous, activeChartId: id }));
  }

  function openChart(id: string) {
    selectChart(id);
    navigate('plan');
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

  function createChart(title: string, year: number) {
    const id = `chart-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setData((previous) => ({
      activeChartId: id,
      charts: { ...previous.charts, [id]: emptyChart(title, year) },
    }));
    setNewChartOpen(false);
    navigate('plan');
  }

  return (
    <div className={`app-shell ${view === 'charts' ? 'view-charts' : 'view-plan'}`}>
      <Header
        view={view}
        data={data}
        onNavigate={navigate}
        onSelect={selectChart}
        onNewChart={() => setNewChartOpen(true)}
      />
      <main>
        {view === 'charts' ? (
          <OverviewPage data={data} onOpen={openChart} onNewChart={() => setNewChartOpen(true)} />
        ) : (
          <ChartPage
            key={data.activeChartId}
            chart={chart}
            onChartEdit={patchChart}
            onAreaEdit={patchArea}
            onHabitEdit={patchHabit}
          />
        )}
      </main>
      {newChartOpen && (
        <NewChartModal
          year={chart.year}
          onClose={() => setNewChartOpen(false)}
          onCreate={createChart}
        />
      )}
    </div>
  );
}
