import { createApiClient, type ApiClientOptions } from './client.ts'
import { createEmployeeService } from './services/employees.ts'
import { createHiringService } from './services/hiring.ts'
import { createIamService } from './services/iam.ts'
import { createLeaveAttendanceService } from './services/leaveAttendance.ts'
import { createNotificationService } from './services/notifications.ts'
import { createReportService } from './services/reports.ts'
import { createRecruitmentService } from './services/recruitment.ts'
import { createVacancyService } from './services/vacancies.ts'
import { createWorkflowService } from './services/workflows.ts'

export { ApiError, apiErrorMessage } from './client.ts'
export type * from './contracts.ts'

export function createBackendApi(options: ApiClientOptions = {}) {
  const client = createApiClient(options)
  return {
    ...createEmployeeService(client),
    ...createHiringService(client),
    ...createIamService(client),
    ...createLeaveAttendanceService(client),
    ...createRecruitmentService(client),
    ...createNotificationService(client),
    ...createReportService(client),
    ...createVacancyService(client),
    ...createWorkflowService(client),
  }
}

