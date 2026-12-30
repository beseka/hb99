import { dashboardPaths as paths, setupPath } from '@mandala/config'
import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  CalendarDays,
  CircleHelp,
  Contrast,
  Search,
  Download,
  PencilLine,
  Trash2,
  X,
} from 'lucide-react'
import {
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
  scheduled,
  active,
  actionRatio,
  type OldBoard,
  blank,
  type Board,
  type Cell,
  type Data,
  type Profile,
  type Task,
  type Appearance,
} from './model'
import { seed } from './templates'
import { Drawer, Mini, Progress, TaskRows, Activity } from './ui'
import { BoardView, CellEditor } from './BoardView'
import { Today, Analytics, Settings, Avatar, ThemePicker, Empty } from './Pages'
import Setup, { download } from './Setup'
import { consumePendingIntent, useAuth } from './auth/AuthContext'
import { AuthDialog } from './auth/AuthDialog'
import {
  createBoardRemote,
  findImportableLocalBoard,
  loadCachedUserData,
  markLocalBoardImported,
  queueAndSyncBoardDelete,
  queueAndSyncBoardDiff,
  queueAndSyncProfile,
  syncWithServer,
  uploadAvatarFile,
  type ReminderSettings,
} from './data/sync'

const currentPage = () =>
  Math.max(
    0,
    paths.findIndex((path) => path === location.pathname),
  )
