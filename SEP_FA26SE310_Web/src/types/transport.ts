import type {BookingOpening, BookingOpeningLead} from './bookingPriority'
export type TransportStatus='ACTIVE'|'PAUSED'|'DELETED'
export interface TransportState {status?:TransportStatus;effectiveFrom?:string|null}
export interface StopInfo extends TransportState { stopId: number; stopCode: string; name: string; address: string | null; offsetMinutes?: number }
export interface ApiRoute extends TransportState { routeId: number; routeCode: string; name: string; stops: StopInfo[] }
export interface TransportAffectedTrip {tripId:number;tripCode:string;routeName:string;date:string;time:string;slot:number;slotLabel:string;vehicle:string;bookings:number;executionStatus:'READY'|'IN_PROGRESS'|'COMPLETED'}
export interface TransportImpact {trips:number;bookings:number;passengers:number;runningTrips:number;affectedTrips:TransportAffectedTrip[]}
export interface CalendarSlotSummary { date: string; slot: number; tripCount: number }
export interface TripCancellationResult { tripId: number; status: 'CANCELLED' }
export interface ApiTrip {
  tripId: number; tripCode: string; routeId: number; routeName: string; date: string; time: string;
  arrivalTime: string; slot: number; vehicle: string; driver: string; capacity: number; booked: number;
  slotLabel?:string|null;classStartsAt?:string|null;classEndsAt?:string|null;
  bookingOpening?: BookingOpening | null;
  bookingOpeningLead?: BookingOpeningLead | null;
  semesterId: number; cancellationNote: string | null; status: 'SCHEDULED' | 'PAUSED' | 'CANCELLED'; availableSeats: number; executionStatus?: 'READY' | 'IN_PROGRESS' | 'COMPLETED';
  vehicleId: number | null; driverId: number | null;
  stops: { tripStopId: number; stopId: number; name: string; position: number; arrivalAt: string; actualArrivalAt?: string | null; actualDepartureAt?: string | null }[];
}
export interface StaffMember { userId: number; fullName: string; email: string; role: 'DRIVER' }
export interface Vehicle {
  vehicleId: number; licensePlate: string; capacity: number; driverId: number | null; driverName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
}

export interface SlotDemand { date: string; slot: number; tripCount: number; passengerCount: number; bookingCount: number; wishlistCount: number }
export interface AdminWishlist { routeId: number; boardingStopId: number; alightingStopId: number; wishlistId: number; userId: number; fullName: string; email: string; routeName: string; boardingStop: string; alightingStop: string; date: string; slot: number; status: string }

export interface RecurringTripRule { ruleId: number; routeName: string; vehicle: string; slot: number; time: string; startDate: string; intervalWeeks: number; weekdays: number[]; endType: 'NEVER' | 'UNTIL' | 'COUNT' | 'WEEKS'; untilDate: string | null; occurrences: number | null; weeks?: number | null; generatedCount: number; generatedThrough: string; status: 'ACTIVE' | 'PAUSED' | 'COMPLETED'; lastError: string | null }

export interface TripCreatePreset {
  routeId: number;
  date: string;
  slot: number;
  wishlist: { total: number; legs: { boardingStop: string; alightingStop: string; requests: number }[] };
}
