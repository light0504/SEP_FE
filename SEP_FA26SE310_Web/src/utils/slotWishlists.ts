import type { AdminWishlist } from '../types/transport'

export interface WishlistLeg { key: string; boardingStop: string; alightingStop: string; people: AdminWishlist[] }
export interface WishlistRoute { routeId: number; routeName: string; total: number; legs: WishlistLeg[] }

export function activeSlotWishlists(items: AdminWishlist[], date: string, slot: number): AdminWishlist[] {
  return items.filter(item => item.status === 'ACTIVE' && item.date === date && item.slot === slot)
}

export function groupSlotWishlists(items: AdminWishlist[]): WishlistRoute[] {
  const routes = new Map<number, WishlistRoute>()
  for (const item of items) {
    if (item.status !== 'ACTIVE') continue
    let route = routes.get(item.routeId)
    if (!route) {
      route = { routeId: item.routeId, routeName: item.routeName, total: 0, legs: [] }
      routes.set(item.routeId, route)
    }
    const key = item.boardingStopId + ':' + item.alightingStopId
    let leg = route.legs.find(value => value.key === key)
    if (!leg) {
      leg = { key, boardingStop: item.boardingStop, alightingStop: item.alightingStop, people: [] }
      route.legs.push(leg)
    }
    if (leg.people.some(person => person.wishlistId === item.wishlistId)) continue
    leg.people.push(item)
    route.total++
  }
  return [...routes.values()].filter(route => route.total > 0)
    .sort((a, b) => b.total - a.total || a.routeName.localeCompare(b.routeName, 'vi'))
}