import { downloadBlob } from './download'
import { hasBackend } from './lib/supabase'
import { checkAdminAccess } from './admin/access'
import { themes } from '@mandala/content'
import { AvatarCrop } from './AvatarCrop'
import { Preferences } from './Preferences'
import { listOutbox, readSnapshot } from './data/idb'
import { useAuth } from './auth/AuthContext'
import { useState, useEffect, useRef } from 'react'
import { AccountPanel } from './Account'
import { browserTimezone, type ReminderSettings } from './data/sync'
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  CalendarRange,
  Clock3,
  Download,
  Printer,
  Cloud,
  Flame,
  LayoutGrid,
  Target,
  CircleCheck,
  Check,
  LogOut,
  PencilLine,
  SlidersHorizontal,
  ShieldCheck,
  Trash2,
  UserRound,
  Bell,
} from 'lucide-react'
import {
  daysBetween,
  validDate,
  timeline,
  type Board,
  type Profile,
  scheduled,
  type Task,
  shift,
  format,
  due,
  streak,
  boardRatio,
  percent,
  type Appearance,
  shortDate,
  branchRatio,
  active,
  week,
  asDate,
  dayNames,
} from './model'
import { Chart, Drawer, Progress, TaskRows } from './ui'
import { Select } from './Plan'
export function Empty({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <Target />
      <p>{text}</p>
    </div>
  )
}
type SummaryProps = { today: string; board: Board; items: Task[] }
function BranchFilter({
  board,
  value,
  change,
}: {
  board: Board
  value: string
  change: (id: string) => void
}) {
  return (
    <Select
      title="Alt hedef filtresi"
      compact
      value={value}
      change={change}
      options={[
        { id: '', title: 'Tüm alt hedefler' },
        ...board.branches.flatMap((b, i) =>
          active(b) ? [{ id: String(i), title: b.name || 'Alt hedef ' + (i + 1) }] : [],
        ),
      ]}
    />
  )
}

