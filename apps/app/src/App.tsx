import { Confirmation } from './Confirmation'
import { useAppVisit } from './lib/visits'
import { brandName, dashboardPaths as paths, setupPath } from '@mandala/config'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesColumn,
  Grid3X3,
  House,
  Check,
  CircleAlert,
  Info,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  CalendarDays,
  CircleHelp,
  Contrast,
  Search,
  PencilLine,
  Trash2,
  X,
} from 'lucide-react'
import {
  scheduled,
  dateKey,
  format,
  due,
  tasks,
  toggle,
  canMark,
  precise,
  percent,
  branchRatio,
  boardRatio,
  migrate,
  upgrade,
  timeline,
  shortDate,
  validPeriod,
  validDate,
  active,
  actionRatio,
  type OldBoard,
  type Board,
  type Cell,
  type Data,
  type Profile,
  type Task,
} from './model'
import { themes } from '@mandala/content'
import { disableSystemTheme, preferences } from './Preferences'
import { usePlanner } from './planner'
import { Archives } from './Archives'
import { seed } from './templates'
import { FirstBoard, SamplePreview } from './FirstBoard'
import { Drawer, Mini, Progress, TaskRows, Activity } from './ui'
import { BoardView, CellEditor } from './BoardView'
import { Today, Analytics, Settings, Avatar, ThemePicker, Empty } from './Pages'
import Setup, { discardDraft, isDraft, readDraft } from './Setup'
import { downloadEvent } from './download'
import { claimPendingIntent, consumePendingIntent, useAuth } from './auth/AuthContext'
import {
  ActiveBoardChanged,
  createBoardRemote,
  deleteArchiveRemote,
  findImportableLocalBoard,
  loadCachedUserData,
  markLocalBoardImported,
  queueAndSyncBoardDelete,
  queueAndSyncBoardDiff,
  queueAndSyncProfile,
  restoreArchiveRemote,
  sessionProfile,
  syncWithServer,
  SyncConflict,
  uploadAvatarFile,
  type ReminderSettings,
} from './data/sync'

const currentRoute = () => {
  const raw = Number(new URLSearchParams(location.search).get('ornek') || 0)
  const sampleIndex = Number.isInteger(raw) && raw >= 1 && raw <= 3 ? raw - 1 : -1
  return {
    page: Math.max(
      0,
      paths.findIndex((path) => path === location.pathname),
    ),
    settingUp: location.pathname === setupPath,
    sample: sampleIndex >= 0,
    sampleIndex: sampleIndex >= 0 ? sampleIndex : 0,
  }
}
const pageIcons = [House, Grid3X3, CalendarDays, ChartNoAxesColumn]
const pages = ['Genel bakış', 'Panom', 'Bugün', 'Analizler']
const storageKey = 'mandala-v3'
function legacy(key = 'mandala-v1') {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function readableBoard(board: Board) {
  return (
    board &&
    validPeriod(board) &&
    typeof board.name === 'string' &&
    Array.isArray(board.branches) &&
    board.branches.length === 8 &&
    board.branches.every(
      (branch) =>
        typeof branch?.name === 'string' &&
        Array.isArray(branch.actions) &&
        branch.actions.length === 8 &&
        branch.actions.every(
          (action) =>
            typeof action?.name === 'string' &&
            Array.isArray(action.weekdays) &&
            Array.isArray(action.logs) &&
            action.logs.every(validDate),
        ),
    )
  )
}

function readGuest(): Data | string {
  const saved = legacy(storageKey)
  if (saved !== null) {
    try {
      const value: Data = JSON.parse(saved)
      if (
        typeof value?.profile?.name === 'string' &&
        (value.board === null || readableBoard(value.board)) &&
        (value.archives === undefined ||
          (Array.isArray(value.archives) && value.archives.every(readableBoard)))
      )
        return value
    } catch {
      // Never let the normal autosave replace a damaged local board.
    }
    return saved
  }
  try {
    const prior = legacy('mandala-v2')
    if (prior) return upgrade(JSON.parse(prior), dateKey())
    const previous = legacy()
    if (previous) return upgrade(migrate<OldBoard>(JSON.parse(previous)), dateKey())
  } catch {
    /* Unavailable storage is reported below. */
  }
  return seed(dateKey())
}

type Panel =
  | { kind: 'cell'; cell: Cell }
  | { kind: 'manage'; fromSettings?: boolean }
  | { kind: 'add-action' }
  | { kind: 'settings' | 'search' | 'help' | 'theme' | 'import' }

export default function App() {
  const { loading, user, hasBackend } = useAuth()
  if (loading) {
    let theme = 'ink'
    try {
      theme = localStorage.getItem('mandala-auth-theme') || 'ink'
    } catch {
      /* ignore */
    }
    return (
      <div className="app session-start" data-theme={theme} role="status">
        <img src="/mark.svg" alt={brandName} width={44} height={44} />
        Oturumun açılıyor…
      </div>
    )
  }
  return hasBackend ? <Workspace key={user?.id ?? 'guest'} /> : <LocalWorkspace />
}

function LocalWorkspace() {
  const [initial, setInitial] = useState(readGuest)
  const [error, setError] = useState('')
  if (typeof initial !== 'string') return <Workspace localData={initial} />
  function download(raw: string) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    link.download = 'mandala-up-kurtarma.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  return (
    <main className="app not-found" data-theme="ink">
      <h1>Bu cihazdaki pano okunamadı</h1>
      <p>
        Kaydın korundu. Dosyayı indirebilir veya bir kopyasını bu tarayıcıda saklayıp yeniden başlayabilirsin.
      </p>
      <button className="secondary" onClick={() => download(initial)}>
        Kaydı indir
      </button>
      <button
        className="primary"
        onClick={() => {
          try {
            if (localStorage.getItem(storageKey) !== initial) return location.reload()
            localStorage.setItem(storageKey + '-recovery-' + Date.now(), initial)
            setInitial(seed(dateKey()))
          } catch {
            setError('Kopya oluşturulamadı. Kaydın değiştirilmedi. Tarayıcıda yer açıp tekrar dene.')
          }
        }}
      >
        Kopyasını sakla ve yeniden başla
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  )
}

