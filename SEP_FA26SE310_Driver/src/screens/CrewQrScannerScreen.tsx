import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ScheduleButton, scheduleStyles as s, useSchedulePalette } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { qrDeadline, qrSeconds, type QrPreview, type QrCheckIn } from '../types/bookingQr';
import type { CrewDetail } from '../types/crew';

export function CrewQrScannerScreen({tripId,onBack,onUpdated}:{tripId:number;onBack:()=>void;onUpdated:(detail:CrewDetail)=>void}) {
 const p=useSchedulePalette();const {apiPost}=useAppContext();const [permission,requestPermission,getPermission]=useCameraPermissions();
 const [active,setActive]=useState(AppState.currentState==='active');const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');const [cameraError,setCameraError]=useState('');const [preview,setPreview]=useState<QrPreview|null>(null);
 const [result,setResult]=useState<QrCheckIn|null>(null);const [seconds,setSeconds]=useState(0);const [cameraKey,setCameraKey]=useState(0);
 const locked=useRef(false);const pending=useRef(false);const code=useRef('');const deadline=useRef(0);const mounted=useRef(true);const abort=useRef(new AbortController());
 useEffect(()=>{mounted.current=true;const controller=new AbortController();abort.current=controller;return()=>{mounted.current=false;controller.abort();};},[]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{setActive(state==='active');if(state==='active')void getPermission().catch(()=>setError('Không thể kiểm tra quyền camera.'));});return()=>sub.remove();},[getPermission]);
 useEffect(()=>{if(!preview)return;const timer=setInterval(()=>setSeconds(qrSeconds(deadline.current)),200);return()=>clearInterval(timer);},[preview]);
 const reset=()=>{if(pending.current)return;code.current='';locked.current=false;setPreview(null);setResult(null);setError('');setCameraError('');setCameraKey(v=>v+1);};
 const scan=async(data:string)=>{
  if(locked.current||pending.current||!active)return;locked.current=true;setError('');
  if(data.length>200||!(/^FBUS:CHECKIN:1:[1-9][0-9]*:[a-f0-9-]{36}:[A-Za-z0-9_-]{43}$/.test(data) || data.startsWith("FBUS:CHECKIN:2:"))){setError('QR không hợp lệ. Hãy quét mã trong Fbus.');return;}
  code.current=data;pending.current=true;setBusy(true);const started=performance.now();
  try{
   const next=await apiPost<QrPreview>('/staff/trips/'+tripId+'/check-in-qr/preview',{qrCode:data},abort.current.signal);
   if(!mounted.current)return;deadline.current=qrDeadline(next.serverTime,next.expiresAt,started);setSeconds(qrSeconds(deadline.current));setPreview(next);
  }catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'Không thể kiểm tra QR.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const confirm=async()=>{
  if(pending.current||!preview||qrSeconds(deadline.current)===0)return;pending.current=true;setBusy(true);setError('');
  try{
   const next=await apiPost<QrCheckIn>('/staff/trips/'+tripId+'/check-in-qr',{qrCode:code.current},abort.current.signal);
   if(!mounted.current)return;setResult(next);setPreview(null);code.current='';onUpdated(next.detail);
  }catch(reason){if(mounted.current)setError(reason instanceof Error?reason.message:'Không thể xác nhận lên xe.');}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 return <View style={[s.screen,{backgroundColor:p.background}]}>
  <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" disabled={busy} onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ Hành khách</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>Quét QR lên xe</Text></View>
  <ScrollView contentContainerStyle={s.content}>
   {!permission?<ActivityIndicator/>:!permission.granted?<>
    <Text style={[s.meta,{color:p.text}]}>Cho phép camera để quét QR.</Text><ScheduleButton title={permission.canAskAgain?'Cho phép camera':'Mở cài đặt'} onPress={()=>void(permission.canAskAgain?requestPermission():Linking.openSettings()).catch(()=>setError('Không thể mở quyền camera.'))}/>
   </>:active&&!preview&&!result&&!busy&&!error&&!cameraError?<View style={{height:350,borderRadius:16,overflow:'hidden',backgroundColor:'#000'}}><CameraView key={cameraKey} style={{flex:1}} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>void scan(data)} onMountError={()=>setCameraError('Không thể mở camera. Hãy thử lại.')} /></View>:null}
   {busy?<ActivityIndicator style={{padding:24}}/>:null}
   {cameraError?<Text accessibilityRole="alert" style={s.error}>{cameraError}</Text>:null}{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
   {preview?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
    <Text style={[s.title,{color:p.text}]}>{preview.fullName}</Text><Text style={[s.title,{color:p.text}]}>Ghế {preview.seatCode}</Text><Text style={[s.meta,{color:p.muted}]}>{preview.boardingStop} → {preview.alightingStop}</Text>
    {preview.alreadyCheckedIn?<Text style={[s.title,{color:p.text}]}>Đã xác nhận lên xe trước đó</Text>:<>
     <Text style={[s.meta,{color:p.muted}]}>Đối chiếu đúng hành khách trước khi xác nhận.</Text><Text style={[s.meta,{color:seconds>0?p.muted:'#B84A43'}]}>{seconds>0?'QR còn '+seconds+' giây':'QR đã hết hạn. Vui lòng quét mã mới.'}</Text>
     <ScheduleButton title="Xác nhận lên xe" disabled={busy||seconds===0||!active} onPress={()=>void confirm()}/>
    </>}
   </View>:null}
   {result?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}><Text accessibilityRole="alert" style={[s.title,{color:p.text}]}>{result.alreadyCheckedIn?'Đã xác nhận lên xe trước đó':'Xác nhận lên xe thành công'}</Text><Text style={[s.meta,{color:p.text}]}>{result.fullName} · Ghế {result.seatCode}</Text></View>:null}
   {(preview||result||error||cameraError)&&!busy?<ScheduleButton title="Quét tiếp" secondary onPress={reset}/>:null}
  </ScrollView>
 </View>;
}

