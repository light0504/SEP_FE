import React, { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppContext } from '../context/AppContext';
import { LoginScreen } from '../screens/LoginScreen';
import { PasswordLoginScreen } from '../screens/PasswordLoginScreen';
import { CrewHomeScreen } from '../screens/CrewHomeScreen';
import { colors } from '../theme/colors';
import { darkPalette } from '../theme/darkPalette';

export function AppNavigator() {
  const { isAuthenticated, isDarkMode, signInWithPassword } = useAppContext();
  const [passwordLogin, setPasswordLogin] = useState(false);
  return <SafeAreaView style={[styles.safe, isDarkMode && { backgroundColor: darkPalette.background }]}>
    {isAuthenticated ? <CrewHomeScreen /> : passwordLogin
      ? <PasswordLoginScreen onBack={() => setPasswordLogin(false)} onSubmit={signInWithPassword} />
      : <LoginScreen onSignIn={() => Alert.alert('Google chưa khả dụng.')} onPasswordLogin={() => setPasswordLogin(true)} />}
  </SafeAreaView>;
}
const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.canvas } });
