import { TripGps } from '../components/TripGps';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { CrewPassengerList } from '../components/CrewPassengerList';
import { CrewTripMenu } from '../components/CrewTripMenu';
import { useCrewData } from '../hooks/useCrewData';
import { isCrewAtStop, operationLabels, type CrewDetail, type CrewSection, type CrewEntry } from '../types/crew';
import { formatCalendarDate } from '../utils/calendarDate';
import { formatBookingTimestamp } from '../utils/bookingPresentation';
import { CrewReportsScreen } from './CrewReportsScreen';
import { CrewQrScannerScreen } from './CrewQrScannerScreen';
import { CrewQrDisplayScreen } from './CrewQrDisplayScreen';
import { CrewSeatsScreen } from './CrewSeatsScreen';
import { CrewWalkInScreen } from './CrewWalkInScreen';

type ProgressAction = 'START' | 'DEPART' | 'ARRIVE' | 'COMPLETE';

export function CrewTripScreen({ tripId, initialSection, onBack, historyOnly = false }: {
  tripId: number; initialSection: CrewEntry; onBack: () => void; historyOnly?: boolean;
}) {
  const p = useSchedulePalette();
  const [scanning, setScanning] = useState(!historyOnly && initialSection === 'scan');
  const [extraScreen, setExtraScreen] = useState<'seats' | 'walk-in' | 'qr' | 'gps' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [passengerStatus, setPassengerStatus] = useState(initialSection === 'not-boarded' ? 'RESERVED' : 'all');
  const [passengerStop, setPassengerStop] = useState('all');
  const [reportBusy, setReportBusy] = useState(false);
  const [section, setSection] = useState<CrewSection>(initialSection === 'scan' || initialSection === 'not-boarded' ? 'passengers' : initialSection);
  const returnSection = useRef<CrewSection>('trip');
  const { data: d, loading, busy, error, reload, write, replace } = useCrewData<CrewDetail>('/staff/trips/' + tripId);
  const position = d?.operation.currentStopPosition ?? -1;
  const currentStop = d?.trip.stops.find(stop => stop.position === position);
  const nextStop = d?.trip.stops.find(stop => stop.position === position + 1);
  const inTransit = !!d?.operation.inTransit;
  const atStop = !!d && isCrewAtStop(d);
  const canScan = !historyOnly && atStop && !!d?.canManagePassengers && !!nextStop;
  const pending = d?.passengers.filter(passenger =>
    (passenger.status === 'RESERVED' && passenger.boardingPosition <= position)
    || (passenger.status === 'CHECKED_IN' && !passenger.alightedAt && passenger.alightingPosition <= position),
  ).length ?? 0;

  let progressAction: { action: ProgressAction; label: string } | null = null;
  if (!historyOnly && d?.canDrive && d.trip.status === 'SCHEDULED' && d.operation.status !== 'COMPLETED') {
    if (d.operation.status === 'READY' && nextStop) progressAction = { action: 'START', label: 'Đã đến ' + nextStop.name };
    else if (inTransit && nextStop) progressAction = { action: 'ARRIVE', label: 'Đã đến ' + nextStop.name };
    else if (nextStop) progressAction = { action: 'DEPART', label: 'Bắt đầu di chuyển' };
    else progressAction = { action: 'COMPLETE', label: 'Kết thúc chuyến' };
  }
  const attendanceBlocksProgress = !!progressAction && ['DEPART', 'COMPLETE'].includes(progressAction.action) && pending > 0;

  function showStopPassengers(stopPosition: number) {
    setPassengerStatus('all'); setPassengerStop(String(stopPosition)); setSection('passengers');
  }
  function openReport() {
    returnSection.current = section === 'passengers' ? 'passengers' : 'trip';
    setSection('reports');
  }
  function goBack() {
    if (busy || reportBusy) return;
    if (section === 'reports' && initialSection !== 'reports') setSection(returnSection.current);
    else onBack();
  }
  function progress(action: ProgressAction, label: string) {
    if (historyOnly || busy || reportBusy || loading || attendanceBlocksProgress) return;
    Alert.alert(label + '?', action === 'DEPART' ? nextStop?.name : undefined, [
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

  if (!historyOnly && extraScreen === 'gps') return <TripGps tripId={tripId} onBack={()=>setExtraScreen(null)}/>;
  if (!historyOnly && extraScreen === 'walk-in' && d) return <CrewWalkInScreen key={tripId + '/' + position} detail={d} loading={loading} busy={busy} error={error}
    onReload={reload} onBack={() => setExtraScreen(null)}
    onAdd={input => write('/staff/trips/' + tripId + '/walk-in', input)}
    onAdded={updated => { setExtraScreen(null); showStopPassengers(updated.operation.currentStopPosition); }} />;
  if (!historyOnly && extraScreen === 'seats' && d) return <CrewSeatsScreen detail={d} loading={loading} busy={busy} error={error}
    onReload={reload} onBack={() => setExtraScreen(null)} />;
  if (!historyOnly && extraScreen === 'qr' && d) return <CrewQrDisplayScreen detail={d} onUpdated={replace} onBack={()=>{setExtraScreen(null);reload();}}/>;
  if (scanning && canScan) return <CrewQrScannerScreen tripId={tripId} onBack={() => { setScanning(false); setSection('passengers'); reload(); }} onUpdated={replace} />;

  return <View style={[s.screen, { backgroundColor: p.background }]}>
    <View style={[styles.header, { backgroundColor: p.surface, borderColor: p.border }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Quay lại" disabled={busy || reportBusy} onPress={goBack} style={styles.headerButton}>
        <Text style={{ color: p.text, fontSize: 28 }}>‹</Text>
      </TouchableOpacity>
      <Text style={[s.title, { flex: 1, color: p.text }]}>{section === 'reports' ? 'Báo cáo sự cố' : section === 'passengers' ? historyOnly ? 'Hành khách' : 'Điểm danh' : 'Chi tiết chuyến'}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Tùy chọn chuyến" accessibilityState={{ expanded: menuOpen, disabled: loading || busy || reportBusy }}
        disabled={loading || busy || reportBusy} onPress={() => setMenuOpen(true)} style={styles.headerButton}>
        <Text style={{ color: p.text, fontSize: 26 }}>⋯</Text>
      </TouchableOpacity>
    </View>
    {d && section !== 'reports' ? <View style={[styles.tabs, { borderColor: p.border }]}>
      {([{ key: 'trip', label: 'Chuyến xe' }, { key: 'passengers', label: 'Hành khách' }] as const).map(tab => <TouchableOpacity key={tab.key}
        accessibilityRole="tab" accessibilityState={{ selected: section === tab.key, disabled: busy || reportBusy }} disabled={busy || reportBusy}
        onPress={() => { if (tab.key === 'passengers' && atStop && !historyOnly) showStopPassengers(position); else setSection(tab.key); }}
        style={[styles.tab, { borderBottomColor: section === tab.key ? '#1D6B4F' : 'transparent' }]}>
        <Text style={{ color: section === tab.key ? p.text : p.muted, fontWeight: section === tab.key ? '700' : '500' }}>{tab.label}</Text>
      </TouchableOpacity>)}
    </View> : null}
    {section === 'reports' && d ? <CrewReportsScreen trip={d.trip} executionStatus={d.operation.status} onBusy={setReportBusy} />
      : <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} enabled={!busy} />}>
        {loading ? <ActivityIndicator /> : null}
        {error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" disabled={busy || loading} onPress={reload} /></> : null}
        {d && !loading && (atStop || inTransit) ? <Text style={[s.title, { color: p.text }]}>{inTransit ? 'Đang di chuyển đến ' + nextStop?.name : 'Đã đến ' + currentStop?.name}</Text> : null}
        {d && !loading ? section === 'passengers' ? <>
          {canScan ? <View style={s.row}><View style={{flex:1}}><ScheduleButton title="Quét QR" disabled={busy} onPress={() => setScanning(true)} /></View><View style={{flex:1}}><ScheduleButton title="Hiện QR" secondary disabled={busy} onPress={()=>setExtraScreen('qr')}/></View></View> : null}
          <CrewPassengerList key={passengerStop + '/' + passengerStatus} detail={d} readOnly={historyOnly} initialStop={passengerStop} initialStatus={passengerStatus}
            busy={busy} onMark={(id, action) => { if (!historyOnly) void write('/staff/trips/' + tripId + '/passengers/' + id, { action }); }} />
        </> : <>
          <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text style={[s.title, { color: p.text }]}>{d.trip.routeName}</Text>
            <Text style={[s.meta, { color: p.muted }]}>{formatCalendarDate(d.trip.date)} · {d.trip.time} · {d.trip.slotLabel??"Slot "+d.trip.slot}</Text>
            {d.trip.status === 'CANCELLED' ? <Text style={s.error}>{d.trip.cancellationNote}</Text> : null}
            <Text style={[s.meta, { color: p.text }]}>{d.trip.vehicle} · {d.trip.capacity} ghế</Text>
            <Text style={[s.meta, { color: p.text }]}>Tài xế: {d.trip.driver}</Text>
            <Text style={[s.title, { color: p.text }]}>{d.trip.status === 'CANCELLED' ? 'Đã hủy' : d.trip.status === 'PAUSED' ? 'Tạm dừng' : inTransit ? 'Đang di chuyển' : operationLabels[d.operation.status]}</Text>
            {d.operation.startedAt ? <Text style={[s.meta, { color: p.muted }]}>Bắt đầu: {formatBookingTimestamp(d.operation.startedAt)}</Text> : null}
            {d.operation.completedAt ? <Text style={[s.meta, { color: p.muted }]}>Kết thúc: {formatBookingTimestamp(d.operation.completedAt)}</Text> : null}
          </View>
          {d.trip.stops.map((stop, index) => {
            const completed = d.operation.status === 'COMPLETED';
            const active = !completed && stop.position === (inTransit ? position + 1 : position);
            const passed = completed || stop.position < position || (inTransit && stop.position === position);
            const muted = active ? '#B9C7D4' : p.muted;
            return <View key={stop.tripStopId} style={[s.card, { borderColor: p.border, backgroundColor: active ? '#19324A' : p.surface }]}>
              <Text style={[s.title, { color: active ? '#fff' : p.text }]}>{stop.name}</Text>
              <Text style={[s.meta, { color: muted }]}>{passed ? 'Đã qua' : active ? inTransit ? 'Đang đến' : 'Đã đến' : 'Chưa đến'}</Text>
              {index > 0 ? <Text style={[s.meta, { color: muted }]}>Thời gian đến bến: {stop.actualArrivalAt ? formatBookingTimestamp(stop.actualArrivalAt) : '—'}</Text> : null}
              {index < d.trip.stops.length - 1 ? <Text style={[s.meta, { color: muted }]}>Thời gian rời bến: {stop.actualDepartureAt ? formatBookingTimestamp(stop.actualDepartureAt) : '—'}</Text> : null}
            </View>;
          })}
          {!historyOnly && atStop ? <ScheduleButton title="Kiểm tra hành khách" secondary disabled={busy} onPress={() => showStopPassengers(position)} /> : null}
        </> : null}
      </ScrollView>}
    {progressAction && d && !loading && section !== 'reports' ? <View style={[styles.footer, { backgroundColor: p.surface, borderColor: p.border }]}>
      {attendanceBlocksProgress ? <Text style={[s.meta, { color: p.muted }]}>Còn {pending} khách chưa kiểm tra</Text> : null}
      <ScheduleButton title={busy ? 'Đang lưu…' : progressAction.label} disabled={busy || reportBusy || attendanceBlocksProgress}
        onPress={() => progress(progressAction.action, progressAction.label)} />
    </View> : null}
    {menuOpen && !busy && !reportBusy ? <CrewTripMenu onGps={!historyOnly && d?.canDrive && d.operation.status === 'IN_PROGRESS' && d.trip.status === 'SCHEDULED' ? ()=>setExtraScreen('gps') : undefined} onClose={() => setMenuOpen(false)} onReload={reload}
      onReport={d && section !== 'reports' ? openReport : undefined}
      onSeats={!historyOnly && d?.canManagePassengers ? () => setExtraScreen('seats') : undefined}
      onWalkIn={canScan ? () => { setExtraScreen('walk-in'); reload(); } : undefined} /> : null}
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth },
  headerButton: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  footer: { padding: 16, gap: 8, borderTopWidth: 1 },
});
