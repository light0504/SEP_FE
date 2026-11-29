import { useEffect, useId, useMemo, useState } from 'react'
import type { AdminGet, AdminWrite } from '../../services/apiClient'
import type { AdminWishlist, ApiTrip, SlotDemand, TripCreatePreset } from '../../types/transport'
import { groupSlotWishlists } from '../../utils/slotWishlists'
import { dateLabel, todayVN } from '../../utils/calendar'
import { activeSlotWishlists } from '../../utils/slotWishlists'
import Modal from '../Modal'
import {useSemester} from '../../context/SemesterContext'
import {slotOptions} from '../../utils/academicCalendar'
import SlotWishlistDetails from '../SlotWishlistDetails'
import SlotTripCard, { tripStatusLabel } from './SlotTripCard'
import '../../styles/slotDetails.css'

export default function SlotDetailsModal({ date, slot, trips, demand, request, write, busy, error, onClose, onToggle, onUpdated, onBusy, onArrangeTrip }: {
  date: string; slot: number; trips: ApiTrip[]; demand?: SlotDemand; request: AdminGet; write: AdminWrite;
  busy: boolean; error: string; onClose: () => void; onToggle: (trip: ApiTrip) => void;
  onUpdated: (trip: ApiTrip) => void; onBusy: (busy: boolean) => void; onArrangeTrip: (preset: TripCreatePreset) => void
}) {
  const {semester}=useSemester()
  const slotLabel=trips.length?(trips[0].slotLabel??'Slot '+slot):slotOptions(semester,date).find(s=>s.slot===slot)?.label??'Slot '+slot
  const id = useId()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [wishlists, setWishlists] = useState<AdminWishlist[]>([])
  const [loading, setLoading] = useState(true)
  const [wishlistError, setWishlistError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setWishlistError(''); setWishlists([])
    request<AdminWishlist[]>('/admin/wishlists?date=' + date + '&slot=' + slot, controller.signal)
      .then(items => { if (!controller.signal.aborted) setWishlists(activeSlotWishlists(items, date, slot)) })
      .catch(reason => { if (!controller.signal.aborted) setWishlistError(reason instanceof Error ? reason.message : 'Không thể tải wishlist.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [request, date, slot, attempt])
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('vi')
    return trips.filter(trip => (!status || tripStatusLabel(trip) === status)
      && (trip.routeName + ' ' + trip.tripCode + ' ' + trip.vehicle + ' ' + trip.driver).toLocaleLowerCase('vi').includes(search))
  }, [query, status, trips])
  const arrangeTrip = (routeId: number) => {
    if (busy || loading || wishlistError || date < todayVN()) return
    const group = groupSlotWishlists(wishlists).find(item => item.routeId === routeId)
    if (!group) return
    onArrangeTrip({ routeId, date, slot, wishlist: { total: group.total, legs: group.legs.map(leg => ({
      boardingStop: leg.boardingStop, alightingStop: leg.alightingStop, requests: leg.people.length,
    })) } })
  }
  const wishlistCount = loading || wishlistError ? demand?.wishlistCount : wishlists.length
  return <Modal title={dateLabel(date) + ' · ' + slotLabel} size="wide" busy={busy} onClose={onClose}>
    <div className="slot-details">
      {error && <p role="alert" className="operation-error">{error}</p>}
      <section className="slot-detail-section" aria-labelledby={id + '-overview'}>
        <h3 id={id + '-overview'}>Tổng quan slot</h3>
        <dl className="slot-overview"><div><dt>Chuyến xe</dt><dd>{trips.length}</dd></div><div><dt>Người đã đặt</dt><dd>{demand?.passengerCount ?? '—'}</dd></div>{!!wishlistCount && <div className="has-wishlist"><dt>Wishlist</dt><dd>{wishlistCount}<small>yêu cầu</small></dd></div>}</dl>
      </section>
      <section className="slot-detail-section" aria-labelledby={id + '-trips'}>
        <div className="slot-section-heading"><h3 id={id + '-trips'}>Danh sách chuyến xe</h3><span>{filtered.length}/{trips.length} chuyến</span></div>
        <div className="slot-trip-filters"><label>Tìm chuyến<input type="search" value={query} placeholder="Tuyến, biển số, tài xế, mã chuyến" onChange={event => setQuery(event.target.value)}/></label><label>Trạng thái<select value={status} onChange={event => setStatus(event.target.value)}><option value="">Tất cả</option>{['Đang mở', 'Đang thực hiện', 'Đã hoàn thành', 'Tạm dừng', 'Đã hủy'].map(item => <option key={item}>{item}</option>)}</select></label></div>
        <div className="slot-trip-grid">{filtered.map(trip => <SlotTripCard key={trip.tripId} trip={trip} busy={busy} write={write} onToggle={onToggle} onUpdated={onUpdated} onBusy={onBusy}/>)}</div>
        {!filtered.length && <p className="slot-empty">{trips.length ? 'Không có chuyến phù hợp.' : 'Chưa có chuyến trong slot này.'}</p>}
      </section>
      {(loading || wishlistError || wishlists.length > 0) && <section className="slot-detail-section" aria-labelledby={id + '-wishlist'}>
        <div className="slot-section-heading"><h3 id={id + '-wishlist'}>Wishlist</h3>{!loading && !wishlistError && <span>{wishlists.length} yêu cầu</span>}</div>
        {loading ? <p role="status" className="slot-empty">Đang tải wishlist…</p> : wishlistError ? <div><p role="alert" className="operation-error">{wishlistError}</p><button type="button" className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></div> : <SlotWishlistDetails items={wishlists} trips={trips} onArrangeTrip={arrangeTrip} disabled={busy || date < todayVN()}/>}
      </section>}
    </div>
  </Modal>
}