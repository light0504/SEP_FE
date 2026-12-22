import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
import { departureTimestamp, useTripReminders } from '../hooks/useTripReminders';

export function CrewHomeScreen() {
  const { profile } = useAppContext();
  const p = useSchedulePalette();
  const [page, setPage] = useState<'home' | 'schedule' | 'profile' | 'history' | 'reports'>('home');
  const [filter, setFilter] = useState<'today' | 'upcoming'>('today');
  const [selected, setSelected] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const today = getTodayDate(new Date(now));
  const { data, loading, error, reload } = useCrewData<CrewTrip[]>('/staff/schedule?from=' + today + '&to=' + addCalendarDays(today, 30));
  const refresh = reload;
  const active = (data || []).filter(t => t.trip.status === 'SCHEDULED' && t.operation.status === 'IN_PROGRESS');
  const upcoming = (data || []).filter(t => ['SCHEDULED','PAUSED'].includes(t.trip.status) && t.operation.status === 'READY' && (t.trip.classEndsAt ? departureTimestamp(t.trip.classEndsAt) > now : t.trip.date >= today))
    .sort((a,b) => (a.trip.date + a.trip.time).localeCompare(b.trip.date + b.trip.time));
  const reminders = useTripReminders(profile.email, data ? upcoming.filter(t=>t.trip.status==='SCHEDULED'&&departureTimestamp(t.trip.date + 'T' + t.trip.time)>now).map(({trip}) => ({
    id: trip.tripId, departureMs: departureTimestamp(trip.date + 'T' + trip.time),
    body: trip.routeName + ' · ' + trip.time.slice(0,5) + ' · ' + trip.vehicle,
  })) : null);
  const trips = page === 'home' ? [...active, ...upcoming.filter(t=>t.trip.status==='SCHEDULED')].slice(0,1)
    : [...active, ...upcoming.filter(t => filter === 'upcoming' || t.trip.date === today)];
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') setNow(Date.now()); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  useEffect(() => {
    if (selected !== null) return;
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 120_000);
    return () => clearInterval(timer);
  }, [selected,refresh]);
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

  return <View style={[s.screen, { backgroundColor: p.background }]}>
    {page === 'profile' ? <ProfileScreen reminders={reminders} activeTripId={active[0]?.trip.tripId} /> : <>
      <View style={styles.header}><Image source={require('../assets/logo.png')} style={styles.logo} /><View style={{ flex: 1 }}><Text style={styles.name}>{profile.name}</Text><Text style={styles.role}>Tài xế</Text></View></View>
      <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
        <View style={s.row}><Text style={[s.title, { color: p.text }]}>{page === 'home' ? (active.length ? 'Chuyến đang thực hiện' : trips[0]?.trip.date === today ? 'Chuyến hôm nay' : 'Chuyến sắp tới') : 'Chuyến được phân công'}</Text><TouchableOpacity accessibilityRole="button" disabled={loading} onPress={refresh} style={{ padding: 10 }}><Text style={{ color: p.text }}>Tải lại</Text></TouchableOpacity></View>
        {page === 'schedule' ? <View style={s.chips}>{([{ key: 'today', label: 'Hôm nay' }, { key: 'upcoming', label: 'Sắp tới' }] as const).map(item => <TouchableOpacity key={item.key} accessibilityRole="button" accessibilityState={{ selected: filter === item.key }} onPress={() => setFilter(item.key)} style={[s.chip, { borderColor: p.border, backgroundColor: filter === item.key ? '#1D6B4F' : p.surface }]}><Text style={{ color: filter === item.key ? '#fff' : p.text }}>{item.label}</Text></TouchableOpacity>)}</View> : null}
        {loading && !data ? <ActivityIndicator style={{ padding: 30 }} /> : error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={refresh} /></>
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
