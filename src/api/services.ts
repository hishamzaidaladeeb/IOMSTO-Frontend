import { httpClient } from './httpClient'
import type { Account } from '../services/identity'
import type { Employee, Entry } from '../types/hr'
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

export type EmployeeCreationRequest = {
  id: number
  requestType: 'INTERNAL' | 'RECRUITMENT'
  status: string
  departmentId: number
  departmentName: string
  jobRequisitionId: number
  hiringRequestId?: number | null
  requesterUserId: string
  requesterEmployeeId?: number | null
  employeeNumber: string
  fullName: string
  nationalNumber?: string | null
  birthDate?: string | null
  email?: string | null
  phone?: string | null
  startDate?: string | null
  departmentCode: string
  positionCode: string
  employmentTypeCode?: string | null
  workPatternCode: string
  supervisorEmployeeId?: number | null
  employeeId?: number | null
  createdAt: string
  submittedAt?: string | null
  completedAt?: string | null
  currentStepCode?: string | null
  awaitingAssignment: boolean
  returnReason?: string | null
  creationFailureCode?: string | null
  activeApproverUserIds: string[]
  approvals: Array<{
    workflowInstanceId: number
    stepInstanceId: number
    stepCode: string
    assignedToUserId: string
    decidedByUserId: string
    decision: string
    comments?: string | null
    decidedAt: string
  }>
  events: Array<{
    workflowInstanceId: number
    eventId: number
    eventType: string
    actorUserId?: string | null
    eventData: string
    occurredAt: string
  }>
}

export type EmployeeCreationInboxItem = Pick<EmployeeCreationRequest,
  'id' | 'requestType' | 'status' | 'departmentId' | 'departmentName' | 'employeeNumber'
  | 'fullName' | 'requesterUserId' | 'createdAt' | 'submittedAt' | 'currentStepCode' | 'awaitingAssignment'> & {
    assignedToCurrentUser: boolean
  }

export type EmployeeCreationEditableFields = {
  employeeNumber: string
  fullName: string
  nationalNumber?: string
  birthDate?: string
  email?: string
  phone?: string
  startDate?: string
  departmentCode: string
  positionCode: string
  employmentTypeCode?: string
  workPatternCode: string
  supervisorEmployeeId?: number
}

export type DepartmentRoleAssignment = {
  id: number
  userId: string
  roleName: string
  departmentId: number
  effectiveFrom: string
  effectiveTo?: string | null
  reason: string
  assignmentKind?: 'PRIMARY' | 'ALTERNATE' | null
  assignmentPriority?: number | null
  employeeId?: number | null
  status: string
  isCurrentlyEffective: boolean
  assignedByUserId: string
  assignedAt: string
  cancelledAt?: string | null
  cancelledByUserId?: string | null
  cancellationReason?: string | null
}

export type DepartmentRoleAssignmentAudit = {
  actionType: string
  actorUserId?: string | null
  occurredAt: string
  reason?: string | null
  oldValues?: string | null
  newValues?: string | null
}

export type HiringRequestRecord = {
  id: number
  candidateApplicationId: number
  jobOfferId: number
  status: string
  rejectionReason?: string | null
  employeeId?: number | null
  approvals: Array<{
    id: number
    stepOrder: number
    stepCode: string
    approverRole: string
    decision: string
    decidedByUserId?: string | null
    decidedAt?: string | null
    reason?: string | null
  }>
}

export type InternalHiringRequisition = {
  jobRequisitionId: number
  jobTitle: string
  departmentId: number
  departmentCode: string
  departmentName: string
  positionId?: number | null
  positionCode?: string | null
  employmentTypeId?: number | null
  employmentTypeCode?: string | null
  workPatternCode: string
  targetStartDate?: string | null
  vacancyCount: number
  hiredCount: number
  remainingVacancies: number
}

export type CandidateApplication = {
  id: number
  jobRequisitionId: number
  candidateId: number
  fullName: string
  email: string
  status: string
  appliedAt: string
}

export type CandidateInterview = {
  id: number
  candidateApplicationId: number
  scheduledStart: string
  scheduledEnd: string
  mode: string
  status: string
  result: string
  notes?: string | null
}

export type JobOffer = {
  id: number
  candidateApplicationId: number
  offerNumber: string
  status: string
  offeredJobTitle: string
  issuedAt?: string | null
  expiresAt?: string | null
  respondedAt?: string | null
}

