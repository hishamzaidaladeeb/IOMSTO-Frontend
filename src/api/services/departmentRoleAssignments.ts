import { httpClient } from '@/api/httpClient.ts'
import type { DepartmentRoleAssignment, DepartmentRoleAssignmentAudit } from '@/api/types/departmentRoleAssignments.ts'

export const departmentRoleAssignmentsApi = {
  list: (departmentId: number) => httpClient<DepartmentRoleAssignment[]>(`/api/iam/department-role-assignments/department/${departmentId}`),
  create: (request: {
    userId: string
    roleName: 'DepartmentHead'
    departmentId: number
    effectiveFrom: string
    effectiveTo?: string
    reason: string
    assignmentKind: 'PRIMARY' | 'ALTERNATE'
    assignmentPriority?: number
  }) => httpClient<DepartmentRoleAssignment>('/api/iam/department-role-assignments', { method: 'POST', body: request }),
  revise: (id: number, request: { effectiveFrom: string; effectiveTo?: string; assignmentPriority?: number; reason: string }) =>
    httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}`, { method: 'PUT', body: request }),
  end: (id: number, reason: string) => httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}/end`, { method: 'POST', body: { reason } }),
  cancel: (id: number, reason: string) => httpClient<DepartmentRoleAssignment>(`/api/iam/department-role-assignments/${id}/cancel`, { method: 'POST', body: { reason } }),
  history: (id: number) => httpClient<DepartmentRoleAssignmentAudit[]>(`/api/iam/department-role-assignments/${id}/history`),
}
