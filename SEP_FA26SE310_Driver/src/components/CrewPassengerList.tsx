import React, { useEffect, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, useSchedulePalette, scheduleStyles as s } from './ScheduleControls';
import { isCrewAtStop, passengerLabels, type CrewDetail, type CrewPassenger } from '../types/crew';

interface Props {
  detail: CrewDetail;
  busy: boolean;
  serverClockOffset: number;
  initialStatus?: string;
  initialStop?: string;
  onMark: (bookingId: number, action: string) => void;
}

export function CrewPassengerList({ detail, busy, serverClockOffset, initialStatus = 'all', initialStop = 'all', onMark }: Props) {
  const palette = useSchedulePalette();
  const [query, setQuery] = useState('');
  const [stop, setStop] = useState(initialStop);
  const [status, setStatus] = useState(initialStatus);
  const [releaseReady, setReleaseReady] = useState(false);
  const { passengers, operation, trip } = detail;
  const canMark = detail.canManagePassengers && isCrewAtStop(detail);
  const currentStop = trip.stops.find(item => item.position === operation.currentStopPosition);
  const cutoff = currentStop?.arrivalAt;

  useEffect(() => {
    setReleaseReady(false);
    if (!canMark || !cutoff) return;
    const serverNow = Date.now() + serverClockOffset;
    const remaining = Date.parse(cutoff + '+07:00') - serverNow;
    if (!Number.isFinite(remaining)) return;
    if (remaining <= 0) {
      setReleaseReady(true);
      return;
    }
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
  const markAbsent = (passenger: CrewPassenger) => {
    Alert.alert('Không lên xe?',
      passenger.fullName + ' · Ghế ' + passenger.seatCode + '\nTrả ghế ' + passenger.boardingStop + ' → ' + passenger.alightingStop, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Không lên xe', style: 'destructive', onPress: () => onMark(passenger.bookingId, 'NO_SHOW') },
      ]);
  };

  return <>
    <TextInput accessibilityLabel="Tìm hành khách" placeholder="Tên, MSSV, email, ghế hoặc mã đặt chỗ"
      placeholderTextColor={palette.muted} value={query} onChangeText={setQuery}
      style={[s.control, { color: palette.text, backgroundColor: palette.surface, borderColor: palette.border }]} />
    <ScheduleSelect label="Điểm đón / trả" value={stop}
      options={[{ value: 'all', label: 'Tất cả' }, ...trip.stops.map(item => ({ value: String(item.position), label: item.name }))]}
      onChange={setStop} />
    <ScheduleSelect label="Trạng thái" value={status}
      options={[{ value: 'all', label: 'Tất cả' }, ...Object.entries(passengerLabels).map(([value, label]) => ({ value, label }))]}
      onChange={setStatus} />
    <Text style={[s.meta, { color: palette.muted }]}>
      {rows.length} hành khách · {passengers.filter(item => item.status === 'CHECKED_IN').length} đang trên xe · {passengers.filter(item => item.status === 'NO_SHOW').length} không lên xe
    </Text>
    {!detail.canManagePassengers && <Text style={[s.meta, { color: palette.muted }]}>Chỉ nhân sự được phân công được điểm danh.</Text>}
    {!rows.length && <Text style={[s.meta, { color: palette.muted }]}>Không có hành khách.</Text>}
    {rows.map(passenger => {
      const atPickup = canMark && passenger.status === 'RESERVED' && passenger.boardingPosition === operation.currentStopPosition;
      const atDropoff = canMark && passenger.status === 'CHECKED_IN' && passenger.alightingPosition === operation.currentStopPosition;
      return <View key={passenger.bookingId} style={[s.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={s.row}>
          <Text style={[s.title, { color: palette.text }]}>{passenger.fullName}</Text>
          <Text style={[s.title, { color: palette.text }]}>{passenger.seatCode}</Text>
        </View>
        {passenger.email && <Text selectable style={[s.meta, { color: palette.muted }]}>{passenger.email}</Text>}
        <Text style={[s.meta, { color: palette.text }]}>{passenger.boardingStop} → {passenger.alightingStop}</Text>
        <Text style={[s.meta, { color: palette.muted }]}>
          {passengerLabels[passenger.status] || passenger.status}
          {passenger.status === 'NO_SHOW' ? ' · Đã trả ghế' : ''}
          {passenger.studentCode ? ' · Khách tại bến' : ''}
        </Text>
        {atPickup && <>
          <ScheduleButton title="Đã lên xe" disabled={busy} onPress={() => onMark(passenger.bookingId, 'CHECK_IN')} />
          <ScheduleButton title={releaseReady ? 'Không lên xe' : 'Không lên xe từ ' + cutoff?.slice(11, 16)}
            secondary disabled={busy || !releaseReady} onPress={() => markAbsent(passenger)} />
        </>}
        {atDropoff && <ScheduleButton title="Đã xuống xe" disabled={busy} onPress={() => onMark(passenger.bookingId, 'CHECK_OUT')} />}
      </View>;
    })}
  </>;
}
