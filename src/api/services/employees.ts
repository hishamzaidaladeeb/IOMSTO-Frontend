import type { AuthSession } from '../../auth/session.ts'
import type {
  ArchiveEmployeeDocumentRequest,
  CreateEmployeeRequest,
  EmployeeDetailsResponse,
  EmployeeDocumentResponse,
  EmployeeEmploymentUpdateRequest,
  EmployeeListItemResponse,
  EmployeePersonalUpdateRequest,
  EmployeeSearchFilters,
  EmployeeSearchItemResponse,
  EmployeeSearchPage,
  EmployeeDocumentVersionResponse,
  EmployeeEmploymentStatusUpdateRequest,
  EmployeeHistoryResponse,
  EmployeeSupervisorUpdateRequest,
  EmployeeTransferRequest,
  EmployeeTerminationRequest,
  TerminationReasonResponse,
  UploadEmployeeDocumentRequest,
  UploadEmployeeDocumentVersionRequest,
  HiredEmployeeResponse,
  HiringRequisitionResponse,
  EmployeeLifecycleResult,
  EmployeeJobChangeRequest,
  EmployeeAccountStatusResponse,
  EmployeeAccountStatusRequest,
  PasswordResetLinkRequest,
  PasswordChangeRequirementRequest,
  AuditLogEntryResponse,
  AuditLogPage,
  EmployeeRecruitmentDocumentResponse,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isPage, isRecord } from '../validation.ts'

function isEmployee(value: unknown): value is EmployeeListItemResponse {
  return isRecord(value)
    && isOptionalInteger(value.employeeId)
    && isOptionalString(value.employeeNumber)
    && isOptionalString(value.fullName)
    && isOptionalString(value.email)
    && isOptionalString(value.departmentName)
    && isOptionalString(value.jobTitle)
    && isOptionalString(value.employmentStatus)
}

function isHiringRequisition(value: unknown): value is HiringRequisitionResponse {
  return isRecord(value)
    && isOptionalInteger(value.jobRequisitionId)
    && isOptionalString(value.jobTitle)
    && isOptionalInteger(value.departmentId)
    && isOptionalString(value.departmentCode)
    && isOptionalString(value.departmentName)
    && isOptionalInteger(value.positionId)
    && isOptionalString(value.positionCode)
    && isOptionalInteger(value.employmentTypeId)
    && isOptionalString(value.employmentTypeCode)
    && isOptionalString(value.workPatternCode)
    && isOptionalString(value.targetStartDate)
    && isOptionalInteger(value.vacancyCount)
    && isOptionalInteger(value.hiredCount)
    && isOptionalInteger(value.remainingVacancies)
}

function isEmployeeSearchItem(value: unknown): value is EmployeeSearchItemResponse {
  return isEmployee(value)
}

function isEmployeeDetails(value: unknown): value is EmployeeDetailsResponse {
  if (!isRecord(value)
    || !isInteger(value.employeeId)
    || !isOptionalInteger(value.personId)
    || !isOptionalString(value.employeeNumber)
    || !isOptionalString(value.fullName)
    || !isOptionalString(value.nationalNumberMasked)
    || !isOptionalString(value.birthDate)
    || !isOptionalString(value.email)
    || !isOptionalString(value.phone)) return false

  if (value.employment !== undefined && value.employment !== null) {
    const employment = value.employment
    if (!isRecord(employment)
      || !isOptionalString(employment.departmentCode)
      || !isOptionalString(employment.departmentName)
      || !isOptionalString(employment.positionCode)
      || !isOptionalString(employment.positionName)
      || !isOptionalString(employment.jobTitle)
      || !isOptionalString(employment.employmentTypeCode)
      || !isOptionalString(employment.statusCode)) return false
  }
  return value.history === undefined || value.history === null
    || (Array.isArray(value.history) && value.history.every((item) =>
      isRecord(item)
      && isOptionalString(item.aspect)
      && isOptionalString(item.code)
      && isOptionalString(item.name)
      && typeof item.effectiveFrom === 'string'
      && isOptionalString(item.effectiveTo)
      && isOptionalString(item.changeReason)))
}

function isEmployeeLifecycleResult(value: unknown): value is EmployeeLifecycleResult {
  return isRecord(value)
    && isInteger(value.employeeId)
    && typeof value.operation === 'string'
    && typeof value.effectiveAt === 'string'
    && isEmployeeDetails(value.employee)
}

