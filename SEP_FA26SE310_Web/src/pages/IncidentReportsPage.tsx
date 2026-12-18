import '../styles/crewReports.css'
import { useEffect, useRef, useState } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import type { CrewReport, CrewReportSummary } from '../types/crewReports'
import { reportCategories, reportPriorities, reportStatuses, reportTimestamp } from '../utils/crewReports'
import IncidentReportDetail from '../components/reports/IncidentReportDetail'

const PAGE_SIZE = 10

export default function IncidentReportsPage({ request, write }: { request: AdminGet; write: AdminWrite }) {
  const [rows, setRows] = useState<CrewReportSummary[]>([])
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const detailAbort=useRef<AbortController|null>(null)
  useEffect(()=>()=>detailAbort.current?.abort(),[request])
  async function openReport(id:number){
    detailAbort.current?.abort();const controller=new AbortController();detailAbort.current=controller;setLoading(true);setError('')
    try{const report=await request<CrewReport>('/admin/reports/'+id,controller.signal);if(!controller.signal.aborted)setSelected(report)}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải báo cáo.')}finally{if(!controller.signal.aborted)setLoading(false)}
  }
  const [selected, setSelected] = useState<CrewReport | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(''); setRows([]); setHasNext(false)
    const path='/admin/reports?compact=true&page='+page+'&size='+PAGE_SIZE+(filter?'&status='+filter:'')
    request<{items:CrewReportSummary[];page:number;hasNext:boolean}>(path,controller.signal).then(result=>{
      if(controller.signal.aborted)return
      if(!result.items.length&&page>0){setPage(v=>v-1);return}
      setRows(result.items);setHasNext(result.hasNext)
    })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải báo cáo.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [request, page, filter, attempt])

  useEffect(() => {
    const update = () => setAttempt(value => value + 1)
    window.addEventListener('fbus:cancellation-reviewed', update)
    return () => window.removeEventListener('fbus:cancellation-reviewed', update)
  }, [])

  if (selected) return <IncidentReportDetail report={selected} write={write}
    onBack={() => { setSelected(null); setAttempt(value => value + 1) }}
    onUpdated={report => { setSelected(report); setAttempt(value => value + 1) }} />

  return <>
    <div className="operation-toolbar">
      <label className="report-filter">Trạng thái
        <select value={filter} disabled={loading} onChange={event => { setFilter(event.target.value); setPage(0) }}>
          <option value="">Tất cả</option>
          {Object.entries(reportStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="button" className="secondary-button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>Tải lại</button>
    </div>
    <section className="panel">
      {loading ? <p className="users-message" role="status">Đang tải…</p>
        : error ? <div className="users-message"><p role="alert" className="operation-error">{error}</p><button type="button" className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></div>
        : !rows.length ? <p className="users-message">Chưa có báo cáo.</p>
        : <div className="table-scroll"><table className="crew-reports-table">
          <thead><tr><th>Chuyến xe</th><th>Người gửi</th><th>Nội dung</th><th>Mức độ</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>{rows.map(item => <tr key={item.reportId}>
            <td><strong>{item.routeName}</strong><small>{item.vehicle} · {reportTimestamp(item.departureAt)}</small></td>
            <td>{item.reporter}<small>{reportTimestamp(item.createdAt)}</small></td>
            <td><strong>{reportCategories[item.category] || item.category}</strong>
              {item.cancellationRequested && <small className="report-cancellation-label">Yêu cầu hủy chuyến</small>}
              <span className="report-preview">{item.description}</span>
            </td>
            <td className={item.priority === 'URGENT' ? 'operation-error' : ''}>{reportPriorities[item.priority] || item.priority}</td>
            <td><span className={'report-status report-status-' + item.status.toLowerCase()}>{reportStatuses[item.status] || item.status}</span></td>
            <td><button type="button" className="secondary-button" aria-label={'Xem báo cáo ' + item.reportId} onClick={() => void openReport(item.reportId)}>Xem báo cáo</button></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
    {!loading && !error && (rows.length > 0 || page > 0) && <div className="report-pagination">
      <button type="button" className="secondary-button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Trước</button>
      <span aria-live="polite">Trang {page + 1}</span>
      <button type="button" className="secondary-button" disabled={!hasNext} onClick={() => setPage(value => value + 1)}>Sau</button>
    </div>}
  </>
}
