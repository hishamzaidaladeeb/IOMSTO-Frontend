import { httpClient } from '@/api/httpClient.ts'
import type { EmployeeCreationEditableFields, EmployeeCreationFinalizationResponse, EmployeeCreationInboxItem, EmployeeCreationRequest, InternalHiringRequisition } from '@/api/types/employeeCreation.ts'

export const employeeCreationApi = {
  list: (assignedToMe = false) => httpClient<EmployeeCreationInboxItem[]>(`/api/employee-creation-requests?assignedToMe=${assignedToMe}`),
  mine: () => httpClient<EmployeeCreationInboxItem[]>('/api/employee-creation-requests/mine'),
  get: (id: number) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}`),
  createInternal: (request: EmployeeCreationEditableFields & { jobRequisitionId: number }) =>
    httpClient<EmployeeCreationRequest>('/api/employee-creation-requests/internal', { method: 'POST', body: request }),
  createFromHiringRequest: (request: EmployeeCreationEditableFields & { hiringRequestId: number }) =>
    httpClient<EmployeeCreationRequest>('/api/employee-creation-requests/from-hiring-request', { method: 'POST', body: request }),
  update: (id: number, request: EmployeeCreationEditableFields) =>
    httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}`, { method: 'PUT', body: request }),
  submit: (id: number) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/submit`, { method: 'POST' }),
  approve: (id: number) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/approve`, { method: 'POST' }),
  return: (id: number, reason: string) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/return`, { method: 'POST', body: { reason } }),
  reject: (id: number, reason: string) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/reject`, { method: 'POST', body: { reason } }),
  cancel: (id: number) => httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/cancel`, { method: 'POST' }),
  reassign: (id: number, assignedToUserId: string, reason: string) =>
    httpClient<EmployeeCreationRequest>(`/api/employee-creation-requests/${id}/reassign`, { method: 'POST', body: { assignedToUserId, reason } }),
  finalize: (id: number) => httpClient<EmployeeCreationFinalizationResponse>(`/api/employee-creation-requests/${id}/finalize`, { method: 'POST' }),
}
export const employeeHiringApi = {
  requisitions: () => httpClient<InternalHiringRequisition[]>('/api/employees/hiring-requisitions'),
  internalFulfillmentRequisitions: () =>
    httpClient<InternalHiringRequisition[]>('/api/employees/hiring-requisitions/internal-fulfillment'),
}
