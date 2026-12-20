import type { AuthSession } from './session.ts'
import { parseAuthSession } from './session.ts'

export type AuthErrorKind = 'invalid_credentials' | 'validation' | 'unauthorized' | 'forbidden' | 'http' | 'server_unavailable' | 'invalid_response' | 'network' | 'timeout' | 'storage' | 'request_in_progress' | 'invalid_state'

export class AuthApiError extends Error {
  readonly kind: AuthErrorKind
  readonly status?: number

  constructor(kind: AuthErrorKind, status?: number) {
    super(kind)
    this.name = 'AuthApiError'
    this.kind = kind
    this.status = status
  }
}

export type LoginCredentials = {
  userName: string
  password: string
}

export type ChangePasswordRequest = {
  currentPassword: string
  newPassword: string
}

export type ForgotPasswordRequest = {
  email: string
}

export type ResetPasswordRequest = {
  userId: string
  token: string
  newPassword: string
}

export type CurrentUserDepartmentScope = {
  departmentId?: number
  departmentCode?: string | null
  departmentName?: string | null
  roles: string[]
  permissions: string[]
}

export type CurrentUserProjectScope = {
  projectId?: number
  projectCode?: string | null
  projectName?: string | null
  permissions: string[]
}

export type CurrentUserResponse = {
  userId: string | null
  employeeId: number | null
  username: string | null
  fullName: string | null
  roles: string[]
  permissions: string[]
  accessScope: {
    departments: CurrentUserDepartmentScope[]
    projects: CurrentUserProjectScope[]
  }
  mustChangePassword?: boolean
}

export type AuthApiOptions = {
  baseUrl?: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
  now?: () => number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOptionalNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string'
}

function isOptionalNullableInteger(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'number' && Number.isInteger(value))
}

function isOptionalInteger(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isInteger(value))
}

function isOptionalNullableStringArray(value: unknown): boolean {
  return value === undefined || value === null
    || (Array.isArray(value) && value.every((item) => typeof item === 'string'))
}

function parseDepartmentScope(value: unknown): CurrentUserDepartmentScope | null {
  if (!isRecord(value)
    || !isOptionalInteger(value.departmentId)
    || !isOptionalNullableString(value.departmentCode)
    || !isOptionalNullableString(value.departmentName)
    || !isOptionalNullableStringArray(value.roles)
    || !isOptionalNullableStringArray(value.permissions)) return null

  return {
    ...(typeof value.departmentId === 'number' ? { departmentId: value.departmentId } : {}),
    departmentCode: typeof value.departmentCode === 'string' ? value.departmentCode : null,
    departmentName: typeof value.departmentName === 'string' ? value.departmentName : null,
    roles: Array.isArray(value.roles) ? value.roles : [],
    permissions: Array.isArray(value.permissions) ? value.permissions : [],
  }
}

function parseProjectScope(value: unknown): CurrentUserProjectScope | null {
  if (!isRecord(value)
    || !isOptionalInteger(value.projectId)
    || !isOptionalNullableString(value.projectCode)
    || !isOptionalNullableString(value.projectName)
    || !isOptionalNullableStringArray(value.permissions)) return null

  return {
    ...(typeof value.projectId === 'number' ? { projectId: value.projectId } : {}),
    projectCode: typeof value.projectCode === 'string' ? value.projectCode : null,
    projectName: typeof value.projectName === 'string' ? value.projectName : null,
    permissions: Array.isArray(value.permissions) ? value.permissions : [],
  }
}

function parseScopeEntries<T>(value: unknown, parse: (item: unknown) => T | null): T[] | null {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) return null
  const parsed = value.map(parse)
  return parsed.some((item) => item === null)
    ? null
    : parsed.filter((item): item is T => item !== null)
}

function parseAccessScope(value: unknown): CurrentUserResponse['accessScope'] | null {
  if (value === undefined) return { departments: [], projects: [] }
  if (!isRecord(value)) return null

  const departments = parseScopeEntries(value.departments, parseDepartmentScope)
  const projects = parseScopeEntries(value.projects, parseProjectScope)
  if (!departments || !projects) return null

  return { departments, projects }
}

export function parseCurrentUserResponse(value: unknown): CurrentUserResponse | null {
  if (!isRecord(value)
    || !isOptionalNullableString(value.userId)
    || !isOptionalNullableInteger(value.employeeId)
    || !isOptionalNullableString(value.username)
    || !isOptionalNullableString(value.fullName)
    || !isOptionalNullableStringArray(value.roles)
    || !isOptionalNullableStringArray(value.permissions)
    || (value.mustChangePassword !== undefined && typeof value.mustChangePassword !== 'boolean')) return null

  const accessScope = parseAccessScope(value.accessScope)
  if (!accessScope) return null

  return {
    userId: typeof value.userId === 'string' ? value.userId : null,
    employeeId: typeof value.employeeId === 'number' ? value.employeeId : null,
    username: typeof value.username === 'string' ? value.username : null,
    fullName: typeof value.fullName === 'string' ? value.fullName : null,
    roles: Array.isArray(value.roles) ? value.roles : [],
    permissions: Array.isArray(value.permissions) ? value.permissions : [],
    accessScope,
    ...(typeof value.mustChangePassword === 'boolean' ? { mustChangePassword: value.mustChangePassword } : {}),
  }
}

