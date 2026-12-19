import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { apiBaseUrl } from '../api/config'
import { AuthApiError, createAuthApi, type AuthErrorKind, type CurrentUserResponse, type LoginCredentials } from './api'
import { hasPermission as hasUserPermission } from './permissions'
import { AuthStorageError, clearStoredSession, readStoredSession, writeStoredSession, type AuthSession } from './session'

export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated' | 'verification_failed'

type AuthContextValue = {
  status: AuthStatus
  session: AuthSession | null
  currentUser: CurrentUserResponse | null
  verificationError: AuthErrorKind | null
  storageError: boolean
  sessionExpired: boolean
  passwordChangeCompleted: boolean
  hasPermission: (permission: string) => boolean
  signIn: (credentials: LoginCredentials) => Promise<void>
  retryUserVerification: () => Promise<boolean>
  changePassword: (input: { currentPassword: string; newPassword: string }) => Promise<void>
  activateEmployeeAccount: (input: { userId: string; token: string; password: string }) => Promise<void>
  expireSession: () => void
  signOut: () => void
}

type AuthState = Pick<
  AuthContextValue,
  'status' | 'session' | 'currentUser' | 'verificationError' | 'storageError' | 'sessionExpired' | 'passwordChangeCompleted'
>

const AuthContext = createContext<AuthContextValue | null>(null)
const authApi = createAuthApi({ baseUrl: apiBaseUrl })

function emptyState(status: AuthStatus, values: Partial<AuthState> = {}): AuthState {
  return {
    status,
    session: null,
    currentUser: null,
    verificationError: null,
    storageError: false,
    sessionExpired: false,
    passwordChangeCompleted: false,
    ...values,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => emptyState('checking'))
  const signingIn = useRef(false)
  const changingPassword = useRef(false)
  const verificationAttempt = useRef(0)

  const expireSession = useCallback(() => {
    verificationAttempt.current += 1
    let storageError = false
    try {
      clearStoredSession(window.sessionStorage)
    } catch {
      storageError = true
    }
    setState(emptyState('unauthenticated', { storageError, sessionExpired: true }))
  }, [])

  const verifyCurrentUser = useCallback(async (activeSession: AuthSession) => {
    const attempt = ++verificationAttempt.current
    setState(emptyState('checking', { session: activeSession }))

    try {
      const currentUser = await authApi.getCurrentUser(activeSession)
      if (verificationAttempt.current !== attempt) return

      const verifiedSession = {
        ...activeSession,
        mustChangePassword: activeSession.mustChangePassword || currentUser.mustChangePassword === true,
      }
      setState(emptyState('authenticated', { session: verifiedSession, currentUser }))
    } catch (error) {
      if (verificationAttempt.current !== attempt) return
      if (error instanceof AuthApiError && error.kind === 'unauthorized') {
        expireSession()
        throw error
      }

      setState(emptyState('verification_failed', {
        session: activeSession,
        verificationError: error instanceof AuthApiError ? error.kind : 'http',
      }))
      throw error
    }
  }, [expireSession])

  useEffect(() => {
    try {
      const session = readStoredSession(window.sessionStorage)
      if (session) {
        void verifyCurrentUser(session).catch(() => undefined)
      } else {
        setState(emptyState('unauthenticated'))
      }
    } catch (error) {
      setState(emptyState('unauthenticated', { storageError: error instanceof AuthStorageError }))
    }

    return () => {
      verificationAttempt.current += 1
    }
  }, [verifyCurrentUser])

  useEffect(() => {
    if (state.status === 'unauthenticated' || !state.session) return

    const expiresAt = Date.parse(state.session.expiresAt)
    let timer: number
    const expire = () => {
      const remaining = expiresAt - Date.now()
      if (remaining > 0) {
        timer = window.setTimeout(expire, Math.min(remaining, 2147483647))
        return
      }

      verificationAttempt.current += 1
      let storageError = false
      try {
        clearStoredSession(window.sessionStorage)
      } catch {
        storageError = true
      }
      setState(emptyState('unauthenticated', { storageError, sessionExpired: true }))
    }

    timer = window.setTimeout(expire, Math.min(Math.max(0, expiresAt - Date.now()), 2147483647))
    return () => window.clearTimeout(timer)
  }, [state.session, state.status])

  const signIn = useCallback(async (credentials: LoginCredentials) => {
    if (signingIn.current) throw new AuthApiError('request_in_progress')
    signingIn.current = true
    setState(emptyState('unauthenticated'))
    try {
      const session = await authApi.login(credentials)
      try {
        writeStoredSession(window.sessionStorage, session)
      } catch {
        setState(emptyState('unauthenticated', { storageError: true }))
        throw new AuthApiError('storage')
      }
      await verifyCurrentUser(session)
    } finally {
      signingIn.current = false
    }
  }, [verifyCurrentUser])

  const retryUserVerification = useCallback(async () => {
    if (state.status !== 'verification_failed' || !state.session) return false
    if (Date.parse(state.session.expiresAt) <= Date.now()) {
      expireSession()
      return false
    }
    try {
      await verifyCurrentUser(state.session)
      return true
    } catch {
      return false
    }
  }, [expireSession, state.session, state.status, verifyCurrentUser])

  const changePassword = useCallback(async (input: { currentPassword: string; newPassword: string }) => {
    if (changingPassword.current) throw new AuthApiError('request_in_progress')
    if (state.status !== 'authenticated' || !state.session?.mustChangePassword || state.passwordChangeCompleted) {
      throw new AuthApiError('invalid_state')
    }
    const activeSession = state.session
    changingPassword.current = true
    try {
      await authApi.changePassword(input, activeSession)
      setState((current) => current.status === 'authenticated'
        && current.session?.accessToken === activeSession.accessToken
        ? { ...current, passwordChangeCompleted: true }
        : current)
    } catch (error) {
      if (error instanceof AuthApiError && error.kind === 'unauthorized') expireSession()
      throw error
    } finally {
      changingPassword.current = false
    }
  }, [expireSession, state.passwordChangeCompleted, state.session, state.status])

  const activateEmployeeAccount = useCallback((input: { userId: string; token: string; password: string }) => {
    return authApi.activateEmployeeAccount(input)
  }, [])

  const signOut = useCallback(() => {
    verificationAttempt.current += 1
    let storageError = false
    try {
      clearStoredSession(window.sessionStorage)
    } catch {
      storageError = true
    }
    setState(emptyState('unauthenticated', { storageError }))
  }, [])

  const hasPermission = useCallback(
    (permission: string) => hasUserPermission(state.currentUser, permission),
    [state.currentUser],
  )

  const value = useMemo(() => ({
    ...state,
    hasPermission,
    signIn,
    retryUserVerification,
    changePassword,
    activateEmployeeAccount,
    expireSession,
    signOut,
  }), [state, hasPermission, signIn, retryUserVerification, changePassword, activateEmployeeAccount, expireSession, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
