import {useEffect,useRef,useState} from 'react';
import type {AdminGet} from '../services/apiClient';
import TrackingMap, {formatDwell,formatStopTime,type StopTiming,type MapStop, type MapVehicle, type Position, type TraceEndpoint} from '../components/TrackingMap';
import {directionDegrees,distanceMeters,type Coordinate} from '../services/trackingGeometry';
import '../styles/operations.css';
import '../styles/tracking.css';
type Live={sessionId:string|null;serverTime?:string;connected?:boolean;signal?:string;inTransit?:boolean;currentStopPosition?:number;routeConfigured?:boolean;gapDetected?:boolean;tripId:number;routeId?:number;routeName:string;vehicle:string;driverName?:string|null;stale:boolean;offRoute:boolean;position:Position|null;distanceMeters:number;speedKph:number|null;geometry:[number,number][];routeStops?:MapStop[];etas:{stopId:number;name:string;seconds:number;remainingMeters:number;arrivalAt:string}[]};
export default function TrackingPage({request}:{request:AdminGet}){
 const [tab,setTab]=useState<'live'|'history'>('live');return <section className="tracking-workspace"><div className="op-toolbar"><button className={tab==='live'?'btn btn-primary':'btn'} onClick={()=>setTab('live')}>Vị trí xe</button><button className={tab==='history'?'btn btn-primary':'btn'} onClick={()=>setTab('history')}>Lịch sử hành trình</button></div>{tab==='live'?<LiveMap request={request}/>:<JourneyHistory request={request}/>}</section>;
}
const routeKey=(row:Live)=>row.routeId==null?row.routeName:String(row.routeId);
const sessionKey=(row:Live)=>`${row.tripId}:${row.sessionId??'unpaired'}`;
const busColor=(id:number)=>`hsl(${(id*137.508)%360} 62% 37%)`;
const timeValue=(time:string)=>Date.parse(time.replace(/(\.\d{3})\d+/,'$1'));
const emptyGeometry:Coordinate[]=[];
const emptyRouteStops:MapStop[]=[];

