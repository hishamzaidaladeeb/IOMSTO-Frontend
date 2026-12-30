import type { Entry } from '@/domain/hr/types.ts'

/** API Integration: payroll values must be returned by the backend; this only formats an already received DTO. */
export const payrollNet = (values: Entry['values']) => Number(values?.base || 0) + Number(values?.allowance || 0) + Number(values?.overtime || 0) - Number(values?.deduction || 0)
