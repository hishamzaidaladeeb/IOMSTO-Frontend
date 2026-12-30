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
export type EmployeeListItemResult = { employeeId: number; employeeNumber: string; fullName: string; departmentName?: string | null; jobTitle?: string | null; employmentStatus?: string | null }
export type EmployeeCreationFinalizationResponse = { request: EmployeeCreationRequest; employee: EmployeeListItemResult }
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
