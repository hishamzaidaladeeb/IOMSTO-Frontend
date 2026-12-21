import { httpClient } from './httpClient'
import type { Account } from '../services/identity'
import type { Employee, Entry } from '../types/hr'
import type { HiringRequest } from '../services/identity'
import type { Project, Correction, Rules } from '../services/operations'
import type { Service } from '../services/transactions'

// TODO(API Integration): replace each path only after the ASP.NET Core controller/OpenAPI contract is provided.
export const authApi = {
  login: (request: { userName: string; password: string }) => httpClient<{ accessToken: string; tokenType: string; expiresAt: string; mustChangePassword: boolean }>('/api/auth/login', { method: 'POST', body: request }),
  logout: () => httpClient<void>('/api/auth/logout', { method: 'POST' }),
  me: () => httpClient<{ userId: string; employeeId: number | null; username: string; fullName: string | null; roles: string[]; permissions: string[]; mustChangePassword: boolean; accessScope?: { departments: Array<{ departmentId: number; departmentCode?: string; departmentName?: string }> } }>('/api/auth/me'),
}

export const employeesApi = {
  list: (query: { search?: string; departmentId?: number; jobTitleId?: number; status?: string; page?: number; pageSize?: number } = {}) => {
    const params = new URLSearchParams()
    if (query.search) params.set('search', query.search)
    if (query.departmentId) params.set('departmentId', String(query.departmentId))
    if (query.jobTitleId) params.set('jobTitleId', String(query.jobTitleId))
    if (query.status) params.set('status', query.status)
    params.set('page', String(query.page ?? 1))
    params.set('pageSize', String(query.pageSize ?? 100))
    const suffix = params.toString()
    return httpClient<{ items: Employee[]; page: number; pageSize: number; totalCount: number }>(`/api/employees${suffix ? `?${suffix}` : ''}`)
  },
  get: (id: string) => httpClient<Employee>(`/api/employees/${encodeURIComponent(id)}`),
  create: (request: unknown) => httpClient<Employee>('/employees', { method: 'POST', body: request }),
  update: (id: string, request: unknown) => httpClient<Employee>(`/api/employees/${encodeURIComponent(id)}`, { method: 'PUT', body: request }),
}

export const recordsApi = {
  list: (resource: string) => httpClient<Entry[]>(`/${encodeURIComponent(resource)}`), // TODO: endpoint and DTO per HR resource are unconfirmed.
}

export type JobRequisitionType = 'INTERNAL' | 'RECRUITMENT'

export type JobRequisitionResponse = {
  id: number
  departmentId: number
  positionId?: number | null
  jobTitleId?: number | null
  jobTitle: string
  vacancyCount: number
  employmentTypeId?: number | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  recruitmentEvaluationTemplateId?: number | null
  requestType?: JobRequisitionType | null
  targetStartDate?: string | null
  requestedByEmployeeId?: number | null
  createdAt: string
  openedAt?: string | null
  closedAt?: string | null
  requisitionStatus: string
  currentStage?: string | null
  currentAssigneeUserIds: string[]
  awaitingAssignment: boolean
  approvalHistory: Array<{
    stepCode: string
    stepName: string
    decision: string
    actorUserId?: string | null
    comment?: string | null
    decidedAt?: string | null
  }>
  allowedActions: string[]
}

export const requisitionsApi = {
  list: (query: { search?: string; status?: string; departmentId?: number; createdFrom?: string; createdTo?: string; page?: number; pageSize?: number } = {}) => {
    const params = new URLSearchParams({ page: String(query.page ?? 1), pageSize: String(query.pageSize ?? 100) })
    if (query.search) params.set('search', query.search)
    if (query.status) params.set('status', query.status)
    if (query.departmentId) params.set('departmentId', String(query.departmentId))
    if (query.createdFrom) params.set('createdFrom', query.createdFrom)
    if (query.createdTo) params.set('createdTo', query.createdTo)
    return httpClient<{ items: JobRequisitionResponse[]; page: number; pageSize: number; totalCount: number; totalPages: number }>(`/api/job-requisitions?${params}`)
  },
  pending: () => httpClient<JobRequisitionResponse[]>('/api/job-requisitions/pending'),
  pendingReview: () => httpClient<JobRequisitionResponse[]>('/api/job-requisitions/pending-review'),
  get: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}`),
  create: (request: { departmentId: number; requestType: JobRequisitionType; jobTitle: string; vacancyCount: number; jobDescription?: string }) => httpClient<JobRequisitionResponse>('/api/job-requisitions', { method: 'POST', body: request }),
  update: (id: number, request: { requestType: JobRequisitionType; jobTitle: string; vacancyCount: number; jobDescription?: string }) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}`, { method: 'PUT', body: request }),
  submit: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/submit`, { method: 'POST' }),
  approve: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/approve`, { method: 'POST' }),
  reject: (id: number, reason: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/reject`, { method: 'POST', body: { reason } }),
  requestChanges: (id: number, comment: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/request-changes`, { method: 'POST', body: { comment } }),
  activate: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/activate`, { method: 'POST' }),
  executiveDecision: (id: number, decision: 'APPROVE'|'REJECT'|'RETURN', reason: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/executive-decision`, { method: 'POST', body: { decision, reason } }),
}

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

