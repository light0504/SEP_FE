import { useEffect, useId, useRef } from 'react'

export default function TripNotice({ message, onClose }: { message: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const description = useId()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog ref={dialog} className="modal operation-modal trip-notice" role="alertdialog" aria-label="Thông báo" aria-describedby={description}
    onCancel={event => { event.preventDefault(); onClose() }}
    onKeyDown={event => { if (event.key === 'Escape' || event.key === 'Tab') event.stopPropagation() }}>
    <p id={description}>{message}</p>
    <div className="modal-actions"><button type="button" className="primary-button" autoFocus onClick={onClose}>Đóng</button></div>
  </dialog>
}
