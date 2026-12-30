import type { Appearance } from '@mandala/content'
export type { Appearance }
export type Item = { id?: string; name: string; note: string; logs: string[]; clientUpdatedAt?: string }
export type Mode = 'daily' | 'weekdays' | 'weekly' | 'count' | 'once'
export type Action = Item & {
  mode: Mode
  weekdays: number[]
  repeats: number
  // Only set for actions added after setup. Never moved when editing frequency.
  addedOn?: string
}
export type Branch = Item & { actions: Action[] }
export type Period = { start: string; end: string; monday: boolean }
export type Board = Item &
  Period & { id: string; color: number; icon: number; branches: Branch[]; sample?: boolean }
export type Profile = {
  name: string
  avatar: string
  avatarPath?: string
  monday: boolean
  motion: boolean
  appearance?: Appearance
  timezone?: string
}
export type Data = { profile: Profile; board: Board | null; archives?: Board[] }
export function migrate<T extends { sample?: boolean }>(old: { profile: Profile; boards: T[] }) {
  return { profile: old.profile, board: old.boards.find((b) => !b.sample) ?? old.boards[0] ?? null }
}
export type Cell = { b?: number; a?: number }
export type Task = { board: Board; branch: Branch; action: Action; b: number; a: number }
export const slots = [0, 1, 2, 3, 4, 5, 6, 7]
export const cells = [0, 1, 2, 3, -1, 4, 5, 6, 7]
export const allDays = [1, 2, 3, 4, 5, 6, 0]
export const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
export const week = (monday: boolean) => (monday ? allDays : [0, 1, 2, 3, 4, 5, 6])
export const dateKey = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
export const asDate = (key: string) => new Date(key + 'T12:00:00')
export function shift(key: string, n: number) {
  const d = asDate(key)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}
export const format = (
  key: string,
  opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' },
) => asDate(key).toLocaleDateString('tr-TR', opts)
export const label = (item: Item) => item.name.trim()
export function tasks(boards: Board[]): Task[] {
  return boards.flatMap((board) =>
    board.branches.flatMap((branch, b) =>
      branch.actions.flatMap((action, a) => (label(action) ? [{ board, branch, action, b, a }] : [])),
    ),
  )
}
export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86400000
export function validDate(key: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= '1000-01-01' && dateKey(asDate(key)) === key
}
export const validPeriod = ({ start, end }: Period) => validDate(start) && validDate(end) && start <= end
export const shortDate = (day: string) => format(day, { day: 'numeric', month: 'short', year: 'numeric' })
export function periodEnd(start: string, months: number) {
  if (!validDate(start)) return ''
  const d = asDate(start)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  // End dates are inclusive, including for leap years and month-end starts.
  d.setDate(Math.min(day - 1, last))
  return dateKey(d)
}

export const firstDay = (a: Action, p: Period) => (a.addedOn && a.addedOn > p.start ? a.addedOn : p.start)
export const weekStart = (key: string, monday: boolean) =>
  shift(key, -week(monday).indexOf(asDate(key).getDay()))
const later = (a: string, b: string) => (a > b ? a : b)
const earlier = (a: string, b: string) => (a < b ? a : b)
export function weekStatus(a: Action, p: Period, key: string) {
  const start = weekStart(key, p.monday)
  const from = later(start, firstDay(a, p))
  const to = earlier(shift(start, 6), p.end)
  const limit = Math.min(a.repeats, Math.max(0, daysBetween(from, to) + 1))
  return { limit, done: Math.min(limit, a.logs.filter((d) => d >= from && d <= to).length) }
}

