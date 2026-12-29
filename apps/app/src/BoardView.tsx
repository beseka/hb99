import { useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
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
import { Progress, Drawer } from './ui'
import { Plan } from './Plan'

export function BoardView({
  board,
  open,
  focus,
  setFocus,
  full,
  toggleFull,
  home,
  editing,
}: {
  board: Board
  open: (c: Cell) => void
  focus?: number
  setFocus: (i?: number) => void
  full: boolean
  toggleFull: () => void
  home: () => void
  editing?: Cell
}) {
  const branch = focus === undefined ? null : board.branches[focus]
  const ratio = branch ? branchRatio(branch) : boardRatio(board)
  const origin = focus === undefined ? 4 : cells.indexOf(focus)
  return (
    <section className={'board-page' + (full ? ' full' : '')}>
      <div className="board-head">
        <button
          className="icon"
          onClick={() => (branch ? setFocus() : full ? toggleFull() : home())}
          aria-label="Geri"
        >
          <ArrowLeft />
        </button>

        <div className="board-title">
          <h2>{branch ? label(branch) || 'Alt hedef ' + (focus! + 1) : board.name || 'Ana hedef'}</h2>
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
        <button className="icon" aria-label="Panoyu düzenle" title="Panoyu düzenle" onClick={() => open({})}>
          <Settings2 />
        </button>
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
          className={'matrix' + (branch ? ' focused' : '')}
          key={origin}
          style={{
            transformOrigin:
              ((origin % 3) * 100) / 3 + 16.66 + '% ' + ((Math.floor(origin / 3) * 100) / 3 + 16.66) + '%',
          }}
        >
          {(focus === undefined ? cells : [focus]).map((block) => (
            <div className={'block' + (block === -1 ? ' core' : '')} key={block}>
              {cells.map((slot) => {
                const b = block < 0 ? slot : block
                const goal = b < 0,
                  sub = !goal && (slot < 0 || block < 0)
                const cell = goal ? {} : sub ? { b } : { b, a: slot }
                const value = getCell(board, cell)
                const action = value as Action
                const done = !sub && !goal && actionRatio(action) >= 1
                const ratio = goal
                  ? boardRatio(board)
                  : sub
                    ? branchRatio(board.branches[b])
                    : actionRatio(action)
                const title =
                  label(value) || (goal ? 'Ana hedef' : sub ? 'Alt hedef ' + (b + 1) : 'Eylem ekle')
                return (
                  <button
                    key={slot}
                    title={title + ' · ' + precise(ratio)}
                    aria-label={title}
                    aria-current={(editing && getCell(board, editing) === value) || undefined}
                    style={{ '--depth': ratio } as CSSProperties}
                    className={
                      'cell ' +
                      (goal ? 'goal' : sub ? 'sub' : 'action') +
                      (done ? ' finished' : '') +
                      (!label(value) ? ' empty' : '')
                    }
                    onClick={() => {
                      if (b >= 0) setFocus(b)
                      open(cell)
                    }}
                  >
                    {label(value) || sub ? <span>{title}</span> : <Plus />}
                    {(sub || goal || (branch && label(value))) && <small>{percent(ratio)}</small>}
                    {branch && !sub && label(value) && (
                      <small>
                        {completions(action)} / {action.target} gün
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
  value,
  today,
  monday,
  change,
}: {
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
              disabled={!canMark(value, date, today)}
              aria-label={format(date)}
              title={format(date)}
              onClick={() => {
                toggle(value, date)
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

export function CellEditor({
  board,
  cell,
  today,
  monday,
  close,
  save,
}: {
  board: Board
  cell: Cell
  today: string
  monday: boolean
  close: () => void
  save: (b: Board) => void
}) {
  const [draft, set] = useState(() => {
    const copy = structuredClone(board)
    if (cell.b !== undefined && cell.a !== undefined && !label(getCell(copy, cell)))
      copy.branches[cell.b].actions[cell.a] = emptyAction(today)
    return copy
  })
  const [deleting, ask] = useState(false)
  const refresh = () => set({ ...draft })
  const value = getCell(draft, cell)
  const goal = cell.b === undefined
  const action = cell.a === undefined ? null : (value as Action)
  const parent = cell.b === undefined ? null : draft.branches[cell.b]
  const ratio = action ? actionRatio(action) : parent ? branchRatio(parent) : boardRatio(draft)
  const invalid = !label(value) || (action !== null && !validPlan(action))
  function clear() {
    if (action) parent!.actions[cell.a!] = emptyAction(today)
    else Object.assign(value, item())
    save(draft)
  }
  const heading = goal ? 'Ana hedef' : action ? 'Eylem' : 'Alt hedef'
  return (
    <Drawer
      title={heading}
      close={close}
      footer={
        <>
          {!goal && label(getCell(board, cell)) && (
            <button className="icon danger" aria-label="Kareyi temizle" onClick={() => ask(!deleting)}>
              <Trash2 />
            </button>
          )}
          <button className="secondary" onClick={close}>
            Vazgeç
          </button>
          <button className="primary" disabled={invalid} onClick={() => save(draft)}>
            Kaydet
          </button>
        </>
      }
    >
      {deleting && (
        <div className="warning">
          {action
            ? 'Eylem ve tüm kayıtları silinsin mi?'
            : 'Alt hedef adı ve notu silinsin mi? Eylemler korunur.'}
          <button className="danger" onClick={clear}>
            Evet, temizle
          </button>
        </div>
      )}
      {!goal && (
        <div className="path">
          {board.name}
          {action && <> / {label(parent!) || 'Alt hedef ' + (cell.b! + 1)}</>}
        </div>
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
      <div className="ratio">
        <div className="line">
          <span>{action ? completions(action) + ' / ' + action.target + ' gün' : 'Genel ilerleme'}</span>
          <strong>{percent(ratio)}</strong>
        </div>
        <Progress ratio={ratio} />
      </div>
      {action ? (
        <>
          <Plan
            action={action}
            today={today}
            monday={monday}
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
            <Calendar value={action} monday={monday} today={today} change={refresh} />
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
            ? parent.actions.filter(label).map((a, i) => (
                <div className="line" key={i}>
                  <span>{a.name}</span>
                  {percent(actionRatio(a))}
                </div>
              ))
            : draft.branches.map(
                (b, i) =>
                  active(b) && (
                    <div className="line" key={i}>
                      <span>{b.name || 'Alt hedef ' + (i + 1)}</span>
                      {percent(branchRatio(b))}
                    </div>
                  ),
              )}
        </div>
      )}
      <label>
        Notlar
        <textarea
          rows={3}
          value={value.note}
          placeholder="Kısa bir not ekle…"
          onChange={(e) => {
            value.note = e.target.value
            refresh()
          }}
        />
      </label>
    </Drawer>
  )
}
