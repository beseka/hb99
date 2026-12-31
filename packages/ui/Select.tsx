import { useEffect, useId, useRef, useState } from 'react'

export type Option = { id: string; title: string; hint?: string }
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
    const space = compact ? Math.min(options.length * 44 + 20, 280) : 320
    flip(innerHeight - rect.bottom < space && rect.top > innerHeight - rect.bottom)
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
        type="button"
        className="trigger"
        role="combobox"
        aria-label={title}
        aria-expanded={open}
        aria-controls={open ? list : undefined}
        aria-activedescendant={open ? list + index : undefined}
        onClick={(e) => {
          e.currentTarget.focus({ preventScroll: true })
          open ? set(-1) : expand()
        }}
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
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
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
              {selected === i && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 4 4 10-10" />
                </svg>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
