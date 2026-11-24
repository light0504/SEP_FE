import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ScheduleSelect, useSchedulePalette, scheduleStyles as s } from './ScheduleControls';
import { CrewPassengerSheet } from './CrewPassengerSheet';
import { isCrewAtStop, passengerLabels, type CrewDetail } from '../types/crew';

interface Props {
  detail: CrewDetail; busy: boolean; readOnly?: boolean; serverClockOffset: number;
  initialStatus?: string; initialStop?: string; onMark: (bookingId: number, action: string) => void;
}

export function CrewPassengerList({ detail, busy, readOnly = false, serverClockOffset, initialStatus = 'all', initialStop = 'all', onMark }: Props) {
  const palette = useSchedulePalette();
  const [query, setQuery] = useState('');
  const [stop, setStop] = useState(initialStop);
  const [status, setStatus] = useState(initialStatus);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [releaseReady, setReleaseReady] = useState(false);
  const { passengers, operation, trip } = detail;
  const canMark = !readOnly && detail.canManagePassengers && isCrewAtStop(detail);
  const currentStop = trip.stops.find(item => item.position === operation.currentStopPosition);
  const cutoff = currentStop?.arrivalAt;

  useEffect(() => {
    setReleaseReady(false);
    if (!canMark || !cutoff) return;
    const remaining = Date.parse(cutoff + '+07:00') - (Date.now() + serverClockOffset);
    if (!Number.isFinite(remaining)) return;
    if (remaining <= 0) { setReleaseReady(true); return; }
    const timer = setTimeout(() => setReleaseReady(true), remaining);
    return () => clearTimeout(timer);
  }, [canMark, cutoff, serverClockOffset]);

  const search = query.trim().toLowerCase();
  const rows = passengers.filter(passenger =>
    (stop === 'all' || String(passenger.boardingPosition) === stop || String(passenger.alightingPosition) === stop)
    && (status === 'all' || passenger.status === status)
    && [passenger.fullName, passenger.email, passenger.studentCode, passenger.seatCode, passenger.bookingCode]
      .some(value => value?.toLowerCase().includes(search)),
  );
  const selected = passengers.find(passenger => passenger.bookingId === selectedId);
  const canCheckIn = !!selected && canMark && selected.status === 'RESERVED' && selected.boardingPosition === operation.currentStopPosition;
  const canCheckOut = !!selected && canMark && selected.status === 'CHECKED_IN' && selected.alightingPosition === operation.currentStopPosition;
  const filtersActive = stop !== initialStop || status !== initialStatus;
  const waiting = passengers.filter(passenger => passenger.status === 'RESERVED' && passenger.boardingPosition === operation.currentStopPosition).length;
  const alighting = passengers.filter(passenger => passenger.status === 'CHECKED_IN' && passenger.alightingPosition === operation.currentStopPosition).length;

  function act(action: string) {
    if (!selected || busy || readOnly) return;
    if (action === 'NO_SHOW') {
      if (!canCheckIn || !releaseReady) return;
      Alert.alert('Không lên xe?', selected.fullName + ' · Ghế ' + selected.seatCode, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xác nhận', style: 'destructive', onPress: () => { setSelectedId(null); onMark(selected.bookingId, 'NO_SHOW'); } },
      ]);
      return;
    }
    if ((action === 'CHECK_IN' && !canCheckIn) || (action === 'CHECK_OUT' && !canCheckOut)) return;
    if (action !== 'CHECK_IN' && action !== 'CHECK_OUT') return;
    setSelectedId(null); onMark(selected.bookingId, action);
  }

  return <>
    <View style={styles.searchRow}>
      <TextInput accessibilityLabel="Tìm hành khách" placeholder="Tên, MSSV, email hoặc ghế" placeholderTextColor={palette.muted}
        editable={!busy} value={query} onChangeText={setQuery} style={[s.control, styles.search, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.border }]} />
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Bộ lọc hành khách" accessibilityState={{ expanded: filtersOpen, selected: filtersActive, disabled: busy }}
        disabled={busy} onPress={() => setFiltersOpen(value => !value)} style={[styles.filter, { borderColor: palette.border, backgroundColor: palette.surface }]}>
        <Text style={{ color: palette.text, fontWeight: '700' }}>Lọc{filtersActive ? ' •' : ''}</Text>
      </TouchableOpacity>
    </View>
    {filtersOpen ? <View>
      <ScheduleSelect label="Điểm đón / trả" value={stop} disabled={busy}
        options={[{ value: 'all', label: 'Tất cả' }, ...trip.stops.map(item => ({ value: String(item.position), label: item.name }))]} onChange={setStop} />
      <ScheduleSelect label="Trạng thái" value={status} disabled={busy}
        options={[{ value: 'all', label: 'Tất cả' }, ...Object.entries(passengerLabels).map(([value, label]) => ({ value, label }))]} onChange={setStatus} />
    </View> : null}
    <Text style={[s.meta, { color: palette.muted }]}>{rows.length} hành khách{canMark ? ' · ' + waiting + ' chờ lên · ' + alighting + ' chờ xuống' : ''}</Text>
    {!rows.length ? <Text style={[s.meta, { color: palette.muted }]}>Không có hành khách.</Text> : null}
    {rows.map(passenger => <TouchableOpacity key={passenger.bookingId} accessibilityRole="button"
      accessibilityLabel={passenger.fullName + ', ghế ' + passenger.seatCode + ', ' + (passengerLabels[passenger.status] || passenger.status)}
      disabled={busy} onPress={() => setSelectedId(passenger.bookingId)} style={[styles.passenger, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.identity}>
        <Text style={[s.title, { color: palette.text }]}>{passenger.fullName}</Text>
        <Text style={[s.meta, { color: palette.muted }]}>{passenger.boardingStop} → {passenger.alightingStop}</Text>
        <Text style={[styles.status, { color: passenger.status === 'NO_SHOW' ? '#B74C4C' : palette.muted }]}>{passengerLabels[passenger.status] || passenger.status}</Text>
      </View>
      <Text style={[styles.seat, { color: palette.text }]}>{passenger.seatCode}</Text>
      <Text style={{ color: palette.muted, fontSize: 22 }}>›</Text>
    </TouchableOpacity>)}
    {selected ? <CrewPassengerSheet passenger={selected} busy={busy} canCheckIn={canCheckIn} canCheckOut={canCheckOut}
      canMarkAbsent={canCheckIn && releaseReady} absenceAvailableAt={cutoff?.slice(11, 16)} onAction={act} onClose={() => { if (!busy) setSelectedId(null); }} /> : null}
  </>;
}
const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minWidth: 0 }, filter: { minWidth: 60, minHeight: 50, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 10 },
  passenger: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderRadius: 12 },
  identity: { flex: 1, gap: 4 }, seat: { fontSize: 17, fontWeight: '800', flexShrink: 1 }, status: { fontSize: 12, lineHeight: 18 },
});
