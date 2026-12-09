interface TokenResponse { access_token?: string; error?: string }
interface GoogleSdk { accounts: { oauth2: { initTokenClient(options: {
  client_id: string; scope: string; callback: (response: TokenResponse) => void;
  error_callback: (error: { type: string }) => void;
}): { requestAccessToken(options: { prompt: string }): void } } } }
const googleWindow = () => window as typeof window & { google?: GoogleSdk };
let loading: Promise<void> | null = null;

export function prepareGoogleSignIn(): Promise<void> {
  if (googleWindow().google?.accounts?.oauth2) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    const timer = setTimeout(() => { script.remove(); reject(new Error('Không tải được Google. Thử lại.')); }, 20000);
    script.onload = () => { clearTimeout(timer); resolve(); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('Không tải được Google. Thử lại.')); };
    document.head.appendChild(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}

export async function getGoogleAccessToken(): Promise<string | null> {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  if (!clientId) throw new Error('Chưa cấu hình Google Client ID.');
  await prepareGoogleSignIn();
  const sdk = googleWindow().google;
  if (!sdk?.accounts?.oauth2) throw new Error('Google chưa sẵn sàng.');
  return new Promise((resolve, reject) => {
    const client = sdk.accounts.oauth2.initTokenClient({
      client_id: clientId, scope: 'openid email profile',
      callback: result => {
        if (result.error === 'access_denied') resolve(null);
        else if (result.error || !result.access_token) reject(new Error('Đăng nhập Google thất bại.'));
        else resolve(result.access_token);
      },
      error_callback: error => {
        if (error.type === 'popup_closed') resolve(null);
        else reject(new Error('Không mở được Google. Cho phép cửa sổ bật lên rồi thử lại.'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}
