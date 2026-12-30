import { hasBackend } from './lib/supabase'
import { themes } from '@mandala/content'
import ink from '@mandala/ui/assets/ink.png?url'
import { useState } from 'react'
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

export function Today({
  today,
  board,
  items,
  monday,
  tick,
  edit,
}: SummaryProps & { monday: boolean; tick: (t: Task, d: string) => void; edit: (t: Task) => void }) {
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
              onClick={() => set(key)}
              className={key === today ? 'today' : ''}
              aria-pressed={key === date}
            >
              <span>{dayNames[d]}</span>
              {asDate(key).getDate()}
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
        {shown.length ? (
          <TaskRows items={shown} day={date} today={today} tick={(t) => tick(t, date)} edit={edit} />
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
        { name: 'Esnek eylemler', group: flexible, hint: 'Hedef süresi içinde istediğin günlerde tamamla.' },
      ].map(
        ({ name, group, hint }) =>
          group.length > 0 && (
            <section className="panel daily" key={name}>
              <h2>
                {name} <small className="pill">{group.length}</small>
              </h2>
              <p>{hint}</p>
              <TaskRows items={group} day={date} today={today} tick={(t) => tick(t, date)} edit={edit} />
            </section>
          ),
      )}
    </div>
  )
}

export function Analytics({ today, board, items, open }: SummaryProps & { open: (b: Board) => void }) {
  const [id, set] = useState('')
  const [n, change] = useState(7)
  const selected = items.filter((t) => !id || String(t.b) === id)
  const logs = selected.flatMap((t) => t.action.logs).filter((k) => k >= shift(today, 1 - n) && k <= today)
  return (
    <div className="page">
      <div className="line wrap">
        <h1>İlerleme özeti</h1>
        <div className="flex">
          <BranchFilter board={board} value={id} change={set} />
          <Select
            compact
            title="Analiz dönemi"
            value={String(n)}
            change={(v) => change(+v)}
            options={[
              { id: '7', title: 'Son 7 gün' },
              { id: '30', title: 'Son 30 gün' },
            ]}
          />
        </div>
      </div>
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
        <Chart n={n} today={today} items={selected} />
      </section>
      <h2>Hedef ilerlemesi</h2>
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
      <p>
        Her eylemin yüzdesi, tamamlanan gün sayısının hedeflenen gün sayısına oranıdır. Dolu eylemlerin
        ortalaması alt hedefi, dolu alt hedeflerin ortalaması pano ilerlemesini verir. Yüzdeler ana hedef
        dönemini kapsar. Aktivite grafiği, plan değişse de geçmiş kayıtlarını korur.
      </p>
    </div>
  )
}

export const artwork = (id: Appearance) =>
  id === 'ink' ? ink : '/' + id + (['forest', 'sakura'].includes(id) ? '.jpg' : '.png')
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
  const [p, set] = useState(profile)
  const [section, change] = useState<'security' | 'reminders' | 'logout'>()
  const [err, error] = useState('')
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
          disabled={!p.name.trim() || uploading}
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
        </label>
        {p.avatar && (
          <button className="text" onClick={() => set({ ...p, avatar: '', avatarPath: '' })}>
            Kaldır
          </button>
        )}
      </div>
      {err && <p className="danger">{err}</p>}
      <label>
        Ad ve soyad
        <input value={p.name} maxLength={42} onChange={(e) => set({ ...p, name: e.target.value })} />
      </label>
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