type LivePath={routeKey:string;geometry:Coordinate[];routeStops:MapStop[]};
function appendLiveFix(trails:Position[][],position:Position):Position[][] {
 const time=timeValue(position.recordedAt),last=trails.at(-1)?.at(-1);
 if(!Number.isFinite(time)||last&&time<=timeValue(last.recordedAt))return trails;
 const previousSegment=trails.at(-1)??[];
 if(position.headingDegrees===undefined&&last&&time-timeValue(last.recordedAt)<=90000){
  const current:Coordinate=[position.latitude,position.longitude];
  const anchor=[...previousSegment].reverse().find(fix=>time-timeValue(fix.recordedAt)<=90000&&distanceMeters([fix.latitude,fix.longitude],current)>=Math.max(12,Math.min(30,((fix.accuracy??10)+(position.accuracy??10))/2)));
  position={...position,headingDegrees:anchor?directionDegrees([anchor.latitude,anchor.longitude],current):last.headingDegrees};
 }
 const next=last&&time-timeValue(last.recordedAt)<=90000
   ? [...trails.slice(0,-1),[...trails.at(-1)!,position]] : [...trails,[position]];
 let remaining=120;
 const retained:Position[][]=[];
 for(let i=next.length-1;i>=0&&remaining>0;i--){const segment=next[i].slice(-remaining);retained.unshift(segment);remaining-=segment.length;}
 return retained;
}
function isStale(row:Live,clock:number,fetchedAt:number,error:string){
 const recorded=row.position?timeValue(row.position.recordedAt):NaN;
 const server=row.serverTime?timeValue(row.serverTime):fetchedAt;
 return !!error||!row.position||row.stale||!Number.isFinite(recorded)||!Number.isFinite(server)||server-recorded+clock-fetchedAt>90000;
}
function liveStatus(row:Live,stale:boolean,hasLastSignal=!!row.position){
 if(stale&&hasLastSignal)return 'Mất tín hiệu';
 if(row.signal==='NOT_CONNECTED')return 'Chưa kết nối GPS';
 if(row.signal==='UNAVAILABLE')return 'Máy chủ GPS chưa khả dụng';
 if(stale)return 'Chưa nhận tín hiệu';
 const displaced=row.routeConfigured&&row.position?.display? !row.position.display.matchedToRoute:row.offRoute;
 if(displaced)return 'Lệch tuyến';
 return row.inTransit===false?'Đang dừng tại bến':row.inTransit===true?'Đang di chuyển':'Đang cập nhật';
}
function LiveMap({request}:{request:AdminGet}){
 const fetchedAt=useRef(Date.now()),trails=useRef(new Map<number,{sessionId:string|null;segments:Position[][]}>()),paths=useRef(new Map<string,LivePath>());
 const lastRoute=useRef<string|null>(null),[clock,setClock]=useState(Date.now());
 const [rows,setRows]=useState<Live[]>([]),[selected,setSelected]=useState(0),[error,setError]=useState(''),[path,setPath]=useState<LivePath|null>(null);
 useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),5000);return()=>clearInterval(t);},[]);
 useEffect(()=>{
  const c=new AbortController();let timer:ReturnType<typeof setTimeout>;
  async function load(){
   try{
    if(document.visibilityState==='visible'){
     const data=await request<Live[]>('/admin/tracking/live',c.signal);
     if(!c.signal.aborted){
      const active=new Set(data.map(sessionKey));
      const activeIds=new Set(data.map(row=>row.tripId));
      for(const id of trails.current.keys())if(!activeIds.has(id))trails.current.delete(id);
      for(const key of paths.current.keys())if(!active.has(key))paths.current.delete(key);
      for(const row of data){
       const previous=trails.current.get(row.tripId);
       if(row.sessionId&&previous&&row.sessionId!==previous.sessionId)trails.current.delete(row.tripId);
       if(row.position){const segments=trails.current.get(row.tripId)?.segments??[];trails.current.set(row.tripId,{sessionId:row.sessionId??previous?.sessionId??null,segments:appendLiveFix(segments,row.position)});}
      }
      fetchedAt.current=Date.now();setClock(fetchedAt.current);setRows(data);setError('');
     }
    }
   }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải GPS.');}
   finally{if(!c.signal.aborted)timer=setTimeout(load,10000);}
  }
  void load();return()=>{c.abort();clearTimeout(timer);};
 },[request]);
 const [focusRequest,setFocusRequest]=useState(0);
 const selectVehicle=(id:number)=>{setSelected(id);setFocusRequest(value=>value+1);};
 const current=rows.find(row=>row.tripId===selected)??rows.find(row=>routeKey(row)===lastRoute.current)??rows[0];
 const currentRoute=current?routeKey(current):'',currentSession=current?sessionKey(current):'',currentId=current?.tripId,routeConfigured=current?.routeConfigured;
 useEffect(()=>{lastRoute.current=currentRoute||null;},[currentRoute]);
 const sameRoute=current?rows.filter(row=>routeKey(row)===currentRoute):[];
 const stale=current?isStale(current,clock,fetchedAt.current,error):true;
 const lastPosition=current?trails.current.get(current.tripId)?.segments.at(-1)?.at(-1)??current.position:null;
 useEffect(()=>{
  if(!currentId){setPath(null);return;}
  const cached=paths.current.get(currentSession);
  if(cached){setPath(cached);return;}
  const c=new AbortController();
  request<Live|null>('/admin/tracking/trips/'+currentId+'/path',c.signal).then(value=>{
   if(c.signal.aborted)return;
   const next={routeKey:currentRoute,geometry:value?.geometry??[],routeStops:value?.routeStops??[]};
   // A connected session with configured geometry is immutable. Missing paths can be retried by selection.
   if(next.geometry.length)paths.current.set(currentSession,next);
   setPath(next);
  }).catch(()=>undefined);
  return()=>c.abort();
 },[currentId,currentSession,currentRoute,routeConfigured,request]);
 const geometry=path?.routeKey===currentRoute?path.geometry:emptyGeometry;
 const routeStops=path?.routeKey===currentRoute?path.routeStops:emptyRouteStops;
 const vehicles:MapVehicle[]=sameRoute.flatMap(row=>{
  const segments=trails.current.get(row.tripId)?.segments??[];
  const latest=segments.at(-1)?.at(-1);
  const position=latest??row.position;
  if(!position)return [];
  const busStale=isStale(row,clock,fetchedAt.current,error);
  return [{id:row.tripId,label:row.vehicle||`Chuyến ${row.tripId}`,driverName:row.driverName,color:busColor(row.tripId),position,stale:busStale,selected:row.tripId===currentId,status:liveStatus(row,busStale,!!position),trails:segments}];
 });
 return <div className="panel" style={{padding:20}}>
  {error?<p role="alert" className="error">{error}</p>:null}
  {!rows.length?<p>Chưa có chuyến đang chạy.</p>:<div className="tracking-vehicle-list" aria-label="Xe đang chạy">{rows.map(row=>{
   const position=trails.current.get(row.tripId)?.segments.at(-1)?.at(-1)??row.position;
   return <button type="button" key={row.tripId} className={`tracking-vehicle-button${row.tripId===currentId?' selected':''}`} aria-pressed={row.tripId===currentId} onClick={()=>selectVehicle(row.tripId)}>
    <span className="tracking-vehicle-color" style={{backgroundColor:busColor(row.tripId)}}/><strong>{row.vehicle||`Chuyến ${row.tripId}`}</strong><small>{row.routeName} · {liveStatus(row,isStale(row,clock,fetchedAt.current,error),!!position)}</small>
   </button>;
  })}</div>}
  <TrackingMap points={geometry} markers={routeStops} vehicles={vehicles} onVehicleSelect={selectVehicle} focusRequest={focusRequest} viewKey={`${currentRoute||'empty'}-${geometry.length}`}/>
  {current?<>
   {current.position&&current.routeConfigured===false?<p>Tuyến chưa có đường đi để tính giờ đến.</p>:null}
   {current.gapDetected?<p>Hành trình có khoảng thiếu dữ liệu GPS.</p>:null}
   <p>{stale&&lastPosition?'Tín hiệu cuối':'Cập nhật'}: {lastPosition?new Date(lastPosition.recordedAt).toLocaleString('vi-VN'):'—'} · {(current.distanceMeters/1000).toFixed(1)} km · {current.speedKph??'—'} km/h</p>
   <table className="data-table"><thead><tr><th>Điểm dừng</th><th>Còn lại</th><th>Dự kiến đến</th></tr></thead><tbody>{(stale||current.offRoute||current.inTransit===false?[]:current.etas).map(stop=><tr key={stop.stopId}><td>{stop.name}</td><td>{(stop.remainingMeters/1000).toFixed(1)} km</td><td>{new Date(stop.arrivalAt).toLocaleTimeString('vi-VN')} · {Math.ceil(stop.seconds/60)} phút</td></tr>)}</tbody></table>
  </>:null}
 </div>;
}

