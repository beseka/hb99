import {
  chartCurrentStreak,
  chartLongestStreak,
  chartProgress,
  completedHabits,
  computeBadges,
  formatNumber,
  formatPercent,
  paceForecast,
} from '../../../domain/goal';
import type { Chart, Language } from '../../../domain/goal';
import { t } from '../../../shared/i18n';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { AreaBars } from './AreaBars';
import { Heatmap } from './Heatmap';
import { TrendChart } from './TrendChart';

export function AnalysisPanel({
  chart,
  hidden,
  language = 'tr',
}: {
  chart: Chart;
  hidden: boolean;
  language?: Language;
}) {
  const value = chartProgress(chart);
  const streak = chartCurrentStreak(chart);
  const best = chartLongestStreak(chart);
  const forecast = paceForecast(chart);
  const badges = computeBadges(chart);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const paceText =
    forecast.status === 'ahead'
      ? t(language, 'paceAhead')
      : forecast.status === 'on-track'
        ? t(language, 'paceOnTrack')
        : forecast.status === 'behind'
          ? t(language, 'paceBehind')
          : t(language, 'paceNotStarted');

  return (
    <aside className={`analysis-card ${hidden ? 'is-behind' : ''}`} aria-hidden={hidden}>
      <div className="analysis-heading">
        <span className="section-kicker">
          {language === 'en' ? 'JOURNEY SUMMARY' : 'YOLCULUĞUNUN ÖZETİ'}
        </span>
        <h2>{language === 'en' ? 'Progress Analytics' : 'İlerleme Analizi'}</h2>
      </div>
      <div className="analysis-scroll">
        <div className="analysis-overview">
          <ProgressRing value={value} secondary={`${formatNumber(value * 64)} / 64`} />
          <div className="overview-copy">
            <h3>{language === 'en' ? 'Toward Your Goal' : 'Hedefe Doğru'}</h3>
            <p>
              <strong>
                {completedHabits(chart)} {language === 'en' ? 'habits' : 'alışkanlık'}
              </strong>{' '}
              {language === 'en' ? 'completed.' : 'tamamlandı.'}
            </p>
            <div className="mini-streak-row">
              <span>🔥 {streak}</span>
              <span>
                🏆 {t(language, 'bestStreak')}: {best}
              </span>
            </div>
          </div>
        </div>

        <div className={`pace-banner is-${forecast.status}`}>
          <div>
            <small>{t(language, 'forecastLabel')}</small>
            <strong>{formatPercent(forecast.projected)}</strong>
          </div>
          <p>{paceText}</p>
        </div>

        <div className="analysis-divider" />
        <div className="analysis-bars-head">
          <h3>{language === 'en' ? 'Sub-Goals' : 'Küçük Hedefler'}</h3>
          <span>{language === 'en' ? '8 HABITS EACH' : 'HER BİRİNDE 8 ALIŞKANLIK'}</span>
        </div>
        <AreaBars chart={chart} />

        <div className="analysis-divider" />
        <Heatmap chart={chart} language={language} />

        <div className="analysis-divider" />
        <TrendChart chart={chart} language={language} />

        <div className="analysis-divider" />
        <div className="badges-block">
          <div className="mini-section-head">
            <h3>{t(language, 'badgesTitle')}</h3>
            <span>
              {unlockedCount} / {badges.length}
            </span>
          </div>
          <div className="badges-grid">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`badge-pill ${badge.unlocked ? 'is-unlocked' : ''}`}
                title={badge.description[language]}
              >
                <span>{badge.icon}</span>
                <small>{badge.title[language]}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
