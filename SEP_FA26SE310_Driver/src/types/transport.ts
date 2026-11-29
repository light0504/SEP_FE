export interface TripStop {
  tripStopId: number; stopId: number; name: string; position: number; arrivalAt: string; actualArrivalAt?: string | null; actualDepartureAt?: string | null;
}
export interface TripInfo {
  tripId: number; tripCode: string; routeId: number; routeName: string; date: string; time: string;
  arrivalTime: string; slot: number; slotLabel?:string|null; classStartsAt?:string|null; classEndsAt?:string|null; vehicle: string; driver: string; capacity: number;
  executionStatus?: 'READY' | 'IN_PROGRESS' | 'COMPLETED'; semesterId?:number; cancellationNote?:string|null; availableSeats: number; status: string; stops: TripStop[];
}
export interface AvailableSeat { seatId: number; seatCode: string; status: 'AVAILABLE' | 'BOOKED' }
