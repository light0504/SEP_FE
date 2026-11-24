import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useSemester } from '../../context/SemesterContext'
import type { Semester } from '../../context/SemesterContext'
import { createMockReports } from '../../mocks/reports'
import type { ReportFilters, ReportGroup, ReportGroupRow, ReportSelection } from '../../types/reporting'
import { downloadReportCsv, filterReportTrips, reportGroups, reportNumber, reportPercent, selectReportTrips, summarizeReport } from '../../services/reporting'
import { addDays, dateLabel } from '../../utils/calendar'
import ReportMetrics from './ReportMetrics'
import ReportTripList from './ReportTripList'
import ReportSlotSummary, { type SlotReportView } from './ReportSlotSummary'
import TripReportDetail from './TripReportDetail'
import '../../styles/operationalReports.css'

const groups: { id: ReportGroup; label: string }[] = [
  { id: 'route', label: 'Tuyến' }, { id: 'stop', label: 'Điểm đón' },
  { id: 'driver', label: 'Tài xế' }, { id: 'vehicle', label: 'Xe' },
]

function downloadGroups(rows: ReportGroupRow[], filters: ReportFilters, label: string, routeName: string) {
  const stop = rows[0]?.group === 'stop'
  const header = [label, 'Hành khách riêng', 'Lượt khách', 'Xe hoạt động', stop ? 'Lượt xe ghé đón' : 'Chuyến hoàn thành', 'Chuyến hủy',
    ...(!stop ? ['Quãng đường (km)', 'Thời gian lái (phút)', 'Hiệu suất ghế (%)', 'Đúng giờ (%)'] : [])]
  const content: unknown[][] = [
    ['DỮ LIỆU MÔ PHỎNG'], ['Từ ngày', filters.from, 'Đến ngày', filters.to], ['Tuyến', routeName], header,
    ...rows.map(row => {
      const s = row.summary
      return [row.name, s.passengers, s.boardings, s.vehicles, s.completed, s.cancelled,
        ...(!stop ? [s.distanceKm, s.drivingMinutes, s.utilization === null ? '' : (s.utilization * 100).toFixed(2), s.onTime === null ? '' : (s.onTime * 100).toFixed(2)] : [])]
    }),
    ['Quy ước', 'Hành khách riêng không cộng dồn giữa các nhóm. Đúng giờ: đến trễ tối đa 5 phút. Hiệu suất: hành khách-km / ghế-km.'],
  ]
  downloadReportCsv(content, 'fbus-bao-cao-mock-' + filters.from + '-' + filters.to + '.csv')
}

