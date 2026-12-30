export type NotificationResponse = {
  id: number
  type: string
  title: string
  body: string
  relatedEntityType?: string | null
  relatedEntityId?: string | null
  createdAt: string
  readAt?: string | null
}
