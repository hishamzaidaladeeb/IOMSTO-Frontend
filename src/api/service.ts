import { apiBaseUrl } from './config'
import { createApiClient } from './client.ts'
import { createEmployeeService } from './services/employees.ts'
import { createHiringService } from './services/hiring.ts'
import { createIamService } from './services/iam.ts'
import { createLeaveAttendanceService } from './services/leaveAttendance.ts'
import { createNotificationService } from './services/notifications.ts'
import { createReportService } from './services/reports.ts'
import { createRecruitmentService } from './services/recruitment.ts'
import { createVacancyService } from './services/vacancies.ts'
import { createWorkflowService } from './services/workflows.ts'

const client = createApiClient({
  baseUrl: apiBaseUrl,
})

export const employeeApi = createEmployeeService(client)
export const hiringApi = createHiringService(client)
export const iamApi = createIamService(client)
export const leaveAttendanceApi = createLeaveAttendanceService(client)
export const notificationApi = createNotificationService(client)
export const reportApi = createReportService(client)
export const recruitmentApi = createRecruitmentService(client)
export const vacancyApi = createVacancyService(client)
export const workflowApi = createWorkflowService(client)
