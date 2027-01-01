import { useEffect, useState, type FormEvent } from 'react'
import { careersApi } from '@/api/services/recruitment.ts'
import type { CandidatePortalDocument, CandidatePortalReceipt, CandidatePortalTracking, Vacancy } from '@/api/types/recruitment.ts'
import { Badge, BusyMark, EmptyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'

type View = 'list' | 'detail' | 'apply' | 'track' | 'receipt'
type PendingUpload = { file: File; documentType: string }

const pageSize = 9
const acceptedFileTypes = '.pdf,.doc,.docx,.png,.jpg,.jpeg'
const documentTypes = [
  ['COVER_LETTER', 'خطاب تقديم'],
  ['CERTIFICATE', 'شهادة'],
  ['ID_DOCUMENT', 'وثيقة هوية'],
  ['OTHER', 'مستند آخر'],
]
const applicationStatuses: Record<string, string> = {
  RECEIVED: 'تم استلام الطلب',
  SCREENING: 'قيد الفرز',
  INTERVIEW: 'قيد المقابلة',
  OFFERED: 'تم إرسال العرض الوظيفي',
  OFFER_ACCEPTED: 'تم قبول العرض الوظيفي',
  REJECTED: 'غير مرشح',
  WITHDRAWN: 'تم سحب الطلب',
}

function dateLabel(value?: string | null) {
  if (!value) return 'غير محدد'
  const date = new Date(`${value.slice(0, 10)}T12:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(date)
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'تعذّر إتمام العملية. حاول مرة أخرى.'
}

function statusLabel(status: string) {
  return applicationStatuses[status.toUpperCase()] ?? status
}

function VacancyDetails({ vacancy }: { vacancy: Vacancy }) {
  const items: Array<[string, string]> = [
    ['الإدارة', vacancy.departmentName],
    ['نوع التوظيف', vacancy.employmentTypeName || 'غير محدد'],
    ['عدد الشواغر', String(vacancy.vacancyCount)],
    ['المؤهل المطلوب', vacancy.requiredQualification || vacancy.requiredQualifications || 'غير محدد'],
    ['الخبرة', vacancy.minimumExperienceYears == null ? 'غير محددة' : `${vacancy.minimumExperienceYears} سنة`],
    ['طبيعة الدوام', vacancy.workNature || 'غير محددة'],
    ['نمط العمل', vacancy.workPattern || 'غير محدد'],
    ['موعد الحاجة', dateLabel(vacancy.targetStartDate)],
  ]
  return <>
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map(([label, value]) => <div key={label} className="rounded-xl bg-canvas px-4 py-3">
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="mt-1 font-semibold wrap-anywhere">{value}</dd>
      </div>)}
    </dl>
    {([
      ['الوصف الوظيفي', vacancy.jobDescription],
      ['المهارات المطلوبة', vacancy.requiredSkills],
      ['المهام والمسؤوليات', vacancy.responsibilities],
      ['الشهادات المطلوبة', vacancy.requiredCertificates],
    ] as Array<[string, string | null | undefined]>).map(([title, value]) => value && <section key={title} className="space-y-2">
      <h3 className="font-bold">{title}</h3>
      <p className="rounded-xl bg-canvas p-4 leading-7 whitespace-pre-line">{value}</p>
    </section>)}
  </>
}

export default function PublicCareersPortal({ go }: { go: (path: string) => void }) {
  const [view, setView] = useState<View>('list')
  const [vacancies, setVacancies] = useState<Vacancy[]>([])
  const [selected, setSelected] = useState<Vacancy>()
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [loadingVacancy, setLoadingVacancy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [cv, setCv] = useState<File>()
  const [additionalFile, setAdditionalFile] = useState<File>()
  const [additionalType, setAdditionalType] = useState('CERTIFICATE')
  const [uploads, setUploads] = useState<PendingUpload[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadedDocuments, setUploadedDocuments] = useState<CandidatePortalDocument[]>([])
  const [receipt, setReceipt] = useState<CandidatePortalReceipt>()
  const [trackingReference, setTrackingReference] = useState('')
  const [trackingToken, setTrackingToken] = useState('')
  const [tracking, setTracking] = useState<CandidatePortalTracking>()
  const [trackingError, setTrackingError] = useState('')
  const [trackingBusy, setTrackingBusy] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    void careersApi.listVacancies(search, page, pageSize).then(result => {
      if (!active) return
      setVacancies(result.items)
      setTotalPages(result.totalPages)
    }).catch(error => {
      if (active) setLoadError(errorMessage(error))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [search, page, refresh])

  async function openVacancy(id: number) {
    setLoadingVacancy(true)
    setLoadError('')
    try {
      setSelected(await careersApi.getVacancy(id))
      setView('detail')
    } catch (error) {
      setLoadError(errorMessage(error))
    } finally {
      setLoadingVacancy(false)
    }
  }

  function addAdditionalFile() {
    if (!additionalFile) return
    setUploads(current => [...current, { file: additionalFile, documentType: additionalType }])
    setAdditionalFile(undefined)
  }

  async function uploadDocuments(access: CandidatePortalReceipt, pending: PendingUpload[]) {
    setUploading(true)
    setUploadError('')
    const failed: PendingUpload[] = []
    for (const item of pending) {
      try {
        const document = await careersApi.uploadDocument(access.reference, access.accessToken, item.file, item.documentType)
        setUploadedDocuments(current => [...current, document])
      } catch (error) {
        failed.push(item)
        setUploadError(current => `${current}${current ? '\n' : ''}${item.file.name}: ${errorMessage(error)}`)
      }
    }
    setUploads(failed)
    setUploading(false)
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !cv || submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const access = await careersApi.submitApplication(selected.id, { fullName, email })
      const allUploads = [{ file: cv, documentType: 'CV' }, ...uploads]
      setReceipt(access)
      setTrackingReference(access.reference)
      setTrackingToken(access.accessToken)
      setUploads(allUploads)
      setView('receipt')
      await uploadDocuments(access, allUploads)
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  async function retryUploads() {
    if (!receipt || uploading || uploads.length === 0) return
    await uploadDocuments(receipt, uploads)
  }

  async function trackApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTrackingBusy(true)
    setTrackingError('')
    setTracking(undefined)
    try {
      setTracking(await careersApi.trackApplication(trackingReference.trim(), trackingToken.trim()))
    } catch (error) {
      setTrackingError(errorMessage(error))
    } finally {
      setTrackingBusy(false)
    }
  }

  function searchVacancies(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  function startApplication() {
    setFullName('')
    setEmail('')
    setCv(undefined)
    setAdditionalFile(undefined)
    setUploads([])
    setUploadedDocuments([])
    setUploadError('')
    setFormError('')
    setView('apply')
  }

  return <main dir="rtl" className="min-h-dvh bg-canvas px-3 py-4 text-ink sm:px-6 sm:py-7">
    <div className="mx-auto max-w-6xl space-y-6">
      <header className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6`}>
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-white"><Icon name="briefcase" size={23}/></span>
          <div><p dir="ltr" className="text-sm font-bold tracking-[.18em] text-brand">IOMSTO</p><h1 className="text-xl font-bold sm:text-2xl">بوابة الوظائف</h1></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={secondary} onClick={() => { setView('list'); go('/careers') }}>الشواغر المتاحة</button>
          <button className={secondary} onClick={() => { setTracking(undefined); setTrackingError(''); setView('track') }}>متابعة طلب</button>
          <button className={primary} onClick={() => go('/login')}>دخول الموظفين</button>
        </div>
      </header>

      {view === 'list' && <>
        <Heading title="الفرص الوظيفية" desc="استعرض الوظائف المنشورة والمتاحة للتقديم لدى IOMSTO."/>
        <form onSubmit={searchVacancies} className={`${panel} grid gap-3 p-4 sm:grid-cols-[1fr_auto]`}>
          <label className="sr-only" htmlFor="career-search">ابحث عن وظيفة أو إدارة</label>
          <input id="career-search" className={field} value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="المسمى الوظيفي أو الإدارة"/>
          <button className={primary} disabled={loading}><Icon name="search" size={17}/>بحث</button>
        </form>
        {loadError && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-4 text-danger">{loadError}<button className={`${secondary} me-2`} onClick={() => setRefresh(value => value + 1)}>إعادة المحاولة</button></div>}
        {loading ? <p role="status" aria-busy="true" className="flex items-center gap-2 text-muted"><BusyMark/> جارٍ تحميل الشواغر المنشورة…</p>
          : vacancies.length === 0 ? <div className={`${panel} grid justify-items-center gap-3 p-8 text-center`}><EmptyMark/><p className="font-semibold">لا توجد شواغر متاحة بهذه المعايير حاليًا.</p></div>
            : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{vacancies.map(vacancy => <article key={vacancy.id} className={`${panel} flex min-w-0 flex-col gap-4 p-5`}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-bold wrap-anywhere">{vacancy.jobTitle}</h2><p className="mt-1 text-sm text-muted">{vacancy.departmentName}</p></div><Badge status="متاح للتقديم"/></div>
              <div className="grid gap-2 text-sm text-muted"><p>نوع التوظيف: <strong className="text-ink">{vacancy.employmentTypeName || 'غير محدد'}</strong></p><p>عدد الشواغر: <strong className="text-ink">{vacancy.vacancyCount}</strong></p><p>موعد الحاجة: <strong className="text-ink">{dateLabel(vacancy.targetStartDate)}</strong></p></div>
              <button className={`${secondary} mt-auto`} disabled={loadingVacancy} onClick={() => void openVacancy(vacancy.id)}>{loadingVacancy ? <BusyMark/> : <Icon name="file" size={16}/>}تفاصيل الوظيفة</button>
            </article>)}</div>}
        {!loading && totalPages > 1 && <nav aria-label="صفحات الشواغر" className="flex items-center justify-center gap-3">
          <button className={secondary} disabled={page <= 1} onClick={() => setPage(value => value - 1)}>السابق</button>
          <span className="text-sm text-muted">صفحة {page} من {totalPages}</span>
          <button className={secondary} disabled={page >= totalPages} onClick={() => setPage(value => value + 1)}>التالي</button>
        </nav>}
      </>}

      {view === 'detail' && selected && <section className={`${panel} space-y-5 p-5 sm:p-7`}>
        <Heading title={selected.jobTitle} desc={`${selected.departmentName} · ${selected.employmentTypeName || 'نوع التوظيف غير محدد'}`} action={<button className={secondary} onClick={() => setView('list')}>العودة للشواغر</button>}/>
        <VacancyDetails vacancy={selected}/>
        <div className="flex flex-wrap gap-2"><button className={primary} onClick={startApplication}>التقديم على الوظيفة</button><button className={secondary} onClick={() => setView('list')}>إلغاء</button></div>
      </section>}

      {view === 'apply' && selected && <section className={`${panel} space-y-5 p-5 sm:p-7`}>
        <Heading title="التقديم على الوظيفة" desc={selected.jobTitle} action={<button className={secondary} onClick={() => setView('detail')}>العودة للتفاصيل</button>}/>
        <form onSubmit={event => void submitApplication(event)} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5"><span className="font-semibold">الاسم الكامل</span><input className={field} required maxLength={200} autoComplete="name" value={fullName} onChange={event => setFullName(event.target.value)}/></label>
          <label className="space-y-1.5"><span className="font-semibold">البريد الإلكتروني</span><input className={field} required type="email" maxLength={200} autoComplete="email" dir="ltr" value={email} onChange={event => setEmail(event.target.value)}/></label>
          <label className="space-y-1.5 sm:col-span-2"><span className="font-semibold">السيرة الذاتية <span className="text-danger">*</span></span><input className={`${field} py-2`} required type="file" accept={acceptedFileTypes} onChange={event => setCv(event.target.files?.[0])}/><span className="block text-sm text-muted">PDF أو Word أو صورة، بحد أقصى 5 MB. يتحقق الخادم من نوع الملف ومحتواه ويفحصه أمنيًا.</span></label>
          <div className="space-y-3 rounded-xl bg-canvas p-4 sm:col-span-2">
            <h2 className="font-bold">مستندات إضافية (اختياري)</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]">
              <label className="space-y-1.5"><span className="font-semibold">نوع المستند</span><select className={field} value={additionalType} onChange={event => setAdditionalType(event.target.value)}>{documentTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="space-y-1.5"><span className="font-semibold">الملف</span><input className={`${field} py-2`} type="file" accept={acceptedFileTypes} onChange={event => setAdditionalFile(event.target.files?.[0])}/></label>
              <button type="button" className={`${secondary} self-end`} disabled={!additionalFile} onClick={addAdditionalFile}><Icon name="plus" size={16}/>إضافة</button>
            </div>
            {uploads.length > 0 && <ul className="space-y-2">{uploads.map((item, index) => <li key={`${item.file.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3 text-sm"><span>{item.file.name} · {documentTypes.find(([value]) => value === item.documentType)?.[1]}</span><button type="button" className="text-danger underline" onClick={() => setUploads(current => current.filter((_, itemIndex) => itemIndex !== index))}>إزالة</button></li>)}</ul>}
          </div>
          {formError && <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft p-3 text-danger sm:col-span-2">{formError}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2"><button className={primary} disabled={submitting}>{submitting && <BusyMark/>}{submitting ? 'جارٍ إرسال الطلب…' : 'إرسال الطلب'}</button><button type="button" className={secondary} disabled={submitting} onClick={() => setView('detail')}>إلغاء</button></div>
        </form>
        <p className="text-sm text-muted">بإرسال الطلب، يوافق المتقدم على استخدام بياناته ومستنداته لأغراض التوظيف فقط.</p>
      </section>}

      {view === 'receipt' && receipt && <section className={`${panel} space-y-5 p-5 sm:p-7`}>
        <Heading title="تم تسجيل طلبك" desc={`الوظيفة: ${selected?.jobTitle || '—'}`} action={<button className={secondary} onClick={() => { setView('list'); setSelected(undefined) }}>العودة للشواغر</button>}/>
        <div role="status" className="rounded-xl border border-success/25 bg-success-soft p-4"><p className="font-bold">رقمك المرجعي: <bdi dir="ltr">{receipt.reference}</bdi></p><p className="mt-1">احتفظ بالرمز السري أدناه لمتابعة الطلب أو رفع مستند لاحقًا. لن يظهر هذا الرمز مرة أخرى.</p></div>
        <div className="rounded-xl border border-warning/30 bg-warning-soft p-4"><p className="font-semibold">رمز المتابعة الخاص</p><code dir="ltr" className="mt-2 block break-all rounded-lg bg-surface p-3 font-mono text-sm select-all">{receipt.accessToken}</code><p className="mt-2 text-sm">صالح حتى {dateLabel(receipt.accessTokenExpiresAt)}. لا تشاركه مع الآخرين.</p></div>
        {uploadError && <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft p-3 text-danger whitespace-pre-line">{uploadError}</p>}
        {uploading && <p role="status" aria-busy="true" className="flex items-center gap-2 text-muted"><BusyMark/> جارٍ رفع المستندات وفحصها…</p>}
        {!uploading && uploads.length > 0 && <button className={primary} onClick={() => void retryUploads()}>إعادة محاولة رفع المستندات المتبقية</button>}
        {!uploading && uploads.length === 0 && <p className="text-sm text-success">تم رفع المستندات المحددة بنجاح.</p>}
        {uploadedDocuments.length > 0 && <div className="space-y-2"><h2 className="font-bold">المستندات المستلمة</h2><ul className="space-y-2">{uploadedDocuments.map(document => <li key={document.documentId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas p-3"><span>{document.fileName} · {document.documentType}</span><Badge status={document.status}/></li>)}</ul></div>}
        <button className={secondary} onClick={() => setView('track')}>متابعة حالة الطلب</button>
      </section>}

      {view === 'track' && <section className={`${panel} space-y-5 p-5 sm:p-7`}>
        <Heading title="متابعة طلب التوظيف" desc="أدخل الرقم المرجعي ورمز المتابعة السري. لا نعرض بياناتك الشخصية في صفحة المتابعة." action={<button className={secondary} onClick={() => setView('list')}>العودة للشواغر</button>}/>
        <form onSubmit={event => void trackApplication(event)} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5"><span className="font-semibold">الرقم المرجعي</span><input className={field} required maxLength={40} dir="ltr" autoCapitalize="characters" value={trackingReference} onChange={event => setTrackingReference(event.target.value)}/></label>
          <label className="space-y-1.5"><span className="font-semibold">رمز المتابعة السري</span><input className={field} required minLength={32} maxLength={100} dir="ltr" autoComplete="off" value={trackingToken} onChange={event => setTrackingToken(event.target.value)}/></label>
          <button className={primary} disabled={trackingBusy}>{trackingBusy && <BusyMark/>}{trackingBusy ? 'جارٍ التحقق…' : 'عرض حالة الطلب'}</button>
        </form>
        {trackingError && <p role="alert" className="rounded-lg border border-danger/25 bg-danger-soft p-3 text-danger">{trackingError}</p>}
        {tracking && <div className="space-y-4 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">{tracking.jobTitle}</h2><p className="mt-1 text-sm text-muted">الرقم المرجعي: <bdi dir="ltr">{tracking.reference}</bdi></p></div><Badge status={statusLabel(tracking.status)}/></div>
          <p className="text-sm text-muted">تاريخ التقديم: {dateLabel(tracking.appliedAt)}</p>
          <ol className="space-y-3">{tracking.stages.map((stage, index) => <li key={`${stage.changedAt}-${index}`} className="flex gap-3 rounded-xl bg-canvas p-3"><span className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-wash text-brand"><Icon name="check" size={15}/></span><div><p className="font-semibold">{statusLabel(stage.status)}</p><p className="mt-1 text-sm text-muted">{dateLabel(stage.changedAt)}</p></div></li>)}</ol>
        </div>}
      </section>}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-4 text-sm text-muted"><span>تُستخدم بيانات المتقدمين لأغراض التوظيف ومعالجتها وفق سياسات المؤسسة.</span><bdi dir="ltr" className="font-bold tracking-widest text-brand">IOMSTO</bdi></footer>
    </div>
  </main>
}
