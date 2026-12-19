import type { AuthSession } from '../../auth/session.ts'
import type {
  CreateEmployeeFromHiringRequestRequest,
  CreateHiringRequestRequest,
  HiredEmployeeResponse,
  HiringApprovalPolicyStepRequest,
  HiringApprovalPolicyStepResponse,
  HiringDecisionRequest,
  HiringRequestResponse,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isRecord } from '../validation.ts'

function isApproval(value: unknown): boolean {
  return isRecord(value)
    && isInteger(value.id)
    && isInteger(value.stepOrder)
    && isOptionalString(value.stepCode)
    && isOptionalString(value.approverRole)
    && isOptionalString(value.decision)
    && isOptionalString(value.decidedByUserId)
    && isOptionalString(value.decidedAt)
    && isOptionalString(value.reason)
}

function isHiringRequest(value: unknown): value is HiringRequestResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isInteger(value.candidateApplicationId)
    && isInteger(value.jobOfferId)
    && isOptionalString(value.status)
    && isOptionalString(value.rejectionReason)
    && isOptionalInteger(value.employeeId)
    && (value.approvals === undefined || value.approvals === null
      || (Array.isArray(value.approvals) && value.approvals.every(isApproval)))
}

function isPolicyStep(value: unknown): value is HiringApprovalPolicyStepResponse {
  return isRecord(value)
    && isInteger(value.id)
    && isOptionalString(value.stepCode)
    && isInteger(value.stepOrder)
    && isOptionalString(value.approverRole)
    && typeof value.isActive === 'boolean'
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

const hiringRequestArray = (value: unknown): value is HiringRequestResponse[] =>
  Array.isArray(value) && value.every(isHiringRequest)
const policyStepArray = (value: unknown): value is HiringApprovalPolicyStepResponse[] =>
  Array.isArray(value) && value.every(isPolicyStep)

export function createHiringService(client: ApiClient) {
  return {
    listHiringRequests(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/hiring-requests', hiringRequestArray, { session, onUnauthorized, signal })
    },
    createHiringRequest(session: AuthSession, input: CreateHiringRequestRequest, onUnauthorized?: () => void) {
      return client.json('/api/hiring-requests', isHiringRequest, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
    approveHiringRequest(session: AuthSession, id: number, input: HiringDecisionRequest = {}, onUnauthorized?: () => void) {
      return client.json(`/api/hiring-requests/${id}/approve`, isHiringRequest, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    rejectHiringRequest(session: AuthSession, id: number, input: HiringDecisionRequest = {}, onUnauthorized?: () => void) {
      return client.json(`/api/hiring-requests/${id}/reject`, isHiringRequest, {
        method: 'POST', body: input, session, onUnauthorized,
      })
    },
    createEmployeeFromHiringRequest(
      session: AuthSession,
      hiringRequestId: number,
      input: CreateEmployeeFromHiringRequestRequest,
      onUnauthorized?: () => void,
    ) {
      if (input.hiringRequestId !== hiringRequestId) {
        throw new TypeError('The hiringRequestId in the body must match the route.')
      }
      return client.json(`/api/hiring-requests/${hiringRequestId}/employee`, isHiredEmployee, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
    listHiringApprovalPolicySteps(
      session: AuthSession,
      includeInactive = false,
      onUnauthorized?: () => void,
    ) {
      const query = client.queryString({ includeInactive })
      return client.json(`/api/hiring-requests/policy-steps${query}`, policyStepArray, { session, onUnauthorized })
    },
    createHiringApprovalPolicyStep(
      session: AuthSession,
      input: HiringApprovalPolicyStepRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json('/api/hiring-requests/policy-steps', isPolicyStep, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
    updateHiringApprovalPolicyStep(
      session: AuthSession,
      id: number,
      input: HiringApprovalPolicyStepRequest,
      onUnauthorized?: () => void,
    ) {
      return client.json(`/api/hiring-requests/policy-steps/${id}`, isPolicyStep, {
        method: 'PUT', body: input, session, onUnauthorized,
      })
    },
  }
}
