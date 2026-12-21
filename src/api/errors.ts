export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly details?: unknown) {
    super(message)
    this.name = 'ApiError'
  }
}

export const apiErrorMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'انتهت جلسة الدخول. سجّل الدخول مرة أخرى.'
    if (error.status === 403) return 'لا تملك صلاحية تنفيذ هذا الإجراء.'
    return error.message
  }
  return error instanceof Error ? error.message : 'تعذّر الاتصال بالخادم.'
}
