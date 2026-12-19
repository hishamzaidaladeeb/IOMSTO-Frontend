export type AuthSession = {
  accessToken: string
  tokenType: string
  expiresAt: string
  mustChangePassword: boolean
}

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const AUTH_SESSION_KEY = 'iomsto-auth-session'

export class AuthStorageError extends Error {
  constructor() {
    super('The authentication session could not be stored.')
    this.name = 'AuthStorageError'
  }
}

export function parseAuthSession(value: unknown, now = Date.now()): AuthSession | null {
  if (!value || typeof value !== 'object') return null

  const candidate = value as Record<string, unknown>
  if (
    typeof candidate.accessToken !== 'string' ||
    !candidate.accessToken.trim() ||
    typeof candidate.tokenType !== 'string' ||
    candidate.tokenType.toLowerCase() !== 'bearer' ||
    typeof candidate.expiresAt !== 'string' ||
    typeof candidate.mustChangePassword !== 'boolean'
  ) return null

  const expiration = Date.parse(candidate.expiresAt)
  if (!Number.isFinite(expiration) || expiration <= now) return null

  return {
    accessToken: candidate.accessToken,
    tokenType: 'Bearer',
    expiresAt: candidate.expiresAt,
    mustChangePassword: candidate.mustChangePassword,
  }
}

export function readStoredSession(storage: SessionStorageLike, now = Date.now()): AuthSession | null {
  let serialized: string | null
  try {
    serialized = storage.getItem(AUTH_SESSION_KEY)
  } catch {
    throw new AuthStorageError()
  }
  if (serialized === null) return null

  let value: unknown
  try {
    value = JSON.parse(serialized)
  } catch {
    value = null
  }

  const session = parseAuthSession(value, now)
  if (session) return session

  try {
    storage.removeItem(AUTH_SESSION_KEY)
  } catch {
    throw new AuthStorageError()
  }
  return null
}

export function writeStoredSession(storage: SessionStorageLike, session: AuthSession, now = Date.now()): void {
  if (!parseAuthSession(session, now)) throw new AuthStorageError()
  try {
    storage.setItem(AUTH_SESSION_KEY, JSON.stringify(session))
  } catch {
    throw new AuthStorageError()
  }
}

export function clearStoredSession(storage: SessionStorageLike): void {
  try {
    storage.removeItem(AUTH_SESSION_KEY)
  } catch {
    throw new AuthStorageError()
  }
}

export function safeInternalPath(from: unknown, origin: string): string {
  if (!from || typeof from !== 'object') return '/'

  const candidate = from as { pathname?: unknown; search?: unknown; hash?: unknown }
  if (
    typeof candidate.pathname !== 'string' ||
    !candidate.pathname.startsWith('/') ||
    candidate.pathname.startsWith('//') ||
    candidate.pathname.includes('\\')
  ) return '/'

  const search = typeof candidate.search === 'string' && candidate.search.startsWith('?') ? candidate.search : ''
  const hash = typeof candidate.hash === 'string' && candidate.hash.startsWith('#') ? candidate.hash : ''
  try {
    const url = new URL(`${candidate.pathname}${search}${hash}`, origin)
    if (url.origin !== origin || url.pathname === '/login') return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}
