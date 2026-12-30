import { useEffect, useState } from 'react'
type Plan = { note: string }
type Plans = Record<string, Plan>
export function usePlanner(boardId: string | undefined) {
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
  const at = (date: string): Plan => plans[date] ?? { note: '' }
  function save(next: Plans) {
    set({ storage, plans: next })
    try {
      localStorage.setItem(storage, JSON.stringify(next))
      warn(false)
    } catch {
      warn(true)
    }
  }
  const note = (date: string, text: string) => save({ ...plans, [date]: { ...at(date), note: text } })
  return { at, failed, note }
}
export type Planner = ReturnType<typeof usePlanner>
