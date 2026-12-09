import * as SecureStore from 'expo-secure-store';
import type { AuthSession } from './authService';

const SESSION_KEY = 'fbus.passenger.auth-session.v1';

export async function saveAuthSession(session: AuthSession): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function loadAuthSession(): Promise<AuthSession | null> {
  const value = await SecureStore.getItemAsync(SESSION_KEY);
  if (!value) return null;
  try {
    const session = JSON.parse(value) as Partial<AuthSession>;
    if (typeof session.accessToken !== 'string' || typeof session.refreshToken !== 'string' || !Array.isArray(session.roles)) {
      await clearAuthSession();
      return null;
    }
    return session as AuthSession;
  } catch {
    await clearAuthSession();
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
