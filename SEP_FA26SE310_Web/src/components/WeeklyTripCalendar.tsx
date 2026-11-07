import { useEffect, useMemo, useState } from 'react'
import type { ApiTrip, SlotDemand } from '../types/transport'
import type { AdminGet,AdminWrite } from '../services/apiClient'
import { addDays, dateLabel, startOfWeek, todayVN, weekdays } from '../utils/calendar'
import Modal from './Modal'
import SlotWishlistDetails from './SlotWishlistDetails'
import TripBookingOpeningEditor from './TripBookingOpeningEditor'

export default function WeeklyTripCalendar({ trips, week, setWeek, busy, error, onToggle, request,write,onUpdated }: {
  write:AdminWrite;onUpdated:(trip:ApiTrip)=>void; request: AdminGet; trips: ApiTrip[]; week: string; setWeek: (week: string) => void; busy: boolean; error: string; onToggle: (trip: ApiTrip) => void;
}) {
  const [cell, setCell] = useState<{ date: string; slot: number } | null>(null)
  const [query, setQuery] = useState('')
  const [demand, setDemand] = useState<SlotDemand[]>([])
  const [demandLoading, setDemandLoading] = useState(true)
  const [demandError, setDemandError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setDemandLoading(true); setDemandError('')
    request<SlotDemand[]>('/admin/demand?from=' + week + '&to=' + addDays(week, 6), controller.signal)
      .then(data => { if (!controller.signal.aborted) setDemand(data) })
      .catch(reason => { if (!controller.signal.aborted) setDemandError(reason instanceof Error ? reason.message : 'Không thể tải số liệu.') })
      .finally(() => { if (!controller.signal.aborted) setDemandLoading(false) })
    return () => controller.abort()
  }, [request, week, trips, attempt])
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index))
  const filtered = useMemo(() => trips.filter(trip => (trip.tripCode + ' ' + trip.routeName + ' ' + trip.vehicle + ' ' + trip.driver + ' ' + (trip.busAttendant || '')).toLowerCase().includes(query.toLowerCase())), [trips, query])
  const matches = (date: string, slot: number, source = filtered) => source.filter(trip => trip.date === date && trip.slot === slot).sort((a, b) => a.time.localeCompare(b.time))
  const summary = (date: string, slot: number) => !demandLoading && !demandError ? demand.find(row => row.date === date && row.slot === slot) : undefined
  const details = cell ? matches(cell.date, cell.slot) : []
  return <section className="panel weekly-calendar">
    <div className="week-toolbar">
      <div className="week-navigation"><button className="secondary-button" aria-label="Tuần trước" onClick={() => setWeek(addDays(week, -7))}>‹</button><button className="secondary-button" onClick={() => setWeek(startOfWeek(todayVN()))}>Tuần này</button><button className="secondary-button" aria-label="Tuần sau" onClick={() => setWeek(addDays(week, 7))}>›</button></div>
      <strong>{dateLabel(week)} – {dateLabel(days[6])}</strong><input type="date" aria-label="Chọn tuần" value={week} onChange={event => { if (event.target.value) setWeek(startOfWeek(event.target.value)) }} />
    </div>
    <div className="table-tools"><label className="search-box"><input aria-label="Lọc chuyến trong chi tiết ô lịch" placeholder="Lọc chuyến trong chi tiết…" value={query} onChange={event => setQuery(event.target.value)} /></label></div>
    {demandError ? <div className="demand-error"><p role="alert" className="operation-error">{demandError}</p><button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Tải lại số liệu</button></div> : null}
    <div className="table-scroll"><table className="week-table"><caption className="users-sr-only">Số chuyến, người đã đặt và wishlist theo ngày/slot trên toàn bộ tuyến</caption>
      <thead><tr><th scope="col">SLOT</th>{days.map((day, index) => <th key={day} scope="col" className={day === todayVN() ? 'current-day' : ''}>{weekdays[index]}<small>{dateLabel(day).slice(0, 5)}</small></th>)}</tr></thead>
      <tbody>{[1, 2, 3, 4, 5, 6].map(slot => <tr key={slot}><th scope="row">Slot {slot}</th>{days.map(day => {
        const items = matches(day, slot, trips), paused = items.filter(item => item.status === 'PAUSED').length
        const counts = summary(day, slot), hasData = items.length > 0 || !!counts?.wishlistCount
        return <td key={day} className={day === todayVN() ? 'current-day' : ''}><button className={'calendar-slot ' + (hasData ? 'has-trips' : '')} disabled={!hasData} aria-label={dateLabel(day) + ', slot ' + slot + ', ' + items.length + ' chuyến, ' + (counts?.passengerCount ?? 'chưa tải') + ' người đặt, ' + (counts?.wishlistCount ?? 'chưa tải') + ' wishlist'} onClick={() => setCell({ date: day, slot })}>
          <strong>{items.length} chuyến</strong><span>{counts?.passengerCount ?? '—'} người đặt</span><span>{counts?.wishlistCount ?? '—'} wishlist</span>{paused ? <small>{paused} tạm dừng</small> : null}
        </button></td>
      })}</tr>)}</tbody>
    </table></div>
    {cell ? <Modal title={dateLabel(cell.date) + ' · Slot ' + cell.slot} busy={busy} onClose={() => setCell(null)}>
      {error ? <p role="alert" className="operation-error">{error}</p> : null}
      <div className="slot-demand-summary"><strong>{matches(cell.date, cell.slot, trips).length} chuyến</strong><span>{summary(cell.date, cell.slot)?.passengerCount ?? '—'} người đặt</span><span>{summary(cell.date, cell.slot)?.wishlistCount ?? '—'} wishlist</span></div>
      <SlotWishlistDetails key={cell.date + '/' + cell.slot} request={request} date={cell.date} slot={cell.slot} />
      <div className="trip-details-list">{details.map(trip => <article key={trip.tripId} className="trip-detail-card">
        <h3>{trip.routeName}</h3><p className="trip-code">{trip.tripCode}</p>
        <dl className="vehicle-summary"><div><dt>Giờ</dt><dd>{trip.time} → {trip.arrivalTime}</dd></div><div><dt>Xe</dt><dd>{trip.vehicle}</dd></div><div><dt>Tài xế</dt><dd>{trip.driver}</dd></div><div><dt>Bus attendant</dt><dd>{trip.busAttendant || 'Chưa phân công'}</dd></div><div><dt>Chỗ đặt</dt><dd>{trip.booked}/{trip.capacity}</dd></div><div><dt>Trạng thái</dt><dd>{trip.status === 'PAUSED' ? 'Tạm dừng' : trip.executionStatus === 'COMPLETED' ? 'Đã hoàn thành' : trip.executionStatus === 'IN_PROGRESS' ? 'Đang thực hiện' : 'Đang mở'}</dd></div></dl>
        <TripBookingOpeningEditor trip={trip} write={write} onUpdated={onUpdated}/>
        <ol className="trip-stop-details">{trip.stops.map(stop => <li key={stop.tripStopId}><span>{stop.name}</span><time>{stop.arrivalAt.slice(11, 16)}</time></li>)}</ol>
        <button className="secondary-button" disabled={busy || (trip.executionStatus !== undefined && trip.executionStatus !== 'READY')} onClick={() => onToggle(trip)}>{trip.status === 'PAUSED' ? 'Mở chuyến' : 'Tạm dừng'}</button>
      </article>)}{!details.length ? <p>Không có chuyến phù hợp.</p> : null}</div>
    </Modal> : null}
  </section>
}
