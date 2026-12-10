import { chartProgress, completedHabits, formatPercent } from '../domain/goal';
import type { AppData } from '../domain/goal';
import { Icon } from '../shared/ui/Icon';

export function OverviewPage({
  data,
  onOpen,
  onNewChart,
}: {
  data: AppData;
  onOpen: (id: string) => void;
  onNewChart: () => void;
}) {
  const entries = Object.entries(data.charts).reverse();
  return (
    <section className="landing page-enter">
      <div className="landing-left">
        <div className="eyebrow">
          <span className="eyebrow-line" /> KENDİ YOLUNU İNŞA ET
        </div>
        <h1>
          Büyük hedefler,
          <br />
          <em>küçük adımlarla</em>
          <br />
          gerçekleşir.
        </h1>
        <p className="lead">
          Hayatının her alanına bir yön ver. Hedeflerini planla, her gün bir adım at ve ilerlemeni
          tek bir yerde gör.
        </p>
        <button className="primary-button" onClick={() => onOpen(data.activeChartId)}>
          Seçili hedefime git <Icon name="arrow" size={20} />
        </button>
        <div className="hero-foot">
          <span className="foot-symbol">✳</span>
          <span>Bugünün küçük adımı, yarının büyük değişimi.</span>
        </div>
      </div>
      <div className="chart-rail">
        <div className="chart-rail-heading">
          <div>
            <span className="section-kicker">YOL HARİTAN</span>
            <h2>Chartların</h2>
          </div>
          <span className="chart-count">{entries.length} chart</span>
        </div>
        <p className="chart-rail-intro">Devam etmek istediğin hedefi seç.</p>
        <div className="chart-list">
          {entries.map(([id, chart]) => {
            const value = chartProgress(chart);
            return (
              <button
                type="button"
                key={id}
                className={`chart-list-row ${id === data.activeChartId ? 'is-current' : ''}`}
                onClick={() => onOpen(id)}
              >
                <span className="chart-row-icon">
                  <Icon name="grid" size={18} />
                </span>
                <span className="chart-row-body">
                  <span className="chart-row-top">
                    <strong>{chart.title}</strong>
                    <small>{chart.year}</small>
                  </span>
                  <span className="chart-row-progress">
                    <span style={{ width: `${value * 100}%` }} />
                  </span>
                  <span className="chart-row-meta">
                    {completedHabits(chart)} / 64 alışkanlık <b>{formatPercent(value)}</b>
                  </span>
                </span>
                <Icon name="right" size={19} />
              </button>
            );
          })}
        </div>
        <button type="button" className="chart-list-create" onClick={onNewChart}>
          <Icon name="plus" size={18} />
          <span>Yeni chart oluştur</span>
        </button>
        <div className="chart-rail-foot">Her chart kendi hedefleri ve takvimiyle ayrı ilerler.</div>
      </div>
    </section>
  );
}
