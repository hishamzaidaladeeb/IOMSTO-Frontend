import type { AuthSession } from '../../auth/session.ts'
import type { NotificationFilters, NotificationPage, NotificationResponse } from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isPage, isRecord } from '../validation.ts'

function isNotification(value: unknown): value is NotificationResponse {
  return isRecord(value)
    && isOptionalInteger(value.id)
    && isOptionalString(value.type)
    && isOptionalString(value.title)
    && isOptionalString(value.body)
    && isOptionalString(value.relatedEntityType)
    && isOptionalString(value.relatedEntityId)
    && isOptionalString(value.createdAt)
    && isOptionalString(value.readAt)
}

export function createNotificationService(client: ApiClient) {
  return {
    listNotifications(session: AuthSession, filters: NotificationFilters = {}, onUnauthorized?: () => void) {
      const query = client.queryString({
        unreadOnly: filters.unreadOnly,
        page: filters.page,
        pageSize: filters.pageSize,
      })
      return client.json(`/api/notifications${query}`, (value): value is NotificationPage =>
        isPage(value, isNotification), { session, onUnauthorized })
    },
    getUnreadNotificationCount(session: AuthSession, onUnauthorized?: () => void) {
      return client.json('/api/notifications/unread-count',
        (value): value is number => isInteger(value) && value >= 0,
        { session, onUnauthorized })
    },
    markNotificationRead(session: AuthSession, id: number, onUnauthorized?: () => void) {
      return client.request(`/api/notifications/${id}/read`, {
        method: 'POST', session, onUnauthorized, expectedStatus: 200,
      }).then(() => undefined)
    },
    markAllNotificationsRead(session: AuthSession, onUnauthorized?: () => void) {
      return client.request('/api/notifications/read-all', {
        method: 'POST', session, onUnauthorized, expectedStatus: 200,
      }).then(() => undefined)
    },
  }
}
