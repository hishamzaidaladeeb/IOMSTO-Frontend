import { useCallback, useEffect, useState } from 'react'
import type { AuthSession } from '../auth/session'
import { apiErrorMessage } from '../api/client'
import type { NotificationPage, NotificationResponse } from '../api/contracts'
import { notificationApi } from '../api/service'
import { usePreferences } from '../preferences'

type Props = {
  session: AuthSession
  onUnauthorized: () => void
}

const pageSize = 20

function dateLabel(value: string | null | undefined, lang: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function NotificationCenter({ session, onUnauthorized }: Props) {
  const { t, lang } = usePreferences()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationResponse[]>([])
  const [pageData, setPageData] = useState<NotificationPage | null>(null)
  const [requestedPage, setRequestedPage] = useState(1)
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [count, page] = await Promise.all([
        notificationApi.getUnreadNotificationCount(session, onUnauthorized),
        notificationApi.listNotifications(session, { page: requestedPage, pageSize }, onUnauthorized),
      ])
      setUnreadCount(count)
      setItems(page.items ?? [])
      setPageData(page)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setLoading(false)
    }
  }, [onUnauthorized, requestedPage, session, t])

  useEffect(() => {
    void load()
  }, [load])

  const markRead = async (id: number) => {
    setBusy(true)
    setError(null)
    try {
      await notificationApi.markNotificationRead(session, id, onUnauthorized)
      setItems((current) => current.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item))
      setUnreadCount((current) => Math.max(0, current - 1))
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setBusy(false)
    }
  }

  const markAllRead = async () => {
    setBusy(true)
    setError(null)
    try {
      await notificationApi.markAllNotificationsRead(session, onUnauthorized)
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
      setUnreadCount(0)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setBusy(false)
    }
  }

  const currentPage = pageData?.page ?? requestedPage
  const totalPages = pageData?.totalCount !== undefined
    && pageData.pageSize !== undefined
    && pageData.pageSize > 0
    ? Math.ceil(pageData.totalCount / pageData.pageSize)
    : null

  return <div className="notification-wrap">
    <button
      className="icon-button notification-button"
      type="button"
      aria-label={t('notifications.title')}
      aria-expanded={open}
      aria-controls="backend-notification-popover"
      data-testid="notification-toggle"
      onClick={() => setOpen((current) => !current)}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      {unreadCount > 0 && <span className="notification-count" aria-label={t('notifications.unreadCount', { count: unreadCount })}>
        {unreadCount > 99 ? '99+' : unreadCount}
      </span>}
    </button>
    {open && <section
      className="notification-popover backend-notification-popover"
      id="backend-notification-popover"
      role="region"
      aria-label={t('notifications.title')}
    >
      <div className="popover-head">
        <strong>{t('notifications.title')}</strong>
        <button type="button" onClick={() => setOpen(false)} aria-label={t('action.close')}>×</button>
      </div>
      {unreadCount > 0 && <button className="notification-mark-all" type="button" disabled={busy} onClick={() => void markAllRead()}>
        {busy ? t('common.saving') : t('notifications.markAllRead')}
      </button>}
      {error && <div className="form-error notification-error" role="alert">
        <span>{error}</span><button type="button" className="button button-ghost" onClick={() => void load()} disabled={loading}>{t('common.retry')}</button>
      </div>}
      {loading
        ? <p className="notification-state" role="status">{t('common.loading')}</p>
        : !error && items.length === 0
          ? <p className="notification-state">{t('notifications.empty')}</p>
          : <ul className="backend-notification-list">{items.map((item, index) => (
            <li className={`backend-notification-item${item.readAt ? ' is-read' : ''}`} key={item.id ?? `${item.createdAt ?? 'notification'}-${index}`}>
              <div>
                <strong>{item.title || item.type || t('notifications.untitled')}</strong>
                {item.body && <p>{item.body}</p>}
                {item.createdAt && <small>{dateLabel(item.createdAt, lang === 'ar' ? 'ar' : 'en')}</small>}
              </div>
              {!item.readAt && item.id !== undefined && <button type="button" className="button button-ghost" disabled={busy} onClick={() => {
                if (item.id !== undefined) void markRead(item.id)
              }}>
                {t('notifications.markRead')}
              </button>}
            </li>
          ))}</ul>}
      {!loading && !error && totalPages !== null && totalPages > 1 && <div className="notification-pagination">
        <button type="button" className="button button-ghost" disabled={busy || currentPage <= 1} onClick={() => setRequestedPage(currentPage - 1)}>
          {t('recruitment.previous')}
        </button>
        <span>{t('notifications.pageOf', { page: currentPage, total: totalPages })}</span>
        <button type="button" className="button button-ghost" disabled={busy || currentPage >= totalPages} onClick={() => setRequestedPage(currentPage + 1)}>
          {t('recruitment.next')}
        </button>
      </div>}
    </section>}
  </div>
}
