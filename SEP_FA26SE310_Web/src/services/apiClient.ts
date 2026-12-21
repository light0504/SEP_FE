import { readAdminPayload } from './apiResponse'
import { compactRequestPath } from './requestPath'
import { createReadScheduler } from './readScheduler'
import type { AdminSession } from './auth'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() || 'https://capstoneproject-be-6cn5.onrender.com/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type AdminGet = <T>(path: string, signal?: AbortSignal) => Promise<T>

const adminReferencePaths = new Set(['/admin/semesters', '/admin/routes', '/admin/stops', '/admin/vehicles', '/admin/staff', '/admin/academic-calendar', '/admin/roles', '/admin/permissions'])
const adminReferenceCache = new Map<string, { path: string; value: unknown }>()
let adminReferenceCacheVersion = 0
const adminPath = (path: string) => path.split('?')[0]
const isAdminReferencePath = (path: string) => adminReferencePaths.has(adminPath(path))

export function invalidateAdminReferenceCache(paths?: string[]) {
  adminReferenceCacheVersion++
  for (const [key, entry] of adminReferenceCache) {
    if (!paths || paths.some(path => adminPath(entry.path) === path)) adminReferenceCache.delete(key)
  }
}

function invalidateAdminReferencesAfterWrite(path: string) {
  const target = adminPath(path)
  if (target.startsWith('/admin/routes') || target.startsWith('/admin/stops')) invalidateAdminReferenceCache(['/admin/routes', '/admin/stops'])
  if (target.startsWith('/admin/vehicles')) invalidateAdminReferenceCache(['/admin/vehicles'])
  if (target.startsWith('/admin/staff')) invalidateAdminReferenceCache(['/admin/staff', '/admin/vehicles'])
  if (target.startsWith('/admin/semesters')) invalidateAdminReferenceCache(['/admin/semesters', '/admin/academic-calendar'])
  if (target.startsWith('/admin/academic-calendar')) invalidateAdminReferenceCache(['/admin/academic-calendar'])
  if (target.startsWith('/admin/roles')) invalidateAdminReferenceCache(['/admin/roles'])
  if (target.startsWith('/admin/permissions')) invalidateAdminReferenceCache(['/admin/permissions'])
}
export type AdminWrite = <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body: unknown, signal?: AbortSignal) => Promise<T>
export type AdminDownload = (path: string, signal?: AbortSignal) => Promise<Blob>

async function get<T>(path: string, accessToken: string, signal?: AbortSignal, method = 'GET', body?: unknown, binary = false): Promise<T> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  signal?.addEventListener('abort', abort)
  const timeout = setTimeout(abort, method === 'GET' ? 90_000 : 60_000)
  const multipart = body instanceof FormData
  try {
    const target=compactRequestPath(path, method)
    const response = await fetch(`${API_BASE_URL}${target}`, {
      method,
      headers: { Accept: '*/*', Authorization: `Bearer ${accessToken}`, ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: multipart ? body : JSON.stringify(body) } : {}),
      signal: controller.signal,
    })
    if (binary && response.ok) {
      if (!response.headers.get('Content-Type')?.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) throw new ApiError('Máy chủ trả về tệp không hợp lệ.', response.status)
      return await response.blob() as T
    }
    const result = await response.json().catch(() => null) as { statusCode?: number; message?: string; data?: T | null } | null
    if (!response.ok || (result?.statusCode !== undefined && result.statusCode >= 400)) {
      const message = result?.message === 'Vehicle or driver overlaps another trip'
        ? 'Xe hoặc tài xế đã được phân công cho chuyến khác trong cùng thời gian.'
        : result?.message || 'Không thể tải dữ liệu.'
      throw new ApiError(message, response.ok ? result?.statusCode ?? response.status : response.status)
    }
    if (!result) throw new ApiError('Máy chủ trả về dữ liệu không hợp lệ.', response.status)
    try { return readAdminPayload<T>(path, method, result) }
    catch { throw new ApiError('Máy chủ trả về dữ liệu không hợp lệ.', response.status) }
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) throw error
    if (controller.signal.aborted) throw new Error('Máy chủ phản hồi chậm. Vui lòng thử lại.')
    throw new Error('Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.')
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}

function createAdminRequest(getSession: () => AdminSession | null, refreshSession: () => Promise<AdminSession>) {
  return async <T>(path: string, signal?: AbortSignal, method = 'GET', body?: unknown, binary = false): Promise<T> => {
    const session = getSession()
    if (!session) throw new Error('Vui lòng đăng nhập quản trị để xem dữ liệu.')
    try {
      return await get<T>(path, session.accessToken, signal, method, body, binary)
    } catch (error) {
      if (signal?.aborted || !(error instanceof ApiError) || error.status !== 401) throw error
      const current = getSession()
      if (!current || current.refreshToken !== session.refreshToken) throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng mở lại trang.')
      const renewed = current.accessToken !== session.accessToken ? current : await refreshSession()
      return get<T>(path, renewed.accessToken, signal, method, body, binary)
    }
  }
}

export function createAdminGet(getSession: () => AdminSession | null, refreshSession: () => Promise<AdminSession>): AdminGet {
  const request = createAdminRequest(getSession, refreshSession)
  const schedule = createReadScheduler(2)
  return <T>(path: string, signal?: AbortSignal) => {
    const sessionKey = getSession()?.refreshToken
    if (!sessionKey) return Promise.reject(new Error('Vui lòng đăng nhập quản trị.'))
    return schedule<T>(sessionKey + ':' + path, async sharedSignal => {
      if (getSession()?.refreshToken !== sessionKey) throw new Error('Phiên đăng nhập đã thay đổi.')
      const cacheKey = sessionKey + '\u0000' + path
      if (isAdminReferencePath(path) && adminReferenceCache.has(cacheKey)) return adminReferenceCache.get(cacheKey)!.value as T
      const cacheVersion = adminReferenceCacheVersion
      const value = await request<T>(path, sharedSignal)
      if (isAdminReferencePath(path) && cacheVersion === adminReferenceCacheVersion) adminReferenceCache.set(cacheKey, { path, value })
      return value
    }, signal)
  }
}

export function createAdminWrite(getSession: () => AdminSession | null, refreshSession: () => Promise<AdminSession>): AdminWrite {
  const request = createAdminRequest(getSession, refreshSession)
  return async <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body: unknown, signal?: AbortSignal) => {
    const value = await request<T>(path, signal, method, body)
    invalidateAdminReferencesAfterWrite(path)
    return value
  }
}

export function createAdminDownload(getSession: () => AdminSession | null, refreshSession: () => Promise<AdminSession>): AdminDownload {
  const request = createAdminRequest(getSession, refreshSession)
  return (path: string, signal?: AbortSignal) => request<Blob>(path, signal, 'GET', undefined, true)
}
