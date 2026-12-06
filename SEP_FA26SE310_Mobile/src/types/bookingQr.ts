export interface BookingQr { qrCode:string;serverTime:string;expiresAt:string;refreshAfterSeconds:number }
export interface DriverQrPreview {bookingId:number;fullName:string;seatCode:string;boardingStop:string;alightingStop:string;tripCode:string;alreadyCheckedIn:boolean;serverTime:string;expiresAt:string}
export interface DriverQrCheckIn {booking:import('./studentBookings').StudentBooking;alreadyCheckedIn:boolean}
// Use a monotonic deadline and subtract round-trip time so device clock skew cannot extend the countdown.
export const qrDeadline=(serverTime:string,expiresAt:string,requestStarted:number)=>performance.now()+Math.max(0,Date.parse(expiresAt)-Date.parse(serverTime)-(performance.now()-requestStarted));
export const qrSeconds=(deadline:number)=>Math.max(0,Math.ceil((deadline-performance.now())/1000));

