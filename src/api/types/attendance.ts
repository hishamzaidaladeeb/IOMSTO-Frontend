export type AttendanceEventType = 1 | 2 | 3 | 4
export type AttendanceCorrectionType = 1 | 2 | 3
export type AttendanceCorrectionStatus = 1 | 2 | 3 | 4 | 5
export type WorkflowDecision = 1 | 2 | 3

export type AttendanceEvent = {
  attendanceEventId: number
  eventType: AttendanceEventType
  occurredAt: string
  receivedAt: string
  sourceReference?: string | null
}

export type AttendanceDay = {
  attendanceDayId: number
  workDate: string
  firstClockIn?: string | null
  lastClockOut?: string | null
  workedMinutes: number
  breakMinutes: number
  lateMinutes: number
  earlyLeaveMinutes: number
  attendanceStatus: number
  calculatedAt: string
}

export type AttendanceCorrection = {
  attendanceCorrectionId: number
  attendanceDayId: number
  correctionType: AttendanceCorrectionType
  attendanceEventId?: number | null
  proposedOccurredAt?: string | null
  proposedEventType?: AttendanceEventType | null
  proposedWorkedMinutes?: number | null
  reason?: string | null
  correctionStatus: AttendanceCorrectionStatus
  submittedAt: string
}

export type AttendanceCorrectionSubmission = {
  correctionType: AttendanceCorrectionType
  attendanceEventId?: number
  proposedOccurredAt?: string
  proposedEventType?: AttendanceEventType
  proposedWorkedMinutes?: number
  reason: string
}

export type AttendanceCorrectionDecision = {
  decision: WorkflowDecision
  reason?: string
}
