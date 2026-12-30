import { httpClient } from '@/api/httpClient.ts'
import type { NotificationResponse } from '@/api/types/notifications.ts'

export const notificationsApi = {
  list: (query: { page?: number; pageSize?: number; unreadOnly?: boolean } = {}) => {
    const params = new URLSearchParams({
      page: String(query.page ?? 1),
      pageSize: String(query.pageSize ?? 100),
      unreadOnly: String(query.unreadOnly ?? false),
    })
    return httpClient<{ items: NotificationResponse[]; page: number; pageSize: number; totalCount: number; unreadCount: number }>(`/api/notifications?${params}`)
  },
  markRead: (id: number) => httpClient<void>(`/api/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => httpClient<void>('/api/notifications/read-all', { method: 'POST' }),
}
