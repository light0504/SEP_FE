import { useRef, useState, type FormEvent } from 'react'
import type { CrewReport } from '../types/crewReports'
import type { AdminWrite } from '../services/apiClient'
import Modal from './Modal'

export default function CancellationDecisionPanel({ report, write, onUpdated, onBusy, disabled = false }: {
  report: CrewReport; write: AdminWrite; onUpdated: (report: CrewReport) => void;
  onBusy?: (busy: boolean) => void; disabled?: boolean
}) {
  const [decision, setDecision] = useState<'approve' | 'decline' | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  if (!report.cancellationRequested) return null
  if (report.cancellationDecision === 'APPROVED' || report.tripStatus === 'CANCELLED') return <p>Chuyến đã hủy</p>
  if (report.cancellationDecision === 'DECLINED') return <p>Đã từ chối yêu cầu hủy</p>
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving.current || !decision || !reason.trim()) return
    saving.current = true; setBusy(true); onBusy?.(true); setError('')
    try {
      const updated = await write<CrewReport>('POST', '/admin/reports/' + report.reportId + '/' + decision + '-cancellation', { reason: reason.trim() })
      setDecision(null); onUpdated(updated); window.dispatchEvent(new Event('fbus:cancellation-reviewed'))
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Không thể xử lý yêu cầu.') }
    finally { saving.current = false; setBusy(false); onBusy?.(false) }
  }
  function open(value: 'approve' | 'decline') {
    setDecision(value); setError(''); setReason(value === 'approve' ? report.description.slice(0, 500) : '')
  }
  return <div className="report-cancellation-actions">
    <button type="button" className="primary-button" disabled={disabled || busy} onClick={() => open('approve')}>Duyệt hủy chuyến</button>
    <button type="button" className="secondary-button" disabled={disabled || busy} onClick={() => open('decline')}>Từ chối</button>
    {decision && <Modal title={decision === 'approve' ? 'Duyệt hủy chuyến?' : 'Từ chối yêu cầu?'} busy={busy} onClose={() => setDecision(null)}>
      <form onSubmit={submit}>
        <label className="semester-reason">Lý do<textarea value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={3} disabled={busy} required /></label>
        {error && <p role="alert" className="operation-error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => setDecision(null)}>Quay lại</button>
          <button className="primary-button" disabled={busy || !reason.trim()}>{busy ? 'Đang xử lý…' : decision === 'approve' ? 'Duyệt và hủy chuyến' : 'Từ chối'}</button>
        </div>
      </form>
    </Modal>}
  </div>
}
