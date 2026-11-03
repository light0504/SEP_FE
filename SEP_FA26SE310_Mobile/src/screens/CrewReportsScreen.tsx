import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { useCrewData } from '../hooks/useCrewData';
import { reportCategories, reportPriorities, reportStatuses, type CrewReport, type CrewTrip } from '../types/crew';
import { formatBookingTimestamp } from '../utils/bookingPresentation';

export function CrewReportsScreen({trip,onBusy}:{trip:CrewTrip['trip'];onBusy:(value:boolean)=>void}) {
 const p=useSchedulePalette();const {apiPost}=useAppContext();
 const {data,loading,error,reload}=useCrewData<CrewReport[]>('/staff/trips/'+trip.tripId+'/reports');
 const [category,setCategory]=useState('VEHICLE');const [priority,setPriority]=useState('NORMAL');
 const [location,setLocation]=useState('');const [description,setDescription]=useState('');
 const [busy,setBusy]=useState(false);const [formError,setFormError]=useState('');const [notice,setNotice]=useState('');
 useEffect(()=>{onBusy(busy);return()=>onBusy(false);},[busy,onBusy]);
 const pending=useRef(false);const key=useRef<{signature:string;value:string}|null>(null);
 const [saved,setSaved]=useState<CrewReport|null>(null);
 const submit=async()=>{
  if(pending.current||!description.trim())return;
  pending.current=true;setBusy(true);setFormError('');setNotice('');
  const body={category,priority,location:location.trim(),description:description.trim()};const signature=JSON.stringify(body);
  if(key.current?.signature!==signature)key.current={signature,value:'report-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
  try{
   const item=await apiPost<CrewReport>('/staff/trips/'+trip.tripId+'/reports',{...body,idempotencyKey:key.current.value});
   setSaved(item);setDescription('');setLocation('');key.current=null;setNotice('Đã gửi báo cáo');reload();
  }catch(reason){setFormError(reason instanceof Error?reason.message:'Không thể gửi báo cáo.');}
  finally{pending.current=false;setBusy(false);}
 };
 const rows=saved&&!data?.some(item=>item.reportId===saved.reportId)?[saved,...(data||[])]:data||[];
 return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} enabled={!busy}/>}>
  <View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
   <Text style={[s.title,{color:p.text}]}>{trip.vehicle} · {trip.routeName}</Text>
   <ScheduleSelect label="Loại sự cố" value={category} options={reportCategories} onChange={setCategory} disabled={busy}/>
   <ScheduleSelect label="Mức độ" value={priority} options={reportPriorities} onChange={setPriority} disabled={busy}/>
   <Text style={[s.label,{color:p.muted}]}>Vị trí</Text><TextInput accessibilityLabel="Vị trí sự cố" editable={!busy} maxLength={200} value={location} onChangeText={setLocation} style={[s.control,{color:p.text,borderColor:p.border}]} />
   <Text style={[s.label,{color:p.muted}]}>Mô tả *</Text><TextInput accessibilityLabel="Mô tả sự cố" editable={!busy} multiline textAlignVertical="top" maxLength={1000} value={description} onChangeText={setDescription} style={[s.control,{minHeight:110,color:p.text,borderColor:p.border}]}/>
   {formError?<Text accessibilityRole="alert" style={s.error}>{formError}</Text>:null}{notice?<Text accessibilityRole="alert" style={{color:p.text}}>{notice}</Text>:null}
   <ScheduleButton title={busy?'Đang gửi…':'Gửi báo cáo'} disabled={busy||!description.trim()} onPress={()=>void submit()}/>
  </View>
  <Text style={[s.title,{color:p.text}]}>Báo cáo đã gửi</Text>
  {loading?<ActivityIndicator/>:error?<><Text style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={reload}/></>:!rows.length?<Text style={[s.meta,{color:p.muted}]}>Chưa có báo cáo.</Text>:rows.map(item=><View key={item.reportId} style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
   <View style={s.row}><Text style={[s.title,{color:p.text}]}>{reportCategories.find(v=>v.value===item.category)?.label}</Text><Text style={{color:p.muted}}>{reportStatuses[item.status]}</Text></View>
   <Text style={[s.meta,{color:p.muted}]}>{formatBookingTimestamp(item.createdAt)} · {reportPriorities.find(v=>v.value===item.priority)?.label}</Text>
   {item.location?<Text style={[s.meta,{color:p.text}]}>{item.location}</Text>:null}<Text style={[s.meta,{color:p.text}]}>{item.description}</Text>
   {item.resolution?<Text style={[s.meta,{color:p.text}]}>Xử lý: {item.resolution}</Text>:null}
  </View>)}
 </ScrollView>;
}

