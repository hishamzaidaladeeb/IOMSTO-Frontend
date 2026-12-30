import { httpClient } from '@/api/httpClient.ts'
import type { Employee } from '@/domain/hr/types.ts'
import type { EmployeeDirectoryItem } from '@/api/types/employees.ts'

export const employeesApi = {
  list: (query: { search?: string; departmentId?: number; jobTitleId?: number; status?: string; page?: number; pageSize?: number } = {}) => {
    const params = new URLSearchParams()
    if (query.search) params.set('search', query.search)
    if (query.departmentId) params.set('departmentId', String(query.departmentId))
    if (query.jobTitleId) params.set('jobTitleId', String(query.jobTitleId))
    if (query.status) params.set('status', query.status)
    params.set('page', String(query.page ?? 1))
    params.set('pageSize', String(query.pageSize ?? 100))
    const suffix = params.toString()
    return httpClient<{ items: EmployeeDirectoryItem[]; page: number; pageSize: number; totalCount: number; totalPages: number }>(`/api/employees${suffix ? `?${suffix}` : ''}`)
  },
  get: (id: string) => httpClient<Employee>(`/api/employees/${encodeURIComponent(id)}`),
  inviteAccount: (employeeId: string | number) => httpClient<{ message: string }>(`/api/employees/${encodeURIComponent(employeeId)}/account-invitations`, { method: 'POST' }),
}
