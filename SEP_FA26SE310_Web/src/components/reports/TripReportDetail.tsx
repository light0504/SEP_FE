import type { OperationalTrip, ReportDataset } from '../../types/reporting'
import { boardingAt, isOnTime, reportClock, reportDuration, reportNumber, reportPercent, reportSegments, summarizeReport } from '../../services/reporting'
import { dateLabel } from '../../utils/calendar'

export default function TripReportDetail({ trip, data }: { trip: OperationalTrip; data: ReportDataset }) {
  const route = data.routes.find(item => item.id === trip.routeId)!
  const vehicle = data.vehicles.find(item => item.id === trip.vehicleId)!
  const driver = data.drivers.find(item => item.id === trip.driverId)!
  const summary = summarizeReport([trip], data)
  const cancelled = trip.status === 'CANCELLED'
  const segments = reportSegments(trip, data)
  return <>
    <section className="or-section">
      <div className="or-section-heading"><h2>Thông tin chuyến</h2><span className={'or-status ' + (cancelled ? 'or-cancelled' : '')}>{cancelled ? 'Đã hủy' : 'Hoàn thành'}</span></div>
      <dl className="or-facts">
        <div><dt>Tuyến</dt><dd>{route.name}</dd></div><div><dt>Ngày · Slot</dt><dd>{dateLabel(trip.date)} · Slot {trip.slot}</dd></div>
        <div><dt>Xe · Số ghế</dt><dd>{vehicle.plate} · {vehicle.capacity} ghế</dd></div><div><dt>Tài xế</dt><dd>{driver.name}</dd></div>
        <div><dt>Khởi hành dự kiến / thực tế</dt><dd>{reportClock(trip.scheduledDeparture)} / {reportClock(trip.actualDeparture)}</dd></div>
        <div><dt>Đến dự kiến / thực tế</dt><dd>{reportClock(trip.scheduledArrival)} / {reportClock(trip.actualArrival)}</dd></div>
        <div><dt>Quãng đường thực tế</dt><dd>{reportNumber(trip.distanceKm, 1)} km</dd></div>
        <div><dt>Thời gian lái xe</dt><dd>{reportDuration(trip.drivingMinutes)}</dd></div>
        <div><dt>Lượt khách</dt><dd>{summary.boardings}</dd></div><div><dt>Hiệu suất ghế</dt><dd>{reportPercent(summary.utilization)}</dd></div>
        <div><dt>Đúng giờ</dt><dd>{cancelled ? '—' : isOnTime(trip) ? 'Đúng giờ' : 'Trễ giờ'}</dd></div>
      </dl>
    </section>
    {!cancelled && <section className="or-section"><h2>Đón / trả khách</h2><div className="or-table-wrap"><table><thead><tr><th>Điểm dừng</th><th>Khách lên</th><th>Khách xuống</th></tr></thead><tbody>{route.stopIds.map((stopId, index) => <tr key={stopId}><th scope="row">{data.stops.find(stop => stop.id === stopId)!.name}</th><td>{boardingAt(trip, data, stopId).length}</td><td>{trip.boardings.filter(person => person.toIndex === index).length}</td></tr>)}</tbody></table></div>
      <h3>Sử dụng ghế theo chặng</h3><div className="or-segments">{segments.map(segment => <div key={segment.name}><div className="or-section-heading"><span>{segment.name}</span><strong>{segment.passengers}/{segment.capacity} ghế</strong></div><meter min={0} max={segment.capacity} value={segment.passengers} aria-label={segment.name + ': ' + segment.passengers + '/' + segment.capacity + ' ghế'} /></div>)}</div>
    </section>}
  </>
}