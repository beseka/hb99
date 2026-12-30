import { useEffect, useState } from 'react'
import { scheduled, shift, dateKey, due, type Task } from './model'
type Choice = 'pin' | 'skip' | 'normal'
type Plan = { choices: Record<string, Choice>; note: string; alarms?: Record<string, string> }
type Plans = Record<string, Plan>
const key = (t: Task) => t.action.id ?? [t.b, t.a, t.action.name].join('/')
export function usePlanner(boardId: string | undefined, items: Task[]) {
  const storage = 'mandala-days-' + boardId
  const [cache, set] = useState<{ storage: string; plans: Plans }>()
  const [failed, warn] = useState(false)
  function load(): Plans {
    try {
      return JSON.parse(localStorage.getItem(storage) || '{}') || {}
    } catch {
      return {}
    }
  }
  useEffect(() => {
    function reload(e: StorageEvent) {
      if (e.key === storage || e.key === null) set(undefined)
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [storage])
  const plans = cache?.storage === storage ? cache.plans : load()
  const at = (date: string): Plan => plans[date] ?? { choices: {}, note: '' }
  const choice = (t: Task, date: string) => at(date).choices[key(t)] ?? 'normal'
  function save(next: Plans) {
    set({ storage, plans: next })
    try {
      localStorage.setItem(storage, JSON.stringify(next))
      warn(false)
    } catch {
      warn(true)
    }
  }
  function mark(t: Task, date: string, value: Choice | 'later') {
    const next = { ...plans }
    function update(day: string, selection: Choice) {
      next[day] = { ...at(day), choices: { ...at(day).choices, [key(t)]: selection } }
    }
    update(date, value === 'later' ? 'skip' : value)
    if (value === 'later') update(shift(date, 1), 'pin')
    save(next)
  }
  const note = (date: string, text: string) => save({ ...plans, [date]: { ...at(date), note: text } })
  const order = (rows: Task[], day: string) =>
    rows
      .filter((t) => choice(t, day) === 'pin' || (scheduled(t.action) && choice(t, day) !== 'skip'))
      .sort((a, b) => Number(choice(b, day) === 'pin') - Number(choice(a, day) === 'pin'))
  const time = (t: Task, day: string) => at(day).alarms?.[key(t)] || ''
  const alarm = (t: Task, day: string, value: string) =>
    save({ ...plans, [day]: { ...at(day), alarms: { ...at(day).alarms, [key(t)]: value } } })
  useEffect(() => {
    if (!boardId || !('Notification' in window)) return
    const check = () => {
      if (Notification.permission !== 'granted') return
      const now = new Date(),
        day = dateKey(now),
        minute = now.toTimeString().slice(0, 5)
      for (const t of items) {
        if (
          time(t, day) !== minute ||
          t.action.logs.includes(day) ||
          choice(t, day) === 'skip' ||
          !due(t.action, t.board, day)
        )
          continue
        const tag = [storage, day, key(t), minute].join('-')
        try {
          if (sessionStorage.getItem(tag)) continue
          sessionStorage.setItem(tag, 'sent')
          const worker = navigator.serviceWorker?.controller
          if (worker)
            navigator.serviceWorker.ready
              .then((r) => r.showNotification('Mandala', { body: t.action.name, tag }))
              .catch(() => {})
          else new Notification('Mandala', { body: t.action.name, tag })
        } catch {
          /* Platform notifications unavailable */
        }
      }
    }
    check()
    const timer = setInterval(check, 20000)
    return () => clearInterval(timer)
  }, [plans, boardId, items])
  return { at, choice, failed, mark, note, order, time, alarm }
}
export type Planner = ReturnType<typeof usePlanner>
