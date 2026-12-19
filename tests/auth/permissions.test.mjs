import assert from 'node:assert/strict'
import test from 'node:test'
import {
  backendPermissions,
  canAccessWorkspace,
  canApproveJobRequisition,
  canEditEmployeePersonalDetails,
  featurePermissionDecision,
  hasDepartmentPermission,
  hasDepartmentRole,
  hasPermission,
  hasRole,
  permissionMatrix,
  roleWorkspaceRoutes,
  workspaceRoleClaims,
} from '../../src/auth/permissions.ts'

const user = {
  userId: 'test-user',
  employeeId: 31,
  username: 'test-user',
  fullName: 'Test User',
  roles: ['ExecutiveApprover'],
  permissions: [backendPermissions.employeeView],
  accessScope: {
    departments: [
      {
        departmentId: 2,
        departmentCode: 'OPS',
        roles: ['ExecutiveApprover'],
        permissions: [backendPermissions.recruitmentManage, backendPermissions.hiringApprove, backendPermissions.employeeView],
      },
      {
        departmentId: 3,
        departmentCode: 'FIN',
        roles: [],
        permissions: [backendPermissions.hiringReview],
      },
    ],
    projects: [],
  },
}

test('permission checks compare the exact Backend permission value', () => {
  assert.equal(hasPermission(user, backendPermissions.employeeView), true)
  assert.equal(hasPermission(user, 'hr.employee.view'), false)
  assert.equal(hasPermission(user, ''), false)
  assert.equal(hasPermission(null, backendPermissions.employeeView), false)
})

test('role checks require an exact role claim and never infer from the username', () => {
  assert.equal(hasRole(user, 'ExecutiveApprover'), true)
  assert.equal(hasRole(user, 'executiveapprover'), false)
  assert.equal(hasRole({ ...user, username: 'admin', roles: [] }, 'SystemAdmin'), false)
  assert.equal(hasRole(null, 'SystemAdmin'), false)
})

test('workspace identities use exact Backend claims and employees is a permission-gated workspace alias', () => {
  for (const [workspace, claim] of Object.entries(workspaceRoleClaims)) {
    if (claim === null) continue
    assert.equal(canAccessWorkspace({ ...user, roles: [claim] }, workspace), true)
    assert.equal(canAccessWorkspace({ ...user, roles: [claim.toLowerCase()] }, workspace), false)
  }
  assert.equal(roleWorkspaceRoutes.length, 6)
  assert.equal(canAccessWorkspace({
    ...user,
    roles: ['Employee'],
    permissions: [],
    accessScope: { departments: [], projects: [] },
  }, 'employees'), false)
  assert.equal(canAccessWorkspace({
    ...user,
    roles: [],
    permissions: [],
    accessScope: {
      departments: [{ departmentId: 2, departmentCode: 'OPS', roles: [], permissions: [backendPermissions.employeeView] }],
      projects: [],
    },
  }, 'employees'), true)
})

test('the permission matrix grants only documented actions and fails closed for unmapped operations', () => {
  assert.deepEqual(permissionMatrix.employees.view, [backendPermissions.employeeView])
  assert.deepEqual(permissionMatrix.employees.create, [backendPermissions.employeeCreate])
  assert.deepEqual(permissionMatrix.employees.readDetails, [backendPermissions.employeeView])
  assert.deepEqual(permissionMatrix.employees.edit, [backendPermissions.employeeEdit])
  assert.deepEqual(permissionMatrix.employees.delete, [])
  assert.deepEqual(permissionMatrix.employees.export, [])
  assert.deepEqual(permissionMatrix.employees.download, [backendPermissions.employeeDownload])
  assert.deepEqual(permissionMatrix.employees.archive, [backendPermissions.employeeArchive])
  assert.deepEqual(permissionMatrix.hiringRequests.create, [])
  assert.deepEqual(permissionMatrix.recruitment.export, [])
  assert.deepEqual(permissionMatrix.reports.view, [backendPermissions.reportView])
  assert.deepEqual(permissionMatrix.reports.create, [])
  assert.deepEqual(permissionMatrix.leave.view, [
    backendPermissions.leaveView,
    backendPermissions.leaveManage,
    backendPermissions.leaveApprove,
  ])
  assert.deepEqual(permissionMatrix.leave.create, [backendPermissions.leaveManage])
  assert.deepEqual(permissionMatrix.leave.approve, [backendPermissions.leaveApprove])
  assert.deepEqual(permissionMatrix.leave.delete, [])
  assert.deepEqual(permissionMatrix.attendance.view, [
    backendPermissions.attendanceView,
    backendPermissions.attendanceManage,
    backendPermissions.attendanceApprove,
  ])
  assert.deepEqual(permissionMatrix.attendance.create, [backendPermissions.attendanceManage])
  assert.deepEqual(permissionMatrix.attendance.approve, [backendPermissions.attendanceApprove])
  assert.deepEqual(permissionMatrix.attendance.delete, [])
})

