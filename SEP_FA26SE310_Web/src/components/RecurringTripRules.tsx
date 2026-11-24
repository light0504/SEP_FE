import { useEffect, useRef, useState } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import type { RecurringTripRule } from '../types/transport'
import { dateLabel } from '../utils/calendar'
import '../styles/tripRecurrence.css'
export default function RecurringTripRules({ request, write, onChanged }: { request: AdminGet; write: AdminWrite; onChanged: () => void }) {
  const [items, setItems] = useState<RecurringTripRule[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(''), [busy, setBusy] = useState(false), [attempt, setAttempt] = useState(0)
  const busyRef = useRef(false)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('')
    request<RecurringTripRule[]>('/admin/trips/recurring', controller.signal).then(data => { if (!controller.signal.aborted) setItems(data) }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải lịch lặp.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [request, attempt])
  async function toggle(item: RecurringTripRule) {
    if (busyRef.current) return
    if (item.status === 'ACTIVE' && !window.confirm('Tạm dừng lịch lặp? Giữ các chuyến đã tạo.')) return
    busyRef.current = true; setBusy(true); setError('')
    try { const updated = await write<RecurringTripRule>('PUT', '/admin/trips/recurring/' + item.ruleId + '/status', { status: item.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }); setItems(current => current.map(row => row.ruleId === item.ruleId ? updated : row)); onChanged() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể cập nhật lịch lặp.') }
    finally { busyRef.current = false; setBusy(false) }
  }
  return <section className="panel recurrence-rules"><div className="recurrence-rules-heading"><h2>Lịch lặp</h2><button className="secondary-button" disabled={loading || busy} onClick={() => setAttempt(value => value + 1)}>Tải lại</button></div>
    {error ? <p role="alert" className="operation-error">{error}</p> : null}{loading ? <p role="status">Đang tải…</p> : !items.length && !error ? <p>Chưa có lịch lặp.</p> : null}
    {items.length > 0 ? <div className="table-scroll"><table><thead><tr><th>Tuyến / Xe</th><th>Lặp lại</th><th>Đã tạo</th><th>Trạng thái</th><th /></tr></thead><tbody>{items.map(item => <tr key={item.ruleId}><td><strong>{item.routeName}</strong><small>{item.vehicle} · {item.time.slice(0, 5)} · Slot {item.slot}</small></td><td>Mỗi {item.intervalWeeks} tuần · {item.weekdays.map(day => day === 7 ? 'CN' : 'T' + (day + 1)).join(', ')}<small>{item.endType === 'NEVER' ? 'Đến cuối học kỳ' : item.endType === 'COUNT' ? 'Sau ' + item.occurrences + ' lần' : item.endType === 'WEEKS' ? 'Sau ' + item.weeks + ' tuần' : 'Đến ' + dateLabel(item.untilDate!)}</small></td><td>{item.generatedCount} chuyến<small>Đã xử lý đến {dateLabel(item.generatedThrough)}</small></td><td>{item.status === 'ACTIVE' ? 'Đang lặp' : item.status === 'PAUSED' ? 'Tạm dừng' : 'Đã kết thúc tạo'}{item.lastError ? <small role="alert" className="recurrence-rule-error">{item.lastError}</small> : null}</td><td>{item.status !== 'COMPLETED' ? <button className="secondary-button" disabled={busy} onClick={() => { void toggle(item) }}>{item.status === 'ACTIVE' ? 'Tạm dừng' : 'Tiếp tục'}</button> : null}</td></tr>)}</tbody></table></div> : null}
  </section>
}
