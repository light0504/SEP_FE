import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { CrewSheet } from './CrewSheet';
import { ScheduleButton, scheduleStyles as s, useSchedulePalette } from './ScheduleControls';
import { passengerLabels, type CrewPassenger } from '../types/crew';

export function CrewPassengerSheet({ passenger, busy, canCheckIn, canCheckOut, canMarkAbsent, absenceAvailableAt, onAction, onClose }: {
  passenger: CrewPassenger; busy: boolean; canCheckIn: boolean; canCheckOut: boolean;
  canMarkAbsent: boolean; absenceAvailableAt?: string; onAction: (action: string) => void; onClose: () => void;
}) {
  const palette = useSchedulePalette();
  return <CrewSheet title={passenger.fullName} busy={busy} onClose={onClose}>
    <View style={s.row}>
      <Text style={[s.title, { color: palette.text }]}>Ghế {passenger.seatCode}</Text>
      <Text style={[s.meta, { color: palette.muted }]}>{passengerLabels[passenger.status] || passenger.status}</Text>
    </View>
    <Text style={[s.meta, { color: palette.text }]}>{passenger.boardingStop} → {passenger.alightingStop}</Text>
    {passenger.email ? <Text selectable style={[s.meta, { color: palette.muted }]}>{passenger.email}</Text> : null}
    {passenger.studentCode ? <Text style={[s.meta, { color: palette.muted }]}>MSSV: {passenger.studentCode}</Text> : null}
    {canCheckIn ? <ScheduleButton title={busy ? 'Đang lưu…' : 'Xác nhận lên xe'} disabled={busy} onPress={() => onAction('CHECK_IN')} /> : null}
    {canCheckOut ? <ScheduleButton title={busy ? 'Đang lưu…' : 'Xác nhận xuống xe'} disabled={busy} onPress={() => onAction('CHECK_OUT')} /> : null}
    {canCheckIn && canMarkAbsent ? <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => onAction('NO_SHOW')}
      style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#B74C4C', fontWeight: '700' }}>Không lên xe</Text>
    </TouchableOpacity> : null}
    {canCheckIn && !canMarkAbsent && absenceAvailableAt ? <Text style={[s.meta, { color: palette.muted }]}>Ghi nhận vắng từ {absenceAvailableAt}.</Text> : null}
  </CrewSheet>;
}
