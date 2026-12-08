import { Platform } from 'react-native';
import Constants from 'expo-constants';

export async function prepareGoogleSignIn(): Promise<void> {}

export async function getGoogleToken(): Promise<string | null> {
  if (Constants.appOwnership === 'expo') throw new Error('Đăng nhập Google cần bản cài đặt ứng dụng, không dùng Expo Go.');
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId) throw new Error('Chưa cấu hình Google Client ID.');
  if (Platform.OS === 'ios' && !iosClientId) throw new Error('Chưa cấu hình Google Client ID cho iOS.');
  const { GoogleSignin, isErrorWithCode, statusCodes } = await import('@react-native-google-signin/google-signin');
  try {
    GoogleSignin.configure({ webClientId, ...(iosClientId ? { iosClientId } : {}) });
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') return null;
    if (!response.data.idToken) throw new Error('Không lấy được token Google.');
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Cần cập nhật Google Play Services.');
      if (error.code === 'DEVELOPER_ERROR' || error.code === '10') throw new Error('Cấu hình Google chưa khớp ứng dụng hoặc chứng chỉ ký.');
    }
    throw error;
  }
}
