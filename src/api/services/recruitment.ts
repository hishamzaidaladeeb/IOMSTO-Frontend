import type { AuthSession } from '../../auth/session.ts'
import type {
  CandidateApplicationResponse,
  CandidateDocumentResponse,
  CandidateInterviewResponse,
  ChangeApplicationStatusRequest,
  CompleteCandidateInterviewRequest,
  CreateJobOfferRequest,
  CreateJobRequisitionInput,
  CreateCandidateApplicationRequest,
  UploadCandidateDocumentRequest,
  ExecutiveJobRequisitionDecisionRequest,
  JobOfferResponse,
  JobRequisitionFilters,
  JobRequisitionInput,
  JobRequisitionPage,
  JobRequisitionResponse,
  OfferResponseRequest,
  RequestJobRequisitionChangesRequest,
  ScheduleCandidateInterviewRequest,
  UpdateJobRequisitionInput,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isPage, isRecord } from '../validation.ts'

function isJobRequisition(value: unknown): value is JobRequisitionResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isInteger(value.departmentId)
    && isOptionalString(value.jobTitle)
    && isInteger(value.vacancyCount)
    && isOptionalString(value.requisitionStatus)
    && isOptionalInteger(value.positionId)
    && isOptionalInteger(value.jobTitleId)
    && isOptionalInteger(value.employmentTypeId)
    && isOptionalString(value.jobDescription)
    && isOptionalString(value.requiredQualifications)
    && isOptionalInteger(value.recruitmentEvaluationTemplateId)
    && isOptionalString(value.targetStartDate)
    && isOptionalInteger(value.requestedByEmployeeId)
    && isOptionalString(value.createdAt)
    && isOptionalString(value.openedAt)
    && isOptionalString(value.closedAt)
}

function isCandidateApplication(value: unknown): value is CandidateApplicationResponse {
  return isRecord(value)
    && isOptionalInteger(value.id)
    && isOptionalInteger(value.jobRequisitionId)
    && isOptionalInteger(value.candidateId)
    && isOptionalString(value.fullName)
    && isOptionalString(value.email)
    && isOptionalString(value.status)
    && isOptionalString(value.appliedAt)
}

function isCandidateDocument(value: unknown): value is CandidateDocumentResponse {
  return isRecord(value)
    && isInteger(value.documentId)
    && typeof value.documentType === 'string'
    && isOptionalString(value.title)
    && isOptionalString(value.note)
    && typeof value.fileName === 'string'
    && typeof value.contentType === 'string'
    && isInteger(value.sizeBytes)
    && isInteger(value.versionNumber)
    && typeof value.status === 'string'
    && typeof value.isCurrent === 'boolean'
    && typeof value.submittedAt === 'string'
}

function isCandidateInterview(value: unknown): value is CandidateInterviewResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isInteger(value.candidateApplicationId)
    && typeof value.scheduledStart === 'string'
    && typeof value.scheduledEnd === 'string'
    && isOptionalString(value.mode)
    && isOptionalString(value.status)
    && isOptionalString(value.result)
    && isOptionalString(value.notes)
}

function isJobOffer(value: unknown): value is JobOfferResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isInteger(value.candidateApplicationId)
    && isOptionalString(value.offerNumber)
    && isOptionalString(value.status)
    && isOptionalString(value.offeredJobTitle)
    && isOptionalString(value.issuedAt)
    && isOptionalString(value.expiresAt)
    && isOptionalString(value.respondedAt)
}

const requisitionArray = (value: unknown): value is JobRequisitionResponse[] =>
  Array.isArray(value) && value.every(isJobRequisition)
const applicationArray = (value: unknown): value is CandidateApplicationResponse[] =>
  Array.isArray(value) && value.every(isCandidateApplication)
const candidateDocumentArray = (value: unknown): value is CandidateDocumentResponse[] =>
  Array.isArray(value) && value.every(isCandidateDocument)
const interviewArray = (value: unknown): value is CandidateInterviewResponse[] =>
  Array.isArray(value) && value.every(isCandidateInterview)

