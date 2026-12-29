import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blank,
  canMark,
  lastDay,
  migrate,
  validPlan,
  branchRatio,
  actionRatio,
  boardRatio,
  due,
  toggle,
  shift,
  tasks,
  streak,
  percent,
} from '../apps/app/src/model.ts'

const today = '2026-12-29'
test('Eight independent branches and 64 actions, with one entry per day', () => {
  const board = blank('A', today)
  assert.equal(board.branches.length, 8)
  assert.equal(board.branches.flatMap((b) => b.actions).length, 64)
  assert.equal(boardRatio(board), 0)
  const first = board.branches[0]
  const [a, b] = first.actions
  a.once = ''
  a.name = 'Oku'
  a.target = 2
  toggle(a, today)
  assert.equal(boardRatio(board), 0.5)
  assert.equal(branchRatio(first), 0.5)
  b.name = 'Yaz'
  assert.equal(branchRatio(first), 0.25)
  board.branches[1].name = 'Tekrar'
  assert.equal(boardRatio(board), 0.125)
  toggle(a, today)
  assert.equal(boardRatio(board), 0)
  assert.deepEqual(a.logs, [])
  toggle(a, today)
  toggle(a, shift(today, -1))
  toggle(a, shift(today, -2))
  assert.equal(actionRatio(a), 1)
  assert.equal(streak(tasks([board]), today), 3)
  assert.equal(percent(0.999), '%99')
})
test('Schedule matches start, weekday, one-off and free modes and retains history', () => {
  const a = blank('B', today).branches[0].actions[1]
  assert.equal(due(a, shift(today, -1)), false)
  a.once = ''
  a.weekdays = [2]
  assert.equal(due(a, today), true)
  assert.equal(due(a, shift(today, 1)), false)
  toggle(a, today)
  assert.equal(due(a, today), true)
  assert.equal(due(a, shift(today, 7)), false)
  toggle(a, today)
  a.weekdays = []
  assert.equal(due(a, today), false)
  a.once = today
  assert.equal(due(a, today), true)
  assert.equal(due(a, shift(today, 1)), false)
  assert.equal(shift('2026-12-31', 1), '2027-01-01')
  assert.equal(shift('2024-03-01', -1), '2024-02-29')
})
test('Weekly plan counts only the selected weekdays within the specified weeks', () => {
  const a = blank('C', today).branches[0].actions[0]
  Object.assign(a, { start: today, once: '', weeks: 4, weekdays: [2, 4, 6], target: 12 })
  assert.ok(validPlan(a))
  assert.equal(lastDay(a), '2027-01-25')
  assert.equal(Array.from({ length: 80 }, (_, i) => shift(today, i - 12)).filter((d) => due(a, d)).length, 12)
  assert.ok(canMark(a, today, today))
  assert.equal(canMark(a, shift(today, 1), shift(today, 4)), false)
  assert.equal(canMark(a, shift(today, 2), today), false)
  a.logs = [today, shift(today, -7), shift(today, 1)]
  assert.equal(actionRatio(a), 1 / 12)
  a.weeks = 0
  assert.equal(validPlan(a), false)
})
test('Once and count modes reject extra dates and preserve historical entries', () => {
  const a = blank('D', today).branches[0].actions[0]
  assert.equal(canMark(a, shift(today, -1), today), false)
  toggle(a, today)
  assert.equal(actionRatio(a), 1)
  a.once = shift(today, -1)
  assert.equal(actionRatio(a), 0)
  assert.ok(due(a, today))
  a.once = ''
  a.target = 3
  assert.equal(actionRatio(a), 1 / 3)
  assert.equal(due(a, shift(today, -1)), false)
  toggle(a, shift(today, -1))
  toggle(a, shift(today, -2))
  assert.equal(canMark(a, shift(today, -5), today), false)
  assert.ok(canMark(a, today, today))
})
test('One personal board wins over demo without mutating legacy data', () => {
  const boards = [blank('Sample', today), blank('User', today), blank('Old', today)]
  boards[0].sample = true
  const snapshot = JSON.stringify(boards)
  const migrated = migrate({ profile: { name: 'Ada' }, boards })
  assert.equal(migrated.board.name, 'User')
  assert.equal(JSON.stringify(boards), snapshot)
  assert.equal(migrate({ profile: {}, boards: [] }).board, null)
})
