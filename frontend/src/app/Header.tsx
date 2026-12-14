import type { AppData } from '../domain/goal';
import { ChartPicker } from '../features/charts/components/ChartPicker';
import { t } from '../shared/i18n';
import { Icon, Logo } from '../shared/ui/Icon';
import type { View } from './routes';

export function Header({
  view,
  data,
  onNavigate,
  onSelect,
  onNewChart,
  onToggleTheme,
  onToggleLang,
  onOpenReminders,
}: {
  view: View;
  data: AppData;
  onNavigate: (view: View) => void;
  onSelect: (id: string) => void;
  onNewChart: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenReminders: () => void;
}) {
  const lang = data.settings.language;
  const dark = data.settings.theme === 'dark';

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

      <span className="header-divider" />
      <nav className="main-nav" aria-label="Ana menü">
        <button
          type="button"
          className={`nav-link ${view === 'charts' ? 'active' : ''}`}
          onClick={() => onNavigate('charts')}
        >
          {t(lang, 'charts')}
        </button>
        <button
          type="button"
          className={`nav-link ${view === 'plan' ? 'active' : ''}`}
          onClick={() => onNavigate('plan')}
        >
          {t(lang, 'plan')}
        </button>
        <button
          type="button"
          className={`nav-link ${view === 'today' ? 'active' : ''}`}
          onClick={() => onNavigate('today')}
        >
          {t(lang, 'today')}
        </button>
        <button
          type="button"
          className={`nav-link ${view === 'review' ? 'active' : ''}`}
          onClick={() => onNavigate('review')}
        >
          {t(lang, 'review')}
        </button>
      </nav>

      <div className="header-actions">
        {view !== 'charts' && view !== 'share' && (
          <>
            <ChartPicker data={data} onSelect={onSelect} />
            <button
              className="add-chart-button"
              type="button"
              onClick={onNewChart}
              aria-label={t(lang, 'newChart')}
              title={t(lang, 'newChart')}
            >
              <Icon name="plus" size={18} />
            </button>
          </>
        )}
        <button
          className="icon-button"
          type="button"
          onClick={onToggleLang}
          aria-label="Dil değiştir"
          title={lang === 'tr' ? 'Switch to English' : 'Türkçeye geç'}
        >
          <span className="lang-pill">{lang.toUpperCase()}</span>
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onToggleTheme}
          aria-label={dark ? t(lang, 'lightMode') : t(lang, 'darkMode')}
          title={dark ? t(lang, 'lightMode') : t(lang, 'darkMode')}
        >
          <Icon name={dark ? 'sun' : 'moon'} size={18} />
        </button>
        <button
          className={`icon-button notification ${data.settings.reminderEnabled ? 'is-enabled' : ''}`}
          type="button"
          onClick={onOpenReminders}
          aria-label={t(lang, 'reminders')}
          title={t(lang, 'reminders')}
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
