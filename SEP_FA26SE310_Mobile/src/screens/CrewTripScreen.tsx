import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { CrewPassengerList } from '../components/CrewPassengerList';
import { useCrewData } from '../hooks/useCrewData';
import { operationLabels, type CrewDetail, type CrewSection, type CrewEntry } from '../types/crew';
import { formatCalendarDate } from '../utils/calendarDate';
import { formatBookingTimestamp } from '../utils/bookingPresentation';
import { CrewReportsScreen } from './CrewReportsScreen';
import { CrewQrScannerScreen } from './CrewQrScannerScreen';
import { CrewSeatsScreen } from './CrewSeatsScreen';

export function CrewTripScreen({tripId,initialSection,onBack}:{tripId:number;initialSection:CrewEntry;onBack:()=>void}) {
 const [scanning,setScanning]=useState(initialSection==='scan');
 const [viewingSeats, setViewingSeats] = useState(false);
 const [passengerStatus, setPassengerStatus] = useState(initialSection==='not-boarded'?'RESERVED':'all');
 const [reportBusy,setReportBusy]=useState(false);
 const p=useSchedulePalette();const [section,setSection]=useState<CrewSection>(initialSection==='scan'||initialSection==='not-boarded'?'passengers':initialSection);
 const {data:d,loading,busy,error,reload,write,replace}=useCrewData<CrewDetail>('/staff/trips/'+tripId);
 const serverClockOffset = useMemo(() => {
   const serverTime = d?.serverTime;
   return serverTime ? Date.parse(serverTime + '+07:00') - Date.now() : 0;
 }, [d]);
 const progress=(action:string)=>{
  if(!d||busy)return;
  const title=action==='START'?'Bắt đầu chuyến?':action==='ARRIVE'?'Đã đến điểm tiếp theo?':'Hoàn thành chuyến?';
  Alert.alert(title,undefined,[{text:'Hủy',style:'cancel'},{text:'Xác nhận',onPress:()=>void write('/staff/trips/'+tripId+'/progress',{action,expectedPosition:d.operation.currentStopPosition})}]);
 };
 if (viewingSeats && d) return <CrewSeatsScreen detail={d} loading={loading} error={error} busy={busy}
   onBack={() => setViewingSeats(false)} onReload={reload}
   onAdd={input => write('/staff/trips/' + tripId + '/walk-in', input)} />;
 if(scanning&&d)return <CrewQrScannerScreen tripId={tripId} onBack={()=>{setScanning(false);reload();}} onUpdated={replace}/>;
 return <View style={[s.screen,{backgroundColor:p.background}]}>
  <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" disabled={busy||reportBusy} onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ Quay lại</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>Chi tiết chuyến</Text></View>
  {d?<View style={[s.chips,{padding:16}]}>{([{key:'trip',label:'Chuyến xe'},{key:'passengers',label:'Hành khách'},{key:'reports',label:'Báo cáo'}] as const).map(tab=><TouchableOpacity accessibilityRole="button" accessibilityState={{selected:section===tab.key,disabled:busy||reportBusy}} disabled={busy||reportBusy} key={tab.key} onPress={()=>setSection(tab.key)} style={[s.chip,{borderColor:p.border,backgroundColor:section===tab.key?'#1D6B4F':p.surface}]}><Text style={{color:section===tab.key?'#fff':p.text}}>{tab.label}</Text></TouchableOpacity>)}</View>:null}
  {section==='reports'&&d?<CrewReportsScreen trip={d.trip} onBusy={setReportBusy}/>:<ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} enabled={!busy}/> }>
   {loading?<ActivityIndicator/>:null}{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
   <ScheduleButton title={busy?'Đang lưu…':'Tải lại'} disabled={loading||busy} secondary onPress={reload}/>
   {d&&!loading?section==='passengers'?<>{d.canManagePassengers&&d.operation.status==='IN_PROGRESS'&&d.trip.status==='SCHEDULED'?<ScheduleButton title="Quét QR" disabled={busy} onPress={()=>setScanning(true)}/>:null}<ScheduleButton title="Ghế theo chặng" secondary disabled={busy} onPress={() => { setViewingSeats(true); reload(); }} /><CrewPassengerList detail={d} initialStatus={passengerStatus} busy={busy} serverClockOffset={serverClockOffset} onMark={(id,action)=>void write('/staff/trips/'+tripId+'/passengers/'+id,{action})}/></>:<>
    <View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
     <Text style={[s.title,{color:p.text}]}>{d.trip.routeName}</Text><Text style={[s.meta,{color:p.muted}]}>{formatCalendarDate(d.trip.date)} · {d.trip.time} · Slot {d.trip.slot}</Text>
     <Text selectable style={[s.meta,{color:p.muted}]}>{d.trip.tripCode}</Text><Text style={[s.meta,{color:p.text}]}>{d.trip.vehicle} · {d.trip.capacity} ghế</Text>
     <Text style={[s.meta,{color:p.text}]}>Tài xế: {d.trip.driver}</Text><Text style={[s.meta,{color:p.text}]}>Phụ xe: {d.trip.busAttendant||'Chưa phân công'}</Text>
     <Text style={[s.title,{color:p.text}]}>{d.trip.status==='PAUSED'?'Tạm dừng':operationLabels[d.operation.status]}</Text>
     {d.operation.startedAt?<Text style={[s.meta,{color:p.muted}]}>Bắt đầu: {formatBookingTimestamp(d.operation.startedAt)}</Text>:null}
     {d.operation.completedAt?<Text style={[s.meta,{color:p.muted}]}>Kết thúc: {formatBookingTimestamp(d.operation.completedAt)}</Text>:null}
    </View>
    {d.trip.stops.map(stop=><View key={stop.tripStopId} style={[s.card,{borderColor:p.border,backgroundColor:stop.position===d.operation.currentStopPosition?'#19324A':p.surface}]}>
     <View style={s.row}><Text style={[s.title,{color:stop.position===d.operation.currentStopPosition?'#fff':p.text}]}>{stop.name}</Text><Text style={{color:stop.position===d.operation.currentStopPosition?'#fff':p.muted}}>{stop.arrivalAt.slice(11,16)}</Text></View>
     <Text style={[s.meta,{color:stop.position===d.operation.currentStopPosition?'#B9C7D4':p.muted}]}>{d.operation.status==='COMPLETED'||stop.position<d.operation.currentStopPosition?'Đã qua':stop.position===d.operation.currentStopPosition?'Điểm hiện tại':'Chưa đến'}</Text>
    </View>)}
    <Text style={[s.meta,{color:p.muted}]}>{d.passengers.filter(v=>v.status==='CHECKED_IN').length} đang trên xe · {d.passengers.filter(v=>v.status==='RESERVED').length} chờ đón</Text>
    {d.canManagePassengers?<ScheduleButton title="Quét QR" disabled={busy||d.operation.status!=='IN_PROGRESS'||d.trip.status!=='SCHEDULED'} onPress={()=>setScanning(true)}/>:null}
    <ScheduleButton title="Khách chưa lên xe" secondary disabled={busy} onPress={()=>{setPassengerStatus('RESERVED');setSection('passengers');}}/>
    {d.canDrive&&d.trip.status==='SCHEDULED'&&d.operation.status!=='COMPLETED'?<ScheduleButton title={d.operation.status==='READY'?'Bắt đầu chuyến':d.operation.currentStopPosition<d.trip.stops.length-1?'Đã đến điểm tiếp theo':'Hoàn thành chuyến'} disabled={busy} onPress={()=>progress(d.operation.status==='READY'?'START':d.operation.currentStopPosition<d.trip.stops.length-1?'ARRIVE':'COMPLETE')}/>:null}
   </>:null}
  </ScrollView>}
 </View>;
}

