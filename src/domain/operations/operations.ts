import { isoDay, formatDay, type Employee, type Entry } from '@/domain/hr/types.ts'
import type { Account, Role } from '@/domain/identity/identity.ts'

export type Audit = import('@/domain/hr/types.ts').Audit
export type Module = 'attendance' | 'projects'
export type Rules = { start: string; grace: number; blocked: Partial<Record<Role, Module[]>>; policyHistory: Audit; accessHistory: Audit }
export type Correction = { id: string; employeeId: string; owner: string; reviewer: string; day: string; start: string; end: string; reason: string; state: 'قيد المراجعة' | 'معتمد' | 'مرفوض'; history: Audit }
export type Task = { id: string; name: string; assignee: string; progress: number; note: string; files: File[]; history: Audit }
export type Risk = { id: string; title: string; description: string; owner: string; resolved: boolean; taskId?: string }
export type Project = { id: string; title: string; objective: string; manager: string; lead: string; members: string[]; start: string; end: string; budget: number; cost: number; finance: string[]; tasks: Task[]; risks: Risk[]; history: Audit }

export const emptyRules: Rules = { start: '08:00', grace: 10, blocked: {}, policyHistory: [], accessHistory: [] }
const moduleRoles: Record<Module, Role[]> = { attendance: ['Employee', 'TeamLead', 'ProjectManager', 'DepartmentHead', 'HrOfficer', 'HrManager', 'FinanceManager', 'SystemAdmin'], projects: ['Employee', 'TeamLead', 'ProjectManager', 'FinanceManager', 'SystemAdmin'] }
export const moduleAllowed = (actor: Account, module: Module, rules: Rules) => moduleRoles[module].includes(actor.role) && !rules.blocked[actor.role]?.includes(module)
export const operationAccess = (actor: Account, module: Module, rules: Rules) => actor.role !== 'SystemAdmin' && moduleAllowed(actor, module, rules)
export const editableRoles = (module: Module) => moduleRoles[module].filter(role => role !== 'SystemAdmin')
export const sameTeam = (actor: Account, id: string) => actor.role === 'TeamLead' && id === actor.employeeId
export const departmentScope = (actor: Account, employee: Employee) => actor.role === 'DepartmentHead' && employee.dept === actor.employeeId
export const managesProject = (actor: Account, project: Project) => actor.role === 'ProjectManager' && project.manager === actor.id
export const leadsProject = (actor: Account, project: Project) => actor.role === 'TeamLead' && project.lead === actor.id
export const readsFinance = (actor: Account, project: Project) => managesProject(actor, project) || (actor.role === 'FinanceManager' && project.finance.includes(actor.id))
export const projectTasks = (actor: Account, project: Project) => project.tasks.filter(task => managesProject(actor, project) || (leadsProject(actor, project) && sameTeam(actor, task.assignee)) || (['Employee', 'TeamLead'].includes(actor.role) && task.assignee === actor.employeeId))
export const readsProject = (actor: Account, project: Project) => readsFinance(actor, project) || leadsProject(actor, project) || projectTasks(actor, project).length > 0
export const projectRisks = (actor: Account, project: Project) => managesProject(actor, project) ? project.risks : leadsProject(actor, project) ? project.risks.filter(risk => risk.owner === actor.id || projectTasks(actor, project).some(task => task.id === risk.taskId)) : []
export const progressOf = (tasks: Task[]) => tasks.length ? Math.round(tasks.reduce((sum, task) => sum + task.progress, 0) / tasks.length) : 0
export const taskStatus = (task: Task) => task.progress === 100 ? 'مكتمل' : task.progress > 0 ? 'قيد التنفيذ' : 'لم يبدأ'

export const attendanceScope = (actor: Account, people: Employee[], id: string, projects: Project[] = []) => {
  const employee = people.find(item => item.id === id)
  if (!employee) return false
  switch (actor.role) {
    case 'Employee': return id === actor.employeeId
    case 'TeamLead': return sameTeam(actor, id)
    case 'DepartmentHead': return departmentScope(actor, employee)
    case 'ProjectManager': return projects.some(project => managesProject(actor, project) && project.members.includes(id))
    case 'HrOfficer': case 'HrManager': return true
    default: return false
  }
}
export const idFor = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`
export const event = (actor: Account, title: string, detail = ''): Audit[number] => ({ title, date: new Date().toLocaleString('ar-SA-u-ca-gregory'), note: [actor.name, detail].filter(Boolean).join(' · ') })
export const currentTime = () => new Date().toTimeString().slice(0, 5)
const minutes = (value: string) => value ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : 0
export const workMinutes = (entry: Entry) => entry.values?.in && entry.values.out ? Math.max(0, minutes(entry.values.out) - minutes(entry.values.in)) : 0
export const lateMinutes = (entry: Entry, rules: Rules) => entry.values?.in ? Math.max(0, minutes(entry.values.in) - minutes(rules.start) - rules.grace) : 0
export const attendanceStatus = (entry: Entry, rules: Rules) => entry.values?.in ? lateMinutes(entry, rules) ? 'متأخر' : entry.values.out ? 'حاضر' : 'بانتظار الانصراف' : (entry.day ?? '') < isoDay() || entry.status === 'غائب' ? 'غائب' : 'لم يسجّل بعد'
export const payrollAttendance = (_actor: Account, _rows: Entry[], _rules: Rules) => [] as Entry[]
export const validHours = (start: string, end: string) => { const valid = /^(?:[01]\d|2[0-3]):[0-5]\d$/; if (!valid.test(start) || (end && (!valid.test(end) || end < start))) throw Error('تحقق من أوقات الدوام؛ لا يمكن أن يسبق الانصراف.') }
export function writeAttendance(employee: Employee, day: string, start: string, end: string, actor: Account, rules: Rules, change: string, previous?: Entry, reason = '') {
  if (start || end) validHours(start, end)
  const entry: Entry = { ...previous, id: previous?.id ?? idFor('AT'), employeeId: employee.id, name: previous?.name ?? 'سجل الدوام', person: employee.name, dept: employee.dept, day, date: formatDay(day), status: 'لم يسجّل بعد', detail: start ? `${start} — ${end || 'بانتظار الانصراف'}` : 'لا يوجد تسجيل', values: { ...previous?.values, in: start, out: end }, history: [...previous?.history ?? [], event(actor, change, reason)] }
  return { ...entry, status: attendanceStatus(entry, rules) }
}
export const correctionScope = (actor: Account, people: Employee[], row: Correction) => attendanceScope(actor, people, row.employeeId) && (actor.id === row.owner || actor.id === row.reviewer || ['HrManager', 'DepartmentHead'].includes(actor.role))
export const canDecideCorrection = (actor: Account, row: Correction) => actor.role === 'HrOfficer' && actor.id === row.reviewer && row.state === 'قيد المراجعة'
