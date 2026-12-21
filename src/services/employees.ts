const employeeResources = ['leave', 'attendance', 'documents', 'performance', 'training', 'benefits', 'payroll', 'offboarding']
export const isEmployeeResource = (key: string) => employeeResources.includes(key)

/** API Integration: employee creation and related records are handled by employeesApi; no browser-side record generation. */
export const employeeResourceKeys = employeeResources as readonly string[]
