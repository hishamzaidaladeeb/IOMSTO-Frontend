export type EmployeeSummary = { totalEmployees: number; activeEmployees: number; inactiveEmployees: number; newEmployeesThisMonth: number }
export type EmployeeGrowth = { period: string; data: Array<{ month: string; newEmployees: number; totalEmployees: number }> }
export type RecruitmentSummary = { totalApplications: number; newApplications: number; underReview: number; interviewing: number; offersSent: number; hired: number; rejected: number }
export type AttendanceSummary = { date: string; expectedEmployees: number; present: number; late: number; absent: number; pendingCheckout: number; attendanceRate: number }
export type AttendanceDistribution = { date: string; totalExpected: number; distribution: Array<{ status: string; count: number; percentage: number }> }
export type LeaveSummary = { totalRequests: number; pending: number; approved: number; rejected: number; cancelled: number }
export type PendingRequestsPage = { totalCount: number; items: Array<{ requestId: number; requestType: string; title: string; submittedBy: string; submittedAt: string; status: string; actionUrl?: string | null }>; page: number; pageSize: number }
export type NotificationsSummary = { totalNotifications: number; unreadCount: number; readCount: number }
