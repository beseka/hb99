import { useId, useRef, useEffect } from 'react'
import { LogOut, Trash2 } from 'lucide-react'

type Props = {
  title: string
  description: string
  action: string
  onCancel: () => void
  onConfirm: () => void
  logout?: boolean
}

export function Confirmation({ title, description, action, onCancel, onConfirm, logout }: Props) {
  const id = useId()
  const cancel = useRef<HTMLButtonElement>(null)
  const Icon = logout ? LogOut : Trash2
  useEffect(() => {
    cancel.current?.focus({ preventScroll: true })
    cancel.current?.closest('.decision')?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <div
      className="decision"
      role="group"
      aria-labelledby={id}
      aria-describedby={id + '-detail'}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onCancel()
        }
      }}
    >
      <div className="decision-heading">
        <Icon aria-hidden="true" />
        <strong id={id}>{title}</strong>
      </div>
      <p id={id + '-detail'}>{description}</p>
      <div className="decision-actions">
        <button ref={cancel} type="button" onClick={onCancel}>
          Vazgeç
        </button>
        <button type="button" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </div>
  )
}
