import type { CurrentUserResponse } from './api.ts'

export type ProtectedFeature = 'recruitment' | 'hiringRequests' | 'employees' | 'reports' | 'leave' | 'attendance'
export type WorkspaceRole =
  | 'admin'
  | 'hr.manager'
  | 'finance.manager'
  | 'project.manager'
  | 'team.lead'
  | 'employee'
  | 'employees'

export const backendPermissions = {
  recruitmentManage: 'HR.RECRUITMENT.MANAGE',
  hiringReview: 'HR.HIRING.REVIEW',
  hiringApprove: 'HR.HIRING.APPROVE',
  hiringReject: 'HR.HIRING.REJECT',
  employeeView: 'HR.EMPLOYEE.VIEW',
  employeeCreate: 'HR.EMPLOYEE.CREATE',
  employeeEdit: 'HR.EMPLOYEE.EDIT',
  employeeDownload: 'HR.EMPLOYEE.DOWNLOAD',
  employeeArchive: 'HR.EMPLOYEE.ARCHIVE',
  reportView: 'HR.REPORTS.VIEW',
  leaveView: 'HR.LEAVE.VIEW',
  leaveManage: 'HR.LEAVE.MANAGE',
  leaveApprove: 'HR.LEAVE.APPROVE',
  attendanceView: 'HR.ATTENDANCE.VIEW',
  attendanceManage: 'HR.ATTENDANCE.MANAGE',
  attendanceApprove: 'HR.ATTENDANCE.APPROVE',
} as const

export const workspaceRoleClaims: Record<WorkspaceRole, string | null> = {
  admin: 'SystemAdmin',
  'hr.manager': 'HrManager',
  'finance.manager': 'FinanceManager',
  'project.manager': 'ProjectManager',
  'team.lead': 'TeamLead',
  employee: 'Employee',
  employees: null,
}

export const roleWorkspaceRoutes = [
  { role: 'admin', path: '/admin' },
  { role: 'hr.manager', path: '/hr-manager' },
  { role: 'finance.manager', path: '/finance-manager' },
  { role: 'project.manager', path: '/project-manager' },
  { role: 'team.lead', path: '/team-lead' },
  { role: 'employee', path: '/employee' },
] as const satisfies readonly { role: WorkspaceRole; path: string }[]

type PermissionActions = {
  view: readonly string[]
  create: readonly string[]
  readDetails: readonly string[]
  edit: readonly string[]
  delete: readonly string[]
  approve: readonly string[]
  reject: readonly string[]
  export: readonly string[]
  download: readonly string[]
  archive: readonly string[]
}

export const permissionMatrix: Record<ProtectedFeature, PermissionActions> = {
  recruitment: {
    view: [backendPermissions.recruitmentManage, backendPermissions.hiringApprove],
    create: [backendPermissions.recruitmentManage],
    readDetails: [backendPermissions.recruitmentManage, backendPermissions.hiringApprove],
    edit: [backendPermissions.recruitmentManage],
    delete: [],
    approve: [backendPermissions.hiringApprove],
    reject: [backendPermissions.hiringReject],
    export: [],
    download: [],
    archive: [],
  },
  hiringRequests: {
    view: [backendPermissions.hiringReview],
    create: [],
    readDetails: [backendPermissions.hiringReview],
    edit: [],
    delete: [],
    approve: [backendPermissions.hiringApprove],
    reject: [backendPermissions.hiringReject],
    export: [],
    download: [],
    archive: [],
  },
  employees: {
    view: [backendPermissions.employeeView],
    create: [backendPermissions.employeeCreate],
    readDetails: [backendPermissions.employeeView],
    edit: [backendPermissions.employeeEdit],
    delete: [],
    approve: [],
    reject: [],
    export: [],
    download: [backendPermissions.employeeDownload],
    archive: [backendPermissions.employeeArchive],
  },
  reports: {
    view: [backendPermissions.reportView],
    create: [],
    readDetails: [backendPermissions.reportView],
    edit: [],
    delete: [],
    approve: [],
    reject: [],
    export: [],
    download: [],
    archive: [],
  },
  leave: {
    view: [backendPermissions.leaveView, backendPermissions.leaveManage, backendPermissions.leaveApprove],
    create: [backendPermissions.leaveManage],
    readDetails: [backendPermissions.leaveView, backendPermissions.leaveApprove],
    edit: [],
    delete: [],
    approve: [backendPermissions.leaveApprove],
    reject: [backendPermissions.leaveApprove],
    export: [],
    download: [backendPermissions.leaveView, backendPermissions.leaveApprove],
    archive: [],
  },
  attendance: {
    view: [backendPermissions.attendanceView, backendPermissions.attendanceManage, backendPermissions.attendanceApprove],
    create: [backendPermissions.attendanceManage],
    readDetails: [backendPermissions.attendanceView, backendPermissions.attendanceApprove],
    edit: [backendPermissions.attendanceManage],
    delete: [],
    approve: [backendPermissions.attendanceApprove],
    reject: [backendPermissions.attendanceApprove],
    export: [],
    download: [],
    archive: [],
  },
}

