import { isoDay, type Employee } from '@/domain/hr/types.ts'
import type { Account, Role } from '@/domain/identity/identity.ts'
import { departmentScope, event, idFor, leadsProject, managesProject, sameTeam, type Audit, type Project } from '@/domain/operations/operations.ts'

export const units = { services: 'الطلبات', claims: 'المطالبات' } as const
export type Unit = keyof typeof units
export const labels = { leave: 'إجازة', certificate: 'شهادة عمل', allowance: 'بدل مالي', expense: 'مصروف مشروع', travel: 'مصاريف سفر' } as const
export type Kind = keyof typeof labels
type StepAction = 'review' | 'verify' | 'approve'
type Step = { role: Role; assignee: string; action: StepAction }
export type Service = { id: string; kind: Kind; owner: string; employee: string; title: string; detail: string; day: string; project?: string; amount?: number; file?: File; period?: [string, string]; steps: Step[]; current: number; state: 'pending' | 'approved' | 'rejected' | 'paid'; audit: Audit }
export const kinds: Record<Unit, Kind[]> = { services: ['leave', 'certificate', 'allowance'], claims: ['expense', 'travel'] }
export const unitOf = (row: Service): Unit => kinds.claims.includes(row.kind) ? 'claims' : 'services'
export const stepLabels = { review: 'مراجعة', verify: 'تحقق مالي', approve: 'اعتماد' }
export const stateLabels = { pending: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض', paid: 'مصروف' }
export const serviceStatus = (row: Service) => row.state === 'pending' && row.steps[row.current]?.action === 'approve' ? 'بانتظار الموافقة' : stateLabels[row.state]
export const nextStep = (row: Service) => row.state === 'pending' ? row.steps[row.current] : undefined
export const canSubmitService = (actor: Account) => actor.role === 'Employee'
export const reviewUnit = (actor: Account, unit: Unit) => (unit === 'services' ? ['TeamLead', 'DepartmentHead', 'HrManager', 'HrOfficer', 'FinanceManager', 'ExecutiveApprover'] : ['TeamLead', 'ProjectManager', 'FinanceManager', 'ExecutiveApprover']).includes(actor.role)
export const canConsult = (actor: Account) => actor.role === 'HrOfficer'
const step = (role: Role, action: StepAction, assignee: string = role): Step => ({ role, action, assignee })
function pathFor(kind: Kind, person: Employee, project?: Project): Step[] {
  if (kind === 'leave') return [...(sameTeam({ role: 'TeamLead', employeeId: person.id } as Account, person.id) ? [step('TeamLead', 'review')] : []), ...(departmentScope({ role: 'DepartmentHead', employeeId: person.dept } as Account, person) ? [step('DepartmentHead', 'review')] : []), step('HrManager', 'approve')]
  if (kind === 'certificate') return [step('HrOfficer', 'approve')]
  if (kind === 'allowance' || kind === 'travel') return [step('FinanceManager', 'verify'), step('ExecutiveApprover', 'approve')]
  return [...(project?.lead ? [step('TeamLead', 'review', project.lead)] : []), ...(project?.manager ? [step('ProjectManager', 'review', project.manager)] : []), step('FinanceManager', 'verify'), step('FinanceManager', 'approve')]
}
export function assigned(actor: Account, row: Service, entry: Step, people: Employee[], projects: Project[]) {
  const person = people.find(employee => employee.id === row.employee)
  if (!person || actor.id === row.owner || entry.assignee !== actor.id || entry.role !== actor.role || !reviewUnit(actor, unitOf(row))) return false
  if (entry.role === 'TeamLead') return sameTeam(actor, person.id) && (unitOf(row) === 'services' || projects.some(project => project.id === row.project && project.members.includes(person.id) && leadsProject(actor, project)))
  if (entry.role === 'DepartmentHead') return departmentScope(actor, person)
  if (entry.role === 'ProjectManager') return projects.some(project => project.id === row.project && project.members.includes(person.id) && managesProject(actor, project))
  return true
}
export const canAct = (actor: Account, row: Service, people: Employee[], projects: Project[]) => { const next = nextStep(row); return !!next && assigned(actor, row, next, people, projects) }
export const reviewHistory = (actor: Account, row: Service, people: Employee[], projects: Project[]) => row.steps.slice(0, row.current + (row.state === 'rejected' ? 1 : 0)).some(step => assigned(actor, row, step, people, projects))
export const canPay = (actor: Account, row: Service, people: Employee[]) => actor.role === 'FinanceManager' && actor.id !== row.owner && unitOf(row) === 'claims' && row.state === 'approved' && people.some(employee => employee.id === row.employee)
export const consults = (actor: Account, row: Service) => canConsult(actor) && row.kind === 'travel' && row.employee !== actor.employeeId && row.owner !== actor.id
export const eligibleProjects = (actor: Account, projects: Project[]) => projects.filter(project => project.members.includes(actor.employeeId) && project.manager)

/** API Integration: request/response DTO and endpoint are pending backend OpenAPI confirmation. */
export function createService(actor: Account, unit: Unit, data: FormData, people: Employee[], projects: Project[]): Service {
  const text = (key: string) => String(data.get(key) ?? '').trim()
  const kind = text('kind') as Kind, title = text('title'), detail = text('detail')
  const person = people.find(employee => employee.id === actor.employeeId && employee.status === 'نشط')
  if (!canSubmitService(actor) || !person || !kinds[unit].includes(kind) || !title || !detail || title.length > 100 || detail.length > 1000) throw Error('تحقق من بيانات الطلب وصلاحية الإرسال.')
  const project = kind === 'expense' ? eligibleProjects(actor, projects).find(item => item.id === text('project')) : undefined
  if (kind === 'expense' && !project) throw Error('اختر مشروعًا مرتبطًا بحسابك.')
  const start = text('start'), end = text('end'), amount = Number(text('amount')), upload = data.get('file')
  if (kind === 'leave' && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || start < isoDay() || end < start)) throw Error('أدخل فترة إجازة صحيحة تبدأ اليوم أو بعده.')
  if ((unit === 'claims' || kind === 'allowance') && (!Number.isFinite(amount) || amount <= 0 || amount > 1000000)) throw Error('أدخل مبلغًا صحيحًا في حدود السياسة.')
  if (unit === 'claims' && (typeof upload === 'string' || !upload?.size || upload.size > 10 * 1024 * 1024)) throw Error('أرفق مستندًا صالحًا ضمن الحجم المسموح.')
  return { id: idFor(unit === 'claims' ? 'CLM' : 'REQ'), kind, owner: actor.id, employee: person.id, title, detail, day: isoDay(), project: project?.id, amount: unit === 'claims' || kind === 'allowance' ? amount : undefined, period: kind === 'leave' ? [start, end] : undefined, file: unit === 'claims' && upload && typeof upload !== 'string' ? upload : undefined, steps: pathFor(kind, person, project), current: 0, state: 'pending', audit: [event(actor, 'تم تجهيز الطلب للإرسال إلى API')] }
}
export function advanceService(actor: Account, row: Service, action: 'proceed' | 'reject' | 'pay', note: string, people: Employee[], projects: Project[]): Service {
  if (action === 'pay' ? !canPay(actor, row, people) : !canAct(actor, row, people, projects)) throw Error('الإجراء غير متاح لهذا الحساب أو لهذه المرحلة.')
  if ((action === 'reject') && !note.trim()) throw Error('أدخل سبب الرفض.')
  throw Error('لم يتم توفير Endpoint تنفيذ إجراء المعاملة من Backend بعد.')
}