test('organization permissions or exact department-scoped permissions grant department access', () => {
  assert.equal(hasDepartmentPermission(user, backendPermissions.employeeView, { departmentId: 2 }), true)
  assert.equal(hasDepartmentPermission(user, backendPermissions.employeeView, { departmentCode: 'OPS' }), true)
  assert.equal(hasDepartmentPermission(user, backendPermissions.employeeView, { departmentId: 3 }), true)
  assert.equal(hasDepartmentPermission(user, backendPermissions.employeeView, { departmentCode: 'UNKNOWN' }), true)
  const departmentOnlyUser = { ...user, permissions: [] }
  assert.equal(hasDepartmentPermission(departmentOnlyUser, backendPermissions.employeeView, { departmentId: 2 }), true)
  assert.equal(hasDepartmentPermission(departmentOnlyUser, backendPermissions.employeeView, { departmentId: 3 }), false)
  assert.equal(hasDepartmentPermission(departmentOnlyUser, backendPermissions.employeeView, { departmentCode: 'UNKNOWN' }), false)
  assert.equal(hasDepartmentPermission(departmentOnlyUser, backendPermissions.employeeView, {}), false)
  assert.equal(hasDepartmentPermission(user, backendPermissions.employeeView, {}), false)
  assert.equal(hasDepartmentPermission(user, 'HR.UNKNOWN.PERMISSION', { departmentId: 2 }), false)
})

test('protected feature decisions allow organization or scoped permissions and fail closed', () => {
  assert.equal(featurePermissionDecision(user, 'recruitment'), 'allowed')
  assert.equal(featurePermissionDecision(user, 'hiringRequests'), 'allowed')
  assert.equal(featurePermissionDecision(user, 'employees'), 'allowed')
  assert.equal(featurePermissionDecision({
    ...user,
    permissions: [backendPermissions.reportView],
    accessScope: { departments: [], projects: [] },
  }, 'reports'), 'allowed')
  assert.equal(featurePermissionDecision({
    ...user,
    permissions: [],
    accessScope: { departments: [], projects: [] },
  }, 'reports'), 'denied')
  assert.equal(featurePermissionDecision({
    accessScope: { departments: [{ departmentId: 8, roles: [], permissions: [] }], projects: [] },
    permissions: [backendPermissions.employeeView],
  }, 'employees'), 'allowed')
  assert.equal(featurePermissionDecision({
    accessScope: {
      departments: [{ departmentId: 8, roles: [], permissions: [backendPermissions.employeeView] }],
      projects: [],
    },
    permissions: [],
  }, 'employees'), 'allowed')
  assert.equal(featurePermissionDecision({
    accessScope: { departments: [], projects: [] },
    permissions: [],
  }, 'employees'), 'denied')
  assert.equal(featurePermissionDecision(null, 'employees'), 'denied')
  assert.equal(featurePermissionDecision({
    ...user,
    permissions: [backendPermissions.leaveView],
    accessScope: { departments: [], projects: [] },
  }, 'leave'), 'allowed')
  assert.equal(featurePermissionDecision({
    ...user,
    permissions: [],
    accessScope: {
      departments: [{ departmentId: 2, departmentCode: 'OPS', roles: [], permissions: [backendPermissions.attendanceApprove] }],
      projects: [],
    },
  }, 'attendance'), 'allowed')
  assert.equal(featurePermissionDecision({
    ...user,
    permissions: [],
    accessScope: { departments: [], projects: [] },
  }, 'attendance'), 'denied')
})

test('department role checks require a matching department scope', () => {
  assert.equal(hasDepartmentRole(user, 'ExecutiveApprover', { departmentId: 2 }), true)
  assert.equal(hasDepartmentRole(user, 'ExecutiveApprover', { departmentId: 3 }), true)
  assert.equal(hasDepartmentRole(user, 'ExecutiveApprover', { departmentId: 4 }), false)
  assert.equal(hasDepartmentRole(user, 'executiveapprover', { departmentId: 2 }), false)
})

test('job-requisition approval fails closed without assignment and verified non-owner identity', () => {
  assert.equal(canApproveJobRequisition(user, 2, 45, true), true)
  assert.equal(canApproveJobRequisition(user, 2, 31, true), false)
  assert.equal(canApproveJobRequisition(user, 2, null, true), false)
  assert.equal(canApproveJobRequisition({ ...user, employeeId: null }, 2, 45, true), false)
  assert.equal(canApproveJobRequisition(user, 3, 45, true), false)
  assert.equal(canApproveJobRequisition(user, 2, 45, false), false)
})

test('employee personal editing requires scoped edit permission and a known non-self identity', () => {
  const editor = {
    ...user,
    accessScope: {
      ...user.accessScope,
      departments: user.accessScope.departments.map((department) => department.departmentId === 2
        ? { ...department, permissions: [...department.permissions, backendPermissions.employeeEdit] }
        : department),
    },
  }
  assert.equal(canEditEmployeePersonalDetails(editor, 45, 'OPS'), true)
  assert.equal(canEditEmployeePersonalDetails(editor, 31, 'OPS'), false)
  assert.equal(canEditEmployeePersonalDetails({ ...editor, employeeId: null }, 45, 'OPS'), false)
  assert.equal(canEditEmployeePersonalDetails(editor, 45, null), false)
  assert.equal(canEditEmployeePersonalDetails(editor, 45, 'FIN'), false)
})
