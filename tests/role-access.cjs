const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const src = path.join(__dirname, '../src')
const files = []
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
}
walk(src)
const source = files.map(file => fs.readFileSync(file, 'utf8')).join('\n')
for (const forbidden of ['demoWait', 'seedServices', 'initialEmployees', 'initialRecords', 'payrollFixtures', 'Iomsto-demo1', 'iomsto.example']) {
  assert.equal(source.includes(forbidden), false, `forbidden demo source remains: ${forbidden}`)
}
for (const required of [
  'src/App.tsx', 'src/app/App.tsx', 'src/api/httpClient.ts', 'src/api/services.ts', 'src/api/authTokenStore.ts',
  'src/domain/hr/types.ts', 'src/app/state/appState.ts', 'src/shared/hooks/useApiResource.ts', 'src/shared/components/hr-ui.tsx',
  'src/api/config.ts', 'src/domain/identity/identity.ts', 'src/domain/operations/operations.ts',
  'src/shared/components/hr-components.tsx', 'src/shared/config/ui.ts', 'src/features/attendance/Attendance.tsx',
  'src/features/dashboard/RoleDashboard.tsx', 'src/features/employee-creation/EmployeeCreationWorkspace.tsx',
  'src/features/hr/HrWorkspace.tsx', 'src/features/iam/DepartmentRoleAssignmentsWorkspace.tsx',
  'src/features/projects/Projects.tsx', 'src/features/recruitment/RecruitmentWorkspace.tsx',
  'src/features/transactions/Services.tsx',
]) {
  assert.equal(fs.existsSync(path.join(__dirname, '..', required)), true, `missing architecture file: ${required}`)
}
assert.match(fs.readFileSync(path.join(src, 'App.tsx'), 'utf8'), /app\/App/, 'root App entry must delegate to app/App')
const apiRoot = path.join(src, 'api')
const serviceRoot = path.join(apiRoot, 'services')
const expectedServices = [
  'auth.ts', 'employees.ts', 'requisitions.ts', 'employeeCreation.ts', 'departmentRoleAssignments.ts',
  'notifications.ts', 'dashboards.ts', 'hiring.ts', 'candidates.ts', 'recruitment.ts', 'attendance.ts',
]
for (const file of expectedServices) {
  const full = path.join(serviceRoot, file)
  assert.equal(fs.existsSync(full), true, `missing API domain service: ${file}`)
  assert.match(fs.readFileSync(full, 'utf8'), /\bhttp(?:Blob)?Client\b/, `service bypasses the central HTTP client: ${file}`)
}
const nonClientFetches = files.filter(file => file !== path.join(apiRoot, 'httpClient.ts') && /\bfetch\s*\(/.test(fs.readFileSync(file, 'utf8')))
assert.deepEqual(nonClientFetches, [], 'API calls must not bypass src/api/httpClient.ts')
console.log(`Architecture smoke test passed for ${files.length} TypeScript files.`)
