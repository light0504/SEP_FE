import React, { useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DashboardTile } from '../components/DashboardTile';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { useCrewData } from '../hooks/useCrewData';
import type { CrewTrip, CrewEntry } from '../types/crew';
import { isCrewAtStop, operationLabels } from '../types/crew';
import { getTodayDate, addCalendarDays, formatCalendarDate } from '../utils/calendarDate';
import { ProfileScreen } from './ProfileScreen';
import { CrewTripScreen } from './CrewTripScreen';

const entryLabels: Record<CrewEntry, string> = {
 trip: 'Chuyến được phân công',
 passengers: 'Hành khách',
 reports: 'Báo cáo sự cố',
 scan: 'Quét QR',
 'not-boarded': 'Khách chưa lên xe',
};

export function CrewHomeScreen() {
 const {profile,role}=useAppContext(); const p=useSchedulePalette();
 const [page,setPage]=useState<'home'|'schedule'|'profile'>('home');
 const [filter,setFilter]=useState<'today'|'upcoming'|'history'>('today');
 const [section,setSection]=useState<CrewEntry>('trip'); const [selected,setSelected]=useState<number|null>(null);
 const today=getTodayDate(); const from=filter==='history'?addCalendarDays(today,-30):today;
 const to=filter==='history'?addCalendarDays(today,-1):filter==='today'?today:addCalendarDays(today,30);
 const {data,loading,error,reload}=useCrewData<CrewTrip[]>('/staff/schedule?from='+from+'&to='+to);
 const open=(next:CrewEntry)=>{setSection(next);setPage('schedule');if(next==='scan'||next==='not-boarded')setFilter('today');};
 if(selected!==null)return <CrewTripScreen key={selected} tripId={selected} initialSection={section} onBack={()=>{setSelected(null);reload();}} />;
 const trips=(data||[]).filter(item => section !== 'scan' || page === 'home'
   || (item.canManagePassengers && isCrewAtStop(item) && item.operation.currentStopPosition < item.trip.stops.length - 1));
 return <View style={[s.screen,{backgroundColor:p.background}]}>
  {page==='profile'?<ProfileScreen/>:<>
   <View style={styles.header}><Image source={require('../assets/logo.png')} style={styles.logo}/><View style={{flex:1}}><Text style={styles.name}>{profile.name}</Text><Text style={styles.role}>{role==='driver'?'Tài xế':'Phụ xe'}</Text></View></View>
   <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload}/> }>
    {page==='home'?<>
     <Text style={[s.title,{color:p.text}]}>Điều hành chuyến xe</Text>
     <View style={styles.tiles}>
      <DashboardTile title="Chuyến được phân công" icon="↔" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={()=>open('trip')}/>
      <DashboardTile title="Danh sách hành khách" icon="♙" iconColor="#E69600" iconBackground="#FFF1D9" onPress={()=>open('passengers')}/>
      <DashboardTile title="Quét QR" icon="▣" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={()=>open('scan')}/>
      <DashboardTile title="Khách chưa lên xe" icon="♙" iconColor="#D95A5A" iconBackground="#FCE7E5" onPress={()=>open('not-boarded')}/>
      <DashboardTile title="Báo cáo sự cố" icon="⚑" iconColor="#D95A5A" iconBackground="#FCE7E5" onPress={()=>open('reports')}/>
      <DashboardTile title="Hồ sơ" icon="☷" iconColor="#7955D9" iconBackground="#EEE9FF" onPress={()=>setPage('profile')}/>
     </View>
    </>:null}
    <View style={s.row}><Text style={[s.title,{color:p.text}]}>{page==='home'?'Chuyến hôm nay':entryLabels[section]}</Text><TouchableOpacity accessibilityRole="button" disabled={loading} onPress={reload} style={{padding:10}}><Text style={{color:p.text}}>Tải lại</Text></TouchableOpacity></View>
    {page==='schedule'?<View style={s.chips}>{([{key:'today',label:'Hôm nay'},{key:'upcoming',label:'Sắp tới'},{key:'history',label:'30 ngày trước'}] as const).map(item=><TouchableOpacity key={item.key} accessibilityRole="button" accessibilityState={{selected:filter===item.key}} onPress={()=>setFilter(item.key)} style={[s.chip,{borderColor:p.border,backgroundColor:filter===item.key?'#1D6B4F':p.surface}]}><Text style={{color:filter===item.key?'#fff':p.text}}>{item.label}</Text></TouchableOpacity>)}</View>:null}
    {loading?<ActivityIndicator style={{padding:30}}/>:error?<><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={reload}/></>:!trips.length?<Text style={[s.meta,{color:p.muted}]}>{section==='scan'&&page==='schedule'?'Chưa có chuyến đang đón khách.':'Chưa có chuyến được phân công.'}</Text>:trips.map(({trip:t,operation:o})=><TouchableOpacity key={t.tripId} accessibilityRole="button" onPress={()=>setSelected(t.tripId)} style={[s.card,{backgroundColor:p.surface,borderColor:p.border}]}>
     <Text style={[s.title,{color:p.text}]}>{t.routeName}</Text><Text style={[s.meta,{color:p.muted}]}>{formatCalendarDate(t.date)} · {t.time} · Slot {t.slot}</Text>
     <Text style={[s.meta,{color:p.text}]}>{t.vehicle} · {t.capacity} ghế</Text><Text style={[s.meta,{color:p.muted}]}>{t.status==='PAUSED'?'Tạm dừng':o.inTransit?'Đang di chuyển':operationLabels[o.status]} ›</Text>
    </TouchableOpacity>)}
   </ScrollView>
  </>}
  <View style={[styles.tabs,{backgroundColor:p.surface,borderColor:p.border}]}>{([{key:'home',label:'Trang chủ'},{key:'schedule',label:'Chuyến xe'},{key:'profile',label:'Hồ sơ'}] as const).map(tab=><TouchableOpacity accessibilityRole="button" accessibilityState={{selected:page===tab.key}} key={tab.key} onPress={()=>{setPage(tab.key);if(tab.key==='home')setFilter('today');if(tab.key==='schedule')setSection('trip');}} style={styles.tab}><Text style={{color:page===tab.key?'#1D6B4F':p.muted,fontWeight:page===tab.key?'800':'500'}}>{tab.label}</Text></TouchableOpacity>)}</View>
 </View>;
}
const styles=StyleSheet.create({header:{backgroundColor:'#19324A',padding:20,flexDirection:'row',alignItems:'center',gap:12},logo:{width:48,height:48,borderRadius:12,backgroundColor:'#fff'},name:{color:'#fff',fontSize:18,fontWeight:'700'},role:{color:'#B9C7D4',fontSize:13,marginTop:4},tiles:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12,marginVertical:8},tabs:{flexDirection:'row',borderTopWidth:1},tab:{flex:1,minHeight:56,alignItems:'center',justifyContent:'center'}});

