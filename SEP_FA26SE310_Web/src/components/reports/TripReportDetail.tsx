import type {OperationalTrip,ReportDataset} from '../../types/reporting'
import {boardingAt,isOnTime,reportClock,reportDuration,reportNumber,reportPercent,reportSegments,reportStatusLabels,summarizeReport} from '../../services/reporting'
import {dateLabel} from '../../utils/calendar'

export default function TripReportDetail({trip,data}:{trip:OperationalTrip;data:ReportDataset}){
  const route=data.routes.find(item=>item.id===trip.routeId)!
  const vehicle=data.vehicles.find(item=>item.id===trip.vehicleId)!
  const driver=data.drivers.find(item=>item.id===trip.driverId)!
  const summary=summarizeReport([trip],data),punctual=isOnTime(trip),segments=reportSegments(trip,data)
  const clock=(time:string|null)=>time===null?'—':(time.slice(0,10)!==trip.date?dateLabel(time.slice(0,10))+' ':'')+time.slice(11,16)
  return <>
    <section className="or-section"><div className="or-section-heading"><h2>Thông tin chuyến</h2><span className={'or-status or-'+trip.status.toLowerCase()}>{reportStatusLabels[trip.status]}</span></div>
      <dl className="or-facts">
        <div><dt>Tuyến</dt><dd>{route.name}</dd></div><div><dt>Ngày · Slot</dt><dd>{dateLabel(trip.date)} · {trip.slotLabel}</dd></div>
        <div><dt>Xe · Số ghế</dt><dd>{vehicle.plate} · {trip.capacity} ghế</dd></div><div><dt>Tài xế</dt><dd>{driver.name}</dd></div>
        <div><dt>Khởi hành dự kiến / thực tế</dt><dd>{reportClock(trip.scheduledDeparture)} / {reportClock(trip.actualDeparture)}</dd></div>
        <div><dt>Đến dự kiến / thực tế</dt><dd>{reportClock(trip.scheduledArrival)} / {reportClock(trip.actualArrival)}</dd></div>
        <div><dt>Quãng đường thực tế</dt><dd>{trip.distanceKm===null?'—':reportNumber(trip.distanceKm,1)+' km'}</dd></div><div><dt>Thời gian lái xe</dt><dd>{reportDuration(trip.drivingMinutes)}</dd></div>
        <div><dt>Lượt đặt chỗ</dt><dd>{summary.bookings}</dd></div><div><dt>Lượt lên xe</dt><dd>{summary.boardings}</dd></div>
        <div><dt>Vắng mặt</dt><dd>{summary.noShows}</dd></div><div><dt>Khách vãng lai</dt><dd>{summary.walkIns}</dd></div>
        <div><dt>Hiệu suất ghế</dt><dd>{reportPercent(summary.utilization)}</dd></div><div><dt>Đúng giờ</dt><dd>{punctual===null?'—':punctual?'Đúng giờ':'Trễ giờ'}</dd></div>
      </dl>
    </section>
    <section className="or-section"><h2>Đón / trả khách</h2><div className="or-table-wrap"><table><thead><tr><th>Điểm dừng</th><th>Khách lên</th><th>Khách xuống</th><th>Đến bến</th><th>Rời bến</th></tr></thead><tbody>
      {trip.stops.map((stop,index)=><tr key={stop.id}><th scope="row">{stop.name}</th><td>{boardingAt(trip,data,stop.stopId).length}</td><td>{trip.boardings.filter(person=>person.toIndex===stop.position&&person.alightedAt!==null).length}</td><td>{index===0?'—':clock(stop.actualArrivalAt)}</td><td>{index===trip.stops.length-1?'—':clock(stop.actualDepartureAt)}</td></tr>)}
    </tbody></table></div>
    <h3>Sử dụng ghế theo chặng</h3><div className="or-segments">{segments.map(segment=><div key={segment.name}><div className="or-section-heading"><span>{segment.name}</span><strong>{reportNumber(segment.passengers)}/{segment.capacity} ghế</strong></div>{segment.passengers!==null&&<meter min={0} max={segment.capacity} value={segment.passengers} aria-label={segment.name+': '+segment.passengers+'/'+segment.capacity+' ghế'}/>}</div>)}</div>
    </section>
  </>
}