function isEmployeeAccountStatus(value: unknown): value is EmployeeAccountStatusResponse {
  return isRecord(value) && isInteger(value.employeeId)
    && typeof value.isActive === 'boolean' && typeof value.mustChangePassword === 'boolean'
}

function isAuditLogEntry(value: unknown): value is AuditLogEntryResponse {
  return isRecord(value) && isInteger(value.auditLogId)
    && isOptionalString(value.actionType) && isOptionalString(value.actorType)
    && isOptionalString(value.actorUserId) && isOptionalString(value.entityName)
    && isOptionalString(value.entityId) && isOptionalString(value.oldValues)
    && isOptionalString(value.newValues) && isOptionalString(value.reason)
    && isOptionalString(value.correlationId) && typeof value.occurredAt === 'string'
}

function isEmployeeRecruitmentDocument(value: unknown): value is EmployeeRecruitmentDocumentResponse {
  return isRecord(value) && isInteger(value.candidateApplicationId)
    && isInteger(value.jobRequisitionId) && isInteger(value.documentId)
    && isOptionalString(value.documentType) && isOptionalString(value.title)
    && isOptionalString(value.fileName) && isOptionalString(value.contentType)
    && isOptionalInteger(value.sizeBytes) && isOptionalInteger(value.versionNumber)
    && typeof value.isCurrent === 'boolean' && typeof value.submittedAt === 'string'
    && isOptionalString(value.downloadPath)
}

function isTerminationReason(value: unknown): value is TerminationReasonResponse {
  return isRecord(value)
    && typeof value.reasonCode === 'string'
    && typeof value.reasonName === 'string'
    && typeof value.isVoluntary === 'boolean'
}

function isEmployeeDocumentVersion(value: unknown): value is EmployeeDocumentVersionResponse {
  return isRecord(value)
    && isOptionalInteger(value.fileVersionId)
    && isInteger(value.versionNumber)
    && isOptionalString(value.fileName)
    && isOptionalString(value.contentType)
    && isOptionalInteger(value.sizeBytes)
    && isOptionalString(value.status)
    && isOptionalString(value.note)
    && isOptionalString(value.uploadedByUserId)
    && isOptionalString(value.uploadedAt)
}

function isEmployeeDocument(value: unknown): value is EmployeeDocumentResponse {
  if (!isRecord(value)
    || !isInteger(value.documentId)
    || !isInteger(value.fileId)
    || !isOptionalString(value.documentType)
    || !isOptionalString(value.title)
    || !isOptionalString(value.fileStatus)) return false

  if (value.currentVersion !== undefined && value.currentVersion !== null
    && !isEmployeeDocumentVersion(value.currentVersion)) return false
  return value.versions === undefined || value.versions === null
    || (Array.isArray(value.versions) && value.versions.every(isEmployeeDocumentVersion))
}

function isEmployeeTerminationHistory(value: unknown): boolean {
  return isRecord(value)
    && isInteger(value.employmentTerminationId)
    && isOptionalString(value.reasonCode)
    && isOptionalString(value.reasonName)
    && typeof value.isVoluntary === 'boolean'
    && typeof value.proposedLastWorkingDate === 'string'
    && isOptionalString(value.effectiveTerminationDate)
    && isOptionalString(value.status)
    && isOptionalString(value.initiatedByUserId)
    && typeof value.recordedAt === 'string'
}

function isEmployeePeriodHistory(value: unknown): boolean {
  return isRecord(value)
    && isInteger(value.employmentPeriodId)
    && typeof value.startDate === 'string'
    && isOptionalString(value.endDate)
    && isOptionalString(value.separationReason)
    && (value.termination === undefined || value.termination === null
      || isEmployeeTerminationHistory(value.termination))
}

function isEmployeeTimelineEntry(value: unknown): boolean {
  return isRecord(value)
    && isOptionalString(value.aspect)
    && isInteger(value.employmentPeriodId)
    && isOptionalString(value.code)
    && isOptionalString(value.name)
    && isOptionalString(value.changeType)
    && typeof value.effectiveFrom === 'string'
    && isOptionalString(value.effectiveTo)
    && isOptionalString(value.reason)
    && isOptionalString(value.recordedByUserId)
    && typeof value.recordedAt === 'string'
}

