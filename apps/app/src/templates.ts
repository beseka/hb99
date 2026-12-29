import { templates } from '@mandala/content'
import { blank, shift, type Data, allDays } from './model'

export { templates }

export function fromTemplate(i: number, today: string) {
  const t = templates[i]
  const board = blank(t.name, today)
  board.icon = board.color = i
  t.rows.forEach((row, b) => {
    const [title, ...actions] = row.split('|')
    board.branches[b].name = title
    actions.forEach((name, a) => {
      const action = board.branches[b].actions[a]
      action.name = name
      action.once = ''
      const daily = a === 0 && b < (i === 2 ? 2 : 3)
      action.weekdays = daily ? [...allDays] : []
      action.target = daily ? 28 : 1
      action.weeks = daily ? 4 : undefined
    })
  })
  return board
}

export function seed(today: string): Data {
  const board = fromTemplate(0, today)
  board.sample = true
  board.branches.forEach((branch, b) =>
    branch.actions.forEach((a, i) => {
      a.start = shift(today, -60)
      if (i === 0 && b < 5) {
        a.weeks = 4
        a.weekdays = [...allDays]
        a.target = 28
        a.start = shift(today, -18)
        a.logs = Array.from({ length: 18 }, (_, k) => shift(today, k - 18)).filter((_, k) =>
          k < 12 ? (k + b) % 4 !== 0 : b < [3, 5, 2, 4, 3, 5][k - 12],
        )
        if (b === 0 || b === 3) a.logs.push(today)
      } else {
        const r = (i * 47 + b * 37 + i * b * 7) % 101
        a.target = 3
        const n = Math.min(3, Math.floor(r / 21))
        a.logs = Array.from({ length: n }, (_, j) =>
          shift(today, -7 - ((b * 11 + i * 3 + j * 13) % 53)),
        ).sort()
      }
    }),
  )
  return {
    profile: { name: 'Deniz Yılmaz', avatar: '/deniz.jpg', monday: true, motion: true, appearance: 'ink' },
    board,
  }
}
