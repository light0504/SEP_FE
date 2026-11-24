import { useEffect, useRef, type ReactNode } from 'react'

const modalStack: HTMLDivElement[] = []
let previousBodyOverflow = ''

export default function Modal({ title, busy, onClose, children, size = 'default' }: { title: string; busy: boolean; onClose: () => void; children: ReactNode; size?: 'default' | 'wide' }) {
  const root = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  const busyRef = useRef(busy)
  closeRef.current = onClose
  busyRef.current = busy
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const element = root.current
    if (modalStack.length === 0) previousBodyOverflow = document.body.style.overflow
    if (element) modalStack.push(element)
    element?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (modalStack.at(-1) !== element) return
      if (event.key === 'Escape' && !busyRef.current) { event.preventDefault(); closeRef.current() }
      if (event.key !== 'Tab') return
      const nodes = Array.from(element?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]') ?? []).filter(node => node.getClientRects().length > 0 && node.closest('[role="dialog"]') === element)
      if (!nodes?.length) { event.preventDefault(); return }
      const first = nodes[0], last = nodes[nodes.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); const index = element ? modalStack.indexOf(element) : -1; if (index >= 0) modalStack.splice(index, 1); document.body.style.overflow = modalStack.length ? 'hidden' : previousBodyOverflow; if (previous?.isConnected) previous.focus(); else modalStack.at(-1)?.focus() }
  }, [])
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={['modal operation-modal', size === 'wide' ? 'modal-wide' : ''].filter(Boolean).join(' ')}>
      <div className="modal-heading"><h2>{title}</h2><button type="button" className="close-button" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button></div>
      <div className="modal-body">{children}</div>
    </div>
  </div>
}
