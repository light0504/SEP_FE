import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppContext } from '../context/AppContext';
import { LoginScreen } from '../screens/LoginScreen';
import { PasswordLoginScreen } from '../screens/PasswordLoginScreen';
import { cancelTripReminders } from '../hooks/useTripReminders';
import { CrewHomeScreen } from '../screens/CrewHomeScreen';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';

export function AppNavigator() {
  const { isAuthenticated, isSessionReady, isDarkMode, signInWithGoogle, signInWithPassword } = useAppContext();
  const [passwordLogin, setPasswordLogin] = useState(false);
  useEffect(()=>{if(isSessionReady&&!isAuthenticated)void cancelTripReminders().catch(()=>undefined);},[isSessionReady,isAuthenticated]);
  useEffect(() => {
    if (!isAuthenticated || !isSessionReady) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => subscription.remove();
  }, [isAuthenticated, isSessionReady]);
  if (!isSessionReady) return <SafeAreaView style={styles.safe}><View style={styles.loading}><ActivityIndicator /></View></SafeAreaView>;
  return <SafeAreaView style={[styles.safe, isDarkMode && { backgroundColor: darkPalette.background }]}>
    {isAuthenticated ? <CrewHomeScreen /> : passwordLogin
      ? <PasswordLoginScreen onBack={() => setPasswordLogin(false)} onSubmit={signInWithPassword} />
      : <LoginScreen onSignIn={signInWithGoogle} onPasswordLogin={() => setPasswordLogin(true)} />}
  </SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.canvas }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
