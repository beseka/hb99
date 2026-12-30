import { useState, useRef } from 'react'
import {
  cells,
  tasks,
  emptyAction,
  label,
  actionRatio,
  branchRatio,
  boardRatio,
  percent,
  due,
  dateKey,
  validPlan,
  shortDate,
  type Board,
  type Task,
} from './model'

export function exportBoard(board: Board) {
  const canvas = document.createElement('canvas')
  canvas.width = 2100
  canvas.height = 2300
  const c = canvas.getContext('2d')!
  c.fillStyle = '#faf7f1'
  c.fillRect(0, 0, 2100, 2300)
  c.fillStyle = '#bf3728'
  c.font = 'bold 34px sans-serif'
  c.fillText('Mandala', 65, 72)
  c.fillStyle = '#271f18'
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
      c.fillStyle = b < 0 ? '#bd3728' : !action ? '#f4c4b8' : ratio >= 1 ? '#f8ddd4' : '#fff'
      c.beginPath()
      c.roundRect(x, y, 207, 207, 15)
      c.fill()
      c.strokeStyle = '#e4dbd0'
      c.stroke()
      c.fillStyle = b < 0 ? '#fff' : '#271f18'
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
  canvas.toBlob((blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.download = 'mandala-pano.png'
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 3000)
  })
}
export function BoardList({
  board,
  save,
  open,
}: {
  board: Board
  save?: (b: Board) => void
  open: (cell: { b: number; a?: number }) => void
}) {
  const [filter, filterBy] = useState('all')
  const [selected, choose] = useState<number[]>([])
  const dragging = useRef<Task | null>(null)
  function reorder(b: number, a: number) {
    const src = dragging.current
    if (!src || !save || src.board !== board || (src.b === b && src.a === a)) return
    const next = structuredClone(board)
    const prev = next.branches[src.b].actions[src.a]
    const dest = next.branches[b].actions[a]
    next.branches[b].actions[a] = { ...prev, id: dest.id }
    next.branches[src.b].actions[src.a] = { ...dest, id: prev.id }
    dragging.current = null
    choose([])
    save(next)
  }
  const [target, to] = useState(0)
  const [error, report] = useState('')
  const visible = (t: Task) =>
    filter === 'all' ||
    (filter === 'today' ? due(t.action, board, dateKey()) : actionRatio(t.action, board) < 1)
  function apply(mode: string) {
    const next = structuredClone(board)
    const sources = tasks([next]).filter((t) => selected.includes(t.b * 8 + t.a))
    const free = next.branches[target].actions.filter((a) => !label(a))
    if (['move', 'copy'].includes(mode) && free.length < sources.length) {
      report('Bu alanda yeterli boş kare yok.')
      return
    }
    if (mode === 'delete' && !window.confirm('Seçilen eylemler ve kayıtları silinsin mi?')) return
    for (const t of sources) {
      const a = t.action
      if (mode === 'move' || mode === 'copy') {
        const dest = free.shift()!
        Object.assign(dest, {
          ...a,
          id: dest.id,
          logs: mode === 'move' ? a.logs : [],
          addedOn: mode === 'move' ? a.addedOn : dateKey(),
        })
      }
      if (mode === 'delete' || mode === 'move') Object.assign(a, emptyAction())
      if (mode === 'daily' || mode === 'once' || mode === 'weekly')
        Object.assign(a, { mode, repeats: 1, weekdays: [] })
    }
    if (mode === 'copy' && free.slice(0, sources.length).some((a) => !validPlan(a, next))) {
      report('Kalan süre bu tekrar planına yetmiyor. Önce süreyi veya sıklığı değiştir.')
      return
    }
    save?.(next)
    choose([])
    report('')
  }
  return (
    <div className="board-list">
      <div className="flex wrap">
        <select
          aria-label="Eylem filtresi"
          value={filter}
          onChange={(e) => {
            filterBy(e.target.value)
            choose([])
          }}
        >
          <option value="all">Tüm eylemler</option>
          <option value="open">Tamamlanmamış</option>
          <option value="today">Bugün yapılabilir</option>
        </select>
        {save && <small>Toplu düzenlemek için seç. İki eylemi sürükleyerek yer değiştirebilirsin.</small>}
      </div>
      {!!selected.length && (
        <section className="panel batch">
          <h3>{selected.length} eylem seçildi</h3>
          <select aria-label="Hedef alan" value={target} onChange={(e) => to(+e.target.value)}>
            {board.branches.map((s, i) => (
              <option key={i} value={i}>
                {s.name || 'Alt hedef ' + (i + 1)}
              </option>
            ))}
          </select>
          <div className="flex wrap">
            {Object.entries({
              move: 'Taşı',
              copy: 'Çoğalt',
              daily: 'Her gün',
              weekly: 'Haftada bir',
              once: 'Tek sefer',
              delete: 'Sil',
            }).map(([k, name]) => (
              <button key={k} className="secondary" onClick={() => apply(k)}>
                {name}
              </button>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      {board.branches.map((s, b) => (
        <details key={b} className="panel" open={filter !== 'all'}>
          <summary>
            {s.name || 'Alt hedef ' + (b + 1)} · {percent(branchRatio(s, board))}
          </summary>
          {save && (
            <button className="text" onClick={() => open({ b })}>
              Alt hedefi düzenle
            </button>
          )}
          {s.actions.map((action, a) => {
            const id = b * 8 + a
            if (!action.name) return null
            if (!visible({ board, branch: s, b, a, action })) return null
            return (
              <div
                key={a}
                className="flex"
                draggable={!!save}
                onDragStart={(e) => {
                  dragging.current = { board, branch: s, b, a, action }
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => (dragging.current = null)}
                onDragOver={(e) => {
                  if (dragging.current) e.preventDefault()
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  reorder(b, a)
                }}
              >
                {save && (
                  <input
                    type="checkbox"
                    aria-label={action.name + ' seç'}
                    checked={selected.includes(id)}
                    onChange={(e) =>
                      choose(e.target.checked ? [...selected, id] : selected.filter((i) => i !== id))
                    }
                  />
                )}
                <button onClick={() => open({ b, a })}>
                  {action.name} <small>{percent(actionRatio(action, board))}</small>
                </button>
              </div>
            )
          })}
          {save && s.actions.some((a) => !label(a)) && (
            <button className="text" onClick={() => open({ b, a: s.actions.findIndex((a) => !label(a)) })}>
              + Eylem ekle
            </button>
          )}
        </details>
      ))}
    </div>
  )
}
