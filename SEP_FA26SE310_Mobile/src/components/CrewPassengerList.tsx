import React, { useState } from 'react';
import { Alert, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, useSchedulePalette, scheduleStyles as s } from './ScheduleControls';
import { passengerLabels, type CrewDetail } from '../types/crew';

export function CrewPassengerList({detail,busy,onMark}:{detail:CrewDetail;busy:boolean;onMark:(id:number,action:string)=>void}) {
 const p=useSchedulePalette();const [query,setQuery]=useState('');const [stop,setStop]=useState('all');const [status,setStatus]=useState('all');
 const {passengers,operation:o,trip:t}=detail;
 const rows=passengers.filter(b=>(stop==='all'||String(b.boardingPosition)===stop||String(b.alightingPosition)===stop)&&(status==='all'||b.status===status)&&[b.fullName,b.email,b.seatCode,b.bookingCode].some(v=>v.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
 const canMark=detail.canManagePassengers&&o.status==='IN_PROGRESS'&&t.status==='SCHEDULED';
 return <>
  <TextInput accessibilityLabel="Tìm hành khách" placeholder="Tên, email, ghế hoặc mã đặt chỗ" placeholderTextColor={p.muted} value={query} onChangeText={setQuery} style={[s.control,{color:p.text,backgroundColor:p.surface,borderColor:p.border}]}/>
  <ScheduleSelect label="Điểm đón / trả" value={stop} options={[{value:'all',label:'Tất cả'},...t.stops.map(v=>({value:String(v.position),label:v.name}))]} onChange={setStop}/>
  <ScheduleSelect label="Trạng thái" value={status} options={[{value:'all',label:'Tất cả'},...Object.entries(passengerLabels).map(([value,label])=>({value,label}))]} onChange={setStatus}/>
  <Text style={[s.meta,{color:p.muted}]}>{rows.length} hành khách · {passengers.filter(v=>v.status==='CHECKED_IN').length} đang trên xe</Text>
  {!detail.canManagePassengers?<Text style={[s.meta,{color:p.muted}]}>Phụ xe được phân công thực hiện điểm danh.</Text>:null}
  {!rows.length?<Text style={[s.meta,{color:p.muted}]}>Không có hành khách.</Text>:rows.map(b=><View key={b.bookingId} style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
   <View style={s.row}><Text style={[s.title,{color:p.text}]}>{b.fullName}</Text><Text style={[s.title,{color:p.text}]}>{b.seatCode}</Text></View>
   <Text selectable style={[s.meta,{color:p.muted}]}>{b.email}</Text><Text style={[s.meta,{color:p.text}]}>{b.boardingStop} → {b.alightingStop}</Text>
   <Text style={[s.meta,{color:p.muted}]}>{passengerLabels[b.status]||b.status}</Text>
   {canMark&&b.status==='RESERVED'&&b.boardingPosition===o.currentStopPosition?<>
    <ScheduleButton title="Đã lên xe" disabled={busy} onPress={()=>onMark(b.bookingId,'CHECK_IN')}/>
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={()=>Alert.alert('Ghi nhận vắng mặt?',b.fullName+' · Ghế sẽ được trả lại.',[{text:'Hủy',style:'cancel'},{text:'Vắng mặt',style:'destructive',onPress:()=>onMark(b.bookingId,'NO_SHOW')}])} style={{padding:12,alignItems:'center'}}><Text style={s.error}>Vắng mặt</Text></TouchableOpacity>
   </>:null}
   {canMark&&b.status==='CHECKED_IN'&&b.alightingPosition===o.currentStopPosition?<ScheduleButton title="Đã xuống xe" disabled={busy} onPress={()=>onMark(b.bookingId,'CHECK_OUT')}/>:null}
  </View>)}
 </>;
}

