import {TripTrackingPanel} from './TripTrackingPanel';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';
import type { StudentBooking } from '../types/studentBookings';
import { bookingStatusLabel, formatBookingTimestamp } from '../utils/bookingPresentation';

export function BookingCard({ booking, onCancel, onOpenQr, onFeedback, busy = false }: { booking: StudentBooking; onCancel?: () => void; onOpenQr?: () => void; onFeedback?:()=>void; busy?: boolean }) {
  const { isDarkMode } = useAppContext();
  const [expanded, setExpanded] = useState(false);
  const [tracking,setTracking]=useState(false);
  const palette = isDarkMode ? darkPalette : null;
  const cancelled = booking.status === 'CANCELLED';
  const status = booking.usageStatus === 'TRAVELLED' ? 'Đã đi'
    : booking.usageStatus === 'UNUSED' ? 'Không sử dụng'
    : ['TRIP_CANCELLED','TRIP_EXPIRED'].includes(booking.cancellationReason??'') ? 'Chuyến đã hủy'
    : booking.cancellationReason === 'NO_SHOW' ? 'Vắng mặt'
    : booking.alightedAt ? 'Đã xuống xe' : bookingStatusLabel(booking.status);

  return <View style={[styles.card, palette && { backgroundColor: palette.surface, borderColor: palette.border }]}>
    <View style={styles.row}>
      <Text style={[styles.eyebrow, palette && { color: palette.muted }]}>ĐẶT CHỖ</Text>
      <View style={[styles.status, cancelled && styles.cancelledStatus, palette && !cancelled && { backgroundColor: palette.input }]}>
        <Text style={[styles.statusText, cancelled && styles.cancelText, palette && !cancelled && { color: palette.text }]}>{status}</Text>
      </View>
    </View>
    <Text style={[styles.route, palette && { color: palette.text }]}>{booking.boardingStop} → {booking.alightingStop}</Text>
    <View style={styles.row}>
      <Text style={[styles.meta, styles.grow, palette && { color: palette.muted }]}>{booking.departureAt ? formatBookingTimestamp(booking.departureAt) : 'Chưa có giờ đón'}</Text>
      <Text style={[styles.seat, palette && { color: palette.text }]}>Ghế {booking.seatCode}</Text>
    </View>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={(expanded ? 'Thu gọn' : 'Xem chi tiết') + ' đặt chỗ ghế ' + booking.seatCode + ', ' + booking.boardingStop + ' đến ' + booking.alightingStop}
      accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.toggle}>
      <Text style={styles.toggleText}>{expanded ? 'Thu gọn ⌃' : 'Chi tiết ⌄'}</Text>
    </TouchableOpacity>
    {expanded ? <View style={[styles.details, palette && { borderTopColor: palette.border }]}>
      {!cancelled&&!booking.alightedAt&&['RESERVED','CHECKED_IN'].includes(booking.status)?<><TouchableOpacity accessibilityRole="button" onPress={()=>setTracking(v=>!v)}><Text style={styles.toggleText}>{tracking?'Ẩn vị trí xe':'Vị trí xe'}</Text></TouchableOpacity>{tracking?<TripTrackingPanel tripId={booking.tripId}/>:null}</>:null}
      {booking.semesterName ? <Detail label="Học kỳ" value={booking.semesterName} isDarkMode={isDarkMode} /> : null}
      {['TRIP_CANCELLED','TRIP_EXPIRED'].includes(booking.cancellationReason??'') && booking.cancellationNote ? <Text style={styles.cancelText}>{booking.cancellationNote}</Text> : null}
      <Detail label="Đặt lúc" value={formatBookingTimestamp(booking.reservedAt)} isDarkMode={isDarkMode} />
      {booking.checkedInAt ? <Detail label="Lúc xác nhận lên xe" value={formatBookingTimestamp(booking.checkedInAt)} isDarkMode={isDarkMode} /> : null}
      {booking.alightedAt ? <Detail label="Xuống xe lúc" value={formatBookingTimestamp(booking.alightedAt)} isDarkMode={isDarkMode} /> : null}
      {booking.cancelledAt ? <Detail label={booking.cancellationReason === 'NO_SHOW' ? 'Vắng mặt lúc' : 'Hủy lúc'} value={formatBookingTimestamp(booking.cancelledAt)} isDarkMode={isDarkMode} /> : null}
      {onCancel ? <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onCancel} style={styles.action}>
        <Text style={styles.cancelText}>{busy ? 'Đang xử lý…' : 'Hủy đặt chỗ'}</Text>
      </TouchableOpacity> : null}
    </View> : null}
    {onFeedback&&expanded?<TouchableOpacity accessibilityRole="button" onPress={onFeedback} style={styles.action}><Text style={styles.toggleText}>Đánh giá chuyến xe</Text></TouchableOpacity>:null}
    {onOpenQr && booking.status === 'RESERVED' ? <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onOpenQr} style={styles.action}>
      <Text style={styles.toggleText}>Mở QR lên xe</Text>
    </TouchableOpacity> : null}
  </View>;
}

function Detail({ label, value, isDarkMode }: { label: string; value: string; isDarkMode: boolean }) {
  return <View style={[styles.row, styles.detailRow]}>
    <Text style={[styles.meta, isDarkMode && { color: darkPalette.muted }]}>{label}</Text>
    <Text selectable style={[styles.detailValue, isDarkMode && { color: darkPalette.text }]}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  eyebrow: { color: colors.muted, fontSize: 10, fontWeight: '700', flexShrink: 1 },
  status: { maxWidth: '60%', backgroundColor: '#EEF2F5', borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10 },
  statusText: { color: '#526579', fontSize: 11, fontWeight: '700' },
  cancelledStatus: { backgroundColor: '#FCE8E7' },
  route: { color: colors.ink, fontSize: 14, lineHeight: 22, fontWeight: '700', marginVertical: 12 },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 19 },
  grow: { flex: 1 },
  seat: { color: colors.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  toggle: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 },
  toggleText: { color: colors.green, fontSize: 13, fontWeight: '700' },
  details: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  detailRow: { alignItems: 'flex-start', marginBottom: 8 },
  detailValue: { flex: 1, textAlign: 'right', color: colors.ink, fontSize: 12, lineHeight: 19 },
  code: { color: colors.muted, fontSize: 11, lineHeight: 18, marginTop: 6 },
  action: { minHeight: 44, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#B74C4C', fontSize: 12, fontWeight: '700' },
});
