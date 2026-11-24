import type { ApiTrip } from '../../types/transport'
import type { AdminWrite } from '../../services/apiClient'
import TripBookingOpeningEditor from '../TripBookingOpeningEditor'
import CancelTripButton from '../CancelTripButton'

export function tripStatusLabel(trip: ApiTrip) {
  if (trip.status === 'CANCELLED') return 'Đã hủy'
  if (trip.status === 'PAUSED') return 'Tạm dừng'
  if (trip.executionStatus === 'COMPLETED') return 'Đã hoàn thành'
  if (trip.executionStatus === 'IN_PROGRESS') return 'Đang thực hiện'
  return 'Đang mở'
}

export default function SlotTripCard({ trip, busy, write, onToggle, onUpdated, onBusy }: {
  trip: ApiTrip; busy: boolean; write: AdminWrite; onToggle: (trip: ApiTrip) => void;
  onUpdated: (trip: ApiTrip) => void; onBusy: (busy: boolean) => void
}) {
  return <article className="slot-trip-card">
    <header className="slot-section-heading"><div><h4>{trip.routeName}</h4><p className="trip-code">{trip.tripCode}</p></div><span className={'slot-trip-status ' + (trip.status === 'CANCELLED' ? 'is-cancelled' : trip.status === 'PAUSED' ? 'is-paused' : '')}>{tripStatusLabel(trip)}</span></header>
    <section className="slot-card-section" aria-label="Thông tin xe"><h5>Thông tin xe</h5><dl className="slot-trip-facts">
      <div><dt>Giờ chạy</dt><dd>{trip.time.slice(0, 5)} – {trip.arrivalTime.slice(0, 5)}</dd></div>
      <div><dt>Xe</dt><dd>{trip.vehicle}</dd></div><div><dt>Tài xế</dt><dd>{trip.driver}</dd></div>
      <div><dt>Chỗ đặt</dt><dd>{trip.booked}/{trip.capacity} ghế</dd></div>
    </dl></section>
    <section className="slot-card-section" aria-label="Lộ trình"><h5>Lộ trình</h5>
      <ol className="slot-trip-stops">{trip.stops.map((stop, index) => <li key={stop.tripStopId}>
        <div className="slot-stop-content"><span>{stop.name}</span>
          {index > 0 && <small className="slot-stop-actual">Thời gian đến bến: {stop.actualArrivalAt?.slice(11, 16) ?? '—'}</small>}
          {index < trip.stops.length - 1 && <small className="slot-stop-actual">Thời gian rời bến: {stop.actualDepartureAt?.slice(11, 16) ?? '—'}</small>}
        </div>
      </li>)}</ol>
    </section>
    {trip.status !== 'CANCELLED' && <section className="slot-card-section" aria-label="Giờ mở đặt chỗ"><TripBookingOpeningEditor trip={trip} write={write} onUpdated={onUpdated} onBusy={onBusy} disabled={busy}/></section>}
    <footer className="slot-trip-actions">
      {trip.status !== 'CANCELLED' && <button type="button" className="secondary-button" disabled={busy || (trip.executionStatus !== undefined && trip.executionStatus !== 'READY')} onClick={() => onToggle(trip)}>{trip.status === 'PAUSED' ? 'Mở chuyến' : 'Tạm dừng'}</button>}
      <CancelTripButton trip={trip} write={write} onUpdated={onUpdated} onBusy={onBusy} disabled={busy}/>
    </footer>
  </article>
}