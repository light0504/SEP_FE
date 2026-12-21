export interface TrackingPosition {latitude:number;longitude:number;recordedAt:string;accuracy?:number}
export interface TrackingView {sessionId?:string|null;tripId:number;stale:boolean;offRoute:boolean;routeConfigured?:boolean;gapDetected?:boolean;serverTime?:string;inTransit?:boolean;currentStopPosition?:number;position:TrackingPosition|null;geometry?:[number,number][];etas:{stopId:number;name:string;arrivalAt:string;seconds:number;basis?:string}[]}
export interface TrackingMapProps {position:TrackingPosition|null;geometry:[number,number][];stale:boolean}
