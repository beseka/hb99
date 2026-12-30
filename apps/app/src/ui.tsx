import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Check, ChevronRight, X, ArrowUpRight } from 'lucide-react'
import {
  actionRatio,
  branchRatio,
  cells,
  label,
  shift,
  asDate,
  dayNames,
  format,
  streak,
  canMark,
  weekStatus,
  target,
  completions,
  scheduled,
  active,
  type Task,
  type Board,
} from './model'

export function Progress({ ratio }: { ratio: number }) {
  return (
    <div
      role="progressbar"
      aria-label="İlerleme"
      aria-valuenow={Math.round(ratio * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="track"
    >
      <span style={{ width: ratio * 100 + '%' }} />
    </div>
  )
}
export function Mini({ board }: { board: Board }) {
  return (
    <div aria-hidden className="mini">
      {cells.map((b) => (
        <div key={b}>
          {cells.map((a) => {
            const branch = board.branches[b < 0 ? a : b]
            const val =
              b < 0 || a < 0
                ? branch
                  ? branchRatio(branch, board)
                  : 1
                : actionRatio(branch.actions[a], board)
            const opacity = b < 0 && a < 0 ? 1 : b < 0 || a < 0 ? 0.58 + 0.38 * val : 0.1 + 0.54 * val
            const empty = branch && (b < 0 || a < 0 ? !active(branch) : !label(branch.actions[a]))
            return <i key={a} style={empty ? { background: 'var(--line)' } : { opacity }} />
          })}
        </div>
      ))}
    </div>
  )
}
export function Drawer({
  title,
  close,
  children,
  footer,
}: {
  title: string
  close: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement
    const el = ref.current!
    el.focus()
    function loop(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !el.querySelector('[aria-expanded=true]')) {
        event.stopImmediatePropagation()
        el.querySelector<HTMLButtonElement>('.drawer-head button')?.click()
        return
      }
      if (event.key !== 'Tab') return
      const nodes = Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled, select:enabled, textarea:enabled, summary, a[href], [tabindex="0"]',
        ),
      ).filter((n) => n.offsetParent)
      const first = nodes[0],
        last = nodes.at(-1)
      if (event.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', loop)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', loop)
      document.body.style.overflow = ''
      prev?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button className="icon" aria-label="Kapat" onClick={close}>
            <X />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </aside>
    </div>
  )
}
export function TaskRows({
  extras,
  items,
  day,
  today,
  tick,
  edit,
}: {
  extras?: (t: Task) => ReactNode
  items: Task[]
  day: string
  today: string
  tick: (t: Task) => void
  edit: (t: Task) => void
}) {
  return (
    <div className="task-rows">
      {items.map((t) => {
        const { action, board, b, a } = t
        const done = action.logs.includes(day)
        const progress =
          action.mode === 'weekly'
            ? weekStatus(action, board, day)
            : { done: completions(action, board), limit: target(action, board) }
        return (
          <div className={'task-row' + (done ? ' done' : '')} key={board.id + b + '-' + a}>
            <button
              className="checkbox"
              role="checkbox"
              aria-checked={done}
              disabled={!canMark(action, board, day, today)}
              aria-label={label(action)}
              onClick={() => tick(t)}
            >
              {done && <Check />}
            </button>
            <button onClick={() => edit(t)} className="task-link">
              <span>{label(action)}</span>
              {!scheduled(action) && (
                <small className="task-count">
                  {progress.done}/{progress.limit}
                </small>
              )}
              <small className="tag">{t.branch.name || 'Alt hedef ' + (b + 1)}</small>
              <ChevronRight size={15} />
            </button>
            {extras?.(t)}
          </div>
        )
      })}
    </div>
  )
}
export function Chart({ items, today, n = 7 }: { items: Task[]; today: string; n?: number }) {
  const points = Array.from({ length: n }, (_, i) => {
    const day = shift(today, i - n + 1)
    return { day, count: items.filter((t) => t.action.logs.includes(day)).length }
  })
  const max = Math.max(4, ...points.map((p) => p.count))
  const step = Math.ceil(max / 4)
  return (
    <div className="plot">
      <div className="lines">
        {[4, 3, 2, 1, 0].map((x) => (
          <div key={x}>
            <span>{x * step}</span>
          </div>
        ))}
      </div>
      <div className="bars">
        {points.map(({ day, count }, i) => (
          <div
            key={day}
            className={'bar' + (day === today ? ' current' : '')}
            tabIndex={0}
            aria-label={format(day) + ', ' + count + ' eylem'}
          >
            <div style={{ height: Math.max(1.2, (100 * count) / (step * 4)) + '%' }}>
              <b>{count}</b>
            </div>
            <span>
              {n === 7
                ? dayNames[asDate(day).getDay()]
                : i % 5 === 0
                  ? format(day, { day: 'numeric', month: 'short' })
                  : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
export function Activity({ items, today, open }: { items: Task[]; today: string; open: () => void }) {
  const series = streak(items, today)
  return (
    <section className="panel activity">
      <div className="line">
        <h2>Haftalık aktivite</h2>
        <button className="icon" aria-label="Analizleri aç" onClick={open}>
          <ArrowUpRight />
        </button>
      </div>
      <div className="stat">
        <strong>
          {items.reduce(
            (s, t) => s + t.action.logs.filter((d) => d >= shift(today, -6) && d <= today).length,
            0,
          )}
        </strong>{' '}
        eylem <span className="series">{series} günlük seri</span>
      </div>
      <Chart items={items} today={today} />
    </section>
  )
}
