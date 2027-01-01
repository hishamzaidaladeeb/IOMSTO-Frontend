import { useEffect, useState, type FormEvent } from 'react'
import type { Account } from '@/domain/identity/identity.ts'
import { candidateApplicationsApi, candidateDocumentsApi } from '@/api/services/candidates.ts'
import { employeesApi } from '@/api/services/employees.ts'
import { employeeCreationApi, employeeHiringApi } from '@/api/services/employeeCreation.ts'
import { hiringApi } from '@/api/services/hiring.ts'
import { recruitmentApi, vacanciesApi } from '@/api/services/recruitment.ts'
import { requisitionsApi } from '@/api/services/requisitions.ts'
import type { CandidateApplication, CandidateApplicationStatus, CandidateDocument, CandidateEvaluation, CandidateStageHistory } from '@/api/types/candidates.ts'
import type { EmployeeCreationInboxItem, InternalHiringRequisition } from '@/api/types/employeeCreation.ts'
import type { EmployeeDirectoryItem } from '@/api/types/employees.ts'
import type { HiringRequestRecord } from '@/api/types/hiring.ts'
import type { CandidateInterview, JobOffer, Vacancy } from '@/api/types/recruitment.ts'
import type { JobRequisitionLookups, JobRequisitionResponse } from '@/api/types/requisitions.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table } from '@/shared/components/hr-components.tsx'
import CandidateEvaluationPanel from './CandidateEvaluationPanel.tsx'

