import type { AuthSession } from '../../auth/session.ts'
import type { HrDashboardReport, HrReportGroup } from '../contracts.ts'
import type { ApiClient } from '../client.ts'
import { isInteger, isRecord } from '../validation.ts'

function isOptionalReportInteger(value: unknown): boolean {
  return value === undefined || isInteger(value)
}

function isReportGroup(value: unknown): value is HrReportGroup {
  return isRecord(value)
    && (value.code === undefined || value.code === null || typeof value.code === 'string')
    && (value.name === undefined || value.name === null || typeof value.name === 'string')
    && isOptionalReportInteger(value.count)
}

function isOptionalReportGroups(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.every(isReportGroup))
}

function isHrDashboardReport(value: unknown): value is HrDashboardReport {
  return isRecord(value)
    && isOptionalReportInteger(value.totalEmployees)
    && isOptionalReportInteger(value.activeEmployees)
    && isOptionalReportInteger(value.inactiveEmployees)
    && isOptionalReportGroups(value.byDepartment)
    && isOptionalReportGroups(value.byPosition)
    && isOptionalReportGroups(value.byStatus)
    && isOptionalReportInteger(value.pendingHiringRequests)
    && isOptionalReportInteger(value.rejectedHiringRequests)
    && isOptionalReportInteger(value.newHiresLast30Days)
    && isOptionalReportInteger(value.terminationsLast30Days)
}

export function createReportService(client: ApiClient) {
  return {
    getHrDashboard(
      session: AuthSession,
      filters: { from?: string; to?: string } = {},
      onUnauthorized?: () => void,
      signal?: AbortSignal,
    ) {
      const query = client.queryString({ from: filters.from, to: filters.to })
      return client.json(`/api/hr/reports/dashboard${query}`, isHrDashboardReport, {
        session, onUnauthorized, signal,
      })
    },
  }
}
