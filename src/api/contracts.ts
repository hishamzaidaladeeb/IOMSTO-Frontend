export type EmployeeListItemResponse = {
  employeeId?: number
  employeeNumber?: string | null
  fullName?: string | null
  email?: string | null
  departmentName?: string | null
  jobTitle?: string | null
  employmentStatus?: string | null
}

export type EmployeeSearchItemResponse = EmployeeListItemResponse & {
  email?: string | null
}

export type EmployeeSearchPage = {
  items?: EmployeeSearchItemResponse[] | null
  page?: number
  pageSize?: number
  totalCount?: number
}

export type EmployeeSearchFilters = {
  query?: string
  departmentCode?: string
  statusCode?: string
  page?: number
  pageSize?: number
}

export type HrReportGroup = {
  code?: string | null
  name?: string | null
  count?: number
}

export type HrDashboardReport = {
  totalEmployees?: number
  activeEmployees?: number
  inactiveEmployees?: number
  byDepartment?: HrReportGroup[] | null
  byPosition?: HrReportGroup[] | null
  byStatus?: HrReportGroup[] | null
  pendingHiringRequests?: number
  rejectedHiringRequests?: number
  newHiresLast30Days?: number
  terminationsLast30Days?: number
}

export type LeaveTypeResponse = {
  leaveTypeId?: number
  leaveCode?: string | null
  leaveName?: string | null
  isPaid?: boolean
  requiresAttachment?: boolean
  allowNegativeBalance?: boolean
}

export type LeaveBalanceResponse = {
  leaveEntitlementId?: number
  leaveTypeId?: number
  leaveTypeName?: string | null
  periodStart?: string
  periodEnd?: string
  grantedDays?: number
  usedDays?: number
  availableDays?: number
}

export type LeaveRequestResponse = {
  leaveRequestId?: number
  leaveTypeId?: number
  leaveTypeName?: string | null
  startDate?: string
  endDate?: string
  requestedDays?: number
  requestReason?: string | null
  requestStatus?: number
  createdAt?: string
  submittedAt?: string | null
}

export type LeaveAttachmentResponse = {
  attachmentId?: number
  documentPurpose?: string | null
  fileName?: string | null
  contentType?: string | null
  sizeBytes?: number
  status?: string | null
  uploadedAt?: string
}

export type CreateLeaveRequest = {
  leaveTypeId: number
  startDate: string
  endDate: string
  requestReason?: string
}

export type DecideLeaveRequest = {
  decision: WorkflowDecisionCode
  reason?: string
}

export type WorkflowDecisionCode = 1 | 2 | 3

export type AttendanceEventResponse = {
  attendanceEventId?: number
  eventType?: number
  occurredAt?: string
  receivedAt?: string
  sourceReference?: string | null
}

export type AttendanceCorrectionResponse = {
  attendanceCorrectionId?: number
  attendanceDayId?: number
  correctionType?: number
  attendanceEventId?: number | null
  proposedOccurredAt?: string | null
  proposedEventType?: number
  proposedWorkedMinutes?: number | null
  reason?: string | null
  correctionStatus?: number
  submittedAt?: string
}

export type AttendanceDayResponse = {
  attendanceDayId?: number
  employeeId?: number
  employeeNumber?: string | null
  employeeName?: string | null
  departmentId?: number
  departmentCode?: string | null
  departmentName?: string | null
  workDate?: string
  firstClockIn?: string | null
  lastClockOut?: string | null
  workedMinutes?: number
  breakMinutes?: number
  lateMinutes?: number
  earlyLeaveMinutes?: number
  attendanceStatus?: string | null
  calculatedAt?: string
  corrections?: AttendanceCorrectionResponse[] | null
}

export type RecordAttendanceEventRequest = {
  eventType: number
  occurredAt: string
  sourceReference?: string
}

export type AttendanceCorrectionRequest = {
  correctionType: number
  attendanceEventId?: number
  proposedOccurredAt?: string
  proposedEventType?: number
  proposedWorkedMinutes?: number
  reason: string
}

export type DecideAttendanceCorrectionRequest = {
  decision: WorkflowDecisionCode
  reason?: string
}

export type EmployeeEmploymentDetails = {
  employmentPeriodId?: number
  startDate?: string
  endDate?: string | null
  departmentCode?: string | null
  departmentName?: string | null
  positionCode?: string | null
  positionName?: string | null
  jobTitle?: string | null
  employmentTypeCode?: string | null
  employmentTypeName?: string | null
  workPatternCode?: string | null
  statusCode?: string | null
  statusName?: string | null
}

export type EmployeeEmploymentHistoryEntry = {
  aspect?: string | null
  code?: string | null
  name?: string | null
  effectiveFrom: string
  effectiveTo?: string | null
  changeReason?: string | null
}

