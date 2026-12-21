import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { CrewSheet } from './CrewSheet';
import { useSchedulePalette } from './ScheduleControls';

export function CrewTripMenu({ onClose, onReload, onSeats, onReport, onWalkIn, onGps }: {
  onGps?: () => void; onClose: () => void; onReload: () => void; onSeats?: () => void; onReport?: () => void; onWalkIn?: () => void;
}) {
  const palette = useSchedulePalette();
  const items = [
    ...(onGps ? [{ label: 'GPS chuyến xe', action: onGps }] : []),
    ...(onWalkIn ? [{ label: 'Thêm khách vãng lai', action: onWalkIn }] : []),
    ...(onSeats ? [{ label: 'Ghế theo chặng', action: onSeats }] : []),
    ...(onReport ? [{ label: 'Báo cáo sự cố', action: onReport }] : []),
    { label: 'Tải lại', action: onReload },
  ];
  return <CrewSheet title="Tùy chọn chuyến" onClose={onClose}>
    {items.map(item => <TouchableOpacity key={item.label} accessibilityRole="button" onPress={() => { onClose(); item.action(); }} style={[styles.item, { borderBottomColor: palette.border }]}>
      <Text style={{ color: palette.text, fontSize: 15 }}>{item.label}</Text>
      <Text style={{ color: palette.muted }}>›</Text>
    </TouchableOpacity>)}
  </CrewSheet>;
}
const styles = StyleSheet.create({
  item: { minHeight: 52, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
});