export default function OperationalReports(){
 const {semester}=useSemester()
 const today=addDays(createMockReports().to,0)
 if(!semester||semester.startDate>today||semester.endDate<addDays(today,-41))return <div className="operational-reports"><div className="or-source"><span>Dữ liệu mô phỏng</span></div><p>Chưa có dữ liệu mô phỏng trong học kỳ này.</p></div>
 return <ReportDashboard semester={semester}/>
}
function ReportDashboard({semester}:{semester:Semester}) {
  const [data] = useState(() => {const source=createMockReports();return {...source,from:source.from<semester.startDate?semester.startDate:source.from,to:source.to>semester.endDate?semester.endDate:source.to,trips:source.trips.filter(trip=>trip.date>=semester.startDate&&trip.date<=semester.endDate)}})
  const [filters, setFilters] = useState<ReportFilters>({ from: addDays(data.to, -6)<data.from?data.from:addDays(data.to, -6), to: data.to, routeId: '' })
  const [draft, setDraft] = useState(filters)
  const [error, setError] = useState('')
  const [slotView, setSlotView] = useState<SlotReportView>({ period: 'day', page: 0 })
  const [group, setGroup] = useState<ReportGroup>('route')
  const [selection, setSelection] = useState<ReportSelection | null>(null)
  const [tripId, setTripId] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const trips = useMemo(() => filterReportTrips(data, filters), [data, filters])
  const rows = useMemo(() => reportGroups(trips, data, group), [trips, data, group])
  const selectedTrips = selection ? selectReportTrips(trips, data, selection) : trips
  const summary = summarizeReport(selectedTrips, data, selection?.group === 'stop' ? selection.id : undefined)
  const trip = tripId ? selectedTrips.find(item => item.id === tripId) : null
  const stateKey = filters.from + filters.to + filters.routeId + (selection?.group ?? '') + (selection?.id ?? '')
  function focusHeading() { window.requestAnimationFrame(() => heading.current?.focus()) }
  function apply(event: FormEvent) {
    event.preventDefault()
    if (!draft.from || !draft.to) { setError('Chọn khoảng ngày.'); return }
    if (draft.from > draft.to) { setError('Ngày kết thúc phải từ ngày bắt đầu.'); return }
    if (draft.from < data.from || draft.to > data.to) { setError('Chọn ngày trong khoảng dữ liệu mô phỏng.'); return }
    setFilters({ ...draft }); setSelection(null); setTripId(null); setSlotView(previous => ({ ...previous, page: 0 })); setError('')
  }
  function quick(days: number) {
    const next = { ...filters, from: addDays(data.to, 1 - days)<data.from?data.from:addDays(data.to,1-days), to: data.to }
    setDraft(next); setFilters(next); setSelection(null); setTripId(null); setError('')
  }
  function openTrip(id: string) { setTripId(id); focusHeading() }
  function openGroup(row: ReportSelection) { setSelection({ group: row.group, id: row.id, name: row.name }); setTripId(null); focusHeading() }
  const days = Array.from({ length: Math.round((Date.parse(filters.to) - Date.parse(filters.from)) / 86400000) + 1 }, (_, i) => {
    const date = addDays(filters.from, i)
    const boardings = trips.filter(item => item.date === date).reduce((sum, item) => sum + item.boardings.length, 0)
    return { date, boardings }
  })
  const peak = Math.max(1, ...days.map(item => item.boardings))
  return <div className="operational-reports">
    <div className="or-source"><span>Dữ liệu mô phỏng</span><small>{dateLabel(data.from)} – {dateLabel(data.to)}</small></div>
    <form className="or-filters" onSubmit={apply}>
      <label>Từ ngày<input type="date" required min={data.from} max={data.to} value={draft.from} onInput={event => { const from = event.currentTarget.value; setDraft(previous => ({ ...previous, from })) }} /></label>
      <label>Đến ngày<input type="date" required min={data.from} max={data.to} value={draft.to} onInput={event => { const to = event.currentTarget.value; setDraft(previous => ({ ...previous, to })) }} /></label>
      <label className="or-route-filter">Tuyến<select value={draft.routeId} onChange={event => { const routeId = event.target.value; setDraft(previous => ({ ...previous, routeId })) }}><option value="">Tất cả tuyến</option>{data.routes.map(route => <option key={route.id} value={route.id}>{route.name}</option>)}</select></label>
      <button type="submit" className="primary-button">Áp dụng</button>
      <button type="button" className="secondary-button" onClick={() => quick(7)}>7 ngày</button>
      <button type="button" className="secondary-button" onClick={() => quick(30)}>30 ngày</button>
    </form>
    {error && <p role="alert" className="or-error">{error}</p>}
    <div className="or-section-heading or-breadcrumb">
      <h2 ref={heading} tabIndex={-1}>{trip ? trip.code : selection ? selection.name : 'Thống kê vận hành'}</h2>
      {(selection || tripId) && <button type="button" className="secondary-button" onClick={() => { if (tripId) setTripId(null); else setSelection(null); focusHeading() }}>‹ {tripId && selection ? selection.name : 'Thống kê'}</button>}
    </div>
    <p className="or-period">{dateLabel(filters.from)} – {dateLabel(filters.to)} · {data.routes.find(route => route.id === filters.routeId)?.name ?? 'Tất cả tuyến'}</p>
    {trip ? <TripReportDetail trip={trip} data={data} /> : <>
      <ReportMetrics summary={summary} stop={selection?.group === 'stop'} />
      {!selection ? <>
        <section className="or-section"><h2>Lượt khách theo ngày</h2>
          <div className="or-trend" role="img" aria-label={days.map(day => dateLabel(day.date) + ': ' + day.boardings + ' lượt khách').join('; ')}>
            {days.map(day => <div className="or-trend-day" key={day.date} title={dateLabel(day.date) + ': ' + day.boardings + ' lượt khách'}><span>{day.boardings}</span><div className="or-trend-track"><div style={{ height: day.boardings / peak * 100 + '%' }} /></div><small>{dateLabel(day.date).slice(0, 5)}</small></div>)}
          </div>
        </section>
        <ReportSlotSummary key={filters.from + filters.to + filters.routeId} trips={trips} data={data} filters={filters} onSelect={openGroup} view={slotView} onViewChange={setSlotView} />
        <section className="or-section">
          <div className="or-section-heading"><div className="or-switch" aria-label="Nhóm thống kê">{groups.map(item => <button type="button" key={item.id} aria-pressed={group === item.id} onClick={() => setGroup(item.id)}>{item.label}</button>)}</div><button type="button" className="secondary-button" disabled={!rows.length} onClick={() => downloadGroups(rows, filters, groups.find(item => item.id === group)!.label, data.routes.find(route => route.id === filters.routeId)?.name ?? 'Tất cả tuyến')}>Tải CSV</button></div>
          {!rows.length ? <p className="or-empty">Không có dữ liệu.</p> : <div className="or-table-wrap"><table><thead><tr>
            <th>{groups.find(item => item.id === group)!.label}</th><th>Hành khách</th><th>Lượt khách</th><th>{group === 'stop' ? 'Lượt xe ghé đón' : 'Chuyến hoàn thành'}</th>
            {group !== 'stop' && <><th>km</th><th>Hiệu suất ghế</th><th>Đúng giờ</th></>}<th><span className="or-sr-only">Thao tác</span></th>
          </tr></thead><tbody>{rows.map(row => <tr key={row.id}>
            <th scope="row">{row.name}</th><td>{reportNumber(row.summary.passengers)}</td><td>{reportNumber(row.summary.boardings)}</td><td>{reportNumber(row.summary.completed)}<small>{row.summary.cancelled} hủy</small></td>
            {group !== 'stop' && <><td>{reportNumber(row.summary.distanceKm, 1)}</td><td>{reportPercent(row.summary.utilization)}</td><td>{reportPercent(row.summary.onTime)}</td></>}
            <td><button type="button" className="secondary-button" aria-label={'Xem báo cáo ' + row.name} onClick={() => openGroup(row)}>Chi tiết</button></td>
          </tr>)}</tbody></table></div>}
        </section>
      </> : <ReportTripList key={'trips-' + stateKey} trips={selectedTrips} data={data} stopId={selection.group === 'stop' ? selection.id : undefined} onTrip={openTrip} />}
      <details className="or-definitions"><summary>Cách tính chỉ số</summary><p>Hành khách: số người riêng biệt đã lên xe trong kỳ; lượt khách: số lần lên xe. Số người riêng biệt không cộng dồn giữa các nhóm.</p><p>Xe hoạt động, quãng đường và thời gian lái xe chỉ tính chuyến hoàn thành. Thời gian lái xe không gồm dừng đón/trả.</p><p>Hiệu suất ghế = hành khách-km / ghế-km, có tính việc dùng lại ghế ở các chặng. Đúng giờ = số chuyến đến trễ tối đa 5 phút / số chuyến hoàn thành.</p><p>Điểm đón chỉ tính khách lên tại điểm đó; lượt xe ghé đón tính chuyến hoàn thành có điểm đón này. Chuyến hủy không tính vào hiệu suất và đúng giờ.</p></details>
    </>}
  </div>
}