export type EmployeeTerminationHistory = {
  employmentTerminationId: number
  reasonCode?: string | null
  reasonName?: string | null
  isVoluntary: boolean
  proposedLastWorkingDate: string
  effectiveTerminationDate?: string | null
  status?: string | null
  initiatedByUserId?: string | null
  recordedAt: string
}

export type EmployeeEmploymentPeriodHistory = {
  employmentPeriodId: number
  startDate: string
  endDate?: string | null
  separationReason?: string | null
  termination?: EmployeeTerminationHistory | null
}

export type EmployeeTimelineEntry = {
  aspect?: string | null
  employmentPeriodId: number
  code?: string | null
  name?: string | null
  changeType?: string | null
  effectiveFrom: string
  effectiveTo?: string | null
  reason?: string | null
  recordedByUserId?: string | null
  recordedAt: string
}

export type EmployeeHistoryResponse = {
  employeeId: number
  employeeNumber?: string | null
  periods?: EmployeeEmploymentPeriodHistory[] | null
  timeline?: EmployeeTimelineEntry[] | null
}

export type EmployeeDetailsResponse = {
  employeeId: number
  employeeNumber?: string | null
  personId?: number
  fullName?: string | null
  nationalNumberMasked?: string | null
  birthDate?: string | null
  email?: string | null
  phone?: string | null
  employment?: EmployeeEmploymentDetails | null
  history?: EmployeeEmploymentHistoryEntry[] | null
}

export type EmployeeDocumentVersionResponse = {
  fileVersionId?: number
  versionNumber: number
  fileName?: string | null
  contentType?: string | null
  sizeBytes?: number
  status?: string | null
  note?: string | null
  uploadedByUserId?: string | null
  uploadedAt?: string | null
}

export type EmployeeDocumentResponse = {
  documentId: number
  fileId: number
  documentType?: string | null
  title?: string | null
  fileStatus?: string | null
  currentVersion?: EmployeeDocumentVersionResponse | null
  versions?: EmployeeDocumentVersionResponse[] | null
}

export type EmployeeDocumentType = 'CONTRACT' | 'ID_DOCUMENT' | 'QUALIFICATION' | 'CERTIFICATE' | 'ADMINISTRATIVE_DECISION' | 'OTHER'

export type UploadEmployeeDocumentRequest = {
  file: Blob
  fileName: string
  documentType: EmployeeDocumentType
  title?: string
  note?: string
}

export type UploadEmployeeDocumentVersionRequest = {
  file: Blob
  fileName: string
  note?: string
}

export type EmployeePersonalUpdateRequest = {
  fullName?: string | null
  email?: string | null
  phone?: string | null
  reason: string
}

export type EmployeeEmploymentUpdateRequest = {
  departmentCode?: string | null
  positionCode?: string | null
  employmentTypeCode?: string | null
  reason: string
}

export type EmployeeEmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED'

export type EmployeeEmploymentStatusUpdateRequest = {
  statusCode: EmployeeEmploymentStatus
  reason: string
  referenceNumber?: string | null
}

export type EmployeeLifecycleResult = {
  employeeId: number
  operation: string
  effectiveAt: string
  employee: EmployeeDetailsResponse
}

export type EmployeeJobChangeType = 'PROMOTION' | 'DEMOTION' | 'LATERAL_MOVE' | 'REORGANIZATION'

export type EmployeeJobChangeRequest = {
  changeType: EmployeeJobChangeType
  positionCode: string
  departmentCode?: string | null
  employmentTypeCode?: string | null
  effectiveDate?: string | null
  reason: string
  referenceNumber?: string | null
}

export type EmployeeAccountStatusResponse = {
  employeeId: number
  isActive: boolean
  mustChangePassword: boolean
}

export type EmployeeAccountStatusRequest = {
  isActive: boolean
  reason: string
}

export type PasswordResetLinkRequest = { reason: string }
export type PasswordChangeRequirementRequest = { required: boolean; reason: string }

export type AuditLogEntryResponse = {
  auditLogId: number
  actionType?: string | null
  actorType?: string | null
  actorUserId?: string | null
  entityName?: string | null
  entityId?: string | null
  oldValues?: string | null
  newValues?: string | null
  reason?: string | null
  correlationId?: string | null
  occurredAt: string
}

export type AuditLogPage = {
  items?: AuditLogEntryResponse[] | null
  page?: number
  pageSize?: number
  totalCount?: number
}

