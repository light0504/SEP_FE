import { PassengerHistoryScreen } from './PassengerHistoryScreen';
import { SemesterFilter } from '../components/SemesterFilter';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppHeader } from '../components/AppHeader';
import { PrimaryButton } from '../components/PrimaryButton';
import { TripCard } from '../components/TripCard';
import { BookingCard } from '../components/BookingCard';
import { LIST_PAGE_SIZE, ListPagination } from '../components/ListPagination';
import { BookingQrScreen } from './BookingQrScreen';
import { BookingDriverScannerScreen } from './BookingDriverScannerScreen';
import type { StudentBooking } from '../types/studentBookings';
import { useMyBookings } from '../hooks/useMyBookings';
import { useAppContext } from '../context/AppContext';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';

interface Props { onFindTrips: () => void }

export function BookingsScreen({ onFindTrips }: Props) {
  const { authSession } = useAppContext();
  return authSession ? <LiveBookingsScreen onFindTrips={onFindTrips} /> : <DemoBookingsScreen onFindTrips={onFindTrips} />;
}

function LiveBookingsScreen({ onFindTrips }: Props) {
  const { isDarkMode, apiPut, semesterId } = useAppContext();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const { bookings: allBookings, loading, error, reload } = useMyBookings();
  const [history,setHistory]=useState(false);
  const bookings=allBookings.filter(item=>item.status==='RESERVED'&&(!!item.departureAt&&Date.parse(item.departureAt+'+07:00')>Date.now()||item.executionStatus==='IN_PROGRESS')||item.status==='CHECKED_IN'&&!item.alightedAt&&item.executionStatus!=='COMPLETED');
  const totalPages = Math.ceil(bookings.length / LIST_PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const visibleBookings = bookings.slice(currentPage * LIST_PAGE_SIZE, (currentPage + 1) * LIST_PAGE_SIZE);
  useEffect(() => { setPage(0); scrollRef.current?.scrollTo({ y: 0, animated: false }); }, [semesterId]);
  useEffect(() => { if (!loading && !error) setPage(currentPage); }, [loading, error, currentPage]);
  const changePage = (next: number) => { setPage(next); scrollRef.current?.scrollTo({ y: 0, animated: true }); };
  const [qrBooking,setQrBooking]=useState<StudentBooking|null>(null);
  const [scanningDriver,setScanningDriver]=useState(false);
  const [cancelling, setCancelling] = useState(false);
  const cancellingRef = useRef(false);
  const confirmCancel = (id: number) => Alert.alert('Hủy đặt chỗ?', 'Ghế sẽ được trả lại.', [
    { text: 'Giữ chỗ', style: 'cancel' },
    { text: 'Hủy đặt chỗ', style: 'destructive', onPress: () => {
      if (cancellingRef.current) return;
      cancellingRef.current = true; setCancelling(true);
      void apiPut(`/student/bookings/${id}/cancel`, {}).then(reload)
        .catch(reason => Alert.alert('Không thể hủy', reason instanceof Error ? reason.message : 'Vui lòng thử lại.'))
        .finally(() => { cancellingRef.current = false; setCancelling(false); });
    } },
  ]);


  if(history)return <PassengerHistoryScreen onBack={()=>{setHistory(false);reload();}}/>;
  if(qrBooking&&scanningDriver)return <BookingDriverScannerScreen booking={qrBooking} onBack={()=>setScanningDriver(false)} onDone={()=>{setScanningDriver(false);setQrBooking(null);reload();}}/>;
  if(qrBooking) return <BookingQrScreen booking={qrBooking} onScanDriver={()=>setScanningDriver(true)} onBack={()=>{setScanningDriver(false);setQrBooking(null);reload();}}/>;

  return <ScrollView ref={scrollRef} style={isDarkMode && { backgroundColor: darkPalette.background }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}
    refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.green} colors={[colors.green]} />}>
    <AppHeader title="Chỗ của tôi" /><TouchableOpacity accessibilityRole="button" disabled={cancelling} onPress={()=>setHistory(true)} style={styles.reloadButton}><Text style={styles.reloadText}>Lịch sử ›</Text></TouchableOpacity><SemesterFilter disabled={cancelling}/>
    <View style={styles.listHeading}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: loading }} disabled={loading} onPress={reload} style={[styles.reloadButton, loading && styles.reloadDisabled]}><Text style={styles.reloadText}>↻ Tải lại</Text></TouchableOpacity>
    </View>
    {!loading && !error ? <View style={styles.summary}>
      <Text style={styles.number}>{bookings.length.toString().padStart(2, '0')}</Text>
      <View><Text style={styles.summaryTitle}>Chỗ đã đặt sắp tới</Text></View>
    </View> : null}
    {loading ? <View accessibilityRole="progressbar" accessibilityLabel="Đang tải danh sách đặt chỗ" style={[styles.empty, isDarkMode && { backgroundColor: darkPalette.surface }]}>
      <ActivityIndicator size="large" color={colors.green} /><Text style={[styles.loadingText, isDarkMode && { color: darkPalette.muted }]}>Đang tải danh sách đặt chỗ…</Text>
    </View> : error ? <View style={[styles.empty, isDarkMode && { backgroundColor: darkPalette.surface }]}>
      <Text accessibilityRole="alert" style={[styles.emptyCopy, isDarkMode && { color: darkPalette.muted }]}>{error}</Text><PrimaryButton title="Thử lại" onPress={reload} />
    </View> : bookings.length === 0 ? <View style={[styles.empty, isDarkMode && { backgroundColor: darkPalette.surface }]}>
      <Text style={styles.emptyIcon}>⌁</Text><Text style={[styles.emptyTitle, isDarkMode && { color: darkPalette.text }]}>Chưa có đặt chỗ nào</Text>
      <PrimaryButton title="Tìm chuyến xe" onPress={onFindTrips} />
    </View> : visibleBookings.map(booking => <BookingCard key={booking.bookingId} booking={booking} busy={cancelling} onOpenQr={()=>{setScanningDriver(false);setQrBooking(booking);}}
      onCancel={booking.status === 'RESERVED' && (!booking.departureAt || new Date(`${booking.departureAt}+07:00`).getTime() > Date.now()) ? () => confirmCancel(booking.bookingId) : undefined} />)}
    {!loading && !error && bookings.length > 0 ? <ListPagination page={currentPage}
      totalElements={bookings.length} totalPages={totalPages} disabled={cancelling}
      onPageChange={changePage} /> : null}
  </ScrollView>;
}

