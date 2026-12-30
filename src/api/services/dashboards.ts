import { httpClient } from '@/api/httpClient.ts'
import type { AttendanceDistribution, AttendanceSummary, EmployeeGrowth, EmployeeSummary, LeaveSummary, NotificationsSummary, PendingRequestsPage, RecruitmentSummary } from '@/api/types/dashboards.ts'

export const hrDashboardApi = {
  employeeSummary: () => httpClient<{ totalEmployees:number; activeEmployees:number; inactiveEmployees:number; newEmployeesThisMonth:number }>('/api/hr/dashboard/employees-summary'),
  employeeGrowth: (period: '3m'|'6m'|'12m' = '6m') => httpClient<{ period:string; data:Array<{ month:string; newEmployees:number; totalEmployees:number }> }>(`/api/hr/dashboard/employees-growth?period=${period}`),
  recruitmentSummary: () => httpClient<{ totalApplications:number; newApplications:number; underReview:number; interviewing:number; offersSent:number; hired:number; rejected:number }>('/api/hr/dashboard/recruitment-summary'),
  attendanceSummary: () => httpClient<{ date:string; expectedEmployees:number; present:number; late:number; absent:number; pendingCheckout:number; attendanceRate:number }>('/api/hr/dashboard/attendance-summary'),
  attendanceDistribution: () => httpClient<{ date:string; totalExpected:number; distribution:Array<{status:string;count:number;percentage:number}> }>('/api/hr/dashboard/attendance-distribution'),
  leaveSummary: () => httpClient<{ totalRequests:number; pending:number; approved:number; rejected:number; cancelled:number }>('/api/hr/dashboard/leaves-summary'),
  pendingRequests: (page = 1, pageSize = 10) => httpClient<{ totalCount:number; items:Array<{requestId:number;requestType:string;title:string;submittedBy:string;submittedAt:string;status:string;actionUrl?:string|null}>; page:number; pageSize:number }>(`/api/hr/dashboard/pending-requests?page=${page}&pageSize=${pageSize}`),
  notificationsSummary: () => httpClient<{ totalNotifications:number; unreadCount:number; readCount:number }>('/api/hr/dashboard/notifications-summary'),
}
