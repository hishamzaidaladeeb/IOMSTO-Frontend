import type { AuthSession } from '../../auth/session.ts'
import type {
  AttendanceCorrectionRequest,
  AttendanceCorrectionResponse,
  AttendanceDayResponse,
  AttendanceEventResponse,
  CreateLeaveRequest,
  DecideAttendanceCorrectionRequest,
  DecideLeaveRequest,
  LeaveAttachmentResponse,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveTypeResponse,
  RecordAttendanceEventRequest,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isRecord } from '../validation.ts'

const leaveStatuses = [1, 2, 3, 4, 5, 6]
const attendanceEventTypes = [1, 2, 3, 4]
const attendanceCorrectionTypes = [1, 2, 3]
const attendanceCorrectionStatuses = [1, 2, 3, 4, 5]
const workflowDecisionCodes = [1, 2, 3]

function isOptionalEnum(value: unknown, values: readonly number[]): boolean {
  return value === undefined || value === null || (isInteger(value) && values.includes(value))
}

function isLeaveType(value: unknown): value is LeaveTypeResponse {
  return isRecord(value)
    && isOptionalInteger(value.leaveTypeId)
    && isOptionalString(value.leaveCode)
    && isOptionalString(value.leaveName)
    && (value.isPaid === undefined || typeof value.isPaid === 'boolean')
    && (value.requiresAttachment === undefined || typeof value.requiresAttachment === 'boolean')
    && (value.allowNegativeBalance === undefined || typeof value.allowNegativeBalance === 'boolean')
}

function isLeaveBalance(value: unknown): value is LeaveBalanceResponse {
  return isRecord(value)
    && isOptionalInteger(value.leaveEntitlementId)
    && isOptionalInteger(value.leaveTypeId)
    && isOptionalString(value.leaveTypeName)
    && isOptionalString(value.periodStart)
    && isOptionalString(value.periodEnd)
    && (value.grantedDays === undefined || typeof value.grantedDays === 'number')
    && (value.usedDays === undefined || typeof value.usedDays === 'number')
    && (value.availableDays === undefined || typeof value.availableDays === 'number')
}

function isLeaveRequest(value: unknown): value is LeaveRequestResponse {
  return isRecord(value)
    && isOptionalInteger(value.leaveRequestId)
    && isOptionalInteger(value.leaveTypeId)
    && isOptionalString(value.leaveTypeName)
    && isOptionalString(value.startDate)
    && isOptionalString(value.endDate)
    && (value.requestedDays === undefined || typeof value.requestedDays === 'number')
    && isOptionalString(value.requestReason)
    && isOptionalEnum(value.requestStatus, leaveStatuses)
    && isOptionalString(value.createdAt)
    && isOptionalString(value.submittedAt)
}

function isLeaveAttachment(value: unknown): value is LeaveAttachmentResponse {
  return isRecord(value)
    && isOptionalInteger(value.attachmentId)
    && isOptionalString(value.documentPurpose)
    && isOptionalString(value.fileName)
    && isOptionalString(value.contentType)
    && isOptionalInteger(value.sizeBytes)
    && isOptionalString(value.status)
    && isOptionalString(value.uploadedAt)
}

function isAttendanceEvent(value: unknown): value is AttendanceEventResponse {
  return isRecord(value)
    && isOptionalInteger(value.attendanceEventId)
    && isOptionalEnum(value.eventType, attendanceEventTypes)
    && isOptionalString(value.occurredAt)
    && isOptionalString(value.receivedAt)
    && isOptionalString(value.sourceReference)
}

function isAttendanceCorrection(value: unknown): value is AttendanceCorrectionResponse {
  return isRecord(value)
    && isOptionalInteger(value.attendanceCorrectionId)
    && isOptionalInteger(value.attendanceDayId)
    && isOptionalEnum(value.correctionType, attendanceCorrectionTypes)
    && isOptionalInteger(value.attendanceEventId)
    && isOptionalString(value.proposedOccurredAt)
    && isOptionalEnum(value.proposedEventType, attendanceEventTypes)
    && isOptionalInteger(value.proposedWorkedMinutes)
    && isOptionalString(value.reason)
    && isOptionalEnum(value.correctionStatus, attendanceCorrectionStatuses)
    && isOptionalString(value.submittedAt)
}

