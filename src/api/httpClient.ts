import { appConfig } from '@/api/config.ts'
import { ApiError } from '@/api/errors.ts'
import { authTokenStore } from '@/api/authTokenStore.ts'

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  /** Set false for public endpoints such as login and password activation. */
  auth?: boolean
}

function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  // Empty base URL uses the same-origin Vite proxy.
  if (!appConfig.apiBaseUrl) {
    return normalizedPath
  }

  return `${appConfig.apiBaseUrl}${normalizedPath}`
}

function parseBody(raw: string): unknown {
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return raw
  }
}

async function responseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined
  return parseBody(await response.text())
}

function errorFromResponse(response: Response, payload: unknown): ApiError {
  let message = `تعذر تنفيذ الطلب (HTTP ${response.status}).`
  if (typeof payload === 'string' && payload.trim()) {
    message = payload.trim()
  } else if (typeof payload === 'object' && payload !== null) {
    const problem = payload as { message?: unknown; detail?: unknown; title?: unknown; errors?: Record<string, unknown> }
    if (typeof problem.message === 'string') message = problem.message
    else if (typeof problem.detail === 'string' && typeof problem.title === 'string') message = `${problem.title}: ${problem.detail}`
    else if (typeof problem.detail === 'string') message = problem.detail
    else if (typeof problem.title === 'string') message = problem.title
    else if (problem.errors && typeof problem.errors === 'object') {
      const validationErrors = Object.values(problem.errors)
        .flatMap(value => Array.isArray(value) ? value : [value])
        .filter((value): value is string => typeof value === 'string')
      if (validationErrors.length) message = validationErrors.join(' ')
    }
  }
  return new ApiError(response.status, message, payload)
}

async function send<T>(path: string, options: RequestOptions, consume: (response: Response) => Promise<T>): Promise<T> {
  const { body: inputBody, auth = true, headers: inputHeaders, ...requestInit } = options
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), appConfig.requestTimeoutMs)
  const headers = new Headers(inputHeaders)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json, application/problem+json')

  const token = auth ? authTokenStore.get() : null
  if (token) headers.set('Authorization', `Bearer ${token}`)
  else headers.delete('Authorization')

  let body: BodyInit | undefined
  if (inputBody !== undefined) {
    if (inputBody instanceof FormData || typeof inputBody === 'string' || inputBody instanceof Blob || inputBody instanceof URLSearchParams || inputBody instanceof ArrayBuffer) {
      body = inputBody
    } else {
      body = JSON.stringify(inputBody)
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    }
  }

  try {
    const response = await fetch(apiUrl(path), { ...requestInit, headers, body, signal: controller.signal })
    if (response.status === 401 && auth) authTokenStore.clear()
    return await consume(response)
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(0, 'انتهت مهلة الاتصال بالخادم. حاول مرة أخرى.')
    }
    throw new ApiError(0, 'تعذّر الوصول إلى Backend. تحقق من اتصال الشبكة وعنوان API وإعدادات CORS في الخادم.')
  } finally {
    window.clearTimeout(timeout)
  }
}

/** Shared JSON client for every API service. */
export async function httpClient<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return send(path, options, async response => {
    const payload = await responseBody(response)
    if (!response.ok) throw errorFromResponse(response, payload)
    return payload as T
  })
}

/** Authenticated binary download using the same URL, timeout, and error policy. */
export async function httpBlobClient(path: string): Promise<Blob> {
  return send(path, { headers: { Accept: 'application/octet-stream, application/problem+json' } }, async response => {
    if (!response.ok) throw errorFromResponse(response, await responseBody(response))
    return response.blob()
  })
}
