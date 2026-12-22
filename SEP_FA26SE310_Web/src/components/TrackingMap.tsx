import {useEffect,useMemo,useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {deviationSpans, distanceMeters, matchTraceDetails, projectOntoRoute, type Coordinate, type DisplaySample} from '../services/trackingGeometry';
import '../styles/tracking.css';

export type StopTiming = {stopId:number;name:string;position:number;arrivalAt:string|null;departureAt:string|null;startAt:string|null;completedAt:string|null;dwellSeconds:number|null};
export type MapStop = {name:string;pointIndex:number;stopId?:number;timing?:StopTiming};
export function formatStopTime(value?:string|null):string {
  if(!value)return '—';
  const time=new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(value)?value:value+'+07:00');
  return Number.isFinite(time.getTime())?time.toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Ho_Chi_Minh'}):'—';
}
export function formatDwell(seconds?:number|null):string {
  if(seconds==null||seconds<0)return '—';
  const minutes=Math.floor(seconds/60),remainder=seconds%60;
  return minutes?`${minutes} phút${remainder?` ${remainder} giây`:''}`:`${remainder} giây`;
}
type ExtraPoint = {name:string;coordinate:Coordinate;connectedTo?:Coordinate};
export type TraceEndpoint = {segmentIndex:number;start:boolean;recordedAt:string};
export type Position = {latitude:number;longitude:number;recordedAt:string;accuracy?:number;headingDegrees?:number|null;display?:{latitude:number;longitude:number;matchedToRoute:boolean}|null};
export type MapVehicle = {id:number;label:string;driverName?:string|null;color:string;position:Position;stale:boolean;selected:boolean;status:string;trails:Position[][];rawTrail?:boolean};
const MAX_ZOOM=19;
const MIN_ZOOM=MAX_ZOOM-5;
const emptyVehicles:MapVehicle[]=[];
const emptyTimes:number[][]=[];
const emptyPoints: Coordinate[][] = [];
const emptyStops: MapStop[] = [];
const emptyEndpoints: TraceEndpoint[] = [];
const emptyExtraPoints: ExtraPoint[] = [];

function tooltip(title:string, point:Coordinate, time?:string, stop?:string, raw?:Coordinate, showCoordinates=true, driverName?:string|null) {
  const content=document.createElement('div');
  const heading=document.createElement('strong');heading.textContent=title;content.append(heading);
  const append=(text:string)=>{const row=document.createElement('div');row.textContent=text;content.append(row);};
  if(driverName)append(`Tài xế: ${driverName}`);
  if(time)append(new Date(time).toLocaleString('vi-VN'));
  if(stop)append(stop);
  if(showCoordinates){
    append(`${point[0].toFixed(6)}, ${point[1].toFixed(6)}`);
    if(raw&&distanceMeters(raw,point)>1)append(`GPS: ${raw[0].toFixed(6)}, ${raw[1].toFixed(6)}`);
  }
  return content;
}

function stopTooltip(stop:MapStop,point:Coordinate){
  const timing=stop.timing;
  if(!timing)return tooltip(stop.name,point);
  const content=tooltip(stop.name,point,undefined,undefined,undefined,false);
  const add=(text:string)=>{const row=document.createElement('div');row.textContent=text;content.append(row);};
  if(timing.startAt)add(`Bắt đầu đón: ${formatStopTime(timing.startAt)}`);
  else if(timing.arrivalAt)add(`Đến bến: ${formatStopTime(timing.arrivalAt)}`);
  if(timing.departureAt)add(`Rời bến: ${formatStopTime(timing.departureAt)}`);
  if(timing.completedAt)add(`Kết thúc chuyến: ${formatStopTime(timing.completedAt)}`);
  add(`Thời lượng dừng: ${formatDwell(timing.dwellSeconds)}`);
  return content;
}


function displayPosition(position:Position,points:Coordinate[]):DisplaySample {
  const raw:Coordinate=[position.latitude,position.longitude];
  if(position.display&&Number.isFinite(position.display.latitude)&&Number.isFinite(position.display.longitude)){
    return {point:[position.display.latitude,position.display.longitude],matched:position.display.matchedToRoute};
  }
  const match=projectOntoRoute(points,raw,35);
  return {point:match?.point??raw,matched:!!match};
}

