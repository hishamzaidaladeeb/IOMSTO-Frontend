import { httpClient } from '@/api/httpClient.ts'
import type { CandidateEvaluation } from '@/api/types/candidates.ts'
import type { CandidateInterview, CandidatePortalDocument, CandidatePortalReceipt, CandidatePortalTracking, JobOffer, PublicVacancyPage, Vacancy } from '@/api/types/recruitment.ts'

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
  createEvaluation: (request: { candidateApplicationId: number; candidateInterviewId: number; recruitmentEvaluationTemplateId: number; recommendation?: string; evaluationNotes?: string; items: Array<{ criterionId: number; score: number; comments?: string }> }) => httpClient<CandidateEvaluation>('/api/recruitment/evaluations', { method: 'POST', body: request }),
  updateEvaluation: (evaluationId: number, request: { recommendation?: string; evaluationNotes?: string; items: Array<{ criterionId: number; score: number; comments?: string }> }) =>
    httpClient<CandidateEvaluation>(`/api/recruitment/evaluations/${evaluationId}`, { method: 'PUT', body: request }),
  submitEvaluation: (evaluationId: number) => httpClient<CandidateEvaluation>(`/api/recruitment/evaluations/${evaluationId}/submit`, { method: 'POST' }),
}

export const vacanciesApi = {
  list: (page = 1, pageSize = 100) => httpClient<PublicVacancyPage>(`/api/vacancies?page=${page}&pageSize=${pageSize}`),
}

export const careersApi = {
  listVacancies: (search: string, page = 1, pageSize = 9) => {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (search.trim()) query.set('search', search.trim())
    return httpClient<PublicVacancyPage>(`/api/vacancies?${query}`, { auth: false })
  },
  getVacancy: (vacancyId: number) =>
    httpClient<Vacancy>(`/api/vacancies/${vacancyId}`, { auth: false }),
  submitApplication: (vacancyId: number, request: { fullName: string; email: string }) =>
    httpClient<CandidatePortalReceipt>(`/api/careers/vacancies/${vacancyId}/applications`, {
      method: 'POST',
      body: request,
      auth: false,
    }),
  trackApplication: (reference: string, accessToken: string) =>
    httpClient<CandidatePortalTracking>(
      `/api/careers/applications/${encodeURIComponent(reference)}/tracking`,
      { headers: { 'X-Candidate-Access-Token': accessToken }, auth: false },
    ),
  uploadDocument: (reference: string, accessToken: string, file: File, documentType: string) => {
    const body = new FormData()
    body.append('file', file)
    body.append('documentType', documentType)
    body.append('title', file.name)
    return httpClient<CandidatePortalDocument>(
      `/api/careers/applications/${encodeURIComponent(reference)}/documents`,
      {
        method: 'POST',
        body,
        headers: { 'X-Candidate-Access-Token': accessToken },
        auth: false,
      },
    )
  },
}
