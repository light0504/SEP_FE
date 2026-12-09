import { getGoogleAccessToken } from '../services/googleSignIn';
import React, { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { type AuthSession, loginWithGoogleAccessToken, loginWithPassword, logoutCurrentDevice, refreshAuthSession } from '../services/authService';
import { clearAuthSession, loadAuthSession, saveAuthSession } from '../services/sessionStorage';
import { type AuthenticatedGet, type AuthenticatedPut, createAuthenticatedGet, createAuthenticatedPut, createAuthenticatedPost } from '../services/apiClient';
import type { UserProfile } from '../types';

interface AppContextValue {
  isAuthenticated: boolean;
  isSessionReady: boolean;
  role: 'driver';
  isDarkMode: boolean;
  profile: UserProfile;
  authSession: AuthSession | null;
  isSigningOut: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithPassword: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  toggleDarkMode: () => void;
  apiGet: AuthenticatedGet;
  apiPut: AuthenticatedPut;
  apiPost: AuthenticatedPut;
}

const AppContext = createContext<AppContextValue | null>(null);
const emptyProfile = { name: '', email: '' };

export function AppProvider({ children }: PropsWithChildren) {
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(emptyProfile);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const sessionRef = useRef<AuthSession | null>(null);
  const renewalRef = useRef<Promise<AuthSession> | null>(null);
  const signingOutRef = useRef(false);

  const applySession = useCallback(async (session: AuthSession, fallbackEmail = '') => {
    if (!session.roles.includes('DRIVER')) throw new Error('Tài khoản này không phải tài xế.');
    await saveAuthSession(session);
    if (signingOutRef.current) throw new Error('Đang đăng xuất.');
    sessionRef.current = session;
    setAuthSession(session);
    setProfile({ name: session.fullName || 'Tài xế', email: session.email || fallbackEmail });
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const saved = await loadAuthSession();
        if (saved) {
          const refreshed = await refreshAuthSession(saved.refreshToken);
          const session = {
            ...refreshed,
            fullName: refreshed.fullName || saved.fullName,
            email: refreshed.email || saved.email,
            roles: refreshed.roles.length ? refreshed.roles : saved.roles,
          };
          if (active) await applySession(session);
        }
      } catch {
        await clearAuthSession().catch(() => undefined);
      } finally {
        if (active) setIsSessionReady(true);
      }
    };
    void restoreSession();
    return () => { active = false; };
  }, [applySession]);

  const refreshSession = useCallback((): Promise<AuthSession> => {
    if (signingOutRef.current) return Promise.reject(new Error('Đang đăng xuất.'));
    const current = sessionRef.current;
    if (!current?.refreshToken) return Promise.reject(new Error('Vui lòng đăng nhập lại.'));
    if (renewalRef.current) return renewalRef.current;
    const renewal = refreshAuthSession(current.refreshToken).then(async session => {
      if (sessionRef.current !== current) throw new Error('Phiên đăng nhập đã thay đổi.');
      const updated = { ...session, fullName: session.fullName || current.fullName, email: session.email || current.email };
      await applySession(updated);
      return updated;
    }).finally(() => {
      if (renewalRef.current === renewal) renewalRef.current = null;
    });
    renewalRef.current = renewal;
    return renewal;
  }, [applySession]);

  const apiGet = useMemo(() => createAuthenticatedGet(() => sessionRef.current, refreshSession), [refreshSession]);
  const apiPut = useMemo(() => createAuthenticatedPut(() => sessionRef.current, refreshSession), [refreshSession]);
  const apiPost = useMemo(() => createAuthenticatedPost(() => sessionRef.current, refreshSession), [refreshSession]);

  const signInWithGoogle = useCallback(async () => {
    if (signingOutRef.current) throw new Error('Đang đăng xuất.');
    const googleToken = await getGoogleAccessToken();
    if (!googleToken) return;
    const session = await loginWithGoogleAccessToken(googleToken);
    if (!session.roles.includes('DRIVER')) {
      await logoutCurrentDevice(session).catch(() => undefined);
      throw new Error('Tài khoản này không phải tài xế.');
    }
    await applySession(session);
  }, [applySession]);

  const signInWithPassword = useCallback(async (username: string, password: string) => {
    if (signingOutRef.current) throw new Error('Đang đăng xuất.');
    const session = await loginWithPassword(username, password);
    if (!session.roles.includes('DRIVER')) {
      await logoutCurrentDevice(session).catch(() => undefined);
      throw new Error('Tài khoản này không phải tài xế.');
    }
    await applySession(session, username.includes('@') ? username.trim() : '');
  }, [applySession]);

  const signOut = useCallback(async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setIsSigningOut(true);
    let failed = false;
    try {
      if (renewalRef.current) await renewalRef.current.catch(() => undefined);
      const session = sessionRef.current;
      sessionRef.current = null;
      if (session) await logoutCurrentDevice(session);
    } catch { failed = true; }
    finally {
      sessionRef.current = null;
      renewalRef.current = null;
      setAuthSession(null);
      setProfile(emptyProfile);
      await clearAuthSession().catch(() => undefined);
      signingOutRef.current = false;
      setIsSigningOut(false);
    }
    if (failed) Alert.alert('Đã đăng xuất trên thiết bị', 'Máy chủ chưa xác nhận.');
  }, []);

  const value = useMemo<AppContextValue>(() => ({
    isAuthenticated: authSession !== null, isSessionReady, role: 'driver', isDarkMode, profile, authSession, isSigningOut,
    signInWithGoogle, signInWithPassword, signOut, apiGet, apiPut, apiPost,
    toggleDarkMode: () => setIsDarkMode(current => !current),
  }), [authSession, isSessionReady, isDarkMode, profile, isSigningOut, signInWithGoogle, signInWithPassword, signOut, apiGet, apiPut, apiPost]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) throw new Error('AppProvider is missing.');
  return context;
}
