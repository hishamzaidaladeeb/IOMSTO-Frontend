import assert from 'node:assert/strict'
import test from 'node:test'
import { createBackendApi } from '../../src/api/index.ts'

const session = {
  accessToken: 'mock-access-token',
  tokenType: 'Bearer',
  expiresAt: '2027-01-01T00:00:00.000Z',
  mustChangePassword: false,
}

const lifecycle = {
  employeeId: 31,
  operation: 'JOB_CHANGE',
  effectiveAt: '2027-01-10T00:00:00Z',
  employee: { employeeId: 31 },
}

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob(),
  }
}

test('exposes the latest employee lifecycle and account routes with documented payloads', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (url.includes('/job-changes')) return response(200, lifecycle)
      if (url.includes('/password-reset-link')) return response(202, undefined)
      return response(200, { employeeId: 31, isActive: true, mustChangePassword: false })
    },
  })

  await api.changeEmployeeJob(session, 31, {
    changeType: 'PROMOTION', positionCode: 'LEAD', reason: 'Approved promotion', effectiveDate: '2027-01-10',
  })
  await api.setEmployeeAccountStatus(session, 31, { isActive: true, reason: 'Reactivation approved' })
  await api.sendEmployeePasswordResetLink(session, 31, { reason: 'User requested reset' })
  await api.setEmployeePasswordChangeRequirement(session, 31, { required: true, reason: 'Security policy' })

  assert.equal(requests[0].url, '/api/employees/31/job-changes')
  assert.equal(JSON.parse(requests[0].options.body).changeType, 'PROMOTION')
  assert.equal(requests[1].url, '/api/employees/31/account/status')
  assert.equal(requests[2].url, '/api/employees/31/account/password-reset-link')
  assert.equal(requests[3].url, '/api/employees/31/account/password-change-requirement')
})

test('loads employee audit pages, recruitment documents, and the approval inbox', async () => {
  const requests = []
  const api = createBackendApi({
    fetchImpl: async (url, options) => {
      requests.push({ url, options })
      if (url.includes('/audit-log')) return response(200, { items: [], page: 1, pageSize: 20, totalCount: 0 })
      if (url.includes('/recruitment-documents')) return response(200, [])
      return response(200, { items: [], page: 2, pageSize: 10, totalCount: 0 })
    },
  })

  await api.listEmployeeAuditLog(session, 31, { page: 1, pageSize: 20 })
  await api.listEmployeeRecruitmentDocuments(session, 31)
  await api.listApprovalInbox(session, { page: 2, pageSize: 10 })

  assert.equal(requests[0].url, '/api/employees/31/audit-log?Page=1&PageSize=20')
  assert.equal(requests[1].url, '/api/employees/31/recruitment-documents')
  assert.equal(requests[2].url, '/api/workflows/inbox?page=2&pageSize=10')
})
