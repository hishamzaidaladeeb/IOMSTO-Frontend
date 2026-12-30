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
