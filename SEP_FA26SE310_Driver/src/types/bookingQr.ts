import type { CrewDetail } from './crew';
export interface QrPreview { bookingId:number;fullName:string;email:string;seatCode:string;boardingStop:string;alightingStop:string;alreadyCheckedIn:boolean;serverTime:string;expiresAt:string }
export interface QrCheckIn { bookingId:number;fullName:string;seatCode:string;alreadyCheckedIn:boolean;detail:CrewDetail }
export interface DriverBoardingQr {qrCode:string;serverTime:string;expiresAt:string;refreshAfterSeconds:number;tripId:number;stopPosition:number;stopName:string;tripCode:string}
// Use a monotonic deadline and subtract round-trip time so device clock skew cannot extend the countdown.
export const qrDeadline=(serverTime:string,expiresAt:string,requestStarted:number)=>performance.now()+Math.max(0,Date.parse(expiresAt)-Date.parse(serverTime)-(performance.now()-requestStarted));
export const qrSeconds=(deadline:number)=>Math.max(0,Math.ceil((deadline-performance.now())/1000));

