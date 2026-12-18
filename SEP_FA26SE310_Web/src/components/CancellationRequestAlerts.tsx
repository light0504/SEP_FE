import { useEffect, useRef, useState } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import type { CrewReport, CrewReportSummary } from '../types/crewReports'
import CancellationDecisionPanel from './CancellationDecisionPanel'
import Modal from './Modal'
import '../styles/cancellationAlerts.css'

export default function CancellationRequestAlerts({ request, write }: { request: AdminGet; write: AdminWrite }) {
  const [rows, setRows] = useState<CrewReportSummary[]>([])
  const [expanded, setExpanded] = useState(true)
  const [selected, setSelected] = useState<CrewReport | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const seen = useRef(new Set<number>())
  const detailAbort=useRef<AbortController|null>(null)
  useEffect(()=>()=>detailAbort.current?.abort(),[request])

  useEffect(() => {
    let stopped = false, pending = false
    const controller = new AbortController()
    async function poll() {
      if (stopped || pending) return
      pending = true
      try {
        const items = await request<CrewReportSummary[]>('/admin/reports/cancellation-requests?compact=true', controller.signal)
        if (stopped) return
        if (items.some(item => !seen.current.has(item.reportId))) setExpanded(true)
        items.forEach(item => seen.current.add(item.reportId))
        setRows(items); setError('')
      } catch (failure) { if (!stopped) setError(failure instanceof Error ? failure.message : 'Không thể tải yêu cầu hủy.') }
      finally { pending = false }
    }
    void poll()
    const focus = () => { void poll() }
    window.addEventListener('focus', focus)
    window.addEventListener('fbus:cancellation-reviewed', focus)
    return () => { stopped = true; controller.abort(); window.removeEventListener('focus', focus); window.removeEventListener('fbus:cancellation-reviewed', focus) }
  }, [request, version])

  async function openReport(id:number){
    detailAbort.current?.abort();const controller=new AbortController();detailAbort.current=controller;setBusy(true);setError('')
    try{const report=await request<CrewReport>('/admin/reports/'+id,controller.signal);if(!controller.signal.aborted)setSelected(report)}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải báo cáo.')}finally{if(!controller.signal.aborted)setBusy(false)}
  }
  return <>
    {(rows.length > 0 || error) && <aside className="cancellation-alert" role="alert" aria-live="assertive">
      {error ? <><p>{error}</p><button className="secondary-button" onClick={() => setVersion(value => value + 1)}>Thử lại</button></>
        : expanded ? <>
          <div className="cancellation-alert-heading"><strong>{rows.length} yêu cầu hủy chuyến</strong><button type="button" aria-label="Thu gọn thông báo" onClick={() => setExpanded(false)}>×</button></div>
          <p>{rows[0].routeName} · {rows[0].vehicle}</p>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void openReport(rows[0].reportId)}>Xử lý</button>
        </> : <button type="button" className="secondary-button" onClick={() => setExpanded(true)}>{rows.length} yêu cầu hủy chuyến</button>}
    </aside>}
    {selected && <Modal title="Yêu cầu hủy chuyến" busy={busy} onClose={() => setSelected(null)}>
      <div className="report-facts"><strong>{selected.routeName}</strong><span>{selected.vehicle} · {selected.reporter}</span><span>{new Date(selected.departureAt + '+07:00').toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</span></div>
      <p className="report-description">{selected.description}</p>
      <CancellationDecisionPanel report={selected} write={write} onBusy={setBusy}
        onUpdated={() => { setSelected(null); setVersion(value => value + 1) }} />
    </Modal>}
  </>
}
