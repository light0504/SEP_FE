import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,ScrollView,Text,TouchableOpacity,View,useWindowDimensions} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {usePreventScreenCapture} from 'expo-screen-capture';
import {useAppContext} from '../context/AppContext';
import {ScheduleButton,scheduleStyles as s,useSchedulePalette} from '../components/ScheduleControls';
import {isCrewAtStop,type CrewDetail} from '../types/crew';
import {qrDeadline,qrSeconds,type DriverBoardingQr} from '../types/bookingQr';

export function CrewQrDisplayScreen({detail,onBack,onUpdated}:{detail:CrewDetail;onBack:()=>void;onUpdated:(detail:CrewDetail)=>void}){
  usePreventScreenCapture('driver-boarding-qr');
  const p=useSchedulePalette(),{apiGet,apiPost}=useAppContext(),{width}=useWindowDimensions();
  const [active,setActive]=useState(AppState.currentState==='active'),[ticket,setTicket]=useState<DriverBoardingQr|null>(null);
  const [seconds,setSeconds]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[statusError,setStatusError]=useState(''),[attempt,setAttempt]=useState(0);
  const deadline=useRef(0),connectionLost=useRef(false);
  const tripId=detail.trip.tripId,position=detail.operation.currentStopPosition;
  const allowed=isCrewAtStop(detail)&&position<detail.trip.stops.length-1;
  const stop=detail.trip.stops.find(item=>item.position===position);
  const passengers=detail.passengers.filter(item=>item.boardingPosition===position&&(item.status==='RESERVED'||item.status==='CHECKED_IN'));
  const boarded=passengers.filter(item=>item.status==='CHECKED_IN').length;
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{setActive(state==='active');if(state!=='active'){setTicket(null);setSeconds(0);}});return()=>sub.remove();},[]);
  useEffect(()=>{
    if(!active)return;
    const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
    const refresh=async()=>{
      try{const current=await apiGet<CrewDetail>('/staff/trips/'+tripId,controller.signal);if(controller.signal.aborted)return;
        onUpdated(current);setStatusError('');if(connectionLost.current){connectionLost.current=false;setAttempt(value=>value+1);}
      }catch(reason){if(!controller.signal.aborted){connectionLost.current=true;setTicket(null);setSeconds(0);setStatusError(reason instanceof Error?reason.message:'Không cập nhật được chuyến.');}}
      if(!controller.signal.aborted)timer=setTimeout(()=>void refresh(),3000);
    };
    void refresh();return()=>{controller.abort();clearTimeout(timer);};
  },[active,apiGet,tripId,onUpdated]);
  useEffect(()=>{
    setTicket(null);setSeconds(0);
    if(!active||!allowed){setLoading(false);return;}
    const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
    const issue=async()=>{
      setTicket(null);setSeconds(0);setLoading(true);setError('');const started=performance.now();
      try{const next=await apiPost<DriverBoardingQr>('/staff/trips/'+tripId+'/boarding-qr',{},controller.signal);if(controller.signal.aborted)return;
        deadline.current=qrDeadline(next.serverTime,next.expiresAt,started);
        if(!Number.isFinite(deadline.current))throw new Error('Không tải được QR.');
        if(qrSeconds(deadline.current)===0){timer=setTimeout(()=>void issue(),1000);return;}
        setTicket(next);setSeconds(qrSeconds(deadline.current));timer=setTimeout(()=>void issue(),Math.max(100,deadline.current-performance.now()+100));
      }catch(reason){if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không tải được QR.');}
      finally{if(!controller.signal.aborted)setLoading(false);}
    };
    void issue();const tick=setInterval(()=>setSeconds(qrSeconds(deadline.current)),200);
    return()=>{controller.abort();clearTimeout(timer);clearInterval(tick);};
  },[active,allowed,position,tripId,apiPost,attempt]);
  return <View style={[s.screen,{backgroundColor:p.background}]}>
    <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ Hành khách</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>QR cho hành khách</Text></View>
    <ScrollView contentContainerStyle={[s.content,{alignItems:'center'}]}>
      <Text style={[s.title,{color:p.text}]}>{detail.trip.routeName}</Text><Text style={[s.meta,{color:p.muted}]}>{detail.trip.tripCode}</Text>
      {stop?<Text style={[s.title,{color:p.text}]}>{stop.name}</Text>:null}
      {!active?<Text style={[s.meta,{color:p.muted}]}>Mở ứng dụng để hiển thị QR.</Text>:!allowed?<Text style={[s.meta,{color:p.text}]}>Check-in đã đóng.</Text>:error||statusError?<View style={{alignSelf:'stretch',gap:12}}><Text accessibilityRole="alert" style={s.error}>{error||statusError}</Text><ScheduleButton title="Thử lại" onPress={()=>setAttempt(value=>value+1)}/></View>:loading?<ActivityIndicator style={{padding:60}}/>:ticket&&ticket.stopPosition===position&&seconds>0?<>
        <View accessible accessibilityLabel="QR cho hành khách quét" style={{backgroundColor:'#fff',padding:16,borderRadius:14,marginTop:12}}><QRCode value={ticket.qrCode} size={Math.min(260,Math.max(140,width-104))} color="#000" backgroundColor="#fff" quietZone={12} ecl="M"/></View>
        <Text style={[s.title,{color:p.text,marginTop:12}]}>Tự đổi sau {seconds}s</Text>
      </>:<ActivityIndicator style={{padding:60}}/>}
      {active&&allowed?<Text accessibilityLiveRegion="polite" style={[s.title,{color:p.text}]}>Đã lên xe: {boarded}/{passengers.length}</Text>:null}
    </ScrollView>
  </View>;
}
