import { dateAt, isoDay, type Entry } from '@/domain/hr/types.ts'

export const roles = {
  SystemAdmin: ['مسؤول النظام', 'مساحة إدارة النظام', 'أدر إتاحة الوحدات للأدوار وراجع حالات الواجهة.'],
  GeneralManager: ['المدير العام', 'مساحة متابعة عامة', 'تعرض الوحدات وفق صلاحيات Backend المسندة للحساب.'],
  HrManager: ['مدير الموارد البشرية', 'لوحة إدارة الموارد البشرية', 'تابع القوى العاملة ودورة التوظيف وسياسة الدوام.'],
  HrOfficer: ['مسؤول الموارد البشرية', 'لوحة عمليات التوظيف', 'راجع احتياجات التوظيف وسجلات الدوام وطلبات التصحيح المحالة إليك.'],
  DepartmentHead: ['رئيس القسم', 'لوحة احتياجات القسم', 'قدّم احتياج القسم وتابع القرارات أو أعد إرسال الطلبات المعادة.'],
  ExecutiveApprover: ['المعتمد التنفيذي', 'لوحة الاعتماد التنفيذي', 'اتخذ القرار النهائي في الطلبات المحالة إليك.'],
  FinanceManager: ['مدير المالية', 'مساحة المالية', 'اطّلع على الميزانيات والتكاليف المصرّح بها.'],
  ITManager: ['مدير تقنية المعلومات', 'مراجعة احتياجات تقنية المعلومات', 'راجع طلبات الاحتياج المسندة ضمن نطاق الصلاحيات.'],
  ProjectManager: ['مدير المشروع', 'مساحة المشاريع', 'أدر مشاريعك ووزّع المهام وتابع الإنجاز والعوائق.'],
  TeamLead: ['قائد الفريق', 'مساحة الفريق', 'تابع سجلات دوام فريقك ومهامه وارفع العوائق.'],
  Employee: ['موظف', 'مساحتي الوظيفية', 'راجع ملفك الوظيفي وسجّل دوامك وتابع مهامك المسندة إليك.'],
} as const
export type Role = keyof typeof roles
export type Account = { id: string; role: Role; roles?: Role[]; name: string; email: string; employeeId: string; departmentId?: number; departmentName?: string; departmentScopes?: Array<{ departmentId: number; departmentName: string }>; permissions?: string[]; password?: string }
export type Stage = 'submit' | 'approve' | 'returned' | 'approved' | 'rejected'
export const stages: Record<Stage, string> = { submit: 'قيد المراجعة', approve: 'بانتظار الاعتماد', returned: 'معاد للتعديل', approved: 'معتمد', rejected: 'مرفوض' }
export type HiringRequest = {
  entry: Entry
  stage: Stage
  owner: string
  reviewer: string
  approver: string
  employeeId?: string
  requestType?: 'INTERNAL' | 'RECRUITMENT' | null
  currentStage?: string | null
  currentAssigneeUserIds?: string[]
  awaitingAssignment?: boolean
  allowedActions?: string[]
  departmentId?: number
}
export type Letter = { id: string; kind: 'activate' | 'reset'; accountId: string; email: string; expires: number; used?: boolean }
export type Notice = { id: string; target: string; text: string; path: string; date: string; read?: boolean; serverId?: number }

export const isHR = (role: Role) => role === 'HrManager' || role === 'HrOfficer'
export const canRead = (_actor: Account, request: HiringRequest) => request.allowedActions !== undefined
export const actions = (actor: Account, request: HiringRequest): Stage[] => request.allowedActions !== undefined
  ? [
      ...(request.allowedActions.includes('APPROVE') ? ['approve' as const] : []),
      ...(request.allowedActions.includes('REQUEST_CHANGES') ? ['returned' as const] : []),
      ...(request.allowedActions.includes('REJECT') ? ['rejected' as const] : []),
      ...(request.allowedActions.includes('SUBMIT') ? ['submit' as const] : []),
      ...(request.allowedActions.includes('ACTIVATE') ? ['approved' as const] : []),
      ...(request.allowedActions.includes('OPEN') ? ['approved' as const] : []),
    ]
  : []
export const decisionNames: Record<Stage, string> = { submit: 'إرسال الطلب للمراجعة', approve: 'اعتماد الخطوة الحالية', returned: 'إعادة للتعديل', approved: 'فتح الشاغر', rejected: 'رفض الطلب' }

export const makeLetter = (account: Account, kind: Letter['kind']): Letter => ({ id: crypto.randomUUID(), kind, accountId: account.id, email: account.email, expires: Date.now() + 30 * 60000 })
export const notice = (target: string, text: string, path: string): Notice => ({ id: crypto.randomUUID(), target, text, path, date: dateAt() })
export const emptyHiringRequest = (entry: Entry): HiringRequest => ({ entry, stage: 'submit', owner: '', reviewer: '', approver: '' })
void isoDay
