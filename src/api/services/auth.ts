import { httpClient } from '@/api/httpClient.ts'
import type { CurrentUserDepartmentScope, CurrentUserProjectScope, CurrentUserTeamScope } from '@/api/types/auth.ts'

export const authApi = {
  login: (request: { userName: string; password: string }) => httpClient<{ accessToken: string | null; tokenType: string | null; expiresAt: string; mustChangePassword: boolean }>('/api/auth/login', { method: 'POST', body: request, auth: false }),
  me: () => httpClient<{ userId: string; employeeId: number | null; username: string; fullName: string | null; roles: string[]; permissions: string[]; mustChangePassword: boolean; accessScope: { departments: CurrentUserDepartmentScope[]; projects: CurrentUserProjectScope[]; teams: CurrentUserTeamScope[] } }>('/api/auth/me'),
  forgotPassword: (email: string) => httpClient<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (request: { userId: string; token: string; newPassword: string }) => httpClient<void>('/api/auth/reset-password', { method: 'POST', body: request, auth: false }),
  changePassword: (request: { currentPassword: string; newPassword: string }) => httpClient<void>('/api/auth/change-password', { method: 'POST', body: request }),
  activateEmployeeAccount: (request: { userId: string; token: string; password: string }) => httpClient<void>('/api/auth/activate-employee-account', { method: 'POST', body: request, auth: false }),
}
