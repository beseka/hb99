import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Globe2,
  LayoutDashboard,
  MousePointer2,
  RefreshCw,
  Repeat2,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Brand } from '@mandala/ui'
import { visitConsent } from '@mandala/ui/Visits'
import { measure } from '../lib/visits'
import { supabase } from '../lib/supabase'

type Day = {
  day: string
  active: number
  boards: number
  completions: number
  visitors: number
  signups: number
  views: number
}
type Report = {
  total: number
  confirmed: number
  signups: number
  active: number
  previous: number
  retained: number
  visitors: number
  converted: number
  daily: Day[]
  started: string
  complete: boolean
  pages: { page: string; views: number; visitors: number }[]
}
type People = {
  count: number
  rows: { name: string; email: string; registered: string; login: string | null; confirmed: boolean }[]
}
type Metric = Exclude<keyof Day, 'day'>
const metrics: Record<Metric, string> = {
  visitors: 'Ziyaretçiler',
  signups: 'Yeni hesaplar',
  active: 'Aktif kullanıcılar',
  views: 'Görüntülemeler',
  boards: 'Yeni panolar',
  completions: 'Tamamlamalar',
}
const pages: Record<string, string> = {
  landing: 'Tanıtım sayfası',
  signup: 'Kayıt',
  login: 'Giriş',
  setup: 'Pano kurulumu',
  overview: 'Genel bakış',
  board: 'Panom',
  today: 'Bugün',
  analysis: 'Analizler',
  ready: 'Hesap hazır',
}
const tabs = [
  ['Genel bakış', LayoutDashboard],
  ['Kullanıcılar', Users],
  ['Trafik', Globe2],
  ['Bağlılık', Repeat2],
] as const
const num = (n: number) => n.toLocaleString('tr-TR')
const percent = (n: number, d: number) =>
  d ? (n / d).toLocaleString('tr-TR', { style: 'percent', maximumFractionDigits: 1 }) : '—'
const date = (s: string) =>
  new Date(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })
const stamp = (s: string) =>
  new Date(s).toLocaleString('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Istanbul',
  })