function Workspace({ localData }: { localData?: Data }) {
  const { hasBackend, user, goToLogin } = useAuth()
  const [data, set] = useState<Data>(() => {
    if (localData) return localData
    const profile: Profile = user
      ? sessionProfile(user)
      : {
          name: 'Misafir',
          avatar: '',
          monday: true,
          motion: true,
          appearance: 'ink',
        }
    return { profile, board: null }
  })
  const [accountState, setAccountState] = useState<'loading' | 'ready' | 'failed'>(user ? 'loading' : 'ready')
  const [attempt, retry] = useState(0)
  const [pendingDraft, setPendingDraft] = useState<Board | null>(null)
  const [reviewingDraft, setReviewingDraft] = useState(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [reminders, setReminders] = useState<ReminderSettings>({
    daily_enabled: true,
    daily_time: '09:00',
    weekly_summary: false,
  })
  const [importCandidate, setImportCandidate] = useState<Board | null>(null)
  const [today, setToday] = useState(dateKey)
  const [{ page, settingUp: setupRequested, sample, sampleIndex }, navigate] = useState(currentRoute)
  const [display, refreshDisplay] = useState(preferences)
  const [dark, matchDark] = useState(() => matchMedia('(prefers-color-scheme:dark)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme:dark)')
    const update = () => matchDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const [importing, setImporting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [panel, show] = useState<Panel | null>(null)
  const [focus, setFocus] = useState<number>()
  const [full, expand] = useState(false)
  const [ask, confirm] = useState<'board' | 'pending' | 'archive' | null>(null)
  const [query, search] = useState('')
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState<'success' | 'info' | 'error'>('success')
  function notify(text: string, type: typeof tone = 'success') {
    setMessage(text)
    setTone(type)
  }
  useEffect(() => {
    const onDownload = (event: Event) => {
      if ((event as CustomEvent<boolean>).detail) notify('İndirme başlatıldı.', 'info')
      else notify('Dosya hazırlanamadı. Tekrar dene.', 'error')
    }
    window.addEventListener(downloadEvent, onDownload)
    return () => window.removeEventListener(downloadEvent, onDownload)
  }, [])
  const [undo, remember] = useState<{ previous: Board; next: Board; redo: boolean } | null>(null)
  const [online, connection] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => connection(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  const [error, fail] = useState(false)
  const uid = user?.id

  const draftKey = 'mandala-draft-' + (uid ?? (hasBackend ? 'guest' : 'local'))
  const { board, profile } = data
  // Avatar uploads can finish after the settings drawer closes.
  const liveData = useRef(data)
  liveData.current = data
  const [replacement, allowReplacement] = useState(() => Boolean(history.state?.replacement))
  const freeStart = setupRequested && new URLSearchParams(location.search).get('basla') === '1'
  const openOverview = freeStart && !!user
  const redirectToBoard =
    setupRequested && !openOverview && accountState === 'ready' && !!board && !board.sample && !replacement
  const settingUp = setupRequested && !openOverview && !redirectToBoard
  useAppVisit(settingUp ? setupPath : paths[page])
  useEffect(() => {
    if (accountState !== 'ready' || (!freeStart && !redirectToBoard)) return
    const destination = openOverview ? paths[0] : redirectToBoard ? paths[1] : setupPath
    history.replaceState(null, '', destination)
    navigate(currentRoute())
    if (redirectToBoard)
      notify('Aktif bir panon zaten var. Yeni pano için Pano yönetimini kullanabilirsin.', 'info')
  }, [accountState, freeStart, openOverview, redirectToBoard])
  const started = useRef(false)
  useEffect(() => {
    if (started.current || accountState !== 'ready') return
    started.current = true
    const target = pages.indexOf(display.home)
    if (!setupRequested && target > 0 && board && location.pathname === '/' && !pendingDraft) {
      history.replaceState(null, '', paths[target])
      navigate(currentRoute())
    }
  }, [accountState])
  const firstBoard = !board
  const inspecting = firstBoard && sample && page === 1
  const title = settingUp ? 'Pano kurulumu' : inspecting ? 'Örnek pano' : pages[page]
  const items = tasks(board ? [board] : [])
  const nextBranch = board?.branches.findIndex((s) => !active(s)) ?? -1
  const branchCount = board?.branches.filter(active).length ?? 0
  const available = items.filter((t) => due(t.action, t.board, today))
  const planner = usePlanner(board?.id)
  const planned = available.filter((t) => scheduled(t.action))
  const quick = planned.length ? planned : available
  const period = board && timeline(board, today)
  const expired = board && today > board.end
  const archives = data.archives ?? []
  const archived = () => (board && !board.sample ? [board, ...archives] : archives)
  const done = quick.filter((t) => t.action.logs.includes(today))
  const pending = planned.filter((t) => !t.action.logs.includes(today)).length
  function close() {
    show(null)
    confirm(null)
  }

  function go(n: number, mode?: 'setup' | 'sample' | 'template' | 'back', index = 0) {
    const currentBoard = liveData.current.board
    const nextReplacement =
      mode === 'back'
        ? Boolean(history.state?.replacement) && !!currentBoard && !currentBoard.sample
        : mode === 'setup' && !!currentBoard && !currentBoard.sample
    allowReplacement(nextReplacement)
    const path = mode === 'setup' || mode === 'template' ? setupPath : paths[n]
    const url = path + (mode === 'sample' || mode === 'template' ? `?ornek=${index + 1}` : '')
    if (mode !== 'back' && location.pathname + location.search !== url)
      history.pushState(nextReplacement ? { replacement: true } : null, '', url)
    navigate(currentRoute())
    notify('')
    close()
    setFocus(undefined)
    expand(false)
    if (mode !== 'back') window.scrollTo(0, 0)
  }

  function start() {
    setReviewingDraft(false)
    go(0, 'setup')
  }

  function startReview() {
    setReviewingDraft(true)
    go(0, 'setup')
  }

  function clearThemeParam() {
    const params = new URLSearchParams(location.search)
    if (!params.has('tema')) return
    params.delete('tema')
    const nextSearch = params.toString()
    history.replaceState(null, '', location.pathname + (nextSearch ? '?' + nextSearch : '') + location.hash)
  }

  const guardHistory = useRef<(() => void) | null>(null)
  useEffect(() => {
    const back = () => {
      if (guardHistory.current) guardHistory.current()
      else go(0, 'back')
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  // Hydrate authenticated user from IndexedDB + Supabase, replay pending guest intent,
  // and check for legacy localStorage boards to offer import.
  useEffect(() => {
    if (!hasBackend || !uid) return
    let cancelled = false
    const claimed = claimPendingIntent(uid)
    let hasCachedBoard = false
    setAccountState('loading')
    ;(async () => {
      const cached = await loadCachedUserData(uid)
      if (!cancelled && cached) {
        hasCachedBoard = !!cached.data.board
        set(cached.data)
        setReminders(cached.reminderSettings)
      }

      if (cancelled) return
      if (claimed && !navigator.onLine) throw new Error('Pano kontrolü için internet bağlantısı gerekli.')
      const fresh = await syncWithServer(uid)
      if (cancelled) return
      if (!fresh) throw new Error('Pano bilgisi alınamadı.')
      fail(false)
      const serverHasBoard = Boolean(fresh.data.board)
      let currentData = fresh.data
      set(currentData)
      setReminders(fresh.reminderSettings)
      if (fresh.incomplete) notify('Bazı hesap bilgileri yüklenemedi. Lütfen tekrar dene.', 'error')
      else if (fresh.rejectedReasons.length > 0) notify(conflictMessage(fresh.rejectedReasons), 'error')

      // Replay any pending guest action stored before login / Google redirect
      const intent = consumePendingIntent(uid)
      const restoreKey = draftKey + '-restore'
      const savedDraft = readDraft(restoreKey)?.draft
      if (savedDraft?.id && savedDraft.id === currentData.board?.id) discardDraft(restoreKey)
      else if (savedDraft) setPendingDraft(savedDraft)
      if (intent?.kind === 'create_board' || intent?.kind === 'save_board') {
        if (!isDraft(intent.board)) {
          notify('Bekleyen taslak okunamadı. Panon korunuyor.', 'error')
          return
        }
        const guestId = intent.board.id
        const removeSubmittedDraft = () => {
          if (readDraft('mandala-draft-guest')?.draft.id === guestId) discardDraft('mandala-draft-guest')
        }
        if (guestId === currentData.board?.id) {
          removeSubmittedDraft()
          go(1)
          return
        }
        try {
          localStorage.setItem(
            restoreKey,
            JSON.stringify({ draft: intent.board, step: 5, template: -1, a: 0, b: 0 }),
          )
          removeSubmittedDraft()
        } catch {
          /* keep the guest copy */
        }
        if (serverHasBoard) {
          setPendingDraft(intent.board)
          go(1)
          notify('Hesabında zaten bir pano var. Yeni planın taslak olarak bekliyor.', 'info')
          return
        }
      }
      if (intent) {
        try {
          if (intent.kind === 'create_board' || intent.kind === 'save_board') {
            const created = await createBoardRemote(uid, intent.board as Board, false)
            if (cancelled) return
            const theme =
              intent.kind === 'create_board' ? themes.find((t) => t.id === intent.theme)?.id : undefined
            discardDraft(restoreKey)
            const updated = theme ? { ...currentData.profile, appearance: theme } : currentData.profile
            if (theme && disableSystemTheme()) refreshDisplay(preferences())
            set({ ...currentData, profile: updated, board: created })
            if (theme)
              queueAndSyncProfile(uid, updated, created)
                .then(() => fail(false))
                .catch(saveFailed)
            setPendingDraft(null)
            go(1)
            notify('Panon hesabına kaydedildi.')
          } else if (intent.kind === 'save_profile') {
            const nextProfile = intent.profile as Profile
            await queueAndSyncProfile(uid, nextProfile, currentData.board)
            currentData = {
              ...currentData,
              profile: nextProfile,
              board: currentData.board && { ...currentData.board, monday: nextProfile.monday },
            }
            set(currentData)
            notify('Ayarlar kaydedildi.')
          } else if (intent.kind === 'delete_board' && currentData.board?.id === intent.boardId) {
            await queueAndSyncBoardDelete(uid, intent.boardId, currentData.profile)
            currentData = { ...currentData, board: null }
            set(currentData)
            go(0)
            notify('Pano silindi.')
          }
        } catch (error) {
          if (cancelled) return
          if (intent.kind === 'create_board' || intent.kind === 'save_board') {
            setPendingDraft(intent.board as Board)
            if (error instanceof ActiveBoardChanged) {
              set({ ...currentData, board: error.current })
              go(1)
              notify('Aktif panon açıldı. Yeni planın taslak olarak bekliyor.', 'info')
              return
            }
            startReview()
          }
          notify('Bekleyen işlem tamamlanamadı. Lütfen tekrar dene.', 'error')
        }
        return
      }

      // Offer importing an older localStorage board if the user has no cloud board yet
      if (!serverHasBoard) {
        const localBoard = findImportableLocalBoard(uid)
        if (localBoard) {
          setImportCandidate(localBoard)
        }
      }
    })()
      .then(() => {
        if (!cancelled) setAccountState('ready')
      })
      .catch(() => {
        if (cancelled) return
        if (hasCachedBoard && !claimed) {
          setAccountState('ready')
          notify('Bağlantı kurulamadı. Son kaydedilen panon gösteriliyor.', 'error')
        } else setAccountState('failed')
      })

    return () => {
      cancelled = true
    }
  }, [hasBackend, uid, attempt])

  const syncRun = useRef(0)

  function conflictMessage(reasons: string[]) {
    return reasons.includes('stale')
      ? 'Çakışan değişiklikler için sunucudaki güncel kayıtlar gösteriliyor.'
      : 'Bazı değişiklikler kabul edilmedi. Sunucudaki kayıtlar geri yüklendi.'
  }

  function saveFailed(reason: unknown) {
    if (!(reason instanceof SyncConflict)) {
      notify('')
      fail(true)
    }
  }

  async function resync(reasons: string[] = [], quiet = false, retryConflict = true) {
    if (!uid || !navigator.onLine) {
      notify('Eşitleme için internet bağlantısı gerekiyor.', 'error')
      return
    }
    const initial = liveData.current
    const run = ++syncRun.current
    setSyncing(true)
    try {
      const fresh = await syncWithServer(uid)
      if (run !== syncRun.current) return
      if (!fresh) throw Error()
      if (liveData.current !== initial || fresh.pendingCount) {
        if (reasons.length || fresh.rejectedReasons.length) {
          if (retryConflict) void resync([...reasons, ...fresh.rejectedReasons], quiet, false)
          else fail(true)
        } else if (fresh.pendingCount) notify('Yeni değişikliklerin eşitlenmesi bekleniyor.', 'info')
        return
      }
      set(fresh.data)
      setReminders(fresh.reminderSettings)
      fail(false)
      const conflicts = [...reasons, ...fresh.rejectedReasons]
      if (fresh.incomplete) fail(true)
      else if (conflicts.length) {
        remember(null)
        close()
        notify(conflictMessage(conflicts), 'error')
      } else if (!quiet) notify('Değişiklikler eşitlendi.')
    } catch {
      if (run === syncRun.current) fail(true)
    } finally {
      if (run === syncRun.current) setSyncing(false)
    }
  }

  // Auto-sync offline outbox when browser comes back online
  useEffect(() => {
    if (!hasBackend || !uid || accountState === 'loading') return
    if (accountState === 'failed') {
      const reconnect = () => retry((n) => n + 1)
      window.addEventListener('online', reconnect)
      return () => window.removeEventListener('online', reconnect)
    }
    const onOnline = () => void resync()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && !panel && !settingUp && !syncing)
        void resync([], true)
    }
    document.addEventListener('visibilitychange', onVisible)
    const onConflict = (event: Event) => {
      const { userId, reasons } = (event as CustomEvent<{ userId: string; reasons: string[] }>).detail
      if (uid === userId) void resync(reasons)
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('mandala-conflict', onConflict)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('mandala-conflict', onConflict)
    }
  }, [hasBackend, uid, accountState, panel, settingUp, syncing])

  // Persist to localStorage only when running without backend
  useEffect(() => {
    if (hasBackend) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
      fail(false)
    } catch {
      fail(true)
    }
  }, [data, hasBackend])

  function saved(message: string) {
    fail(false)
    if (uid && !navigator.onLine) notify('Değişiklik eşitleme sırasında bekliyor.', 'info')
    else notify(message)
  }

  function saveBoard(b: Board, redo = false) {
    b.name = b.name.trim()
    if (hasBackend && !user) {
      goToLogin('Değişikliklerini kaydetmek için giriş yap veya hesap oluştur.', {
        kind: 'save_board',
        board: b,
      })
      return
    }
    const prevBoard = board
    if (panel?.kind === 'cell' && panel.cell.b !== undefined && panel.cell.a !== undefined)
      reportProgress(b, panel.cell.b)
    const nextBoard: Board = hasBackend ? { ...b, sample: undefined } : b
    if (prevBoard) remember({ previous: prevBoard, next: nextBoard, redo })
    set({ ...data, board: nextBoard })
    close()
    if (!panel || (panel.kind === 'cell' && panel.cell.a === undefined)) notify('Pano güncellendi')
    if (hasBackend && user) {
      if (!prevBoard || prevBoard.sample) {
        createBoardRemote(user.id, nextBoard, false)
          .then((created) => {
            fail(false)
            set((cur) => ({ ...cur, board: created }))
          })
          .catch(saveFailed)
      } else {
        queueAndSyncBoardDiff(user.id, prevBoard, nextBoard, profile)
          .then(() => fail(false))
          .catch(saveFailed)
      }
    }
  }

  function tick(t: Task, d = today) {
    if (!canMark(t.action, t.board, d, today)) return
    const b = structuredClone(t.board)
    toggle(b.branches[t.b].actions[t.a], b, d, today)
    saveBoard(b)
    if (!hasBackend || user) reportProgress(b, t.b)
  }

  function edit(t: Task) {
    show({ kind: 'cell', cell: { b: t.b, a: t.a } })
  }

  function openSearch() {
    search('')
    show({ kind: 'search' })
  }

  function manage() {
    close()
    show({ kind: 'manage' })
  }

  function openBlock(i: number) {
    go(1)
    setFocus(i)
  }

  function reportProgress(b: Board, i: number) {
    const branch = b.branches[i]
    notify(
      (branch.name || 'Alt hedef ' + (i + 1)) +
        ' ' +
        precise(branchRatio(branch, b)) +
        ' · ' +
        b.name +
        ' ' +
        precise(boardRatio(b)),
    )
  }

  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey()), 20000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(''), 5000)
    return () => clearTimeout(timer)
  }, [message])

  useEffect(() => {
    if (!error || uid) return
    const timer = setTimeout(() => fail(false), 8000)
    return () => clearTimeout(timer)
  }, [error, uid])

  useEffect(() => {
    document.title = title + ' · ' + brandName
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (importing) return
        if (e.defaultPrevented || document.querySelector('.drawer [aria-expanded=true]')) return
        if (panel) close()
        else if (focus !== undefined) setFocus(undefined)
        else if (inspecting && !full) go(0)
        else expand(false)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!panel && !settingUp && board) openSearch()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [panel, focus, title, settingUp, board, inspecting, full, importing])

  const matches = (name: string) =>
    name.toLocaleLowerCase('tr').includes(query.trim().toLocaleLowerCase('tr'))
  const results =
    panel?.kind === 'search' && board
      ? [
          { name: board.name, cell: {} as Cell },
          ...board.branches.flatMap((s, b) => [
            { name: s.name, cell: { b } as Cell },
            ...s.actions.map((t, a) => ({ name: t.name, cell: { b, a } as Cell })),
          ]),
        ].filter((r) => r.name && matches(r.name) && (query.trim() || r.cell.a === undefined))
      : []
  const themeParam = new URLSearchParams(location.search).get('tema')
  const chosenTheme = settingUp ? themes.find((t) => t.id === themeParam)?.id : undefined
  const appearance = chosenTheme ?? (display.system ? (dark ? 'night' : 'ink') : profile.appearance) ?? 'ink'
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) {
      const colors: Record<string, string> = {
        ink: '#f8f8f6',
        fuji: '#f7f6fb',
        forest: '#f5f8f6',
        sakura: '#fcf7f8',
        night: '#10151c',
        mono: '#000000',
      }
      meta.content = colors[appearance] ?? '#f8f8f6'
    }
    if (accountState !== 'ready' || (hasBackend && !user)) return
    try {
      localStorage.setItem('mandala-auth-theme', appearance)
    } catch {
      /* Optional device preference */
    }
  }, [appearance, accountState, hasBackend, user])
  const personal = board && !board.sample
  const guest = hasBackend && !user
  const ready = accountState === 'ready'

  return (
    <div
      className={'app' + (full ? ' fullscreen' : '') + (profile.motion ? '' : ' still')}
      data-large={display.large}
      data-compact={display.compact}
      data-cover={display.cover}
      data-offline={!online || undefined}
      data-theme={appearance}
    >
      <a className="skip-link" href="#icerik">
        İçeriğe geç
      </a>
      <header>
        <div className="mast">
          <button className="brand" onClick={() => go(0)} aria-label="Mandala Up ana sayfa">
            <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor">
              {Array.from({ length: 12 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="20"
                  cy="11"
                  rx="4.6"
                  ry="9.5"
                  transform={'rotate(' + i * 30 + ' 20 20)'}
                />
              ))}
            </svg>
            {brandName}
          </button>
          {!settingUp && !firstBoard && ready && (
            <nav aria-label="Ana menü">
              {pages.map((name, i) => {
                const Icon = pageIcons[i]
                return (
                  <button key={name} aria-current={page === i ? 'page' : undefined} onClick={() => go(i)}>
                    <Icon aria-hidden="true" />
                    {name}
                    {i === 2 && pending > 0 && <small>{pending}</small>}
                  </button>
                )
              })}
            </nav>
          )}
          <div className="tools">
            {board && !settingUp && (
              <button className="icon" title="Ara (Ctrl + K)" aria-label="Ara" onClick={openSearch}>
                <Search />
              </button>
            )}
            <button className="icon" title="Tema" aria-label="Tema" onClick={() => show({ kind: 'theme' })}>
              <Contrast />
            </button>
            <button
              className="icon"
              title="Nasıl çalışır?"
              aria-label="Nasıl çalışır?"
              onClick={() => show({ kind: 'help' })}
            >
              <CircleHelp />
            </button>
            {guest ? (
              !settingUp && (
                <button
                  className="secondary"
                  onClick={() => goToLogin('Hesabına giriş yap veya ücretsiz kayıt ol.')}
                >
                  Giriş yap
                </button>
              )
            ) : (
              <button
                className="profile"
                disabled={accountState === 'loading'}
                aria-label="Profil ve ayarlar"
                onClick={() => show({ kind: 'settings' })}
              >
                <Avatar profile={profile} />
                <ChevronDown />
              </button>
            )}
          </div>
        </div>
      </header>
      <main id="icerik">
        {!online && hasBackend && (
          <p role="status" className="offline">
            Çevrimdışısın. Bağlantı geri geldiğinde bekleyen değişiklikler eşitlenecek.
          </p>
        )}
        <div
          className={'content' + (!settingUp && page === 1 && (board || inspecting) ? ' board-content' : '')}
          key={settingUp ? (sample ? 'template' : 'setup') : page}
        >
          {ready && pendingDraft && !settingUp && (
            <section className="panel pending-plan" aria-label="Bekleyen plan">
              <div className="pending-plan-head">
                <div>
                  <span className="eyebrow">Taslak hazır</span>
                  <h2>Bekleyen plan · {pendingDraft.name}</h2>
                  <p>Mevcut panon korunuyor. Yeni planını inceleyebilir veya silebilirsin.</p>
                </div>
                <div className="pending-plan-actions">
                  <button className="primary" onClick={startReview}>
                    Planı incele <ArrowRight />
                  </button>
                  {ask !== 'pending' && (
                    <button className="secondary" onClick={() => confirm('pending')}>
                      Mevcut panomla devam et
                    </button>
                  )}
                </div>
              </div>
              {ask === 'pending' && (
                <Confirmation
                  title="Bekleyen plan silinsin mi?"
                  description="Mevcut panon ve ilerlemen korunacak. Bekleyen planı daha sonra geri alamazsın."
                  action="Bekleyen planı sil"
                  onCancel={() => confirm(null)}
                  onConfirm={() => {
                    setPendingDraft(null)
                    discardDraft(draftKey + '-restore')
                    confirm(null)
                  }}
                />
              )}
            </section>
          )}
          {!ready ? (
            <section className="hero">
              <h1>
                Merhaba, {profile.name.split(' ')[0]}
                <span>.</span>
              </h1>
              {accountState === 'loading' ? (
                <p role="status">Panon yükleniyor…</p>
              ) : (
                <>
                  <p role="alert">Panona ulaşamadık. Bağlantını kontrol edip tekrar dene.</p>
                  <button className="primary" onClick={() => retry((n) => n + 1)}>
                    Tekrar dene
                  </button>
                </>
              )}
            </section>
          ) : inspecting ? (
            <SamplePreview
              today={today}
              sampleIndex={sampleIndex}
              onSelectSample={(i) => go(1, 'sample', i)}
              focus={focus}
              setFocus={setFocus}
              full={full}
              toggleFull={() => expand(!full)}
              home={() => go(0)}
              selected={panel?.kind === 'cell' ? panel.cell : undefined}
              open={(cell) => show({ kind: 'cell', cell })}
              close={close}
              onUseTemplate={(i) => go(0, 'template', i)}
            />
          ) : settingUp ? (
            <Setup
              draftKey={reviewingDraft && pendingDraft ? draftKey + '-restore' : draftKey}
              current={board}
              guest={guest}
              saving={saving}
              initialDraft={reviewingDraft ? pendingDraft : null}
              initialTemplate={sample ? sampleIndex : -1}
              today={today}
              monday={profile.monday}
              onDiscardDraft={() => {
                if (reviewingDraft && pendingDraft) {
                  discardDraft(draftKey + '-restore')
                  setPendingDraft(null)
                  setReviewingDraft(false)
                }
              }}
              close={() => {
                if (reviewingDraft && pendingDraft) {
                  const saved = readDraft(draftKey + '-restore')
                  if (saved) setPendingDraft(saved.draft)
                }
                setReviewingDraft(false)
                go(0)
              }}
              create={async (b) => {
                if (hasBackend && !user) {
                  goToLogin(
                    'Panonu kaydetmek için ücretsiz hesap oluştur. Zaten bir hesabın varsa giriş yap.',
                    {
                      kind: 'create_board',
                      board: b,
                      theme: chosenTheme,
                    },
                  )
                  return
                }
                if (hasBackend && user) {
                  if (saving || savingRef.current) return
                  savingRef.current = true
                  setSaving(true)
                  try {
                    const created = await createBoardRemote(user.id, b, personal ? board.id : false)
                    discardDraft(reviewingDraft && pendingDraft ? draftKey + '-restore' : draftKey)
                    if (reviewingDraft) setPendingDraft(null)
                    setReviewingDraft(false)
                    setImportCandidate(null)
                    const updated = chosenTheme ? { ...profile, appearance: chosenTheme } : profile
                    if (chosenTheme && disableSystemTheme()) refreshDisplay(preferences())
                    set({ ...data, profile: updated, archives: archived(), board: created })
                    fail(false)
                    if (chosenTheme)
                      queueAndSyncProfile(user.id, updated, created)
                        .then(() => fail(false))
                        .catch(saveFailed)
                    go(1)
                    notify('Panon hazır. Düzenlemek için bir kare seç.')
                  } catch (error) {
                    if (error instanceof ActiveBoardChanged) {
                      set({ ...data, board: error.current })
                      setPendingDraft(b)
                      try {
                        localStorage.setItem(
                          draftKey + '-restore',
                          JSON.stringify({ draft: b, step: 5, template: -1, a: 0, b: 0 }),
                        )
                      } catch {
                        /* keep the setup draft */
                      }
                      setReviewingDraft(false)
                      go(error.current ? 1 : 0)
                      notify('Aktif pano değişti. Yeni planın taslak olarak bekliyor.', 'info')
                      return
                    }
                    notify('Pano oluşturulamadı. İnternet bağlantını kontrol et.', 'error')
                  } finally {
                    savingRef.current = false
                    setSaving(false)
                  }
                  return
                }
                const localData = {
                  ...data,
                  profile: chosenTheme ? { ...profile, appearance: chosenTheme } : profile,
                  archives: archived(),
                  board: b,
                }
                try {
                  localStorage.setItem(storageKey, JSON.stringify(localData))
                } catch {
                  notify('Pano kaydedilemedi. Tarayıcıdaki boş alanı kontrol edip tekrar dene.', 'error')
                  return
                }
                discardDraft(reviewingDraft && pendingDraft ? draftKey + '-restore' : draftKey)
                if (reviewingDraft) setPendingDraft(null)
                setReviewingDraft(false)
                if (chosenTheme && disableSystemTheme()) refreshDisplay(preferences())
                set(localData)
                go(1)
                notify('Panon hazır. Düzenlemek için bir kare seç.')
              }}
            />
          ) : (
            <>
              {(page === 0 || firstBoard) && (
                <>
                  <section className={firstBoard ? 'hero welcome' : 'hero'}>
                    <div>
                      <CalendarDays />
                      {format(today)}
                    </div>
                    <h1>
                      {guest ? 'Mandala Up’a hoş geldin' : 'Merhaba, ' + profile.name.split(' ')[0]}
                      <span>.</span>
                    </h1>
                    {!firstBoard && (
                      <>
                        <p>
                          {expired ? (
                            'Hedef süren doldu. Sonuçlarına göz at.'
                          ) : today < board.start ? (
                            'Hedefin ' + shortDate(board.start) + ' tarihinde başlıyor.'
                          ) : planned.length ? (
                            pending ? (
                              <>
                                Bugün tamamlanacak <b>{pending} eylemin</b> var.
                              </>
                            ) : (
                              'Bugünün planlı eylemlerini tamamladın.'
                            )
                          ) : available.length ? (
                            'Haftalık ve esnek eylemlerine göz at.'
                          ) : (
                            'Bugün için planlanmış eylemin yok.'
                          )}
                        </p>
                        <button
                          className="primary"
                          onClick={() => (expired ? manage() : personal ? go(2) : start())}
                        >
                          {expired ? 'Hedefi yönet' : personal ? 'Bugüne git' : 'Panonu kur'}
                          <ArrowRight />
                        </button>
                      </>
                    )}
                  </section>
                  {firstBoard && <FirstBoard today={today} start={start} inspect={() => go(1, 'sample')} />}
                  {firstBoard && importCandidate && (
                    <button className="text archive-link" onClick={() => show({ kind: 'import' })}>
                      Bu cihazdaki panoyu aktar <ChevronRight />
                    </button>
                  )}
                  {archives.length > 0 && (
                    <button className="text archive-link" onClick={manage}>
                      Arşivlenmiş panolar ({archives.length}) <ChevronRight />
                    </button>
                  )}
                  {board && period && (
                    <>
                      {expired && (
                        <section className="panel goal-result">
                          <div>
                            <span className="eyebrow">Dönem sonucu · {shortDate(board.end)}</span>
                            <h2>
                              {board.name} · {precise(boardRatio(board))}
                            </h2>
                            <p>
                              {items.reduce(
                                (n, t) =>
                                  n +
                                  t.action.logs.filter((day) => day >= board.start && day <= board.end)
                                    .length,
                                0,
                              )}{' '}
                              kayıt · {items.filter((t) => actionRatio(t.action, board) === 1).length}{' '}
                              tamamlanan eylem
                            </p>
                          </div>
                          <div className="flex wrap">
                            <button className="secondary" onClick={() => show({ kind: 'cell', cell: {} })}>
                              Süreyi uzat
                            </button>
                            {!board.sample &&
                              (ask === 'archive' ? (
                                <Confirmation
                                  title="Pano arşivlensin mi?"
                                  description="Panonu istediğin zaman Pano yönetiminden inceleyebilir, geri yükleyebilir veya kalıcı olarak silebilirsin."
                                  action="Arşive taşı"
                                  onCancel={() => confirm(null)}
                                  onConfirm={() => {
                                    confirm(null)
                                    set({ ...data, archives: archived(), board: null })
                                    if (uid) {
                                      notify('Pano arşivleniyor…', 'info')
                                      queueAndSyncBoardDelete(uid, board.id, profile, true)
                                        .then(() => saved('Pano arşivlendi.'))
                                        .catch(saveFailed)
                                    } else notify('Pano arşivlendi')
                                  }}
                                />
                              ) : (
                                <button className="secondary" onClick={() => confirm('archive')}>
                                  Arşivle
                                </button>
                              ))}
                            <button className="primary" onClick={start}>
                              Yeni hedefe başla
                            </button>
                          </div>
                        </section>
                      )}
                      <section className="overview panel">
                        <div className="overview-main">
                          <button className="open-card" aria-label="Hedef panosunu aç" onClick={() => go(1)}>
                            <Mini board={board} />
                          </button>
                          <div className="goal-summary">
                            <div className="goal-label">
                              <span className="eyebrow">Ana hedef</span>
                            </div>
                            <h2>{board.name || 'Ana hedefini belirle'}</h2>
                            <div className="line">
                              <span>Genel ilerleme</span>
                              <strong title={precise(boardRatio(board))}>{percent(boardRatio(board))}</strong>
                            </div>
                            <Progress ratio={boardRatio(board)} />
                            <div className="time-progress">
                              <div className="line">
                                <span>Geçen süre</span>
                                <strong>{percent(period.elapsed)}</strong>
                              </div>
                              <Progress ratio={period.elapsed} />
                              <button
                                className="time-label"
                                onClick={() => show({ kind: 'cell', cell: {} })}
                                title={shortDate(board.start) + ' – ' + shortDate(board.end)}
                              >
                                <CalendarDays /> {period.timing} <ChevronRight />
                              </button>
                              {period.pace && (
                                <span
                                  className="pace"
                                  title={'Bugüne kadar beklenen ilerleme · ' + precise(period.expected)}
                                >
                                  {period.pace}
                                </span>
                              )}
                            </div>
                            <div className="actions">
                              <button className="secondary" onClick={() => go(1)}>
                                Panoyu aç <ArrowUpRight />
                              </button>
                              <button className="icon" aria-label="Pano seçenekleri" onClick={manage}>
                                <Ellipsis />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="branches">
                          <div className="line">
                            <h2>Alt hedefler</h2>
                            <button className="text" onClick={() => go(1)}>
                              Düzenle <PencilLine />
                            </button>
                          </div>
                          <div className={'branch-grid' + (branchCount <= 3 ? ' sparse' : '')}>
                            {board.branches.map(
                              (s, i) =>
                                active(s) && (
                                  <button key={i} onClick={() => openBlock(i)}>
                                    <div className="line">
                                      <span>{s.name || 'Alt hedef ' + (i + 1)}</span>
                                      <small>{percent(branchRatio(s, board))}</small>
                                    </div>
                                    <Progress ratio={branchRatio(s, board)} />
                                  </button>
                                ),
                            )}
                          </div>
                          {nextBranch !== -1 && (
                            <div className="add-branch">
                              {branchCount < 3 && (
                                <p>
                                  {branchCount
                                    ? 'Eylemlerini düzenlemek için bir alt hedef seç.'
                                    : 'Ana hedefine ulaşmak için önce bir alt hedef ekle.'}
                                </p>
                              )}
                              <button
                                className="text"
                                onClick={() => show({ kind: 'cell', cell: { b: nextBranch } })}
                              >
                                + Alt hedef ekle
                              </button>
                            </div>
                          )}
                        </div>
                      </section>
                      <div className="bottom-grid">
                        <section className="panel quick">
                          <div className="line">
                            <h2>
                              {planned.length ? 'Bugünün eylemleri' : 'Haftalık ve esnek'}{' '}
                              <small className="pill">
                                {done.length}/{quick.length}
                              </small>
                            </h2>
                            <button className="text" onClick={() => go(2)}>
                              Tümünü gör <ArrowRight />
                            </button>
                          </div>
                          {board.branches.some((s) => s.name && s.actions.some((a) => !a.name)) &&
                            !expired && (
                              <button className="text" onClick={() => show({ kind: 'add-action' })}>
                                + Eylem ekle
                              </button>
                            )}
                          {quick.length ? (
                            <TaskRows
                              items={quick.slice(0, 5)}
                              day={today}
                              today={today}
                              tick={tick}
                              edit={edit}
                            />
                          ) : (
                            <>
                              <Empty text="Bugün için planlanmış eylem yok." />
                              <button className="text" onClick={() => go(1)}>
                                Panoyu aç <ChevronRight />
                              </button>
                            </>
                          )}
                        </section>
                        {items.some((t) => t.action.logs.length) ? (
                          <Activity items={items} today={today} open={() => go(3)} />
                        ) : (
                          <section className="panel">
                            <h2>Haftalık aktivite</h2>
                            <p>İlk eylemini tamamladığında grafiğin burada oluşacak.</p>
                            <button className="text" onClick={() => go(2)}>
                              Bugüne git <ArrowRight />
                            </button>
                          </section>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
              {board ? (
                <>
                  {page === 1 && (
                    <BoardView
                      key={display.view}
                      board={board}
                      focus={focus}
                      setFocus={setFocus}
                      full={full}
                      toggleFull={() => expand(!full)}
                      home={() => go(0)}
                      editing={panel?.kind === 'cell' ? panel.cell : undefined}
                      open={(cell) => show({ kind: 'cell', cell })}
                    />
                  )}
                  {page === 2 && (
                    <Today
                      openBoard={() => go(1)}
                      planner={planner}
                      key={today}
                      today={today}
                      board={board}
                      items={items}
                      monday={profile.monday}
                      edit={edit}
                      tick={tick}
                    />
                  )}
                  {page === 3 && (
                    <Analytics
                      goToday={() => go(2)}
                      today={today}
                      board={board}
                      items={items}
                      open={() => go(1)}
                    />
                  )}
                </>
              ) : null}
            </>
          )}
        </div>
      </main>
      {panel?.kind === 'add-action' && board && (
        <Drawer title="Eylem ekle" close={close}>
          <p>Eylemini hangi alt hedefe eklemek istiyorsun?</p>
          <div className="menu">
            {board.branches.map((branch, b) => {
              const a = branch.actions.findIndex((item) => !item.name)
              if (!branch.name || a < 0) return null
              return (
                <button key={b} onClick={() => show({ kind: 'cell', cell: { b, a } })}>
                  <span>
                    {branch.name}
                    <small>{branch.actions.filter((item) => !item.name).length} boş kare</small>
                  </span>
                  <ChevronRight />
                </button>
              )
            })}
          </div>
        </Drawer>
      )}
      {panel?.kind === 'cell' && board && (
        <CellEditor
          guardHistory={guardHistory}
          key={panel.cell.b + '-' + panel.cell.a}
          navigate={(cell) => show({ kind: 'cell', cell })}
          board={board}
          today={today}
          cell={panel.cell}
          monday={profile.monday}
          save={saveBoard}
          close={close}
        />
      )}
      {panel?.kind === 'settings' && (
        <Settings
          refreshDisplay={() => refreshDisplay(preferences())}
          profile={profile}
          activeAppearance={appearance}
          syncing={syncing}
          sync={() => {
            if (!syncing) void resync()
          }}
          manage={() => {
            close()
            show({ kind: 'manage', fromSettings: true })
          }}
          close={close}
          reminders={reminders}
          onRemindersSaved={setReminders}
          isAuthenticated={Boolean(user)}
          onAvatarFile={user ? (file) => uploadAvatarFile(user.id, file) : undefined}
          save={(patch, pickedTheme) => {
            const { board, profile } = liveData.current
            const p = { ...profile, ...patch }
            if (hasBackend && !user) {
              goToLogin('Profil ayarlarını kaydetmek için giriş yap.', {
                kind: 'save_profile',
                profile: p,
              })
              return
            }
            if (pickedTheme) {
              if (disableSystemTheme()) refreshDisplay(preferences())
              clearThemeParam()
            }
            set({ ...liveData.current, profile: p, board: board ? { ...board, monday: p.monday } : null })
            if (hasBackend && user) {
              queueAndSyncProfile(user.id, p, board)
                .then(() => saved('Ayarlar kaydedildi.'))
                .catch(saveFailed)
            } else notify('Ayarlar kaydedildi')
          }}
        />
      )}
      {panel?.kind === 'theme' && (
        <Drawer title="Tema" close={close}>
          <ThemePicker
            value={appearance}
            pick={(id) => {
              if (disableSystemTheme()) refreshDisplay(preferences())
              clearThemeParam()
              const nextProfile = { ...profile, appearance: id }
              set({ ...data, profile: nextProfile })
              if (hasBackend && user) {
                queueAndSyncProfile(user.id, nextProfile, board)
                  .then(() => fail(false))
                  .catch(saveFailed)
              }
            }}
          />
          <p>
            {user
              ? 'Tema tercihin hesabına kaydedilir.'
              : guest
                ? 'Bu temayı oturum açana kadar deneyebilirsin.'
                : 'Tema ve kapak görseli bu tarayıcıda hatırlanır.'}
          </p>
        </Drawer>
      )}
      {panel?.kind === 'manage' && (
        <Drawer
          title="Pano yönetimi"
          close={close}
          footer={
            panel.fromSettings ? (
              <button className="secondary" onClick={() => show({ kind: 'settings' })}>
                <ArrowLeft />
                Geri
              </button>
            ) : undefined
          }
        >
          <span className="eyebrow">Mevcut pano</span>
          <h2>{board?.name || 'Panon yok'}</h2>
          <p>
            Ücretsiz planda tek pano kullanabilirsin. Mevcut panonu düzenleyebilir veya yeni bir hedefle
            baştan kurabilirsin.
          </p>
          <div className="menu">
            {board && (
              <button onClick={() => show({ kind: 'cell', cell: {} })}>
                <PencilLine />
                Ana hedefi düzenle
              </button>
            )}
            <button onClick={start}>
              <ArrowRight />
              {board ? 'Panoyu yeniden kur' : 'Panonu kur'}
            </button>
            {board && ask !== 'board' && (
              <button className="danger" onClick={() => confirm('board')}>
                <Trash2 />
                Panoyu sil
              </button>
            )}
          </div>
          {ask === 'board' && board && (
            <Confirmation
              title="Pano silinsin mi?"
              description={
                '“' +
                board.name +
                '” panosu ve tüm ilerleme kayıtları kalıcı olarak silinecek. Bu işlem geri alınamaz.'
              }
              action="Evet, panoyu sil"
              onCancel={() => confirm(null)}
              onConfirm={() => {
                if (hasBackend && !user) {
                  goToLogin('Panoyu silmek için giriş yap.', {
                    kind: 'delete_board',
                    boardId: board.id,
                  })
                  return
                }
                const deletedId = board.id
                set({ ...data, board: null })
                go(0)
                const done = () => {
                  if (!uid || navigator.onLine) {
                    try {
                      localStorage.removeItem('mandala-days-' + deletedId)
                    } catch {
                      /* unavailable */
                    }
                  }
                  saved('Pano silindi.')
                }
                if (hasBackend && user && !board.sample) {
                  notify('Pano siliniyor…', 'info')
                  queueAndSyncBoardDelete(user.id, deletedId, profile).then(done).catch(saveFailed)
                } else done()
              }}
            />
          )}
          {archives.length > 0 && (
            <Archives
              archives={archives}
              hasActive={Boolean(board && !board.sample)}
              onRestore={async (target) => {
                if (hasBackend && user) {
                  if (!target.id) return
                  try {
                    notify('Arşiv geri yükleniyor…', 'info')
                    const res = await restoreArchiveRemote(user.id, target.id)
                    set({ ...liveData.current, board: res.board, archives: res.archives })
                    close()
                    go(1)
                    saved('Pano geri yüklendi.')
                  } catch (err) {
                    saveFailed(err)
                  }
                } else {
                  const nextArchives = [
                    ...(board && !board.sample ? [board] : []),
                    ...archives.filter((b) => b !== target && b.id !== target.id),
                  ]
                  set({ ...liveData.current, board: target, archives: nextArchives })
                  close()
                  go(1)
                  notify('Pano geri yüklendi.')
                }
              }}
              onDelete={async (target) => {
                if (hasBackend && user) {
                  if (!target.id) return
                  try {
                    notify('Arşiv siliniyor…', 'info')
                    await deleteArchiveRemote(user.id, target.id)
                    set({
                      ...liveData.current,
                      archives: (liveData.current.archives ?? []).filter((b) => b.id !== target.id),
                    })
                    saved('Arşiv silindi.')
                  } catch (err) {
                    saveFailed(err)
                  }
                } else {
                  set({
                    ...liveData.current,
                    archives: archives.filter((b) => b !== target && b.id !== target.id),
                  })
                  notify('Arşiv silindi.')
                }
              }}
            />
          )}
        </Drawer>
      )}
      {panel?.kind === 'import' && importCandidate && user && (
        <Drawer
          title="Yerel panonu aktar"
          close={() => {
            if (!importing) close()
          }}
          footer={
            <>
              <button
                className="secondary"
                disabled={importing}
                onClick={() => {
                  markLocalBoardImported(user.id)
                  setImportCandidate(null)
                  close()
                }}
              >
                Hayır, kalsın
              </button>
              <button
                className="primary"
                disabled={importing}
                onClick={async () => {
                  if (importing) return
                  setImporting(true)
                  try {
                    const created = await createBoardRemote(user.id, importCandidate, false)
                    markLocalBoardImported(user.id)
                    set({ ...data, board: created })
                    setImportCandidate(null)
                    close()
                    notify('Yerel panon hesabına aktarıldı.')
                  } catch {
                    notify('Aktarım başarısız oldu. Tekrar dene.', 'error')
                  } finally {
                    setImporting(false)
                  }
                }}
              >
                {importing ? 'Aktarılıyor…' : 'Hesabıma aktar'}
              </button>
            </>
          }
        >
          <p>
            Bu tarayıcıda daha önceden oluşturduğun <strong>{importCandidate.name}</strong> panosunu bulduk.
            Hesabına aktarmak ister misin?
          </p>
        </Drawer>
      )}
      {panel?.kind === 'search' && (
        <Drawer title="Panoda ara" close={close}>
          <input
            placeholder="Alt hedef veya eylem ara…"
            aria-label="Arama"
            ref={(el) => {
              if (el) requestAnimationFrame(() => el.focus())
            }}
            value={query}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                e.preventDefault()
                const first = e.currentTarget.nextElementSibling?.querySelector('button')
                if (e.key === 'Enter') first?.click()
                else first?.focus()
              }
            }}
            onChange={(e) => search(e.target.value)}
          />
          <div
            className="menu"
            onKeyDown={(e) => {
              if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
              e.preventDefault()
              const target = e.target as HTMLButtonElement
              const next =
                e.key === 'ArrowUp'
                  ? (target.previousElementSibling ?? e.currentTarget.previousElementSibling)
                  : target.nextElementSibling
              if (next instanceof HTMLElement) next.focus()
            }}
          >
            {results.map((r) => (
              <button
                key={r.cell.b + '-' + r.cell.a}
                onClick={() => {
                  go(1)
                  if (r.cell.b !== undefined) setFocus(r.cell.b)
                  show({ kind: 'cell', cell: r.cell })
                }}
              >
                <span>
                  {r.name}
                  <small>
                    {r.cell.b === undefined
                      ? 'Ana hedef'
                      : r.cell.a === undefined
                        ? 'Alt hedef'
                        : board?.branches[r.cell.b].name + ' · Eylem'}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          {!results.length && (
            <>
              <p>Sonuç bulunamadı.</p>
              <button className="text" onClick={() => search('')}>
                Aramayı temizle
              </button>
            </>
          )}
        </Drawer>
      )}
      {panel?.kind === 'help' && (
        <Drawer
          title="Mandala Up nasıl çalışır?"
          close={close}
          footer={
            <button className="primary" onClick={settingUp ? close : personal ? () => go(1) : start}>
              {settingUp ? 'Kuruluma dön' : personal ? 'Panoyu aç' : 'Panonu kur'}
              <ArrowRight />
            </button>
          }
        >
          <ol className="method">
            {[
              [
                'Hedefini ve süreni belirle',
                'Panonun merkezine ölçülebilir bir hedef yaz. Örneğin, altı ayda 12 kitap bitirmek.',
              ],
              [
                'Alt hedeflere ayır',
                'Merkezin çevresine en fazla 8 alt hedef ekle. Birine dokunarak o bölüme yaklaş.',
              ],
              [
                'Eylemlerini takip et',
                'Her alt hedefe en fazla 8 eylem ekle. Bugün ekranında veya takvimde işaretledikçe ilerlemen güncellenir. Boş kareler hesaba katılmaz.',
              ],
            ].map(([heading, text]) => (
              <li key={heading}>
                <div className="method-grid" aria-hidden="true">
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
                <div>
                  <h3>{heading}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <section className="shortcuts">
            <h3>Klavye kısayolları</h3>
            {board && !settingUp && (
              <div>
                Panoda ara <kbd>Ctrl / ⌘ + K</kbd>
              </div>
            )}
            <div>
              Paneli kapat <kbd>Esc</kbd>
            </div>
          </section>
        </Drawer>
      )}
      {error ? (
        <div className="toast" role="alert">
          <CircleAlert aria-hidden="true" />
          <span>{uid ? 'Eşitleme tamamlanamadı.' : 'Değişiklikler bu cihazda kaydedilemedi.'}</span>
          {uid && online && (
            <button disabled={syncing} onClick={() => void resync()}>
              {syncing ? 'Eşitleniyor…' : 'Tekrar dene'}
            </button>
          )}
          <button aria-label="Kapat" onClick={() => fail(false)}>
            <X />
          </button>
        </div>
      ) : (
        message && (
          <div className="toast" role={tone === 'error' ? 'alert' : 'status'} data-tone={tone}>
            {tone === 'error' ? <CircleAlert /> : tone === 'info' ? <Info /> : <Check />}
            <span>{message}</span>
            {tone === 'success' && undo && undo.next === board && (
              <button
                onClick={() => {
                  saveBoard(undo.previous, !undo.redo)
                  notify(undo.redo ? 'Değişiklik yeniden uygulandı' : 'Değişiklik geri alındı')
                }}
              >
                {undo.redo ? 'Yinele' : 'Geri al'}
              </button>
            )}
            <button aria-label="Kapat" onClick={() => notify('')}>
              <X />
            </button>
          </div>
        )
      )}
    </div>
  )
}
