import type { AppData } from '../domain/goal';
import { ChartPicker } from '../features/charts/components/ChartPicker';
import { Icon, Logo } from '../shared/ui/Icon';
import type { View } from './routes';

export function Header({
  view,
  data,
  onNavigate,
  onSelect,
  onNewChart,
}: {
  view: View;
  data: AppData;
  onNavigate: (view: View) => void;
  onSelect: (id: string) => void;
  onNewChart: () => void;
}) {
  return (
    <header className={`topbar ${view === 'charts' ? 'overview-header' : 'plan-header'}`}>
      <button
        className="brand"
        onClick={() => onNavigate('charts')}
        aria-label="BuildYou ana sayfa"
      >
        <Logo />
        <span>BuildYou</span>
      </button>
      {view === 'plan' && (
        <>
          <span className="header-divider" />
          <button className="header-back" onClick={() => onNavigate('charts')}>
            <Icon name="back" size={16} /> Chartlar
          </button>
          <span className="header-current">Hedef Planı</span>
        </>
      )}
      <div className="header-actions">
        {view === 'plan' && (
          <>
            <ChartPicker data={data} onSelect={onSelect} />
            <button
              className="add-chart-button"
              type="button"
              onClick={onNewChart}
              aria-label="Yeni chart oluştur"
              title="Yeni chart"
            >
              <Icon name="plus" size={18} />
            </button>
          </>
        )}
        <button
          className="icon-button notification"
          type="button"
          aria-label="Bildirimler"
          title="Henüz bildirim yok"
        >
          <Icon name="bell" size={19} />
          <span className="notification-dot" />
        </button>
        <div className="avatar" aria-label="Profil">
          BY
        </div>
      </div>
    </header>
  );
}
