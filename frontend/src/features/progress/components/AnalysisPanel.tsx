import {
  AREAS,
  RING_POSITIONS,
  areaName,
  areaPalette,
  areaProgress,
  chartCurrentStreak,
  chartProgress,
  completedHabits,
  definedHabits,
  formatPercent,
  habit,
  habitProgress,
} from '../../../domain/goal';
import type { Chart, Language } from '../../../domain/goal';
import { Icon } from '../../../shared/ui/Icon';
import { ProgressRing } from '../../../shared/ui/ProgressRing';

export function AnalysisPanel({
  chart,
  hidden,
  language = 'tr',
  onOpenReview,
}: {
  chart: Chart;
  hidden: boolean;
  language?: Language;
  onOpenReview?: () => void;
}) {
  const defined = definedHabits(chart);
  const completed = completedHabits(chart);

  return (
    <aside
      className={`analysis-card analysis-card-compact ${hidden ? 'is-behind' : ''}`}
      aria-hidden={hidden}
    >
      <div className="analysis-heading">
        <span className="section-kicker">
          {language === 'en' ? 'JOURNEY SUMMARY' : 'YOLCULUĞUNUN ÖZETİ'}
        </span>
        <h2>{language === 'en' ? 'Your Mandala at a glance' : 'Mandala bir bakışta'}</h2>
      </div>

      <div className="analysis-focus">
        <ProgressRing
          value={chartProgress(chart)}
          secondary={language === 'en' ? 'progress' : 'ilerleme'}
        />
        <div className="analysis-square-summary">
          <div>
            <strong>
              {defined}
              <small> / 64</small>
            </strong>
            <span>{language === 'en' ? 'defined squares' : 'tanımlı kare'}</span>
          </div>
          <div>
            <strong>
              {completed}
              <small> / 64</small>
            </strong>
            <span>{language === 'en' ? 'completed' : 'tamamlandı'}</span>
          </div>
        </div>
      </div>

      <div className="analysis-areas-head">
        <h3>{language === 'en' ? 'Main areas' : 'Ana alanlar'}</h3>
        <span>
          {language === 'en' ? '8 AREAS · 8 SQUARES EACH' : '8 ALAN · HER BİRİNDE 8 KARE'}
        </span>
      </div>
      <div className="analysis-area-grid">
        {AREAS.map((area) => {
          const palette = areaPalette(chart, area);
          const squares = RING_POSITIONS.map((index) => habit(chart, area.key, index));
          const definedCount = squares.filter((item) => item.title.trim()).length;

          return (
            <div className="analysis-area-card" key={area.key}>
              <div className="analysis-area-card-head">
                <span className="analysis-area-name">
                  <i style={{ backgroundColor: palette.color }} />
                  <strong title={areaName(chart, area)}>{areaName(chart, area)}</strong>
                </span>
                <b>{formatPercent(areaProgress(chart, area.key))}</b>
              </div>
              <div className="analysis-square-row" aria-hidden="true">
                {squares.map((item, index) => {
                  const progress = habitProgress(item, chart.year);
                  const isDefined = Boolean(item.title.trim());
                  return (
                    <span
                      key={RING_POSITIONS[index]}
                      className={isDefined ? 'is-defined' : ''}
                      style={{
                        borderColor: palette.edge,
                        background: isDefined
                          ? `linear-gradient(90deg, ${palette.color} ${progress * 100}%, ${palette.tint} ${progress * 100}%)`
                          : undefined,
                      }}
                    />
                  );
                })}
              </div>
              <small>
                {definedCount}/8 {language === 'en' ? 'defined' : 'tanımlı'}
              </small>
            </div>
          );
        })}
      </div>

      <div className="analysis-streak-note">
        <Icon name="flame" size={17} />
        <strong>
          {chartCurrentStreak(chart)} {language === 'en' ? 'day streak' : 'günlük seri'}
        </strong>
      </div>

      {onOpenReview && (
        <button type="button" className="analysis-review-link" onClick={onOpenReview}>
          <span>
            {language === 'en'
              ? 'See trends and details in Review'
              : 'Trendler ve ayrıntılar için Gözden Geçir'}
          </span>
          <Icon name="arrow" size={17} />
        </button>
      )}
    </aside>
  );
}