export type Vacancy = {
  id: number
  jobTitle: string
  vacancyCount: number
  departmentName: string
  employmentTypeName?: string | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  targetStartDate?: string | null
  openedAt?: string | null
}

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
  finalize: (id: number) => httpClient<{ request: EmployeeCreationRequest; employee: unknown }>(`/api/employee-creation-requests/${id}/finalize`, { method: 'POST' }),
}

export const departmentRoleAssignmentsApi = {
  list: (departmentId: number) => httpClient<DepartmentRoleAssignment[]>(`/api/iam/department-role-assignments/department/${departmentId}`),
  create: (request: {
    userId: string
    roleName: 'DepartmentHead'
    departmentId: number
    effectiveFrom: string
    effectiveTo?: string
    reason: string
    assignmentKind: 'PRIMARY' | 'ALTERNATE'
    assignmentPriority?: number
  }) => httpClient<DepartmentRoleAssignment>('/api/iam/department-role-assignments', { method: 'POST', body: request }),
  revise: (id: number, request: { effectiveFrom: string; effectiveTo?: string; assignmentPriority?: number; reason: string }) =>
    httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}`, { method: 'PUT', body: request }),
  end: (id: number, reason: string) => httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}/end`, { method: 'POST', body: { reason } }),
  cancel: (id: number, reason: string) => httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}/cancel`, { method: 'POST', body: { reason } }),
  history: (id: number) => httpClient<DepartmentRoleAssignmentAudit[]>(`/api/iam/department-role-assignments/${id}/history`),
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
  list: () => httpClient<HiringRequestRecord[]>('/api/hiring-requests'),
  create: (request: { candidateApplicationId: number; jobOfferId: number }) =>
    httpClient<HiringRequestRecord>('/api/hiring-requests', { method: 'POST', body: request }),
  approve: (id: number, reason?: string) =>
    httpClient<HiringRequestRecord>(`/api/hiring-requests/${id}/approve`, { method: 'POST', body: { reason } }),
  reject: (id: number, reason: string) =>
    httpClient<HiringRequestRecord>(`/api/hiring-requests/${id}/reject`, { method: 'POST', body: { reason } }),
}

export const employeeHiringApi = {
  requisitions: () => httpClient<InternalHiringRequisition[]>('/api/employees/hiring-requisitions'),
}

export const candidateApplicationsApi = {
  list: (requisitionId: number) => httpClient<CandidateApplication[]>(`/api/job-requisitions/${requisitionId}/applications`),
  create: (requisitionId: number, request: { fullName: string; email: string }) =>
    httpClient<CandidateApplication>(`/api/job-requisitions/${requisitionId}/applications`, { method: 'POST', body: request }),
  changeStatus: (requisitionId: number, applicationId: number, status: string, reason?: string) =>
    httpClient<CandidateApplication>(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/status`, { method: 'POST', body: { status, reason } }),
}

export const recruitmentApi = {
  scheduleInterview: (applicationId: number, request: {
    candidateApplicationId: number; scheduledStart: string; scheduledEnd: string; timeZoneId: string; interviewMode: string; locationOrMeetingLink?: string
  }) => httpClient<CandidateInterview>(`/api/recruitment/applications/${applicationId}/interviews`, { method: 'POST', body: request }),
  interviews: (applicationId: number) => httpClient<CandidateInterview[]>(`/api/recruitment/applications/${applicationId}/interviews`),
  completeInterview: (interviewId: number, request: { result: string; notes?: string }) =>
    httpClient<CandidateInterview>(`/api/recruitment/interviews/${interviewId}/complete`, { method: 'POST', body: request }),
  createOffer: (request: {
    candidateApplicationId: number; offerNumber: string; offeredJobTitle: string; departmentId: number;
    positionId?: number; jobTitleId?: number; employmentTypeId?: number; proposedStartDate?: string;
    currencyCode?: string; salaryBasis?: string; proposedSalary?: number; expiresAt?: string
  }) => httpClient<JobOffer>('/api/recruitment/offers', { method: 'POST', body: request }),
  sendOffer: (offerId: number) => httpClient<JobOffer>(`/api/recruitment/offers/${offerId}/send`, { method: 'POST' }),
  respondToOffer: (offerId: number, status: 'ACCEPTED' | 'DECLINED', reason?: string) =>
    httpClient<JobOffer>(`/api/recruitment/offers/${offerId}/respond`, { method: 'POST', body: { status, reason } }),
}

export const vacanciesApi = {
  list: (page = 1, pageSize = 100) => httpClient<{ items: Vacancy[]; page: number; pageSize: number; totalCount: number; totalPages: number }>(`/api/vacancies?page=${page}&pageSize=${pageSize}`),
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