function DemoBookingsScreen({ onFindTrips }: Props) {
  const { trips, cancel, checkInTrip, isDarkMode } = useAppContext();
  const myTrips = trips.filter((trip) => trip.status);

  const confirmCancel = (tripId: string) => Alert.alert('Hủy đặt chỗ?', undefined, [
    { text: 'Giữ chỗ', style: 'cancel' },
    { text: 'Hủy chỗ', style: 'destructive', onPress: () => cancel(tripId) },
  ]);

  const handleCheckIn = (tripId: string) => {
    checkInTrip(tripId);
    Alert.alert('Check-in thành công');
  };

  return (
    <ScrollView style={isDarkMode && { backgroundColor: darkPalette.background }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <AppHeader title="Chỗ của tôi" />
      <View style={styles.summary}><Text style={styles.number}>{myTrips.length.toString().padStart(2, '0')}</Text><Text style={styles.summaryTitle}>Đã đăng ký</Text></View>
      {myTrips.length === 0 ? (
        <View style={[styles.empty, isDarkMode && { backgroundColor: darkPalette.surface }]}><Text style={styles.emptyIcon}>⌁</Text><Text style={[styles.emptyTitle, isDarkMode && { color: darkPalette.text }]}>Chưa có chuyến xe nào</Text><PrimaryButton title="Tìm chuyến xe" onPress={onFindTrips} /></View>
      ) : myTrips.map((trip) => (
        <View key={trip.id}>
          <TripCard trip={trip} action={() => trip.status === 'booked' ? handleCheckIn(trip.id) : undefined} actionLabel={trip.status === 'waitlist' ? 'Đang chờ' : trip.status === 'boarded' ? 'Đã check-in ✓' : 'Check-in'} />
          {trip.status === 'booked' || trip.status === 'waitlist' ? <TouchableOpacity onPress={() => confirmCancel(trip.id)} style={styles.cancelLink}><Text style={styles.cancelText}>Hủy đăng ký</Text></TouchableOpacity> : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 30 },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 14 }, reloadButton: { paddingVertical: 10, paddingHorizontal: 6 }, reloadText: { color: colors.green, fontSize: 12, fontWeight: '700' }, reloadDisabled: { opacity: 0.5 }, loadingText: { color: colors.muted, fontSize: 12, marginTop: 16 },
  summary: { padding: 18, backgroundColor: colors.green, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  number: { color: '#F4CC78', fontSize: 34, fontWeight: '900' }, summaryTitle: { color: colors.white, fontSize: 14, fontWeight: '800' }, caption: { color: '#D0E1D6', fontSize: 10, marginTop: 4 },
  empty: { minHeight: 270, borderRadius: 20, backgroundColor: colors.white, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 43, color: '#B8C9BF', marginBottom: 10 }, emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.ink, marginBottom: 16 }, emptyCopy: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 7, marginBottom: 18 },
  cancelLink: { marginTop: -5, marginBottom: 14, alignSelf: 'flex-end', paddingHorizontal: 5 }, cancelText: { color: colors.red, fontSize: 11, fontWeight: '700' },
});
