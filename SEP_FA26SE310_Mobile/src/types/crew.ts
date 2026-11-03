import type { StudentTrip } from './studentTrips';
export interface CrewOperation { status: 'READY' | 'IN_PROGRESS' | 'COMPLETED'; currentStopPosition: number; startedAt: string | null; completedAt: string | null }
export interface CrewTrip { trip: StudentTrip & { busAttendant: string | null; booked: number }; operation: CrewOperation; canDrive: boolean; canManagePassengers: boolean }
export interface CrewPassenger { bookingId: number; bookingCode: string; fullName: string; email: string; seatCode: string; boardingTripStopId: number; boardingStop: string; boardingPosition: number; alightingTripStopId: number; alightingStop: string; alightingPosition: number; status: string; checkedInAt: string | null; alightedAt: string | null }
export interface CrewDetail extends CrewTrip { passengers: CrewPassenger[] }
export interface CrewReport { reportId: number; tripId: number; tripCode: string; routeName: string; vehicle: string; reporter: string; reporterRole: string; category: string; priority: string; location: string; description: string; status: string; createdAt: string; resolution: string | null; resolvedBy: string | null; updatedAt: string | null }
export type CrewSection = 'trip' | 'passengers' | 'reports';
export const operationLabels: Record<string,string> = { READY: 'Chưa khởi hành', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Đã hoàn thành' };
export const passengerLabels: Record<string,string> = { RESERVED: 'Chờ đón', CHECKED_IN: 'Đang trên xe', ALIGHTED: 'Đã xuống xe', NO_SHOW: 'Vắng mặt', CANCELLED: 'Đã hủy' };
export const reportCategories = [{ value:'VEHICLE', label:'Sự cố phương tiện' },{ value:'CAPACITY', label:'Sức chứa' },{ value:'DELAY', label:'Trễ giờ / tuyến đường' },{ value:'PASSENGER', label:'Sự cố hành khách' },{ value:'OTHER', label:'Khác' }];
export const reportPriorities = [{ value:'LOW', label:'Thấp' },{ value:'NORMAL', label:'Bình thường' },{ value:'URGENT', label:'Khẩn cấp' }];
export const reportStatuses: Record<string,string> = { OPEN:'Mới gửi', IN_REVIEW:'Đang xử lý', RESOLVED:'Đã xử lý' };

