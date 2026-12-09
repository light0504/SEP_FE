import { Platform, TurboModuleRegistry } from 'react-native';
import Constants from 'expo-constants';

export async function prepareGoogleSignIn(): Promise<void> {}

export async function getGoogleAccessToken(): Promise<string | null> {
  if (Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient') throw new Error('Đăng nhập Google cần bản cài đặt ứng dụng, không dùng Expo Go.');
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (!webClientId) throw new Error('Chưa cấu hình Google Client ID.');
  if (Platform.OS === 'ios' && !iosClientId) throw new Error('Chưa cấu hình Google Client ID cho iOS.');
  // Check without importing the SDK: its entry point immediately requires this native module.
  if (!TurboModuleRegistry.get('RNGoogleSignin')) {
    throw new Error('Bản ứng dụng này chưa hỗ trợ đăng nhập Google. Vui lòng cài bản mới.');
  }
  let sdk: typeof import('@react-native-google-signin/google-signin') | undefined;
  try {
    sdk = await import('@react-native-google-signin/google-signin');
    const { GoogleSignin } = sdk;
    GoogleSignin.configure({ webClientId, ...(iosClientId ? { iosClientId } : {}) });
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') return null;
    const { accessToken } = await GoogleSignin.getTokens();
    if (!accessToken) throw new Error('Không lấy được token Google.');
    return accessToken;
  } catch (error) {
    if (sdk?.isErrorWithCode(error)) {
      if (error.code === sdk.statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === sdk.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Cần cập nhật Google Play Services.');
      if (error.code === 'DEVELOPER_ERROR' || error.code === '10') throw new Error('Cấu hình Google chưa khớp ứng dụng hoặc chứng chỉ ký.');
    }
    throw error;
  }
}
