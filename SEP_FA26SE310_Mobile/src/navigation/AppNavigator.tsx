import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabBar } from '../components/BottomTabBar';
import { useAppContext } from '../context/AppContext';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';
import { TabKey } from '../types';
import { BookingsScreen } from '../screens/BookingsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { TripSearchScreen } from '../screens/TripSearchScreen';
import { PasswordLoginScreen } from '../screens/PasswordLoginScreen';
import { BookingPlansScreen } from '../screens/BookingPlansScreen';
import { WishlistScreen } from '../screens/WishlistScreen';

type AppRoute = TabKey | 'trip-search' | 'notifications' | 'booking-plans' | 'wishlist';
type LoginRoute = 'methods' | 'password';

export function AppNavigator() {
  const { isAuthenticated, isSessionReady, signInWithGoogle, signInWithPassword, isDarkMode } = useAppContext();
  const [route, setRoute] = useState<AppRoute>('home');
  const [loginRoute, setLoginRoute] = useState<LoginRoute>('methods');

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isSessionReady || !isAuthenticated) return false;
      if (route !== 'home') {
        setRoute('home');
        return true;
      }
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, [isAuthenticated, isSessionReady, route]);

  if (!isSessionReady) return <SafeAreaView style={styles.safe}><View style={styles.loading}><ActivityIndicator /></View></SafeAreaView>;

  if (!isAuthenticated) return (
    <SafeAreaView style={styles.safe}>
      {loginRoute === 'methods'
        ? <LoginScreen onSignIn={signInWithGoogle} onPasswordLogin={() => setLoginRoute('password')} />
        : <PasswordLoginScreen onBack={() => setLoginRoute('methods')} onSubmit={async (username, password) => { await signInWithPassword(username, password); setRoute('home'); }} />}
    </SafeAreaView>
  );

  const subPage = route === 'trip-search' || route === 'notifications' || route === 'booking-plans' || route === 'wishlist';
  const tabRoute: TabKey = subPage ? 'home' : route as TabKey;
  return (
    <SafeAreaView style={[styles.safe, isDarkMode && { backgroundColor: darkPalette.background }]}>
      {route === 'home' ? <HomeScreen onOpenBookings={() => setRoute('bookings')} onOpenTripSearch={() => setRoute('trip-search')} onOpenNotifications={() => setRoute('notifications')} onOpenWishlist={() => setRoute('wishlist')} onOpenBookingPlans={() => setRoute('booking-plans')} /> : null}
      {route === 'bookings' ? <BookingsScreen onFindTrips={() => setRoute('trip-search')} /> : null}
      {route === 'profile' ? <ProfileScreen /> : null}
      {route === 'trip-search' ? <TripSearchScreen onBack={() => setRoute('home')} /> : null}
      {route === 'notifications' ? <NotificationsScreen onBack={() => setRoute('home')} /> : null}
      {route === 'booking-plans' ? <BookingPlansScreen onBack={() => setRoute('home')} /> : null}
      {route === 'wishlist' ? <WishlistScreen onBack={() => setRoute('home')} /> : null}
      {!subPage ? <BottomTabBar activeTab={tabRoute} onChange={setRoute} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.canvas }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