export type EmployeeRecruitmentDocumentResponse = {
  candidateApplicationId: number
  jobRequisitionId: number
  documentId: number
  documentType?: string | null
  title?: string | null
  fileName?: string | null
  contentType?: string | null
  sizeBytes?: number
  versionNumber?: number
  isCurrent: boolean
  submittedAt: string
  downloadPath?: string | null
}

export type TerminationReasonResponse = {
  reasonCode: string
  reasonName: string
  isVoluntary: boolean
}

export type EmployeeTerminationRequest = {
  terminationReasonCode: string
  lastWorkingDate: string
  reasonDetails: string
  disableAccount?: boolean
  referenceNumber?: string | null
}

export type EmployeeTransferRequest = {
  departmentCode: string
  positionCode: string
  effectiveDate?: string | null
  supervisorEmployeeId?: number | null
  reason: string
  referenceNumber?: string | null
}

export type EmployeeSupervisorUpdateRequest = {
  supervisorEmployeeId: number | null
  reason: string
}

export type ArchiveEmployeeDocumentRequest = {
  reason: string
}

export type HiredEmployeeResponse = {
  employeeId: number
  employeeNumber?: string | null
  fullName?: string | null
  departmentName?: string | null
  jobTitle?: string | null
  employmentStatus?: string | null
  jobRequisitionId?: number
  candidateApplicationId?: number
  remainingVacancies?: number
  requisitionStatus?: string | null
}

export type CreateEmployeeRequest = {
  jobRequisitionId?: number
  hiringRequestId?: number
  candidateApplicationId?: number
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
}

export type HiringRequisitionResponse = {
  jobRequisitionId?: number
  jobTitle?: string | null
  departmentId?: number
  departmentCode?: string | null
  departmentName?: string | null
  positionId?: number | null
  positionCode?: string | null
  employmentTypeId?: number | null
  employmentTypeCode?: string | null
  workPatternCode?: string | null
  targetStartDate?: string | null
  vacancyCount?: number
  hiredCount?: number
  remainingVacancies?: number
}

export type JobRequisitionResponse = {
  id: number
  departmentId: number
  positionId?: number | null
  jobTitleId?: number | null
  jobTitle: string | null
  vacancyCount: number
  employmentTypeId?: number | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  recruitmentEvaluationTemplateId?: number | null
  targetStartDate?: string | null
  requestedByEmployeeId?: number | null
  createdAt?: string | null
  openedAt?: string | null
  closedAt?: string | null
  requisitionStatus: string | null
}

export type JobRequisitionInput = {
  positionId?: number
  jobTitleId?: number
  jobTitle: string
  vacancyCount?: number
  employmentTypeId?: number
  jobDescription?: string
  requiredQualifications?: string
  recruitmentEvaluationTemplateId?: number
  targetStartDate?: string
  departmentId?: number
}

export type CreateJobRequisitionInput = Omit<JobRequisitionInput, 'departmentId'> & {
  departmentId: number
}

export type UpdateJobRequisitionInput = Omit<JobRequisitionInput, 'departmentId'> & {
  departmentId?: never
}

export type RequestJobRequisitionChangesRequest = {
  comment: string
}

export type ExecutiveJobRequisitionDecisionRequest = {
  decision: 'APPROVE' | 'REJECT' | 'RETURN'
  reason: string
}

export type JobRequisitionPage = {
  items?: JobRequisitionResponse[] | null
  page?: number
  pageSize?: number
  totalCount?: number
  totalPages?: number
}

export type CandidateApplicationResponse = {
  id?: number
  jobRequisitionId?: number
  candidateId?: number
  fullName?: string | null
  email?: string | null
  status?: string | null
  appliedAt?: string | null
}

export type CreateCandidateApplicationRequest = {
  fullName: string
  email: string
}

export type ChangeApplicationStatusRequest = {
  status: CandidateApplicationStatus
  reason?: string | null
}

export type CandidateApplicationStatus = string

export type CandidateDocumentResponse = {
  documentId: number
  documentType: string
  title?: string | null
  note?: string | null
  fileName: string
  contentType: string
  sizeBytes: number
  versionNumber: number
  status: string
  isCurrent: boolean
  submittedAt: string
}

export type UploadCandidateDocumentRequest = {
  file: File
  fileName: string
  documentType: 'CV' | 'COVER_LETTER' | 'CERTIFICATE' | 'ID_DOCUMENT' | 'OTHER'
  title?: string
  note?: string
}

export type DepartmentRoleAssignmentResponse = {
  id: number
  userId: string
  roleName: string
  departmentId: number
  effectiveFrom: string
  effectiveTo?: string | null
  reason: string
}

export type CreateDepartmentRoleAssignmentRequest = {
  userId: string
  roleName: string
  departmentId: number
  effectiveFrom: string
  effectiveTo?: string | null
  reason: string
}