import type { Planner } from './planner'
export function Today({
  openBoard,
  planner,
  today,
  board,
  items,
  monday,
  tick,
  edit,
}: SummaryProps & {
  openBoard: () => void
  planner: Planner
  monday: boolean
  tick: (t: Task, d: string) => void
  edit: (t: Task) => void
}) {
  const [date, set] = useState(today)
  const [id, change] = useState('')
  const [hide, setHide] = useState(false)
  const eligible = items.filter((t) => (!id || String(t.b) === id) && due(t.action, board, date))
  const planned = eligible.filter((t) => scheduled(t.action))
  const done = planned.filter((t) => t.action.logs.includes(date)).length
  const show = (t: Task) => !hide || !t.action.logs.includes(date)
  const shown = planned.filter(show)
  const weekly = eligible.filter((t) => t.action.mode === 'weekly' && show(t))
  const flexible = eligible.filter((t) => ['once', 'count'].includes(t.action.mode) && show(t))
  const days = week(monday)
  const start = shift(date, -days.indexOf(asDate(date).getDay()))
  return (
    <div className="page">
      <div className="line wrap">
        <h1>{format(date)}</h1>
        <div className="flex">
          <button className="icon" aria-label="Önceki hafta" onClick={() => set(shift(date, -7))}>
            <ChevronLeft />
          </button>
          <button className="secondary" onClick={() => set(today)}>
            Bugün
          </button>
          <label className="icon picker" title="Tarihe git">
            <CalendarDays />
            <input
              type="date"
              aria-label="Tarihe git"
              value={date}
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => {
                if (e.target.value) set(e.target.value)
              }}
            />
          </label>
          <button className="icon" aria-label="Sonraki hafta" onClick={() => set(shift(date, 7))}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="day-strip">
        {days.map((d, i) => {
          const key = shift(start, i)
          return (
            <button
              key={d}
              title={shortDate(key)}
              aria-label={shortDate(key)}
              onClick={() => set(key)}
              className={key === today ? 'today' : ''}
              aria-pressed={key === date}
            >
              <span>{dayNames[d]}</span>
              {asDate(key).getDate()}
              {key.slice(0, 7) !== date.slice(0, 7) && <small>{format(key, { month: 'short' })}</small>}
            </button>
          )
        })}
      </div>
      <div className="panel daily">
        <div className="line wrap">
          <h2>
            Günün eylemleri{' '}
            <small className="pill">
              {done}/{planned.length}
            </small>
          </h2>
          <div className="flex wrap">
            <label className="toggle">
              <input type="checkbox" checked={hide} onChange={() => setHide(!hide)} /> Tamamlananları gizle
            </label>
            <BranchFilter board={board} value={id} change={change} />
          </div>
        </div>
        {planned.length > 0 && <Progress ratio={done / planned.length} />}
        {(date < board.start || date > board.end) && (
          <p>
            Hedef dönemi · {shortDate(board.start)} – {shortDate(board.end)}
          </p>
        )}
        {date > today && <p>Gelecek günlere ait eylemleri planlanan gün geldiğinde işaretleyebilirsin.</p>}
        {planned.length > 0 && done === planned.length && !hide && (
          <p role="status">Günün planını tamamladın. Eline sağlık!</p>
        )}
        {shown.length ? (
          <TaskRows items={shown} day={date} today={today} tick={(t) => tick(t, date)} edit={edit} />
        ) : (
          <p>
            {planned.length ? 'Günün planlı eylemleri tamamlandı.' : 'Seçilen gün için sabit bir eylem yok.'}
            {!planned.length && !id && (
              <button className="text" onClick={openBoard}>
                Panoyu aç <ChevronRight />
              </button>
            )}
          </p>
        )}
      </div>
      <div className="panel daily-sections">
        {[
          {
            icon: CalendarRange,
            name: date === today ? 'Bu hafta' : 'Seçili hafta',
            group: weekly,
            hint: 'Haftalık sayıya ulaşana kadar günlerini sen seç.',
          },
          {
            icon: Clock3,
            name: 'Esnek eylemler',
            group: flexible,
            hint: 'Hedef süresi içinde istediğin günlerde tamamla.',
          },
        ].map(
          ({ name, group, hint, icon: Icon }) =>
            group.length > 0 && (
              <details className="daily" key={name + date + id} open={group === weekly || group.length <= 5}>
                <summary>
                  <Icon aria-hidden="true" />
                  <span>{name}</span> <small className="pill">{group.length}</small>
                </summary>
                <p>{hint}</p>
                {board.branches.map((s, b) => {
                  const rows = group.filter((t) => t.b === b)
                  if (!rows.length) return null
                  const list = (
                    <TaskRows items={rows} day={date} today={today} tick={(t) => tick(t, date)} edit={edit} />
                  )
                  return group.length > 5 ? (
                    <section className="daily-group" key={b}>
                      <h3>
                        {s.name || 'Alt hedef ' + (b + 1)} <small className="pill">{rows.length}</small>
                      </h3>
                      {list}
                    </section>
                  ) : (
                    <div key={b}>{list}</div>
                  )
                })}
              </details>
            ),
        )}
        <details className="daily">
          <summary>
            <PencilLine aria-hidden="true" />
            <span>Günün notu</span>
            {planner.at(date).note.trim() && <span className="note-excerpt">{planner.at(date).note}</span>}
          </summary>
          <p>Notların yalnızca bu tarayıcıda saklanır.</p>
          <textarea
            aria-label="Günün notu"
            value={planner.at(date).note}
            maxLength={1500}
            onChange={(e) => planner.note(date, e.target.value)}
            placeholder="Bugün ne iyi gitti?"
          />
        </details>
      </div>
      {planner.failed && <p role="alert">Günlük tercihler bu cihaza kaydedilemedi.</p>}
    </div>
  )
}