const pages = ['Genel bakış', 'Panom', 'Bugün', 'Analizler']
const storageKey = 'mandala-v3'
function legacy(key = 'mandala-v1') {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function emptyBoard(today = dateKey()): Board {
  return { ...blank('', today), sample: true }
}

function emptyData(today = dateKey()): Data {
  return {
    profile: { name: 'Misafir', avatar: '', monday: true, motion: true, appearance: 'ink' },
    board: emptyBoard(today),
  }
}

function readGuest(): Data {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return JSON.parse(saved)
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
  { kind: 'cell'; cell: Cell } | { kind: 'settings' | 'manage' | 'search' | 'help' | 'theme' | 'import' }

export default function App() {
  const { hasBackend, user, openAuthModal } = useAuth()
  const [data, set] = useState<Data>(() => (hasBackend ? emptyData() : readGuest()))
  const [reminders, setReminders] = useState<ReminderSettings>({
    daily_enabled: true,
    daily_time: '09:00',
    weekly_summary: false,
  })
  const [importCandidate, setImportCandidate] = useState<Board | null>(null)
  const [today, setToday] = useState(dateKey)
  const [page, setPage] = useState(currentPage)
  const [settingUp, setup] = useState(() => location.pathname === setupPath)
  const [preview, previewTheme] = useState<Appearance>()
  const [panel, show] = useState<Panel | null>(null)
  const [focus, setFocus] = useState<number>()
  const [full, expand] = useState(false)
  const [ask, confirm] = useState(false)
  const [query, search] = useState('')
  const [message, notify] = useState('')
  const [error, fail] = useState(false)
  const uid = user?.id

  const { board, profile } = data
  const title = settingUp ? 'Pano kurulumu' : pages[page]
  const items = tasks(board ? [board] : [])
  const nextBranch = board?.branches.findIndex((s) => !active(s)) ?? -1
  const branchCount = board?.branches.filter(active).length ?? 0
  const available = items.filter((t) => due(t.action, t.board, today))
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
    confirm(false)
    previewTheme(undefined)
  }

  function go(n: number, setupMode = false, record = true) {
    const url = setupMode ? setupPath : paths[n]
    if (record && location.pathname !== url) history.pushState(null, '', url)
    setPage(n)
    notify('')
    close()
    setup(setupMode)
    setFocus(undefined)
    expand(false)
    window.scrollTo(0, 0)
  }

  function start() {
    go(0, true)
  }

  useEffect(() => {
    const back = () => go(currentPage(), location.pathname === setupPath, false)
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  // Hydrate authenticated user from IndexedDB + Supabase, replay pending guest intent,
  // and check for legacy localStorage boards to offer import.
  useEffect(() => {
    if (!hasBackend) return
    if (!uid) {
      setImportCandidate(null)
      close()
      set(emptyData())
      return
    }
    set(emptyData())

    let cancelled = false
    ;(async () => {
      const cached = await loadCachedUserData(uid)
      if (!cancelled && cached) {
        set(cached.data)
        setReminders(cached.reminderSettings)
      }

      if (cancelled) return
      const fresh = await syncWithServer(uid)
      if (cancelled) return
      fail(false)
      const serverHasBoard = Boolean(fresh?.data.board)
      let currentData = fresh?.data ?? cached?.data ?? emptyData()
      if (fresh) {
        set(currentData)
        setReminders(fresh.reminderSettings)
        if (fresh.rejectedReasons.length > 0) {
          notify('Bazı çevrimdışı değişiklikler sunucu kuralına uymadığı için uygulanamadı.')
        }
      }

      // Replay any pending guest action stored before login / Google redirect
      const intent = consumePendingIntent()
      if (serverHasBoard && (intent?.kind === 'create_board' || intent?.kind === 'save_board')) {
        go(1)
        notify('Hesabında zaten bir pano var. Yeni bir hedef için Pano yönetimini aç.')
        return
      }
      if (intent) {
        try {
          if (intent.kind === 'create_board' || intent.kind === 'save_board') {
            const created = await createBoardRemote(uid, intent.board as Board, false)
            if (cancelled) return
            set({ ...currentData, board: created })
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
          } else if (intent.kind === 'delete_board') {
            await queueAndSyncBoardDelete(uid, intent.boardId, currentData.profile)
            currentData = { ...currentData, board: null }
            set(currentData)
            go(0)
            notify('Pano silindi.')
          }
        } catch {
          notify('Bekleyen işlem tamamlanamadı; lütfen tekrar dene.')
        }
        return
      }

      // Offer importing an older localStorage board if the user has no cloud board yet
      if (!serverHasBoard) {
        const localBoard = findImportableLocalBoard(uid)
        if (localBoard) {
          setImportCandidate(localBoard)
          show({ kind: 'import' })
        }
      }
    })().catch(() => {
      if (!cancelled) fail(true)
    })

    return () => {
      cancelled = true
    }
  }, [hasBackend, uid])

  // Auto-sync offline outbox when browser comes back online
  useEffect(() => {
    if (!hasBackend || !uid) return
    let active = true
    const onOnline = () =>
      syncWithServer(uid)
        .then((fresh) => {
          if (active && fresh) {
            set(fresh.data)
            fail(false)
            setReminders(fresh.reminderSettings)
            notify(
              fresh.rejectedReasons.length
                ? 'Bazı değişiklikler sunucu tarafından kabul edilmedi.'
                : 'Çevrimdışı değişiklikler senkronlandı.',
            )
          }
        })
        .catch(() => {
          if (active) fail(true)
        })
    window.addEventListener('online', onOnline)
    return () => {
      active = false
      window.removeEventListener('online', onOnline)
    }
  }, [hasBackend, uid])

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

  function saveBoard(b: Board) {
    b.name = b.name.trim()
    if (hasBackend && !user) {
      openAuthModal('Değişikliklerini kaydetmek için giriş yap veya hesap oluştur.', {
        kind: 'save_board',
        board: b,
      })
      return
    }
    const prevBoard = board
    if (panel?.kind === 'cell' && panel.cell.b !== undefined && panel.cell.a !== undefined)
      reportProgress(b, panel.cell.b)
    const nextBoard: Board = hasBackend ? { ...b, sample: undefined } : b
    set({ ...data, board: nextBoard })
    close()
    if (hasBackend && user) {
      if (!prevBoard || prevBoard.sample) {
        createBoardRemote(user.id, nextBoard, false)
          .then((created) => set((cur) => ({ ...cur, board: created })))
          .catch(() => fail(true))
      } else {
        queueAndSyncBoardDiff(user.id, prevBoard, nextBoard, profile).catch(() => fail(true))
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
    const timer = setTimeout(() => notify(''), 2300)
    return () => clearTimeout(timer)
  }, [message])

  useEffect(() => {
    document.title = title + ' · Mandala'
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (panel) close()
        else if (focus !== undefined) setFocus(undefined)
        else expand(false)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!panel && !settingUp && board) openSearch()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [panel, focus, title, settingUp, board])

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
  const appearance = preview ?? profile.appearance ?? 'ink'
  const personal = board && !board.sample

  return (
    <div
      className={'app' + (full ? ' fullscreen' : '') + (profile.motion ? '' : ' still')}
      data-theme={appearance}
    >
      <header>
        <div className="mast">
          <button className="brand" onClick={() => go(0)} aria-label="Mandala ana sayfa">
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
            Mandala
          </button>
          {!settingUp && (
            <nav>
              {pages.map((name, i) => (
                <button key={name} aria-current={page === i ? 'page' : undefined} onClick={() => go(i)}>
                  {name}
                  {i === 2 && pending > 0 && <small>{pending}</small>}
                </button>
              ))}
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
            {hasBackend && !user ? (
              <button
                className="secondary"
                onClick={() => openAuthModal('Hesabına giriş yap veya ücretsiz kayıt ol.')}
              >
                Giriş yap
              </button>
            ) : (
              <button
                className="profile"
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
      <main>
        <div
          className={'content' + (!settingUp && page === 1 && board ? ' board-content' : '')}
          key={settingUp ? 'setup' : page}
        >
          {settingUp ? (
            <Setup
              current={board}
              today={today}
              monday={profile.monday}
              close={() => go(0)}
              create={async (b) => {
                if (hasBackend && !user) {
                  openAuthModal('Panonu kaydetmek için giriş yap veya hesap oluştur.', {
                    kind: 'create_board',
                    board: b,
                  })
                  return
                }
                if (hasBackend && user) {
                  try {
                    const created = await createBoardRemote(user.id, b, Boolean(personal))
                    set({ ...data, archives: archived(), board: created })
                    go(1)
                    notify('Panon hazır. Düzenlemek için bir kare seç.')
                  } catch {
                    notify('Pano oluşturulamadı. İnternet bağlantını kontrol et.')
                  }
                  return
                }
                set({ ...data, archives: archived(), board: b })
                go(1)
                notify('Panon hazır. Düzenlemek için bir kare seç.')
              }}
            />
          ) : (
            <>
              {page === 0 && (
                <>
                  <section className="hero">
                    <div>
                      <CalendarDays />
                      {format(today)}
                    </div>
                    <h1>
                      Merhaba, {profile.name.split(' ')[0]}
                      <span>.</span>
                    </h1>
                    <p>
                      {expired ? (
                        'Hedef süren doldu. Sonuçlarına göz at.'
                      ) : board && today < board.start ? (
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
                      ) : board ? (
                        'Bugün için planlanmış eylemin yok.'
                      ) : (
                        'İlk hedefini küçük adımlara böl.'
                      )}
                    </p>
                    <button
                      className="primary"
                      onClick={() => (expired ? manage() : personal ? go(2) : start())}
                    >
                      {expired ? 'Hedefi yönet' : personal ? 'Bugüne git' : 'Panonu kur'}
                      <ArrowRight />
                    </button>
                  </section>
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
                            {!board.sample && (
                              <button
                                className="secondary"
                                onClick={() => {
                                  if (uid)
                                    queueAndSyncBoardDelete(uid, board.id, profile, true).catch(() =>
                                      fail(true),
                                    )
                                  set({ ...data, archives: archived(), board: null })
                                  notify('Pano arşivlendi')
                                }}
                              >
                                Arşivle
                              </button>
                            )}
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
                          {quick.length ? (
                            <TaskRows
                              items={quick.slice(0, 5)}
                              day={today}
                              today={today}
                              tick={tick}
                              edit={edit}
                            />
                          ) : (
                            <Empty text="Bugün için planlanmış eylem yok." />
                          )}
                        </section>
                        <Activity items={items} today={today} open={() => go(3)} />
                      </div>
                    </>
                  )}
                </>
              )}
              {board ? (
                <>
                  {page === 1 && (
                    <BoardView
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
                      key={today}
                      today={today}
                      board={board}
                      items={items}
                      monday={profile.monday}
                      edit={edit}
                      tick={tick}
                    />
                  )}
                  {page === 3 && <Analytics today={today} board={board} items={items} open={() => go(1)} />}
                </>
              ) : (
                page !== 0 && (
                  <div className="empty-state">
                    <h2>Henüz panon yok</h2>
                    <button className="primary" onClick={start}>
                      Panonu kur <ArrowRight />
                    </button>
                  </div>
                )
              )}
            </>
          )}
        </div>
      </main>
      {panel?.kind === 'cell' && board && (
        <CellEditor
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
          profile={profile}
          preview={previewTheme}
          manage={manage}
          close={close}
          reminders={reminders}
          onRemindersSaved={setReminders}
          isAuthenticated={Boolean(user)}
          onAvatarFile={user ? (file) => uploadAvatarFile(user.id, file) : undefined}
          save={(p) => {
            if (hasBackend && !user) {
              openAuthModal('Profil ayarlarını kaydetmek için giriş yap.', {
                kind: 'save_profile',
                profile: p,
              })
              return
            }
            set({ ...data, profile: p, board: board ? { ...board, monday: p.monday } : null })
            close()
            notify('Ayarlar kaydedildi')
            if (hasBackend && user) {
              queueAndSyncProfile(user.id, p, board).catch(() => fail(true))
            }
          }}
        />
      )}
      {panel?.kind === 'theme' && (
        <Drawer title="Tema" close={close}>
          <ThemePicker
            value={appearance}
            pick={(id) => {
              const nextProfile = { ...profile, appearance: id }
              set({ ...data, profile: nextProfile })
              if (hasBackend && user) {
                queueAndSyncProfile(user.id, nextProfile, board).catch(() => fail(true))
              }
            }}
          />
          <p>
            {user ? 'Tema tercihin hesabına kaydedilir.' : 'Tema ve kapak görseli bu tarayıcıda hatırlanır.'}
          </p>
        </Drawer>
      )}
      {panel?.kind === 'manage' && (
        <Drawer title="Pano yönetimi" close={close}>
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
            {board && (
              <button onClick={() => download(JSON.stringify(board))}>
                <Download />
                Panoyu indir (JSON)
              </button>
            )}
            {archives.map((past) => (
              <button key={past.id} onClick={() => download(JSON.stringify(past))}>
                <Download />
                <span>
                  Arşiv · {past.name}
                  <small>
                    {shortDate(past.end)} · {precise(boardRatio(past))} · JSON indir
                  </small>
                </span>
              </button>
            ))}
            {legacy('mandala-v2') && (
              <button onClick={() => download(legacy('mandala-v2')!)}>
                <Download />
                Önceki sürümün yedeğini indir
              </button>
            )}
            {legacy() && (
              <button onClick={() => download(legacy()!)}>
                <Download />
                Eski sürümdeki tüm kayıtları indir
              </button>
            )}
            {board && (
              <button className="danger" onClick={() => confirm(true)}>
                <Trash2 />
                Panoyu sil
              </button>
            )}
          </div>
          {ask && board && (
            <div className="warning">
              Pano ve kayıtları kalıcı olarak silinecek.
              <button
                onClick={() => {
                  if (hasBackend && !user) {
                    openAuthModal('Panoyu silmek için giriş yap.', {
                      kind: 'delete_board',
                      boardId: board.id,
                    })
                    return
                  }
                  const deletedId = board.id
                  const wasPersisted = !board.sample
                  set({ ...data, board: null })
                  go(0)
                  if (hasBackend && user && wasPersisted) {
                    queueAndSyncBoardDelete(user.id, deletedId, profile).catch(() => fail(true))
                  }
                }}
              >
                Evet, panoyu sil
              </button>
            </div>
          )}
        </Drawer>
      )}
      {panel?.kind === 'import' && importCandidate && user && (
        <Drawer
          title="Yerel panonu aktar"
          close={() => {
            markLocalBoardImported(user.id)
            setImportCandidate(null)
            close()
          }}
          footer={
            <>
              <button
                className="secondary"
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
                onClick={async () => {
                  try {
                    const created = await createBoardRemote(user.id, importCandidate, false)
                    markLocalBoardImported(user.id)
                    set({ ...data, board: created })
                    setImportCandidate(null)
                    close()
                    notify('Yerel panon hesabına aktarıldı.')
                  } catch {
                    notify('Aktarım başarısız oldu. Tekrar dene.')
                  }
                }}
              >
                Hesabıma aktar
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
            onChange={(e) => search(e.target.value)}
          />
          <div className="menu">
            {results.map((r) => (
              <button
                key={r.cell.b + '-' + r.cell.a}
                onClick={() => {
                  go(1)
                  if (r.cell.b !== undefined) {
                    setFocus(r.cell.b)
                    show({ kind: 'cell', cell: r.cell })
                  }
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
          {!results.length && <p>Sonuç bulunamadı.</p>}
        </Drawer>
      )}
      {panel?.kind === 'help' && (
        <Drawer
          title="Mandala nasıl çalışır?"
          close={close}
          footer={
            <button className="primary" onClick={settingUp ? close : personal ? () => go(1) : start}>
              {settingUp ? 'Kuruluma dön' : personal ? 'Panoyu aç' : 'Panonu kur'}
              <ArrowRight />
            </button>
          }
        >
          <h3>1. Merkezden başla</h3>
          <p>
            Ana hedefini merkezdeki kareye yaz ve süresini seç. Örneğin, ilk yarı maratonunu koşmak. Bu hedefe
            ulaşmana yardım edecek en fazla 8 alt hedef belirle.
          </p>
          <h3>2. Bir alt hedef seç</h3>
          <p>
            Dayanıklılık gibi bir alt hedef seçtiğinde ona ait blok açılır. Çevresindeki 8 kareyi somut
            eylemlerle doldur. Bir kareyle başlayabilirsin.
          </p>
          <h3>3. Eylemi planla</h3>
          <p>
            Tüm eylemler ana hedefin bitiş tarihini paylaşır. Her gün, belirli günlerde veya haftada seçtiğin
            kadar tekrar et. Esnek eylemleri bir kez ya da toplam tekrar sayısına ulaşana kadar yap. Sonradan
            eklediğin eylemler eklendiği günden itibaren sayılır.
          </p>
          <h3>4. Yaptığın günleri işaretle</h3>
          <p>
            Bugün sayfasını veya eylem takvimini kullan. Her gün bir kez sayılır. Alt hedefler bağlı
            eylemlerin, ana hedef de dolu alt hedeflerin ortalamasıyla ilerler.
          </p>
          <h3>5. Planını takip et</h3>
          <p>
            Tempo, tamamlanan günlere ve kapanan haftalara göre hesaplanır. Toplam tekrarlar döneme eşit
            dağıtılır. Tek seferlik eylemler için ara tarih yoktur. Süre dolduğunda panonu arşivleyebilir veya
            süreyi uzatabilirsin.
          </p>
        </Drawer>
      )}
      <AuthDialog />
      {message && (
        <div className="toast" role="status">
          <Check />
          {message}
          <button aria-label="Kapat" onClick={() => notify('')}>
            <X />
          </button>
        </div>
      )}
      {error && (
        <div className="toast" role="alert">
          Değişiklikler kaydedilemedi. Bağlantını kontrol et.
        </div>
      )}
    </div>
  )
}