interface Metrics {
 tripId:number;routeName:string;vehicle:string;driverName?:string|null;firstRecordedAt:string|null;lastRecordedAt:string|null;startedAt?:string|null;completedAt?:string|null;departureAt?:string|null;distanceMeters:number|null;sampleCount:number;gapDetected:boolean;gpsStatus?:'AVAILABLE'|'NONE'|'UNAVAILABLE';
}
interface History {summary:Metrics|null;segments:Coordinate[][];geometry:Coordinate[];detailAvailable:boolean;traceEndpoints?:TraceEndpoint[];routeStops?:MapStop[];sampleTimes?:number[][];stopTimings?:StopTiming[]}
function gpsLabel(row:Metrics){return row.gpsStatus==='UNAVAILABLE'?'GPS chưa khả dụng':row.gpsStatus==='NONE'||row.distanceMeters==null?'Chưa có GPS':`${(row.distanceMeters/1000).toFixed(1)} km`;}
function JourneyHistory({request}:{request:AdminGet}){
 const [date,setDate]=useState(()=>new Date().toLocaleDateString('en-CA')),[page,setPage]=useState(0),[version,setVersion]=useState(0),[list,setList]=useState<{items:Metrics[];page:number;totalPages:number;totalElements:number}|null>(null),[selected,setSelected]=useState<number|null>(null),[history,setHistory]=useState<History|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[snap,setSnap]=useState(true);
 useEffect(()=>{const c=new AbortController();setLoading(true);setError('');request<typeof list>('/admin/tracking/journeys?from='+date+'&to='+date+'&page='+page+'&includeWithoutGps=true',c.signal).then(v=>{if(!c.signal.aborted)setList(v);}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải hành trình.');}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();},[request,date,page,version]);
 useEffect(()=>{setHistory(null);if(!selected)return;const c=new AbortController();request<History|null>('/admin/tracking/trips/'+selected+'/history',c.signal).then(v=>{if(!c.signal.aborted)setHistory(v);}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không tải được hành trình.');});return()=>c.abort();},[request,selected,version]);
 const timings=history?.stopTimings??[];
 const markers=history?.routeStops?.map((marker,index)=>({...marker,timing:marker.stopId!=null?timings.find(t=>t.stopId===marker.stopId):timings[index]?.name===marker.name?timings[index]:undefined}));
 return <div className="panel" style={{padding:20,display:'grid',gap:16}}>
  <div className="op-toolbar"><input type="date" aria-label="Ngày hành trình" value={date} max={new Date().toLocaleDateString('en-CA')} onChange={e=>{if(!e.target.value)return;setDate(e.target.value);setPage(0);setSelected(null);}}/><button className="btn" onClick={()=>setVersion(v=>v+1)}>Tải lại</button></div>
  {error?<p role="alert" className="error">{error}</p>:null}{loading?<p>Đang tải…</p>:null}
  <table className="data-table"><thead><tr><th>Chuyến xe</th><th>Tài xế</th><th>Thời gian ghi nhận</th><th>Quãng đường GPS</th><th></th></tr></thead><tbody>{list?.items.map(row=><tr key={row.tripId}><td>{row.routeName}<br/>{row.vehicle}</td><td>{row.driverName||'—'}</td><td>{formatStopTime(row.firstRecordedAt??row.startedAt??row.departureAt)} – {formatStopTime(row.lastRecordedAt??row.completedAt)}{row.gapDetected?<><br/>Có khoảng thiếu GPS</>:null}</td><td>{gpsLabel(row)}</td><td><button className="btn" onClick={()=>setSelected(row.tripId)}>Xem hành trình</button></td></tr>)}</tbody></table>
  {!loading&&!list?.items.length?<p>Chưa có hành trình.</p>:null}
  {list&&list.totalPages>1?<div className="op-toolbar"><button className="btn" disabled={page===0||loading} onClick={()=>setPage(v=>v-1)}>Trước</button><span>{page+1} / {list.totalPages}</span><button className="btn" disabled={page+1>=list.totalPages||loading} onClick={()=>setPage(v=>v+1)}>Sau</button></div>:null}
  {history?.summary?<>
   <strong>{history.summary.routeName} · {history.summary.vehicle}{history.summary.driverName?` · ${history.summary.driverName}`:''}</strong>
   {history.detailAvailable||history.geometry.length>0?<>
    {history.detailAvailable&&<div className="op-toolbar"><button className={snap?'btn btn-primary':'btn'} onClick={()=>setSnap(true)}>Khớp đường đi</button><button className={!snap?'btn btn-primary':'btn'} onClick={()=>setSnap(false)}>GPS gốc</button></div>}
    <TrackingMap points={history.geometry} traces={history.segments} markers={markers} traceEndpoints={history.traceEndpoints} sampleTimes={history.sampleTimes} historyDriverName={history.summary.driverName} snapToRoute={snap} viewKey={'history-'+selected}/>
    {history.detailAvailable&&<span>Đường đi: xanh lá · Hành trình: xanh dương</span>}
   </>:<p>{history.summary.gpsStatus==='UNAVAILABLE'?'Dịch vụ GPS chưa khả dụng.':'Chưa có tọa độ chi tiết khả dụng.'}</p>}
   {history.summary.distanceMeters!=null&&history.summary.gpsStatus!=='NONE'&&history.summary.gpsStatus!=='UNAVAILABLE'&&<p>{history.summary.sampleCount} mẫu GPS · {gpsLabel(history.summary)}</p>}
   {timings.length>0&&<><strong>Thời gian thực tế tại điểm dừng</strong><table className="data-table"><thead><tr><th>Điểm dừng</th><th>Đến / bắt đầu đón</th><th>Rời / kết thúc</th><th>Thời lượng dừng</th></tr></thead><tbody>{timings.map(stop=><tr key={stop.position}><td>{stop.name}</td><td>{stop.position===timings[0].position?<><small>Bắt đầu đón</small><br/>{formatStopTime(stop.startAt)}</>:formatStopTime(stop.arrivalAt)}</td><td>{stop.position===timings.at(-1)?.position?<><small>Kết thúc chuyến</small><br/>{formatStopTime(stop.completedAt)}</>:formatStopTime(stop.departureAt)}</td><td>{formatDwell(stop.dwellSeconds)}</td></tr>)}</tbody></table></>}
  </>:null}
 </div>;
}
