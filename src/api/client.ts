import type { AuthSession } from '../auth/session.ts'

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid_response' | 'aborted'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  readonly title?: string
  readonly detail?: string

  constructor(kind: ApiErrorKind, status?: number, problem?: { title?: string; detail?: string }) {
    super(problem?.detail || problem?.title || kind)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.title = problem?.title
    this.detail = problem?.detail
  }
}

export type ApiClientOptions = {
  baseUrl?: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT'
  body?: unknown
  accept?: string
  session?: Pick<AuthSession, 'accessToken' | 'tokenType'>
  onUnauthorized?: () => void
  expectedStatus?: number
  signal?: AbortSignal
}

type Validator<T> = (value: unknown) => value is T

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData
}

function readProblem(body: unknown): { title?: string; detail?: string } | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined
  const record = body as Record<string, unknown>
  const title = typeof record.title === 'string' ? record.title : undefined
  const detail = typeof record.detail === 'string' ? record.detail : undefined
  const errors = record.errors
  const validationDetails = typeof errors === 'object' && errors !== null && !Array.isArray(errors)
    ? Object.entries(errors).flatMap(([field, messages]) =>
      Array.isArray(messages)
        ? messages.filter((message): message is string => typeof message === 'string').map((message) => `${field}: ${message}`)
        : [])
    : []
  const fullDetail = [detail, ...validationDetails].filter((value): value is string => Boolean(value)).join('\n').slice(0, 2000)
  return title || fullDetail ? { title, detail: fullDetail || undefined } : undefined
}

function queryString(values: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

export function createApiClient({
  baseUrl = '',
  timeoutMs = 60000,
  fetchImpl = globalThis.fetch,
}: ApiClientOptions = {}) {
  const apiRoot = baseUrl.trim().replace(/\/+$/, '')

  async function send<T>(
    path: string,
    options: ApiRequestOptions,
    parseResponse: (response: Response) => Promise<T>,
    parseFailureKind: 'invalid_response' | 'network' = 'network',
  ): Promise<T> {
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
    const abortRequest = () => controller.abort()
    if (options.signal?.aborted) controller.abort()
    else options.signal?.addEventListener('abort', abortRequest, { once: true })

    const headers: Record<string, string> = { Accept: options.accept ?? 'application/json' }
    if (options.body !== undefined && !isFormData(options.body)) headers['Content-Type'] = 'application/json'
    if (options.session) {
      headers.Authorization = `${options.session.tokenType} ${options.session.accessToken}`
    }

    try {
      if (options.signal?.aborted) throw new ApiError('aborted')
      const requestInit: RequestInit = {
        method: options.method ?? 'GET',
        headers,
        signal: controller.signal,
      }
      if (options.body !== undefined) {
        requestInit.body = isFormData(options.body) ? options.body : JSON.stringify(options.body)
      }
      const response = await fetchImpl(`${apiRoot}${path}`, requestInit)

      if (!response.ok) {
        if (response.status === 401 && options.session) options.onUnauthorized?.()
        let problem: { title?: string; detail?: string } | undefined
        try {
          problem = readProblem(await response.json())
        } catch {
          if (options.signal?.aborted) throw new ApiError('aborted')
          if (timedOut) throw new ApiError('timeout')
        }
        throw new ApiError('http', response.status, problem)
      }

      if (response.status !== (options.expectedStatus ?? 200)) {
        throw new ApiError('invalid_response', response.status)
      }
      try {
        return await parseResponse(response)
      } catch (error) {
        if (error instanceof ApiError) throw error
        const kind = options.signal?.aborted ? 'aborted' : timedOut ? 'timeout' : parseFailureKind
        throw new ApiError(kind, response.status)
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      const kind = options.signal?.aborted ? 'aborted' : timedOut ? 'timeout' : 'network'
      throw new ApiError(kind)
    } finally {
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', abortRequest)
    }
  }

  async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
    validate?: Validator<T>,
  ): Promise<T | undefined> {
    return send<T | undefined>(path, options, async (response) => {
      if (!validate) return undefined
      const body: unknown = await response.json()
      if (!validate(body)) throw new ApiError('invalid_response', response.status)
      return body
    }, 'invalid_response')
  }

  async function json<T>(path: string, validate: Validator<T>, options: ApiRequestOptions = {}): Promise<T> {
    const body = await request(path, options, validate)
    if (body === undefined) throw new ApiError('invalid_response')
    return body
  }

  async function blob(path: string, options: ApiRequestOptions = {}): Promise<Blob> {
    return send(path, { ...options, accept: options.accept ?? '*/*' }, (response) => response.blob())
  }

  return { request, json, blob, queryString }
}

export type ApiClient = ReturnType<typeof createApiClient>

export function apiErrorMessage(
  error: unknown,
  translate: (key: 'api.network' | 'api.timeout' | 'api.aborted' | 'api.invalidResponse' | 'api.unauthorized' | 'api.forbidden' | 'api.notFound' | 'api.conflict' | 'api.validation' | 'api.rateLimited' | 'api.server') => string,
): string {
  if (!(error instanceof ApiError)) return translate('api.server')
  if (error.kind === 'network') return translate('api.network')
  if (error.kind === 'timeout') return translate('api.timeout')
  if (error.kind === 'aborted') return translate('api.aborted')
  if (error.kind === 'invalid_response') return translate('api.invalidResponse')
  if (error.status === 401) return translate('api.unauthorized')
  if (error.status === 403) return translate('api.forbidden')
  if (error.status === 404) return translate('api.notFound')
  if (error.status === 409) return translate('api.conflict')
  if (error.status === 400 || error.status === 422) return withDetail(translate('api.validation'), error.detail)
  if (error.status === 429) return translate('api.rateLimited')
  return translate('api.server')
}

function withDetail(message: string, detail?: string): string {
  return detail ? `${message}\n${detail}` : message
}