function currentVehiclePosition(bus:MapVehicle,points:Coordinate[]):Coordinate {
  if(bus.position.display)return displayPosition(bus.position,points).point;
  const segment=bus.trails.at(-1);
  if(segment?.length){
    const raw:Coordinate[]=segment.slice(-3).map(point=>[point.latitude,point.longitude]);
    return matchTraceDetails(points,raw).samples.at(-1)?.point??displayPosition(bus.position,points).point;
  }
  return displayPosition(bus.position,points).point;
}

function busIcon(vehicle:MapVehicle,offset=0){
  const content=document.createElement('div');content.className='tracking-bus-content';
  content.style.setProperty('--bus-color',vehicle.color);
  const body=document.createElement('div');body.className='tracking-bus-body';
  const heading=vehicle.position.headingDegrees;
  if(typeof heading==='number'&&Number.isFinite(heading)){
    // Top-down vehicle: windshield and triangular front indicator point along the bearing.
    body.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1 11 7h10z" fill="currentColor"/><rect x="8" y="7" width="16" height="24" rx="4" fill="currentColor"/><rect x="10" y="9" width="12" height="6" rx="2" fill="white"/><path d="M11 18h10v7H11z" fill="white" opacity=".45"/><rect x="10" y="27" width="3" height="2" rx="1" fill="#f87171"/><rect x="19" y="27" width="3" height="2" rx="1" fill="#f87171"/></svg>';
    body.querySelector('svg')!.style.transform=`rotate(${heading}deg)`;
  }else{
    body.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="4" width="22" height="23" rx="5" fill="currentColor"/><rect x="8" y="7" width="16" height="9" rx="2" fill="white"/><circle cx="11" cy="21" r="2" fill="white"/><circle cx="21" cy="21" r="2" fill="white"/><path d="M9 27v3m14-3v3" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
  }
  const label=document.createElement('span');label.className='tracking-bus-plate';label.textContent=vehicle.label;
  content.append(body,label);
  if(offset){
    const leader=document.createElement('span');leader.className='tracking-bus-leader';
    leader.style.width=`${Math.abs(offset)}px`;leader.style.left=offset>0?`${20-offset}px`:'20px';
    content.prepend(leader);
  }
  return L.divIcon({className:`tracking-bus-icon${vehicle.stale?' tracking-bus-stale':''}${vehicle.selected?' tracking-bus-selected':''}`,iconSize:[40,54],iconAnchor:[20-offset,19],html:content});
}

type MapEndpoint={point:Coordinate;content:HTMLDivElement;start:boolean;color?:string};
function addEndpoint(groups:MapEndpoint[],point:Coordinate,content:HTMLDivElement,start:boolean,color?:string){
  const group=groups.find(item=>distanceMeters(item.point,point)<=5);
  if(group)group.content.append(document.createElement('hr'),content);
  else groups.push({point,content,start,color});
}
function drawEndpoints(layer:L.LayerGroup,groups:MapEndpoint[]){
  for(const endpoint of groups){
    L.circleMarker(endpoint.point,{radius:7,color:'#fff',weight:2,fillColor:endpoint.color??(endpoint.start?'#1975c6':'#b85b22'),fillOpacity:1})
      .bindTooltip(endpoint.content).addTo(layer);
  }
}

