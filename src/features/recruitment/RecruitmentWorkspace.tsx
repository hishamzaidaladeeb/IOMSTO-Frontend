import { useEffect, useState, type FormEvent } from 'react'
import type { Account } from '@/domain/identity/identity.ts'
import { candidateApplicationsApi, candidateDocumentsApi } from '@/api/services/candidates.ts'
import { hiringApi } from '@/api/services/hiring.ts'
import { recruitmentApi, vacanciesApi } from '@/api/services/recruitment.ts'
import { requisitionsApi } from '@/api/services/requisitions.ts'
import type { CandidateApplication, CandidateApplicationStatus, CandidateDocument } from '@/api/types/candidates.ts'
import type { HiringRequestRecord } from '@/api/types/hiring.ts'
import type { CandidateInterview, JobOffer, Vacancy } from '@/api/types/recruitment.ts'
import type { JobRequisitionResponse } from '@/api/types/requisitions.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table } from '@/shared/components/hr-components.tsx'

type Props = { page: string; actor: Account; toast: (message: string) => void }
type ApplicationRow = { application: CandidateApplication; requisition: JobRequisitionResponse }
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
const hasRecruitmentPermission = (actor: Account) => actor.permissions?.includes('HR.RECRUITMENT.MANAGE') === true
const nextApplicationStatuses: Record<string, string[]> = {
  RECEIVED: ['SCREENING', 'REJECTED', 'WITHDRAWN'],
  SCREENING: ['INTERVIEW', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['OFFERED', 'REJECTED', 'WITHDRAWN'],
  OFFERED: ['REJECTED', 'WITHDRAWN'],
}

export default function RecruitmentWorkspace({ page, actor, toast }: Props) {
  const [requisitions, setRequisitions] = useState<JobRequisitionResponse[]>([])
  const [applications, setApplications] = useState<ApplicationRow[]>([])
  const [documents, setDocuments] = useState<Record<number, CandidateDocument[]>>({})
  const [interviews, setInterviews] = useState<Array<{ interview: CandidateInterview; application: CandidateApplication }>>([])
  const [vacancies, setVacancies] = useState<Vacancy[]>([])
  const [hiringRequests, setHiringRequests] = useState<HiringRequestRecord[]>([])
  const [createdOffer, setCreatedOffer] = useState<JobOffer>()
  const [createdHiringRequest, setCreatedHiringRequest] = useState<HiringRequestRecord>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [candidateRequisitionId, setCandidateRequisitionId] = useState('')
  const [interviewApplicationId, setInterviewApplicationId] = useState('')
  const [offerApplicationId, setOfferApplicationId] = useState('')
  const [offerDepartmentId, setOfferDepartmentId] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    const errors: string[] = []
    try {
      if (page === 'jobs') {
        setVacancies((await vacanciesApi.list()).items)
      } else if (page === 'hiring-requests') {
        setHiringRequests(await hiringApi.list())
      } else {
        const requisitionPage = await requisitionsApi.list({ pageSize: 100 })
        const recruitmentRequisitions = requisitionPage.items.filter(item => item.requestType === 'RECRUITMENT')
        setRequisitions(recruitmentRequisitions)
        const applicationResults = await Promise.allSettled(recruitmentRequisitions.map(item => candidateApplicationsApi.list(item.id)))
        const appRows: ApplicationRow[] = []
        applicationResults.forEach((result, index) => {
          if (result.status === 'fulfilled') result.value.forEach(application => appRows.push({ application, requisition: recruitmentRequisitions[index] }))
          else errors.push(apiErrorMessage(result.reason))
        })
        setApplications(appRows)
        const interviewResults = await Promise.allSettled(appRows.map(row => recruitmentApi.interviews(row.application.id)))
        const interviewRows: Array<{ interview: CandidateInterview; application: CandidateApplication }> = []
        interviewResults.forEach((result, index) => {
          if (result.status === 'fulfilled') result.value.forEach(interview => interviewRows.push({ interview, application: appRows[index].application }))
          else errors.push(apiErrorMessage(result.reason))
        })
        setInterviews(interviewRows)
      }
      setError(errors.join(' '))
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [page, actor.id])

  async function perform(action: () => Promise<unknown>, success: string) {
    setSaving(true)
    setError('')
    try {
      await action()
      toast(success)
      await load()
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  async function createCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(event.currentTarget)
    const requisitionId = Number(candidateRequisitionId)
    if (!requisitionId) { setError('اختر طلب احتياج Recruitment صالحًا.'); return }
    await perform(async () => candidateApplicationsApi.create(requisitionId, { fullName: value(form, 'fullName'), email: value(form, 'email') }), 'تم تسجيل طلب المرشح.')
    formElement.reset()
  }
  async function loadDocuments(requisitionId: number, applicationId: number) {
    try { const items = await candidateDocumentsApi.list(requisitionId, applicationId); setDocuments(previous => ({ ...previous, [applicationId]: items })) }
    catch (reason) { setError(apiErrorMessage(reason)) }
  }
  async function uploadDocument(requisitionId: number, applicationId: number, file?: File) {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { setError('الحد الأقصى لحجم المستند 5 MB.'); return }
    await perform(async () => { const item = await candidateDocumentsApi.upload(requisitionId, applicationId, file, 'CV'); setDocuments(previous => ({ ...previous, [applicationId]: [item, ...(previous[applicationId] ?? [])] })) }, 'تم رفع السيرة الذاتية إلى Backend.')
  }
  async function downloadDocument(requisitionId: number, applicationId: number, documentId: number) {
    try { const blob = await candidateDocumentsApi.download(requisitionId, applicationId, documentId); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = documents[applicationId]?.find(item => item.documentId === documentId)?.fileName ?? 'candidate-document'; link.click(); URL.revokeObjectURL(url) }
    catch (reason) { setError(apiErrorMessage(reason)) }
  }
  async function scheduleInterview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const applicationId = Number(interviewApplicationId)
    if (!applicationId) { setError('اختر طلب مرشح صالحًا.'); return }
    await perform(() => recruitmentApi.scheduleInterview(applicationId, {
      candidateApplicationId: applicationId,
      scheduledStart: new Date(value(form, 'scheduledStart')).toISOString(),
      scheduledEnd: new Date(value(form, 'scheduledEnd')).toISOString(),
      timeZoneId: value(form, 'timeZoneId') || 'UTC',
      interviewMode: value(form, 'interviewMode'),
      locationOrMeetingLink: value(form, 'locationOrMeetingLink') || undefined,
    }), 'تمت جدولة المقابلة.')
  }
  async function createOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const app = applications.find(row => String(row.application.id) === offerApplicationId)
    if (!app) { setError('اختر طلب مرشح مرتبطًا بطلب احتياج.'); return }
    setSaving(true)
    setError('')
    try {
      const offer = await recruitmentApi.createOffer({
        candidateApplicationId: app.application.id,
        offerNumber: value(form, 'offerNumber'),
        offeredJobTitle: value(form, 'offeredJobTitle') || app.requisition.jobTitle,
        departmentId: app.requisition.departmentId,
        positionId: app.requisition.positionId ?? undefined,
        jobTitleId: app.requisition.jobTitleId ?? undefined,
        employmentTypeId: app.requisition.employmentTypeId ?? undefined,
        proposedStartDate: value(form, 'proposedStartDate') || undefined,
        currencyCode: value(form, 'currencyCode') || undefined,
        salaryBasis: value(form, 'salaryBasis') || undefined,
        proposedSalary: value(form, 'proposedSalary') ? Number(value(form, 'proposedSalary')) : undefined,
        expiresAt: value(form, 'expiresAt') ? new Date(value(form, 'expiresAt')).toISOString() : undefined,
      })
      setCreatedOffer(offer)
      toast('تم إنشاء العرض الوظيفي في Backend.')
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }
  async function createHiringRequest() {
    if (!createdOffer || createdOffer.status !== 'DRAFT') return
    await perform(async () => {
      const request = await hiringApi.create({ candidateApplicationId: createdOffer.candidateApplicationId, jobOfferId: createdOffer.id })
      setCreatedHiringRequest(request)
      setHiringRequests(previous => [request, ...previous.filter(item => item.id !== request.id)])
    }, 'تم إنشاء طلب التعيين من عرض DRAFT.')
  }
  async function decideHiringRequest(item: HiringRequestRecord, decision: 'approve' | 'reject') {
    const pending = item.approvals.find(approval => approval.decision === 'PENDING')
    if (!pending || pending.approverRole !== actor.role) return
    await perform(async () => {
      const updated = decision === 'approve' ? await hiringApi.approve(item.id) : await hiringApi.reject(item.id, 'قرار الرفض من لوحة التوظيف')
      setHiringRequests(previous => previous.map(existing => existing.id === updated.id ? updated : existing))
    }, decision === 'approve' ? 'تم اعتماد طلب التعيين.' : 'تم رفض طلب التعيين.')
  }

  const allowed =
    page === 'jobs' ||
    (['HrManager', 'HrOfficer'].includes(actor.role) && hasRecruitmentPermission(actor) && page === 'candidates') ||
    (['HrManager', 'HrOfficer'].includes(actor.role) && hasRecruitmentPermission(actor) && ['interviews', 'offers'].includes(page)) ||
    (['HrManager', 'HrOfficer'].includes(actor.role) && page === 'hiring-requests')
  if (!allowed) return <div role="alert" className="rounded-xl border border-line p-4">هذه الشاشة غير متاحة لهذا الحساب. تُطبّق الصلاحية النهائية في Backend.</div>
  const titles: Record<string, [string, string]> = {
    jobs: ['الشواغر المنشورة', 'قائمة الشواغر المفتوحة المنشورة من Backend.'],
    candidates: ['طلبات المرشحين', 'إدارة طلبات المرشحين المرتبطة بطلبات Recruitment المصرح بها.'],
    interviews: ['المقابلات', 'جدولة المقابلات وتسجيل نتائجها من API.'],
    offers: ['العروض الوظيفية', 'إنشاء العرض وإرساله وتسجيل الاستجابة عبر API.'],
    'hiring-requests': ['طلبات التعيين', 'الموافقة على طلبات التعيين وسجل خطوات الموافقة.'],
  }
  const title = titles[page] ?? titles.candidates
  const candidateRows = applications.map(({ application, requisition }) => [
    `${application.fullName} · ${application.email}`,
    requisition.jobTitle,
    requisition.departmentId,
    <Badge key={application.id} status={application.status}/>,
    dateLabel(application.appliedAt),
    <select key={`status-${application.id}`} className={field} defaultValue={application.status} aria-label={`تحديث حالة ${application.fullName}`} onChange={event => {
      const status = event.target.value
      void perform(() => candidateApplicationsApi.changeStatus(requisition.id, application.id, status as CandidateApplicationStatus), 'تم تحديث حالة المرشح.')
    }}>{[application.status, ...(nextApplicationStatuses[application.status] ?? [])].map(status => <option key={status}>{status}</option>)}</select>,
  ])
  return <section className="space-y-4">
    <Heading title={title[0]} desc={title[1]}/>
    {error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}<button className={`${secondary} ms-2`} onClick={() => void load()}>إعادة المحاولة</button></div>}
    {loading ? <p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل البيانات…</p> : <>
      {page === 'jobs' && (vacancies.length ? <Table headers={['المسمى الوظيفي','القسم','الشواغر','نوع التوظيف','المباشرة','التفاصيل']} rows={vacancies.map(item => [item.jobTitle,item.departmentName,item.vacancyCount,item.employmentTypeName||'—',item.targetStartDate||'—',item.jobDescription||item.requiredQualifications||'—'])}/> : <div className={`${panel} p-6 text-center text-muted`}>لا توجد شواغر منشورة.</div>)}
      {page === 'candidates' && <>
        <form className={`${panel} grid gap-3 p-4 sm:grid-cols-3`} onSubmit={createCandidate}>
          <Label name="طلب الاحتياج"><select className={field} value={candidateRequisitionId} onChange={event => setCandidateRequisitionId(event.target.value)} required><option value="">اختر طلبًا</option>{requisitions.filter(item => item.requisitionStatus === 'OPEN').map(item => <option key={item.id} value={item.id}>{item.jobTitle} · القسم {item.departmentId}</option>)}</select></Label>
          <Label name="اسم المرشح"><input required name="fullName" maxLength={200} className={field}/></Label>
          <Label name="البريد الإلكتروني"><input required name="email" type="email" maxLength={200} className={field}/></Label>
          <div className="sm:col-span-3"><button disabled={saving} className={primary}>{saving ? <BusyMark/> : <Icon name="plus" size={16}/>}إضافة طلب مرشح</button></div>
        </form>
        {candidateRows.length ? <Table headers={['المرشح','الوظيفة','معرّف القسم','الحالة','تاريخ التقديم','تحديث الحالة','السيرة الذاتية']} rows={applications.map(({application,requisition}, index) => [...candidateRows[index], <div key={`cv-${application.id}`} className="flex flex-col gap-1"><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" aria-label={`رفع سيرة ${application.fullName}`} onChange={event => void uploadDocument(requisition.id,application.id,event.target.files?.[0])}/><button className={secondary} onClick={() => void loadDocuments(requisition.id,application.id)}>تحميل قائمة المستندات</button>{(documents[application.id] ?? []).map(doc => <button key={doc.documentId} className="text-brand underline" onClick={() => void downloadDocument(requisition.id,application.id,doc.documentId)}>{doc.fileName} · تنزيل</button>)}</div>])}/> : <div className={`${panel} p-6 text-center text-muted`}>لا توجد طلبات مرشحين.</div>}
      </>}
      {page === 'interviews' && <>
        <form className={`${panel} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={scheduleInterview}>
          <Label name="المرشح"><select className={field} value={interviewApplicationId} onChange={event => setInterviewApplicationId(event.target.value)} required><option value="">اختر مرشحًا</option>{applications.filter(({application}) => !['REJECTED','WITHDRAWN','HIRED'].includes(application.status)).map(({application}) => <option key={application.id} value={application.id}>{application.fullName} · #{application.id}</option>)}</select></Label>
          <Label name="نمط المقابلة"><select name="interviewMode" className={field}><option value="ONLINE">عن بُعد</option><option value="ONSITE">حضورية</option><option value="PHONE">هاتفية</option></select></Label>
          <Label name="البداية"><input name="scheduledStart" type="datetime-local" required className={field}/></Label>
          <Label name="النهاية"><input name="scheduledEnd" type="datetime-local" required className={field}/></Label>
          <Label name="المنطقة الزمنية"><input name="timeZoneId" defaultValue="UTC" required className={field}/></Label>
          <Label name="الموقع أو رابط الاجتماع"><input name="locationOrMeetingLink" maxLength={1000} className={field}/></Label>
          <button disabled={saving} className={primary}>جدولة المقابلة</button>
        </form>
        {interviews.length ? <Table headers={['المرشح','الموعد','النمط','الحالة','النتيجة','إجراء']} rows={interviews.map(({interview,application}) => [
          application.fullName, dateLabel(interview.scheduledStart), interview.mode, <Badge key={interview.id} status={interview.status}/>, interview.result || '—',
          interview.status === 'SCHEDULED' ? <form key={interview.id} onSubmit={event => {event.preventDefault();const form = new FormData(event.currentTarget);void perform(() => recruitmentApi.completeInterview(interview.id,{result:value(form,'result'),notes:value(form,'notes')||undefined}),'تم حفظ نتيجة المقابلة.')}} className="flex gap-1"><select className={field} name="result"><option value="PASSED">اجتاز</option><option value="FAILED">لم يجتز</option></select><button className={secondary}>حفظ</button></form> : '—',
        ])}/> : <div className={`${panel} p-6 text-center text-muted`}>لا توجد مقابلات.</div>}
      </>}
      {page === 'offers' && <>
        <form className={`${panel} grid gap-3 p-4 sm:grid-cols-2`} onSubmit={createOffer}>
          <Label name="المرشح"><select className={field} value={offerApplicationId} onChange={event => {setOfferApplicationId(event.target.value);setCreatedOffer(undefined)}} required><option value="">اختر مرشحًا</option>{applications.filter(({application}) => ['INTERVIEW','OFFERED'].includes(application.status)).map(({application}) => <option key={application.id} value={application.id}>{application.fullName} · #{application.id}</option>)}</select></Label>
          <Label name="رقم العرض"><input required name="offerNumber" maxLength={50} className={field}/></Label>
          <Label name="المسمى الوظيفي"><input name="offeredJobTitle" maxLength={200} defaultValue={applications.find(row => String(row.application.id) === offerApplicationId)?.requisition.jobTitle ?? ''} className={field}/></Label>
          <Label name="الراتب المقترح"><input name="proposedSalary" type="number" min="0" step="0.01" className={field}/></Label>
          <Label name="العملة"><input name="currencyCode" maxLength={3} defaultValue="SAR" className={field}/></Label>
          <Label name="أساس الراتب"><input name="salaryBasis" maxLength={10} defaultValue="MONTHLY" className={field}/></Label>
          <Label name="تاريخ المباشرة المقترح"><input name="proposedStartDate" type="date" className={field}/></Label>
          <Label name="انتهاء العرض"><input name="expiresAt" type="datetime-local" className={field}/></Label>
          <div className="sm:col-span-2"><button disabled={saving || !offerApplicationId} className={primary}>{saving ? <BusyMark/> : <Icon name="plus" size={16}/>}إنشاء عرض وظيفي</button></div>
        </form>
        {createdOffer && <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}><span>العرض #{createdOffer.id} · {createdOffer.offerNumber} · <Badge status={createdOffer.status}/></span><div className="flex flex-wrap gap-2">
          {createdOffer.status === 'DRAFT' && !createdHiringRequest && <button className={secondary} disabled={saving} onClick={() => void createHiringRequest()}>إنشاء طلب اعتماد التعيين</button>}
          {createdOffer.status === 'DRAFT' && createdHiringRequest?.status === 'APPROVED' && <button className={secondary} disabled={saving} onClick={() => void perform(async () => setCreatedOffer(await recruitmentApi.sendOffer(createdOffer.id)), 'تم إرسال العرض بعد اعتماد طلب التعيين.')}>إرسال العرض</button>}
          {createdOffer.status === 'SENT' && <><button className={secondary} disabled={saving} onClick={() => void perform(async () => setCreatedOffer(await recruitmentApi.respondToOffer(createdOffer.id,'ACCEPTED')), 'تم تسجيل قبول العرض.')}>تسجيل القبول</button><button className={secondary} disabled={saving} onClick={() => void perform(async () => setCreatedOffer(await recruitmentApi.respondToOffer(createdOffer.id,'DECLINED')), 'تم تسجيل رفض العرض.')}>تسجيل الرفض</button></>}
          {createdOffer.status === 'ACCEPTED' && <span className="text-muted">بعد قبول العرض، افتح شاشة طلبات إنشاء الموظفين لإنشاء مسودة RECRUITMENT.</span>}
        </div></div>}
        <p className="text-muted">لا يوفر Backend حاليًا Endpoint لقائمة العروض؛ هذه الواجهة تعرض فقط نتيجة العرض المنشأ في هذه الجلسة حتى توفير API قراءة.</p>
        {createdHiringRequest && <p role="status" className="rounded-lg bg-success-soft p-3 text-brand">طلب التعيين #{createdHiringRequest.id} · {createdHiringRequest.status} · يُستكمل اعتماده من صفحة طلبات التعيين.</p>}
      </>}
      {page === 'hiring-requests' && (hiringRequests.length ? <Table headers={['رقم الطلب','الحالة','طلب المرشح','العرض','الموافقة الحالية','الإجراء']} rows={hiringRequests.map(item => {
        const pending = item.approvals.find(approval => approval.decision === 'PENDING')
        const canDecide = !!pending && pending.approverRole === actor.role
        return [item.id,item.status,item.candidateApplicationId,item.jobOfferId,pending?.approverRole ?? '—',canDecide ? <div className="flex gap-2"><button className={primary} disabled={saving} onClick={() => void decideHiringRequest(item,'approve')}>اعتماد</button><button className={secondary} disabled={saving} onClick={() => void decideHiringRequest(item,'reject')}>رفض</button></div> : '—']
      })}/> : <div className={`${panel} p-6 text-center text-muted`}>لا توجد طلبات تعيين.</div>)}
    </>}
  </section>
}