export function createAuthApi({
  baseUrl = '',
  timeoutMs = 60000,
  fetchImpl = globalThis.fetch,
  now = Date.now,
}: AuthApiOptions = {}) {
  const apiRoot = baseUrl.trim().replace(/\/+$/, '')
  const loginUrl = `${apiRoot}/api/auth/login`

  async function passwordRecoveryRequest(path: string, body: object, expectedStatus: number): Promise<void> {
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)

    let response: Response
    try {
      response = await fetchImpl(`${apiRoot}${path}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
    } catch {
      throw new AuthApiError(timedOut ? 'timeout' : 'network')
    } finally {
      clearTimeout(timer)
    }

    if (response.status !== expectedStatus) {
      const kind = response.status === 400 ? 'validation'
        : response.status === 401 ? 'unauthorized'
          : response.status === 403 ? 'forbidden'
            : response.ok ? 'invalid_response' : 'http'
      throw new AuthApiError(kind, response.status)
    }
  }

  return {
    async login(credentials: LoginCredentials): Promise<AuthSession> {
      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)

      let response: Response
      let body: unknown
      try {
        response = await fetchImpl(loginUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userName: credentials.userName,
            password: credentials.password,
          }),
          signal: controller.signal,
        })

        if (response.status !== 200) {
          const kind = response.status === 400 ? 'validation'
            : response.status === 401 ? 'invalid_credentials'
              : response.status === 403 ? 'forbidden'
                : response.status === 502 || response.status === 503 || response.status === 504 ? 'server_unavailable'
                : response.ok ? 'invalid_response' : 'http'
          throw new AuthApiError(kind, response.status)
        }

        try {
          body = await response.json()
        } catch {
          throw new AuthApiError(timedOut ? 'timeout' : 'invalid_response')
        }
      } catch (error) {
        if (error instanceof AuthApiError) throw error
        throw new AuthApiError(timedOut ? 'timeout' : 'network')
      } finally {
        clearTimeout(timer)
      }

      const session = parseAuthSession(body, now())
      if (!session) throw new AuthApiError('invalid_response')
      return session
    },
    async getCurrentUser(session: Pick<AuthSession, 'accessToken' | 'tokenType'>): Promise<CurrentUserResponse> {
      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)

      let response: Response
      let body: unknown
      try {
        response = await fetchImpl(`${apiRoot}/api/auth/me`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `${session.tokenType} ${session.accessToken}`,
          },
          signal: controller.signal,
        })

        if (response.status !== 200) {
          const kind = response.status === 401 ? 'unauthorized'
            : response.status === 403 ? 'forbidden'
              : response.ok ? 'invalid_response' : 'http'
          throw new AuthApiError(kind, response.status)
        }

        try {
          body = await response.json()
        } catch {
          throw new AuthApiError(timedOut ? 'timeout' : 'invalid_response')
        }
      } catch (error) {
        if (error instanceof AuthApiError) throw error
        throw new AuthApiError(timedOut ? 'timeout' : 'network')
      } finally {
        clearTimeout(timer)
      }

      const currentUser = parseCurrentUserResponse(body)
      if (!currentUser) throw new AuthApiError('invalid_response')
      return currentUser
    },
    async forgotPassword(input: ForgotPasswordRequest): Promise<void> {
      await passwordRecoveryRequest('/api/auth/forgot-password', { email: input.email }, 202)
    },
    async resetPassword(input: ResetPasswordRequest): Promise<void> {
      await passwordRecoveryRequest('/api/auth/reset-password', {
        userId: input.userId,
        token: input.token,
        newPassword: input.newPassword,
      }, 204)
    },
    async changePassword(
      input: ChangePasswordRequest,
      session: Pick<AuthSession, 'accessToken' | 'tokenType'>,
    ): Promise<void> {
      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)

      let response: Response
      try {
        response = await fetchImpl(`${apiRoot}/api/auth/change-password`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `${session.tokenType} ${session.accessToken}`,
          },
          body: JSON.stringify({
            currentPassword: input.currentPassword,
            newPassword: input.newPassword,
          }),
          signal: controller.signal,
        })
      } catch {
        throw new AuthApiError(timedOut ? 'timeout' : 'network')
      } finally {
        clearTimeout(timer)
      }

      if (response.status !== 204) {
        const kind = response.status === 400 ? 'validation'
          : response.status === 401 ? 'unauthorized'
            : response.status === 403 ? 'forbidden'
              : response.ok ? 'invalid_response' : 'http'
        throw new AuthApiError(kind, response.status)
      }
    },
    async activateEmployeeAccount(input: { userId: string; token: string; password: string }): Promise<void> {
      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)

      let response: Response
      try {
        response = await fetchImpl(`${apiRoot}/api/auth/activate-employee-account`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            userId: input.userId,
            token: input.token,
            password: input.password,
          }),
          signal: controller.signal,
        })
      } catch {
        throw new AuthApiError(timedOut ? 'timeout' : 'network')
      } finally {
        clearTimeout(timer)
      }

      if (response.status !== 204) {
        throw new AuthApiError(response.ok ? 'invalid_response' : 'http', response.status)
      }
    },
  }
}
