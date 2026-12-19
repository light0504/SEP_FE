import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,ScrollView,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {useAppContext} from '../context/AppContext';
import {SubPageHeader} from '../components/SubPageHeader';
import {ScheduleButton,scheduleStyles as s,useSchedulePalette} from '../components/ScheduleControls';
import type {StudentBooking} from '../types/studentBookings';
interface Review {bookingId:number;rating:number;comment:string;createdAt:string}
interface FeedbackStatus {eligible:boolean;feedback:Review|null}
export function BookingFeedbackScreen({booking,onBack}:{booking:StudentBooking;onBack:()=>void}){
 const {apiGet,apiPost}=useAppContext(),p=useSchedulePalette();
 const [status,setStatus]=useState<FeedbackStatus|null>(null),[rating,setRating]=useState(0),[comment,setComment]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 const mounted=useRef(true),sending=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');
  apiGet<FeedbackStatus>('/student/bookings/'+booking.bookingId+'/feedback',controller.signal).then(value=>{if(!controller.signal.aborted)setStatus(value)}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải đánh giá.')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[apiGet,booking.bookingId,attempt]);
 async function submit(){
  if(sending.current||!rating||!status?.eligible||status.feedback)return;sending.current=true;setBusy(true);setError('');
  try{const feedback=await apiPost<Review>('/student/bookings/'+booking.bookingId+'/feedback',{rating,comment:comment.trim()});if(mounted.current)setStatus({eligible:true,feedback})}
  catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Không thể gửi đánh giá.')}
  finally{sending.current=false;if(mounted.current)setBusy(false)}
 }
 return <View style={[s.screen,{backgroundColor:p.background}]}><SubPageHeader title="Đánh giá chuyến xe" onBack={()=>{if(!busy)onBack()}}/>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"><Text style={[s.title,{color:p.text}]}>{booking.boardingStop} → {booking.alightingStop}</Text>
   {error?<Text style={s.error} accessibilityRole="alert">{error}</Text>:null}
   {loading?<ActivityIndicator/>:!status?<ScheduleButton title="Thử lại" onPress={()=>setAttempt(v=>v+1)}/>:status.feedback?<View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}><Text style={[s.title,{color:p.text}]}>{'★'.repeat(status.feedback.rating)}{'☆'.repeat(5-status.feedback.rating)}</Text><Text style={{color:p.text}}>{status.feedback.comment}</Text><Text style={[s.meta,{color:p.muted}]}>Đã gửi đánh giá</Text></View>:!status.eligible?<Text style={s.error}>Chỉ đánh giá sau khi đã xuống xe.</Text>:<>
    <View style={[s.row,{justifyContent:'center',paddingVertical:20}]}>{[1,2,3,4,5].map(value=><TouchableOpacity key={value} accessibilityRole="button" accessibilityLabel={value+' sao'} accessibilityState={{selected:rating===value,disabled:busy}} disabled={busy} onPress={()=>setRating(value)} style={{padding:8}}><Text style={{fontSize:32,color:value<=rating?'#DA9600':p.muted}}>{value<=rating?'★':'☆'}</Text></TouchableOpacity>)}</View>
    <TextInput accessibilityLabel="Nhận xét" placeholder="Nhận xét" placeholderTextColor={p.muted} multiline maxLength={1000} editable={!busy} value={comment} onChangeText={setComment} style={{color:p.text,backgroundColor:p.surface,borderColor:p.border,borderWidth:1,borderRadius:12,padding:14,minHeight:120,textAlignVertical:'top'}}/>
    <ScheduleButton title={busy?'Đang gửi…':'Gửi đánh giá'} disabled={busy||!rating} onPress={()=>void submit()}/>
   </>}
  </ScrollView></View>;
}
