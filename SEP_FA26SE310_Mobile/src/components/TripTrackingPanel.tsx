import React,{useEffect,useRef,useState} from 'react';
import {AppState,Linking,Text,TouchableOpacity,View} from 'react-native';
import {useAppContext} from '../context/AppContext';
import {useSchedulePalette} from './ScheduleControls';
import {LiveVehicleMap} from './LiveVehicleMap';
import type {TrackingView} from '../types/tracking';
export function TripTrackingPanel({tripId}:{tripId:number}){
 const {apiGet}=useAppContext(),palette=useSchedulePalette();const fetchedAt=useRef(Date.now());const [clock,setClock]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),5000);return()=>clearInterval(t);},[]);const [data,setData]=useState<TrackingView|null>(null),[geometry,setGeometry]=useState<[number,number][]>([]),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[loading,setLoading]=useState(true);const sessionRef=useRef<string|null|undefined>(undefined);
 useEffect(()=>{const c=new AbortController();let timer:ReturnType<typeof setTimeout>;let flight=false;
  async function path(){const p=await apiGet<TrackingView|null>('/student/trips/'+tripId+'/tracking/path',c.signal);if(!c.signal.aborted)setGeometry(p?.geometry??[]);}
  async function load(){if(c.signal.aborted||flight||AppState.currentState!=='active')return;flight=true;
   try{const v=await apiGet<TrackingView|null>('/student/trips/'+tripId+'/tracking',c.signal);if(c.signal.aborted)return;fetchedAt.current=Date.now();setClock(Date.now());setData(v);setError('');if(sessionRef.current!==v?.sessionId){sessionRef.current=v?.sessionId;await path();}}
   catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải vị trí xe.');}
   finally{flight=false;if(!c.signal.aborted){setLoading(false);clearTimeout(timer);timer=setTimeout(load,10000);}}
  }
  sessionRef.current=undefined;void path().catch(()=>undefined);void load();const sub=AppState.addEventListener('change',s=>{if(s==='active')void load();});return()=>{c.abort();clearTimeout(timer);sub.remove();};
 },[apiGet,tripId,attempt]);
 const recorded=data?.position?Date.parse(data.position.recordedAt.replace(/(\.\d{3})\d+/,'$1')):NaN;
 const server=data?.serverTime?Date.parse(data.serverTime.replace(/(\.\d{3})\d+/,'$1')):fetchedAt.current;
 const stale=!!error||!data?.position||!!data.stale||!Number.isFinite(recorded)||server-recorded+clock-fetchedAt.current>90000;
 return <View style={{gap:12}}>{loading?<Text style={{color:palette.text}}>Đang tải vị trí…</Text>:null}<Text style={{color:palette.text}}>{!data?'Chưa có vị trí xe.':stale?'Chưa nhận tín hiệu GPS':data.offRoute?'Xe đang ngoài đường đi đã thiết lập':data.inTransit===false?'Xe đang dừng tại bến':data.inTransit===true?'Xe đang di chuyển':'Xe đang cập nhật vị trí'}</Text>{data?.position||geometry.length?<LiveVehicleMap position={data?.position??null} geometry={geometry} stale={stale}/>:null}{data?.position?<><Text style={{color:palette.text}}>Cập nhật: {new Date(data.position.recordedAt).toLocaleTimeString('vi-VN')}</Text><TouchableOpacity accessibilityRole="button" onPress={()=>{const p=data.position!;void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`).catch(()=>setError('Không mở được bản đồ.'));}}><Text style={{color:'#176b58',fontWeight:'700'}}>Mở bản đồ ngoài</Text></TouchableOpacity></>:null}{!error&&!stale&&!data?.offRoute&&data?.inTransit!==false?data?.etas.map(s=><Text key={s.stopId} style={{color:palette.text}}>{s.name}: {new Date(s.arrivalAt).toLocaleTimeString('vi-VN')} · {Math.ceil(s.seconds/60)} phút</Text>):null}{data&&data.routeConfigured===false&&!stale?<Text style={{color:palette.text}}>Tuyến chưa có đường đi để tính giờ đến.</Text>:null}{error?<><Text style={{color:'#a12424'}}>{error}</Text><TouchableOpacity accessibilityRole="button" onPress={()=>{setLoading(true);setAttempt(v=>v+1);}}><Text style={{color:'#176b58',fontWeight:'700'}}>Thử lại</Text></TouchableOpacity></>:null}</View>;
}
