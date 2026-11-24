import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, scheduleStyles as s, useSchedulePalette } from '../components/ScheduleControls';
import { SubPageHeader } from '../components/SubPageHeader';
import { blocksBoarding } from '../utils/crewSeats';
import { isCrewAtStop, passengerLabels, type CrewDetail, type CrewWalkIn } from '../types/crew';

interface Props {
  detail: CrewDetail; busy: boolean; loading: boolean; error: string;
  onBack: () => void; onReload: () => void;
  onAdd: (input: CrewWalkIn) => Promise<CrewDetail | undefined>;
  onAdded: (detail: CrewDetail) => void;
}

export function CrewWalkInScreen({ detail, busy, loading, error, onBack, onReload, onAdd, onAdded }: Props) {
  const p = useSchedulePalette();
  const [studentCode, setStudentCode] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [seatId, setSeatId] = useState('');
  const pending = useRef<CrewWalkIn | null>(null);
  const submitting = useRef(false);
  const currentStop = detail.trip.stops.find(stop => stop.position === detail.operation.currentStopPosition);
  const destinations = detail.trip.stops.filter(stop => currentStop && stop.position > currentStop.position);
  const destination = destinations.find(stop => String(stop.tripStopId) === destinationId);
  const canAdd = detail.canManagePassengers && isCrewAtStop(detail) && !!currentStop && destinations.length > 0;
  const code = studentCode.trim().toUpperCase();
  const validCode = /^[A-Z0-9][A-Z0-9-]{1,29}$/.test(code);
  const available = currentStop && destination ? detail.seats.filter(seat =>
    !detail.passengers.some(passenger => passenger.seatCode === seat.seatCode && blocksBoarding(passenger, currentStop.position, destination.position)),
  ) : [];
  const seat = available.find(item => String(item.seatId) === seatId);
  const seatPassengers = detail.passengers.filter(passenger => passenger.seatCode === seat?.seatCode);

  async function add() {
    if (submitting.current || busy || loading || !canAdd || !validCode || !currentStop || !destination || !seat) return;
    submitting.current = true;
    const old = pending.current;
    const same = old && old.studentCode === code && old.seatId === seat.seatId
      && old.boardingTripStopId === currentStop.tripStopId && old.alightingTripStopId === destination.tripStopId;
    const input: CrewWalkIn = same ? old : {
      studentCode: code, boardingTripStopId: currentStop.tripStopId, alightingTripStopId: destination.tripStopId,
      seatId: seat.seatId, idempotencyKey: 'walk-in-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    };
    pending.current = input;
    try {
      const updated = await onAdd(input);
      if (updated) { pending.current = null; onAdded(updated); Alert.alert('Đã ghi nhận lên xe', code + ' · Ghế ' + seat.seatCode); }
    } finally { submitting.current = false; }
  }

  return <View style={[s.screen, { backgroundColor: p.background }]}>
    <SubPageHeader title="Thêm khách vãng lai" onBack={() => { if (!busy && !submitting.current) onBack(); }} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={loading} enabled={!busy} onRefresh={onReload} />}>
      <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Text style={[s.label, { color: p.muted }]}>Điểm đón</Text>
        <Text style={[s.title, { color: p.text }]}>{currentStop?.name || '—'}</Text>
      </View>
      {!canAdd && <Text style={s.error}>Chỉ thêm khách khi xe dừng tại điểm đón.</Text>}
      {loading ? <ActivityIndicator /> : null}
      <Text style={[s.label, { color: p.muted }]}>Mã số sinh viên</Text>
      <TextInput accessibilityLabel="Mã số sinh viên" placeholder="Nhập MSSV" placeholderTextColor={p.muted} autoCapitalize="characters"
        autoCorrect={false} maxLength={30} editable={canAdd && !busy && !loading} value={studentCode} onChangeText={setStudentCode}
        style={[s.control, { color: p.text, backgroundColor: p.surface, borderColor: p.border }]} />
      {code && !validCode ? <Text style={s.error}>MSSV gồm 2–30 ký tự chữ, số hoặc dấu gạch ngang.</Text> : null}
      <ScheduleSelect label="Điểm trả" value={destinationId} options={destinations.map(stop => ({ value: String(stop.tripStopId), label: stop.name }))}
        disabled={!canAdd || busy || loading} onChange={value => { setDestinationId(value); setSeatId(''); }} />
      <ScheduleSelect label="Ghế trống" value={seatId} options={available.map(item => ({ value: String(item.seatId), label: item.seatCode }))}
        disabled={!canAdd || busy || loading || !destination || !available.length} onChange={setSeatId} />
      {destination && !loading && !available.length ? <Text style={s.error}>Không còn ghế trống trên chặng này.</Text> : null}
      {seat && seatPassengers.length ? <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Text style={[s.label, { color: p.muted }]}>Các lượt trên ghế {seat.seatCode}</Text>
        {seatPassengers.map(passenger => <Text key={passenger.bookingId} style={[s.meta, { color: p.text }]}>
          {passenger.boardingStop} → {passenger.alightingStop} · {passengerLabels[passenger.status] || passenger.status}
        </Text>)}
      </View> : null}
      {error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Tải lại" secondary disabled={busy || loading} onPress={onReload} /></> : null}
    </ScrollView>
    <View style={{ padding: 16, borderTopWidth: 1, borderColor: p.border, backgroundColor: p.surface }}>
      <ScheduleButton title={busy ? 'Đang ghi nhận…' : 'Xác nhận lên xe'} disabled={busy || loading || !canAdd || !validCode || !destination || !seat} onPress={() => void add()} />
    </View>
  </View>;
}
