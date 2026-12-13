import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Linking,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {CameraView,useCameraPermissions} from 'expo-camera';
import {useAppContext} from '../context/AppContext';
import {ScheduleButton,scheduleStyles as s,useSchedulePalette} from '../components/ScheduleControls';
import type {StudentBooking} from '../types/studentBookings';
import {qrDeadline,qrSeconds,type DriverQrPreview,type DriverQrCheckIn} from '../types/bookingQr';

export function BookingDriverScannerScreen({booking,onBack,onDone}:{booking:StudentBooking;onBack:()=>void;onDone:()=>void}){
  const p=useSchedulePalette(),{apiPost}=useAppContext();const [permission,requestPermission,getPermission]=useCameraPermissions();
  const [active,setActive]=useState(AppState.currentState==='active'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[cameraKey,setCameraKey]=useState(0);
  const [preview,setPreview]=useState<DriverQrPreview|null>(null),[result,setResult]=useState<DriverQrCheckIn|null>(null),[seconds,setSeconds]=useState(0);
  const locked=useRef(false),pending=useRef(false),code=useRef(''),deadline=useRef(0),mounted=useRef(true),abort=useRef(new AbortController());
  useEffect(()=>{mounted.current=true;const controller=new AbortController();abort.current=controller;return()=>{mounted.current=false;controller.abort();};},[]);
  useEffect(()=>{const sub=AppState.addEventListener('change',state=>{setActive(state==='active');if(state==='active')void getPermission().catch(()=>setError('Không kiểm tra được camera.'));});return()=>sub.remove();},[getPermission]);
  useEffect(()=>{if(!preview)return;const timer=setInterval(()=>setSeconds(qrSeconds(deadline.current)),200);return()=>clearInterval(timer);},[preview]);
  function reset(){if(pending.current)return;locked.current=false;code.current='';setPreview(null);setResult(null);setError('');setCameraKey(value=>value+1);}
  async function scan(data:string){
    if(locked.current||pending.current||!active)return;locked.current=true;setError('');
    if(data.length>200||!(/^FBUS:BOARDING:1:[1-9][0-9]*:[0-9]{1,2}:[a-f0-9-]{36}:[A-Za-z0-9_-]{43}$/.test(data) || data.startsWith("FBUS:BOARDING:2:"))){setError('Hãy quét QR trên máy tài xế.');return;}
    code.current=data;pending.current=true;setBusy(true);const started=performance.now();
    try{const next=await apiPost<DriverQrPreview>('/student/bookings/'+booking.bookingId+'/boarding-qr/preview',{qrCode:data},abort.current.signal);if(!mounted.current)return;
      deadline.current=qrDeadline(next.serverTime,next.expiresAt,started);if(!Number.isFinite(deadline.current))throw new Error('QR không hợp lệ.');
      setSeconds(qrSeconds(deadline.current));setPreview(next);
    }catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'Không kiểm tra được QR.');}
    finally{pending.current=false;if(mounted.current)setBusy(false);}
  }
  async function confirm(){
    if(pending.current||!active||!preview||qrSeconds(deadline.current)===0)return;pending.current=true;setBusy(true);setError('');
    try{const next=await apiPost<DriverQrCheckIn>('/student/bookings/'+booking.bookingId+'/boarding-qr/check-in',{qrCode:code.current},abort.current.signal);if(!mounted.current)return;setResult(next);setPreview(null);code.current='';}
    catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'Không thể xác nhận lên xe.');}
    finally{pending.current=false;if(mounted.current)setBusy(false);}
  }
  return <View style={[s.screen,{backgroundColor:p.background}]}>
    <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" disabled={busy} onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ QR lên xe</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>Quét QR tài xế</Text></View>
    <ScrollView contentContainerStyle={s.content}>
      {!permission?<ActivityIndicator/>:!permission.granted?<><Text style={[s.meta,{color:p.text}]}>Cho phép camera để quét QR.</Text><ScheduleButton title={permission.canAskAgain?'Cho phép camera':'Mở cài đặt'} onPress={()=>void(permission.canAskAgain?requestPermission():Linking.openSettings()).catch(()=>setError('Không mở được camera.'))}/></>:active&&!preview&&!result&&!busy&&!error?<View style={{height:340,borderRadius:16,overflow:'hidden',backgroundColor:'#000'}}><CameraView key={cameraKey} style={{flex:1}} facing="back" autofocus="on" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>void scan(data)} onMountError={()=>setError('Không mở được camera. Hãy thử lại.')}/></View>:null}
      {busy?<ActivityIndicator style={{padding:24}}/>:null}{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
      {preview?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
        <Text style={[s.title,{color:p.text}]}>{preview.fullName} · Ghế {preview.seatCode}</Text><Text style={[s.meta,{color:p.muted}]}>{preview.boardingStop} → {preview.alightingStop}</Text>
        {preview.alreadyCheckedIn?<><Text style={[s.title,{color:p.text}]}>Đã xác nhận lên xe trước đó</Text><ScheduleButton title="Đóng" onPress={onDone}/></>:<><Text style={[s.meta,{color:seconds>0?p.muted:'#B84A43'}]}>{seconds>0?'QR còn '+seconds+' giây':'QR đã hết hạn. Hãy quét mã mới.'}</Text><ScheduleButton title="Xác nhận lên xe" disabled={busy||seconds===0||!active} onPress={()=>void confirm()}/></>}
      </View>:null}
      {result?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}><Text accessibilityRole="alert" style={[s.title,{color:p.text}]}>{result.alreadyCheckedIn?'Đã xác nhận lên xe trước đó':'Xác nhận lên xe thành công'}</Text><Text style={[s.meta,{color:p.text}]}>Ghế {result.booking.seatCode}</Text><ScheduleButton title="Đóng" onPress={onDone}/></View>:null}
      {(preview&&!preview.alreadyCheckedIn||error)&&!busy?<ScheduleButton title="Quét lại" secondary onPress={reset}/>:null}
    </ScrollView>
  </View>;
}
