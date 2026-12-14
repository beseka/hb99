import { monthlyTrend } from '../../../domain/goal';
import type { Chart, Language } from '../../../domain/goal';
import { t } from '../../../shared/i18n';

const MONTHS_TR = ['O', 'Ş', 'M', 'N', 'M', 'H', 'T', 'A', 'E', 'E', 'K', 'A'];
const MONTHS_EN = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function TrendChart({ chart, language }: { chart: Chart; language: Language }) {
  const data = monthlyTrend(chart);
  const max = Math.max(1, ...data.map((d) => d.count));
  const labels = language === 'en' ? MONTHS_EN : MONTHS_TR;
  const w = 264;
  const h = 74;
  const barW = 14;
  const step = 22;

  return (
    <div className="trend-card">
      <div className="mini-section-head">
        <h3>{t(language, 'trendTitle')}</h3>
        <span>
          {data.reduce((s, d) => s + d.count, 0)} {language === 'en' ? 'logs' : 'kayıt'}
        </span>
      </div>
      <svg className="trend-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t(language, 'trendTitle')}>
        {data.map((d, i) => {
          const barH = Math.max(3, (d.count / max) * 48);
          const x = i * step + 4;
          const y = 54 - barH;
          return (
            <g key={d.month}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                className={d.count > 0 ? 'trend-bar active' : 'trend-bar'}
              >
                <title>
                  {labels[i]}: {d.count}
                </title>
              </rect>
              <text x={x + barW / 2} y={69} textAnchor="middle" className="trend-label">
                {labels[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