function ActivityCalendar({
  counts,
  peak,
  monday,
}: {
  counts: { day: string; count: number }[]
  peak: number
  monday: boolean
}) {
  const [chosen, select] = useState(counts.at(-1)!)
  const selected = counts.find((row) => row.day === chosen.day) ?? counts.at(-1)!
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroll.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])
  const first = week(monday).indexOf(asDate(counts[0].day).getDay())
  const weeks = Math.ceil((counts.length + first) / 7)
  const months = new Map<number, string>()
  counts.forEach(({ day }, i) => {
    if (i === 0 || day.endsWith('-01'))
      months.set(1 + Math.floor((i + first) / 7), format(day, { month: 'short' }))
  })
  return (
    <>
      <div className="calendar-scroll" ref={scroll}>
        <div
          className="heatmap"
          style={{ gridTemplateColumns: '30px repeat(' + weeks + ',var(--square))' }}
          role="group"
          aria-label="Aktivite takvimi"
        >
          {week(monday).map((d, i) => (
            <small className="activity-day" key={d} style={{ gridRow: i + 2, gridColumn: 1 }}>
              {format(shift(counts[0].day, i - first), { weekday: 'short' })}
            </small>
          ))}
          {[...months].map(([col, text], i, all) =>
            all[i + 1]?.[0] - col < 3 ? null : (
              <small key={col} style={{ gridColumn: col + 1, gridRow: 1 }}>
                {text}
              </small>
            ),
          )}
          {counts.map((row, i) => {
            const level = row.count ? Math.ceil((4 * row.count) / peak) : 0
            const title = shortDate(row.day) + ' · ' + row.count + ' eylem'
            return (
              <button
                key={row.day}
                style={{ gridRow: 2 + ((i + first) % 7), gridColumn: 2 + Math.floor((i + first) / 7) }}
                aria-label={title}
                title={title}
                aria-pressed={selected.day === row.day}
                tabIndex={selected.day === row.day ? 0 : -1}
                onKeyDown={(e) => {
                  const diff = (
                    { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 } as Record<string, number>
                  )[e.key]
                  if (!diff) return
                  e.preventDefault()
                  const next = e.currentTarget.parentElement?.querySelectorAll('button')[i + diff]
                  next?.focus()
                }}
                onFocus={() => select(row)}
                onClick={() => select(row)}
              >
                <span style={{ opacity: level ? level / 4 : 0 }} />
              </button>
            )
          })}
        </div>
      </div>
      <div className="line wrap calendar-caption">
        <output>
          {shortDate(selected.day)} · {selected.count} eylem
        </output>
        <div>
          Az{' '}
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} style={{ opacity: Math.max(0.1, n / 4) }} />
          ))}{' '}
          Çok
        </div>
      </div>
    </>
  )
}
export function Analytics({
  today,
  board,
  items,
  open,
  goToday,
}: SummaryProps & { goToday: () => void; open: (b: Board) => void }) {
  const [id, set] = useState('')
  const [period, change] = useState(7)
  const [from, startAt] = useState(shift(today, -6))
  const [until, endAt] = useState(today)
  const custom = period === 0
  const valid =
    validDate(from) && validDate(until) && until <= today && from <= until && daysBetween(from, until) < 366
  const end = custom && valid ? until : today
  const n = custom && valid ? daysBetween(from, until) + 1 : period || 7
  const selected = items.filter((t) => !id || String(t.b) === id)
  const previous = selected
    .flatMap((t) => t.action.logs)
    .filter((day) => day >= shift(end, 1 - 2 * n) && day <= shift(end, -n)).length
  const logs = selected.flatMap((t) => t.action.logs).filter((k) => k >= shift(end, 1 - n) && k <= end)
  const totals = new Map<string, number>()
  for (const log of logs) totals.set(log, (totals.get(log) ?? 0) + 1)
  const counts = Array.from({ length: n }, (_, i) => {
    const day = shift(end, 1 - n + i)
    return { day, count: totals.get(day) ?? 0 }
  })
  const best = counts.reduce((a, b) => (a.count >= b.count ? a : b))
  let longest = 0,
    run = 0
  for (const row of counts) {
    run = row.count ? run + 1 : 0
    longest = Math.max(run, longest)
  }
  return (
    <div className="page">
      <div className="line wrap">
        <h1>Analizler</h1>
        <div className="flex">
          <BranchFilter board={board} value={id} change={set} />
          <Select
            compact
            title="Analiz dönemi"
            value={String(period)}
            change={(v) => change(+v)}
            options={[
              { id: '7', title: 'Son 7 gün' },
              { id: '30', title: 'Son 30 gün' },
              { id: '365', title: 'Son 365 gün' },
              { id: '0', title: 'Özel tarih' },
            ]}
          />
        </div>
      </div>
      {custom && (
        <div className="flex wrap">
          <label>
            Başlangıç
            <input type="date" max={until} value={from} onChange={(e) => startAt(e.target.value)} />
          </label>
          <label>
            Bitiş
            <input type="date" min={from} max={today} value={until} onChange={(e) => endAt(e.target.value)} />
          </label>
          {!valid && <p role="alert">Bugüne kadar en fazla 366 gün seç. Şu an son 7 gün gösteriliyor.</p>}
        </div>
      )}
      <div className="stats">
        <div className="panel">
          <CircleCheck />
          Tamamlanan eylem<strong>{logs.length}</strong>
        </div>
        <div className="panel">
          <CalendarDays />
          Aktif gün
          <strong>
            {new Set(logs).size} / {n}
          </strong>
        </div>
        <div className="panel">
          <Flame />
          Güncel seri<strong>{streak(selected, today)} gün</strong>
        </div>
      </div>
      <section className="panel history">
        <div className="line">
          <h2>Günlük tamamlanan eylemler</h2>
          {logs.length > 0 && (
            <div className="report-tools">
              {' '}
              <button
                className="icon"
                title="CSV indir"
                aria-label="Günlük raporu indir (CSV)"
                onClick={() => {
                  downloadBlob(
                    new Blob(
                      [
                        '\uFEFFTarih,Tamamlanan eylem\n' +
                          counts.map((row) => row.day + ',' + row.count).join('\n'),
                      ],
                      { type: 'text/csv;charset=utf-8' },
                    ),
                    'mandala-up-' + end + '.csv',
                  )
                }}
              >
                <Download />
              </button>
              <button
                className="icon"
                title="Yazdır / PDF"
                aria-label="Raporu yazdır / PDF"
                onClick={() => window.print()}
              >
                <Printer />
              </button>
            </div>
          )}
        </div>
        {logs.length ? (
          <>
            {n <= 31 ? (
              <Chart n={n} today={end} items={selected} />
            ) : (
              <ActivityCalendar
                key={id + '-' + n + '-' + end}
                counts={counts}
                peak={best.count}
                monday={board.monday}
              />
            )}
            <dl className="report-metrics">
              <div>
                <dt>Önceki {n} gün</dt>
                <dd>{previous} eylem</dd>
              </div>
              <div>
                <dt>Günlük ortalama</dt>
                <dd>{(logs.length / n).toLocaleString('tr-TR', { maximumFractionDigits: 3 })}</dd>
              </div>
              <div>
                <dt>En uzun seri</dt>
                <dd>{longest} gün</dd>
              </div>
              <div>
                <dt>En aktif gün</dt>
                <dd>
                  {shortDate(best.day)} · {best.count}
                </dd>
              </div>
            </dl>
            <details>
              <summary>Günlük kayıtları göster</summary>
              {counts.map((row) => (
                <p key={row.day}>
                  {shortDate(row.day)} · {row.count} eylem
                </p>
              ))}
            </details>
          </>
        ) : (
          <>
            <p>Bu dönemde seçili hedefler için kayıt yok. Tamamladığın eylemleri burada görebilirsin.</p>
            <button className="text" onClick={goToday}>
              Bugüne git →
            </button>
          </>
        )}
      </section>
      <h2>Hedef ilerlemesi</h2>
      <p>
        Hedef dönemi boyunca beklenen ilerleme · {percent(timeline(board, today).expected)}. Gerçekleşen ·{' '}
        {percent(boardRatio(board))}. {timeline(board, today).pace}
      </p>
      <section className="panel analytics-board">
        <button onClick={() => open(board)}>
          {board.name}
          <strong>{percent(boardRatio(board))}</strong>
          <ChevronRight />
        </button>
        <div>
          {board.branches.map(
            (s, i) =>
              active(s) && (
                <button
                  className="filter-branch"
                  key={i}
                  aria-pressed={id === String(i)}
                  onClick={() => {
                    set(id === String(i) ? '' : String(i))
                    window.scrollTo(0, 0)
                  }}
                >
                  <div className="line">
                    <span>{s.name || 'Alt hedef ' + (i + 1)}</span>
                    {percent(branchRatio(s, board))}
                  </div>
                  <Progress ratio={branchRatio(s, board)} />
                </button>
              ),
          )}
        </div>
      </section>
      <details>
        <summary>İlerleme nasıl hesaplanır?</summary>
        <p>
          Her eylemin yüzdesi, tamamlanan gün sayısının hedeflenen gün sayısına oranıdır. Dolu eylemlerin
          ortalaması alt hedefi, dolu alt hedeflerin ortalaması pano ilerlemesini verir. Yüzdeler ana hedef
          dönemini kapsar. Aktivite grafiği, plan değişse de geçmiş kayıtlarını korur.
        </p>
      </details>
    </div>
  )
}

