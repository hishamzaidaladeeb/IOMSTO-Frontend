import { dateAt, isoDay, type Entry } from '../types/hr'

export const roles = {
  SystemAdmin: ['مسؤول النظام', 'مساحة إدارة النظام', 'أدر إتاحة الوحدات للأدوار وراجع حالات الواجهة.'],
  HrManager: ['مدير الموارد البشرية', 'لوحة إدارة الموارد البشرية', 'تابع القوى العاملة ودورة التوظيف وسياسة الدوام.'],
  HrOfficer: ['مسؤول الموارد البشرية', 'لوحة عمليات التوظيف', 'راجع احتياجات التوظيف وسجلات الدوام وطلبات التصحيح المحالة إليك.'],
  DepartmentHead: ['رئيس القسم', 'لوحة احتياجات القسم', 'قدّم احتياج القسم وتابع القرارات أو أعد إرسال الطلبات المعادة.'],
  ExecutiveApprover: ['المعتمد التنفيذي', 'لوحة الاعتماد التنفيذي', 'اتخذ القرار النهائي في الطلبات المحالة إليك.'],
  FinanceManager: ['مدير المالية', 'مساحة المالية', 'اطّلع على الميزانيات والتكاليف المصرّح بها.'],
  ProjectManager: ['مدير المشروع', 'مساحة المشاريع', 'أدر مشاريعك ووزّع المهام وتابع الإنجاز والعوائق.'],
  TeamLead: ['قائد الفريق', 'مساحة الفريق', 'تابع سجلات دوام فريقك ومهامه وارفع العوائق.'],
  Employee: ['موظف', 'مساحتي الوظيفية', 'راجع ملفك الوظيفي وسجّل دوامك وتابع مهامك المسندة إليك.'],
} as const
export type Role = keyof typeof roles
export type Account = { id: string; role: Role; name: string; email: string; employeeId: string; departmentId?: number; departmentName?: string; departmentScopes?: Array<{ departmentId: number; departmentName: string }>; permissions?: string[]; password?: string }
export type Stage = 'hr' | 'executive' | 'returned' | 'approved' | 'rejected'
export const stages: Record<Stage, string> = { hr: 'قيد المراجعة', executive: 'بانتظار الموافقة', returned: 'معاد للتعديل', approved: 'معتمد', rejected: 'مرفوض' }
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
}
export type Letter = { id: string; kind: 'activate' | 'reset'; accountId: string; email: string; expires: number; used?: boolean }
export type Notice = { id: string; target: string; text: string; path: string; date: string; read?: boolean; serverId?: number }

export const isHR = (role: Role) => role === 'HrManager' || role === 'HrOfficer'
export const canRead = (actor: Account, request: HiringRequest) => request.allowedActions !== undefined || isHR(actor.role) || request.owner === actor.id || (request.approver === actor.id && ['executive', 'approved', 'rejected'].includes(request.stage))
export const actions = (actor: Account, request: HiringRequest): Stage[] => request.allowedActions !== undefined
  ? [
      ...(request.allowedActions.includes('APPROVE') ? ['executive' as const] : []),
      ...(request.allowedActions.includes('REQUEST_CHANGES') ? ['returned' as const] : []),
      ...(request.allowedActions.includes('REJECT') ? ['rejected' as const] : []),
      ...(request.allowedActions.includes('SUBMIT') ? ['hr' as const] : []),
      ...(request.allowedActions.includes('ACTIVATE') ? ['approved' as const] : []),
    ]
  :
  request.stage === 'hr' && request.reviewer === actor.id && isHR(actor.role) ? ['executive', 'returned'] :
  request.stage === 'executive' && request.approver === actor.id && actor.role === 'ExecutiveApprover' ? ['approved', 'rejected'] :
  request.stage === 'returned' && request.owner === actor.id && actor.role === 'DepartmentHead' ? ['hr'] : []
export const decisionNames: Record<Stage, string> = { hr: 'إرسال الطلب للمراجعة', executive: 'الموافقة على الخطوة', returned: 'إعادة للتعديل', approved: 'تفعيل الطلب المعتمد', rejected: 'رفض الطلب' }

export const makeLetter = (account: Account, kind: Letter['kind']): Letter => ({ id: crypto.randomUUID(), kind, accountId: account.id, email: account.email, expires: Date.now() + 30 * 60000 })
export const notice = (target: string, text: string, path: string): Notice => ({ id: crypto.randomUUID(), target, text, path, date: dateAt() })
export const emptyHiringRequest = (entry: Entry): HiringRequest => ({ entry, stage: 'hr', owner: '', reviewer: '', approver: '' })
void isoDay
