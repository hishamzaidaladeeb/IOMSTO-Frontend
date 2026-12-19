import type { AuthSession } from '../../auth/session.ts'
import type {
  ApprovalDelegationResponse,
  ApprovalInboxItem,
  ApprovalInboxPage,
  CreateApprovalDelegationRequest,
} from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isOptionalInteger, isOptionalString, isPage, isRecord } from '../validation.ts'

function isApprovalInboxItem(value: unknown): value is ApprovalInboxItem {
  return isRecord(value) && isInteger(value.requisitionId)
    && isOptionalString(value.jobTitle) && isOptionalString(value.stepCode)
    && typeof value.assignedAt === 'string' && isOptionalString(value.dueAt)
    && typeof value.isDelegated === 'boolean'
}

function isApprovalDelegation(value: unknown): value is ApprovalDelegationResponse {
  return isRecord(value) && isInteger(value.id)
    && isOptionalString(value.delegatorUserId) && isOptionalString(value.delegateUserId)
    && isOptionalInteger(value.workflowDefinitionId) && typeof value.effectiveFrom === 'string'
    && isOptionalString(value.effectiveTo) && isOptionalString(value.reason)
}

export function createWorkflowService(client: ApiClient) {
  return {
    listApprovalInbox(session: AuthSession, filters: { page?: number; pageSize?: number } = {}, onUnauthorized?: () => void, signal?: AbortSignal) {
      const query = client.queryString({ page: filters.page, pageSize: filters.pageSize })
      return client.json(`/api/workflows/inbox${query}`,
        (value): value is ApprovalInboxPage => isPage(value, isApprovalInboxItem),
        { session, onUnauthorized, signal })
    },
    listApprovalDelegations(session: AuthSession, onUnauthorized?: () => void, signal?: AbortSignal) {
      return client.json('/api/workflows/delegations', (value): value is ApprovalDelegationResponse[] =>
        Array.isArray(value) && value.every(isApprovalDelegation), { session, onUnauthorized, signal })
    },
    createApprovalDelegation(session: AuthSession, input: CreateApprovalDelegationRequest, onUnauthorized?: () => void) {
      return client.json('/api/workflows/delegations', isApprovalDelegation, {
        method: 'POST', body: input, session, onUnauthorized, expectedStatus: 201,
      })
    },
  }
}
