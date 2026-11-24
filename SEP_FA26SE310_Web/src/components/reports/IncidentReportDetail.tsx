import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { CrewReport } from '../../types/crewReports'
import type { AdminWrite } from '../../services/apiClient'
import { reportCategories, reportPriorities, reportStatuses, reportTimestamp } from '../../utils/crewReports'
import CancellationDecisionPanel from '../CancellationDecisionPanel'

export default function IncidentReportDetail({ report, write, onBack, onUpdated }: {
  report: CrewReport; write: AdminWrite; onBack: () => void; onUpdated: (report: CrewReport) => void
}) {
  const [status, setStatus] = useState(report.status)
  const [resolution, setResolution] = useState(report.resolution || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const saving = useRef(false)
  const decisionPending = report.cancellationDecision === 'PENDING'
  const decisionFinal = report.cancellationDecision === 'APPROVED' || report.cancellationDecision === 'DECLINED'

  useEffect(() => { setStatus(report.status); setResolution(report.resolution || '') }, [report])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (saving.current || busy) return
    saving.current = true; setBusy(true); setError(''); setNotice('')
    try {
      const updated = await write<CrewReport>('PUT', '/admin/reports/' + report.reportId, { status, resolution: resolution.trim() })
      onUpdated(updated); setNotice('Đã lưu')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể lưu.') }
    finally { saving.current = false; setBusy(false) }
  }

  return <section className="panel crew-report-detail">
    <div className="report-detail-heading">
      <button type="button" className="secondary-button" disabled={busy} onClick={onBack}>‹ Báo cáo sự cố</button>
      <span className={'report-status report-status-' + report.status.toLowerCase()}>{reportStatuses[report.status] || report.status}</span>
    </div>
    <section className="report-detail-section">
      <h3>Chuyến xe</h3>
      <dl className="report-detail-facts">
        <div><dt>Tuyến</dt><dd>{report.routeName}</dd></div>
        <div><dt>Mã chuyến</dt><dd>{report.tripCode}</dd></div>
        <div><dt>Xe</dt><dd>{report.vehicle}</dd></div>
        <div><dt>Khởi hành</dt><dd>{reportTimestamp(report.departureAt)}</dd></div>
        <div><dt>Người gửi</dt><dd>{report.reporter}</dd></div>
        <div><dt>Gửi lúc</dt><dd>{reportTimestamp(report.createdAt)}</dd></div>
      </dl>
    </section>
    <section className="report-detail-section">
      <h3>Nội dung báo cáo</h3>
      <dl className="report-detail-facts">
        <div><dt>Loại sự cố</dt><dd>{reportCategories[report.category] || report.category}</dd></div>
        <div><dt>Mức độ</dt><dd className={report.priority === 'URGENT' ? 'operation-error' : ''}>{reportPriorities[report.priority] || report.priority}</dd></div>
        {report.location && <div><dt>Vị trí</dt><dd>{report.location}</dd></div>}
      </dl>
      <p className="report-description">{report.description}</p>
      {report.cancellationRequested && <div className="report-cancellation-request">
        <strong>Yêu cầu hủy chuyến</strong>
        <CancellationDecisionPanel report={report} write={write} onBusy={setBusy} disabled={busy}
          onUpdated={updated => { onUpdated(updated); setError(''); setNotice('Đã xử lý yêu cầu') }} />
      </div>}
    </section>
    <section className="report-detail-section">
      <h3>Xử lý</h3>
      <form onSubmit={save}>
        <fieldset disabled={busy} className="operation-fields">
          <label>Trạng thái<select value={status} disabled={decisionFinal} onChange={event => setStatus(event.target.value)}>
            {Object.entries(reportStatuses).map(([value, label]) => <option key={value} value={value} disabled={decisionPending && value === 'RESOLVED'}>{label}</option>)}
          </select></label>
          <label>Kết quả xử lý{status === 'RESOLVED' ? ' *' : ''}
            <textarea required={status === 'RESOLVED'} maxLength={500} value={resolution} onChange={event => setResolution(event.target.value)} rows={4} />
          </label>
        </fieldset>
        {report.updatedAt && <p className="report-audit">{report.resolvedBy || 'Admin'} · {reportTimestamp(report.updatedAt)}</p>}
        {error && <p role="alert" className="operation-error">{error}</p>}
        {notice && <p role="status" className="operation-notice">{notice}</p>}
        <div className="modal-actions"><button className="primary-button" disabled={busy || (status === 'RESOLVED' && !resolution.trim())}>{busy ? 'Đang lưu…' : 'Lưu'}</button></div>
      </form>
    </section>
  </section>
}
