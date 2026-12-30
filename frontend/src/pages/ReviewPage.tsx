import { useState } from 'react';
import {
  AREAS,
  areaName,
  areaProgress,
  chartCurrentStreak,
  chartLongestStreak,
  chartProgress,
  completedHabits,
  computeBadges,
  dailyActivityMap,
  formatPercent,
  paceForecast,
} from '../domain/goal';
import type { Chart, Language, ReviewEntry } from '../domain/goal';
import { Heatmap } from '../features/progress/components/Heatmap';
import { TrendChart } from '../features/progress/components/TrendChart';
import { Icon } from '../shared/ui/Icon';

export function ReviewPage({
  chart,
  language,
  onAddReview,
  onDeleteReview,
}: {
  chart: Chart;
  language: Language;
  onAddReview: (entry: ReviewEntry) => void;
  onDeleteReview: (id: string) => void;
}) {
  const now = new Date();
  const defaultPeriod = now.toLocaleDateString(language === 'en' ? 'en-US' : 'tr-TR', {
    month: 'long',
    year: 'numeric',
  });
  const [period, setPeriod] = useState(defaultPeriod);
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [nextFocus, setNextFocus] = useState('');

  const sortedAreas = [...AREAS].sort(
    (a, b) => areaProgress(chart, b.key) - areaProgress(chart, a.key),
  );
  const strongest = sortedAreas[0];
  const weakest = sortedAreas[sortedAreas.length - 1];
  const totalLogs = Object.values(dailyActivityMap(chart)).reduce((s, n) => s + n, 0);
  const forecast = paceForecast(chart);
  const badges = computeBadges(chart);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wins.trim() && !challenges.trim() && !nextFocus.trim()) return;
    onAddReview({
      id: `rev-${Date.now()}`,
      period: period.trim() || defaultPeriod,
      createdAt: new Date().toISOString().slice(0, 10),
      wins: wins.trim(),
      challenges: challenges.trim(),
      nextFocus: nextFocus.trim(),
    });
    setWins('');
    setChallenges('');
    setNextFocus('');
  };

  return (
    <section className="subpage page-enter">
      <div className="subpage-head">
        <div>
          <span className="section-kicker">{chart.title.toUpperCase()}</span>
          <h1>
            {language === 'en' ? 'Weekly & Monthly Review' : 'Haftalık / Aylık Gözden Geçirme'}
          </h1>
        </div>
      </div>

      <div className="review-stats-grid">
        <div className="stat-box">
          <small>{language === 'en' ? 'Overall Progress' : 'Genel İlerleme'}</small>
          <strong>{formatPercent(chartProgress(chart))}</strong>
          <span>
            {completedHabits(chart)} / 64 {language === 'en' ? 'habits' : 'alışkanlık'}
          </span>
        </div>
        <div className="stat-box">
          <small>{language === 'en' ? 'Streak / Logs' : 'Seri / Toplam Kayıt'}</small>
          <strong>🔥 {chartCurrentStreak(chart)}</strong>
          <span>
            {language === 'en' ? 'Best' : 'En uzun'}: {chartLongestStreak(chart)} · {totalLogs}{' '}
            {language === 'en' ? 'logs' : 'kayıt'}
          </span>
        </div>
        <div className="stat-box">
          <small>{language === 'en' ? 'Strongest Area' : 'En Güçlü Alan'}</small>
          <strong>{areaName(chart, strongest)}</strong>
          <span>{formatPercent(areaProgress(chart, strongest.key))}</span>
        </div>
        <div className="stat-box">
          <small>{language === 'en' ? 'Needs Attention' : 'Odak Gerektiren'}</small>
          <strong>{areaName(chart, weakest)}</strong>
          <span>
            {formatPercent(areaProgress(chart, weakest.key))} ·{' '}
            {language === 'en' ? 'Forecast' : 'Tahmin'} {formatPercent(forecast.projected)}
          </span>
        </div>
      </div>

      <div className="review-layout">
        <div className="review-visuals">
          <Heatmap chart={chart} language={language} />
          <TrendChart chart={chart} language={language} />
          <div className="badges-block">
            <h3>
              {language === 'en' ? 'Unlocked Badges' : 'Kazanılan Rozetler'} (
              {badges.filter((b) => b.unlocked).length}/{badges.length})
            </h3>
            <div className="badges-grid">
              {badges.map((b) => (
                <div key={b.id} className={`badge-pill ${b.unlocked ? 'is-unlocked' : ''}`}>
                  <span>{b.icon}</span>
                  <small>{b.title[language]}</small>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="review-journal">
          <form className="review-form" onSubmit={submit}>
            <h3>{language === 'en' ? 'New Reflection' : 'Yeni Değerlendirme'}</h3>
            <label className="field-label">{language === 'en' ? 'Period' : 'Dönem'}</label>
            <input
              className="text-field"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
            <label className="field-label">
              {language === 'en' ? 'What went well?' : 'Neler iyi gitti? (Kazanımlar)'}
            </label>
            <textarea
              className="text-field"
              rows={2}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
            />
            <label className="field-label">
              {language === 'en' ? 'What blocked you?' : 'Seni neler zorladı?'}
            </label>
            <textarea
              className="text-field"
              rows={2}
              value={challenges}
              onChange={(e) => setChallenges(e.target.value)}
            />
            <label className="field-label">
              {language === 'en' ? 'Next focus' : 'Gelecek dönem odağım'}
            </label>
            <textarea
              className="text-field"
              rows={2}
              value={nextFocus}
              onChange={(e) => setNextFocus(e.target.value)}
            />
            <button type="submit" className="primary-button">
              {language === 'en' ? 'Save Reflection' : 'Değerlendirmeyi Kaydet'}
            </button>
          </form>

          <div className="review-history">
            {(chart.reviews || []).map((r) => (
              <article key={r.id} className="review-entry-card">
                <div className="review-entry-head">
                  <strong>{r.period}</strong>
                  <div>
                    <small>{r.createdAt}</small>
                    <button
                      type="button"
                      aria-label="Sil"
                      onClick={() => onDeleteReview(r.id)}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  </div>
                </div>
                {r.wins && (
                  <p>
                    <b>✨ </b>
                    {r.wins}
                  </p>
                )}
                {r.challenges && (
                  <p>
                    <b>🧱 </b>
                    {r.challenges}
                  </p>
                )}
                {r.nextFocus && (
                  <p>
                    <b>🎯 </b>
                    {r.nextFocus}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
