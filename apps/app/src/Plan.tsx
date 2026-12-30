import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import {
  week,
  dayNames,
  periodEnd,
  validPeriod,
  shortDate,
  daysBetween,
  firstDay,
  target,
  validPlan,
  asDate,
  completions,
  type Period,
  type Action,
  type Mode,
} from './model'

type Option = { id: string; title: string; hint?: string }
export function Select({
  title,
  value,
  options,
  change,
  compact = false,
}: {
  title: string
  value: string
  options: Option[]
  change: (id: string) => void
  compact?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const list = useId()
  const selected = options.findIndex((o) => o.id === value)
  const [index, set] = useState(-1)
  const open = index >= 0
  const [up, flip] = useState(false)
  function expand() {
    const rect = ref.current!.getBoundingClientRect()
    flip(rect.bottom > innerHeight - 320 && rect.top > 310)
    set(Math.max(selected, 0))
  }
  useEffect(() => {
    const row = ref.current?.querySelector<HTMLElement>('.highlight')
    const parent = row?.parentElement
    if (!row || !parent) return
    if (row.offsetTop < parent.scrollTop) parent.scrollTop = row.offsetTop
    if (row.offsetTop + row.offsetHeight > parent.scrollTop + parent.clientHeight)
      parent.scrollTop = row.offsetTop + row.offsetHeight - parent.clientHeight
  }, [index, open])
  function pick(i: number) {
    change(options[i].id)
    set(-1)
  }
  return (
    <div className={'select' + (compact ? ' compact' : '')} ref={ref}>
      {!compact && <h4>{title}</h4>}
      <button
        className="trigger"
        role="combobox"
        aria-label={title}
        aria-expanded={open}
        aria-controls={list}
        aria-activedescendant={open ? list + index : undefined}
        onClick={() => (open ? set(-1) : expand())}
        onBlur={() => set(-1)}
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            set(-1)
            return
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!open) expand()
            else set((index + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
          }
          if (open && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            pick(index)
          }
          if (open && e.key === 'Home') {
            e.preventDefault()
            set(0)
          }
          if (open && e.key === 'End') {
            e.preventDefault()
            set(options.length - 1)
          }
        }}
      >
        <span>{options[selected]?.title || title}</span>
        <ChevronDown />
      </button>
      {open && (
        <div
          id={list}
          className={'drop' + (up ? ' upward' : '')}
          role="listbox"
          aria-label={title}
          onMouseDown={(e) => e.preventDefault()}
        >
          {options.map((o, i) => (
            <div
              id={list + i}
              key={o.id}
              role="option"
              aria-selected={selected === i}
              className={index === i ? 'highlight' : ''}
              onPointerMove={() => set(i)}
              onClick={() => pick(i)}
            >
              <div>
                {o.title}
                {o.hint && <small>{o.hint}</small>}
              </div>
              {selected === i && <Check />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const durations = [
  [3, '3 ay'],
  [6, '6 ay'],
  [12, '1 yıl'],
  [24, '2 yıl'],
  [0, 'Özel tarih'],
] as const

export function GoalPeriod({
  period,
  change,
}: {
  period: Period
  change: (dates: Pick<Period, 'start' | 'end'>) => void
}) {
  const { start, end } = period
  const [months, pick] = useState<number>(
    () => durations.find(([m]) => m && periodEnd(start, m) === end)?.[0] ?? 0,
  )
  return (
    <div className="goal-period">
      <h4>Hedef süresi</h4>
      <div className="durations">
        {durations.map(([m, title]) => (
          <button
            key={m}
            aria-pressed={m === months}
            onClick={() => {
              pick(m)
              if (m) change({ start, end: periodEnd(start, m) })
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="fields">
        <label>
          Başlangıç tarihi
          <input
            type="date"
            value={start}
            onChange={(e) =>
              change({ start: e.target.value, end: months ? periodEnd(e.target.value, months) : end })
            }
          />
        </label>
        {months ? (
          <div className="end-date">
            Bitiş tarihi<strong>{validPeriod(period) ? shortDate(end) : '—'}</strong>
          </div>
        ) : (
          <label>
            Bitiş tarihi
            <input
              type="date"
              min={start}
              value={end}
              onChange={(e) => change({ start, end: e.target.value })}
            />
          </label>
        )}
      </div>
      {validPeriod(period) ? (
        <p aria-live="polite">
          Tüm eylemler bu {daysBetween(start, end) + 1} günlük dönemi paylaşır. Son gün dahildir.
        </p>
      ) : (
        <p role="alert" className="danger">
          Geçerli bir başlangıç ve bu tarihten önce olmayan bir bitiş seç.
        </p>
      )}
    </div>
  )
}

const modes: (Option & { id: Mode })[] = [
  { id: 'daily', title: 'Her gün', hint: 'Her gün bir kez.' },
  { id: 'weekdays', title: 'Haftanın belirli günleri', hint: 'Örneğin her pazartesi ve cuma.' },
  { id: 'weekly', title: 'Haftalık tekrar', hint: 'Haftada kaç gün yapacağını seç, günler sana kalsın.' },
  { id: 'count', title: 'Toplam tekrar', hint: 'Hedef süresince farklı günlerde, istediğin zaman.' },
  { id: 'once', title: 'Tek seferlik', hint: 'Hedef bitmeden bir kez tamamla.' },
]
export function summary(a: Action, p: Period) {
  const total = target(a, p)
  if (firstDay(a, p) > p.end) return 'Ana hedefin süresi doldu. Önce ana hedefin bitiş tarihini uzat.'
  if (!validPlan(a, p))
    return a.mode === 'weekdays'
      ? 'Bu döneme denk gelen en az bir gün seç.'
      : a.mode === 'weekly'
        ? 'Haftada 1 ile 7 arasında tam sayı seç.'
        : 'Günde bir kayıt yapabilirsin. 1 ile ' +
          (daysBetween(firstDay(a, p), p.end) + 1) +
          ' arasında bir tam sayı gir.'
  switch (a.mode) {
    case 'once':
      return 'Dönem içinde istediğin bir gün tamamla.'
    case 'count':
      return 'Toplam ' + total + ' tekrar. Her gün en fazla bir kez işaretleyebilirsin.'
    case 'daily':
      return 'Her gün bir kez · Toplam ' + total + ' tekrar.'
    case 'weekdays':
      return (
        week(p.monday)
          .filter((d) => a.weekdays.includes(d))
          .map((d) => dayNames[d])
          .join(', ') +
        ' · Toplam ' +
        total +
        ' tekrar.'
      )
    case 'weekly':
      return (
        'Haftada ' +
        a.repeats +
        ' farklı gün · Toplam ' +
        total +
        ' tekrar. Her ' +
        (p.monday ? 'pazartesi' : 'pazar') +
        ' yenilenir. Kısa haftalarda yalnızca mevcut günler sayılır.'
      )
  }
}
export function Plan({
  action: a,
  period,
  change,
}: {
  action: Action
  period: Period
  change: (a: Action) => void
}) {
  function choose(id: string) {
    const mode = modes.find((m) => m.id === id)!.id
    if (mode === a.mode) return
    const d = asDate(firstDay(a, period)).getDay()
    change({
      ...a,
      mode,
      weekdays: mode === 'weekdays' ? [d, (d + 2) % 7, (d + 4) % 7] : [],
      repeats:
        mode === 'weekly'
          ? 3
          : mode === 'count'
            ? Math.min(3, daysBetween(firstDay(a, period), period.end) + 1)
            : 1,
    })
  }
  const excluded = a.logs.length - completions(a, period)
  return (
    <div className="plan">
      <Select title="Ne sıklıkla yapacaksın?" options={modes} value={a.mode} change={choose} />
      {a.mode === 'weekdays' && (
        <div>
          <h4>Haftanın hangi günleri?</h4>
          <div className="week">
            {week(period.monday).map((d) => (
              <button
                key={d}
                aria-pressed={a.weekdays.includes(d)}
                disabled={a.weekdays.length === 1 && a.weekdays[0] === d}
                onClick={() =>
                  change({
                    ...a,
                    weekdays: a.weekdays.includes(d) ? a.weekdays.filter((x) => x !== d) : [...a.weekdays, d],
                  })
                }
              >
                {dayNames[d]}
              </button>
            ))}
          </div>
        </div>
      )}
      {(a.mode === 'weekly' || a.mode === 'count') && (
        <label>
          {a.mode === 'weekly' ? 'Haftada kaç gün?' : 'Toplam kaç tekrar?'}
          <input
            type="number"
            min={1}
            max={a.mode === 'weekly' ? 7 : daysBetween(firstDay(a, period), period.end) + 1}
            value={a.repeats || ''}
            onChange={(e) => change({ ...a, repeats: +e.target.value })}
          />
        </label>
      )}
      <div className="explain" aria-live="polite">
        {summary(a, period)}
        <small>Hedef bitişi · {shortDate(period.end)}</small>
        {excluded > 0 && <p>Plan dışında kalan {excluded} kayıt geçmişte korunur ve ilerlemeye sayılmaz.</p>}
      </div>
    </div>
  )
}
