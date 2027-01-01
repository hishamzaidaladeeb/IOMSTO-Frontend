import { useEffect, useState, type FormEvent } from 'react'
import type { Account } from '@/domain/identity/identity.ts'
import { employeeCreationApi, employeeHiringApi } from '@/api/services/employeeCreation.ts'
import { hiringApi } from '@/api/services/hiring.ts'
import type { EmployeeCreationEditableFields, EmployeeCreationInboxItem, EmployeeCreationRequest, InternalHiringRequisition } from '@/api/types/employeeCreation.ts'
import type { HiringRequestRecord } from '@/api/types/hiring.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table, Timeline } from '@/shared/components/hr-components.tsx'

const has = (actor: Account, permission: string) => actor.permissions?.includes(permission) === true
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const requestState = (status: string) => ({
  DRAFT: 'مسودة',
  IN_REVIEW: 'قيد المراجعة',
  AWAITING_ASSIGNMENT: 'بانتظار الإسناد',
  RETURNED: 'معاد للتعديل',
  REJECTED: 'مرفوض',
  APPROVED: 'معتمد',
  CREATION_FAILED: 'تعذر إنشاء الموظف',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
}[status] ?? status)

type Props = { actor: Account; recordId?: string; go: (path: string) => void; toast: (message: string) => void; onEmployeeFinalized?: () => void }

