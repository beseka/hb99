import { useEffect, useRef, useState } from 'react';
import { exportAppDataJson, parseImportData } from '../domain/goal';
import type { AppData } from '../domain/goal';
import { ChartPicker } from '../features/charts/components/ChartPicker';
import { downloadTextFile } from '../shared/exportBoard';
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
  onImport,
}: {
  view: View;
  data: AppData;
  onNavigate: (view: View) => void;
  onSelect: (id: string) => void;
  onNewChart: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenReminders: () => void;
  onImport: (imported: AppData) => void;
}) {
  const lang = data.settings.language;
  const dark = data.settings.theme === 'dark';
  const [profileOpen, setProfileOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, []);

  const handleImport = async (file?: File) => {
    if (!file) return;
    const imported = parseImportData(await file.text());
    if (imported) onImport(imported);
    setNotice(t(lang, imported ? 'importSuccess' : 'importError'));
  };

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
          className={`nav-link ${view === 'pomodoro' ? 'active' : ''}`}
          onClick={() => onNavigate('pomodoro')}
        >
          Pomodoro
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
        <div
          className="profile-menu"
          ref={profileRef}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setProfileOpen(false);
          }}
        >
          <button
            type="button"
            className="avatar"
            aria-label={lang === 'en' ? 'Profile settings' : 'Profil ayarları'}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => setProfileOpen((open) => !open)}
          >
            BY
          </button>
          {profileOpen && (
            <div
              className="profile-dropdown"
              role="menu"
              aria-label={lang === 'en' ? 'Profile settings' : 'Profil ayarları'}
            >
              <div className="profile-dropdown-head">
                <span className="section-kicker">{lang === 'en' ? 'PROFILE' : 'PROFİL'}</span>
                <strong>{lang === 'en' ? 'Profile settings' : 'Profil ayarları'}</strong>
              </div>
              <div className="profile-backup-section">
                <span>{lang === 'en' ? 'Data backup' : 'Veri yedekleme'}</span>
                <p>
                  {lang === 'en'
                    ? 'Save your charts or restore a backup.'
                    : 'Chartlarını kaydet veya yedekten geri yükle.'}
                </p>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    downloadTextFile(
                      `buildyou-backup-${new Date().toISOString().slice(0, 10)}.json`,
                      exportAppDataJson(data),
                      'application/json',
                    )
                  }
                >
                  <Icon name="download" size={16} /> {t(lang, 'backupExport')}
                </button>
                <button type="button" role="menuitem" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" size={16} /> {t(lang, 'backupImport')}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(event) => {
                    void handleImport(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                {notice && (
                  <p className="profile-notice" role="status">
                    {notice}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
