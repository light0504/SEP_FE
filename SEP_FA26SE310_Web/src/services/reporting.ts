import { addDays, startOfWeek } from '../utils/calendar'
import type { OperationalTrip, ReportDataset, ReportFilters, ReportGroup, ReportGroupRow, ReportSelection, ReportSummary } from '../types/reporting'

export const reportNumber = (value: number, digits = 0) => value.toLocaleString('vi-VN', { maximumFractionDigits: digits })
export const reportPercent = (value: number | null) => value === null ? '—' : reportNumber(value * 100, 1) + '%'
export const reportDuration = (minutes: number) => Math.floor(minutes / 60) + ' giờ ' + minutes % 60 + ' phút'
export const reportClock = (minutes: number | null) => minutes === null ? '—' : String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
export const isOnTime = (trip: OperationalTrip) => trip.status === 'COMPLETED' && trip.actualArrival !== null && trip.actualArrival <= trip.scheduledArrival + 5

export function filterReportTrips(data: ReportDataset, filters: ReportFilters): OperationalTrip[] {
  return data.trips.filter(trip => trip.date >= filters.from && trip.date <= filters.to && (!filters.routeId || trip.routeId === filters.routeId))
}

export function boardingAt(trip: OperationalTrip, data: ReportDataset, stopId?: string) {
  const route = data.routes.find(item => item.id === trip.routeId)!
  return stopId ? trip.boardings.filter(item => route.stopIds[item.fromIndex] === stopId) : trip.boardings
}

export function summarizeReport(trips: OperationalTrip[], data: ReportDataset, stopId?: string): ReportSummary {
  const completed = trips.filter(trip => trip.status === 'COMPLETED')
  const boardings = completed.flatMap(trip => boardingAt(trip, data, stopId))
  let passengerKm = 0
  let seatKm = 0
  completed.forEach(trip => {
    const vehicle = data.vehicles.find(item => item.id === trip.vehicleId)!
    const route = data.routes.find(item => item.id === trip.routeId)!
    const routeKm = route.distancesKm.at(-1)!
    seatKm += trip.distanceKm * vehicle.capacity
    trip.boardings.forEach(person => {
      passengerKm += (route.distancesKm[person.toIndex] - route.distancesKm[person.fromIndex]) * trip.distanceKm / routeKm
    })
  })
  return {
    passengers: new Set(boardings.map(item => item.passengerId)).size,
    boardings: boardings.length, vehicles: new Set(completed.map(trip => trip.vehicleId)).size,
    completed: completed.length, cancelled: trips.length - completed.length,
    distanceKm: completed.reduce((sum, trip) => sum + trip.distanceKm, 0),
    drivingMinutes: completed.reduce((sum, trip) => sum + trip.drivingMinutes, 0),
    utilization: seatKm ? passengerKm / seatKm : null,
    onTime: completed.length ? completed.filter(isOnTime).length / completed.length : null,
  }
}

export function selectReportTrips(trips: OperationalTrip[], data: ReportDataset, selection: ReportSelection) {
  return trips.filter(trip => {
    if (selection.group === 'slot') {
      const [from, to, slot] = selection.id.split('|')
      return trip.date >= from && trip.date <= to && trip.slot === Number(slot)
    }
    if (selection.group === 'route') return trip.routeId === selection.id
    if (selection.group === 'vehicle') return trip.vehicleId === selection.id
    if (selection.group === 'driver') return trip.driverId === selection.id
    return data.routes.find(route => route.id === trip.routeId)!.stopIds.slice(0, -1).includes(selection.id)
  })
}

export function reportGroups(trips: OperationalTrip[], data: ReportDataset, group: ReportGroup): ReportGroupRow[] {
  const catalog = group === 'route' ? data.routes : group === 'stop' ? data.stops : group === 'driver' ? data.drivers : data.vehicles.map(item => ({ ...item, name: item.plate }))
  return catalog.map(item => {
    const selection = { group, id: item.id, name: item.name }
    const selected = selectReportTrips(trips, data, selection)
    return { ...selection, trips: selected, summary: summarizeReport(selected, data, group === 'stop' ? item.id : undefined) }
  }).filter(item => item.trips.length > 0)
}

export function reportSegments(trip: OperationalTrip, data: ReportDataset) {
  const route = data.routes.find(item => item.id === trip.routeId)!
  const vehicle = data.vehicles.find(item => item.id === trip.vehicleId)!
  return route.stopIds.slice(0, -1).map((stopId, index) => ({
    name: data.stops.find(stop => stop.id === stopId)!.name + ' → ' + data.stops.find(stop => stop.id === route.stopIds[index + 1])!.name,
    passengers: trip.boardings.filter(person => person.fromIndex <= index && person.toIndex > index).length,
    capacity: vehicle.capacity,
  }))
}
export function reportSlotBuckets(trips: OperationalTrip[], data: ReportDataset, filters: ReportFilters, period: 'day' | 'week') {
  const buckets = []
  for (let cursor = period === 'week' ? startOfWeek(filters.from) : filters.from; cursor <= filters.to; cursor = addDays(cursor, period === 'week' ? 7 : 1)) {
    const end = period === 'week' ? addDays(cursor, 6) : cursor
    const from = cursor < filters.from ? filters.from : cursor
    const to = end > filters.to ? filters.to : end
    const slots = Array.from({ length: 6 }, (_, index) => {
      const slot = index + 1
      const selected = trips.filter(trip => trip.date >= from && trip.date <= to && trip.slot === slot)
      return { slot, trips: selected, summary: summarizeReport(selected, data) }
    })
    buckets.push({ from, to, weekStart: cursor, slots })
  }
  return buckets
}

export function downloadReportCsv(rows: unknown[][], filename: string) {
  const escape = (value: unknown) => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  const blob = new Blob(['\uFEFF' + rows.map(row => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}