export function Dashboard({ lock, leave }: { lock: () => void; leave: ReactNode }) {
  const [tab, open] = useState(0)
  const [days, period] = useState(30)
  const [version, refresh] = useState(0)
  const [term, search] = useState('')
  const [input, type] = useState('')
  const [page, go] = useState(0)
  const [result, show] = useState<{ key: string; data: Report | People; time: string }>()
  const [error, fail] = useState(false)
  const users = tab === 1
  const key = JSON.stringify([users, days, term, page, version])
  useEffect(() => {
    let alive = true
    const controller = new AbortController()
    fail(false)
    async function load() {
      try {
        const { data, error } = await supabase!
          .schema('api')
          .rpc(
            'admin_report',
            users
              ? { p_report: 'users', p_page: page, p_term: term }
              : { p_report: 'overview', p_days: days },
          )
          .abortSignal(controller.signal)
        if (!alive) return
        if (error || !data) throw error
        if ((data as { access: string }).access !== 'ok') return lock()
        show({
          key,
          data: data as unknown as Report | People,
          time: new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Europe/Istanbul',
          }),
        })
      } catch {
        if (alive) fail(true)
      }
    }
    void load()
    return () => {
      alive = false
      controller.abort()
    }
  }, [key])
  const data = result?.key === key ? result.data : undefined
  function select(next: number) {
    if (users && next !== 1) {
      show(undefined)
      type('')
      search('')
      go(0)
    }
    open(next)
  }
  return (
    <div className="adm">
      <div className="adm-top">
        <div className="adm-wrap">
          <Brand />
          <span className="adm-separator">Yönetim</span>
          <div className="adm-tabs" role="navigation" aria-label="Yönetim">
            {tabs.map(([label, Icon], i) => (
              <button key={label} aria-current={tab === i ? 'page' : undefined} onClick={() => select(i)}>
                <Icon />
                {label}
              </button>
            ))}
          </div>
          <div className="adm-logout">{leave}</div>
        </div>
      </div>
      <main className="adm-wrap">
        <div className="adm-row adm-title">
          <div>
            <h1>{tabs[tab][0]}</h1>
            <p>
              {users
                ? 'Tüm hesaplar, en yeni kayıttan başlayarak'
                : data && 'daily' in data
                  ? date(data.daily[0].day) + ' – ' + date(data.daily.at(-1)!.day) + ' · İstanbul saati'
                  : 'İstanbul saati'}
            </p>
          </div>
          <div className="adm-controls">
            {users ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  go(0)
                  search(input.trim())
                }}
              >
                <input
                  aria-label="Ad veya e-posta"
                  placeholder="Ad veya e-posta ara"
                  type="search"
                  maxLength={100}
                  value={input}
                  onChange={(e) => {
                    type(e.target.value)
                    if (!e.target.value) {
                      search('')
                      go(0)
                    }
                  }}
                />
                <button aria-label="Ara">
                  <Search />
                </button>
              </form>
            ) : (
              <label>
                <CalendarDays />
                <select
                  aria-label="Tarih aralığı"
                  value={days}
                  onChange={(e) => period(Number(e.target.value))}
                >
                  {[7, 30, 90].map((d) => (
                    <option key={d} value={d}>
                      Son {d} gün
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button title="Yenile" aria-label="Yenile" onClick={() => refresh((v) => v + 1)}>
              <RefreshCw />
            </button>
          </div>
        </div>
        {error ? (
          <div className="adm-card" role="alert">
            Rapor alınamadı. Bağlantını kontrol edip yenile.
          </div>
        ) : !data ? (
          <div role="status" className="adm-card">
            Rapor yükleniyor…
          </div>
        ) : 'rows' in data ? (
          <Directory data={data} page={page} go={go} />
        ) : (
          <Overview key={tab} data={data} tab={tab} days={days} select={select} />
        )}
        <div className="adm-row adm-foot">
          <span>
            <ShieldCheck /> Salt okunur erişim
          </span>
          {data && <span>Son güncelleme {result?.time}</span>}
        </div>
      </main>
    </div>
  )
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon
  label: string
  value: string
  hint: string
}) {
  return (
    <div className="adm-card adm-stat">
      <span>
        <Icon />
        {label}
      </span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  )
}

function Overview({
  data: d,
  tab,
  days,
  select,
}: {
  data: Report
  tab: number
  days: number
  select: (t: number) => void
}) {
  const sum = (k: Metric) => d.daily.reduce((s, r) => s + r[k], 0)
  const views = sum('views')
  const lost = d.previous - d.retained
  const tracked = d.visitors > 0
  const note = (
    <p className="adm-note">
      Ziyaretçiler, tanıtım sayfasında ölçüme izin veren tekil tarayıcılardır. Kayıt, ziyaretten sonraki 7 gün
      içinde aynı tarayıcıda açılıp doğrulanan yeni hesapla eşleşir. Mevcut üyeler ve başka cihazda
      kaydolanlar eşleşmeyebilir.
    </p>
  )
  const active = (
    <p className="adm-note">
      Aktif kullanıcı, seçilen dönemde pano, hedef veya eylem değişikliği sunucuya kaydedilen hesaptır. Bugün
      henüz tamamlanmadı.
    </p>
  )
  const coverage = d.daily[0].day <= d.started && (
    <p className="adm-note">
      Ürün ve trafik ölçümü{' '}
      {new Date(d.started).toLocaleDateString('tr-TR', { dateStyle: 'long', timeZone: 'Europe/Istanbul' })}{' '}
      tarihinde başladı. Daha eski hesapların kayıt tarihleri dahildir.
    </p>
  )
  if (tab === 3)
    return (
      <>
        <div className="adm-grid">
          <Stat icon={Activity} label="Aktif kullanıcı" value={num(d.active)} hint={'Son ' + days + ' gün'} />
          <Stat
            icon={Users}
            label="Önceki dönem"
            value={d.complete ? num(d.previous) : '—'}
            hint={'Önceki ' + days + ' gün'}
          />
          <Stat
            icon={Repeat2}
            label="Elde tutma"
            value={d.complete ? percent(d.retained, d.previous) : '—'}
            hint={d.complete ? num(d.retained) + ' kişi geri döndü' : 'Geçmiş yetersiz'}
          />
          <Stat
            icon={UserPlus}
            label="Kayıp"
            value={d.complete ? percent(lost, d.previous) : '—'}
            hint={d.complete ? num(lost) + ' kişi dönmedi' : 'Geçmiş yetersiz'}
          />
        </div>
        <div className="adm-split">
          <Trend data={d} initial="active" />
          <section className="adm-card">
            <h2>Dönem karşılaştırması</h2>
            <p>
              Önceki {days} günde etkin olanlardan bu dönemde de etkin olanlar elde tutulan, geri dönmeyenler
              kayıp sayılır.
            </p>
            {d.complete && d.previous > 0 ? (
              <>
                <Bar label="Geri dönen" value={d.retained} total={d.previous} />
                <Bar label="Geri dönmeyen" value={lost} total={d.previous} />
              </>
            ) : (
              <p>
                {d.complete
                  ? 'Önceki dönemde aktif hesap yok.'
                  : 'Oranlar için iki dönemin de ölçülmüş olması gerekiyor.'}
              </p>
            )}
          </section>
        </div>
        {active}
        {coverage}
      </>
    )
  if (tab === 2) {
    const landingViews = d.pages.find((row) => row.page === 'landing')?.views ?? 0
    const appViews = views - landingViews
    const consent = visitConsent()
    return (
      <>
        <div className="adm-grid">
          <Stat icon={Globe2} label="Tekil ziyaretçi" value={num(d.visitors)} hint="Tanıtım sayfası" />
          <Stat
            icon={MousePointer2}
            label="Görüntüleme"
            value={num(views)}
            hint={num(landingViews) + ' tanıtım · ' + num(appViews) + ' uygulama'}
          />
          <Stat
            icon={UserPlus}
            label="Kayıtla eşleşen"
            value={tracked ? num(d.converted) : '—'}
            hint={tracked ? percent(d.converted, d.visitors) + ' dönüşüm' : 'Ziyaret bekleniyor'}
          />
          <Stat
            icon={Users}
            label="Kayıtla eşleşmeyen"
            value={tracked ? num(d.visitors - d.converted) : '—'}
            hint="Tekil tarayıcı"
          />
        </div>
        <div className="adm-split">
          <Trend data={d} initial="views" />
          <Funnel data={d} />
        </div>
        <section className="adm-card">
          <h2>Sayfa performansı</h2>
          <p className="adm-note">
            {measure ? 'Uygulama ölçümü açık.' : 'Bu sürümde uygulama ölçümü kapalı.'}{' '}
            {consent === 'allowed'
              ? 'Bu tarayıcıda izin verildi.'
              : consent === 'denied'
                ? 'Bu tarayıcıda ölçüm reddedildi.'
                : 'Bu tarayıcıda henüz izin verilmedi.'}{' '}
            Yönetim paneli ve yönetici girişi sayılmaz.
          </p>
          {d.pages.length ? (
            <table>
              <thead>
                <tr>
                  <th>Sayfa</th>
                  <th>Görüntüleme</th>
                  <th>Tekil tarayıcı</th>
                </tr>
              </thead>
              <tbody>
                {d.pages.map((r) => (
                  <tr key={r.page}>
                    <td>{pages[r.page]}</td>
                    <td>{num(r.views)}</td>
                    <td>{num(r.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>
              Bu dönemde ziyaret kaydı yok. Tanıtım sayfasında Analiz tercihi üzerinden izin verdikten sonra
              uygulamada bir sayfa açıp raporu yenileyebilirsin.
            </p>
          )}
        </section>
        {note}
        {coverage}
      </>
    )
  }
  return (
    <>
      <div className="adm-grid">
        <Stat
          icon={Users}
          label="Toplam kullanıcı"
          value={num(d.total)}
          hint={num(d.confirmed) + ' doğrulanmış hesap'}
        />
        <Stat icon={UserPlus} label="Yeni hesap" value={num(d.signups)} hint={'Son ' + days + ' gün'} />
        <Stat icon={Activity} label="Aktif kullanıcı" value={num(d.active)} hint="Panoda değişiklik yapan" />
        <Stat icon={Globe2} label="Tekil ziyaretçi" value={num(d.visitors)} hint="Tanıtım sayfası" />
      </div>
      <div className="adm-split">
        <Trend data={d} initial={tracked ? 'visitors' : 'signups'} />
        <Funnel data={d} />
      </div>
      <div className="adm-split adm-bottom">
        <section className="adm-card">
          <div className="adm-row">
            <h2>Ürün aktivitesi</h2>
            <button onClick={() => select(1)}>
              Kullanıcılar <ArrowUpRight />
            </button>
          </div>
          <div className="adm-row adm-totals">
            {(['boards', 'completions', 'views'] as const).map((k) => (
              <div key={k}>
                <small>{metrics[k]}</small>
                <b>{num(sum(k))}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="adm-card">
          <div className="adm-row">
            <h2>Bağlılık</h2>
            <button onClick={() => select(3)}>
              İncele <ArrowUpRight />
            </button>
          </div>
          {d.complete && d.previous ? (
            <div className="adm-row adm-totals">
              <div>
                <small>Elde tutma</small>
                <b>{percent(d.retained, d.previous)}</b>
              </div>
              <div>
                <small>Kayıp</small>
                <b>{percent(lost, d.previous)}</b>
              </div>
            </div>
          ) : (
            <p>
              {d.complete
                ? 'Önceki dönemde etkin kullanıcı yok.'
                : 'Karşılaştırma için iki dönemlik veri gerekiyor.'}
            </p>
          )}
        </section>
      </div>
      {coverage}
      {active}
      {note}
    </>
  )
}

function Bar({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div className="adm-bar">
      <div className="adm-row">
        <span>{label}</span>
        <b>{num(value)}</b>
      </div>
      <div>
        <i style={{ width: (total ? (value / total) * 100 : 0) + '%' }} />
      </div>
    </div>
  )
}
function Funnel({ data: d }: { data: Report }) {
  return (
    <section className="adm-card adm-funnel">
      <h2>Kayıt dönüşümü</h2>
      {d.visitors ? (
        <>
          <strong>{percent(d.converted, d.visitors)}</strong>
          <Bar label="Tanıtımı ziyaret eden" value={d.visitors} total={d.visitors} />
          <Bar label="Kayıtla eşleşen" value={d.converted} total={d.visitors} />
          <Bar label="Kayıtla eşleşmeyen" value={d.visitors - d.converted} total={d.visitors} />
        </>
      ) : (
        <div className="adm-empty">
          <Globe2 />
          <p>Henüz izinli tanıtım ziyareti yok.</p>
        </div>
      )}
    </section>
  )
}

function Trend({ data, initial }: { data: Report; initial: Metric }) {
  const [metric, pick] = useState(initial)
  const [hover, point] = useState<number>()
  const rows = data.daily.filter((r) => metric === 'signups' || r.day >= data.started)
  const end = rows.length - 1
  const max = Math.max(4, Math.ceil(Math.max(...rows.map((r) => r[metric])) / 4) * 4)
  const x = (i: number) => (end ? (i / end) * 600 : 300)
  const y = (i: number) => 200 - (rows[i][metric] / max) * 200
  const path = rows.map((_, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(i)).join(' ')
  const index = Math.min(hover ?? end, end)
  return (
    <section className="adm-card adm-trend">
      <div className="adm-row">
        <h2>Günlük aktivite</h2>
        <select
          aria-label="Grafik ölçütü"
          value={metric}
          onChange={(e) => {
            pick(e.target.value as Metric)
            point(undefined)
          }}
        >
          {Object.entries(metrics).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {rows.length > 0 && (
        <>
          <p aria-live="polite">
            {date(rows[index].day)} · {metrics[metric]} <b>{num(rows[index][metric])}</b>
          </p>
          <div className="adm-plot">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} style={{ top: i * 25 + '%' }}>
                <span>{num(max - (i * max) / 4)}</span>
              </div>
            ))}
            <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="fill" x2="0" y2="1">
                  <stop stopColor="#d34129" stopOpacity=".18" />
                  <stop offset="1" stopColor="#d34129" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={path + ' L' + x(end) + ' 200 L' + x(0) + ' 200 Z'} fill="url(#fill)" />
              <path
                d={path}
                stroke="#cc3923"
                strokeWidth="2.5"
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </svg>
            <i style={{ left: x(index) / 6 + '%', top: y(index) / 2 + '%' }} />
            <input
              aria-label="Grafikte gün seç"
              type="range"
              disabled={end === 0}
              min={0}
              max={end}
              value={index}
              onChange={(e) => point(+e.target.value)}
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                point(Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * end))
              }}
            />
          </div>
          <div className="adm-labels">
            {Array.from({ length: Math.min(rows.length, 5) }, (_, tick) => {
              const i = end ? Math.round((tick * end) / Math.min(end, 4)) : 0
              return (
                <span key={rows[i].day} style={{ left: x(i) / 6 + '%' }}>
                  {date(rows[i].day)}
                </span>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

function Directory({ data, page, go }: { data: People; page: number; go: (p: number) => void }) {
  return (
    <section className="adm-card adm-users">
      <h2>
        Hesaplar <small>{num(data.count)}</small>
      </h2>
      <table>
        <thead>
          <tr>
            <th>Ad ve e-posta</th>
            <th>Durum</th>
            <th>Kayıt tarihi</th>
            <th>Son giriş</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i}>
              <td>
                <b dir="auto">{r.name || 'İsimsiz'}</b>
                <small dir="auto">{r.email || '—'}</small>
              </td>
              <td>
                <span className={r.confirmed ? 'adm-confirmed' : 'adm-pending'}>
                  {r.confirmed ? 'Doğrulandı' : 'Bekliyor'}
                </span>
              </td>
              <td data-label="Kayıt">{stamp(r.registered)}</td>
              <td data-label="Son giriş">{r.login ? stamp(r.login) : 'Giriş yok'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!data.rows.length && <p>Bu aramada hesap bulunamadı.</p>}
      <div className="adm-row adm-paging">
        <small>
          İstanbul saati · Sayfa {page + 1} / {Math.max(1, Math.ceil(data.count / 20))}
        </small>
        <div>
          <button disabled={!page} aria-label="Önceki sayfa" onClick={() => go(page - 1)}>
            <ChevronLeft />
          </button>
          <button
            disabled={(page + 1) * 20 >= data.count}
            aria-label="Sonraki sayfa"
            onClick={() => go(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
    </section>
  )
}