export function createRecruitmentService(client: ApiClient) {
  return {
    listJobRequisitions(session: AuthSession, filters: JobRequisitionFilters, onUnauthorized?: () => void, signal?: AbortSignal) {
      const query = client.queryString({
        Search: filters.search,
        Status: filters.status,
        DepartmentId: filters.departmentId,
        Page: filters.page,
        PageSize: filters.pageSize,
        CreatedFrom: filters.createdFrom,
        CreatedTo: filters.createdTo,
      })
      return client.json(`/api/job-requisitions${query}`, (value): value is JobRequisitionPage =>
        isPage(value, isJobRequisition), { session, onUnauthorized, signal })
    },
    listPendingJobRequisitions(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/job-requisitions/pending', requisitionArray, { session, onUnauthorized, signal })
    },
    getJobRequisition(session: AuthSession, id: number, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json(`/api/job-requisitions/${id}`, isJobRequisition, { session, onUnauthorized, signal })
    },
    createJobRequisition(session: AuthSession, input: CreateJobRequisitionInput, onUnauthorized?: () => void) {
      return client.json('/api/job-requisitions', isJobRequisition, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
    updateJobRequisition(session: AuthSession, id: number, input: UpdateJobRequisitionInput, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}`, isJobRequisition, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    submitJobRequisition(session: AuthSession, id: number, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}/submit`, isJobRequisition, { method: 'POST', session, onUnauthorized })
    },
    approveJobRequisition(session: AuthSession, id: number, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}/approve`, isJobRequisition, { method: 'POST', session, onUnauthorized })
    },
    executiveDecisionJobRequisition(
      session: AuthSession,
      id: number,
      input: ExecutiveJobRequisitionDecisionRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/job-requisitions/${id}/executive-decision`, isJobRequisition, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    rejectJobRequisition(session: AuthSession, id: number, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}/reject`, isJobRequisition, { method: 'POST', session, onUnauthorized })
    },
    requestJobRequisitionChanges(session: AuthSession, id: number, input: RequestJobRequisitionChangesRequest, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}/request-changes`, isJobRequisition, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    openJobRequisition(session: AuthSession, id: number, onUnauthorized?: () => void) {
      return client.json(`/api/job-requisitions/${id}/open`, isJobRequisition, { method: 'POST', session, onUnauthorized })
    },
    listCandidateApplications(session: AuthSession, jobRequisitionId: number, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json(`/api/job-requisitions/${jobRequisitionId}/applications`, applicationArray, { session, onUnauthorized, signal })
    },
    createCandidateApplication(
      session: AuthSession,
      jobRequisitionId: number,
      input: CreateCandidateApplicationRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/job-requisitions/${jobRequisitionId}/applications`, isCandidateApplication, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    updateCandidateApplicationStatus(
      session: AuthSession,
      jobRequisitionId: number,
      applicationId: number,
      input: ChangeApplicationStatusRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/job-requisitions/${jobRequisitionId}/applications/${applicationId}/status`, isCandidateApplication, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    uploadCandidateDocument(
      session: AuthSession,
      jobRequisitionId: number,
      applicationId: number,
      input: UploadCandidateDocumentRequest,
      onUnauthorized?: () => void,
    ) {
      const body = new FormData()
      body.append('DocumentType', input.documentType)
      body.append('file', input.file, input.fileName)
      if (input.title) body.append('Title', input.title)
      if (input.note) body.append('Note', input.note)
      return client.json(`/api/job-requisitions/${jobRequisitionId}/applications/${applicationId}/documents`, isCandidateDocument, {
        method: 'POST', body, session, onUnauthorized, expectedStatus: 201,
      })
    },
    listCandidateDocuments(
      session: AuthSession,
      jobRequisitionId: number,
      applicationId: number,
      includeHistory = false,
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({ includeHistory })
      return client.json(`/api/job-requisitions/${jobRequisitionId}/applications/${applicationId}/documents${query}`, candidateDocumentArray, {
        session, onUnauthorized, signal,
      })
    },
    downloadCandidateDocument(
      session: AuthSession,
      jobRequisitionId: number,
      applicationId: number,
      documentId: number,
      onUnauthorized?: () => void,
    ) {
      return client.blob(`/api/job-requisitions/${jobRequisitionId}/applications/${applicationId}/documents/${documentId}/content`, {
        session, onUnauthorized,
      })
    },
    listCandidateInterviews(session: AuthSession, applicationId: number, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json(`/api/recruitment/applications/${applicationId}/interviews`, interviewArray, { session, onUnauthorized, signal })
    },
    scheduleCandidateInterview(
      session: AuthSession,
      applicationId: number,
      input: ScheduleCandidateInterviewRequest,
      onUnauthorized?: () => void,
    ) {
      if (input.candidateApplicationId !== applicationId) {
        throw new TypeError('The candidateApplicationId in the body must match the route.')
      }
      return client.json(`/api/recruitment/applications/${applicationId}/interviews`, isCandidateInterview, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    completeCandidateInterview(
      session: AuthSession,
      interviewId: number,
      input: CompleteCandidateInterviewRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/recruitment/interviews/${interviewId}/complete`, isCandidateInterview, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    createJobOffer(session: AuthSession, input: CreateJobOfferRequest, onUnauthorized?: () => void) {
      return client.json('/api/recruitment/offers', isJobOffer, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    sendJobOffer(session: AuthSession, offerId: number, onUnauthorized?: () => void) {
      return client.json(`/api/recruitment/offers/${offerId}/send`, isJobOffer, {
        method: 'POST', session, onUnauthorized,
      })
    },
    respondToJobOffer(session: AuthSession, offerId: number, input: OfferResponseRequest, onUnauthorized?: () => void) {
      return client.json(`/api/recruitment/offers/${offerId}/respond`, isJobOffer, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
  }
}
