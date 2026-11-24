import { SemesterFilter } from '../components/SemesterFilter';
import React from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SubPageHeader } from '../components/SubPageHeader';
import { ScheduleButton, scheduleStyles as styles, useSchedulePalette } from '../components/ScheduleControls';
import { useWishlists } from '../hooks/useWishlists';
import { useAppContext } from '../context/AppContext';
import { useTodayDate } from '../hooks/useTodayDate';
import { formatCalendarDate } from '../utils/calendarDate';

export function WishlistScreen({ onBack, onFindTrips }: { onBack: () => void; onFindTrips: () => void }) {
  const palette = useSchedulePalette(); const { authSession } = useAppContext(); const today = useTodayDate();
  const wishlists = useWishlists();
  const labels = { ACTIVE: 'Đang chờ', CANCELLED: 'Đã rút', FULFILLED: 'Đã có chỗ' };
  return <View style={[styles.screen, { backgroundColor: palette.background }]}><SubPageHeader title="Wishlist" onBack={onBack} />
    <ScrollView contentContainerStyle={styles.content}><SemesterFilter disabled={wishlists.busy}/>
      {!authSession ? <Text style={[styles.meta, { color: palette.muted }]}>Đăng nhập bằng tài khoản để dùng wishlist.</Text> : <>
        <ScheduleButton title="Tải lại" secondary disabled={wishlists.loading || wishlists.busy} onPress={wishlists.reload} />
        {wishlists.loading ? <ActivityIndicator /> : null}
        {wishlists.error ? <Text accessibilityRole="alert" style={styles.error}>{wishlists.error}</Text> : null}
        {!wishlists.loading && !wishlists.error && !wishlists.items.length ? <Text style={[styles.meta, { color: palette.muted }]}>Chưa có wishlist.</Text> : null}
        {wishlists.items.map(item => <View key={item.wishlistId} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.title, { color: palette.text }]}>{item.boardingStop} → {item.alightingStop}</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>{item.routeName}</Text>
          <Text style={[styles.meta, { color: palette.text }]}>{formatCalendarDate(item.date)} · Slot {item.slot}</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>{item.status === 'ACTIVE' && item.date < today ? 'Đã qua ngày' : labels[item.status]}</Text>
          {item.status === 'ACTIVE' ? <ScheduleButton title="Rút wishlist" secondary disabled={wishlists.busy} onPress={() => { void wishlists.cancel(item.wishlistId); }} /> : null}
        </View>)}
      </>}
      <ScheduleButton title="Tìm chuyến" onPress={onFindTrips} />
    </ScrollView>
  </View>;
}
