import { useState, useEffect, useRef } from 'react'
import {
  boardRatio,
  percent,
  blank,
  validDate,
  validPeriod,
  validPlan,
  tasks,
  shortDate,
  type Board,
  type Item,
} from './model'
import { download } from './download'

function parseBackup(value: unknown) {
  const src = value as Board
  const check = (ok: unknown) => {
    if (!ok) throw Error('Geçersiz yedek')
  }
  const item = (i: Item) => {
    check(
      typeof i.name === 'string' &&
        i.name.length <= 60 &&
        typeof i.note === 'string' &&
        Array.isArray(i.logs) &&
        i.logs.every((d) => typeof d === 'string' && validDate(d)),
    )
    return { name: i.name, note: i.note, logs: [...new Set(i.logs)].sort() }
  }
  check(
    typeof src.start === 'string' &&
      typeof src.end === 'string' &&
      validPeriod(src) &&
      typeof src.monday === 'boolean' &&
      Array.isArray(src.branches) &&
      src.branches.length === 8,
  )
  const board = { ...blank('', src.start, src.monday), ...item(src), end: src.end }
  check(board.name.trim())
  for (const key of ['color', 'icon'] as const)
    if (Number.isInteger(src[key]) && src[key] >= 0 && src[key] < 8) board[key] = src[key]
  board.branches = src.branches.map((s) => {
    check(Array.isArray(s.actions) && s.actions.length === 8)
    return {
      ...item(s),
      actions: s.actions.map((a) => {
        check(
          ['daily', 'once', 'count', 'weekly', 'weekdays'].includes(a.mode) &&
            Array.isArray(a.weekdays) &&
            a.weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
            Number.isInteger(a.repeats) &&
            (!a.addedOn || validDate(a.addedOn)),
        )
        const action = {
          ...item(a),
          mode: a.mode,
          weekdays: [...new Set(a.weekdays)],
          repeats: a.repeats,
          addedOn: a.addedOn,
        }
        if (action.name.trim()) check(validPlan(action, board))
        return action
      }),
    }
  })
  board.branches.forEach((s, i) => {
    if (!s.name.trim() && s.actions.some((a) => a.name.trim())) s.name = 'Alt hedef ' + (i + 1)
  })
  return board
}
export function Backup({ restore, archives }: { restore: (b: Board) => void; archives: Board[] }) {
  const [preview, show] = useState<Board>()
  const [error, report] = useState('')
  const previewRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (preview) previewRef.current?.scrollIntoView({ block: 'start' })
  }, [preview])
  function inspect(value: unknown) {
    try {
      show(parseBackup(value))
      report('')
    } catch {
      show(undefined)
      report('Geçerli bir Mandala pano yedeği seç. Mevcut kayıtların değiştirilmedi.')
    }
  }
  return (
    <div className="review backup">
      <label>
        JSON yedeği yükle
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            if (file.size > 5_000_000) {
              show(undefined)
              report('Dosya 5 MB sınırını aşıyor.')
              return
            }
            try {
              inspect(JSON.parse(await file.text()))
            } catch {
              inspect(null)
            }
          }}
        />
      </label>
      {!!archives.length && <h4>Arşivler ({archives.length})</h4>}
      {archives.map((past) => (
        <details key={past.id}>
          <summary>
            {past.name} · {shortDate(past.end)} · {percent(boardRatio(past))}
          </summary>
          <button className="text" onClick={() => inspect(past)}>
            Arşivi incele
          </button>
          <button className="text" onClick={() => download(JSON.stringify(past))}>
            JSON indir
          </button>
        </details>
      ))}
      {error && <p role="alert">{error}</p>}
      {preview && (
        <div ref={previewRef} className="backup-detail">
          <h3>{preview.name}</h3>
          <p>
            {shortDate(preview.start)} – {shortDate(preview.end)} · {tasks([preview]).length} eylem
          </p>
          {preview.branches.map(
            (s, i) =>
              s.name && (
                <details key={i}>
                  <summary>{s.name}</summary>
                  {s.actions.map(
                    (a, j) =>
                      a.name && (
                        <p key={j}>
                          {a.name} · {a.logs.length} kayıt
                        </p>
                      ),
                  )}
                </details>
              ),
          )}
          <p>
            Son kontrolde onaylayana kadar mevcut panon değişmez. Günlük cihaz notları yedeğe dahil değildir.
          </p>
          <button className="secondary" onClick={() => restore(preview)}>
            Geri yüklemeyi incele
          </button>
        </div>
      )}
    </div>
  )
}
