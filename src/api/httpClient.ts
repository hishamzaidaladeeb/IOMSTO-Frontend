import { appConfig } from '../config/app'
import { ApiError } from './errors'
import { authTokenStore } from './authTokenStore'

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown }

/**
 * Central ASP.NET Core REST client.
 * TODO(API Integration): set VITE_API_BASE_URL and confirm the API version/prefix.
 * All services must use this client so auth, timeout, parsing, and 401/403 handling stay consistent.
 */
export async function httpClient<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!appConfig.apiBaseUrl && !import.meta.env.DEV) {
    throw new ApiError(0, 'لم يتم إعداد عنوان Backend API بعد. وفّر VITE_API_BASE_URL من بيئة التشغيل.')
  }
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), appConfig.requestTimeoutMs)
  const token = authTokenStore.get()
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const body = options.body instanceof FormData || typeof options.body === 'string' ? options.body : options.body === undefined ? undefined : JSON.stringify(options.body)
  try {
    const response = await fetch(`${appConfig.apiBaseUrl}${path}`, { ...options, headers, body, signal: controller.signal })
    const raw = await response.text()
    let payload: unknown = undefined
    try { payload = raw ? JSON.parse(raw) : undefined } catch { payload = raw }
    if (!response.ok) {
      const message = typeof payload === 'object' && payload && 'message' in payload ? String(payload.message) : `فشل طلب API (${response.status}).`
      throw new ApiError(response.status, message, payload)
    }
    return payload as T
  } finally {
    window.clearTimeout(timeout)
  }
}
