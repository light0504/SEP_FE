import { localizeUserMessage } from '../utils/localizeUserMessage';
import type { AuthSession } from './authService';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

declare const process: { env: { EXPO_PUBLIC_API_BASE_URL?: string } };

function localApiBaseUrl(): string {
  const expoHost = Constants.expoConfig?.hostUri;
  if (expoHost) {
    const hostname = new URL('http://' + expoHost).hostname;
    return 'http://' + hostname + ':8081/api';
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return 'http://' + window.location.hostname + ':8081/api';
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8081/api' : 'http://localhost:8081/api';
}

const configuredApiUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
export const API_BASE_URL = (configuredApiUrl?.toLowerCase() === 'local'
  ? localApiBaseUrl()
  : configuredApiUrl || 'https://capstoneproject-be-6cn5.onrender.com/api').replace(/\/$/, '');

interface ApiEnvelope<T> {
  statusCode?: number;
  message?: string;
  data: T;
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export type AuthenticatedGet = (<T>(path: string, signal?: AbortSignal) => Promise<T>) & { invalidateCache?: (path?: string) => void };

const referencePaths = new Set(['/semesters', '/academic-calendar', '/student/routes', '/student/stops', '/admin/semesters', '/admin/routes', '/admin/stops', '/admin/vehicles', '/admin/staff', '/admin/academic-calendar'])
const referenceCache = new Map<string, { path: string; value: unknown }>()
const referencePending = new Map<string, { path: string; promise: Promise<unknown> }>()
let referenceCacheVersion = 0
const referencePath = (path: string) => path.split('?')[0]
const isReferencePath = (path: string) => referencePaths.has(referencePath(path))

function invalidateReferenceCache(paths?: string[]) {
  referenceCacheVersion++
  for (const [key, entry] of referenceCache) {
    if (!paths || paths.some(path => referencePath(entry.path) === path)) referenceCache.delete(key)
  }
  for (const [key, entry] of referencePending) {
    if (!paths || paths.some(path => referencePath(entry.path) === path)) referencePending.delete(key)
  }
}

function invalidateReferencesAfterWrite(path: string) {
  const target = referencePath(path)
  if (target.startsWith('/admin/routes') || target.startsWith('/admin/stops')) invalidateReferenceCache(['/admin/routes', '/admin/stops'])
  if (target.startsWith('/admin/vehicles')) invalidateReferenceCache(['/admin/vehicles'])
  if (target.startsWith('/admin/staff')) invalidateReferenceCache(['/admin/staff', '/admin/vehicles'])
  if (target.startsWith('/admin/semesters')) invalidateReferenceCache(['/admin/semesters', '/admin/academic-calendar'])
  if (target.startsWith('/admin/academic-calendar')) invalidateReferenceCache(['/admin/academic-calendar'])
}


export type AuthenticatedPut = <T>(path: string, body: unknown, signal?: AbortSignal) => Promise<T>;

interface RequestOptions {
  method?: 'GET' | 'PUT' | 'POST';
  body?: unknown;
  signal?: AbortSignal;
}

type AuthenticatedRequest = <T>(path: string, options?: RequestOptions) => Promise<T>;

async function requestApi<T>(path: string, accessToken: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 60_000);

  try {
    const base=path.split('?')[0];
    const compact=base==='/student/trips'||base==='/staff/schedule'||base==='/staff/trips'||base==='/lecturer/booking-plans'||/^\/staff\/trips\/\d+\/(passengers\/\d+|progress|walk-in|check-in-qr)$/.test(base);
    const target=compact?path+(path.includes('?')?'&':'?')+'compact=true':path;
    const response = await fetch(`${API_BASE_URL}${target}`, {
      method,
      headers: {
        Accept: 'application/json', Authorization: `Bearer ${accessToken}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null) as ApiEnvelope<T> | null;
    if (!response.ok || (result?.statusCode !== undefined && result.statusCode >= 400)) {
      throw new ApiError(localizeUserMessage(result?.message || 'Không thể tải dữ liệu. Vui lòng thử lại.'),
        response.ok ? result!.statusCode! : response.status);
    }
    if (!result || result.data === undefined || result.data === null) {
      throw new ApiError('Máy chủ trả về dữ liệu không hợp lệ.', response.status);
    }
    return result.data;
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new Error('Máy chủ phản hồi chậm. Vui lòng thử lại.');
    throw new Error('Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function getApi<T>(path: string, accessToken: string, signal?: AbortSignal): Promise<T> {
  return requestApi<T>(path, accessToken, { signal });
}

function createAuthenticatedRequest(
  getSession: () => AuthSession | null,
  refreshSession: () => Promise<AuthSession>,
): AuthenticatedRequest {
  return async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
    const { signal } = options;
    const session = getSession();
    if (!session) throw new Error('Vui lòng đăng nhập bằng tài khoản để tải dữ liệu.');
    try {
      return await requestApi<T>(path, session.accessToken, options);
    } catch (error) {
      if (signal?.aborted || !(error instanceof ApiError) || error.status !== 401) throw error;
      const current = getSession();
      if (!current || current.refreshToken !== session.refreshToken) {
        throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng mở lại trang.');
      }
      const renewed = current.accessToken !== session.accessToken ? current : await refreshSession();
      return requestApi<T>(path, renewed.accessToken, options);
    }
  };
}

export function createAuthenticatedGet(getSession: () => AuthSession | null, refreshSession: () => Promise<AuthSession>): AuthenticatedGet {
  const request = createAuthenticatedRequest(getSession, refreshSession);
  const get = <T>(path: string, signal?: AbortSignal): Promise<T> => {
    if (!isReferencePath(path)) return request<T>(path, { signal });
    if (signal?.aborted) return Promise.reject(new Error('Yêu cầu đã hủy.'));
    const sessionKey = getSession()?.refreshToken;
    if (!sessionKey) return request<T>(path, { signal });
    const key = sessionKey + '\u0000' + path;
    if (referenceCache.has(key)) return Promise.resolve(referenceCache.get(key)!.value as T);
    let pending = referencePending.get(key);
    if (!pending) {
      const version = referenceCacheVersion;
      const entry = { path, promise: Promise.resolve() as Promise<unknown> };
      entry.promise = request<T>(path).then(value => {
        if (referenceCacheVersion === version) referenceCache.set(key, { path, value });
        return value;
      }).finally(() => { if (referencePending.get(key) === entry) referencePending.delete(key); });
      referencePending.set(key, entry);
      pending = entry;
    }
    return pending.promise as Promise<T>;
  };
  get.invalidateCache = (path?: string) => invalidateReferenceCache(path ? [referencePath(path)] : undefined);
  return get;
}

export function createAuthenticatedPut(getSession: () => AuthSession | null, refreshSession: () => Promise<AuthSession>): AuthenticatedPut {
  const request = createAuthenticatedRequest(getSession, refreshSession);
  return async <T>(path: string, body: unknown, signal?: AbortSignal) => {
    const value = await request<T>(path, { method: 'PUT', body, signal });
    invalidateReferencesAfterWrite(path);
    return value;
  };
}

export function createAuthenticatedPost(getSession: () => AuthSession | null, refreshSession: () => Promise<AuthSession>): AuthenticatedPut {
  const request = createAuthenticatedRequest(getSession, refreshSession);
  return async <T>(path: string, body: unknown, signal?: AbortSignal) => {
    const value = await request<T>(path, { method: 'POST', body, signal });
    invalidateReferencesAfterWrite(path);
    return value;
  };
}
