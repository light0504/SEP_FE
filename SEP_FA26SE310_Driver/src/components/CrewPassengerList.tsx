import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSchedulePalette, scheduleStyles as s } from './ScheduleControls';
import { CrewPassengerSheet } from './CrewPassengerSheet';
import { isCrewAtStop, passengerLabels, type CrewDetail } from '../types/crew';

interface Props {
  detail: CrewDetail; busy: boolean; readOnly?: boolean;
  onMark: (bookingId: number, action: string) => void;
}

export function CrewPassengerList({ detail, busy, readOnly = false, onMark }: Props) {
  const palette = useSchedulePalette();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { passengers, operation } = detail;
  const canMark = !readOnly && detail.canManagePassengers && isCrewAtStop(detail);

  const search = query.trim().toLowerCase();
  const priority = (passenger: CrewDetail['passengers'][number]) => {
    if (passenger.status === 'RESERVED' && passenger.boardingPosition === operation.currentStopPosition) return 0;
    if (passenger.status === 'CHECKED_IN' && !passenger.alightedAt && passenger.alightingPosition === operation.currentStopPosition) return 1;
    if (passenger.status === 'CHECKED_IN' && !passenger.alightedAt) return 2;
    if (passenger.status === 'RESERVED') return 3;
    return 4;
  };
  const rows = passengers.filter(passenger => [passenger.fullName, passenger.studentCode, passenger.seatCode]
      .some(value => value?.toLowerCase().includes(search))).sort((a,b)=>priority(a)-priority(b));
  const selected = passengers.find(passenger => passenger.bookingId === selectedId);
  const canCheckIn = !!selected && canMark && selected.status === 'RESERVED' && selected.boardingPosition === operation.currentStopPosition;
  const canCheckOut = !!selected && canMark && selected.status === 'CHECKED_IN' && !selected.alightedAt && selected.alightingPosition === operation.currentStopPosition;
  const waiting = passengers.filter(passenger => passenger.status === 'RESERVED' && passenger.boardingPosition === operation.currentStopPosition).length;
  const alighting = passengers.filter(passenger => passenger.status === 'CHECKED_IN' && !passenger.alightedAt && passenger.alightingPosition === operation.currentStopPosition).length;

  function act(action: string) {
    if (!selected || busy || readOnly) return;
    if (action === 'NO_SHOW') {
      if (!canCheckIn) return;
      Alert.alert('Không lên xe?', selected.fullName + ' · Ghế ' + selected.seatCode, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xác nhận', style: 'destructive', onPress: () => { setSelectedId(null); onMark(selected.bookingId, 'NO_SHOW'); } },
      ]);
      return;
    }
    if (action !== 'CHECK_OUT' || !canCheckOut) return;
    setSelectedId(null); onMark(selected.bookingId, action);
  }

  return <>
    <View style={styles.searchRow}>
      <TextInput accessibilityLabel="Tìm hành khách" placeholder="Tên, MSSV hoặc ghế" placeholderTextColor={palette.muted}
        editable={!busy} value={query} onChangeText={setQuery} style={[s.control, styles.search, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.border }]} />
    </View>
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
      canMarkAbsent={canCheckIn} onAction={act} onClose={() => { if (!busy) setSelectedId(null); }} /> : null}
  </>;
}
const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  search: { flex: 1, minWidth: 0 },
  passenger: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderRadius: 12 },
  identity: { flex: 1, gap: 4 }, seat: { fontSize: 17, fontWeight: '800', flexShrink: 1 }, status: { fontSize: 12, lineHeight: 18 },
});
