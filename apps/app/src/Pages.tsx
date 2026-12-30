import { hasBackend } from './lib/supabase'
import { themes } from '@mandala/content'
import { AvatarCrop } from './AvatarCrop'
import { Preferences } from './Preferences'
import { listOutbox, readSnapshot } from './data/idb'
import { useAuth } from './auth/AuthContext'
import { useState, useEffect } from 'react'
import { AccountPanel } from './Account'
import { browserTimezone, type ReminderSettings } from './data/sync'
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Flame,
  Target,
  CircleCheck,
  Check,
  LogOut,
  UserRound,
  Bell,
} from 'lucide-react'
import {
  daysBetween,
  validDate,
  timeline,
  type Board,
  type Profile,
  type Task,
  shift,
  format,
  due,
  streak,
  boardRatio,
  percent,
  type Appearance,
  scheduled,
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

function calendarFile(t: Task, day: string, hour: string) {
  const start = day.replaceAll('-', '') + (hour ? 'T' + hour.replace(':', '') + '00' : '')
  const name = t.action.name
    .replace(/\\/g, '\\\\')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[,;]/g, (x) => '\\' + x)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mandala//Hedefler//TR',
    'BEGIN:VEVENT',
    'UID:' + t.board.id + '-' + t.b + '-' + t.a + '-' + day + '@mandala',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    (hour ? 'DTSTART:' : 'DTSTART;VALUE=DATE:') + start,
    'SUMMARY:' + name,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
  link.download = 'mandala-' + day + '.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
import type { Planner } from './planner'
export function Today({
  planner,
  today,
  board,
  items,
  monday,
  tick,
  edit,
}: SummaryProps & {
  planner: Planner
  monday: boolean
  tick: (t: Task, d: string) => void
  edit: (t: Task) => void
}) {
  const [date, set] = useState(today)
  const [id, change] = useState('')
  const [hide, setHide] = useState(false)
  const eligible = items.filter((t) => (!id || String(t.b) === id) && due(t.action, board, date))
  const planned = planner.order(eligible, date)
  const deferred = eligible.filter((t) => planner.choice(t, date) === 'skip')
  const [options, selectTask] = useState<Task>()
  const [alarmMessage, tell] = useState('')
  const controls = (t: Task) => (
    <button
      className="icon day-options"
      aria-label={t.action.name + ' için planlama'}
      onClick={() => {
        tell('')
        selectTask(t)
      }}
    >
      {planner.time(t, date) || (planner.choice(t, date) === 'pin' ? '★' : '•••')}
    </button>
  )
  const tomorrow = shift(date, 1)
  const done = planned.filter((t) => t.action.logs.includes(date)).length
  const show = (t: Task) => !hide || !t.action.logs.includes(date)
  const shown = planned.filter(show)
  const weekly = eligible.filter(
    (t) => t.action.mode === 'weekly' && planner.choice(t, date) === 'normal' && show(t),
  )
  const flexible = eligible.filter(
    (t) => ['once', 'count'].includes(t.action.mode) && planner.choice(t, date) === 'normal' && show(t),
  )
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
          <TaskRows
            extras={controls}
            items={shown}
            day={date}
            today={today}
            tick={(t) => tick(t, date)}
            edit={edit}
          />
        ) : (
          <p>
            {planned.length ? 'Günün planlı eylemleri tamamlandı.' : 'Seçilen gün için sabit bir eylem yok.'}
          </p>
        )}
      </div>
      {[
        {
          name: date === today ? 'Bu hafta' : 'Seçili hafta',
          group: weekly,
          hint: 'Haftalık sayıya ulaşana kadar günlerini sen seç.',
        },
        {
          name: 'Bu gün için atlananlar',
          group: deferred,
          hint: 'Atlamak, eylemi tamamlanmış olarak işaretlemez.',
        },
        { name: 'Esnek eylemler', group: flexible, hint: 'Hedef süresi içinde istediğin günlerde tamamla.' },
      ].map(
        ({ name, group, hint }) =>
          group.length > 0 && (
            <details
              className="panel daily"
              key={name + date + id}
              open={group === weekly || group.length <= 5}
            >
              <summary>
                {name} <small className="pill">{group.length}</small>
              </summary>
              <p>{hint}</p>
              {board.branches.map((s, b) => {
                const rows = group.filter((t) => t.b === b)
                if (!rows.length) return null
                const list = (
                  <TaskRows
                    extras={controls}
                    items={rows}
                    day={date}
                    today={today}
                    tick={(t) => tick(t, date)}
                    edit={edit}
                  />
                )
                return group.length > 5 ? (
                  <details key={b}>
                    <summary>
                      {s.name} · {rows.length}
                    </summary>
                    {list}
                  </details>
                ) : (
                  <div key={b}>{list}</div>
                )
              })}
            </details>
          ),
      )}
      <details className="panel daily">
        <summary>Günün notu</summary>
        <p>Notların ve güne özel sıralaman yalnızca bu tarayıcıda saklanır.</p>
        <textarea
          aria-label="Günün notu"
          value={planner.at(date).note}
          maxLength={1500}
          onChange={(e) => planner.note(date, e.target.value)}
          placeholder="Bugün ne iyi gitti?"
        />
      </details>
      {planner.failed && <p role="alert">Günlük tercihler bu cihaza kaydedilemedi.</p>}
      {options && (
        <Drawer title={options.action.name} close={() => selectTask(undefined)}>
          <p>
            {shortDate(date)} · Bu değişiklikler sadece bu tarayıcıdaki günlük listeyi etkiler. Hedefin tekrar
            planı korunur.
          </p>
          <details>
            <summary>Saat ve hatırlatma</summary>
            <label>
              Yerel saat
              <input
                type="time"
                value={planner.time(options, date)}
                onChange={(e) => planner.alarm(options, date, e.target.value)}
              />
            </label>
            <p>
              Bildirimler yalnızca Mandala bu cihazda açıkken ve izin verildiğinde çalışır. Tamamlanan veya
              atlanan eylemler için bildirim gösterilmez.
            </p>
            <div className="menu">
              <button
                onClick={async () => {
                  try {
                    if (!('Notification' in window)) throw Error()
                    if ((await Notification.requestPermission()) !== 'granted') {
                      tell('Tarayıcında bildirim izni kapalı.')
                      return
                    }
                    if (navigator.serviceWorker?.controller)
                      await (
                        await navigator.serviceWorker.ready
                      ).showNotification('Mandala', { body: 'Hatırlatıcılar açık.' })
                    else new Notification('Mandala', { body: 'Hatırlatıcılar açık.' })
                    tell('Bildirim izni açık. Deneme bildirimi gönderildi.')
                  } catch {
                    tell('Bu tarayıcıda bildirim kullanılamıyor. Takvim dosyasını indirebilirsin.')
                  }
                }}
              >
                Bildirimleri aç ve test et
              </button>
              <button onClick={() => planner.alarm(options, date, '')}>Saati kaldır</button>
              <button onClick={() => calendarFile(options, date, planner.time(options, date))}>
                Takvime aktar (.ics)
              </button>
            </div>
            {alarmMessage && <p role="status">{alarmMessage}</p>}
          </details>
          <div className="menu">
            <button
              onClick={() => {
                planner.mark(options, date, 'pin')
                selectTask(undefined)
              }}
            >
              {scheduled(options.action) ? 'Öncelikli yap' : 'Günün planına ekle'}
            </button>
            {!options.action.logs.includes(date) && (
              <>
                <button
                  onClick={() => {
                    planner.mark(options, date, 'skip')
                    selectTask(undefined)
                  }}
                >
                  Bu günü atla
                </button>
                {due(options.action, board, tomorrow) && !options.action.logs.includes(tomorrow) && (
                  <button
                    onClick={() => {
                      planner.mark(options, date, 'later')
                      selectTask(undefined)
                    }}
                  >
                    Ertesi güne ertele
                  </button>
                )}
              </>
            )}
            <button
              onClick={() => {
                planner.mark(options, date, 'normal')
                selectTask(undefined)
              }}
            >
              Varsayılan plana dön
            </button>
            <button
              onClick={() => {
                selectTask(undefined)
                edit(options)
              }}
            >
              Eylemi düzenle
            </button>
          </div>
        </Drawer>
      )}
    </div>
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
        <h1>İlerleme özeti</h1>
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
        <h2>Günlük tamamlanan eylemler</h2>
        {logs.length ? (
          <>
            {n <= 31 ? (
              <Chart n={n} today={end} items={selected} />
            ) : (
              <div className="heatmap" aria-label="Aktivite takvimi">
                {counts.map((row) => (
                  <span
                    key={row.day}
                    title={shortDate(row.day) + ' · ' + row.count}
                    style={{ opacity: 0.12 + (0.88 * row.count) / best.count }}
                  />
                ))}
              </div>
            )}
            <p>
              Önceki {n} gün · {previous} eylem. Günlük ortalama ·{' '}
              {(logs.length / n).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}. En uzun seri ·{' '}
              {longest} gün.
            </p>
            <button
              className="text"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob(
                    [
                      '\uFEFFTarih,Tamamlanan eylem\n' +
                        counts.map((row) => row.day + ',' + row.count).join('\n'),
                    ],
                    { type: 'text/csv;charset=utf-8' },
                  ),
                )
                const a = document.createElement('a')
                a.href = url
                a.download = 'mandala-' + end + '.csv'
                a.click()
                setTimeout(() => URL.revokeObjectURL(url), 2000)
              }}
            >
              Günlük raporu indir (CSV)
            </button>
            <p>
              En aktif gün · {shortDate(best.day)} ({best.count} eylem)
            </p>
            <details>
              <summary>Günlük kayıtları göster</summary>
              {counts.map((row) => (
                <p key={row.day}>
                  {shortDate(row.day)} · {row.count} eylem
                </p>
              ))}
            </details>
            <button className="text" onClick={() => window.print()}>
              Raporu yazdır / PDF
            </button>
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
              active(s) &&
              (!id || id === String(i)) && (
                <div key={i}>
                  <div className="line">
                    <span>{s.name || 'Alt hedef ' + (i + 1)}</span>
                    {percent(branchRatio(s, board))}
                  </div>
                  <Progress ratio={branchRatio(s, board)} />
                </div>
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
export function Settings({
  refreshDisplay,
  sync,
  profile,
  close,
  save,
  manage,
  preview,
  reminders,
  onRemindersSaved,
  onAvatarFile,
  isAuthenticated,
}: {
  refreshDisplay: () => void
  sync: () => void
  profile: Profile
  close: () => void
  save: (p: Profile) => void
  manage: () => void
  preview: (id: Appearance) => void
  reminders?: ReminderSettings
  onRemindersSaved?: (r: ReminderSettings) => void
  onAvatarFile?: (file: File) => Promise<{ path: string; url: string }>
  isAuthenticated?: boolean
}) {
  const { user } = useAuth()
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
  }, [user])
  const [p, set] = useState(profile)
  const [section, change] = useState<'security' | 'reminders' | 'logout'>()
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
    <Drawer
      title="Profil ve ayarlar"
      close={close}
      footer={
        <button
          disabled={!p.name.trim() || uploading || !!crop}
          className="primary"
          onClick={() => save({ ...p, name: p.name.trim() })}
        >
          Değişiklikleri kaydet
        </button>
      }
    >
      <div className="profile-edit">
        <Avatar profile={p} />
        <label className="secondary">
          {uploading ? 'Yükleniyor…' : 'Fotoğraf seç'}
          <input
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
              selectImage(file)
            }}
          />
        </label>
        {p.avatar && !crop && (
          <button className="text" onClick={() => set({ ...p, avatar: '', avatarPath: '' })}>
            Kaldır
          </button>
        )}
      </div>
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
                set((cur) => ({ ...cur, avatar: res.url, avatarPath: res.path }))
              } catch {
                error('Fotoğraf yüklenemedi.')
              } finally {
                setUploading(false)
              }
              return
            }
            const reader = new FileReader()
            reader.onload = () => {
              set((cur) => ({ ...cur, avatar: String(reader.result) }))
              error('')
            }
            reader.readAsDataURL(file)
          }}
        />
      )}
      {err && <p className="danger">{err}</p>}
      <label>
        Ad ve soyad
        <input value={p.name} maxLength={42} onChange={(e) => set({ ...p, name: e.target.value })} />
      </label>
      <Preferences apply={refreshDisplay} />
      <div className="menu settings-links">
        <button onClick={() => change('security')}>
          <UserRound />
          Hesap ve güvenlik
          <ChevronRight />
        </button>
        <button onClick={() => change('reminders')}>
          <Bell />
          Hatırlatmalar
          <ChevronRight />
        </button>
      </div>
      <div>
        <h4>Tema</h4>
        <ThemePicker
          value={p.appearance ?? 'ink'}
          pick={(appearance) => {
            set({ ...p, appearance })
            preview(appearance)
          }}
        />
      </div>
      <Select
        title="Hafta başlangıcı"
        value={p.monday ? '1' : '0'}
        change={(id) => set({ ...p, monday: id === '1' })}
        options={[
          { id: '1', title: 'Pazartesi' },
          { id: '0', title: 'Pazar' },
        ]}
      />
      <Select
        title="Saat dilimi"
        value={p.timezone || detectedTz}
        change={(tz) => set({ ...p, timezone: tz })}
        options={tzList.map((tz) => ({ id: tz, title: tz }))}
      />
      <label className="toggle">
        <input type="checkbox" checked={p.motion} onChange={() => set({ ...p, motion: !p.motion })} />
        Geçiş animasyonları
      </label>
      <div>
        <h4>{isAuthenticated ? 'Bulut ve çevrimdışı senkron' : 'Misafir modu'}</h4>
        <p>
          {isAuthenticated
            ? 'Verilerin hesabına güvenle senkronlanır. İnternet yokken yaptığın değişiklikler bağlantı gelince otomatik gönderilir.'
            : !hasBackend
              ? 'Değişikliklerin yalnızca bu tarayıcıya kaydedilir.'
              : 'Şu an misafir modundasın. Değişikliklerini kaydetmek için giriş yapman istenir.'}
        </p>
      </div>
      {user && (
        <div>
          <p>{syncInfo}</p>
          <p>
            {user.app_metadata?.provider === 'google' ? 'Google' : 'E-posta'} · {user.email}
          </p>
          {user.created_at && <p>Üyelik · {new Date(user.created_at).toLocaleDateString('tr-TR')}</p>}
          <button className="text" onClick={sync}>
            Şimdi eşitle
          </button>
        </div>
      )}
      <button className="secondary" onClick={manage}>
        Pano yönetimi
      </button>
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
