import { chartProgress, completedHabits, formatNumber } from '../../../domain/goal';
import type { Chart } from '../../../domain/goal';
import { ProgressRing } from '../../../shared/ui/ProgressRing';
import { AreaBars } from './AreaBars';

export function AnalysisPanel({ chart, hidden }: { chart: Chart; hidden: boolean }) {
  const value = chartProgress(chart);
  return (
    <aside className={`analysis-card ${hidden ? 'is-behind' : ''}`} aria-hidden={hidden}>
      <div className="analysis-heading">
        <span className="section-kicker">YOLCULUĞUNUN ÖZETİ</span>
        <h2>İlerleme Analizi</h2>
      </div>
      <div className="analysis-overview">
        <ProgressRing value={value} secondary={`${formatNumber(value * 64)} / 64`} />
        <div className="overview-copy">
          <h3>Hedefe Doğru</h3>
          <p>
            <strong>{completedHabits(chart)} alışkanlık</strong> tamamlandı.{' '}
            {value === 0
              ? 'İlk adımını atarak yolculuğunu başlat.'
              : `${chart.title} için ilerliyorsun.`}
          </p>
        </div>
      </div>
      <div className="analysis-divider" />
      <div className="analysis-bars-head">
        <h3>Küçük Hedefler</h3>
        <span>HER BİRİNDE 8 ALIŞKANLIK</span>
      </div>
      <AreaBars chart={chart} />
    </aside>
  );
}
