import { httpClient } from '@/api/httpClient.ts'

export const attendanceApi = {
  events: (from?: string, to?: string) => httpClient<unknown[]>(`/api/hr/attendance/events${from || to ? `?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}` : ''}`),
  days: (from?: string, to?: string) => httpClient<unknown[]>(`/api/hr/attendance/days${from || to ? `?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}` : ''}`),
  recordEvent: (request: { eventType: string; occurredAt: string; sourceReference?: string }) => httpClient<unknown>('/api/hr/attendance/events', { method: 'POST', body: request }),
  submitCorrection: (attendanceDayId: number, request: unknown) => httpClient<unknown>(`/api/hr/attendance/days/${attendanceDayId}/corrections`, { method: 'POST', body: request }),
  corrections: () => httpClient<unknown[]>('/api/hr/attendance/corrections/approvals'),
  decideCorrection: (id: number, request: { decision: string; reason?: string }) => httpClient<unknown>(`/api/hr/attendance/corrections/${id}/decision`, { method: 'POST', body: request }),
}
