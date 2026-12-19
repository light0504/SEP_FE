export interface WishlistInput { routeId: number; boardingStopId: number; alightingStopId: number; date: string; slot: number }
export interface Wishlist extends WishlistInput { wishlistId: number; routeName: string; boardingStop: string; alightingStop: string; status: 'ACTIVE' | 'CANCELLED' | 'FULFILLED'; createdAt: string }
export type PlanDayStatus = 'WAITLISTED' | 'AVAILABLE' | 'RESERVED' | 'CHECKED_IN' | 'CANCELLED' | 'NO_TRIP' | 'FULL' | 'ALREADY_BOOKED' | 'PAST' | 'UNAVAILABLE';
export interface PlanDay { date: string; status: PlanDayStatus; tripId: number | null; tripCode: string | null; time: string | null; bookingId?: number | null; seatCode?: string | null; availableSeats?: number; wishlistId?: number | null; wishlistStatus?: 'ACTIVE' | 'CANCELLED' | 'FULFILLED' | null; wishlistNote?: string | null }
export interface PlanInput { routeId: number; boardingStopId: number; alightingStopId: number; startDate: string; endDate: string; weekdays: number[]; slot: number; idempotencyKey?: string; wishlistMissingTrips?: boolean }
export interface PlanPreview { days: PlanDay[]; totalDates: number; availableCount: number }
export interface BookingPlan { planId: number; routeId: number; routeName: string; boardingStop: string; alightingStop: string; slot: number; startDate: string; endDate: string; weekdays: number[]; status: 'ACTIVE' | 'CANCELLED'; wishlistMissingTrips?: boolean; days: PlanDay[] }
export const planStatus: Record<PlanDayStatus, string> = { WAITLISTED: 'Đang chờ phân bổ', AVAILABLE: 'Có thể đặt', RESERVED: 'Đã đặt', CHECKED_IN: 'Đã lên xe', CANCELLED: 'Đã hủy', NO_TRIP: 'Chưa có chuyến', FULL: 'Hết ghế', ALREADY_BOOKED: 'Đã có đặt chỗ', PAST: 'Đã qua ngày', UNAVAILABLE: 'Không nhận đặt chỗ' };

export type BookingPlanSummary = Omit<BookingPlan, 'days'>;
