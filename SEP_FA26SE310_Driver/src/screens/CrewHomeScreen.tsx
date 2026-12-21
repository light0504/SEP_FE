import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DashboardTile } from '../components/DashboardTile';
import { DriverReportsScreen } from './DriverReportsScreen';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { useCrewData } from '../hooks/useCrewData';
import type { CrewTrip } from '../types/crew';
import { operationLabels } from '../types/crew';
import { getTodayDate, addCalendarDays, formatCalendarDate } from '../utils/calendarDate';
import { formatBookingTimestamp } from '../utils/bookingPresentation';
import { DriverHistoryScreen } from './DriverHistoryScreen';
import { ProfileScreen } from './ProfileScreen';
import { CrewTripScreen } from './CrewTripScreen';
import {connectGps,gpsState,startTripGps, type CompanionState} from '../services/gpsCompanion';

export function CrewHomeScreen() {
  const { profile, apiPost } = useAppContext();
  const [gps,setGps]=useState<CompanionState|null>(null);
  const [gpsBusy,setGpsBusy]=useState(false);
  useEffect(()=>{let alive=true; const check=()=>void gpsState().then(v=>{if(alive)setGps(v)}).catch(()=>{if(alive)setGps(null)});check();const sub=AppState.addEventListener('change',stage=>{if(stage==='active')check()});return()=>{alive=false;sub.remove()};},[]);
  const p = useSchedulePalette();
  const [page, setPage] = useState<'home' | 'schedule' | 'profile' | 'history' | 'reports'>('home');
  const [filter, setFilter] = useState<'today' | 'upcoming'>('today');
  const [selected, setSelected] = useState<number | null>(null);
  const today = getTodayDate();
  const to = page === 'home' || filter === 'today' ? today : addCalendarDays(today, 30);
  const { data, loading, error, reload } = useCrewData<CrewTrip[]>('/staff/schedule?from=' + today + '&to=' + to);
  const refresh = reload;
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selected !== null) {
        setSelected(null);
        refresh();
        return true;
      }
      if (page !== 'home') {
        setPage('home');
        return true;
      }
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, [page, refresh, selected]);
  if (page === 'reports') return <DriverReportsScreen onBack={() => setPage('home')} />;
  if (page === 'history') return <DriverHistoryScreen onBack={() => setPage('home')} />;
  if (selected !== null) return <CrewTripScreen key={selected} tripId={selected} initialSection="trip" onBack={() => { setSelected(null); refresh(); }} />;
  const trips = [...(data || [])].sort((a, b) => (a.trip.date + a.trip.time).localeCompare(b.trip.date + b.trip.time));

  return <View style={[s.screen, { backgroundColor: p.background }]}>
    {page === 'profile' ? <ProfileScreen /> : <>
      <View style={styles.header}><Image source={require('../assets/logo.png')} style={styles.logo} /><View style={{ flex: 1 }}><Text style={styles.name}>{profile.name}</Text><Text style={styles.role}>Tài xế</Text></View></View>
      <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        {page==='home' ? <ScheduleButton title={gpsBusy?'Đang kết nối…':gps?.running?'GPS đang hoạt động':gps?.paired?'FBus GPS đã kết nối':'Kết nối FBus GPS'} secondary={!!gps?.paired} disabled={gpsBusy} onPress={async()=>{
            setGpsBusy(true);
            try {const active=trips.find(t=>t.trip.status==='SCHEDULED'&&t.operation.status==='IN_PROGRESS');if(active)await startTripGps(active.trip.tripId,apiPost);else await connectGps();}
            catch(e){Alert.alert('GPS',e instanceof Error?e.message:'Không thể kết nối FBus GPS.');}finally{setGpsBusy(false);}
          }}/> : null}
        <View style={s.row}><Text style={[s.title, { color: p.text }]}>{page === 'home' ? 'Chuyến hôm nay' : 'Chuyến được phân công'}</Text><TouchableOpacity accessibilityRole="button" disabled={loading} onPress={refresh} style={{ padding: 10 }}><Text style={{ color: p.text }}>Tải lại</Text></TouchableOpacity></View>
        {page === 'schedule' ? <View style={s.chips}>{([{ key: 'today', label: 'Hôm nay' }, { key: 'upcoming', label: 'Sắp tới' }] as const).map(item => <TouchableOpacity key={item.key} accessibilityRole="button" accessibilityState={{ selected: filter === item.key }} onPress={() => setFilter(item.key)} style={[s.chip, { borderColor: p.border, backgroundColor: filter === item.key ? '#1D6B4F' : p.surface }]}><Text style={{ color: filter === item.key ? '#fff' : p.text }}>{item.label}</Text></TouchableOpacity>)}</View> : null}
        {loading ? <ActivityIndicator style={{ padding: 30 }} /> : error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={refresh} /></>
          : !trips.length ? <Text style={[s.meta, { color: p.muted }]}>Chưa có chuyến được phân công.</Text>
          : trips.map(({ trip: t, operation: o }) => <TouchableOpacity key={t.tripId} accessibilityRole="button" onPress={() => setSelected(t.tripId)} style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text style={[s.title, { color: p.text }]}>{t.routeName}</Text>
            <Text style={[s.meta, { color: p.muted }]}>{formatCalendarDate(t.date)} · {t.time} · {t.slotLabel??"Slot "+t.slot}</Text>
            <Text style={[s.meta, { color: p.text }]}>{t.vehicle} · {t.capacity} ghế</Text>
            <Text style={[s.meta, { color: p.muted }]}>{t.status === 'CANCELLED' ? 'Đã hủy' : t.status === 'PAUSED' ? 'Tạm dừng' : o.inTransit ? 'Đang di chuyển' : operationLabels[o.status]} ›</Text>
            {t.stops.map((stop, index) => ((index > 0 && stop.actualArrivalAt) || (index < t.stops.length - 1 && stop.actualDepartureAt)) ? <View key={stop.tripStopId}>
              <Text style={[s.meta, { color: p.text }]}>{stop.name}</Text>
              {index > 0 && <Text style={[s.meta, { color: p.muted }]}>Thời gian đến bến: {stop.actualArrivalAt ? formatBookingTimestamp(stop.actualArrivalAt) : '—'}</Text>}
              {index < t.stops.length - 1 && <Text style={[s.meta, { color: p.muted }]}>Thời gian rời bến: {stop.actualDepartureAt ? formatBookingTimestamp(stop.actualDepartureAt) : '—'}</Text>}
            </View> : null)}
          </TouchableOpacity>)}
        {page === 'home' ? <>
          <View style={styles.tiles}>
            <DashboardTile title="Chuyến được phân công" icon="↔" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={() => setPage('schedule')} />
            <DashboardTile title="Báo cáo đã gửi" icon="⚑" iconColor="#D95A5A" iconBackground="#FCE7E5" onPress={() => setPage('reports')} />
            <DashboardTile title="Lịch sử" icon="▦" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={() => setPage('history')} />
          </View>
        </> : null}
      </ScrollView>
    </>}
    <View style={[styles.tabs, { backgroundColor: p.surface, borderColor: p.border }]}>{([{ key: 'home', label: 'Trang chủ' }, { key: 'schedule', label: 'Chuyến xe' }, { key: 'profile', label: 'Hồ sơ' }] as const).map(tab => <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: page === tab.key }} key={tab.key} onPress={() => { setPage(tab.key); if (tab.key === 'home') setFilter('today'); }} style={styles.tab}><Text style={{ color: page === tab.key ? '#1D6B4F' : p.muted, fontWeight: page === tab.key ? '800' : '500' }}>{tab.label}</Text></TouchableOpacity>)}</View>
  </View>;
}
const styles = StyleSheet.create({
  header: { backgroundColor: '#19324A', padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#fff' },
  name: { color: '#fff', fontSize: 18, fontWeight: '700' }, role: { color: '#B9C7D4', fontSize: 13, marginTop: 4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginVertical: 8 },
  tabs: { flexDirection: 'row', borderTopWidth: 1 }, tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
});
