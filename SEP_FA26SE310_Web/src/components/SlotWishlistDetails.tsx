import type { ApiTrip, AdminWishlist } from '../types/transport'
import { groupSlotWishlists } from '../utils/slotWishlists'

export default function SlotWishlistDetails({ items, trips, onArrangeTrip, disabled = false }: { items: AdminWishlist[]; trips: ApiTrip[]; onArrangeTrip: (routeId: number) => void; disabled?: boolean }) {
  const groups = groupSlotWishlists(items)
  if (!groups.length) return null
  return <div className="slot-wishlist-groups">{groups.map(group => {
    const tripCount = trips.filter(trip => trip.routeId === group.routeId && trip.status !== 'CANCELLED').length
    return <article key={group.routeId} className="slot-wishlist-route">
      <div className="slot-section-heading"><div><h4>{group.routeName}</h4><small>{tripCount ? tripCount + ' chuyến trong slot' : 'Chưa có chuyến trong slot'}</small></div><div className="slot-wishlist-route-actions"><span className="slot-wishlist-count">{group.total} yêu cầu</span><button type="button" className="primary-button" disabled={disabled} aria-label={'Bố trí chuyến xe cho ' + group.routeName} onClick={() => onArrangeTrip(group.routeId)}>Bố trí chuyến xe</button></div></div>
      {group.legs.map(leg => <details className="slot-wishlist-leg" key={leg.key}>
        <summary><span>{leg.boardingStop} → {leg.alightingStop}</span><strong>{leg.people.length} người</strong></summary>
        <div className="slot-people-list">{leg.people.map(person => <div key={person.wishlistId}><strong>{person.fullName}</strong><span>{person.email}</span></div>)}</div>
      </details>)}
    </article>
  })}</div>
}