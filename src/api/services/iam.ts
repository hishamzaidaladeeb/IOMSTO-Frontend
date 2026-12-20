import type { AuthSession } from '../../auth/session.ts'
import type {
  CreateDepartmentRoleAssignmentRequest,
  DepartmentRoleAssignmentResponse,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalString, isRecord } from '../validation.ts'

function isDepartmentRoleAssignment(value: unknown): value is DepartmentRoleAssignmentResponse {
  return isRecord(value)
    && isInteger(value.id)
    && typeof value.userId === 'string'
    && typeof value.roleName === 'string'
    && isInteger(value.departmentId)
    && typeof value.effectiveFrom === 'string'
    && isOptionalString(value.effectiveTo)
    && typeof value.reason === 'string'
}

const assignmentArray = (value: unknown): value is DepartmentRoleAssignmentResponse[] =>
  Array.isArray(value) && value.every(isDepartmentRoleAssignment)

export function createIamService(client: ApiClient) {
  return {
    listDepartmentRoleAssignments(
      session: AuthSession,
      departmentId: number,
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      return client.json(`/api/iam/department-role-assignments/department/${departmentId}`, assignmentArray, {
        session, onUnauthorized, signal,
      })
    },
    createDepartmentRoleAssignment(
      session: AuthSession,
      input: CreateDepartmentRoleAssignmentRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json('/api/iam/department-role-assignments', isDepartmentRoleAssignment, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
  }
}
