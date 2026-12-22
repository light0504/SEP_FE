import {useEffect,useMemo,useState} from 'react';
import TrackingMap,{formatDwell,formatStopTime,type MapStop,type MapVehicle,type Position,type StopTiming,type TraceEndpoint} from '../components/TrackingMap';
import type {Coordinate} from '../services/trackingGeometry';
import '../styles/tracking.css';

type Eta={stopId:number;name:string;remainingMeters:number;seconds:number;arrivalAt:string;basis:'RECENT_SPEED'|'CONFIGURED_SPEED'};
type Bus={tripId:number;vehicle:string;position:Position;inTransit:boolean;offRoute:boolean;stale:boolean;speedKph:number|null;distanceMeters:number;currentStopPosition:number;etas:Eta[]};
type Preview={geometry:Coordinate[];routeStops:MapStop[];defaultSpeedKph:number;frames:{time:string;vehicles:Bus[];stopTimings:{tripId:number;stops:StopTiming[]}[]}[]};
const colors=['#157353','#2362b4','#b85b22'];
const demoDriverNames:Record<number,string>={1:'Nguyễn Văn Minh',2:'Trần Văn Hùng'};
const clock=(time:string)=>new Date(time).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const arrivalTime=(time:string)=>new Date(time).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
function rawPosition(p:Position):Position{return {...p,display:{latitude:p.latitude,longitude:p.longitude,matchedToRoute:false}};}

function recordedSegments(data:Preview,index:number,tripId:number,raw=false):Position[][] {
 const segments:Position[][]=[];
 for(const frame of data.frames.slice(0,index+1)){
  const bus=frame.vehicles.find(item=>item.tripId===tripId);if(!bus?.position)continue;
  const p=bus.position,last=segments.at(-1)?.at(-1);
  const timestamp=Date.parse(p.recordedAt);if(last&&timestamp<=Date.parse(last.recordedAt))continue;
  const point=raw?rawPosition(p):p;
  if(last&&timestamp-Date.parse(last.recordedAt)<=90000)segments.at(-1)!.push(point);else segments.push([point]);
 }
 return segments;
}