// Only partial weeks need individual treatment. Full weeks always contribute the same amount.
export function target(a: Action, p: Period) {
  if (a.mode === 'once') return 1
  if (a.mode === 'count') return a.repeats
  const from = firstDay(a, p)
  if (!validPeriod(p) || from > p.end) return 0
  const days = daysBetween(from, p.end) + 1
  if (a.mode === 'daily') return days
  if (a.mode === 'weekdays') {
    const weekday = asDate(from).getDay()
    return (
      Math.floor(days / 7) * a.weekdays.length +
      a.weekdays.filter((d) => (d - weekday + 7) % 7 < days % 7).length
    )
  }
  const first = Math.min(days, 7 - week(p.monday).indexOf(asDate(from).getDay()))
  const rest = days - first
  return Math.min(first, a.repeats) + Math.floor(rest / 7) * a.repeats + Math.min(rest % 7, a.repeats)
}
export function validPlan(a: Action, p: Period) {
  if (!validPeriod(p) || firstDay(a, p) > p.end) return false
  if (a.mode === 'weekly' || a.mode === 'count') {
    const max = a.mode === 'weekly' ? 7 : daysBetween(firstDay(a, p), p.end) + 1
    return Number.isInteger(a.repeats) && a.repeats >= 1 && a.repeats <= max
  }
  return target(a, p) > 0
}
export function qualifies(a: Action, p: Period, key: string) {
  return (
    key >= firstDay(a, p) &&
    key <= p.end &&
    (a.mode !== 'weekdays' || a.weekdays.includes(asDate(key).getDay()))
  )
}
export function completions(a: Action, p: Period) {
  const logs = a.logs.filter((d) => qualifies(a, p, d))
  if (a.mode !== 'weekly') return Math.min(logs.length, target(a, p))
  const counts = new Map<string, number>()
  for (const log of logs) {
    const start = weekStart(log, p.monday)
    counts.set(start, Math.min(a.repeats, (counts.get(start) ?? 0) + 1))
  }
  return [...counts.values()].reduce((n, v) => n + v, 0)
}
export const scheduled = (a: Action) => a.mode === 'daily' || a.mode === 'weekdays'
export function due(a: Action, p: Period, key: string) {
  if (!qualifies(a, p, key)) return false
  if (a.logs.includes(key) || scheduled(a)) return true
  if (a.mode === 'weekly') {
    const { done, limit } = weekStatus(a, p, key)
    return done < limit
  }
  return completions(a, p) < target(a, p)
}
export function canMark(a: Action, p: Period, key: string, today: string) {
  return key <= today && due(a, p, key)
}
export function toggle(a: Action, p: Period, key: string, today: string) {
  if (!canMark(a, p, key, today)) return
  a.logs = a.logs.includes(key) ? a.logs.filter((x) => x !== key) : [...a.logs, key].sort()
}
function mean(values: number[]) {
  return values.length ? values.reduce((n, v) => n + v, 0) / values.length : 0
}
export function actionRatio(a: Action, p: Period) {
  const total = target(a, p)
  return total > 0 ? Math.min(completions(a, p) / total, 1) : 0
}
export const active = (b: Branch) => !!label(b) || b.actions.some(label)
export const branchRatio = (b: Branch, p: Period) =>
  mean(b.actions.filter(label).map((a) => actionRatio(a, p)))
export const boardRatio = (board: Board) =>
  mean(board.branches.filter(active).map((b) => branchRatio(b, board)))

