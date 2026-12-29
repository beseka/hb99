import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import {
  week,
  dayNames,
  format,
  lastDay,
  planMode,
  validPlan,
  asDate,
  completions,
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

const modes: Option[] = [
  { id: 'once', title: 'Tek sefer', hint: 'Belirlediğin bir tarihte bir kez.' },
  { id: 'weekly', title: 'Haftalık program', hint: 'Seçtiğin günlerde, belirli sayıda hafta boyunca.' },
  { id: 'count', title: 'Toplam tekrar', hint: 'Bitiş tarihi olmadan, istediğin günlerde.' },
  { id: 'legacy', title: 'Hedefe kadar tekrar', hint: 'Eski planın, hedefe ulaşana kadar devam eder.' },
]
const shortDate = (date: string) => format(date, { day: 'numeric', month: 'short', year: 'numeric' })
export function summary(a: Action) {
  if (!validPlan(a)) return 'Geçerli bir tarih ve tam sayı gir.'
  switch (planMode(a)) {
    case 'once':
      return shortDate(a.once) + ' tarihinde bir kez. Sadece bu günün listesinde görünür.'
    case 'weekly':
      return (
        a.weeks +
        ' hafta × haftada ' +
        a.weekdays.length +
        ' gün = ' +
        a.target +
        ' tekrar. ' +
        shortDate(a.start) +
        ' – ' +
        shortDate(lastDay(a)) +
        '. Yalnızca seçilen günler sayılır.'
      )
    case 'count':
      return (
        'Süre sınırı yok. ' +
        a.target +
        ' farklı günde birer kez yap. Takvimden veya Bugün sayfasındaki esnek eylemlerden işaretle.'
      )
    case 'legacy':
      return (
        'Eski planın seçili günlerde toplam ' + a.target + ' tekrara ulaşana kadar sürer. Bitiş tarihi yok.'
      )
  }
}
export function Plan({
  action: a,
  today,
  monday,
  change,
}: {
  action: Action
  today: string
  monday: boolean
  change: (a: Action) => void
}) {
  const mode = planMode(a)
  function update(fields: Partial<Action>) {
    const next = { ...a, ...fields }
    if (next.weeks !== undefined) next.target = next.weeks * next.weekdays.length
    change(next)
  }
  function choose(id: string) {
    if (id === mode) return
    const d = asDate(today).getDay()
    const weekly = (id as Mode) === 'weekly'
    update({
      start: today,
      once: id === 'once' ? today : '',
      target: id === 'count' ? 3 : 1,
      weekdays: weekly ? [d, (d + 2) % 7, (d + 4) % 7] : [],
      weeks: weekly ? 4 : undefined,
    })
  }
  const count = mode === 'count' || mode === 'legacy'
  const excluded = a.logs.length - completions(a)
  return (
    <div className="plan">
      <Select
        title="Ne sıklıkla yapacaksın?"
        options={modes.filter((o) => o.id !== 'legacy' || mode === 'legacy')}
        value={mode}
        change={choose}
      />
      {mode === 'once' ? (
        <label>
          Uygulama tarihi
          <input type="date" value={a.once} onChange={(e) => update({ once: e.target.value || today })} />
        </label>
      ) : (
        <>
          {mode !== 'count' && (
            <div>
              <h4>Haftanın hangi günleri?</h4>
              <div className="week">
                {week(monday).map((d) => (
                  <button
                    key={d}
                    aria-pressed={a.weekdays.includes(d)}
                    disabled={a.weekdays.length === 1 && a.weekdays[0] === d}
                    onClick={() =>
                      update({
                        weekdays: a.weekdays.includes(d)
                          ? a.weekdays.filter((x) => x !== d)
                          : [...a.weekdays, d],
                      })
                    }
                  >
                    {dayNames[d]}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className={mode !== 'count' ? 'fields' : ''}>
            <label>
              {count ? 'Toplam kaç gün?' : 'Kaç hafta?'}
              <input
                type="number"
                min={1}
                max={count ? 9999 : 520}
                value={(count ? a.target : a.weeks) || ''}
                onChange={(e) => update(count ? { target: +e.target.value } : { weeks: +e.target.value })}
              />
            </label>
            {mode !== 'count' && (
              <label>
                İlk gün
                <input type="date" value={a.start} onChange={(e) => update({ start: e.target.value })} />
              </label>
            )}
          </div>
        </>
      )}
      <div className="explain" aria-live="polite">
        {summary(a)}
        {excluded > 0 && (
          <p>Yeni planın dışında kalan {excluded} kayıt geçmişte korunur ve bu hedefe sayılmaz.</p>
        )}
      </div>
    </div>
  )
}