export default function TrackingPreviewPage(){
 const [data,setData]=useState<Preview|null>(null),[error,setError]=useState('');
 const [index,setIndex]=useState(6),[playing,setPlaying]=useState(false),[selected,setSelected]=useState(1),[stopId,setStopId]=useState(3),[raw,setRaw]=useState(false);
 const [focusRequest,setFocusRequest]=useState(0);
 const selectVehicle=(id:number)=>{setSelected(id);setFocusRequest(value=>value+1);};
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/__tracking-preview',{signal:controller.signal}).then(async response=>{const value=await response.json();if(!response.ok)throw Error(value.message);return value as Preview;}).then(value=>{if(!controller.signal.aborted){setData(value);setIndex(Math.min(6,value.frames.length-1));setStopId(value.routeStops.length);}}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không tải được dữ liệu mô phỏng.');});
  return()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(!playing||!data)return;
  const timer=setInterval(()=>setIndex(i=>Math.min(i+1,data.frames.length-1)),1100);
  return()=>clearInterval(timer);
 },[data,playing]);
 useEffect(()=>{if(data&&index===data.frames.length-1)setPlaying(false);},[data,index]);
 const frame=data?.frames[index];
 const vehicles=useMemo<MapVehicle[]>(()=>{
  if(!data||!frame)return [];
  return frame.vehicles.flatMap((bus,i)=>{
   const completed=frame.stopTimings?.find(item=>item.tripId===bus.tripId)?.stops.at(-1)?.completedAt;
   if(completed)return [];
   return [{id:bus.tripId,label:bus.vehicle,driverName:demoDriverNames[bus.tripId],color:colors[i%colors.length],position:raw?rawPosition(bus.position):bus.position,stale:bus.stale,rawTrail:raw,selected:bus.tripId===selected,status:bus.stale?'Mất tín hiệu':!bus.inTransit?'Đang dừng tại bến':bus.position.display?.matchedToRoute===false?'Lệch tuyến':'Đang di chuyển',trails:recordedSegments(data,index,bus.tripId,raw)}];
  });
 },[data,frame,index,selected,raw]);
 if(!data||!frame)return <main className="tracking-workspace" style={{padding:24}}><h1>Mô phỏng theo dõi xe</h1><p role="status">{error||'Đang tải dữ liệu mô phỏng…'}</p></main>;
 const bus=frame.vehicles.find(item=>item.tripId===selected)??frame.vehicles[0];
 const timings=frame.stopTimings?.find(item=>item.tripId===bus.tripId)?.stops??[];
 const completed=!!timings.at(-1)?.completedAt;
 const markers=data.routeStops.map((marker,i)=>({...marker,timing:timings.find(item=>item.stopId===marker.stopId)??timings[i]}));
 const history=completed?recordedSegments(data,index,bus.tripId):[];
 const traces:Coordinate[][]=history.map(segment=>segment.map(p=>[p.latitude,p.longitude]));
 const sampleTimes=history.map(segment=>segment.map(p=>Date.parse(p.recordedAt)));
 const endpoints:TraceEndpoint[]=history.flatMap((segment,segmentIndex)=>segment.length>1?[{segmentIndex,start:true,recordedAt:segment[0].recordedAt},{segmentIndex,start:false,recordedAt:segment.at(-1)!.recordedAt}]:[{segmentIndex,start:true,recordedAt:segment[0].recordedAt}]);
 const eta=bus.etas.find(item=>item.stopId===stopId);
 const stop=data.routeStops[stopId-1];
 const speed=eta?.basis==='CONFIGURED_SPEED'?data.defaultSpeedKph:eta?.basis==='RECENT_SPEED'?bus.speedKph:null;
 const arrived=bus.currentStopPosition===stopId-1;
 const passed=bus.currentStopPosition>stopId-1;
 const arrival=eta?arrivalTime(eta.arrivalAt):arrived?'Đã đến bến':passed?'Đã qua bến':'—';
 return <main className="tracking-workspace tracking-preview">
  <div className="tracking-preview-heading"><div><h1>Mô phỏng theo dõi xe</h1><span>{clock(frame.time)} · {index*10}s / {(data.frames.length-1)*10}s</span></div><span className="tracking-preview-badge">Dữ liệu GPS mô phỏng</span></div>
  <div className="panel tracking-preview-controls">
   <button className="btn btn-primary" onClick={()=>{if(index===data.frames.length-1)setIndex(0);setPlaying(p=>!p);}}>{playing?'Tạm dừng':'Chạy mô phỏng'}</button>
   <button className="btn" onClick={()=>{setPlaying(false);setIndex(0);}}>Bắt đầu lại</button>
   <button className="btn" onClick={()=>{setPlaying(false);setSelected(2);setIndex(Math.min(16,data.frames.length-1));}}>Mất tín hiệu</button>
   <button className="btn" onClick={()=>{setPlaying(false);setSelected(1);setIndex(data.frames.length-1);}}>Chuyến hoàn thành</button>
   <button className="btn" disabled={index===0} onClick={()=>{setPlaying(false);setIndex(i=>Math.max(0,i-1));}}>−10s</button>
   <input type="range" aria-label="Thời điểm mô phỏng" min={0} max={data.frames.length-1} value={index} onChange={event=>{setPlaying(false);setIndex(Number(event.target.value));}}/>
   <button className="btn" disabled={index===data.frames.length-1} onClick={()=>{setPlaying(false);setIndex(i=>Math.min(data.frames.length-1,i+1));}}>+10s</button>
  </div>
  <div className="tracking-preview-grid">
   <section className="panel tracking-preview-map" style={{padding:16}}>
    <div className="op-toolbar"><button className={!raw?'btn btn-primary':'btn'} onClick={()=>setRaw(false)}>Khớp đường đi</button><button className={raw?'btn btn-primary':'btn'} onClick={()=>setRaw(true)}>GPS gốc</button></div>
    <div className="tracking-vehicle-list">{vehicles.map(v=><button key={v.id} type="button" className={`tracking-vehicle-button${v.selected?' selected':''}`} aria-pressed={v.selected} onClick={()=>selectVehicle(v.id)}><span className="tracking-vehicle-color" style={{backgroundColor:v.color}}/><strong>{v.label}</strong><small>{v.status}</small></button>)}</div>
    <TrackingMap points={data.geometry} markers={markers} vehicles={completed?[]:vehicles} traces={traces} traceEndpoints={endpoints} sampleTimes={sampleTimes} historyDriverName={completed?demoDriverNames[bus.tripId]:undefined} snapToRoute={!raw} onVehicleSelect={selectVehicle} focusRequest={focusRequest} viewKey={completed?`preview-history-${selected}`:'tracking-preview'}/>
   </section>
   <section className="panel tracking-preview-passenger" style={{padding:20}}>
    <h2>Hành khách</h2>
    <label>Xe đang theo dõi<select value={selected} onChange={e=>selectVehicle(Number(e.target.value))}>{frame.vehicles.map(v=><option key={v.tripId} value={v.tripId}>{v.vehicle}</option>)}</select></label>
    <label>Điểm đón<select value={stopId} onChange={e=>setStopId(Number(e.target.value))}>{data.routeStops.map((s,i)=><option key={i} value={i+1}>{s.name}</option>)}</select></label>
    <div className="tracking-preview-eta" aria-label="Dự kiến đến"><span>Dự kiến đến · {stop?.name}</span><strong>{arrival}</strong></div>
    <div className="tracking-preview-metric"><span>Vận tốc dùng tính ETA</span><strong>{speed==null?'—':`${speed.toLocaleString('vi-VN',{maximumFractionDigits:1})} km/h`}</strong>{eta&&<small>{eta.basis==='RECENT_SPEED'?'Tính từ GPS gần đây':'Dùng vận tốc dự phòng'}</small>}</div>
    <div className="tracking-preview-metric"><span>Quãng đường còn lại</span><strong>{eta?`${(eta.remainingMeters/1000).toFixed(2)} km`:'—'}</strong></div>
    <div className="tracking-preview-metric"><span>Thời gian ước tính</span><strong>{eta?`${Math.floor(eta.seconds/60)} phút ${eta.seconds%60} giây`:'—'}</strong></div>
   </section>
  </div>
  <section className="panel" style={{padding:18}}><strong>Thời gian thực tế tại điểm dừng · {bus.vehicle} · {demoDriverNames[bus.tripId]}</strong><table className="data-table"><thead><tr><th>Điểm dừng</th><th>Đến / bắt đầu đón</th><th>Rời / kết thúc</th><th>Thời lượng dừng</th></tr></thead><tbody>{timings.map(t=><tr key={t.stopId}><td>{t.name}</td><td>{formatStopTime(t.startAt??t.arrivalAt)}</td><td>{formatStopTime(t.completedAt??t.departureAt)}</td><td>{formatDwell(t.dwellSeconds)}</td></tr>)}</tbody></table></section>
  <section className="panel" style={{padding:18}}><table className="data-table"><thead><tr><th>Xe</th><th>Tài xế</th><th>Vận tốc GPS</th><th>Đã di chuyển</th><th>Trạng thái GPS</th></tr></thead><tbody>{frame.vehicles.map(v=><tr key={v.tripId}><td>{v.vehicle}</td><td>{demoDriverNames[v.tripId]}</td><td>{v.speedKph==null?'—':`${v.speedKph} km/h`}</td><td>{(v.distanceMeters/1000).toFixed(2)} km</td><td>{v.stale?'Mất tín hiệu':v.position.display?.matchedToRoute?'Trên tuyến':'Lệch tuyến'}</td></tr>)}</tbody></table></section>
 </main>;
}
