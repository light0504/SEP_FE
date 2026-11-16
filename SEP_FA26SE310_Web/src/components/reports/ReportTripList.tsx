import { useState } from 'react'
import type { OperationalTrip, ReportDataset } from '../../types/reporting'
import { boardingAt, isOnTime, reportClock, reportNumber } from '../../services/reporting'
import { dateLabel } from '../../utils/calendar'

export default function ReportTripList({ trips, data, stopId, onTrip }: { trips: OperationalTrip[]; data: ReportDataset; stopId?: string; onTrip: (id: string) => void }) {
  const [page, setPage] = useState(0)
  const sorted = [...trips].sort((a, b) => b.date.localeCompare(a.date) || a.scheduledDeparture - b.scheduledDeparture || a.code.localeCompare(b.code))
  const pages = Math.max(1, Math.ceil(sorted.length / 10))
  return <section className="or-section"><div className="or-section-heading"><h2>Chuyến xe</h2><span>{trips.length} chuyến</span></div>
    {!trips.length ? <p className="or-empty">Không có chuyến.</p> : <div className="or-table-wrap"><table><thead><tr><th>Ngày · Slot</th><th>Tuyến / chuyến</th><th>Xe / Tài xế</th><th>{stopId ? 'Lượt khách tại điểm' : 'Lượt khách'}</th><th>Trạng thái</th><th><span className="or-sr-only">Thao tác</span></th></tr></thead>
      <tbody>{sorted.slice(page * 10, (page + 1) * 10).map(trip => <tr key={trip.id}>
        <td>{dateLabel(trip.date)}<small>Slot {trip.slot} · {reportClock(trip.scheduledDeparture)}</small></td>
        <td>{data.routes.find(item => item.id === trip.routeId)!.name}<small>{trip.code}</small></td>
        <td>{data.vehicles.find(item => item.id === trip.vehicleId)!.plate}<small>{data.drivers.find(item => item.id === trip.driverId)!.name}</small></td>
        <td>{reportNumber(boardingAt(trip, data, stopId).length)}</td>
        <td><span className={'or-status ' + (trip.status === 'CANCELLED' ? 'or-cancelled' : '')}>{trip.status === 'CANCELLED' ? 'Đã hủy' : 'Hoàn thành'}</span>{trip.status === 'COMPLETED' && <small>{isOnTime(trip) ? 'Đúng giờ' : 'Trễ giờ'}</small>}</td>
        <td><button type="button" className="secondary-button" aria-label={'Xem chuyến ' + trip.code} onClick={() => onTrip(trip.id)}>Chi tiết</button></td>
      </tr>)}</tbody></table></div>}
    {pages > 1 && <div className="or-pagination"><button type="button" className="secondary-button" disabled={!page} onClick={() => setPage(page - 1)}>Trước</button><span>{page + 1}/{pages}</span><button type="button" className="secondary-button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Sau</button></div>}
  </section>
}