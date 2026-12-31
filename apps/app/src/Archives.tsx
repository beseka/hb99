import { boardRatio, percent, shortDate, tasks, type Board } from './model'

export function Archives({ archives }: { archives: Board[] }) {
  return (
    <section className="archives review">
      <h4>Arşivler ({archives.length})</h4>
      <p>Arşivlenen panolar 30 gün sonra kalıcı olarak silinir.</p>
      {archives.map((board) => (
        <details key={board.id}>
          <summary>
            {board.name} · {shortDate(board.end)} · {percent(boardRatio(board))}
          </summary>
          <p>
            {shortDate(board.start)} – {shortDate(board.end)} · {tasks([board]).length} eylem
          </p>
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
      ))}
    </section>
  )
}
