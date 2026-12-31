import { useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { Confirmation } from './Confirmation'
import { boardRatio, percent, shortDate, tasks, type Board } from './model'

export function Archives({
  archives,
  hasActive,
  onRestore,
  onDelete,
}: {
  archives: Board[]
  hasActive: boolean
  onRestore?: (board: Board) => Promise<void> | void
  onDelete?: (board: Board) => Promise<void> | void
}) {
  const [confirming, setConfirming] = useState<{ id: string; action: 'restore' | 'delete' } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function run(board: Board, action: 'restore' | 'delete') {
    const key = board.id || board.name
    setBusyId(key)
    try {
      if (action === 'restore') await onRestore?.(board)
      else await onDelete?.(board)
      setConfirming(null)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="archives review">
      <h4>Arşivler ({archives.length})</h4>
      <p>Arşivlenen panoların burada saklanır. İstediğin zaman geri yükleyebilir veya kalıcı olarak silebilirsin.</p>
      {archives.map((board, index) => {
        const key = board.id || `${board.name}-${index}`
        const isConfirming = confirming?.id === key ? confirming.action : null
        const busy = busyId === key
        return (
          <details key={key}>
            <summary>
              {board.name} · {shortDate(board.end)} · {percent(boardRatio(board))}
            </summary>
            <p>
              {shortDate(board.start)} – {shortDate(board.end)} · {tasks([board]).length} eylem
            </p>
            {(onRestore || onDelete) && !isConfirming && (
              <div className="archive-actions">
                {onRestore && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => setConfirming({ id: key, action: 'restore' })}
                  >
                    <RotateCcw />
                    Geri yükle
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => setConfirming({ id: key, action: 'delete' })}
                  >
                    <Trash2 />
                    Arşivden sil
                  </button>
                )}
              </div>
            )}
            {isConfirming === 'restore' && (
              <Confirmation
                title="Arşivdeki pano geri yüklensin mi?"
                description={
                  hasActive
                    ? `“${board.name}” panosu tüm kayıtlarıyla tekrar aktif olacak; mevcut aktif panon arşive taşınacak.`
                    : `“${board.name}” panosu tüm kayıtlarıyla tekrar aktif olacak.`
                }
                action={busy ? 'Geri yükleniyor…' : 'Geri yükle'}
                onCancel={() => !busy && setConfirming(null)}
                onConfirm={() => void run(board, 'restore')}
              />
            )}
            {isConfirming === 'delete' && (
              <Confirmation
                title="Arşivdeki pano silinsin mi?"
                description={`“${board.name}” panosu ve tüm ilerleme kayıtları kalıcı olarak silinecek. Bu işlem geri alınamaz.`}
                action={busy ? 'Siliniyor…' : 'Kalıcı olarak sil'}
                onCancel={() => !busy && setConfirming(null)}
                onConfirm={() => void run(board, 'delete')}
              />
            )}
            {board.branches.map(
              (branch, i) =>
                branch.name && (
                  <details key={i}>
                    <summary>{branch.name}</summary>
                    {branch.actions.map(
                      (action, j) =>
                        action.name && (
                          <p key={j}>
                            {action.name} · {action.logs.length} kayıt
                          </p>
                        ),
                    )}
                  </details>
                ),
            )}
          </details>
        )
      })}
    </section>
  )
}
