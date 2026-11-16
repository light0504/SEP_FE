import type { OperationalTrip, ReportBoarding, ReportDataset } from '../types/reporting'
import { addDays, todayVN } from '../utils/calendar'

export function createMockReports(today = todayVN()): ReportDataset {
  const to = addDays(today, -1)
  const from = addDays(to, -41)
  const stops = [
    { id: 'hcm', name: 'FU HCM' },
    { id: 'dorm', name: 'Ký túc xá Linh Trung' },
    { id: 'tu', name: 'FU Tân Uyên' },
  ]
  const routes = [
    { id: 'hcm-tu', name: 'FU HCM → FU Tân Uyên', stopIds: ['hcm', 'dorm', 'tu'], distancesKm: [0, 12, 52], drivingMinutes: 72 },
    { id: 'tu-hcm', name: 'FU Tân Uyên → FU HCM', stopIds: ['tu', 'dorm', 'hcm'], distancesKm: [0, 40, 52], drivingMinutes: 75 },
  ]
  const vehicles = [
    { id: 'v1', plate: '51B-123.45', capacity: 45 },
    { id: 'v2', plate: '51B-678.90', capacity: 45 },
    { id: 'v3', plate: '61B-234.56', capacity: 29 },
    { id: 'v4', plate: '61B-345.67', capacity: 35 },
  ]
  const drivers = [
    { id: 'd1', name: 'Nguyễn Văn Minh' }, { id: 'd2', name: 'Trần Quốc Huy' },
    { id: 'd3', name: 'Lê Thanh Sơn' }, { id: 'd4', name: 'Phạm Hoàng Nam' },
  ]
  const trips: OperationalTrip[] = []
  let ordinal = 0
  for (let day = 0; day < 42; day++) {
    for (let slot = 1; slot <= 6; slot++) {
      routes.forEach((route, direction) => {
        const seed = ++ordinal
        const vehicleIndex = (day + slot + direction * 2) % vehicles.length
        const vehicle = vehicles[vehicleIndex]
        const cancelled = seed % 19 === 0
        const departure = 360 + (slot - 1) * 120
        const delay = (seed * 7) % 13 - 2
        const drivingMinutes = cancelled ? 0 : route.drivingMinutes + (seed * 11) % 17 - 5
        const boardings: ReportBoarding[] = []
        function board(seat: number, fromIndex: number, toIndex: number) {
          const person = (seed * 61 + boardings.length) % 240 + 1
          const rearStart = vehicle.capacity % 4 === 1 ? vehicle.capacity - 5 : vehicle.capacity
          const rear = seat >= rearStart
          const row = rear ? rearStart / 4 + 1 : Math.floor(seat / 4) + 1
          const letter = String.fromCharCode(65 + (rear ? seat - rearStart : seat % 4))
          boardings.push({ passengerId: 'p' + person, name: 'Hành khách ' + String(person).padStart(3, '0'), seatCode: row + letter, fromIndex, toIndex })
        }
        if (!cancelled) {
          for (let seat = 0; seat < vehicle.capacity; seat++) {
            const pattern = (seed * 17 + seat * 7) % 20
            if (pattern < 6) board(seat, 0, 2)
            else if (pattern < 10) { board(seat, 0, 1); board(seat, 1, 2) }
            else if (pattern < 14) board(seat, 0, 1)
            else if (pattern < 18) board(seat, 1, 2)
          }
        }
        trips.push({
          id: 'trip-' + seed, code: (direction ? 'TU-HCM-' : 'HCM-TU-') + addDays(from, day).replaceAll('-', '') + '-S' + slot,
          date: addDays(from, day), slot, routeId: route.id, vehicleId: vehicle.id, driverId: drivers[vehicleIndex].id,
          status: cancelled ? 'CANCELLED' : 'COMPLETED', scheduledDeparture: departure, scheduledArrival: departure + route.drivingMinutes + 4,
          actualDeparture: cancelled ? null : departure + delay, actualArrival: cancelled ? null : departure + delay + drivingMinutes + 4,
          drivingMinutes, distanceKm: cancelled ? 0 : 52 + seed % 3, boardings,
        })
      })
    }
  }
  return { from, to, stops, routes, vehicles, drivers, trips }
}