type Props = { page: string; actor: Account; toast: (message: string) => void; go: (path: string) => void }
type ApplicationRow = { application: CandidateApplication; requisition: JobRequisitionResponse }
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const value = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
const hasRecruitmentPermission = (actor: Account) => actor.permissions?.includes('HR.RECRUITMENT.MANAGE') === true
const hasPermission = (actor: Account, permission: string) => actor.permissions?.includes(permission) === true
const requisitionStatusLabel = (status: string) => ({
  APPROVED: 'معتمد - بانتظار التفعيل',
  OPEN: 'مفتوح ومنشور',
  INTERNAL_FULFILLMENT_PENDING: 'بانتظار التنفيذ الداخلي',
}[status] ?? status)
const applicationStatusLabel = (status: string) => ({
  RECEIVED: 'مستلم',
  SCREENING: 'فرز',
  INTERVIEW: 'مقابلة',
  OFFERED: 'عرض وظيفي',
  REJECTED: 'مرفوض',
  WITHDRAWN: 'منسحب',
  HIRED: 'تم التعيين',
}[status] ?? status)
const nextApplicationStatuses: Record<string, string[]> = {
  RECEIVED: ['SCREENING', 'REJECTED', 'WITHDRAWN'],
  SCREENING: ['INTERVIEW', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['OFFERED', 'REJECTED', 'WITHDRAWN'],
  OFFERED: ['REJECTED', 'WITHDRAWN'],
}

export default function RecruitmentWorkspace({ page, actor, toast, go }: Props) {
  const [requisitions, setRequisitions] = useState<JobRequisitionResponse[]>([])
  const [applications, setApplications] = useState<ApplicationRow[]>([])
  const [documents, setDocuments] = useState<Record<number, CandidateDocument[]>>({})
  const [stageHistory, setStageHistory] = useState<Record<number, CandidateStageHistory[]>>({})
  const [evaluationResults, setEvaluationResults] = useState<Record<number, CandidateEvaluation>>({})
  const [lookups, setLookups] = useState<JobRequisitionLookups>()
  const [interviews, setInterviews] = useState<Array<{ interview: CandidateInterview; application: CandidateApplication }>>([])
  const [vacancies, setVacancies] = useState<Vacancy[]>([])
  const [internalFulfillment, setInternalFulfillment] = useState<InternalHiringRequisition[]>([])
  const [internalCreationRequests, setInternalCreationRequests] = useState<EmployeeCreationInboxItem[]>([])
  const [employeeMatches, setEmployeeMatches] = useState<Record<number, EmployeeDirectoryItem[]>>({})
  const [matchingRequisitionId, setMatchingRequisitionId] = useState<number>()
  const [matchingEmployeesLoading, setMatchingEmployeesLoading] = useState(false)
  const [departmentNames, setDepartmentNames] = useState<Record<number, string>>({})
  const [hiringRequests, setHiringRequests] = useState<HiringRequestRecord[]>([])
  const [createdOffer, setCreatedOffer] = useState<JobOffer>()
  const [createdHiringRequest, setCreatedHiringRequest] = useState<HiringRequestRecord>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [candidateRequisitionId, setCandidateRequisitionId] = useState('')
  const [candidateFilterRequisitionId, setCandidateFilterRequisitionId] = useState('')
  const [candidateDetailId, setCandidateDetailId] = useState<number>()
  const [interviewApplicationId, setInterviewApplicationId] = useState('')
  const [offerApplicationId, setOfferApplicationId] = useState('')
  const [offerDepartmentId, setOfferDepartmentId] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    const errors: string[] = []
    try {
      if (page === 'jobs') {
        const canSubmitEmployeeCreation = hasPermission(actor, 'HR.EMPLOYEE_CREATION.SUBMIT')
        const canViewEmployeeCreation = hasPermission(actor, 'HR.EMPLOYEE_CREATION.VIEW')
        const [requestResult, vacancyResult, internalResult, creationResult, lookupResult] = await Promise.allSettled([
          requisitionsApi.list({ pageSize: 100 }),
          vacanciesApi.list(),
          canSubmitEmployeeCreation ? employeeHiringApi.internalFulfillmentRequisitions() : Promise.resolve([]),
          canViewEmployeeCreation ? employeeCreationApi.list() : Promise.resolve([]),
          requisitionsApi.lookups(),
        ])
        if (requestResult.status === 'fulfilled') setRequisitions(requestResult.value.items)
        else errors.push(apiErrorMessage(requestResult.reason))
        if (vacancyResult.status === 'fulfilled') setVacancies(vacancyResult.value.items)
        else errors.push(apiErrorMessage(vacancyResult.reason))
        if (internalResult.status === 'fulfilled') setInternalFulfillment(internalResult.value)
        else errors.push(apiErrorMessage(internalResult.reason))
        if (creationResult.status === 'fulfilled') {
          setInternalCreationRequests(creationResult.value.filter(item => item.requestType === 'INTERNAL'))
        } else errors.push(apiErrorMessage(creationResult.reason))
        if (lookupResult.status === 'fulfilled') {
          setDepartmentNames(Object.fromEntries(lookupResult.value.departments.map(item => [item.departmentId, item.departmentName])))
        } else errors.push(apiErrorMessage(lookupResult.reason))

        const activeRecruitmentRequests = requestResult.status === 'fulfilled'
          ? requestResult.value.items.filter(item => item.requestType === 'RECRUITMENT' && item.requisitionStatus === 'OPEN')
          : []
        const candidateResults = await Promise.allSettled(activeRecruitmentRequests.map(item => candidateApplicationsApi.list(item.id)))
        const appRows: ApplicationRow[] = []
        candidateResults.forEach((result, index) => {
          if (result.status === 'fulfilled') result.value.forEach(application => appRows.push({ application, requisition: activeRecruitmentRequests[index] }))
          else errors.push(apiErrorMessage(result.reason))
        })
        setApplications(appRows)
      } else if (page === 'hiring-requests') {
        setHiringRequests(await hiringApi.list())
      } else {
        const requisitionPage = await requisitionsApi.list({ pageSize: 100 })
        if (page === 'candidates') {
          const lookupResult = await Promise.allSettled([requisitionsApi.lookups()])
          if (lookupResult[0].status === 'fulfilled') setLookups(lookupResult[0].value)
          else errors.push(apiErrorMessage(lookupResult[0].reason))
        }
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

  async function findInternalEmployees(requisition: JobRequisitionResponse) {
    if (!requisition.jobTitleId) {
      setError('لا يتوفر معرّف المسمى الوظيفي في الطلب؛ لا يمكن إجراء مطابقة دقيقة عبر دليل الموظفين.')
      return
    }
    setMatchingRequisitionId(requisition.id)
    setMatchingEmployeesLoading(true)
    setError('')
    try {
      const result = await employeesApi.list({ jobTitleId: requisition.jobTitleId, status: 'ACTIVE', pageSize: 100 })
      setEmployeeMatches(previous => ({ ...previous, [requisition.id]: result.items }))
    } catch (reason) {
      setError(apiErrorMessage(reason))
    } finally {
      setMatchingEmployeesLoading(false)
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
  async function loadCandidateDetails(requisitionId: number, applicationId: number) {
    setCandidateDetailId(applicationId)
    const [documentResult, historyResult] = await Promise.allSettled([
      candidateDocumentsApi.list(requisitionId, applicationId, true),
      candidateApplicationsApi.stageHistory(requisitionId, applicationId),
    ])
    const errors: string[] = []
    if (documentResult.status === 'fulfilled') setDocuments(previous => ({ ...previous, [applicationId]: documentResult.value }))
    else errors.push(apiErrorMessage(documentResult.reason))
    if (historyResult.status === 'fulfilled') setStageHistory(previous => ({ ...previous, [applicationId]: historyResult.value }))
    else errors.push(apiErrorMessage(historyResult.reason))
    setError(errors.join(' '))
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
    jobs: ['لوحة الشواغر والاستقطاب', 'تفعيل طلبات الاحتياج المعتمدة ومتابعة الشواغر ومسارات التنفيذ المتاحة.'],
    candidates: ['طلبات المرشحين', 'إدارة طلبات المرشحين المرتبطة بطلبات Recruitment المصرح بها.'],
    interviews: ['المقابلات', 'جدولة المقابلات وتسجيل نتائجها من API.'],
    offers: ['العروض الوظيفية', 'إنشاء العرض وإرساله وتسجيل الاستجابة عبر API.'],
    'hiring-requests': ['طلبات التعيين', 'الموافقة على طلبات التعيين وسجل خطوات الموافقة.'],
  }
  const title = titles[page] ?? titles.candidates
  const filteredApplications = applications.filter(({ requisition }) =>
    !candidateFilterRequisitionId || String(requisition.id) === candidateFilterRequisitionId)
  const candidateRows = filteredApplications.map(({ application, requisition }) => [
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
  const evaluationResultRows = Object.entries(evaluationResults).flatMap(([interviewId, evaluation]) => {
    const interviewRow = interviews.find(row => row.interview.id === Number(interviewId))
    const applicationRow = interviewRow && applications.find(row => row.application.id === interviewRow.application.id)
    if (!interviewRow || !applicationRow) return []
    return [[
      interviewRow.application.fullName,
      applicationRow.requisition.jobTitle,
      dateLabel(interviewRow.interview.scheduledStart),
      evaluation.overallScore ?? '—',
      evaluation.recommendation ?? '—',
      <Badge key={evaluation.id} status={evaluation.status}/>,
    ]]
  }).sort((a, b) => Number(b[3] === '—' ? -1 : b[3]) - Number(a[3] === '—' ? -1 : a[3]))
  const externalRequests = requisitions.filter(item =>
    item.requestType === 'RECRUITMENT' && ['APPROVED', 'OPEN'].includes(item.requisitionStatus))
  const internalRequests = requisitions.filter(item =>
    item.requestType === 'INTERNAL' && ['APPROVED', 'INTERNAL_FULFILLMENT_PENDING'].includes(item.requisitionStatus))
  const externalRequestRows = externalRequests.map(item => [
    item.jobTitle,
    departmentNames[item.departmentId] ?? `#${item.departmentId}`,
    item.vacancyCount,
    item.jobDescription || item.requiredQualifications || item.requiredQualification || 'الوصف أو المؤهلات غير متاحة في الطلب.',
    <Badge key={item.id} status={requisitionStatusLabel(item.requisitionStatus)}/>,
    item.allowedActions.includes('ACTIVATE')
      ? <button key={`activate-${item.id}`} disabled={saving} className={primary} onClick={() => void perform(() => requisitionsApi.open(item.id), 'تم تفعيل الطلب وإتاحته ضمن الشواغر المنشورة.')}>فتح الشاغر</button>
      : '—',
  ])
  const vacancyRows = vacancies.map(item => {
    const stages = applications
      .filter(row => row.application.jobRequisitionId === item.id)
      .reduce<Record<string, number>>((counts, row) => {
        counts[row.application.status] = (counts[row.application.status] ?? 0) + 1
        return counts
      }, {})
    const stageLabel = Object.entries(stages).map(([status, count]) => `${applicationStatusLabel(status)}: ${count}`).join(' · ') || 'لا توجد طلبات مرشحين مسجلة'
    return [item.jobTitle, item.departmentName, item.vacancyCount, dateLabel(item.openedAt), stageLabel]
  })
  const internalRequestRows = internalRequests.map(item => {
    const execution = internalFulfillment.find(row => row.jobRequisitionId === item.id)
    const matches = employeeMatches[item.id]
    return [
      item.jobTitle,
      execution?.departmentName ?? departmentNames[item.departmentId] ?? `#${item.departmentId}`,
      item.internalCoverageReason || item.needReason || '—',
      item.vacancyCount,
      <Badge key={`internal-${item.id}`} status={requisitionStatusLabel(item.requisitionStatus)}/>,
      <div key={`internal-actions-${item.id}`} className="flex flex-wrap gap-2">
        {item.allowedActions.includes('ACTIVATE') && <button disabled={saving} className={primary} onClick={() => void perform(() => requisitionsApi.open(item.id), 'تم تحويل الطلب إلى قائمة التنفيذ الداخلي.')}>بدء التنفيذ</button>}
        {item.requisitionStatus === 'INTERNAL_FULFILLMENT_PENDING' && <button disabled={matchingEmployeesLoading} className={secondary} onClick={() => void findInternalEmployees(item)}>{matchingEmployeesLoading && matchingRequisitionId === item.id ? <BusyMark/> : null}بحث عن موظفين بالمسمى</button>}
      </div>,
      matches ? (matches.length
        ? <div className="min-w-64 space-y-1">{matches.map(employee => <p key={employee.employeeId}>{employee.fullName} · {employee.jobTitle?.jobTitleName ?? '—'} · {employee.department?.departmentName ?? '—'} · {employee.employmentStatus ?? '—'}</p>)}</div>
        : 'لا توجد نتائج مطابقة ضمن نطاق الدليل المتاح.')
        : '—',
    ]
  })
  return <section className="space-y-4">
    <Heading title={title[0]} desc={title[1]}/>
    {error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}<button className={`${secondary} ms-2`} onClick={() => void load()}>إعادة المحاولة</button></div>}
    {loading ? <p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل البيانات…</p> : <>
      {page === 'jobs' && <>
        <section className={`${panel} space-y-3 p-4`}>
          <div><h2 className="text-lg font-bold">طلبات التوظيف الخارجي</h2><p className="text-sm text-muted">مراجعة الوصف والمؤهلات ثم فتح الشاغر بالعملية المعتمدة. فتح الطلب هو الإجراء المتاح لنشره ضمن قائمة الشواغر العامة.</p></div>
          {externalRequestRows.length ? <Table headers={['المسمى','الإدارة','العدد','الوصف / المؤهلات','الحالة','الإجراء']} rows={externalRequestRows}/> : <p className="text-muted">لا توجد طلبات توظيف خارجي معتمدة أو مفتوحة ضمن نطاق صلاحياتك.</p>}
          <p className="text-xs text-muted">لا يوفر Backend نقطة مستقلة لتحرير الإعلان أو نشره؛ بيانات الوصف المعروضة مأخوذة من الطلب، وتفعيل الطلب المعتمد يدرجه في قائمة الشواغر المفتوحة.</p>
        </section>
        <section className={`${panel} space-y-3 p-4`}>
          <div><h2 className="text-lg font-bold">الشواغر الخارجية المنشورة</h2><p className="text-sm text-muted">حالات الاستقطاب مبنية على طلبات المرشحين الفعلية المرتبطة بكل طلب.</p></div>
          {vacancyRows.length ? <Table headers={['المسمى','الإدارة','العدد','تاريخ الفتح','مراحل المرشحين']} rows={vacancyRows}/> : <p className="text-muted">لا توجد شواغر منشورة حاليًا.</p>}
        </section>
        <section className={`${panel} space-y-3 p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">التنفيذ الداخلي</h2><p className="text-sm text-muted">تفعيل الطلب ينقله إلى قائمة التنفيذ الداخلي، ويتيح البحث المقيد عن موظفين نشطين بالمسمى الوظيفي.</p></div>{hasPermission(actor, 'HR.EMPLOYEE_CREATION.SUBMIT') && <button className={secondary} onClick={() => go('/employee-creation-requests')}>مسار طلب إنشاء موظف داخلي</button>}</div>
          {internalRequestRows.length ? <Table headers={['المسمى','الإدارة','سبب التغطية','العدد المطلوب','الحالة','الإجراء','نتائج البحث (قراءة فقط)']} rows={internalRequestRows}/> : <p className="text-muted">لا توجد طلبات داخلية معتمدة أو قيد التنفيذ ضمن النطاق المتاح.</p>}
          {internalCreationRequests.length > 0 && <div className="space-y-2"><h3 className="font-semibold">طلبات إنشاء الموظفين الداخلية</h3><Table headers={['الطلب','الموظف','الإدارة','الحالة','الخطوة','تاريخ الإنشاء']} rows={internalCreationRequests.map(item => [
            <button key={item.id} className="text-brand underline" onClick={() => go(`/employee-creation-requests/${item.id}`)}>#{item.id}</button>,
            item.fullName,
            item.departmentName,
            <Badge key={`creation-${item.id}`} status={item.status}/>,
            item.currentStepCode || (item.awaitingAssignment ? 'بانتظار الإسناد' : '—'),
            dateLabel(item.createdAt),
          ])}/><p className="text-xs text-muted">ملخص API طلب الإنشاء لا يتضمن رقم طلب الاحتياج المرتبط؛ افتح الطلب لعرض مرجعه وسجل الموافقات.</p></div>}
          <p className="text-xs text-muted">المطابقة تعرض الموظفين النشطين ذوي المسمى نفسه ضمن نطاق الدليل، ولا تقرر الملاءمة. لا يوجد حاليًا إجراء Backend متاح لـ HrOfficer لربط موظف قائم بطلب داخلي أو تنفيذ نقله/ترقيته/تكليفه؛ هذه الإجراءات لا تُنشأ من هذه اللوحة.</p>
        </section>
      </>}
      {page === 'candidates' && <>
        <div className={`${panel} space-y-3 p-4`}>
          <div><h2 className="text-lg font-bold">طلبات التقديم لكل شاغر</h2><p className="text-sm text-muted">القائمة والسجل والمستندات مرتبطة بطلبات المرشحين الفعلية في Backend.</p></div>
          <Label name="تصفية حسب الشاغر"><select className={field} value={candidateFilterRequisitionId} onChange={event => setCandidateFilterRequisitionId(event.target.value)}><option value="">كل الشواغر</option>{requisitions.filter(item => item.requestType === 'RECRUITMENT').map(item => <option key={item.id} value={item.id}>{item.jobTitle} · #{item.id}</option>)}</select></Label>
          {candidateRows.length ? <Table headers={['المرشح','الشاغر','معرّف القسم','الحالة','تاريخ التقديم','تحديث الحالة','الملف والمستندات']} rows={filteredApplications.map(({application,requisition}, index) => [...candidateRows[index], <div key={`cv-${application.id}`} className="flex min-w-56 flex-col gap-2"><button className={secondary} onClick={() => void loadCandidateDetails(requisition.id,application.id)}>فتح ملف المرشح</button><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" aria-label={`رفع مستند ${application.fullName}`} onChange={event => void uploadDocument(requisition.id,application.id,event.target.files?.[0])}/></div>])}/> : <div className="rounded-xl border border-line p-6 text-center text-muted">لا توجد طلبات مرشحين لهذا الشاغر.</div>}
          <details className="rounded-xl border border-line p-3">
            <summary className="cursor-pointer font-semibold">تسجيل طلب مرشح يدويًا</summary>
            <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={createCandidate}>
              <Label name="طلب الاحتياج"><select className={field} value={candidateRequisitionId} onChange={event => setCandidateRequisitionId(event.target.value)} required><option value="">اختر طلبًا مفتوحًا</option>{requisitions.filter(item => item.requisitionStatus === 'OPEN').map(item => <option key={item.id} value={item.id}>{item.jobTitle} · #{item.id}</option>)}</select></Label>
              <Label name="اسم المرشح"><input required name="fullName" maxLength={200} className={field}/></Label>
              <Label name="البريد الإلكتروني"><input required name="email" type="email" maxLength={200} className={field}/></Label>
              <div className="sm:col-span-3"><button disabled={saving} className={primary}>{saving ? <BusyMark/> : <Icon name="plus" size={16}/>}تسجيل الطلب عبر API</button></div>
            </form>
          </details>
          <p className="text-xs text-muted">المؤهلات التفصيلية لا تُعاد كحقول منظمة من API طلب المرشح؛ تُراجع عبر مستندات المرشح. تسجيل طلب من هذه الشاشة إجراء HR يدوي مدعوم، وليس بوابة تقديم عامة.</p>
        </div>
        {candidateDetailId && (() => {
          const row = applications.find(item => item.application.id === candidateDetailId)
          if (!row) return null
          const candidateInterviews = interviews.filter(item => item.application.id === candidateDetailId)
          const assignedTemplate = lookups?.evaluationTemplates.find(item =>
            item.recruitmentEvaluationTemplateId === row.requisition.recruitmentEvaluationTemplateId)
          return <section className={`${panel} space-y-4 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">ملف المرشح · {row.application.fullName}</h2><p className="text-sm text-muted">{row.application.email} · طلب #{row.application.id} · {row.requisition.jobTitle}</p></div><button className={secondary} onClick={() => setCandidateDetailId(undefined)}>إغلاق الملف</button></div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="space-y-2 rounded-xl border border-line p-3"><h3 className="font-semibold">المستندات والمؤهلات</h3>{(documents[candidateDetailId] ?? []).length ? (documents[candidateDetailId] ?? []).map(doc => <div key={doc.documentId} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-sm"><span>{doc.title || doc.fileName} · {doc.documentType} · الإصدار {doc.versionNumber}{doc.isCurrent ? ' · حالي' : ''}</span><button className="text-brand underline" onClick={() => void downloadDocument(row.requisition.id,candidateDetailId,doc.documentId)}>تنزيل</button></div>) : <p className="text-sm text-muted">لا توجد مستندات مسجلة لهذا المرشح.</p>}</section>
              <section className="space-y-2 rounded-xl border border-line p-3"><h3 className="font-semibold">سجل مراحل الطلب</h3>{(stageHistory[candidateDetailId] ?? []).length ? (stageHistory[candidateDetailId] ?? []).map(item => <div key={item.id} className="border-b border-line py-2 text-sm"><strong>{applicationStatusLabel(item.applicationStatus)}</strong><span className="ms-2 text-muted">{dateLabel(item.changedAt)}</span>{(item.changeReason || item.notes) && <p className="text-muted">{item.changeReason || item.notes}</p>}</div>) : <p className="text-sm text-muted">لا يوجد سجل مراحل معاد من API.</p>}</section>
            </div>
            <div className="space-y-3"><h3 className="font-semibold">المقابلات والتقييم</h3>{candidateInterviews.length ? candidateInterviews.map(({ interview }) => <div key={interview.id} className="space-y-3 rounded-xl border border-line p-3"><p className="text-sm">{dateLabel(interview.scheduledStart)} · <Badge status={interview.status}/> · النتيجة: {interview.result || '—'}</p>{interview.status === 'COMPLETED' && <CandidateEvaluationPanel key={`${interview.id}-${evaluationResults[interview.id]?.id ?? 'new'}`} application={row.application} interview={interview} template={assignedTemplate} evaluation={evaluationResults[interview.id]} onSaved={evaluation => setEvaluationResults(previous => ({ ...previous, [interview.id]: evaluation }))}/>}</div>) : <p className="text-sm text-muted">لا توجد مقابلات مسجلة لهذا المرشح.</p>}</div>
            <p className="text-xs text-muted">يمكن تقييم مقابلة مكتملة وفق نموذج الشاغر. يجب أن يكون المقيم عضوًا في لجنة المقابلة؛ لا يتوفر API لإسناد أعضاء اللجنة أو قراءة التقييمات السابقة بعد إعادة التحميل.</p>
          </section>
        })()}
        <section className={`${panel} space-y-3 p-4`}>
          <div><h2 className="text-lg font-bold">نتائج التقييم في هذه الجلسة</h2><p className="text-sm text-muted">الترتيب حسب الدرجة المعادة من Backend؛ التوصية لا تغيّر حالة الطلب ولا تعتمد العرض تلقائيًا.</p></div>
          {evaluationResultRows.length ? <Table headers={['المرشح','الشاغر','المقابلة','الدرجة الموزونة','التوصية','حالة التقييم']} rows={evaluationResultRows}/> : <p className="text-sm text-muted">لا توجد تقييمات أُنشئت في هذه الجلسة. لا يوفر Backend نقطة قراءة لقائمة التقييمات السابقة.</p>}
        </section>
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
        <p className="text-xs text-muted">يدعم Backend الجدولة والإكمال. لا يتوفر في العقود الحالية إجراء لإسناد أعضاء لجنة المقابلة؛ ويشترط Backend عضوية المقيم في اللجنة عند إنشاء التقييم.</p>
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
          {createdOffer.status === 'ACCEPTED' && <button className={primary} onClick={() => go('/employee-creation-requests')}>متابعة إلى طلب إنشاء الموظف</button>}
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
