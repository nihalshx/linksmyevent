import { Icon } from '@linksmyevent/ui'
import { useEffect, useRef, type ReactNode } from 'react'

/** Detail panel: slides in from the right on desktop, full screen on phones. <dialog> for focus + Escape. */
export function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-label={title}
      // React passes a nested dialog's close event up the tree; only our own dialog closing counts.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="drawer-inner">
          <div className="drawer-head">
            <h2 className="drawer-title">{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
          <div className="drawer-body">{children}</div>
        </div>
      )}
    </dialog>
  )
}

/** Label + value pairs at the top of a drawer. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="facts">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
