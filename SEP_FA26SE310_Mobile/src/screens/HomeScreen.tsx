import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TripTrackingPanel } from '../components/TripTrackingPanel';
import type { TravelBooking } from '../hooks/usePassengerTravel';
import { DashboardTile } from '../components/DashboardTile';
import { useAppContext } from '../context/AppContext';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';

interface Props {
  activeBooking?: TravelBooking;
  onOpenBookings: () => void;
  onOpenHistory: () => void;
  onOpenTripSearch: () => void;
  onOpenNotifications: () => void;
  onOpenWishlist: () => void;
  onOpenBookingPlans: () => void;
}

export function HomeScreen({ activeBooking, onOpenBookings, onOpenHistory, onOpenTripSearch, onOpenNotifications, onOpenWishlist, onOpenBookingPlans }: Props) {
  const { profile, isDarkMode, role, unreadNotificationCount } = useAppContext();

  return (
    <View style={[styles.screen, isDarkMode && { backgroundColor: darkPalette.background }]}>
      <View style={styles.profileHeader}>
        <View style={styles.headerIdentity}>
          <Image source={require('../assets/logo.png')} style={styles.avatar} resizeMode="contain" accessibilityLabel="FPT University logo" />
          <View style={styles.nameBlock}>
            <Text numberOfLines={1} style={styles.name}>{profile.name}</Text>
            <Text style={styles.school}>FPT University · {role === 'lecturer' ? 'Giảng viên' : 'Sinh viên'}</Text>
          </View>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={unreadNotificationCount > 0 ? 'Thông báo, ' + unreadNotificationCount + ' chưa đọc' : 'Thông báo'} onPress={onOpenNotifications} style={styles.notificationButton}>
          <Text style={styles.bell}>🔔</Text>
          {unreadNotificationCount > 0 ? <View style={styles.notificationDot} /> : null}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeBooking ? <TouchableOpacity accessibilityRole="button" onPress={onOpenBookings} style={[styles.activeTrip,isDarkMode&&{backgroundColor:darkPalette.surface,borderColor:darkPalette.border}]}>
          <Text style={[styles.activeTitle,isDarkMode&&{color:darkPalette.text}]}>Đang trên xe</Text>
          <Text style={[styles.activeDetails,isDarkMode&&{color:darkPalette.text}]}>{activeBooking.boardingStop} → {activeBooking.alightingStop} · Ghế {activeBooking.seatCode}</Text>
          <TripTrackingPanel bookingId={activeBooking.bookingId} phase={activeBooking.status}/>
        </TouchableOpacity> : null}

        <SectionHeading title="ĐẶT VÀ QUẢN LÝ CHỖ" />
        <View style={styles.tileGrid}>
          <DashboardTile title="Tìm chuyến xe" icon="⌕" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={onOpenTripSearch} />
          <DashboardTile title="Chỗ của tôi" icon="▣" iconColor="#E69600" iconBackground="#FFF1D9" onPress={onOpenBookings} />
          <DashboardTile title="Wishlist" icon="◷" iconColor="#7955D9" iconBackground="#EEE9FF" onPress={onOpenWishlist} />
          {role === 'lecturer' ? <DashboardTile title="Lịch dài hạn" icon="▦" iconColor="#1976B9" iconBackground="#E4F2FB" onPress={onOpenBookingPlans} /> : null}
          <DashboardTile title="Lịch sử" icon="✓" iconColor="#12A87B" iconBackground="#DDF8ED" onPress={onOpenHistory} />
        </View>

      </ScrollView>
    </View>
  );
}

function SectionHeading({ title }: { title: string }) {
  const { isDarkMode } = useAppContext();
  return <View style={styles.sectionHeading}><View style={styles.sectionMarker} /><Text style={[styles.sectionTitle, isDarkMode && { color: darkPalette.text }]}>{title}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F4F8' },
  profileHeader: { minHeight: 90, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12, backgroundColor: '#19324A', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: { width: 54, height: 54, borderRadius: 16, backgroundColor: colors.white },
  nameBlock: { flex: 1 }, name: { color: colors.white, fontSize: 17, fontWeight: '800' }, school: { color: '#B9C7D4', fontSize: 11, marginTop: 3 },
  notificationButton: { width: 42, height: 46, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  bell: { color: colors.white, fontSize: 24 }, notificationDot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#E53935', top: 9, right: 6, borderWidth: 1, borderColor: '#19324A' },
  content: { paddingHorizontal: 20, paddingTop: 19, paddingBottom: 28 },
  activeTrip: { backgroundColor: "#E7F3EC", borderWidth: 1, borderColor: "#B8DCCB", borderRadius: 14, padding: 14, marginBottom: 16 },
  activeTitle: { color: "#19583E", fontSize: 16, fontWeight: "800", marginBottom: 6 },
  activeDetails: { color: "#24384B", fontSize: 13, fontWeight: "600" },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 13, gap: 9 }, sectionMarker: { width: 5, height: 25, backgroundColor: '#E99A0C', borderRadius: 3 }, sectionTitle: { color: '#24384B', fontSize: 13, fontWeight: '800', letterSpacing: 0.3 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 13, marginBottom: 19 },
});