function isEmployeeHistory(value: unknown): value is EmployeeHistoryResponse {
  return isRecord(value)
    && isInteger(value.employeeId)
    && isOptionalString(value.employeeNumber)
    && (value.periods === undefined || value.periods === null
      || (Array.isArray(value.periods) && value.periods.every(isEmployeePeriodHistory)))
    && (value.timeline === undefined || value.timeline === null
      || (Array.isArray(value.timeline) && value.timeline.every(isEmployeeTimelineEntry)))
}

function isHiredEmployee(value: unknown): value is HiredEmployeeResponse {
  return isRecord(value)
    && isInteger(value.employeeId)
    && isOptionalString(value.employeeNumber)
    && isOptionalString(value.fullName)
    && isOptionalString(value.departmentName)
    && isOptionalString(value.jobTitle)
    && isOptionalString(value.employmentStatus)
    && isOptionalInteger(value.jobRequisitionId)
    && isOptionalInteger(value.candidateApplicationId)
    && isOptionalInteger(value.remainingVacancies)
    && isOptionalString(value.requisitionStatus)
}

export function createEmployeeService(client: ApiClient) {
  return {
    listEmployees(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/employees', (value): value is EmployeeListItemResponse[] =>
        Array.isArray(value) && value.every(isEmployee), { session, onUnauthorized, signal })
    },
    searchEmployees(session: AuthSession, filters: EmployeeSearchFilters, onUnauthorized?: () => void, signal?: AbortSignal) {
      const query = client.queryString({
        Query: filters.query,
        DepartmentCode: filters.departmentCode,
        StatusCode: filters.statusCode,
        Page: filters.page,
        PageSize: filters.pageSize,
      })
      return client.json(`/api/employees/search${query}`, (value): value is EmployeeSearchPage =>
        isPage(value, isEmployeeSearchItem), { session, onUnauthorized, signal })
    },
    getEmployeeDetails(session: AuthSession, employeeId: number, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json(`/api/employees/${employeeId}`, isEmployeeDetails, { session, onUnauthorized, signal })
    },
    getEmployeeHistory(session: AuthSession, employeeId: number, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json(`/api/employees/${employeeId}/history`, isEmployeeHistory, { session, onUnauthorized, signal })
    },
    updateEmployeePersonal(
      session: AuthSession,
      employeeId: number,
      input: EmployeePersonalUpdateRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/personal`, isEmployeeDetails, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    updateEmployeeEmployment(
      session: AuthSession,
      employeeId: number,
      input: EmployeeEmploymentUpdateRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/employment`, isEmployeeDetails, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    updateEmployeeEmploymentStatus(
      session: AuthSession,
      employeeId: number,
      input: EmployeeEmploymentStatusUpdateRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/employment-status`, isEmployeeLifecycleResult, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    changeEmployeeJob(
      session: AuthSession,
      employeeId: number,
      input: EmployeeJobChangeRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/job-changes`, isEmployeeLifecycleResult, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    setEmployeeAccountStatus(
      session: AuthSession,
      employeeId: number,
      input: EmployeeAccountStatusRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/account/status`, isEmployeeAccountStatus, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    sendEmployeePasswordResetLink(
      session: AuthSession,
      employeeId: number,
      input: PasswordResetLinkRequest,
      onUnauthorized?: () => void,
    ) {
      return client.request(`/api/employees/${employeeId}/account/password-reset-link`, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 202,
      }).then(() => undefined)
    },
    setEmployeePasswordChangeRequirement(
      session: AuthSession,
      employeeId: number,
      input: PasswordChangeRequirementRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/account/password-change-requirement`, isEmployeeAccountStatus, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    listEmployeeAuditLog(
      session: AuthSession,
      employeeId: number,
      filters: { page?: number; pageSize?: number } = {},
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({ Page: filters.page, PageSize: filters.pageSize })
      return client.json(`/api/employees/${employeeId}/audit-log${query}`,
        (value): value is AuditLogPage => isPage(value, isAuditLogEntry),
        { session, onUnauthorized, signal })
    },
    listEmployeeRecruitmentDocuments(
      session: AuthSession,
      employeeId: number,
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      return client.json(`/api/employees/${employeeId}/recruitment-documents`,
        (value): value is EmployeeRecruitmentDocumentResponse[] =>
          Array.isArray(value) && value.every(isEmployeeRecruitmentDocument),
        { session, onUnauthorized, signal })
    },
    listTerminationReasons(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/employees/termination-reasons', (value): value is TerminationReasonResponse[] =>
        Array.isArray(value) && value.every(isTerminationReason), { session, onUnauthorized, signal })
    },
    terminateEmployee(
      session: AuthSession,
      employeeId: number,
      input: EmployeeTerminationRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/termination`, isEmployeeLifecycleResult, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    transferEmployee(
      session: AuthSession,
      employeeId: number,
      input: EmployeeTransferRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/transfers`, isEmployeeLifecycleResult, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    updateEmployeeSupervisor(
      session: AuthSession,
      employeeId: number,
      input: EmployeeSupervisorUpdateRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/supervisor`, isEmployeeLifecycleResult, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
    listHiringRequisitions(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/employees/hiring-requisitions', (value): value is HiringRequisitionResponse[] =>
        Array.isArray(value) && value.every(isHiringRequisition), { session, onUnauthorized, signal })
    },
    createEmployee(session: AuthSession, input: CreateEmployeeRequest, onUnauthorized?: () => void) {
      return client.json('/api/employees', isHiredEmployee, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
    inviteEmployee(session: AuthSession, employeeId: number, onUnauthorized?: () => void) {
      return client.request(`/api/employees/${employeeId}/account-invitations`, {
        method: 'POST', session, onUnauthorized, expectedStatus: 202,
      }).then(() => undefined)
    },
    listEmployeeDocuments(
      session: AuthSession,
      employeeId: number,
      options: { includeArchived?: boolean; includeVersions?: boolean } = {},
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({
        includeArchived: options.includeArchived,
        includeVersions: options.includeVersions,
      })
      return client.json(`/api/employees/${employeeId}/documents${query}`, (value): value is EmployeeDocumentResponse[] =>
        Array.isArray(value) && value.every(isEmployeeDocument), { session, onUnauthorized, signal })
    },
    uploadEmployeeDocument(
      session: AuthSession,
      employeeId: number,
      input: UploadEmployeeDocumentRequest,
      onUnauthorized?: () => void,
    ) {
      const body = new FormData()
      body.append('DocumentType', input.documentType)
      body.append('file', input.file, input.fileName)
      if (input.title !== undefined && input.title !== '') body.append('Title', input.title)
      if (input.note !== undefined && input.note !== '') body.append('Note', input.note)
      return client.json(`/api/employees/${employeeId}/documents`, isEmployeeDocument, {
        method: 'POST', body, session, onUnauthorized, expectedStatus: 201,
      })
    },
    uploadEmployeeDocumentVersion(
      session: AuthSession,
      employeeId: number,
      documentId: number,
      input: UploadEmployeeDocumentVersionRequest,
      onUnauthorized?: () => void,
    ) {
      const body = new FormData()
      body.append('file', input.file, input.fileName)
      if (input.note !== undefined && input.note !== '') body.append('Note', input.note)
      return client.json(`/api/employees/${employeeId}/documents/${documentId}/versions`, isEmployeeDocument, {
        method: 'POST', body, session, onUnauthorized, expectedStatus: 201,
      })
    },
    rescanEmployeeDocument(
      session: AuthSession,
      employeeId: number,
      documentId: number,
      version: number | undefined,
      onUnauthorized?: () => void,
    ) {
      const query = client.queryString({ version })
      return client.json(`/api/employees/${employeeId}/documents/${documentId}/rescan${query}`, isEmployeeDocument, {
        method: 'POST', session, onUnauthorized,
      })
    },
    downloadEmployeeDocument(
      session: AuthSession,
      employeeId: number,
      documentId: number,
      version: number | undefined,
      onUnauthorized?: () => void,
    ) {
      const query = client.queryString({ version })
      return client.blob(`/api/employees/${employeeId}/documents/${documentId}/content${query}`, {
        session, onUnauthorized,
      })
    },
    archiveEmployeeDocument(
      session: AuthSession,
      employeeId: number,
      documentId: number,
      input: ArchiveEmployeeDocumentRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/employees/${employeeId}/documents/${documentId}/archive`, isEmployeeDocument, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
  }
}