export default function TrackingMap({points,vehicles=emptyVehicles,onVehicleSelect,onPoint,viewKey,focusRequest=0,markers=emptyStops,traces=emptyPoints,traceEndpoints=emptyEndpoints,sampleTimes=emptyTimes,historyDriverName,snapToRoute=false,showVertices=false,onVertex,focusedVertex,extraPoints=emptyExtraPoints}:{
  points:Coordinate[];vehicles?:MapVehicle[];onVehicleSelect?:(id:number)=>void;onPoint?:(p:Coordinate)=>void;viewKey:string;focusRequest?:number;markers?:MapStop[];traces?:Coordinate[][];traceEndpoints?:TraceEndpoint[];sampleTimes?:number[][];historyDriverName?:string|null;snapToRoute?:boolean;showVertices?:boolean;onVertex?:(index:number)=>void;focusedVertex?:number|null;extraPoints?:ExtraPoint[];
}){
  const el=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null),layer=useRef<L.LayerGroup|null>(null),vehicle=useRef<L.LayerGroup|null>(null),trailLayer=useRef<L.LayerGroup|null>(null);
  const vehicleMarkers=useRef(new Map<number,{marker:L.Marker;signature:string}>());
  const selection=useRef(onVehicleSelect),lastSelected=useRef<number|null>(null);selection.current=onVehicleSelect;
  const focusedSelection=useRef({request:0,viewKey:""});
  const renderer=useRef<L.Canvas|null>(null);
  const click=useRef(onPoint),vertexClick=useRef(onVertex),fitted=useRef('');
  click.current=onPoint;vertexClick.current=onVertex;
  const displayTraces=useMemo(()=>traces.map(trace=>snapToRoute?matchTraceDetails(points,trace):{paths:[trace],samples:trace.map(point=>({point,matched:false}))}),[snapToRoute,points,traces]);
  const editable=Boolean(onPoint);
  const canPickVertex=Boolean(onVertex);
  useEffect(()=>{
    if(!el.current)return;
    const m=L.map(el.current,{minZoom:MIN_ZOOM,maxZoom:MAX_ZOOM,zoomSnap:1,zoomDelta:1}).setView([10.84,106.8],MIN_ZOOM);map.current=m;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',referrerPolicy:'strict-origin-when-cross-origin',minZoom:MIN_ZOOM,maxZoom:MAX_ZOOM}).addTo(m);
    layer.current=L.layerGroup().addTo(m);trailLayer.current=L.layerGroup().addTo(m);vehicle.current=L.layerGroup().addTo(m);renderer.current=L.canvas({padding:0.5}).addTo(m);
    m.on('click',e=>click.current?.([e.latlng.lat,e.latlng.lng]));
    const resize=new ResizeObserver(()=>m.invalidateSize());resize.observe(el.current);
    return()=>{resize.disconnect();m.remove();map.current=null;vehicleMarkers.current.clear();fitted.current='';};
  },[]);
  useEffect(()=>{el.current?.classList.toggle('tracking-map-editable',editable);},[editable]);
  useEffect(()=>{
    const l=layer.current;if(!l)return;l.clearLayers();
    if(points.length){
      L.polyline(points,{color:'#176b58',weight:5,interactive:false}).addTo(l);
      for(const index of new Set([0,points.length-1])){
        const p=points[index];
        L.circleMarker(p,{radius:7,color:index===0?'#176b58':'#b85b22',interactive:!editable})
          .bindTooltip(tooltip(index===0?'Điểm đầu tuyến':'Điểm cuối tuyến',p,undefined,markers.find(s=>s.pointIndex===index)?.name)).addTo(l);
      }
    }
    for(const trace of displayTraces)for(const path of trace.paths)if(path.length>1)L.polyline(path,{color:'#1975c6',weight:5,interactive:false}).addTo(l);
    const timedStops:{stop:MapStop;point:Coordinate;marker:L.CircleMarker}[]=[];
    for(const stop of markers){
      const p=points[stop.pointIndex];if(!p)continue;
      const marker=L.circleMarker(p,{radius:7,color:'#8b4a11',fillOpacity:1,interactive:!editable})
        .bindTooltip(stopTooltip(stop,p),{direction:'top'}).addTo(l);
      if(stop.timing)timedStops.push({stop,point:p,marker});
      if(showVertices){const label=document.createElement('span');label.textContent=stop.name;L.marker(p,{interactive:false,keyboard:false,icon:L.divIcon({className:'tracking-stop-label',html:label,iconSize:[0,0],iconAnchor:[0,-10]})}).addTo(l);}
    }
    for(const point of extraPoints){
      if(point.connectedTo&&distanceMeters(point.coordinate,point.connectedTo)>1){
        L.polyline([point.coordinate,point.connectedTo],{color:'#64748b',weight:2,dashArray:'4 4',interactive:false}).addTo(l);
      }
      L.circleMarker(point.coordinate,{radius:6,color:'#1763ad',weight:2,fillColor:'#fff',fillOpacity:1,interactive:!editable})
        .bindTooltip(tooltip(point.name,point.coordinate),{direction:'top'}).addTo(l);
    }
    const endpointGroups:MapEndpoint[]=[];
    for(const endpoint of traceEndpoints){
      const trace=displayTraces[endpoint.segmentIndex]?.samples;
      if(!trace?.length)continue;
      const p=endpoint.start?trace[0].point:trace.at(-1)!.point;
      const otherIndex=endpoint.start?endpoint.segmentIndex-1:endpoint.segmentIndex+1;
      const other=traceEndpoints.find(item=>item.segmentIndex===otherIndex&&item.start!==endpoint.start);
      const gap=other&&Math.abs(Date.parse(other.recordedAt)-Date.parse(endpoint.recordedAt))>90000;
      const title=gap?(endpoint.start?'Có tín hiệu trở lại':'Tín hiệu cuối trước khi gián đoạn'):(endpoint.start?'Bắt đầu ghi GPS':'Kết thúc ghi GPS');
      addEndpoint(endpointGroups,p,tooltip(title,p,endpoint.recordedAt,undefined,undefined,false,historyDriverName),endpoint.start);
    }
    if(snapToRoute&&points.length>1){
      displayTraces.forEach((trace,segmentIndex)=>{
        const times=sampleTimes[segmentIndex]??[];
        for(const span of deviationSpans(trace.samples)){
          if(span.start>0&&times[span.start]!=null){
            const p=trace.samples[span.start].point;
            addEndpoint(endpointGroups,p,tooltip('Bắt đầu lệch đường',p,new Date(times[span.start]).toISOString(),undefined,undefined,false,historyDriverName),true);
          }
          const rejoin=span.end+1;
          if(rejoin<trace.samples.length&&times[rejoin]!=null){
            const p=trace.samples[rejoin].point;
            addEndpoint(endpointGroups,p,tooltip('Trở lại đường đi',p,new Date(times[rejoin]).toISOString(),undefined,undefined,false,historyDriverName),false);
          }
        }
      });
    }
    drawEndpoints(l,endpointGroups);
    for(const {stop,point,marker} of timedStops){
      const content=stopTooltip(stop,point);
      for(const endpoint of endpointGroups)if(distanceMeters(point,endpoint.point)<=8){content.append(document.createElement('hr'),endpoint.content.cloneNode(true));}
      marker.setTooltipContent(content);marker.bringToFront();
    }
    if(showVertices){
      points.forEach((p,index)=>{
        const mark=L.circleMarker(p,{renderer:renderer.current??undefined,radius:index===focusedVertex?7:4,color:'#fff',weight:1,fillColor:index===focusedVertex?'#b85b22':'#176b58',fillOpacity:1,bubblingMouseEvents:!canPickVertex});
        const label=tooltip(`Điểm ${index+1}`,p);
        mark.bindTooltip(label,{direction:'top'});
        if(points.length<=35||index===focusedVertex){
          L.marker(p,{interactive:false,keyboard:false,icon:L.divIcon({className:'tracking-vertex-number',html:String(index+1),iconSize:[24,18],iconAnchor:[12,24]})}).addTo(l);
        }
        if(canPickVertex)mark.on('click',()=>vertexClick.current?.(index));
        mark.addTo(l);
      });
    }
  },[points,markers,traces,displayTraces,traceEndpoints,sampleTimes,historyDriverName,snapToRoute,editable,showVertices,canPickVertex,focusedVertex,extraPoints]);
  const trailKey=vehicles.map(bus=>`${bus.id}:${bus.driverName??''}:${bus.stale}:${bus.rawTrail??false}:${bus.trails.map(trace=>`${trace.length}:${trace.at(-1)?.recordedAt}:${trace.map(p=>p.display?.matchedToRoute?'1':'0').join('')}`).join(',')}`).join('|');
  useEffect(()=>{
    const l=trailLayer.current;if(!l)return;l.clearLayers();
    const endpoints:MapEndpoint[]=[];
    for(const bus of vehicles){
      for(const trace of bus.trails){
        if(!trace.length)continue;
        const raw:Coordinate[]=trace.map(p=>[p.latitude,p.longitude]);
        const samples=trace.every(p=>p.display)?trace.map(p=>displayPosition(p,points)):matchTraceDetails(points,raw).samples;
        // A second outside fix confirms the departure. Restore the preceding outside fix
        // from the local trail so the detour starts at the actual recorded location.
        for(let i=1;i<samples.length;i++){
          if(!samples[i].matched&&samples[i-1].matched&&distanceMeters(raw[i-1],samples[i-1].point)>45){samples[i-1]={point:raw[i-1],matched:false};}
        }
        for(const span of deviationSpans(samples)){
          const from=Math.max(0,span.start-1),to=Math.min(samples.length-1,span.end+1);
          const branch=samples.slice(from,to+1).map(sample=>sample.point);
          if(branch.length>1)L.polyline(branch,{color:bus.color,weight:5,opacity:.85,interactive:false}).addTo(l);
          const first=samples[span.start].point;
          const lastIndex=span.end+1<samples.length?span.end+1:span.end,last=samples[lastIndex].point;
          addEndpoint(endpoints,first,tooltip(`${bus.label} · ${points.length&&!bus.rawTrail?'Bắt đầu lệch đường':'Bắt đầu GPS'}`,first,trace[span.start].recordedAt,undefined,undefined,false,bus.driverName),true,bus.color);
          if(lastIndex!==span.start)addEndpoint(endpoints,last,tooltip(`${bus.label} · ${lastIndex>span.end?'Trở lại đường đi':'Cuối đoạn GPS'}`,last,trace[lastIndex].recordedAt,undefined,undefined,false,bus.driverName),false,bus.color);
        }
        const first=samples[0].point;
        addEndpoint(endpoints,first,tooltip(`${bus.label} · Bắt đầu theo dõi`,first,trace[0].recordedAt,undefined,undefined,false,bus.driverName),true,bus.color);
      }
      if(bus.stale){
        const point=currentVehiclePosition(bus,points);
        addEndpoint(endpoints,point,tooltip(`${bus.label} · Tín hiệu cuối`,point,bus.position.recordedAt,undefined,undefined,false,bus.driverName),false,bus.color);
      }
    }
    drawEndpoints(l,endpoints);
  },[trailKey,points,markers]);
  useEffect(()=>{
    const l=vehicle.current;if(!l)return;
    const active=new Set(vehicles.map(bus=>bus.id));
    for(const [id,entry] of vehicleMarkers.current){if(!active.has(id)){l.removeLayer(entry.marker);vehicleMarkers.current.delete(id);}}
    // Keep separate icons when vehicles occupy the same stop. Their geographic anchors
    // stay fixed; a short leader identifies the small on-screen offset.
    const groups:{point:Coordinate;buses:MapVehicle[]}[]=[];
    for(const bus of vehicles){
      const p=currentVehiclePosition(bus,points);
      const group=groups.find(item=>distanceMeters(item.point,p)<=8);
      if(group)group.buses.push(bus);else groups.push({point:p,buses:[bus]});
    }
    for(const group of groups)group.buses.sort((a,b)=>a.id-b.id).forEach((bus,index)=>{
      const p=currentVehiclePosition(bus,points);
      const offset=(index-(group.buses.length-1)/2)*80;
      const signature=JSON.stringify([bus.label,bus.color,bus.selected,bus.stale,bus.position.headingDegrees,offset]);
      const details=tooltip(`${bus.label} · ${bus.status}`,p,bus.position.recordedAt,undefined,undefined,false,bus.driverName);
      const existing=vehicleMarkers.current.get(bus.id);
      if(existing){
        existing.marker.setLatLng(p).setZIndexOffset(bus.selected?2000:1000);
        if(existing.signature!==signature){existing.marker.setIcon(busIcon(bus,offset));existing.signature=signature;}
        existing.marker.getTooltip()?.setContent(details);
      }else{
        const marker=L.marker(p,{icon:busIcon(bus,offset),zIndexOffset:bus.selected?2000:1000,title:bus.label}).bindTooltip(details).addTo(l);
        marker.on('click',()=>selection.current?.(bus.id));vehicleMarkers.current.set(bus.id,{marker,signature});
      }
    });
  },[vehicles,points,markers]);
  useEffect(()=>{
    const m=map.current;if(!m||fitted.current===viewKey)return;
    const bounds=points.concat(traces.flat(),extraPoints.map(point=>point.coordinate),vehicles.map(bus=>currentVehiclePosition(bus,points)));
    if(bounds.length){m.fitBounds(L.latLngBounds(bounds),{padding:[40,40],maxZoom:16});fitted.current=viewKey;}
    else if(click.current)fitted.current=viewKey;
  },[viewKey,points,vehicles,traces,onPoint,extraPoints]);
  useEffect(()=>{
    const bus=vehicles.find(item=>item.selected);
    if(!bus){lastSelected.current=null;return;}
    const explicitFocus=focusRequest>0&&(focusedSelection.current.request!==focusRequest||focusedSelection.current.viewKey!==viewKey);
    if(lastSelected.current!==bus.id||explicitFocus){
      lastSelected.current=bus.id;
      focusedSelection.current={request:focusRequest,viewKey};
      const point=currentVehiclePosition(bus,points);
      const m=map.current;if(m&&(explicitFocus||!m.getBounds().contains(point)))m.panTo(point);
    }
  },[vehicles,points,focusRequest,viewKey]);
  useEffect(()=>{const p=focusedVertex==null?null:points[focusedVertex];if(p)map.current?.panTo(p);},[focusedVertex,points]);
  return <div className="tracking-map-frame"><div ref={el} aria-label="Bản đồ chuyến xe" className="tracking-map"/></div>;
}
