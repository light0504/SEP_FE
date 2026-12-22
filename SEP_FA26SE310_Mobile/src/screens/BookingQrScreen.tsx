import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useAppContext } from '../context/AppContext';
import { ScheduleButton, scheduleStyles as s, useSchedulePalette } from '../components/ScheduleControls';
import type { StudentBooking } from '../types/studentBookings';
import { emitTravelUpdate } from '../services/travelUpdates';
import { useRotatingQr } from '../hooks/useRotatingQr';
import { bookingStatusLabel, formatBookingTimestamp } from '../utils/bookingPresentation';

export function BookingQrScreen({booking,onBack,onScanDriver}:{booking:StudentBooking;onBack:()=>void;onScanDriver?:()=>void}) {
 usePreventScreenCapture('booking-check-in-qr');
 const p=useSchedulePalette();const {profile,apiGet}=useAppContext();const {width}=useWindowDimensions();
 const [current,setCurrent]=useState(booking);
 const [statusError,setStatusError]=useState('');
 const [active,setActive]=useState(AppState.currentState==='active');const [attempt,setAttempt]=useState(0);
 const reserved=current.status==='RESERVED';
 const {ticket,seconds,loading,error}=useRotatingQr('/student/bookings/'+booking.bookingId+'/check-in-qr/batch',active&&reserved,attempt);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{setActive(state==='active');});return()=>sub.remove();},[]);
 useEffect(()=>{
  if(!active||!reserved)return;
  const controller=new AbortController();let statusTimer:ReturnType<typeof setTimeout>|undefined;
  const status=async()=>{
   try{const next=await apiGet<StudentBooking>('/student/bookings/'+booking.bookingId,controller.signal);if(!controller.signal.aborted){setCurrent(next);setStatusError('');if(next.status!=='RESERVED')emitTravelUpdate();}}catch(reason){if(!controller.signal.aborted)setStatusError(reason instanceof Error?reason.message:'Chưa cập nhật được trạng thái đặt chỗ.');}
   if(!controller.signal.aborted)statusTimer=setTimeout(()=>void status(),5000);
  };
  void status();
  return()=>{controller.abort();clearTimeout(statusTimer);};
 },[active,reserved,apiGet,booking.bookingId,attempt]);
 return <View style={[s.screen,{backgroundColor:p.background}]}>
  <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ Chỗ của tôi</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>QR lên xe</Text></View>
  <ScrollView contentContainerStyle={[s.content,{alignItems:'center'}]}>
   <Text style={[s.title,{color:p.text}]}>{profile.name}</Text><Text style={[s.title,{color:p.text}]}>Ghế {booking.seatCode}</Text><Text style={[s.meta,{color:p.muted}]}>{booking.boardingStop} → {booking.alightingStop}</Text>
   {reserved&&onScanDriver?<View style={{alignSelf:'stretch'}}><ScheduleButton title="Quét QR tài xế" secondary onPress={onScanDriver}/></View>:null}
   {statusError&&reserved?<Text accessibilityRole="alert" style={s.error}>{statusError}</Text>:null}
   {!reserved?<View style={[s.card,{alignSelf:'stretch',backgroundColor:p.surface,borderColor:p.border}]}><Text accessibilityRole="alert" style={[s.title,{color:p.text}]}>{current.cancellationReason==='NO_SHOW'?'Vắng mặt':current.alightedAt?'Đã xuống xe':bookingStatusLabel(current.status)}</Text>{current.checkedInAt?<Text style={[s.meta,{color:p.muted}]}>{formatBookingTimestamp(current.checkedInAt)}</Text>:null}<ScheduleButton title="Đóng" onPress={onBack}/></View>
   :!active?<Text style={[s.meta,{color:p.muted}]}>Mở ứng dụng để hiển thị QR.</Text>
   :loading?<ActivityIndicator style={{padding:60}}/>
   :error?<View style={{alignSelf:'stretch',gap:12}}><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={()=>setAttempt(v=>v+1)}/></View>
   :ticket&&seconds>0?<>
    <View accessible accessibilityLabel="Mã QR xác nhận lên xe động" style={{backgroundColor:'#fff',padding:16,borderRadius:14,marginTop:18}}><QRCode value={ticket.qrCode} size={Math.min(240,Math.max(140,width-104))} color="#000000" backgroundColor="#FFFFFF" quietZone={12} ecl="M"/></View>
    <Text style={[s.title,{color:p.text,marginTop:12}]}>Tự đổi sau {seconds} giây</Text><Text style={[s.meta,{color:p.muted}]}>Đưa mã cho tài xế quét khi lên xe.</Text>
   </>:<ActivityIndicator style={{padding:60}}/>}
  </ScrollView>
 </View>;
}

