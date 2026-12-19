import { useNavigate } from 'react-router-dom'
import { useAuth } from './context'
import { usePreferences } from '../preferences'

type AccessDeniedReason = 'denied' | 'unmapped'

export function AccessDeniedPage({ reason = 'unmapped' }: { reason?: AccessDeniedReason }) {
  const { signOut, currentUser } = useAuth()
  const { t, lang, setLang, theme, setTheme } = usePreferences()
  const navigate = useNavigate()
  const displayName = currentUser?.fullName ?? currentUser?.username ?? t('auth.verifiedUser')

  const leaveSession = () => {
    signOut()
    navigate('/', { replace: true })
  }

  return <main className="auth-page">
    <div className="auth-top-actions">
      <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button>
      <button className="icon-button auth-theme-toggle" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        <span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span>
      </button>
    </div>
    <section className="auth-shell access-denied-shell" aria-labelledby="access-denied-title">
      <div className="access-denied-content">
        <div className="auth-brand-lockup"><span className="brand-mark"><span>I</span><i /></span><strong>IOMSTO</strong></div>
        <div>
          <span className="eyebrow">{t('auth.accessDeniedEyebrow')}</span>
          <h1 id="access-denied-title">
            {reason === 'denied' ? t('auth.permissionDeniedTitle') : t('auth.accessDeniedTitle')}
          </h1>
          <p>
            {reason === 'denied' ? t('auth.permissionDeniedDescription') : t('auth.accessDeniedDescription')}
          </p>
        </div>
        <div className="auth-error" role="status">{t('auth.currentUserLabel')}: <strong>{displayName}</strong></div>
        <div className="auth-error" role="alert">
          {reason === 'denied' ? t('auth.permissionDenied') : t('auth.accessDeniedContractGap')}
        </div>
        <button type="button" className="button button-primary auth-submit" data-testid="signout" onClick={leaveSession}>{t('auth.signOut')}</button>
      </div>
    </section>
  </main>
}

export function SessionVerificationPage() {
  const { retryUserVerification, signOut, verificationError } = useAuth()
  const { t, lang, setLang, theme, setTheme } = usePreferences()
  const navigate = useNavigate()
  const leaveSession = () => {
    signOut()
    navigate('/', { replace: true })
  }
  const message = verificationError === 'forbidden'
    ? t('auth.verificationForbidden')
    : verificationError === 'unauthorized'
      ? t('auth.sessionExpired')
      : t('auth.verificationFailedDescription')

  return <main className="auth-page">
    <div className="auth-top-actions">
      <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{t('topbar.language')}</button>
      <button className="icon-button auth-theme-toggle" data-testid="theme-toggle" aria-label={t('topbar.theme')} title={t('topbar.theme')} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        <span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span>
      </button>
    </div>
    <section className="auth-shell access-denied-shell" aria-labelledby="verification-title">
      <div className="access-denied-content">
        <div className="auth-brand-lockup"><span className="brand-mark"><span>I</span><i /></span><strong>IOMSTO</strong></div>
        <div>
          <span className="eyebrow">{t('auth.accessDeniedEyebrow')}</span>
          <h1 id="verification-title">{t('auth.verificationFailedTitle')}</h1>
          <p>{message}</p>
        </div>
        <div className="auth-error" role="alert">{t('auth.verificationFailedNotice')}</div>
        <button type="button" className="button button-primary auth-submit" data-testid="retry-user-verification" onClick={() => { void retryUserVerification() }}>{t('auth.retryVerification')}</button>
        <button type="button" className="button button-ghost auth-submit" data-testid="signout" onClick={leaveSession}>{t('auth.signOut')}</button>
      </div>
    </section>
  </main>
}