export const hrDashboardApi = {
  employeeSummary: () => httpClient<{ totalEmployees:number; activeEmployees:number; inactiveEmployees:number; newEmployeesThisMonth:number }>('/api/hr/dashboard/employees-summary'),
  employeeGrowth: (period: '3m'|'6m'|'12m' = '6m') => httpClient<{ period:string; data:Array<{ month:string; newEmployees:number; totalEmployees:number }> }>(`/api/hr/dashboard/employees-growth?period=${period}`),
  recruitmentSummary: () => httpClient<{ totalApplications:number; newApplications:number; underReview:number; interviewing:number; offersSent:number; hired:number; rejected:number }>('/api/hr/dashboard/recruitment-summary'),
  attendanceSummary: () => httpClient<{ date:string; expectedEmployees:number; present:number; late:number; absent:number; pendingCheckout:number; attendanceRate:number }>('/api/hr/dashboard/attendance-summary'),
  attendanceDistribution: () => httpClient<{ date:string; totalExpected:number; distribution:Array<{status:string;count:number;percentage:number}> }>('/api/hr/dashboard/attendance-distribution'),
  leaveSummary: () => httpClient<{ totalRequests:number; pending:number; approved:number; rejected:number; cancelled:number }>('/api/hr/dashboard/leaves-summary'),
  pendingRequests: (page = 1, pageSize = 10) => httpClient<{ totalCount:number; items:Array<{requestId:number;requestType:string;title:string;submittedBy:string;submittedAt:string;status:string;actionUrl?:string|null}>; page:number; pageSize:number }>(`/api/hr/dashboard/pending-requests?page=${page}&pageSize=${pageSize}`),
  notificationsSummary: () => httpClient<{ totalNotifications:number; unreadCount:number; readCount:number }>('/api/hr/dashboard/notifications-summary'),
}

export const hiringApi = {
  list: () => requisitionsApi.list().then(page => page.items as unknown as HiringRequest[]),
  create: (request: { departmentId:number;requestType:JobRequisitionType;jobTitle:string;vacancyCount:number;jobDescription?:string }) => requisitionsApi.create(request),
  decide: (id: number, request: { decision: 'APPROVE'|'REJECT'|'RETURN'; reason: string }) => requisitionsApi.executiveDecision(id, request.decision, request.reason),
}

export const attendanceApi = {
  list: () => httpClient<Entry[]>('/attendance'),
  save: (request: unknown) => httpClient<Entry>('/attendance', { method: 'POST', body: request }),
  corrections: () => httpClient<Correction[]>('/attendance/corrections'),
}


export const projectsApi = {
  list: () => httpClient<Project[]>('/projects'),
  save: (request: unknown) => httpClient<Project>('/projects', { method: 'POST', body: request }),
}

export const transactionsApi = {
  list: (unit: string) => httpClient<Service[]>(`/${encodeURIComponent(unit)}`),
  create: (unit: string, request: unknown) => httpClient<Service>(`/${encodeURIComponent(unit)}`, { method: 'POST', body: request }),
  advance: (unit: string, id: string, request: unknown) => httpClient<Service>(`/${encodeURIComponent(unit)}/${encodeURIComponent(id)}/actions`, { method: 'POST', body: request }),
}

export const settingsApi = {
  get: () => httpClient<Rules>('/settings/operations'),
  update: (request: Rules) => httpClient<Rules>('/settings/operations', { method: 'PUT', body: request }),
}
