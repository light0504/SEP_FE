export interface StudentBooking {
  semesterId?: number;
  semesterName?: string;
  tripStatus?: string;
  cancellationNote?: string | null;
  executionStatus?: string;
  usageStatus?: string;
  bookingId: number;
  bookingCode: string;
  tripId: number;
  tripCode: string;
  boardingStopId: number;
  boardingStop: string;
  alightingStopId: number;
  alightingStop: string;
  seatId: number;
  seatCode: string;
  status: string;
  reservedAt: string;
  checkedInAt: string | null;
  cancelledAt: string | null;
  departureAt?: string;
  cancellationReason?: string | null;
  alightedAt?: string | null;
}
