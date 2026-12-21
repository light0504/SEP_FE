export interface Session {token:string;sessionId:string;tripId:number;expiresAt:string;routeName?:string;vehicle?:string;clockOffsetMs?:number;enabled?:boolean;closed?:boolean}
export interface Fix {id:string;latitude:number;longitude:number;accuracy:number;timestamp:number}
export interface QueueRow {id:string;body:string}
export function parseTimestamp(value:string){return Date.parse(value.replace(/(\.\d{3})\d+/,'$1'));}
export function activationCode(value:string):string|null {
 const trimmed=value.trim();if(/^[A-Za-z0-9_-]{16,100}$/.test(trimmed))return trimmed;
 try{const url=new URL(trimmed);const code=url.searchParams.get('code');return url.protocol==='fbus-gps:'&&url.hostname==='activate'&&code&&/^[A-Za-z0-9_-]{16,100}$/.test(code)?code:null;}catch{return null;}
}
export function decodeGrant(value:unknown,receivedAt=Date.now()):Session {
 const v=(value as {data?:unknown})?.data as Record<string,unknown>|undefined;
 const server=typeof v?.serverTime==='string'?parseTimestamp(v.serverTime):receivedAt;
 if(!v||typeof v.token!=='string'||!v.token||typeof v.sessionId!=='string'||!v.sessionId||!Number.isSafeInteger(v.tripId)||Number(v.tripId)<1||typeof v.expiresAt!=='string'||!Number.isFinite(parseTimestamp(v.expiresAt))||!Number.isFinite(server)||parseTimestamp(v.expiresAt)<=server)throw new Error('Phiên GPS không hợp lệ.');
 return {token:v.token,sessionId:v.sessionId,tripId:Number(v.tripId),expiresAt:v.expiresAt,clockOffsetMs:server-receivedAt,routeName:typeof v.routeName==='string'?v.routeName:undefined,vehicle:typeof v.vehicle==='string'?v.vehicle:undefined};
}
// A fresh fix is sent alongside FIFO backlog, so an outage never leaves the live map waiting for old batches.
export function batchRows(oldest:QueueRow[],newest:QueueRow|null):QueueRow[]{
 const chosen=new Map<string,QueueRow>();if(newest)chosen.set(newest.id,newest);
 for(const row of oldest){if(chosen.size>=100)break;chosen.set(row.id,row);}
 return [...chosen.values()];
}
export function acknowledged(value:unknown,rows:QueueRow[]):string[]{
 const ack=(value as {ack?:unknown})?.ack;if(!Array.isArray(ack)||!ack.every(id=>typeof id==='string'))throw new Error('Máy chủ chưa xác nhận dữ liệu GPS.');
 const sent=new Set(rows.map(r=>r.id));return [...new Set(ack.filter(id=>sent.has(id)))];
}
export function validFix(f:Fix,serverNow:number){return /^[A-Za-z0-9-]{8,64}$/.test(f.id)&&[f.latitude,f.longitude,f.accuracy,f.timestamp].every(Number.isFinite)&&Math.abs(f.latitude)<=90&&Math.abs(f.longitude)<=180&&f.accuracy>=0&&f.accuracy<=10000&&Number.isSafeInteger(f.timestamp)&&f.timestamp>=serverNow-23*3600000&&f.timestamp<=serverNow+30000;}
export function retryDelay(failures:number){return Math.min(60000,10000*2**Math.max(0,failures-1));}

export function sampleFixes(fixes:Fix[],lastAt:number,interval=10000){
 const selected:Fix[]=[];for(const p of [...fixes].sort((a,b)=>a.timestamp-b.timestamp)){if(p.timestamp-lastAt>=interval){selected.push(p);lastAt=p.timestamp;}}
 return {selected,lastAt};
}