export default function EmployeeCreationWorkspace({ actor, recordId, go, toast, onEmployeeFinalized }: Props) {
  const [rows, setRows] = useState<EmployeeCreationInboxItem[]>([])
  const [mine, setMine] = useState<EmployeeCreationInboxItem[]>([])
  const [request, setRequest] = useState<EmployeeCreationRequest>()
  const [internalOptions, setInternalOptions] = useState<InternalHiringRequisition[]>([])
  const [hiringOptions, setHiringOptions] = useState<HiringRequestRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<'inbox' | 'mine' | 'create'>('inbox')
  const [kind, setKind] = useState<'INTERNAL' | 'RECRUITMENT'>('RECRUITMENT')
  const [selectedSourceId, setSelectedSourceId] = useState('')
  const [reason, setReason] = useState('')
  const [assignedToUserId, setAssignedToUserId] = useState('')
  const [edit, setEdit] = useState(false)
  const canSubmit = has(actor, 'HR.EMPLOYEE_CREATION.SUBMIT')
  const canView = has(actor, 'HR.EMPLOYEE_CREATION.VIEW')
  const canReview = has(actor, 'HR.EMPLOYEE_CREATION.REVIEW')
  const canApprove = has(actor, 'HR.EMPLOYEE_CREATION.APPROVE')
  const canReject = has(actor, 'HR.EMPLOYEE_CREATION.REJECT')
  const canFinalize = has(actor, 'HR.EMPLOYEE_CREATION.FINALIZE')
  const canReassign = has(actor, 'HR.EMPLOYEE_CREATION.REASSIGN')

  async function loadLists() {
    setLoading(true)
    setError('')
    const jobs: PromiseSettledResult<unknown>[] = await Promise.allSettled([
      canView ? employeeCreationApi.list() : Promise.resolve([]),
      canSubmit ? employeeCreationApi.mine() : Promise.resolve([]),
    ])
    const failures: string[] = []
    if (jobs[0].status === 'fulfilled') setRows(jobs[0].value as EmployeeCreationInboxItem[])
    else failures.push(apiErrorMessage(jobs[0].reason))
    if (jobs[1].status === 'fulfilled') setMine(jobs[1].value as EmployeeCreationInboxItem[])
    else failures.push(apiErrorMessage(jobs[1].reason))
    setError(failures.join(' '))
    setLoading(false)
  }

  useEffect(() => { void loadLists() }, [actor.id, actor.permissions?.join(',')])

  useEffect(() => {
    if (!canSubmit || !['SystemAdmin', 'HrManager', 'HrOfficer'].includes(actor.role)) return
    void Promise.allSettled([employeeHiringApi.internalFulfillmentRequisitions(), hiringApi.list()]).then(([internal, hiring]) => {
      const failures: string[] = []
      if (internal.status === 'fulfilled') setInternalOptions(internal.value)
      else failures.push(apiErrorMessage(internal.reason))
      if (hiring.status === 'fulfilled') setHiringOptions(hiring.value)
      else failures.push(apiErrorMessage(hiring.reason))
      if (failures.length) setError(failures.join(' '))
    })
  }, [actor.id, actor.role, canSubmit])

  useEffect(() => {
    if (!recordId) {
      setRequest(undefined)
      return
    }
    let active = true
    setRequest(undefined)
    setLoading(true)
    setError('')
    void employeeCreationApi.get(Number(recordId)).then(value => {
      if (active) setRequest(value)
    }).catch(reason => {
      if (active) setError(apiErrorMessage(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [recordId, actor.id])

  const selectedInternal = internalOptions.find(item => String(item.jobRequisitionId) === selectedSourceId)
  const selectedHiring = hiringOptions.find(item => String(item.id) === selectedSourceId)
  const items = view === 'mine' ? mine : rows
  const permissionsReady = canView || canSubmit
  const currentUserIsRequester = request?.requesterUserId === actor.id
  const assignedToActor = request?.activeApproverUserIds.includes(actor.id) === true
  const canDecide = !!request && !currentUserIsRequester && assignedToActor && request.status === 'IN_REVIEW' && (canReview || canApprove)
  const canEditRequest = !!request && currentUserIsRequester && ['DRAFT', 'RETURNED'].includes(request.status)
  const canCancel = !!request && currentUserIsRequester && ['DRAFT', 'RETURNED', 'AWAITING_ASSIGNMENT'].includes(request.status)
  const canMakeFinal = !!request && request.status === 'APPROVED' && canFinalize
  const canReassignRequest = !!request && request.status === 'AWAITING_ASSIGNMENT' && canReassign

  async function refresh() {
    await loadLists()
    if (recordId) setRequest(await employeeCreationApi.get(Number(recordId)))
  }
  async function mutate(action: () => Promise<EmployeeCreationRequest>, success: string) {
    setSaving(true)
    setError('')
    try {
      const updated = await action()
      setRequest(updated)
      toast(success)
      await loadLists()
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }
  function formValues(form: FormData): EmployeeCreationEditableFields {
    return {
      employeeNumber: String(form.get('employeeNumber') ?? '').trim(),
      fullName: String(form.get('fullName') ?? '').trim(),
      nationalNumber: String(form.get('nationalNumber') ?? '').trim() || undefined,
      birthDate: String(form.get('birthDate') ?? '') || undefined,
      email: String(form.get('email') ?? '').trim() || undefined,
      phone: String(form.get('phone') ?? '').trim() || undefined,
      startDate: String(form.get('startDate') ?? '') || undefined,
      departmentCode: String(form.get('departmentCode') ?? '').trim(),
      positionCode: String(form.get('positionCode') ?? '').trim(),
      employmentTypeCode: String(form.get('employmentTypeCode') ?? '').trim() || undefined,
      workPatternCode: String(form.get('workPatternCode') ?? '').trim() || 'STANDARD_FULL_TIME',
      supervisorEmployeeId: String(form.get('supervisorEmployeeId') ?? '') ? Number(form.get('supervisorEmployeeId')) : undefined,
    }
  }
  async function createRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    const form = new FormData(event.currentTarget)
    const values = formValues(form)
    const sourceId = Number(selectedSourceId)
    if (!Number.isSafeInteger(sourceId) || sourceId < 1) {
      setError('اختر طلبًا معتمدًا صالحًا قبل الإنشاء.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const created = kind === 'INTERNAL'
        ? await employeeCreationApi.createInternal({ ...values, jobRequisitionId: sourceId })
        : await employeeCreationApi.createFromHiringRequest({
            employeeNumber: values.employeeNumber,
            fullName: values.fullName,
            email: values.email,
            phone: values.phone,
            departmentCode: values.departmentCode,
            positionCode: values.positionCode,
            employmentTypeCode: values.employmentTypeCode,
            workPatternCode: values.workPatternCode,
            startDate: values.startDate,
            hiringRequestId: sourceId,
          })
      setRequest(created)
      setEdit(false)
      toast('تم إنشاء المسودة في Backend.')
      go(`/employee-creation-requests/${created.id}`)
      await loadLists()
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  if (!permissionsReady) return <div role="alert" className="rounded-xl border border-line p-4">لا تملك صلاحية عرض طلبات إنشاء الموظفين.</div>
  if (recordId) {
    if (loading && !request) return <p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل تفاصيل الطلب…</p>
    if (!request) return <div role="alert" className="space-y-3"><p>{error || 'تعذر العثور على الطلب.'}</p><button className={secondary} onClick={() => void refresh()}>إعادة المحاولة</button><button className={secondary} onClick={() => go('/employee-creation-requests')}>العودة إلى القائمة</button></div>
    const events = request.events.map(item => {
      let note = item.eventData
      try { note = JSON.stringify(JSON.parse(item.eventData), null, 2) } catch { /* Event payload is plain text. */ }
      return { title: item.eventType, date: dateLabel(item.occurredAt), note: item.actorUserId ? `${item.actorUserId} · ${note}` : note }
    })
    return <section className="space-y-4">
      <Heading title={`طلب إنشاء موظف #${request.id}`} desc={`${request.requestType} · ${request.departmentName} · ${request.employeeNumber}`} action={<button className={secondary} onClick={() => go('/employee-creation-requests')}>العودة للقائمة</button>}/>
      {error && <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}</p>}
      <div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}>
        <div><span className="text-muted">الحالة</span><p><Badge status={requestState(request.status)}/></p></div>
        <div><span className="text-muted">الخطوة الحالية</span><p className="font-semibold">{request.currentStepCode ?? '—'}</p></div>
        <div><span className="text-muted">الإسناد</span><p className="font-semibold">{request.awaitingAssignment ? 'بانتظار المعالجة' : request.activeApproverUserIds.join(', ') || '—'}</p></div>
      </div>
      <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}>
        {[
          ['الاسم', request.fullName], ['رقم الموظف', request.employeeNumber], ['البريد الإلكتروني', request.email],
          ['الهاتف', request.phone], ['القسم', `${request.departmentName} (${request.departmentCode})`],
          ['المسمى الوظيفي', request.positionCode], ['نوع التوظيف', request.employmentTypeCode],
          ['تاريخ المباشرة', request.startDate], ['طلب الاحتياج', String(request.jobRequisitionId)],
          ['طلب التوظيف', request.hiringRequestId ? String(request.hiringRequestId) : '—'],
          ['الموظف الناتج', request.employeeId ? String(request.employeeId) : '—'],
          ['سبب الإرجاع / فشل الإنشاء', request.returnReason || request.creationFailureCode || '—'],
        ].map(([label, value]) => <div key={label}><span className="text-muted">{label}</span><p className="font-semibold">{value || '—'}</p></div>)}
      </div>
      {canEditRequest && edit && <form className={`${panel} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={event => {
        event.preventDefault()
        const values = formValues(new FormData(event.currentTarget))
        void mutate(() => employeeCreationApi.update(request.id, values), 'تم حفظ التعديلات.')
        setEdit(false)
      }}>
        <Label name="رقم الموظف"><input name="employeeNumber" required defaultValue={request.employeeNumber} className={field}/></Label>
        <Label name="الاسم الكامل"><input name="fullName" required defaultValue={request.fullName} className={field}/></Label>
        <Label name="الرقم الوطني"><input name="nationalNumber" defaultValue={request.nationalNumber ?? ''} className={field}/></Label>
        <Label name="تاريخ الميلاد"><input name="birthDate" type="date" defaultValue={request.birthDate ?? ''} className={field}/></Label>
        <Label name="البريد الإلكتروني"><input name="email" type="email" defaultValue={request.email ?? ''} className={field}/></Label>
        <Label name="الهاتف"><input name="phone" defaultValue={request.phone ?? ''} className={field}/></Label>
        <Label name="تاريخ المباشرة"><input name="startDate" type="date" defaultValue={request.startDate ?? ''} className={field}/></Label>
        <Label name="رمز القسم"><input name="departmentCode" required defaultValue={request.departmentCode} className={field}/></Label>
        <Label name="رمز الوظيفة"><input name="positionCode" required defaultValue={request.positionCode} className={field}/></Label>
        <Label name="نوع التوظيف"><input name="employmentTypeCode" defaultValue={request.employmentTypeCode ?? ''} className={field}/></Label>
        <Label name="نمط العمل"><input name="workPatternCode" required defaultValue={request.workPatternCode} className={field}/></Label>
        <Label name="رقم الموظف المشرف"><input name="supervisorEmployeeId" type="number" min="1" defaultValue={request.supervisorEmployeeId ?? ''} className={field}/></Label>
        <div className="flex gap-2 sm:col-span-2"><button disabled={saving} className={primary}>حفظ التعديلات</button><button type="button" className={secondary} onClick={() => setEdit(false)}>إلغاء</button></div>
      </form>}
      <div className="flex flex-wrap gap-2">
        {canEditRequest && !edit && <button className={secondary} onClick={() => setEdit(true)}><Icon name="edit" size={16}/>تعديل المسودة</button>}
        {canEditRequest && !edit && <button disabled={saving} className={primary} onClick={() => void mutate(() => employeeCreationApi.submit(request.id), 'تم إرسال الطلب إلى Workflow.')}>إرسال للموافقة</button>}
        {canDecide && <button disabled={saving} className={primary} onClick={() => void mutate(() => employeeCreationApi.approve(request.id), 'تم تسجيل الموافقة.')}>اعتماد الخطوة</button>}
        {canDecide && canReview && <button disabled={saving || !reason.trim()} className={secondary} onClick={() => void mutate(() => employeeCreationApi.return(request.id, reason), 'تمت إعادة الطلب إلى مقدمه.')}>إرجاع مع السبب</button>}
        {canDecide && canReject && <button disabled={saving || !reason.trim()} className={`${secondary} text-danger`} onClick={() => void mutate(() => employeeCreationApi.reject(request.id, reason), 'تم رفض الطلب.')}>رفض مع السبب</button>}
        {canCancel && <button disabled={saving} className={`${secondary} text-danger`} onClick={() => void mutate(() => employeeCreationApi.cancel(request.id), 'تم إلغاء الطلب.')}>إلغاء الطلب</button>}
        {canMakeFinal && <button disabled={saving} className={primary} onClick={() => void mutate(async () => { const result = await employeeCreationApi.finalize(request.id); onEmployeeFinalized?.(); return result.request }, 'اكتمل إنشاء الموظف وأُعيد تحميل دليل الموظفين.')}>إنشاء الموظف بعد الاعتماد</button>}
        {canReassignRequest && <button disabled={saving || !assignedToUserId.trim() || !reason.trim()} className={secondary} onClick={() => void mutate(() => employeeCreationApi.reassign(request.id, assignedToUserId.trim(), reason), 'تمت إعادة الإسناد.')}>إعادة إسناد الخطوة المنتظرة</button>}
      </div>
      {(canDecide && (canReview || canReject) || canReassignRequest) && <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}>
        <Label name="سبب الإرجاع / الرفض / إعادة الإسناد"><textarea className={`${field} py-2`} value={reason} onChange={event => setReason(event.target.value)} maxLength={2000}/></Label>
        {canReassignRequest && <Label name="معرّف المستخدم البديل"><input className={field} value={assignedToUserId} onChange={event => setAssignedToUserId(event.target.value)} maxLength={450}/></Label>}
      </div>}
      <section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">سجل الموافقات</h2>{request.approvals.length ? <Table headers={['الخطوة','المعتمد','القرار','التاريخ','الملاحظات']} rows={request.approvals.map(item => [item.stepCode, item.decidedByUserId, item.decision, dateLabel(item.decidedAt), item.comments || '—'])}/> : <p className="text-muted">لا توجد قرارات مسجلة بعد.</p>}</section>
      <section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">أحداث Workflow</h2>{events.length ? <Timeline events={events}/> : <p className="text-muted">لا توجد أحداث مسجلة.</p>}</section>
    </section>
  }

  if (view === 'create' && canSubmit) return <section className="space-y-4">
    <Heading title="طلب إنشاء موظف" desc="إنشاء مسودة مرتبطة بطلب توظيف معتمد أو بطلب احتياج داخلي في مرحلة التنفيذ." action={<button className={secondary} onClick={() => setView('mine')}>العودة إلى الطلبات</button>}/>
    {error && <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}</p>}
    <form key={`${kind}-${selectedSourceId}`} className={`${panel} grid gap-4 p-4 sm:grid-cols-2`} onSubmit={createRequest}>
      <Label name="نوع الطلب"><select className={field} value={kind} onChange={event => { setKind(event.target.value as 'INTERNAL' | 'RECRUITMENT'); setSelectedSourceId('') }}>{['HrManager', 'HrOfficer', 'SystemAdmin'].includes(actor.role) && <><option value="RECRUITMENT">استقطاب (RECRUITMENT)</option><option value="INTERNAL">تنفيذ احتياج داخلي</option></>}</select></Label>
      <Label name={kind === 'INTERNAL' ? 'طلب احتياج داخلي معتمد' : 'طلب توظيف معتمد'}><select className={field} value={selectedSourceId} onChange={event => setSelectedSourceId(event.target.value)} required>
        <option value="">اختر الطلب المرجعي</option>
        {kind === 'INTERNAL'
          ? internalOptions.map(item => <option key={item.jobRequisitionId} value={item.jobRequisitionId}>{item.jobTitle} · {item.departmentName} · المتبقي {item.remainingVacancies}</option>)
          : hiringOptions.filter(item => item.status === 'APPROVED').map(item => <option key={item.id} value={item.id}>طلب توظيف #{item.id} · الطلب #{item.candidateApplicationId} · العرض #{item.jobOfferId}</option>)}
      </select></Label>
      {kind === 'INTERNAL' && !internalOptions.length && <p className="text-muted sm:col-span-2">لا توجد شواغر داخلية معتمدة متاحة من API. لا يمكن إنشاء الطلب دون مرجع صحيح.</p>}
      {kind === 'RECRUITMENT' && !hiringOptions.some(item => item.status === 'APPROVED') && <p className="text-muted sm:col-span-2">لا توجد طلبات توظيف معتمدة متاحة من API.</p>}
      <Label name="رقم الموظف"><input name="employeeNumber" required maxLength={100} className={field}/></Label>
      <Label name="الاسم الكامل"><input name="fullName" required maxLength={500} className={field}/></Label>
      {kind === 'INTERNAL' && <>
        <Label name="الرقم الوطني"><input name="nationalNumber" maxLength={100} className={field}/></Label>
        <Label name="تاريخ الميلاد"><input name="birthDate" type="date" className={field}/></Label>
      </>}
      <Label name="البريد الإلكتروني"><input name="email" type="email" maxLength={500} className={field}/></Label>
      <Label name="الهاتف"><input name="phone" maxLength={500} className={field}/></Label>
      <Label name="تاريخ المباشرة"><input name="startDate" type="date" defaultValue={kind === 'INTERNAL' ? selectedInternal?.targetStartDate ?? '' : ''} className={field}/></Label>
      <Label name="رمز القسم"><input name="departmentCode" required maxLength={50} defaultValue={kind === 'INTERNAL' ? selectedInternal?.departmentCode ?? '' : ''} className={field}/></Label>
      <Label name="رمز الوظيفة"><input name="positionCode" required maxLength={50} defaultValue={kind === 'INTERNAL' ? selectedInternal?.positionCode ?? '' : ''} className={field}/></Label>
      <Label name="نوع التوظيف"><input name="employmentTypeCode" maxLength={50} defaultValue={kind === 'INTERNAL' ? selectedInternal?.employmentTypeCode ?? '' : ''} className={field}/></Label>
      {kind === 'INTERNAL' && <Label name="نمط العمل"><input name="workPatternCode" required maxLength={50} defaultValue={selectedInternal?.workPatternCode ?? 'STANDARD_FULL_TIME'} className={field}/></Label>}
      {kind === 'INTERNAL' && <Label name="رقم الموظف المشرف"><input name="supervisorEmployeeId" type="number" min="1" className={field}/></Label>}
      {kind === 'INTERNAL' && <p className="text-sm text-muted sm:col-span-2">هذا المسار ينشئ طلبًا لموظف جديد مرتبطًا بشاغر داخلي ويمر عبر Workflow. لا يستخدم لنقل موظف قائم أو ترقيته أو تكليفه.</p>}
      <div className="sm:col-span-2"><button disabled={saving || !selectedSourceId} className={primary}>{saving ? <BusyMark/> : <Icon name="plus" size={16}/>} إنشاء مسودة</button></div>
    </form>
  </section>

  const listedRows = items.map(item => [
    <button className="font-semibold text-brand underline" key={item.id} onClick={() => go(`/employee-creation-requests/${item.id}`)}>#{item.id} · {item.fullName}</button>,
    item.requestType,
    item.departmentName,
    <Badge key={item.status} status={requestState(item.status)}/>,
    item.currentStepCode || (item.awaitingAssignment ? 'بانتظار الإسناد' : '—'),
    dateLabel(item.createdAt),
  ])
  return <section className="space-y-4">
    <Heading title="طلبات إنشاء الموظفين" desc="طلبات RECRUITMENT وإسناد الموافقات وسجل Workflow." action={canSubmit && <button className={primary} onClick={() => {setError('');setView('create')}}><Icon name="plus" size={16}/>طلب إنشاء موظف</button>}/>
    <div role="group" aria-label="قوائم الطلبات" className="flex flex-wrap gap-2">
      <button className={view === 'inbox' ? primary : secondary} aria-pressed={view === 'inbox'} onClick={() => setView('inbox')}>الطلبات المتاحة</button>
      <button className={view === 'mine' ? primary : secondary} aria-pressed={view === 'mine'} onClick={() => setView('mine')}>طلباتي</button>
    </div>
    {error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}<button className={`${secondary} ms-2`} onClick={() => void refresh()}>إعادة المحاولة</button></div>}
    {loading ? <p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل الطلبات…</p>
      : items.length ? <Table headers={['الطلب','النوع','القسم','الحالة','الخطوة الحالية','تاريخ الإنشاء']} rows={listedRows}/>
      : <div className={`${panel} p-6 text-center text-muted`}>لا توجد طلبات متاحة في نطاق حسابك.</div>}
  </section>
}
