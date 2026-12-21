import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import {AppState,Platform,NativeModules} from 'react-native';
import {API,TRACKING,request} from './config';
import {activationCode,parseTimestamp,acknowledged,batchRows,decodeGrant,retryDelay,sampleFixes,validFix,type Fix,type QueueRow,type Session} from './protocol';
export type {Session} from './protocol';
const TASK='fbus-gps-location-v1',KEY='fbus.gps.session',PENDING='fbus.gps.pendingStop',LAST='fbus.gps.lastSent',ERROR='fbus.gps.error';
export interface CompanionState {paired:boolean;tripId:string|null;code:string|null;running:boolean}
export async function companionState():Promise<CompanionState> {
 const bridge=NativeModules.FBusCompanion;
 if(Platform.OS!=='android'||!bridge)throw new Error('Cần bản Android mới của FBus GPS.');
 return bridge.state();
}
const STORE={keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY};
const put=(key:string,value:string)=>SecureStore.setItemAsync(key,value,STORE);
const db=SQLite.openDatabaseSync('gps-queue.db');
db.execSync('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS points(id TEXT PRIMARY KEY,session_id TEXT NOT NULL,timestamp INTEGER NOT NULL,body TEXT NOT NULL); CREATE INDEX IF NOT EXISTS queue_session ON points(session_id,timestamp); CREATE TABLE IF NOT EXISTS fix_cursor(session_id TEXT PRIMARY KEY,last_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS gps_intent(id INTEGER PRIMARY KEY,stopped INTEGER NOT NULL)');
let serial=Promise.resolve(),nextNetworkAt=0,failures=0;
function exclusive<T>(fn:()=>Promise<T>):Promise<T>{const next=serial.then(fn,fn);serial=next.then(()=>undefined,()=>undefined);return next;}
export async function session():Promise<Session|null>{const raw=await SecureStore.getItemAsync(KEY);if(!raw)return null;try{const s=JSON.parse(raw) as Session;if(typeof s.token!=='string'||typeof s.sessionId!=='string'||!Number.isFinite(parseTimestamp(s.expiresAt)))throw Error();if(db.getFirstSync<{stopped:number}>('SELECT stopped FROM gps_intent WHERE id=1')?.stopped===1){s.enabled=false;s.closed=true;}return s;}catch{await SecureStore.deleteItemAsync(KEY);return null;}}
export async function pair(value:string){return exclusive(async()=>{
 const code=activationCode(value);if(!code)throw new Error('Mã kết nối không hợp lệ.');if(await session())throw new Error('Dừng phiên hiện tại trước khi kết nối chuyến khác.');
 const response=await request(API,'/tracking/exchange','POST',undefined,{code,deviceName:Platform.OS==='ios'?'FBus GPS · iPhone':'FBus GPS · Android'});
 const s=decodeGrant(response);await SecureStore.deleteItemAsync(LAST);await SecureStore.deleteItemAsync(ERROR);await put(KEY,JSON.stringify(s));db.runSync('INSERT OR REPLACE INTO gps_intent VALUES (1,0)');nextNetworkAt=0;failures=0;return s;
});}
async function stopLocation(){if(await Location.hasStartedLocationUpdatesAsync(TASK))await Location.stopLocationUpdatesAsync(TASK);}
async function stopLocal(){const old=await session();try{await stopLocation();if(old)await NativeModules.FBusCompanion?.clearTrip(String(old.tripId));}finally{await SecureStore.deleteItemAsync(KEY);db.runSync('DELETE FROM points');db.runSync('DELETE FROM fix_cursor');nextNetworkAt=0;}}
export async function stop(){return exclusive(async()=>{
 db.runSync('INSERT OR REPLACE INTO gps_intent VALUES (1,1)');await stopLocation();const s=await session();if(!s)return;
 try{await put(PENDING,s.token);await put(KEY,JSON.stringify({...s,enabled:false,closed:true}));}finally{await stopLocation();}
 await flushUnlocked(true);await drainClosedUnlocked();
});}

