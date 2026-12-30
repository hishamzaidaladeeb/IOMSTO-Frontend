import { httpBlobClient, httpClient } from '@/api/httpClient.ts'
import type { CandidateApplication, CandidateApplicationStatus, CandidateDocument, CandidateStageHistory } from '@/api/types/candidates.ts'

export const candidateApplicationsApi = {
  list: (requisitionId: number) => httpClient<CandidateApplication[]>(`/api/job-requisitions/${requisitionId}/applications`),
  create: (requisitionId: number, request: { fullName: string; email: string }) =>
    httpClient<CandidateApplication>(`/api/job-requisitions/${requisitionId}/applications`, { method: 'POST', body: request }),
  changeStatus: (requisitionId: number, applicationId: number, status: CandidateApplicationStatus, reason?: string) =>
    httpClient<CandidateApplication>(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/status`, { method: 'POST', body: { status, reason } }),
  stageHistory: (requisitionId: number, applicationId: number) => httpClient<CandidateStageHistory[]>(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/stage-history`),
}

export const candidateDocumentsApi = {
  list: (requisitionId: number, applicationId: number, includeHistory = false) => httpClient<CandidateDocument[]>(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/documents?includeHistory=${includeHistory}`),
  upload: (requisitionId: number, applicationId: number, file: File, documentType = 'CV') => {
    const body = new FormData()
    body.append('file', file)
    body.append('documentType', documentType)
    body.append('title', file.name)
    return httpClient<CandidateDocument>(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/documents`, { method: 'POST', body })
  },
  download: (requisitionId: number, applicationId: number, documentId: number) => httpBlobClient(`/api/job-requisitions/${requisitionId}/applications/${applicationId}/documents/${documentId}/content`),
}
