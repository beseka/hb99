import { templates } from '@mandala/content'
import { blank, shift, type Data, periodEnd } from './model'

export { templates }
export function fromTemplate(i: number, today: string, monday = true) {
  const t = templates[i]
  const board = blank(t.name, today, monday)
  board.icon = board.color = i
  t.rows.forEach((row, b) => {
    const [title, ...actions] = row.split('|')
    board.branches[b].name = title
    actions.forEach((name, a) => {
      const action = board.branches[b].actions[a]
      action.name = name
      action.mode = a === 0 && b < (i === 2 ? 2 : 3) ? 'daily' : 'once'
    })
  })
  return board
}

export function sampleBoard(today: string, index = 0) {
  const safeIndex = index >= 0 && index < templates.length ? index : 0
  const board = fromTemplate(safeIndex, today)
  board.sample = true
  board.start = shift(today, -60)
  board.end = periodEnd(board.start, 3)
  board.branches.forEach((branch, b) =>
    branch.actions.forEach((a, i) => {
      if (a.mode === 'daily') {
        a.logs = Array.from({ length: 18 }, (_, k) => shift(today, k - 18)).filter((_, k) =>
          k < 12 ? (k + b + safeIndex) % 4 !== 0 : b < [3, 5, 2, 4, 3, 5][k - 12],
        )
        if (b === 0 || b === 3) a.logs.push(today)
      } else {
        const r = (i * 47 + b * 37 + i * b * 7 + safeIndex * 19) % 101
        const n = r >= 50 ? 1 : 0
        a.logs = Array.from({ length: n }, (_, j) =>
          shift(today, -7 - ((b * 11 + i * 3 + j * 13 + safeIndex * 5) % 53)),
        ).sort()
      }
    }),
  )
  return board
}

export function seed(today: string): Data {
  return {
    profile: { name: 'Deniz Yılmaz', avatar: '/deniz.jpg', monday: true, motion: true, appearance: 'ink' },
    board: sampleBoard(today),
  }
}
