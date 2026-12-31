import { Confirmation } from './Confirmation'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ImageDown,
  Printer,
  Ellipsis,
  Minimize2,
  Plus,
  Trash2,
  CalendarCheck2,
  Settings2,
} from 'lucide-react'
import {
  cells,
  boardRatio,
  branchRatio,
  actionRatio,
  label,
  getCell,
  week,
  asDate,
  format,
  shift,
  dayNames,
  canMark,
  completions,
  target,
  validPeriod,
  tasks,
  validPlan,
  active,
  emptyAction,
  item,
  toggle,
  percent,
  precise,
  type Action,
  type Cell,
  type Board,
} from './model'
import { preferences } from './Preferences'
import { exportBoard } from './BoardTools'
import { Progress, Drawer } from './ui'
import { Plan, GoalPeriod } from './Plan'

export function BoardView({
  board,
  open,
  focus,
  setFocus,
  full,
  toggleFull,
  home,
  editing,
  onUseTemplate,
}: {
  board: Board
  open: (c: Cell) => void
  focus?: number
  setFocus: (i?: number) => void
  full: boolean
  toggleFull: () => void
  home: () => void
  editing?: Cell
  onUseTemplate?: () => void
}) {
  const [viewMode, switchView] = useState(() => preferences().view)
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    if (viewMode !== 'Otomatik') return
    const media = matchMedia('(max-width: 760px)')
    const update = () => setNarrow(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [viewMode])
  const view = viewMode === 'Otomatik' ? (narrow ? '3×3' : '9×9') : viewMode
  const matrix = useRef<HTMLDivElement>(null)
  const zoomedFrom = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    const index = zoomedFrom.current
    if (index === undefined) return
    if (focus === index) matrix.current?.querySelector<HTMLButtonElement>('.sub')?.focus()
    else if (focus === undefined) {
      matrix.current?.querySelectorAll<HTMLButtonElement>('.core .sub')[index]?.focus()
      zoomedFrom.current = undefined
    }
  }, [focus])
  const compact = view === '3×3' && focus === undefined
  const branch = focus === undefined ? null : board.branches[focus]
  const ratio = branch ? branchRatio(branch, board) : boardRatio(board)
  const controls = (
    <>
      <div className="view-switch" role="group" aria-label="Pano görünümü">
        {['3×3', '9×9'].map((mode) => (
          <button
            key={mode}
            aria-pressed={view === mode}
            onClick={() => {
              switchView(mode)
              setFocus()
            }}
          >
            {mode}
          </button>
        ))}
      </div>
      <button className="icon" title="PNG indir" aria-label="PNG indir" onClick={() => exportBoard(board)}>
        <ImageDown />
        <span>PNG indir</span>
      </button>
      <button className="icon" title="Yazdır / PDF" aria-label="Yazdır / PDF" onClick={() => window.print()}>
        <Printer />
        <span>Yazdır / PDF</span>
      </button>
    </>
  )
  const origin = focus === undefined ? 4 : cells.indexOf(focus)
  return (
    <section className={'board-page' + (full ? ' full' : '') + (onUseTemplate ? ' sample-page' : '')}>
      <div className="board-head">
        <button
          className="icon"
          onClick={() => (branch ? setFocus() : full ? toggleFull() : home())}
          title={branch ? 'Tüm panoya dön' : 'Geri'}
          aria-label="Geri"
        >
          <ArrowLeft />
        </button>

        <div className="board-title">
          {branch && (
            <button className="text board-crumb" onClick={() => setFocus()}>
              Tüm pano <ChevronRight />
            </button>
          )}
          {onUseTemplate && <span className="eyebrow">Örnek pano</span>}
          <h1>{branch ? label(branch) || 'Alt hedef ' + (focus! + 1) : board.name || 'Ana hedef'}</h1>
          <div className="inline-progress">
            <Progress ratio={ratio} />
            {percent(ratio)}
          </div>
        </div>
        {branch && (
          <button className="secondary return-board" onClick={() => setFocus()}>
            Tüm pano
          </button>
        )}
        <div className="board-tools">
          <button className="icon tools-toggle" aria-label="Pano araçları" popoverTarget="mobile-tools">
            <Ellipsis />
          </button>
          <div className="desktop-tools">{controls}</div>
          <div
            id="mobile-tools"
            popover="auto"
            onClick={(e) => {
              if ((e.target as Element).closest('button')) e.currentTarget.hidePopover()
            }}
          >
            {controls}
          </div>
        </div>
        {onUseTemplate ? (
          <button className="primary apply-template" onClick={onUseTemplate}>
            Şablonu kullan <ArrowUpRight />
          </button>
        ) : (
          <button
            className="icon"
            aria-label="Panoyu düzenle"
            title="Panoyu düzenle"
            onClick={() => open({})}
          >
            <Settings2 />
          </button>
        )}
        <button
          className="icon"
          aria-label={full ? 'Küçült' : 'Genişlet'}
          title={full ? 'Küçült' : 'Genişlet'}
          onClick={toggleFull}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="canvas-wrap">
        <div
          ref={matrix}
          className={'matrix' + (branch || compact ? ' focused' : '')}
          onKeyDown={(e) => {
            const side = compact || branch ? 3 : 9
            const delta = (
              { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -side, ArrowDown: side } as Record<string, number>
            )[e.key]
            if (!delta) return
            e.preventDefault()
            const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.cell'))
            const pos = (i: number) =>
              side === 3
                ? i
                : Math.floor(i / 27) * 27 +
                  (Math.floor(i / 3) % 3) * 9 +
                  (Math.floor(i / 9) % 3) * 3 +
                  (i % 3)
            const at = pos(buttons.indexOf(e.target as HTMLButtonElement))
            const next = at + delta
            if (
              next >= 0 &&
              next < buttons.length &&
              (Math.abs(delta) > 1 || Math.floor(next / side) === Math.floor(at / side))
            )
              buttons[pos(next)].focus()
          }}
          key={origin}
          style={{
            transformOrigin:
              ((origin % 3) * 100) / 3 + 16.66 + '% ' + ((Math.floor(origin / 3) * 100) / 3 + 16.66) + '%',
          }}
        >
          {(compact ? [-1] : focus === undefined ? cells : [focus]).map((block) => (
            <div className={'block' + (block === -1 ? ' core' : '')} key={block}>
              {cells.map((slot) => {
                const b = block < 0 ? slot : block
                const goal = b < 0,
                  sub = !goal && (slot < 0 || block < 0)
                const cell = goal ? {} : sub ? { b } : { b, a: slot }
                const value = getCell(board, cell)
                const action = value as Action

                const ratio = goal
                  ? boardRatio(board)
                  : sub
                    ? branchRatio(board.branches[b], board)
                    : actionRatio(action, board)
                const done = !sub && !goal && ratio >= 1
                const title =
                  label(value) || (goal ? 'Ana hedef' : sub ? 'Alt hedef ' + (b + 1) : 'Eylem ekle')
                return (
                  <button
                    key={slot}
                    title={title + ' · ' + precise(ratio)}
                    aria-label={title}
                    aria-description={
                      precise(ratio) +
                      ' · ' +
                      (goal
                        ? 'Ana hedef'
                        : sub
                          ? 'Alt hedef ' + (b + 1)
                          : 'Eylem ' + (slot + 1) + ' · ' + board.branches[b].name)
                    }
                    aria-current={(editing && getCell(board, editing) === value) || undefined}
                    style={{ '--depth': ratio } as CSSProperties}
                    className={
                      'cell ' +
                      (goal ? 'goal' : sub ? 'sub' : 'action') +
                      (done ? ' finished' : '') +
                      (!label(value) ? ' empty' : '')
                    }
                    onClick={() => {
                      if (sub && !branch && active(board.branches[b])) {
                        zoomedFrom.current = b
                        setFocus(b)
                        return
                      }
                      if (onUseTemplate && sub) {
                        setFocus(undefined)
                        return
                      }
                      if (b >= 0) setFocus(b)
                      open(cell)
                    }}
                  >
                    {label(value) || sub ? <span>{title}</span> : <Plus />}
                    {(sub || goal || (branch && label(value))) && <small>{percent(ratio)}</small>}
                    {branch && !sub && label(value) && (
                      <small>
                        {completions(action, board)} / {target(action, board)} {unit(action)}
                      </small>
                    )}
                    {done && <Check className="check-mark" />}
                    {sub && !branch && <ArrowUpRight className="zoom-mark" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="legend">
        <span>
          <i />
          Ana hedef
        </span>
        <span>
          <i />
          Alt hedef
        </span>
        <span>
          <i />
          Eylem
        </span>
        <span>
          <Check />
          Tamamlandı
        </span>
      </div>
    </section>
  )
}

function Calendar({
  board,
  value,
  today,
  monday,
  change,
}: {
  board: Board
  value: Action
  today: string
  monday: boolean
  change: () => void
}) {
  const [month, setMonth] = useState(today.slice(0, 7) + '-01')
  const first = asDate(month)
  const days = week(monday)
  const offset = days.indexOf(first.getDay())
  const end = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return (
    <div className="calendar">
      <div className="line">
        <h4>{format(month, { month: 'long', year: 'numeric' })}</h4>
        <div className="flex">
          <button
            className="icon"
            aria-label="Önceki ay"
            onClick={() => setMonth(shift(month, -1).slice(0, 7) + '-01')}
          >
            <ChevronLeft />
          </button>
          <button className="text" onClick={() => setMonth(today.slice(0, 7) + '-01')}>
            Bugün
          </button>
          <button
            className="icon"
            disabled={shift(month, end) > today}
            aria-label="Sonraki ay"
            onClick={() => setMonth(shift(month, end))}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="dates">
        {days.map((d) => (
          <span key={d}>{dayNames[d]}</span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <i key={i} />
        ))}
        {Array.from({ length: end }, (_, i) => {
          const date = shift(month, i),
            checked = value.logs.includes(date)

          return (
            <button
              className={date === today ? 'today ' : ''}
              key={date}
              aria-pressed={checked}
              disabled={!canMark(value, board, date, today)}
              aria-label={format(date)}
              title={format(date)}
              onClick={() => {
                toggle(value, board, date, today)
                change()
              }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function unit(action: Action) {
  return ['once', 'count'].includes(action.mode) ? 'tekrar' : 'gün'
}
export function CellEditor({
  guardHistory,
  navigate,
  board,
  cell,
  today,
  monday,
  close,
  save,
}: {
  guardHistory: React.RefObject<(() => void) | null>
  board: Board
  cell: Cell
  today: string
  monday: boolean
  close: () => void
  navigate: (c: Cell) => void
  save: (b: Board) => void
}) {
  const [draft, set] = useState(() => {
    const copy = structuredClone(board)
    if (cell.b !== undefined && cell.a !== undefined && !label(getCell(copy, cell)))
      Object.assign(copy.branches[cell.b].actions[cell.a], emptyAction(today))
    return copy
  })
  const [original] = useState(() => JSON.stringify(draft))
  const dirty = original !== JSON.stringify(draft)
  type Decision = { kind: 'clear' } | { kind: 'leave'; target?: Cell; back?: boolean }
  const [decision, decide] = useState<Decision>()
  const submitting = useRef(false)
  function commit() {
    submitting.current = true
    save(draft)
  }
  useLayoutEffect(() => {
    if (!dirty) return
    const url = location.href
    const state = history.state
    guardHistory.current = () => {
      // Restore the editor's route before the workspace can unmount the draft.
      history.pushState(state, '', url)
      decide({ kind: 'leave', back: true })
    }
    function guardUnload(event: BeforeUnloadEvent) {
      if (submitting.current) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guardUnload)
    return () => {
      guardHistory.current = null
      window.removeEventListener('beforeunload', guardUnload)
    }
  }, [dirty, guardHistory])
  function transition(target?: Cell) {
    if (dirty) decide({ kind: 'leave', target })
    else if (target) navigate(target)
    else close()
  }
  const refresh = () => set({ ...draft })
  const value = getCell(draft, cell)
  const goal = cell.b === undefined
  const action = cell.a === undefined ? null : (value as Action)
  const parent = cell.b === undefined ? null : draft.branches[cell.b]
  const ratio = action ? actionRatio(action, draft) : parent ? branchRatio(parent, draft) : boardRatio(draft)
  const invalid = !label(value) || !validPeriod(draft) || (action !== null && !validPlan(action, draft))
  const changedDates = goal && (board.start !== draft.start || board.end !== draft.end)
  const affected =
    changedDates && validPeriod(draft) ? tasks([draft]).filter((t) => !validPlan(t.action, draft)).length : 0
  function clear() {
    if (action) Object.assign(action, emptyAction(today))
    else Object.assign(value, item())
    commit()
  }
  const heading = goal ? 'Ana hedef' : action ? 'Eylem' : 'Alt hedef'
  return (
    <Drawer
      title={heading}
      close={() => transition()}
      footer={
        <>
          {!goal && label(getCell(board, cell)) && (
            <button
              className="icon danger"
              aria-label="Kareyi temizle"
              onClick={() => decide(decision?.kind === 'clear' ? undefined : { kind: 'clear' })}
            >
              <Trash2 />
            </button>
          )}
          <button className="secondary" onClick={() => transition()}>
            Vazgeç
          </button>
          <button className="primary" disabled={invalid || affected > 0} onClick={commit}>
            Kaydet
          </button>
        </>
      }
    >
      {decision?.kind === 'leave' && (
        <Confirmation
          key="leave"
          title="Değişiklikler kaydedilmedi"
          description="Çıkarsan bu karede yaptığın düzenlemeler ve takvim işaretleri kaybolacak."
          action="Kaydetmeden çık"
          onCancel={() => decide(undefined)}
          onConfirm={() => {
            if (decision.target) navigate(decision.target)
            else close()
            if (decision.back) history.back()
          }}
        />
      )}
      {decision?.kind === 'clear' && (
        <Confirmation
          title={action ? 'Eylem silinsin mi?' : 'Alt hedef temizlensin mi?'}
          description={
            action
              ? 'Eylem ve tüm tamamlanma kayıtları silinecek.'
              : 'Alt hedefin adı ve notu silinecek. Bağlı eylemler korunacak.'
          }
          action={action ? 'Eylemi sil' : 'Alt hedefi temizle'}
          onCancel={() => decide(undefined)}
          onConfirm={clear}
        />
      )}
      {!goal && (
        <div className="path">
          {board.name}
          {action && <> / {label(parent!) || 'Alt hedef ' + (cell.b! + 1)}</>}
        </div>
      )}
      {action && !dirty && !invalid && canMark(action, draft, today, today) && (
        <button
          className="secondary mark-today"
          onClick={() => {
            toggle(action, draft, today, today)
            commit()
          }}
        >
          <CalendarCheck2 />
          {action.logs.includes(today) ? 'Bugünkü işareti kaldır' : 'Bugünü tamamla'}
        </button>
      )}
      <label>
        {heading} adı
        <input
          maxLength={60}
          value={value.name}
          onChange={(e) => {
            value.name = e.target.value
            refresh()
          }}
          placeholder={action ? 'Örn. 10 sayfa kitap oku' : 'Hedefini yaz'}
        />
      </label>
      {!label(value) && (
        <small className="step-reason">Kaydetmek için {heading.toLocaleLowerCase('tr')} adını yaz.</small>
      )}
      {goal && (
        <>
          <GoalPeriod period={draft} change={(dates) => set({ ...draft, ...dates })} />
          {changedDates && validPeriod(draft) && (
            <div className="explain">
              Tekrarlayan eylemler yeni döneme göre hesaplanır. Toplam tekrar sayıları değişmez. Dönem
              dışındaki kayıtlar saklanır, ilerlemeye dahil edilmez.
              {affected > 0 && (
                <p>{affected} eylem bu süreye sığmıyor. Tarihleri veya tekrar planını gözden geçir.</p>
              )}
            </div>
          )}
        </>
      )}
      <div className="ratio">
        <div className="line">
          <span>
            {action
              ? completions(action, draft) + ' / ' + target(action, draft) + ' ' + unit(action)
              : 'Genel ilerleme'}
          </span>
          <strong>{percent(ratio)}</strong>
        </div>
        <Progress ratio={ratio} />
      </div>
      {action ? (
        <>
          <Plan
            action={action}
            period={draft}
            change={(a) => {
              parent!.actions[cell.a!] = a
              refresh()
            }}
          />
          <div>
            <h4>
              <CalendarCheck2 />
              Tamamlama takvimi
            </h4>
            <Calendar board={draft} value={action} monday={monday} today={today} change={refresh} />
          </div>
        </>
      ) : (
        <div className="children">
          <h4>{goal ? 'Alt hedefler' : 'Bağlı eylemler'}</h4>
          <p>
            {goal
              ? 'Ana hedefin yüzdesi dolu alt hedeflerin ortalamasıdır.'
              : 'Bu alt hedef, bağlı eylemlerini tamamladıkça ilerler. Eylem eklemek için bloktaki boş bir kareyi seç.'}
          </p>
          {parent
            ? parent.actions.map(
                (a, i) =>
                  label(a) && (
                    <button className="line" key={i} onClick={() => transition({ b: cell.b, a: i })}>
                      <span>{a.name}</span>
                      {percent(actionRatio(a, draft))}
                      <ChevronRight />
                    </button>
                  ),
              )
            : draft.branches.map(
                (b, i) =>
                  active(b) && (
                    <button className="line" key={i} onClick={() => transition({ b: i })}>
                      <span>{b.name || 'Alt hedef ' + (i + 1)}</span>
                      {percent(branchRatio(b, draft))}
                      <ChevronRight />
                    </button>
                  ),
              )}
        </div>
      )}
      <label>
        Notlar
        <textarea
          rows={3}
          maxLength={2000}
          value={value.note}
          placeholder="Kısa bir not ekle…"
          onChange={(e) => {
            value.note = e.target.value.slice(0, 2000)
            refresh()
          }}
        />
        {value.note.length >= 1800 && <small aria-live="polite">{value.note.length} / 2000 karakter</small>}
      </label>
    </Drawer>
  )
}