async function revokePending(){const token=await SecureStore.getItemAsync(PENDING);if(!token)return;try{await request(API,'/tracking/session','DELETE',token);await SecureStore.deleteItemAsync(PENDING);}catch(e){if([401,403,410].includes((e as {status?:number}).status??0)){await SecureStore.deleteItemAsync(PENDING);return;}throw new Error('Đã dừng GPS. Sẽ đồng bộ khi có mạng.');}}
function enqueue(s:Session,locations:Location.LocationObject[]){const now=Date.now()+(s.clockOffsetMs??0);db.withTransactionSync(()=>{
 const fixes:Fix[]=[];for(const l of locations){if(l.coords.accuracy==null)continue;const p:Fix={id:Crypto.randomUUID(),latitude:l.coords.latitude,longitude:l.coords.longitude,accuracy:l.coords.accuracy,timestamp:Math.round(l.timestamp+(s.clockOffsetMs??0))};if(validFix(p,now))fixes.push(p);}
 const cursor=db.getFirstSync<{last_at:number}>('SELECT last_at FROM fix_cursor WHERE session_id=?',s.sessionId)?.last_at??0;
 const sampled=sampleFixes(fixes,cursor);for(const p of sampled.selected)db.runSync('INSERT OR IGNORE INTO points VALUES(?,?,?,?)',p.id,s.sessionId,p.timestamp,JSON.stringify(p));
 db.runSync('INSERT OR REPLACE INTO fix_cursor VALUES (?,?)',s.sessionId,sampled.lastAt);
 db.runSync('DELETE FROM points WHERE timestamp<? OR session_id<>?',now-23*3600000,s.sessionId);
 db.runSync('DELETE FROM points WHERE id IN (SELECT id FROM points ORDER BY timestamp DESC LIMIT -1 OFFSET 8640)');
});}
async function registerLocation(s:Session){if(!(await Location.hasStartedLocationUpdatesAsync(TASK)))await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.High,timeInterval:10000,distanceInterval:0,deferredUpdatesInterval:10000,pausesUpdatesAutomatically:false,activityType:Location.ActivityType.AutomotiveNavigation,showsBackgroundLocationIndicator:true,foregroundService:{notificationTitle:'FBus GPS đang hoạt động',notificationBody:s.routeName??'Đang gửi vị trí chuyến xe',killServiceOnDestroy:false}});}
export async function start(){return exclusive(async()=>{
 if(AppState.currentState!=='active')throw new Error('Mở FBus GPS để bật gửi vị trí.');const s=await session();if(!s)throw new Error('Chưa kết nối chuyến.');if((await companionState()).tripId!==String(s.tripId))throw new Error('Chuyến đã kết thúc.');if(s.closed)throw new Error('Đang đồng bộ dữ liệu cuối chuyến.');
 const foreground=await Location.getForegroundPermissionsAsync();if(!foreground.granted||foreground.android?.accuracy==='coarse'||foreground.ios?.accuracy==='reduced')throw new Error('Bật quyền vị trí chính xác cho FBus GPS.');
 if(!(await Location.getBackgroundPermissionsAsync()).granted)throw new Error('Cho phép vị trí luôn luôn trong cài đặt ứng dụng.');
 if(!(await Location.hasServicesEnabledAsync()))throw new Error('Hãy bật vị trí trên điện thoại.');
 try{await request(API,'/tracking/session','GET',s.token);}catch(e){if([401,403,410].includes((e as {status?:number}).status??0))await stopLocal();throw e;}
 // Migrate sessions saved by older builds to a keychain class readable while the screen is locked.
 if((await companionState()).tripId!==String(s.tripId))throw new Error('Chuyến đã kết thúc.');
 s.enabled=true;await put(KEY,JSON.stringify(s));db.runSync('INSERT OR REPLACE INTO gps_intent VALUES (1,0)');await registerLocation(s);
 if((await companionState()).tripId!==String(s.tripId)){await stopLocation();throw new Error('Chuyến đã kết thúc.');}
 const initial=await Location.getLastKnownPositionAsync({maxAge:15000,requiredAccuracy:100}).catch(()=>null);if(initial)enqueue(s,[initial]);await flushUnlocked(true);
});}
async function flushUnlocked(force=false){
 const local=await session();
 if(local&&!local.closed&&(await companionState()).tripId!==String(local.tripId)){
  db.runSync('INSERT OR REPLACE INTO gps_intent VALUES (1,1)');await stopLocation();
  await put(KEY,JSON.stringify({...local,enabled:false,closed:true}));force=true;
 }
 if(!force&&Date.now()<nextNetworkAt)return;
 try{
  await revokePending();const s=await session();if(!s)return;
  if(s.closed){try{await request(API,'/tracking/session','DELETE',s.token);}catch(e){if(![401,403,410].includes((e as {status?:number}).status??0))throw e;}}
  const now=Date.now()+(s.clockOffsetMs??0);if(parseTimestamp(s.expiresAt)<=now){await stopLocal();await put(ERROR,'Phiên GPS đã hết hạn. Kết nối lại từ app tài xế.');return;}
  db.runSync('DELETE FROM points WHERE timestamp<? OR session_id<>?',now-23*3600000,s.sessionId);
  const newest=db.getFirstSync<QueueRow>('SELECT id,body FROM points WHERE session_id=? ORDER BY timestamp DESC LIMIT 1',s.sessionId);
  const oldest=db.getAllSync<QueueRow>('SELECT id,body FROM points WHERE session_id=? ORDER BY timestamp LIMIT 100',s.sessionId);
  const rows=batchRows(oldest,newest).filter(row=>{try{if(validFix(JSON.parse(row.body),now))return true;}catch{}db.runSync('DELETE FROM points WHERE id=? AND session_id=?',row.id,s.sessionId);return false;});
  if(!rows.length){if(s.closed){await stopLocal();return;}await request(API,'/tracking/session','GET',s.token);}
  else{
   const result=await request(TRACKING,'/v1/points','POST',s.token,{points:rows.map(r=>JSON.parse(r.body))});const ids=acknowledged(result,rows);if(!ids.length)throw new Error('Máy chủ chưa xác nhận dữ liệu GPS.');
   db.withTransactionSync(()=>{for(const id of ids)db.runSync('DELETE FROM points WHERE id=? AND session_id=?',id,s.sessionId);});await put(LAST,new Date().toISOString());
   if(result.active===false){db.runSync('INSERT OR REPLACE INTO gps_intent VALUES (1,1)');s.enabled=false;s.closed=true;try{await put(KEY,JSON.stringify(s));}finally{await stopLocation();}}
   if(s.closed&&(db.getFirstSync<{n:number}>('SELECT count(*) n FROM points WHERE session_id=?',s.sessionId)?.n??0)===0){await stopLocal();}
  }

  failures=0;nextNetworkAt=Date.now()+10000;await SecureStore.deleteItemAsync(ERROR);
 }catch(e){const message=e instanceof Error?e.message:'Chưa gửi được vị trí.';await put(ERROR,message);
  if([401,403,410].includes((e as {status?:number}).status??0)){await stopLocal();return;}
  nextNetworkAt=Date.now()+retryDelay(++failures);throw e;
 }
}
async function drainClosedUnlocked(){
 const began=Date.now();for(let i=0;i<4;i++){const current=await session();if(!current?.closed||Date.now()-began>12000)break;await new Promise(resolve=>setTimeout(resolve,2100));await flushUnlocked(true);}
}
export function flush(force=false){return exclusive(async()=>{await flushUnlocked(force);await drainClosedUnlocked();});}
export async function status(){return {session:await session(),running:await Location.hasStartedLocationUpdatesAsync(TASK),queued:db.getFirstSync<{n:number}>('SELECT count(*) n FROM points')?.n??0,lastSent:await SecureStore.getItemAsync(LAST),error:await SecureStore.getItemAsync(ERROR)};}
TaskManager.defineTask<{locations:Location.LocationObject[]}>(TASK,async({data,error})=>{
 if(error){await put(ERROR,'Không lấy được vị trí. Kiểm tra quyền GPS.');return;}if(!data)return;
 try{await exclusive(async()=>{const s=await session();if(!s?.enabled)return;if((await companionState()).tripId!==String(s.tripId)){await stopLocation();await flushUnlocked(true);return;}enqueue(s,data.locations);await flushUnlocked().then(drainClosedUnlocked).catch(()=>undefined);});}catch{await put(ERROR,'Chưa lưu được vị trí. Mở lại FBus GPS để kiểm tra.').catch(()=>undefined);}
});

// The command is received over Android's local authenticated provider, never from a public URL.
export async function syncCompanion(){
 let command=await companionState();
 let current=await session();
 if(!command.paired){await stopLocation();if(current)await flush(true);return;}
 if(current&&(current.closed||String(current.tripId)!==command.tripId)){await flush(true);current=await session();command=await companionState();}
 if(!command.tripId||!command.code)return;
 if(current&&String(current.tripId)!==command.tripId)throw new Error('Đang đồng bộ chuyến trước. Thử lại khi có mạng.');
 if(!current){const grant=await pair(command.code);if(String(grant.tripId)!==command.tripId){await stop();throw new Error('Thông tin chuyến không khớp.');}current=grant;}
 if(!current.closed&&!(await Location.hasStartedLocationUpdatesAsync(TASK))){await start();}
 else await flush();
}
