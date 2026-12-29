import type { Appearance } from '@mandala/content'
export type { Appearance }
export type Item = { id?: string; name: string; note: string; logs: string[]; clientUpdatedAt?: string }
export type Action = Item & {
  target: number
  weekdays: number[]
  start: string
  once: string
  weeks?: number
}
export type Branch = Item & { actions: Action[] }
export type Board = Item & { id: string; color: number; icon: number; branches: Branch[]; sample?: boolean }
export type Profile = {
  name: string
  avatar: string
  avatarPath?: string
  monday: boolean
  motion: boolean
  appearance?: Appearance
  timezone?: string
}
export type Data = { profile: Profile; board: Board | null }
export function migrate(old: { profile: Profile; boards: Board[] }): Data {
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
export type Mode = 'weekly' | 'once' | 'count' | 'legacy'
export const planMode = (a: Action): Mode =>
  a.once ? 'once' : a.weekdays.length ? (a.weeks !== undefined ? 'weekly' : 'legacy') : 'count'
export const lastDay = (a: Action) => shift(a.start, 7 * (a.weeks ?? 0) - 1)
export function validPlan(a: Action) {
  if (!Number.isInteger(a.target) || a.target < 1 || a.target > 9999) return false
  if (planMode(a) === 'weekly')
    return (
      !!a.start &&
      a.start.length === 10 &&
      !!a.weeks &&
      Number.isInteger(a.weeks) &&
      a.weeks > 0 &&
      a.weeks <= 520 &&
      lastDay(a).length === 10
    )
  return !a.once || a.once.length === 10
}
export function qualifies(a: Action, key: string) {
  if (a.once) return key === a.once
  if (planMode(a) === 'weekly')
    return validPlan(a) && key >= a.start && key <= lastDay(a) && a.weekdays.includes(asDate(key).getDay())
  return true
}
export function completions(a: Action) {
  return a.logs.filter((key) => qualifies(a, key)).length
}
export function due(action: Action, key: string) {
  if (action.logs.includes(key)) return true
  if (action.once || planMode(action) === 'weekly') return qualifies(action, key)
  return (
    action.start <= key &&
    action.weekdays.includes(asDate(key).getDay()) &&
    action.logs.filter((x) => x < key).length < action.target
  )
}
export function canMark(a: Action, key: string, today: string) {
  return key <= today && (a.logs.includes(key) || (qualifies(a, key) && completions(a) < a.target))
}
export function toggle(item: Action, key: string) {
  item.logs = item.logs.includes(key) ? item.logs.filter((x) => x !== key) : [...item.logs, key].sort()
}
function mean(values: number[]) {
  return values.length ? values.reduce((n, v) => n + v, 0) / values.length : 0
}
export const actionRatio = (a: Action) => (a.target > 0 ? Math.min(completions(a) / a.target, 1) : 0)
export const branchRatio = (b: Branch) => mean(b.actions.filter(label).map(actionRatio))
export const active = (b: Branch) => !!label(b) || b.actions.some(label)
export const boardRatio = (board: Board) => mean(board.branches.filter(active).map(branchRatio))
export const percent = (v: number) => '%' + (v === 1 ? 100 : Math.min(99, Math.round(v * 100)))
export const precise = (v: number) =>
  v === 1
    ? '%100'
    : new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 2 }).format(
        Math.min(v, 0.9999),
      )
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
export const emptyAction = (today: string): Action => ({
  ...item(),
  target: 1,
  weekdays: [],
  start: today,
  once: today,
})
export const uniqueId = () =>
  crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
export function blank(name: string, today: string): Board {
  return {
    ...item(name),
    id: uniqueId(),
    color: 0,
    icon: 0,
    branches: slots.map(() => ({ ...item(), actions: slots.map(() => emptyAction(today)) })),
  }
}
