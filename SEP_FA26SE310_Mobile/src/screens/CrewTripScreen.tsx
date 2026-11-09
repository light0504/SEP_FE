import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { CrewPassengerList } from '../components/CrewPassengerList';
import { useCrewData } from '../hooks/useCrewData';
import { isCrewAtStop, operationLabels, type CrewDetail, type CrewSection, type CrewEntry } from '../types/crew';
import { formatCalendarDate } from '../utils/calendarDate';
import { formatBookingTimestamp } from '../utils/bookingPresentation';
import { CrewReportsScreen } from './CrewReportsScreen';
import { CrewQrScannerScreen } from './CrewQrScannerScreen';
import { CrewSeatsScreen } from './CrewSeatsScreen';

type ProgressAction = 'START' | 'DEPART' | 'ARRIVE' | 'COMPLETE';

export function CrewTripScreen({tripId,initialSection,onBack}:{tripId:number;initialSection:CrewEntry;onBack:()=>void}) {
 const [scanning,setScanning]=useState(initialSection==='scan');
 const [viewingSeats, setViewingSeats] = useState(false);
 const [passengerStatus, setPassengerStatus] = useState(initialSection==='not-boarded'?'RESERVED':'all');
 const [passengerStop, setPassengerStop] = useState('all');
 const [reportBusy,setReportBusy]=useState(false);
 const p=useSchedulePalette();const [section,setSection]=useState<CrewSection>(initialSection==='scan'||initialSection==='not-boarded'?'passengers':initialSection);
 const {data:d,loading,busy,error,reload,write,replace}=useCrewData<CrewDetail>('/staff/trips/'+tripId);
 const serverClockOffset = useMemo(() => {
   const serverTime = d?.serverTime;
   return serverTime ? Date.parse(serverTime + '+07:00') - Date.now() : 0;
 }, [d]);
 const position = d?.operation.currentStopPosition ?? -1;
 const currentStop = d?.trip.stops.find(stop => stop.position === position);
 const nextStop = d?.trip.stops.find(stop => stop.position === position + 1);
 const inTransit = !!d?.operation.inTransit;
 const atStop = !!d && isCrewAtStop(d);
 const canScan = atStop && !!d?.canManagePassengers && !!nextStop;

 let progressAction: { action: ProgressAction; label: string } | null = null;
 if (d?.canDrive && d.trip.status === 'SCHEDULED' && d.operation.status !== 'COMPLETED') {
   if (d.operation.status === 'READY' && nextStop) progressAction = { action: 'START', label: 'Đã đến ' + nextStop.name };
   else if (inTransit && nextStop) progressAction = { action: 'ARRIVE', label: 'Đã đến ' + nextStop.name };
   else if (nextStop) progressAction = { action: 'DEPART', label: 'Bắt đầu di chuyển' };
   else progressAction = { action: 'COMPLETE', label: 'Kết thúc chuyến' };
 }

 function showStopPassengers(stopPosition: number) {
   setPassengerStatus('all');
   setPassengerStop(String(stopPosition));
   setSection('passengers');
 }

 function progress(action: ProgressAction, label: string) {
   if (busy) return;
   const destination = action === 'DEPART' ? nextStop?.name : undefined;
   Alert.alert(label + '?', destination, [
     { text: 'Hủy', style: 'cancel' },
     { text: 'Xác nhận', onPress: async () => {
       const updated = await write('/staff/trips/' + tripId + '/progress', { action, expectedPosition: position });
       if (!updated) return;
       setScanning(false);
       if (action === 'START' || action === 'ARRIVE') showStopPassengers(updated.operation.currentStopPosition);
       else setSection('trip');
     } },
   ]);
 }
 if (viewingSeats && d) return <CrewSeatsScreen detail={d} loading={loading} error={error} busy={busy}
   onBack={() => setViewingSeats(false)} onReload={reload}
   onAdd={input => write('/staff/trips/' + tripId + '/walk-in', input)} />;
 if(scanning&&canScan)return <CrewQrScannerScreen tripId={tripId} onBack={()=>{setScanning(false);reload();}} onUpdated={replace}/>;
 return <View style={[s.screen,{backgroundColor:p.background}]}>
  <View style={[s.row,{padding:16,backgroundColor:p.surface}]}><TouchableOpacity accessibilityRole="button" disabled={busy||reportBusy} onPress={onBack} style={{padding:8}}><Text style={{color:p.text}}>‹ Quay lại</Text></TouchableOpacity><Text style={[s.title,{color:p.text}]}>Chi tiết chuyến</Text></View>
  {d?<View style={[s.chips,{padding:16}]}>{([{key:'trip',label:'Chuyến xe'},{key:'passengers',label:'Hành khách'},{key:'reports',label:'Báo cáo'}] as const).map(tab=><TouchableOpacity accessibilityRole="button" accessibilityState={{selected:section===tab.key,disabled:busy||reportBusy}} disabled={busy||reportBusy} key={tab.key} onPress={()=>setSection(tab.key)} style={[s.chip,{borderColor:p.border,backgroundColor:section===tab.key?'#1D6B4F':p.surface}]}><Text style={{color:section===tab.key?'#fff':p.text}}>{tab.label}</Text></TouchableOpacity>)}</View>:null}
  {section==='reports'&&d?<CrewReportsScreen trip={d.trip} onBusy={setReportBusy}/>:<ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} enabled={!busy}/> }>
   {loading?<ActivityIndicator/>:null}{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
   <ScheduleButton title={busy?'Đang lưu…':'Tải lại'} disabled={loading||busy} secondary onPress={reload}/>
   {d && !loading && (atStop || inTransit) && <Text style={[s.title, { color: p.text }]}>{
     inTransit ? 'Đang di chuyển đến ' + nextStop?.name : 'Đã đến ' + currentStop?.name
   }</Text>}
   {d && !loading && progressAction && <ScheduleButton title={progressAction.label} disabled={busy}
     onPress={() => progress(progressAction.action, progressAction.label)} />}
   {d&&!loading?section==='passengers'?<>{canScan?<ScheduleButton title="Quét QR" disabled={busy} onPress={()=>setScanning(true)}/>:null}<ScheduleButton title="Ghế theo chặng" secondary disabled={busy} onPress={() => { setViewingSeats(true); reload(); }} /><CrewPassengerList key={passengerStop + '/' + passengerStatus} detail={d} initialStop={passengerStop} initialStatus={passengerStatus} busy={busy} serverClockOffset={serverClockOffset} onMark={(id,action)=>void write('/staff/trips/'+tripId+'/passengers/'+id,{action})}/></>:<>
    <View style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
     <Text style={[s.title,{color:p.text}]}>{d.trip.routeName}</Text><Text style={[s.meta,{color:p.muted}]}>{formatCalendarDate(d.trip.date)} · {d.trip.time} · Slot {d.trip.slot}</Text>
     <Text selectable style={[s.meta,{color:p.muted}]}>{d.trip.tripCode}</Text><Text style={[s.meta,{color:p.text}]}>{d.trip.vehicle} · {d.trip.capacity} ghế</Text>
     <Text style={[s.meta,{color:p.text}]}>Tài xế: {d.trip.driver}</Text><Text style={[s.meta,{color:p.text}]}>Phụ xe: {d.trip.busAttendant||'Chưa phân công'}</Text>
     <Text style={[s.title,{color:p.text}]}>{d.trip.status==='PAUSED'?'Tạm dừng':inTransit?'Đang di chuyển':operationLabels[d.operation.status]}</Text>
     {d.operation.startedAt?<Text style={[s.meta,{color:p.muted}]}>Bắt đầu: {formatBookingTimestamp(d.operation.startedAt)}</Text>:null}
     {d.operation.completedAt?<Text style={[s.meta,{color:p.muted}]}>Kết thúc: {formatBookingTimestamp(d.operation.completedAt)}</Text>:null}
    </View>
    {d.trip.stops.map(stop => {
     const completed = d.operation.status === 'COMPLETED';
     const active = !completed && stop.position === (inTransit ? position + 1 : position);
     const passed = completed || stop.position < position || (inTransit && stop.position === position);
     const label = passed ? 'Đã qua' : active ? (inTransit ? 'Đang đến' : 'Đã đến') : 'Chưa đến';
     return <View key={stop.tripStopId} style={[s.card,{borderColor:p.border,backgroundColor:active?'#19324A':p.surface}]}>
     <View style={s.row}><Text style={[s.title,{color:active?'#fff':p.text}]}>{stop.name}</Text><Text style={{color:active?'#fff':p.muted}}>{stop.arrivalAt.slice(11,16)}</Text></View>
     <Text style={[s.meta,{color:active?'#B9C7D4':p.muted}]}>{label}</Text>
    </View>;
    })}
    <Text style={[s.meta,{color:p.muted}]}>{d.passengers.filter(v=>v.status==='CHECKED_IN').length} đang trên xe · {d.passengers.filter(v=>v.status==='RESERVED').length} chờ đón</Text>
    {canScan && <ScheduleButton title="Quét QR" disabled={busy} onPress={()=>setScanning(true)}/>}
    {atStop && <ScheduleButton title="Điểm danh tại bến" secondary disabled={busy} onPress={() => showStopPassengers(position)} />}
    <ScheduleButton title="Khách chưa lên xe" secondary disabled={busy} onPress={()=>{setPassengerStop('all');setPassengerStatus('RESERVED');setSection('passengers');}}/>
   </>:null}
  </ScrollView>}
 </View>;
}

