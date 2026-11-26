import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Kind = 'ok' | 'error'
const Ctx = createContext<(message: string, kind?: Kind) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string; kind: Kind }[]>([])
  const box = useRef<HTMLDivElement>(null)
  const show = useCallback((message: string, kind: Kind = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((list) => [...list.slice(-2), { id, message, kind }])
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500)
  }, [])

  // Sheets and drawers are <dialog>s in the browser's top layer, above any z-index. The toast box is
  // a popover so it can be there too; re-opening it puts it above whatever dialog opened since.
  const newest = items.at(-1)?.id
  useEffect(() => {
    const el = box.current
    if (!el || typeof el.showPopover !== 'function') return
    try {
      if (el.matches(':popover-open')) el.hidePopover()
      el.showPopover()
    } catch {
      // not connected yet, or popovers unsupported: the toast still shows, just under dialogs
    }
  }, [newest])

  return (
    <Ctx.Provider value={show}>
      {children}
      <div ref={box} popover="manual" className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast" data-kind={t.kind}>
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