export type CandidateInterviewResponse = {
  id: number
  candidateApplicationId: number
  scheduledStart: string
  scheduledEnd: string
  mode?: string | null
  status?: string | null
  result?: string | null
  notes?: string | null
}

export type ScheduleCandidateInterviewRequest = {
  candidateApplicationId: number
  scheduledStart: string
  scheduledEnd: string
  timeZoneId: string
  interviewMode: string
  locationOrMeetingLink?: string | null
}

export type CompleteCandidateInterviewRequest = {
  result: string
  notes?: string | null
}

export type CreateJobOfferRequest = {
  candidateApplicationId: number
  offerNumber: string
  offeredJobTitle: string
  departmentId: number
  positionId?: number | null
  jobTitleId?: number | null
  employmentTypeId?: number | null
  proposedStartDate?: string | null
  currencyCode?: string | null
  salaryBasis?: string | null
  proposedSalary?: number | null
  expiresAt?: string | null
}

export type JobOfferResponse = {
  id: number
  candidateApplicationId: number
  offerNumber?: string | null
  status?: string | null
  offeredJobTitle?: string | null
  issuedAt?: string | null
  expiresAt?: string | null
  respondedAt?: string | null
}

export type OfferResponseRequest = {
  status: string
  reason?: string | null
}

export type HiringApprovalResponse = {
  id: number
  stepOrder: number
  stepCode?: string | null
  approverRole?: string | null
  decision?: string | null
  decidedByUserId?: string | null
  decidedAt?: string | null
  reason?: string | null
}

export type HiringRequestResponse = {
  id: number
  candidateApplicationId: number
  jobOfferId: number
  status?: string | null
  rejectionReason?: string | null
  employeeId?: number | null
  approvals?: HiringApprovalResponse[] | null
}

export type CreateHiringRequestRequest = {
  candidateApplicationId: number
  jobOfferId: number
}

export type HiringDecisionRequest = {
  reason?: string | null
}

export type HiringApprovalPolicyStepResponse = {
  id: number
  stepCode?: string | null
  stepOrder: number
  approverRole?: string | null
  isActive: boolean
}

export type HiringApprovalPolicyStepRequest = {
  stepCode: string
  stepOrder: number
  approverRole: string
  isActive: boolean
}

export type CreateEmployeeFromHiringRequestRequest = {
  hiringRequestId: number
  employeeNumber: string
  fullName: string
  nationalNumber?: string | null
  email?: string | null
  phone?: string | null
  departmentCode: string
  positionCode: string
  employmentTypeCode?: string | null
  workPatternCode?: string | null
  startDate?: string | null
}

export type VacancyResponse = {
  id: number
  jobTitle: string | null
  vacancyCount: number
  departmentName: string | null
  employmentTypeName?: string | null
  jobDescription?: string | null
  requiredQualifications?: string | null
  targetStartDate?: string | null
  openedAt?: string | null
}

export type VacancyPage = {
  items?: VacancyResponse[] | null
  page?: number
  pageSize?: number
  totalCount?: number
  totalPages?: number
}

export type JobRequisitionFilters = {
  search?: string
  status?: string
  departmentId?: number
  page?: number
  pageSize?: number
  createdFrom?: string
  createdTo?: string
}

export type VacancyFilters = {
  search?: string
  departmentId?: number
  employmentTypeId?: number
  page?: number
  pageSize?: number
}

export type NotificationResponse = {
  id?: number
  type?: string | null
  title?: string | null
  body?: string | null
  relatedEntityType?: string | null
  relatedEntityId?: string | null
  createdAt?: string | null
  readAt?: string | null
}

export type NotificationPage = {
  items?: NotificationResponse[] | null
  page?: number
  pageSize?: number
  totalCount?: number
  unreadCount?: number
}

export type NotificationFilters = {
  unreadOnly?: boolean
  page?: number
  pageSize?: number
}

export type ApprovalInboxItem = {
  requisitionId: number
  jobTitle?: string | null
  stepCode?: string | null
  assignedAt: string
  dueAt?: string | null
  isDelegated: boolean
}

export type ApprovalInboxPage = {
  items?: ApprovalInboxItem[] | null
  page?: number
  pageSize?: number
  totalCount?: number
}

export type ApprovalDelegationResponse = {
  id: number
  delegatorUserId?: string | null
  delegateUserId?: string | null
  workflowDefinitionId?: number | null
  effectiveFrom: string
  effectiveTo?: string | null
  reason?: string | null
}

export type CreateApprovalDelegationRequest = {
  delegateUserId: string
  workflowDefinitionId?: number | null
  effectiveFrom: string
  effectiveTo?: string | null
  reason: string
}
