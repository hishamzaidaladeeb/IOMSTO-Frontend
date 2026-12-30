import { httpClient } from '@/api/httpClient.ts'
import type { HiringRequestRecord } from '@/api/types/hiring.ts'

export const hiringApi = {
  list: () => httpClient<HiringRequestRecord[]>('/api/hiring-requests'),
  create: (request: { candidateApplicationId: number; jobOfferId: number }) =>
    httpClient<HiringRequestRecord>('/api/hiring-requests', { method: 'POST', body: request }),
  approve: (id: number, reason?: string) =>
    httpClient<HiringRequestRecord>(`/api/hiring-requests/${id}/approve`, { method: 'POST', body: { reason } }),
  reject: (id: number, reason: string) =>
    httpClient<HiringRequestRecord>(`/api/hiring-requests/${id}/reject`, { method: 'POST', body: { reason } }),
}