function isAttendanceDay(value: unknown): value is AttendanceDayResponse {
  return isRecord(value)
    && isOptionalInteger(value.attendanceDayId)
    && isOptionalInteger(value.employeeId)
    && isOptionalString(value.employeeNumber)
    && isOptionalString(value.employeeName)
    && isOptionalInteger(value.departmentId)
    && isOptionalString(value.departmentCode)
    && isOptionalString(value.departmentName)
    && isOptionalString(value.workDate)
    && isOptionalString(value.firstClockIn)
    && isOptionalString(value.lastClockOut)
    && isOptionalInteger(value.workedMinutes)
    && isOptionalInteger(value.breakMinutes)
    && isOptionalInteger(value.lateMinutes)
    && isOptionalInteger(value.earlyLeaveMinutes)
    && isOptionalString(value.attendanceStatus)
    && isOptionalString(value.calculatedAt)
    && (value.corrections === undefined || value.corrections === null
      || (Array.isArray(value.corrections) && value.corrections.every(isAttendanceCorrection)))
}

function requirePositiveId(id: number): void {
  if (!Number.isInteger(id) || id < 1) throw new TypeError('An id must be a positive integer.')
}

export function createLeaveAttendanceService(client: ApiClient) {
  return {
    listLeaveTypes(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hr/leave/types', (value): value is LeaveTypeResponse[] =>
        Array.isArray(value) && value.every(isLeaveType), { session, onUnauthorized, signal })
    },
    listLeaveBalances(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hr/leave/balances', (value): value is LeaveBalanceResponse[] =>
        Array.isArray(value) && value.every(isLeaveBalance), { session, onUnauthorized, signal })
    },
    listLeaveRequests(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hr/leave/requests', (value): value is LeaveRequestResponse[] =>
        Array.isArray(value) && value.every(isLeaveRequest), { session, onUnauthorized, signal })
    },
    listLeaveApprovals(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hr/leave/approvals', (value): value is LeaveRequestResponse[] =>
        Array.isArray(value) && value.every(isLeaveRequest), { session, onUnauthorized, signal })
    },
    createLeaveRequest(session: AuthSession, input: CreateLeaveRequest, onUnauthorized?: () => void) {
      return client.json('/api/hr/leave/requests', isLeaveRequest, {
        method: 'POST', session, onUnauthorized, expectedStatus: 201, body: input,
      })
    },
    submitLeaveRequest(session: AuthSession, leaveRequestId: number, onUnauthorized?: () => void) {
      requirePositiveId(leaveRequestId)
      return client.json(`/api/hr/leave/requests/${leaveRequestId}/submit`, isLeaveRequest, {
        method: 'POST', session, onUnauthorized,
      })
    },
    decideLeaveRequest(
      session: AuthSession,
      leaveRequestId: number,
      input: DecideLeaveRequest,
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(leaveRequestId)
      if (!workflowDecisionCodes.includes(input.decision)) throw new TypeError('decision is outside the documented enum.')
      return client.json(`/api/hr/leave/requests/${leaveRequestId}/decision`, isLeaveRequest, {
        method: 'POST', session, onUnauthorized, body: input,
      })
    },
    listLeaveAttachments(session: AuthSession, leaveRequestId: number, onUnauthorized?: () => void) {
      requirePositiveId(leaveRequestId)
      return client.json(`/api/hr/leave/requests/${leaveRequestId}/attachments`,
        (value): value is LeaveAttachmentResponse[] => Array.isArray(value) && value.every(isLeaveAttachment),
        { session, onUnauthorized })
    },
    uploadLeaveAttachment(
      session: AuthSession,
      leaveRequestId: number,
      input: { file: File; documentPurpose: string; title?: string },
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(leaveRequestId)
      const body = new FormData()
      body.append('file', input.file)
      body.append('documentPurpose', input.documentPurpose)
      if (input.title?.trim()) body.append('title', input.title.trim())
      return client.json(`/api/hr/leave/requests/${leaveRequestId}/attachments`, isLeaveAttachment, {
        method: 'POST', session, onUnauthorized, expectedStatus: 201, body,
      })
    },
    downloadLeaveAttachment(
      session: AuthSession,
      leaveRequestId: number,
      attachmentId: number,
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(leaveRequestId)
      requirePositiveId(attachmentId)
      return client.blob(`/api/hr/leave/requests/${leaveRequestId}/attachments/${attachmentId}/content`, {
        session, onUnauthorized,
      })
    },
    listAttendanceEvents(
      session: AuthSession,
      filters: { from?: string; to?: string } = {},
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({ from: filters.from, to: filters.to })
      return client.json(`/api/hr/attendance/events${query}`, (value): value is AttendanceEventResponse[] =>
        Array.isArray(value) && value.every(isAttendanceEvent), { session, onUnauthorized, signal })
    },
    listAttendanceDays(
      session: AuthSession,
      filters: { from?: string; to?: string } = {},
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({ from: filters.from, to: filters.to })
      return client.json(`/api/hr/attendance/days${query}`, (value): value is AttendanceDayResponse[] =>
        Array.isArray(value) && value.every(isAttendanceDay), { session, onUnauthorized, signal })
    },
    recordAttendanceEvent(session: AuthSession, input: RecordAttendanceEventRequest, onUnauthorized?: () => void) {
      if (!attendanceEventTypes.includes(input.eventType)) throw new TypeError('eventType is outside the documented enum.')
      return client.json('/api/hr/attendance/events', isAttendanceEvent, {
        method: 'POST', session, onUnauthorized, expectedStatus: 201, body: input,
      })
    },
    createAttendanceCorrection(
      session: AuthSession,
      attendanceDayId: number,
      input: AttendanceCorrectionRequest,
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(attendanceDayId)
      if (!attendanceCorrectionTypes.includes(input.correctionType)) {
        throw new TypeError('correctionType is outside the documented enum.')
      }
      return client.json(`/api/hr/attendance/days/${attendanceDayId}/corrections`, isAttendanceCorrection, {
        method: 'POST', session, onUnauthorized, expectedStatus: 201, body: input,
      })
    },
    listAttendanceApprovals(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hr/attendance/corrections/approvals',
        (value): value is AttendanceCorrectionResponse[] => Array.isArray(value) && value.every(isAttendanceCorrection),
        { session, onUnauthorized, signal })
    },
    resubmitAttendanceCorrection(
      session: AuthSession,
      attendanceCorrectionId: number,
      input: AttendanceCorrectionRequest,
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(attendanceCorrectionId)
      if (!attendanceCorrectionTypes.includes(input.correctionType)) {
        throw new TypeError('correctionType is outside the documented enum.')
      }
      return client.json(`/api/hr/attendance/corrections/${attendanceCorrectionId}/resubmit`,
        isAttendanceCorrection, { method: 'POST', session, onUnauthorized, body: input })
    },
    decideAttendanceCorrection(
      session: AuthSession,
      attendanceCorrectionId: number,
      input: DecideAttendanceCorrectionRequest,
      onUnauthorized?: () => void,
    ) {
      requirePositiveId(attendanceCorrectionId)
      if (!workflowDecisionCodes.includes(input.decision)) throw new TypeError('decision is outside the documented enum.')
      return client.json(`/api/hr/attendance/corrections/${attendanceCorrectionId}/decision`,
        isAttendanceCorrection, { method: 'POST', session, onUnauthorized, body: input })
    },
  }
}