export function timeline(board: Board, today: string) {
  const { start, end } = board
  const days = daysBetween(start, end) + 1
  const elapsed = Math.min(1, Math.max(0, daysBetween(start, today) / days))
  const remaining = daysBetween(today, end) + 1
  const timing =
    today < start
      ? daysBetween(today, start) + ' gün sonra başlıyor'
      : remaining < 1
        ? 'Süre doldu'
        : remaining === 1
          ? 'Bugün son gün'
          : remaining + ' gün kaldı'
  // Compare work through yesterday. One-offs have no interim deadline.
  const expected = mean(
    board.branches.filter(active).map((b) =>
      mean(
        b.actions.filter(label).map((a) => {
          const from = firstDay(a, board)
          if (today <= from || a.mode === 'once') return 0
          if (today > end) return 1
          if (a.mode === 'count') return daysBetween(from, today) / (daysBetween(from, end) + 1)
          const total = target(a, board)
          if (!total) return 0
          const until = a.mode === 'weekly' ? weekStart(today, board.monday) : today
          return target(a, { ...board, end: shift(until, -1) }) / total
        }),
      ),
    ),
  )
  const actual = boardRatio(board)
  const delta = actual - expected
  const pace =
    actual === 1
      ? 'Hedef tamamlandı'
      : today < start || today > end
        ? ''
        : Math.abs(delta) < 0.000001
          ? 'Planla uyumlu'
          : delta > 0
            ? 'Planın önündesin'
            : 'Planın gerisindesin'
  return { elapsed, timing, pace, expected }
}

export const percent = (v: number) =>
  v > 0 && v < 0.01 ? precise(v) : '%' + (v === 1 ? 100 : Math.min(99, Math.round(v * 100)))
export const precise = (v: number) =>
  v === 1
    ? '%100'
    : new Intl.NumberFormat('tr-TR', {
        style: 'percent',
        maximumFractionDigits: v > 0 && v < 0.0001 ? 4 : 2,
      }).format(Math.min(v, 0.9999))
export function streak(items: Task[], today: string) {
  const logs = new Set(items.flatMap((t) => t.action.logs))
  let i = 0
  const start = logs.has(today) ? today : shift(today, -1)
  while (logs.has(shift(start, -i))) i++
  return i
}
export const getCell = (board: Board, c: Cell) =>
  c.b === undefined ? board : c.a === undefined ? board.branches[c.b] : board.branches[c.b].actions[c.a]
export const item = (name = ''): Item => ({ name, logs: [], note: '' })
export const emptyAction = (addedOn?: string): Action => ({
  ...item(),
  mode: 'once',
  repeats: 1,
  weekdays: [],
  addedOn,
})
export function uniqueId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
export function blank(name: string, today: string, monday = true): Board {
  return {
    ...item(name),
    id: uniqueId(),
    start: today,
    end: periodEnd(today, 12),
    monday,
    color: 0,
    icon: 0,
    branches: slots.map(() => ({ ...item(), actions: slots.map(() => emptyAction()) })),
  }
}

// Keep the old storage untouched. Translate each frequency once on first load.
type OldAction = Item & { start: string; once: string; target: number; weekdays: number[]; weeks?: number }
export type OldBoard = Omit<Board, keyof Period | 'branches'> & {
  branches: (Item & { actions: OldAction[] })[]
}
export function upgrade(old: { profile: Profile; board: OldBoard | null }, today: string): Data {
  const { board, profile } = old
  if (!board) return { board: null, profile }
  const actions = board.branches.flatMap((b) => b.actions.filter(label))
  const dates = actions.flatMap((a) => [a.start, ...a.logs]).filter(validDate)
  const start = dates.reduce(earlier, today)
  const end = dates.reduce(later, periodEnd(today, 12))
  return {
    profile,
    board: {
      ...board,
      start,
      end,
      monday: profile.monday,
      branches: board.branches.map((b) => ({
        ...b,
        actions: b.actions.map((a): Action => {
          const { name, logs, note, weekdays } = a
          const mode = a.once
            ? 'once'
            : weekdays.length === 7
              ? 'daily'
              : weekdays.length
                ? 'weekdays'
                : a.target > 1
                  ? 'count'
                  : 'once'
          const addedOn =
            (mode === 'daily' || mode === 'weekdays') && validDate(a.start) && a.start > start
              ? a.start
              : undefined
          return {
            id: a.id,
            name,
            logs: [...logs],
            note,
            weekdays: [...weekdays],
            mode,
            repeats: mode === 'count' ? a.target : 1,
            addedOn,
          }
        }),
      })),
    },
  }
}
