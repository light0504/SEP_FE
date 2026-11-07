import React, { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, scheduleStyles as s, useSchedulePalette } from '../components/ScheduleControls';
import { SubPageHeader } from '../components/SubPageHeader';
import { passengerLabels, type CrewDetail, type CrewPassenger, type CrewWalkIn } from '../types/crew';

interface Props {
  detail: CrewDetail;
  busy: boolean;
  loading: boolean;
  error: string;
  onBack: () => void;
  onReload: () => void;
  onAdd: (input: CrewWalkIn) => Promise<CrewDetail | undefined>;
}

function blocksBoarding(passenger: CrewPassenger, from: number, to: number) {
  if (passenger.status === 'CHECKED_IN' && passenger.alightingPosition <= from) return true;
  const occupiesSeat = passenger.status === 'RESERVED' || passenger.status === 'CHECKED_IN';
  return occupiesSeat && passenger.boardingPosition < to && passenger.alightingPosition > from;
}

export function CrewSeatsScreen({ detail, busy, loading, error, onBack, onReload, onAdd }: Props) {
  const palette = useSchedulePalette();
  const [studentCode, setStudentCode] = useState('');
  const [seatId, setSeatId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef<CrewWalkIn | null>(null);
  const { trip, operation, passengers } = detail;
  const seats = detail.seats ?? [];
  const currentStop = trip.stops.find(stop => stop.position === operation.currentStopPosition);
  const laterStops = trip.stops.filter(stop => currentStop && stop.position > currentStop.position);
  const destination = laterStops.find(stop => String(stop.tripStopId) === destinationId);
  const selectedSeat = seats.find(seat => String(seat.seatId) === seatId);
  const seatPassengers = passengers.filter(passenger => passenger.seatCode === selectedSeat?.seatCode);
  const canAdd = detail.canManagePassengers && operation.status === 'IN_PROGRESS'
    && trip.status === 'SCHEDULED' && Boolean(currentStop) && laterStops.length > 0;
  const code = studentCode.trim().toUpperCase();
  const validCode = /^[A-Z0-9][A-Z0-9-]{1,29}$/.test(code);
  const seatBlocked = Boolean(currentStop && destination
    && seatPassengers.some(passenger => blocksBoarding(passenger, currentStop.position, destination.position)));

  async function add() {
    if (busy || loading || !canAdd || !validCode || !currentStop || !destination || !selectedSeat || seatBlocked) return;
    setNotice('');
    const old = pending.current;
    const same = old && old.studentCode === code && old.seatId === selectedSeat.seatId
      && old.boardingTripStopId === currentStop.tripStopId && old.alightingTripStopId === destination.tripStopId;
    const input = same ? old : {
      studentCode: code,
      seatId: selectedSeat.seatId,
      boardingTripStopId: currentStop.tripStopId,
      alightingTripStopId: destination.tripStopId,
      idempotencyKey: 'walk-in-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    };
    pending.current = input;
    if (await onAdd(input)) {
      pending.current = null;
      setStudentCode('');
      setNotice('Đã ghi nhận ' + code + ' lên xe · Ghế ' + selectedSeat.seatCode);
    }
  }

  return <View style={[s.screen, { backgroundColor: palette.background }]}>
    <SubPageHeader title="Ghế theo chặng" onBack={() => { if (!busy) onBack(); }} />
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {currentStop && <Text style={[s.title, { color: palette.text }]}>Điểm hiện tại · {currentStop.name}</Text>}
      <ScheduleButton title="Tải lại ghế" secondary disabled={loading || busy} onPress={onReload} />
      {loading && <ActivityIndicator />}
      {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {!loading && !error && !seats.length && <Text style={s.error}>Chưa tải được danh sách ghế.</Text>}
      {notice && <Text accessibilityRole="alert" style={[s.meta, { color: palette.text }]}>{notice}</Text>}
      {canAdd && <ScheduleSelect label="Điểm trả khách tại bến" value={destinationId}
        options={laterStops.map(stop => ({ value: String(stop.tripStopId), label: stop.name }))}
        disabled={busy || loading} onChange={setDestinationId} />}
      <ScheduleSelect label="Ghế" value={seatId} disabled={busy || loading}
        options={seats.map(seat => {
          const blocked = currentStop && destination && passengers.some(passenger =>
            passenger.seatCode === seat.seatCode && blocksBoarding(passenger, currentStop.position, destination.position));
          const label = destination ? seat.seatCode + (blocked ? ' · Bận trên chặng' : ' · Trống trên chặng') : seat.seatCode;
          return { value: String(seat.seatId), label };
        })} onChange={setSeatId} />
      {selectedSeat && <View style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[s.title, { color: palette.text }]}>Ghế {selectedSeat.seatCode} · Các lượt đặt</Text>
        {seatPassengers.length === 0 && <Text style={[s.meta, { color: palette.muted }]}>Chưa có lượt đặt.</Text>}
        {seatPassengers.map(passenger => <View key={passenger.bookingId} style={s.row}>
          <Text style={[s.meta, { color: palette.text, flex: 1 }]}>{passenger.boardingStop} → {passenger.alightingStop}</Text>
          <Text style={[s.meta, { color: palette.muted }]}>
            {passenger.status === 'NO_SHOW' ? 'Đã trả ghế' : passenger.status === 'RESERVED' ? 'Đã đặt' : passengerLabels[passenger.status]}
          </Text>
        </View>)}
      </View>}
      {canAdd && <>
        <Text style={[s.label, { color: palette.text }]}>Mã số sinh viên</Text>
        <TextInput accessibilityLabel="Mã số sinh viên" autoCapitalize="characters" autoCorrect={false}
          editable={!busy} maxLength={30} value={studentCode} onChangeText={setStudentCode}
          style={[s.control, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.border }]} />
        {code && !validCode && <Text style={s.error}>Mã số sinh viên cần có 2–30 ký tự chữ, số hoặc dấu gạch ngang.</Text>}
        {seatBlocked && <Text style={s.error}>Ghế đang có người hoặc đã được đặt trên chặng này.</Text>}
        <ScheduleButton title={busy ? 'Đang ghi nhận…' : 'Ghi nhận lên xe'}
          disabled={busy || loading || !validCode || !destination || !selectedSeat || seatBlocked} onPress={() => void add()} />
      </>}
    </ScrollView>
  </View>;
}
