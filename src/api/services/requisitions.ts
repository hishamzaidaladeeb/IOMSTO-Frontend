import { httpClient } from '@/api/httpClient.ts'
import type { JobRequisitionLookups, JobRequisitionResponse, JobRequisitionType } from '@/api/types/requisitions.ts'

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
  lookups: (departmentId?: number) => httpClient<JobRequisitionLookups>(`/api/job-requisitions/lookups${departmentId ? `?departmentId=${departmentId}` : ''}`),
  create: (request: {
    departmentId: number
    requestType: JobRequisitionType
    positionId?: number
    jobTitleId?: number
    jobTitle: string
    vacancyCount: number
    employmentTypeId?: number
    jobDescription?: string
    requiredQualifications?: string
    recruitmentEvaluationTemplateId?: number
    targetStartDate?: string
    priority?: string
    needReason?: string
    justification?: string
    requiredQualification?: string
    minimumExperienceYears?: number
    requiredSkills?: string
    responsibilities?: string
    internalCoverageReason?: string
    workNature?: string
    workPattern?: string
    requiredCertificates?: string
  }) => httpClient<JobRequisitionResponse>('/api/job-requisitions', { method: 'POST', body: request }),
  update: (id: number, request: {
    requestType: JobRequisitionType
    positionId?: number
    jobTitleId?: number
    jobTitle: string
    vacancyCount: number
    employmentTypeId?: number
    jobDescription?: string
    requiredQualifications?: string
    recruitmentEvaluationTemplateId?: number
    targetStartDate?: string
    priority?: string
    needReason?: string
    justification?: string
    requiredQualification?: string
    minimumExperienceYears?: number
    requiredSkills?: string
    responsibilities?: string
    internalCoverageReason?: string
    workNature?: string
    workPattern?: string
    requiredCertificates?: string
  }) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}`, { method: 'PUT', body: request }),
  submit: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/submit`, { method: 'POST' }),
  approve: (id: number, comment?: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/approve`, { method: 'POST', ...(comment?.trim() ? { body: { comment: comment.trim() } } : {}) }),
  reject: (id: number, reason: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/reject`, { method: 'POST', body: { reason } }),
  requestChanges: (id: number, comment: string) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/request-changes`, { method: 'POST', body: { comment } }),
  open: (id: number) => httpClient<JobRequisitionResponse>(`/api/job-requisitions/${id}/open`, { method: 'POST' }),
}