type DepartmentTarget = {
  departmentId?: number
  departmentCode?: string | null
}

function isDepartmentInTarget(
  department: CurrentUserResponse['accessScope']['departments'][number],
  target: DepartmentTarget,
): boolean {
  if (target.departmentId !== undefined) return department.departmentId === target.departmentId
  if (target.departmentCode) return department.departmentCode === target.departmentCode
  return false
}

export function hasPermission(
  currentUser: Pick<CurrentUserResponse, 'permissions'> | null,
  permission: string,
): boolean {
  return permission.length > 0 && currentUser?.permissions.includes(permission) === true
}

export function hasRole(
  currentUser: Pick<CurrentUserResponse, 'roles'> | null,
  role: string,
): boolean {
  return role.length > 0 && currentUser?.roles.includes(role) === true
}

export function hasDepartmentPermission(
  currentUser: Pick<CurrentUserResponse, 'permissions' | 'accessScope'> | null,
  permission: string,
  target: DepartmentTarget,
): boolean {
  const hasTarget = target.departmentId !== undefined || Boolean(target.departmentCode)
  return permission.length > 0
    && hasTarget
    && (hasPermission(currentUser, permission)
      || currentUser?.accessScope.departments.some((department) =>
        isDepartmentInTarget(department, target) && department.permissions.includes(permission)) === true)
}

export function hasAnyDepartmentPermission(
  currentUser: Pick<CurrentUserResponse, 'permissions' | 'accessScope'> | null,
  permissions: readonly string[],
): boolean {
  return permissions.length > 0
    && (permissions.some((permission) => hasPermission(currentUser, permission))
      || currentUser?.accessScope.departments.some((department) =>
        permissions.some((permission) => department.permissions.includes(permission))) === true)
}

export function hasDepartmentRole(
  currentUser: Pick<CurrentUserResponse, 'roles' | 'accessScope'> | null,
  role: string,
  target: DepartmentTarget,
): boolean {
  return role.length > 0
    && currentUser?.accessScope.departments.some((department) =>
      isDepartmentInTarget(department, target)
      && (department.roles.includes(role) || currentUser.roles.includes(role))) === true
}

export function canApproveJobRequisition(
  currentUser: Pick<CurrentUserResponse, 'employeeId' | 'permissions' | 'accessScope'> | null,
  departmentId: number,
  requesterEmployeeId: number | null | undefined,
  assignedToCurrentUser: boolean,
): boolean {
  const currentEmployeeId = currentUser?.employeeId
  return assignedToCurrentUser
    && currentEmployeeId !== undefined
    && currentEmployeeId !== null
    && requesterEmployeeId !== undefined
    && requesterEmployeeId !== null
    && currentEmployeeId !== requesterEmployeeId
    && hasDepartmentPermission(currentUser, backendPermissions.hiringApprove, { departmentId })
}

export function canEditEmployeePersonalDetails(
  currentUser: Pick<CurrentUserResponse, 'employeeId' | 'permissions' | 'accessScope'> | null,
  employeeId: number,
  departmentCode: string | null | undefined,
): boolean {
  const currentEmployeeId = currentUser?.employeeId
  return Boolean(departmentCode)
    && currentEmployeeId !== undefined
    && currentEmployeeId !== null
    && currentEmployeeId !== employeeId
    && hasDepartmentPermission(currentUser, backendPermissions.employeeEdit, { departmentCode })
}

export function requiredPermissionsForFeature(feature: ProtectedFeature): readonly string[] {
  return permissionMatrix[feature].view
}

export function featurePermissionDecision(
  currentUser: Pick<CurrentUserResponse, 'permissions' | 'accessScope'> | null,
  feature: ProtectedFeature,
): 'allowed' | 'denied' | 'unmapped' {
  const permissions = requiredPermissionsForFeature(feature)
  if (permissions.length === 0) return 'unmapped'
  return hasAnyDepartmentPermission(currentUser, permissions) ? 'allowed' : 'denied'
}

export function canAccessWorkspace(
  currentUser: Pick<CurrentUserResponse, 'roles' | 'permissions' | 'accessScope'> | null,
  workspace: WorkspaceRole,
): boolean {
  if (workspace === 'employees') return featurePermissionDecision(currentUser, 'employees') === 'allowed'
  const requiredRole = workspaceRoleClaims[workspace]
  return requiredRole !== null && hasRole(currentUser, requiredRole)
}
