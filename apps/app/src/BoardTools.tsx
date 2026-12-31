import { brandName } from '@mandala/config'
import { downloadBlob } from './download'
import { cells, actionRatio, branchRatio, boardRatio, percent, shortDate, type Board } from './model'

export function exportBoard(board: Board) {
  const canvas = document.createElement('canvas')
  canvas.width = 2100
  canvas.height = 2300
  const c = canvas.getContext('2d')!
  const styles = getComputedStyle(document.querySelector('.app')!)
  const color = (name: string) => styles.getPropertyValue('--' + name).trim()
  c.fillStyle = color('paper')
  c.fillRect(0, 0, 2100, 2300)
  c.fillStyle = color('primary')
  c.font = 'bold 34px sans-serif'
  c.fillText(brandName, 65, 72)
  c.fillStyle = color('ink')
  c.font = '64px Georgia'
  c.fillText(board.name, 65, 158, 1960)
  c.font = '32px sans-serif'
  c.fillText(
    shortDate(board.start) + ' – ' + shortDate(board.end) + '   ·   ' + percent(boardRatio(board)),
    65,
    216,
  )
  c.textAlign = 'center'
  cells.forEach((block, i) =>
    cells.forEach((slot, j) => {
      const x = 65 + (i % 3) * 660 + (j % 3) * 215,
        y = 272 + Math.floor(i / 3) * 660 + Math.floor(j / 3) * 215
      const b = block === -1 ? slot : block
      const branch = board.branches[b]
      const action = block !== -1 && slot !== -1 ? branch.actions[slot] : null
      const name = action?.name ?? branch?.name ?? board.name
      const ratio = action
        ? actionRatio(action, board)
        : branch
          ? branchRatio(branch, board)
          : boardRatio(board)
      c.fillStyle =
        b < 0 ? color('primary') : !action ? color('subtle') : ratio >= 1 ? color('light') : color('surface')
      c.beginPath()
      c.roundRect(x, y, 207, 207, 15)
      c.fill()
      c.strokeStyle = color('line')
      c.stroke()
      c.fillStyle = b < 0 ? color('on-accent') : color('ink')
      c.font = 'bold 24px sans-serif'
      const lines: string[] = []
      for (const word of name.split(/\s+/)) {
        const line = lines.at(-1)
        if (line && c.measureText(line + ' ' + word).width < 189) lines[lines.length - 1] += ' ' + word
        else lines.push(word)
      }
      if (lines.length > 5) lines.splice(4, lines.length - 4, lines.slice(4).join(' '))
      lines.forEach((line, k) => c.fillText(line, x + 103, y + 94 + (k - (lines.length - 1) / 2) * 28, 188))
      c.font = '21px sans-serif'
      if (name) c.fillText(percent(ratio), x + 103, y + 184)
    }),
  )
  canvas.toBlob((blob) => downloadBlob(blob, 'mandala-up-pano.png'))
}
