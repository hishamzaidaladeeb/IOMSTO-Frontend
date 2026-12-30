import { useEffect, useState, type FormEvent } from 'react'
import type { Account } from '@/domain/identity/identity.ts'
import { departmentRoleAssignmentsApi } from '@/api/services/departmentRoleAssignments.ts'
import type { DepartmentRoleAssignment, DepartmentRoleAssignmentAudit } from '@/api/types/departmentRoleAssignments.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table, Timeline } from '@/shared/components/hr-components.tsx'

type Props = { actor: Account; toast: (message: string) => void }
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const localInput = (value?: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function DepartmentRoleAssignmentsWorkspace({ actor, toast }: Props) {
  const canManage = actor.role === 'SystemAdmin' || actor.role === 'HrManager'
  const scopes = actor.departmentScopes ?? (actor.departmentId && actor.departmentName
    ? [{ departmentId: actor.departmentId, departmentName: actor.departmentName }]
    : [])
  const [departmentId, setDepartmentId] = useState(scopes.length === 1 ? String(scopes[0].departmentId) : '')
  const [manualDepartmentId, setManualDepartmentId] = useState('')
  const [rows, setRows] = useState<DepartmentRoleAssignment[]>([])
  const [history, setHistory] = useState<DepartmentRoleAssignmentAudit[]>([])
  const [selected, setSelected] = useState<DepartmentRoleAssignment>()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formMode, setFormMode] = useState<'create' | 'revise' | 'end' | 'cancel' | null>(null)

  const resolvedDepartmentId = Number(departmentId || manualDepartmentId)
  async function load() {
    if (!Number.isSafeInteger(resolvedDepartmentId) || resolvedDepartmentId < 1) {
      setError('أدخل معرّف قسم صالحًا لعرض التعيينات.')
      return
    }
    setLoading(true)
    setError('')
    try {
      setRows(await departmentRoleAssignmentsApi.list(resolvedDepartmentId))
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    if (canManage && resolvedDepartmentId > 0) void load()
  }, [actor.id])

  async function showHistory(item: DepartmentRoleAssignment) {
    setSelected(item)
    setError('')
    try {
      setHistory(await departmentRoleAssignmentsApi.history(item.id))
    } catch (reason) {
      setHistory([])
      setError(apiErrorMessage(reason))
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const reason = String(form.get('reason') ?? '').trim()
    const assignmentKind = String(form.get('assignmentKind') ?? selected?.assignmentKind ?? '')
    const priority = String(form.get('assignmentPriority') ?? '')
    if (!reason) {
      setError('سبب العملية مطلوب ويُحفظ في سجل التدقيق.')
      return
    }
    if (formMode === 'create' && assignmentKind === 'ALTERNATE' && (!priority || Number(priority) < 1 || Number(priority) > 999)) {
      setError('يجب تحديد أولوية صحيحة للبديل من 1 إلى 999.')
      return
    }
    if (formMode === 'revise' && selected?.assignmentKind === 'ALTERNATE' && (!priority || Number(priority) < 1 || Number(priority) > 999)) {
      setError('يجب تحديد أولوية صحيحة للبديل من 1 إلى 999.')
      return
    }
    setSaving(true)
    setError('')
    try {
      let updated: DepartmentRoleAssignment | undefined
      if (formMode === 'create') {
        const effectiveFrom = String(form.get('effectiveFrom') ?? '')
        const effectiveTo = String(form.get('effectiveTo') ?? '')
        const kind = String(form.get('assignmentKind')) as 'PRIMARY' | 'ALTERNATE'
        updated = await departmentRoleAssignmentsApi.create({
          userId: String(form.get('userId') ?? '').trim(),
          roleName: 'DepartmentHead',
          departmentId: resolvedDepartmentId,
          effectiveFrom: new Date(effectiveFrom).toISOString(),
          effectiveTo: effectiveTo ? new Date(effectiveTo).toISOString() : undefined,
          reason,
          assignmentKind: kind,
          assignmentPriority: kind === 'ALTERNATE' ? Number(form.get('assignmentPriority')) : undefined,
        })
      } else if (formMode === 'revise' && selected) {
        const effectiveFrom = String(form.get('effectiveFrom') ?? '')
        const effectiveTo = String(form.get('effectiveTo') ?? '')
        updated = await departmentRoleAssignmentsApi.revise(selected.id, {
          effectiveFrom: new Date(effectiveFrom).toISOString(),
          effectiveTo: effectiveTo ? new Date(effectiveTo).toISOString() : undefined,
          assignmentPriority: selected.assignmentKind === 'ALTERNATE' ? Number(form.get('assignmentPriority')) : undefined,
          reason,
        })
      } else if (formMode === 'end' && selected) {
        updated = await departmentRoleAssignmentsApi.end(selected.id, reason)
      } else if (formMode === 'cancel' && selected) {
        updated = await departmentRoleAssignmentsApi.cancel(selected.id, reason)
      }
      if (updated) setSelected(updated)
      setFormMode(null)
      toast('تم حفظ إجراء التعيين في Backend.')
      await load()
      if (updated) await showHistory(updated)
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  if (!canManage) return <div role="alert" className="rounded-xl border border-line p-4">تقتصر إدارة تعيينات رؤساء الأقسام على HR Manager وSystem Admin.</div>
  const effective = rows.filter(item => item.isCurrentlyEffective)
  return <section className="space-y-4">
    <Heading title="تعيينات رؤساء الأقسام" desc="إدارة التعيينات الأساسية والبديلة مع فتراتها الزمنية وسجلها التاريخي."/>
    <div className={`${panel} grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto]`}>
      {scopes.length
        ? <Label name="القسم"><select className={field} value={departmentId} onChange={event => setDepartmentId(event.target.value)}><option value="">اختر القسم</option>{scopes.map(scope => <option key={scope.departmentId} value={scope.departmentId}>{scope.departmentName} · {scope.departmentId}</option>)}</select></Label>
        : <Label name="معرّف القسم"><input type="number" min="1" className={field} value={manualDepartmentId} onChange={event => setManualDepartmentId(event.target.value)} placeholder="معرّف القسم"/></Label>}
      <button disabled={loading || !resolvedDepartmentId} className={secondary} onClick={() => void load()}>{loading ? <BusyMark/> : <Icon name="search" size={16}/>}تحميل التعيينات</button>
    </div>
    {error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}</div>}
    {resolvedDepartmentId > 0 && <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <p>التعيينات الفعالة حاليًا: <strong>{effective.length}</strong></p>
      <button className={primary} onClick={() => {setSelected(undefined);setFormMode('create')}}><Icon name="plus" size={16}/>إنشاء تعيين</button>
    </div>}
    {loading ? <p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل التعيينات…</p>
      : rows.length ? <Table headers={['المستخدم','الموظف','النوع','الأولوية','الفترة','الحالة','العمليات']} rows={rows.map(item => [
        item.userId,
        item.employeeId ? String(item.employeeId) : '—',
        item.assignmentKind ?? 'غير مصنف',
        item.assignmentPriority ?? '—',
        `${dateLabel(item.effectiveFrom)} — ${dateLabel(item.effectiveTo)}`,
        <Badge key={item.id} status={item.isCurrentlyEffective ? 'فعال' : item.status}/>,
        <div key={item.id} className="flex flex-wrap gap-1">
          <button className={secondary} onClick={() => void showHistory(item)}>السجل</button>
          {item.assignmentKind && <button className={secondary} onClick={() => {setSelected(item);setFormMode('revise')}}>تعديل الفترة/الأولوية</button>}
          {item.isCurrentlyEffective && <button className={secondary} onClick={() => {setSelected(item);setFormMode('end')}}>إنهاء</button>}
          {!['CANCELLED', 'ENDED'].includes(item.status.toUpperCase()) && <button className={`${secondary} text-danger`} onClick={() => {setSelected(item);setFormMode('cancel')}}>إلغاء</button>}
        </div>,
      ])}/>
      : resolvedDepartmentId > 0 ? <div className={`${panel} p-6 text-center text-muted`}>لا توجد تعيينات لهذا القسم.</div> : null}
    {formMode && <form className={`${panel} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={submit}>
      <h2 className="text-lg font-bold sm:col-span-2">{formMode === 'create' ? 'إنشاء تعيين' : formMode === 'revise' ? 'تعديل الفترة أو الأولوية' : formMode === 'end' ? 'إنهاء التعيين' : 'إلغاء التعيين'}</h2>
      {formMode === 'create' && <>
        <Label name="معرّف المستخدم المرتبط بالموظف"><input name="userId" required maxLength={450} className={field}/></Label>
        <Label name="نوع التعيين"><select name="assignmentKind" className={field} defaultValue="PRIMARY"><option value="PRIMARY">رئيس أساسي</option><option value="ALTERNATE">رئيس بديل</option></select></Label>
      </>}
      {['create', 'revise'].includes(formMode) && <>
        <Label name="بداية النفاذ"><input name="effectiveFrom" type="datetime-local" required defaultValue={localInput(formMode === 'revise' ? selected?.effectiveFrom : new Date().toISOString())} className={field}/></Label>
        <Label name="نهاية النفاذ (اختياري)"><input name="effectiveTo" type="datetime-local" defaultValue={localInput(formMode === 'revise' ? selected?.effectiveTo : undefined)} className={field}/></Label>
        {(formMode === 'create' || selected?.assignmentKind === 'ALTERNATE') && <Label name="أولوية البديل"><input name="assignmentPriority" type="number" min="1" max="999" required={formMode === 'revise' && selected?.assignmentKind === 'ALTERNATE'} defaultValue={selected?.assignmentPriority ?? ''} className={field}/></Label>}
      </>}
      <Label name="السبب"><textarea name="reason" required minLength={3} maxLength={1000} className={`${field} py-2`}/></Label>
      {formMode === 'create' && <p className="text-muted sm:col-span-2">أدخل User ID لحساب مرتبط بموظف؛ يتحقق Backend من وجود المستخدم والموظف وعضويته والفترة ومنع التعارض.</p>}
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className={primary}>{saving ? <BusyMark/> : null}حفظ</button><button type="button" className={secondary} onClick={() => setFormMode(null)}>إلغاء</button></div>
    </form>}
    {selected && <section className={`${panel} space-y-3 p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">تاريخ التعيين #{selected.id}</h2><button className={secondary} onClick={() => {setSelected(undefined);setHistory([])}}>إغلاق</button></div>
      {history.length ? <Timeline events={history.map(item => ({
        title: item.actionType,
        date: dateLabel(item.occurredAt),
        note: [item.actorUserId, item.reason, item.oldValues, item.newValues].filter(Boolean).join(' · '),
      }))}/> : <p className="text-muted">لا توجد أحداث تاريخية مسجلة لهذا التعيين.</p>}
    </section>}
  </section>
}
