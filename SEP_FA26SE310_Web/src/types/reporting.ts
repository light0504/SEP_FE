export interface ReportStop { id: string; name: string }
export interface ReportRoute { id: string; name: string; stopIds: string[]; distancesKm: number[]; drivingMinutes: number }
export interface ReportVehicle { id: string; plate: string; capacity: number }
export interface ReportDriver { id: string; name: string }
export interface ReportBoarding { passengerId: string; name: string; seatCode: string; fromIndex: number; toIndex: number }
export interface OperationalTrip {
  id: string; code: string; date: string; slot: number; routeId: string; vehicleId: string; driverId: string;
  status: 'COMPLETED' | 'CANCELLED'; scheduledDeparture: number; scheduledArrival: number;
  actualDeparture: number | null; actualArrival: number | null; drivingMinutes: number; distanceKm: number;
  boardings: ReportBoarding[];
}
export interface ReportDataset {
  from: string; to: string; stops: ReportStop[]; routes: ReportRoute[];
  vehicles: ReportVehicle[]; drivers: ReportDriver[]; trips: OperationalTrip[];
}
export interface ReportFilters { from: string; to: string; routeId: string }
export interface ReportSummary {
  passengers: number; boardings: number; vehicles: number; completed: number; cancelled: number;
  distanceKm: number; drivingMinutes: number; utilization: number | null; onTime: number | null;
}
export type ReportGroup = 'route' | 'stop' | 'driver' | 'vehicle';
export interface ReportSelection { group: ReportGroup | 'slot'; id: string; name: string }
export interface ReportGroupRow extends ReportSelection { trips: OperationalTrip[]; summary: ReportSummary }
