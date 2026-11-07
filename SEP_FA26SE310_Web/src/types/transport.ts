import type {BookingOpening, BookingOpeningLead} from './bookingPriority'
export interface StopInfo { stopId: number; stopCode: string; name: string; address: string; offsetMinutes?: number }
export interface ApiRoute { routeId: number; routeCode: string; name: string; stops: StopInfo[] }
export interface ApiTrip {
  tripId: number; tripCode: string; routeId: number; routeName: string; date: string; time: string;
  arrivalTime: string; slot: number; vehicle: string; driver: string; capacity: number; booked: number;
  bookingOpening?: BookingOpening | null;
  bookingOpeningLead?: BookingOpeningLead | null;
  status: 'SCHEDULED' | 'PAUSED'; availableSeats: number; executionStatus?: 'READY' | 'IN_PROGRESS' | 'COMPLETED';
  vehicleId: number | null; driverId: number | null; busAttendantId: number | null; busAttendant: string | null;
  stops: { tripStopId: number; stopId: number; name: string; position: number; arrivalAt: string }[];
}
export interface StaffMember { userId: number; fullName: string; email: string; role: 'DRIVER' | 'BUS_ATTENDANT' }
export interface Vehicle {
  vehicleId: number; licensePlate: string; capacity: number; driverId: number; driverName: string;
  busAttendantId: number | null; busAttendantName: string | null; status: 'ACTIVE' | 'INACTIVE';
}

export interface SlotDemand { date: string; slot: number; tripCount: number; passengerCount: number; bookingCount: number; wishlistCount: number }
export interface AdminWishlist { wishlistId: number; userId: number; fullName: string; email: string; routeName: string; boardingStop: string; alightingStop: string; date: string; slot: number; status: string }

export interface RecurringTripRule { ruleId: number; routeName: string; vehicle: string; slot: number; time: string; startDate: string; intervalWeeks: number; weekdays: number[]; endType: 'NEVER' | 'UNTIL' | 'COUNT' | 'WEEKS'; untilDate: string | null; occurrences: number | null; weeks?: number | null; generatedCount: number; generatedThrough: string; status: 'ACTIVE' | 'PAUSED' | 'COMPLETED'; lastError: string | null }