export const artwork = (id: Appearance) => '/' + id + '-260.webp'
export function ThemePicker({ value, pick }: { value: Appearance; pick: (id: Appearance) => void }) {
  return (
    <div className="themes">
      {themes.map((t) => (
        <button key={t.id} aria-pressed={value === t.id} onClick={() => pick(t.id)}>
          <i data-art={t.id} style={{ backgroundImage: 'url(' + artwork(t.id) + ')' }} />
          {t.name}
          {value === t.id && <Check aria-hidden />}
        </button>
      ))}
    </div>
  )
}
function zoneLabel(tz: string) {
  const cities: Record<string, string> = {
    'Europe/Istanbul': 'İstanbul',
    'Europe/London': 'Londra',
    'Europe/Berlin': 'Berlin',
    UTC: 'Evrensel saat',
  }
  try {
    const offset = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts()
      .find((p) => p.type === 'timeZoneName')
      ?.value.replace('GMT', 'UTC')
    return (cities[tz] ?? tz.split('/').at(-1)?.replaceAll('_', ' ')) + ' (' + offset + ')'
  } catch {
    return tz
  }
}
export function Settings({
  refreshDisplay,
  sync,
  profile,
  activeAppearance,
  close,
  save,
  manage,
  syncing,
  reminders,
  onRemindersSaved,
  onAvatarFile,
  isAuthenticated,
}: {
  refreshDisplay: () => void
  sync: () => void
  profile: Profile
  activeAppearance: Appearance
  close: () => void
  save: (p: Partial<Profile>, pickedTheme?: boolean) => void
  manage: () => void
  syncing: boolean
  reminders?: ReminderSettings
  onRemindersSaved?: (r: ReminderSettings) => void
  onAvatarFile?: (file: File) => Promise<{ path: string; url: string }>
  isAuthenticated?: boolean
}) {
  const { user } = useAuth()
  const [adminId, setAdminId] = useState<string>()
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let active = true
    void checkAdminAccess().then(({ access }) => {
      if (active) setAdminId(access === 'ok' ? userId : undefined)
    })
    return () => {
      active = false
    }
  }, [userId])
  const [syncInfo, info] = useState('')
  useEffect(() => {
    if (!user) return
    Promise.all([listOutbox(user.id), readSnapshot(user.id)])
      .then(([changes, snapshot]) => {
        info(
          'Bekleyen değişiklik · ' +
            changes.length +
            ' · Son eşitleme · ' +
            (snapshot?.last_sync_at ? new Date(snapshot.last_sync_at).toLocaleString('tr-TR') : 'Henüz yok'),
        )
      })
      .catch(() => info('Eşitleme durumu okunamadı.'))
  }, [user, syncing])
  const [name, editName] = useState(profile.name)
  const p = profile
  function finishName() {
    if (!name.trim()) return
    if (name.trim() !== profile.name) save({ name: name.trim() })
    setEditingName(false)
  }
  const [editingName, setEditingName] = useState(false)
  const [avatarMenu, setAvatarMenu] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const avatarWrapRef = useRef<HTMLDivElement>(null)
  const [section, change] = useState<'display' | 'datetime' | 'security' | 'reminders' | 'sync' | 'logout'>()
  useEffect(() => {
    if (!avatarMenu) return
    function onDown(e: MouseEvent) {
      if (!avatarWrapRef.current?.contains(e.target as Node)) setAvatarMenu(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setAvatarMenu(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [avatarMenu])
  const [err, error] = useState('')
  const [crop, selectImage] = useState<File>()
  const [uploading, setUploading] = useState(false)
  const detectedTz = browserTimezone()
  const tzList = Array.from(
    new Set([
      detectedTz,
      p.timezone || 'Europe/Istanbul',
      'Europe/Istanbul',
      'Europe/London',
      'Europe/Berlin',
      'America/New_York',
      'UTC',
    ]),
  )
  if (section === 'display')
    return (
      <Drawer
        title="Görünüm"
        close={close}
        footer={
          <>
            <button className="secondary" onClick={() => change(undefined)}>
              <ArrowLeft />
              Geri
            </button>
          </>
        }
      >
        <Preferences apply={refreshDisplay} close={close} />
        <h3>Animasyonlar</h3>
        <label className="toggle">
          <input type="checkbox" checked={p.motion} onChange={() => save({ motion: !p.motion })} />
          Geçiş animasyonları
        </label>
      </Drawer>
    )
  if (section === 'datetime')
    return (
      <Drawer
        title="Tarih ve saat"
        close={close}
        footer={
          <>
            <button className="secondary" onClick={() => change(undefined)}>
              <ArrowLeft />
              Geri
            </button>
          </>
        }
      >
        <Select
          title="Hafta başlangıcı"
          value={p.monday ? '1' : '0'}
          change={(id) => save({ monday: id === '1' })}
          options={[
            { id: '1', title: 'Pazartesi' },
            { id: '0', title: 'Pazar' },
          ]}
        />
        <Select
          title="Saat dilimi"
          value={p.timezone || detectedTz}
          change={(tz) => save({ timezone: tz })}
          options={tzList.map((tz) => ({ id: tz, title: zoneLabel(tz) }))}
        />
      </Drawer>
    )
  if (section === 'sync')
    return (
      <Drawer
        title="Bulut eşitleme"
        close={close}
        footer={
          <>
            <button className="secondary" onClick={() => change(undefined)}>
              <ArrowLeft />
              Geri
            </button>
            {user && (
              <button className="primary" disabled={syncing} onClick={sync}>
                {syncing ? 'Eşitleniyor…' : 'Şimdi eşitle'}
              </button>
            )}
          </>
        }
      >
        <h3>
          <Cloud />
          {isAuthenticated ? 'Bulut eşitleme' : 'Misafir modu'}
        </h3>
        <p>
          {isAuthenticated
            ? 'Verilerin hesabına eşitlenir. İnternet yokken yaptığın değişiklikler bağlantı gelince otomatik gönderilir.'
            : !hasBackend
              ? 'Değişikliklerin yalnızca bu tarayıcıya kaydedilir.'
              : 'Şu an misafir modundasın. Değişikliklerini kaydetmek için giriş yapman istenir.'}
        </p>
        {user && (
          <div>
            {syncInfo && <p>{syncInfo}</p>}
            <p>
              {user.app_metadata?.provider === 'google' ? 'Google' : 'E-posta'} · {user.email}
            </p>
            {user.created_at && <p>Üyelik · {new Date(user.created_at).toLocaleDateString('tr-TR')}</p>}
          </div>
        )}
      </Drawer>
    )
  if (section)
    return (
      <AccountPanel
        timezone={profile.timezone || detectedTz}
        section={section}
        back={() => change(undefined)}
        close={close}
        reminders={reminders}
        onRemindersSaved={onRemindersSaved}
      />
    )
  return (
    <Drawer title="Profil ve ayarlar" close={close}>
      <div className="profile-edit">
        <div className="avatar-edit" ref={avatarWrapRef}>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              if (file.size > 2097152 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
                error('En fazla 2 MB boyutunda PNG, JPG veya WebP seç.')
                return
              }
              e.target.value = ''
              error('')
              setAvatarMenu(false)
              selectImage(file)
            }}
          />
          <button
            type="button"
            className="avatar-btn"
            aria-label="Profil fotoğrafı"
            aria-expanded={p.avatar ? avatarMenu : undefined}
            data-busy={uploading || undefined}
            disabled={uploading || !!crop}
            onClick={() => {
              if (p.avatar) setAvatarMenu((open) => !open)
              else fileRef.current?.click()
            }}
          >
            <Avatar profile={p} />
            <span className="avatar-overlay" aria-hidden="true">
              {uploading ? '…' : <Camera />}
            </span>
          </button>
          {avatarMenu && p.avatar && !crop && (
            <div className="drop avatar-menu">
              <button
                type="button"
                onClick={() => {
                  setAvatarMenu(false)
                  fileRef.current?.click()
                }}
              >
                <Camera />
                Değiştir
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setAvatarMenu(false)
                  save({ avatar: '', avatarPath: '' })
                }}
              >
                <Trash2 />
                Kaldır
              </button>
            </div>
          )}
        </div>
        <div className={'pass name-field' + (editingName ? '' : ' locked')}>
          <label>
            Ad ve soyad
            <input
              ref={nameRef}
              value={editingName ? name : p.name}
              maxLength={42}
              readOnly={!editingName}
              tabIndex={editingName ? 0 : -1}
              onChange={(e) => editName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && editingName) finishName()
                if (e.key === 'Escape' && editingName) {
                  e.preventDefault()
                  e.stopPropagation()
                  editName(profile.name)
                  setEditingName(false)
                }
              }}
            />
          </label>
          <button
            type="button"
            className="icon"
            aria-label={editingName ? 'Adı kaydet' : 'Ad ve soyadı düzenle'}
            disabled={editingName && !name.trim()}
            onClick={() => {
              if (editingName) {
                finishName()
              } else {
                editName(profile.name)
                setEditingName(true)
                requestAnimationFrame(() => {
                  const el = nameRef.current
                  if (!el) return
                  el.focus()
                  el.setSelectionRange(el.value.length, el.value.length)
                })
              }
            }}
          >
            {editingName ? <Check /> : <PencilLine />}
          </button>
        </div>
      </div>
      {uploading && <p role="status">Fotoğraf yükleniyor…</p>}
      {crop && (
        <AvatarCrop
          key={crop.name + crop.lastModified}
          file={crop}
          cancel={() => selectImage(undefined)}
          apply={async (file) => {
            selectImage(undefined)
            if (onAvatarFile && isAuthenticated) {
              setUploading(true)
              error('')
              try {
                const res = await onAvatarFile(file)
                save({ avatar: res.url, avatarPath: res.path })
              } catch {
                error('Fotoğraf yüklenemedi.')
              } finally {
                setUploading(false)
              }
              return
            }
            const reader = new FileReader()
            reader.onload = () => {
              save({ avatar: String(reader.result) })
              error('')
            }
            reader.readAsDataURL(file)
          }}
        />
      )}
      {err && <p role="alert">{err}</p>}
      <div className="menu settings-links">
        {userId && adminId === userId && (
          <button onClick={() => location.assign('/admin')}>
            <ShieldCheck />
            Yönetim paneli
            <ChevronRight />
          </button>
        )}
        <button onClick={() => change('security')}>
          <UserRound />
          Hesap ve güvenlik
          <ChevronRight />
        </button>
        <button onClick={() => change('display')}>
          <SlidersHorizontal />
          Görünüm
          <ChevronRight />
        </button>
        <button onClick={() => change('datetime')}>
          <CalendarDays />
          Tarih ve saat
          <ChevronRight />
        </button>
        <button onClick={manage}>
          <LayoutGrid />
          Pano yönetimi
          <ChevronRight />
        </button>
        <button onClick={() => change('reminders')}>
          <Bell />
          Hatırlatmalar
          <ChevronRight />
        </button>
        <button onClick={() => change('sync')}>
          <Cloud />
          Bulut eşitleme
          <ChevronRight />
        </button>
      </div>
      <div>
        <h4>Tema</h4>
        <ThemePicker value={activeAppearance} pick={(appearance) => save({ appearance }, true)} />
      </div>
      {(isAuthenticated || !hasBackend) && (
        <button className="text danger" onClick={() => change('logout')}>
          <LogOut />
          Çıkış yap
        </button>
      )}
    </Drawer>
  )
}
export function Avatar({ profile }: { profile: Profile }) {
  return profile.avatar ? (
    <img className="avatar" src={profile.avatar} alt="" />
  ) : (
    <span className="avatar">{profile.name.slice(0, 1).toLocaleUpperCase('tr')}</span>
  )
}
