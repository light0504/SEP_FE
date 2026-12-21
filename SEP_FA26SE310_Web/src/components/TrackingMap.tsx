import {useEffect,useRef} from 'react';
import L from 'leaflet';import 'leaflet/dist/leaflet.css';
import '../styles/tracking.css';
type Marker={name:string;pointIndex:number};
export default function TrackingMap({points,position,onPoint,viewKey,stale=false,markers=[],traces=[]}:{points:[number,number][];position?:{latitude:number;longitude:number}|null;onPoint?:(p:[number,number])=>void;viewKey:string;stale?:boolean;markers?:Marker[];traces?:[number,number][][]}){
 const editable=Boolean(onPoint);
 const el=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null),layer=useRef<L.LayerGroup|null>(null),click=useRef(onPoint),fitted=useRef('');click.current=onPoint;
 useEffect(()=>{if(!el.current)return;const m=L.map(el.current).setView([10.84,106.8],11);map.current=m;L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',referrerPolicy:'strict-origin-when-cross-origin',maxZoom:19}).addTo(m);layer.current=L.layerGroup().addTo(m);m.on('click',e=>click.current?.([e.latlng.lat,e.latlng.lng]));const resize=new ResizeObserver(()=>m.invalidateSize());resize.observe(el.current);return()=>{resize.disconnect();m.remove();map.current=null;fitted.current='';};},[]);
 useEffect(()=>{el.current?.classList.toggle('tracking-map-editable',editable);},[editable]);
 useEffect(()=>{const l=layer.current;if(!l)return;l.clearLayers();if(points.length){L.polyline(points,{color:'#176b58',weight:5,interactive:false}).addTo(l);L.circleMarker(points[0],{radius:7,color:'#176b58',interactive:false}).addTo(l);L.circleMarker(points[points.length-1],{radius:7,color:'#b85b22',interactive:false}).addTo(l);}
  for(const trace of traces)if(trace.length)L.polyline(trace,{color:'#1975c6',weight:5,interactive:false}).addTo(l);
  for(const stop of markers){const p=points[stop.pointIndex];if(p){const label=document.createElement('span');label.textContent=stop.name;L.circleMarker(p,{radius:7,color:'#8b4a11',fillOpacity:1,interactive:false}).bindTooltip(label,{permanent:true,direction:'top'}).addTo(l);}}
  if(position)L.circleMarker([position.latitude,position.longitude],{radius:10,color:'#fff',fillColor:stale?'#777':'#1975c6',fillOpacity:1,weight:3}).addTo(l);
 },[points,position,stale,markers,traces]);
 useEffect(()=>{const m=map.current;if(!m||fitted.current===viewKey)return;if(points.length){m.fitBounds(L.latLngBounds(points),{padding:[25,25],maxZoom:16});fitted.current=viewKey;}else if(traces.some(t=>t.length)){m.fitBounds(L.latLngBounds(traces.flat()),{padding:[25,25],maxZoom:16});fitted.current=viewKey;}else if(position){m.setView([position.latitude,position.longitude],15);fitted.current=viewKey;}else if(click.current){fitted.current=viewKey;}},[viewKey,points,position,traces,onPoint]);
 return <div className="tracking-map-frame">
  <div ref={el} aria-label="Bản đồ chuyến xe" className="tracking-map"/>
 </div>;
}
