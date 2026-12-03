import type { AcademicPhase, SchoolDay } from '../utils/academicCalendar'

export type ReportPhase=AcademicPhase|'LEGACY'
export type ReportTripStatus='SCHEDULED'|'PAUSED'|'IN_PROGRESS'|'COMPLETED'|'CANCELLED'
export interface ReportStop {id:string;name:string}
export interface ReportRoute {id:string;name:string;stopIds:string[]}
export interface ReportVehicle {id:string;plate:string}
export interface ReportDriver {id:string;name:string}
export interface ReportTripStop {
  id:string;stopId:string;name:string;position:number;scheduledArrivalAt:string;
  actualArrivalAt:string|null;actualDepartureAt:string|null
}
export interface ReportBoarding {
  passengerId:string;seatCode:string;fromIndex:number;toIndex:number;
  checkedInAt:string;alightedAt:string|null;walkIn:boolean
}
export interface ReportReservation {
  id:string;fromIndex:number;toIndex:number;status:'RESERVED'|'CHECKED_IN'|'CANCELLED';cancellationReason:string|null;walkIn:boolean
}
export interface OperationalTrip {
  id:string;code:string;date:string;slot:number;slotLabel:string;phase:ReportPhase;routeId:string;vehicleId:string;driverId:string;
  capacity:number;status:ReportTripStatus;startedAt:string|null;scheduledDeparture:number;scheduledArrival:number;
  actualDeparture:number|null;actualArrival:number|null;drivingMinutes:number|null;distanceKm:number|null;utilization:number|null;
  stops:ReportTripStop[];boardings:ReportBoarding[];reservations:ReportReservation[]
}
export interface ReportDataset {
  from:string;to:string;semesterName:string;calendar:SchoolDay[];stops:ReportStop[];routes:ReportRoute[];
  vehicles:ReportVehicle[];drivers:ReportDriver[];trips:OperationalTrip[];source:'DATABASE';generatedAt:string
}
export interface ReportFilters {from:string;to:string;routeId:string}
export interface ReportSummary {
  passengers:number;boardings:number;vehicles:number;completed:number;cancelled:number;scheduled:number;paused:number;inProgress:number;
  bookings:number;cancelledBookings:number;noShows:number;walkIns:number;distanceKm:number|null;drivingMinutes:number|null;utilization:number|null;onTime:number|null
}
export type ReportGroup='route'|'stop'|'driver'|'vehicle'
export interface ReportSelection {group:ReportGroup|'slot';id:string;name:string}
export interface ReportGroupRow extends ReportSelection {trips:OperationalTrip[];summary:ReportSummary}
