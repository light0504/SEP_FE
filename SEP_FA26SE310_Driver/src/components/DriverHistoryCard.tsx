import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, scheduleStyles as styles, useSchedulePalette } from './ScheduleControls';
import { formatCalendarDate } from '../utils/calendarDate';
import { formatBookingTimestamp } from '../utils/bookingPresentation';

export interface DriverHistoryItem {
  tripId: number;
  tripCode: string;
  routeName: string;
  date: string;
  time: string;
  vehicle: string;
  usageStatus: string;
  startedAt: string | null;
  completedAt: string | null;
}

const labels: Record<string, string> = {
  COMPLETED: 'Đã hoàn thành', IN_PROGRESS: 'Đang thực hiện', CANCELLED: 'Đã hủy', NOT_OPERATED: 'Chưa thực hiện',
};

export function DriverHistoryCard({ item, onView, onReport }: { item: DriverHistoryItem; onView: () => void; onReport: () => void }) {
  const palette = useSchedulePalette();
  const [expanded, setExpanded] = useState(false);
  return <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <Text style={[styles.title, { color: palette.text }]}>{item.routeName}</Text>
    <Text style={[styles.meta, { color: palette.muted }]}>{formatCalendarDate(item.date)} · {item.time.slice(0, 5)}</Text>
    <Text style={[styles.meta, { color: palette.text }]}>{labels[item.usageStatus] || item.usageStatus}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }}
      accessibilityLabel={(expanded ? 'Thu gọn' : 'Xem chi tiết') + ' chuyến ' + item.tripCode}
      onPress={() => setExpanded(value => !value)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 }}>
      <Text style={{ color: palette.text, fontWeight: '700' }}>{expanded ? 'Thu gọn ⌃' : 'Chi tiết ⌄'}</Text>
    </TouchableOpacity>
    {expanded ? <>
      <Text selectable style={[styles.meta, { color: palette.muted }]}>{item.tripCode}</Text>
      <Text style={[styles.meta, { color: palette.text }]}>Xe: {item.vehicle}</Text>
      {item.startedAt ? <Text style={[styles.meta, { color: palette.muted }]}>Bắt đầu: {formatBookingTimestamp(item.startedAt)}</Text> : null}
      {item.completedAt ? <Text style={[styles.meta, { color: palette.muted }]}>Kết thúc: {formatBookingTimestamp(item.completedAt)}</Text> : null}
      <ScheduleButton title="Xem chuyến" secondary onPress={onView} />
      <ScheduleButton title="Báo cáo sự cố" onPress={onReport} />
    </> : null}
  </View>;
}
