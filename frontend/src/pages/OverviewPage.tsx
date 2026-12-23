import { useState } from 'react';
import { chartCurrentStreak, chartProgress, completedHabits, formatPercent } from '../domain/goal';
import type { AppData } from '../domain/goal';
import { t } from '../shared/i18n';
import { Icon } from '../shared/ui/Icon';

export function OverviewPage({
  data,
  onOpen,
  onNewChart,
  onDuplicate,
  onToggleArchive,
  onDelete,
}: {
  data: AppData;
  onOpen: (id: string) => void;
  onNewChart: () => void;
  onDuplicate: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const lang = data.settings.language;

  const allEntries = Object.entries(data.charts).reverse();
  const archivedCount = allEntries.filter(([, c]) => c.archived).length;
  const entries = allEntries.filter(([, c]) => (showArchived ? true : !c.archived));

  return (
    <section className="landing page-enter">
      <div className="landing-left">
        <div className="eyebrow">
          <span className="eyebrow-line" /> {t(lang, 'brandSubtitle')}
        </div>
        <h1>
          {lang === 'en' ? (
            <>
              Big goals,
              <br />
              <em>one small step</em>
              <br />
              at a time.
            </>
          ) : (
            <>
              Büyük hedefler,
              <br />
              <em>küçük adımlarla</em>
              <br />
              gerçekleşir.
            </>
          )}
        </h1>
        <p className="lead">
          {lang === 'en'
            ? 'Give direction to every area of your life. Plan your 8×8 mandala, take a step each day, and track your momentum.'
            : 'Hayatının her alanına bir yön ver. Hedeflerini planla, her gün bir adım at ve ilerlemeni tek bir yerde gör.'}
        </p>
        <div className="hero-cta-row">
          <button className="primary-button" onClick={() => onOpen(data.activeChartId)}>
            {lang === 'en' ? 'Open active goal' : 'Seçili hedefime git'}{' '}
            <Icon name="arrow" size={20} />
          </button>
        </div>
        <div className="hero-foot">
          <span className="foot-symbol">✳</span>
          <span>
            {lang === 'en'
              ? "Today's small step is tomorrow's big change."
              : 'Bugünün küçük adımı, yarının büyük değişimi.'}
          </span>
        </div>
      </div>

      <div className="chart-rail">
        <div className="chart-rail-heading">
          <div>
            <span className="section-kicker">{lang === 'en' ? 'YOUR ROADMAP' : 'YOL HARİTAN'}</span>
            <h2>{lang === 'en' ? 'Your Charts' : 'Chartların'}</h2>
          </div>
          <span className="chart-count">
            {entries.length} {lang === 'en' ? 'charts' : 'chart'}
          </span>
        </div>
        <div className="chart-rail-subbar">
          <p className="chart-rail-intro">
            {lang === 'en' ? 'Pick a goal to continue.' : 'Devam etmek istediğin hedefi seç.'}
          </p>
          {archivedCount > 0 && (
            <label className="archive-toggle">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
              />
              <span>
                {t(lang, 'showArchived')} ({archivedCount})
              </span>
            </label>
          )}
        </div>

        <div className="chart-list">
          {entries.map(([id, chart]) => {
            const value = chartProgress(chart);
            const streak = chartCurrentStreak(chart);
            return (
              <div
                key={id}
                className={`chart-list-card ${id === data.activeChartId ? 'is-current' : ''} ${chart.archived ? 'is-archived' : ''}`}
              >
                <button type="button" className="chart-list-row" onClick={() => onOpen(id)}>
                  <span className="chart-row-icon">
                    <Icon name="grid" size={18} />
                  </span>
                  <span className="chart-row-body">
                    <span className="chart-row-top">
                      <strong>{chart.title}</strong>
                      <small>
                        {chart.year}
                        {streak > 0 ? ` · 🔥 ${streak}` : ''}
                      </small>
                    </span>
                    <span className="chart-row-progress">
                      <span style={{ width: `${value * 100}%` }} />
                    </span>
                    <span className="chart-row-meta">
                      {completedHabits(chart)} / 64 {lang === 'en' ? 'habits' : 'alışkanlık'}{' '}
                      <b>{formatPercent(value)}</b>
                    </span>
                  </span>
                  <Icon name="right" size={19} />
                </button>
                <div className="chart-row-actions">
                  <button
                    type="button"
                    title={t(lang, 'duplicate')}
                    aria-label={t(lang, 'duplicate')}
                    onClick={() => onDuplicate(id)}
                  >
                    <Icon name="copy" size={14} />
                  </button>
                  <button
                    type="button"
                    title={chart.archived ? t(lang, 'unarchive') : t(lang, 'archive')}
                    aria-label={chart.archived ? t(lang, 'unarchive') : t(lang, 'archive')}
                    onClick={() => onToggleArchive(id)}
                  >
                    <Icon name="archive" size={14} />
                  </button>
                  {Object.keys(data.charts).length > 1 && (
                    <button
                      type="button"
                      className="is-danger"
                      title={t(lang, 'deleteChart')}
                      aria-label={t(lang, 'deleteChart')}
                      onClick={() => {
                        if (window.confirm(t(lang, 'confirmDelete'))) onDelete(id);
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" className="chart-list-create" onClick={onNewChart}>
          <Icon name="plus" size={18} />
          <span>{t(lang, 'newChart')}</span>
        </button>
        <div className="chart-rail-foot">
          {lang === 'en'
            ? 'Each chart tracks its own goals, streak and calendar independently.'
            : 'Her chart kendi hedefleri, serisi ve takvimiyle ayrı ilerler.'}
        </div>
      </div>
    </section>
  );
}
