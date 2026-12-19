import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { AuthSession } from '../../auth/session'
import { useAuth } from '../../auth/context'
import { backendPermissions, hasAnyDepartmentPermission } from '../../auth/permissions'
import { apiErrorMessage } from '../../api/client'
import type {
  AttendanceCorrectionResponse,
  AttendanceDayResponse,
  AttendanceEventResponse,
  LeaveAttachmentResponse,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveTypeResponse,
} from '../../api/contracts'
import { leaveAttendanceApi } from '../../api/service'
import { usePreferences } from '../../preferences'

type Props = {
  area: 'leave' | 'attendance'
  session: AuthSession
  onUnauthorized: () => void
}

type Tab = 'requests' | 'balances' | 'approvals' | 'days' | 'events'

function initialRange(): { from: string; to: string } {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - 30)
  return { from: toIsoDate(from), to: toIsoDate(to) }
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function paginate<T>(items: T[], page: number, pageSize = 10): T[] {
  return items.slice((page - 1) * pageSize, page * pageSize)
}

function EmptyState({ children }: { children: string }) {
  return <p className="dashboard-empty" role="status">{children}</p>
}

export function LeaveAttendancePage({ area, session, onUnauthorized }: Props) {
  const { currentUser } = useAuth()
  const { lang, t } = usePreferences()
  const ar = lang === 'ar'
  const leave = area === 'leave'
  const canLeaveView = hasAnyDepartmentPermission(currentUser, [backendPermissions.leaveView])
  const canLeaveManage = hasAnyDepartmentPermission(currentUser, [backendPermissions.leaveManage])
  const canLeaveApprove = hasAnyDepartmentPermission(currentUser, [backendPermissions.leaveApprove])
  const canAttendanceView = hasAnyDepartmentPermission(currentUser, [backendPermissions.attendanceView])
  const canAttendanceManage = hasAnyDepartmentPermission(currentUser, [backendPermissions.attendanceManage])
  const canAttendanceApprove = hasAnyDepartmentPermission(currentUser, [backendPermissions.attendanceApprove])
  const canApprove = leave ? canLeaveApprove : canAttendanceApprove

  const [tab, setTab] = useState<Tab>(leave
    ? canLeaveView ? 'requests' : canLeaveApprove ? 'approvals' : 'requests'
    : canAttendanceView ? 'days' : 'approvals')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [range, setRange] = useState(initialRange)

  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([])
  const [balances, setBalances] = useState<LeaveBalanceResponse[]>([])
  const [requests, setRequests] = useState<LeaveRequestResponse[]>([])
  const [leaveApprovals, setLeaveApprovals] = useState<LeaveRequestResponse[]>([])
  const [draftRequest, setDraftRequest] = useState<LeaveRequestResponse | null>(null)
  const [draftReadyToSubmit, setDraftReadyToSubmit] = useState(false)
  const [attachmentsFor, setAttachmentsFor] = useState<number | null>(null)
  const [attachments, setAttachments] = useState<LeaveAttachmentResponse[]>([])
  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [requestReason, setRequestReason] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [documentPurpose, setDocumentPurpose] = useState('')
  const [attachmentTitle, setAttachmentTitle] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [attendanceDays, setAttendanceDays] = useState<AttendanceDayResponse[]>([])
  const [attendanceEvents, setAttendanceEvents] = useState<AttendanceEventResponse[]>([])
  const [attendanceApprovals, setAttendanceApprovals] = useState<AttendanceCorrectionResponse[]>([])
  const [eventType, setEventType] = useState('1')
  const [occurredAt, setOccurredAt] = useState('')
  const [sourceReference, setSourceReference] = useState('')
  const [activeSearch, setActiveSearch] = useState('')
  const [activePage, setActivePage] = useState(1)
  const submitting = useRef(false)

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    if (leave) {
      setLeaveTypes([])
      setBalances([])
      setRequests([])
      setLeaveApprovals([])
    } else {
      setAttendanceDays([])
      setAttendanceEvents([])
      setAttendanceApprovals([])
    }
    const jobs: Promise<void>[] = []
    const fail = (failure: unknown) => {
      if (!signal?.aborted) setError(apiErrorMessage(failure, t))
    }

    if (leave) {
      if (canLeaveView || canLeaveManage) {
        jobs.push(
          leaveAttendanceApi.listLeaveTypes(session, onUnauthorized, signal).then(setLeaveTypes).catch(fail),
        )
      }
      if (canLeaveView) {
        jobs.push(
          leaveAttendanceApi.listLeaveBalances(session, onUnauthorized, signal).then(setBalances).catch(fail),
          leaveAttendanceApi.listLeaveRequests(session, onUnauthorized, signal).then(setRequests).catch(fail),
        )
      }
      if (canLeaveApprove) {
        jobs.push(
          leaveAttendanceApi.listLeaveApprovals(session, onUnauthorized, signal).then(setLeaveApprovals).catch(fail),
        )
      }
    } else {
      if (canAttendanceView) {
        jobs.push(
          leaveAttendanceApi.listAttendanceDays(session, range, onUnauthorized, signal).then(setAttendanceDays).catch(fail),
          leaveAttendanceApi.listAttendanceEvents(session, range, onUnauthorized, signal).then(setAttendanceEvents).catch(fail),
        )
      }
      if (canAttendanceApprove) {
        jobs.push(
          leaveAttendanceApi.listAttendanceApprovals(session, onUnauthorized, signal).then(setAttendanceApprovals).catch(fail),
        )
      }
    }
    await Promise.all(jobs)
    if (!signal?.aborted) setLoading(false)
  }, [canAttendanceApprove, canAttendanceView, canLeaveApprove, canLeaveManage, canLeaveView, leave, onUnauthorized, range, session, t])

  useEffect(() => {
    const controller = new AbortController()
    void loadData(controller.signal)
    return () => controller.abort()
  }, [loadData])

  const createRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting.current || saving) return
    const chosenType = leaveTypes.find((type) => String(type.leaveTypeId) === leaveTypeId)
    if (!chosenType?.leaveTypeId || !startDate || !endDate || endDate < startDate) {
      setError(ar ? 'اختر نوع إجازة وفترة صحيحة.' : 'Select a leave type and a valid date range.')
      return
    }
    if (chosenType.requiresAttachment && (!file || !documentPurpose.trim())) {
      setError(ar ? 'هذا النوع يتطلب مرفقًا وغرضًا موثقًا للمرفق.' : 'This leave type requires a file and its documented purpose.')
      return
    }
    submitting.current = true
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const created = await leaveAttendanceApi.createLeaveRequest(session, {
        leaveTypeId: chosenType.leaveTypeId,
        startDate,
        endDate,
        requestReason: requestReason.trim() || undefined,
      }, onUnauthorized)
      setDraftRequest(created)
      setDraftReadyToSubmit(Boolean(created.leaveRequestId && !file && !chosenType.requiresAttachment))
      if (file) {
        if (!documentPurpose.trim()) {
          setError(ar
            ? 'تم إنشاء المسودة؛ اكتب غرض المرفق ثم أعد رفعه.'
            : 'Draft created; enter the attachment purpose and retry the upload.')
        } else if (!created.leaveRequestId) {
          setError(ar
            ? 'أنشأ الخادم المسودة دون معرّف؛ تعذر رفع المرفق أو إرسال الطلب.'
            : 'The server created a draft without an id; upload and submission are unavailable.')
        } else {
          try {
            await leaveAttendanceApi.uploadLeaveAttachment(session, created.leaveRequestId, {
              file, documentPurpose: documentPurpose.trim(), title: attachmentTitle.trim() || undefined,
            }, onUnauthorized)
            setNotice(ar ? 'حُفظت المسودة والمرفق على الخادم.' : 'The draft and attachment were saved by the server.')
            setDraftReadyToSubmit(true)
            setFile(null)
            if (fileInputRef.current) fileInputRef.current.value = ''
          } catch (uploadError) {
            setError(`${ar ? 'حُفظت المسودة، لكن رفع المرفق فشل: ' : 'Draft saved, but attachment upload failed: '}${apiErrorMessage(uploadError, t)}`)
          }
        }
      } else {
        setNotice(ar ? 'حُفظت المسودة على الخادم.' : 'The draft was saved by the server.')
      }
      await loadData()
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const submitDraft = async () => {
    const id = draftRequest?.leaveRequestId
    if (!id || submitting.current || saving) return
    submitting.current = true
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await leaveAttendanceApi.submitLeaveRequest(session, id, onUnauthorized)
      setDraftRequest(null)
      setDraftReadyToSubmit(false)
      setNotice(ar ? 'أرسل الخادم طلب الإجازة بنجاح.' : 'The server accepted the leave request submission.')
      await loadData()
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const loadAttachments = async (requestId: number) => {
    setError(null)
    setAttachmentsFor(requestId)
    setAttachments([])
    try {
      setAttachments(await leaveAttendanceApi.listLeaveAttachments(session, requestId, onUnauthorized))
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    }
  }

  const downloadAttachment = async (requestId: number, attachment: LeaveAttachmentResponse) => {
    if (!attachment.attachmentId) return
    setError(null)
    try {
      const blob = await leaveAttendanceApi.downloadLeaveAttachment(session, requestId, attachment.attachmentId, onUnauthorized)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = attachment.fileName || `attachment-${attachment.attachmentId}`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    }
  }

  const uploadDraftAttachment = async () => {
    if (!draftRequest?.leaveRequestId || !file || !documentPurpose.trim() || submitting.current || saving) return
    submitting.current = true
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await leaveAttendanceApi.uploadLeaveAttachment(session, draftRequest.leaveRequestId, {
        file, documentPurpose: documentPurpose.trim(), title: attachmentTitle.trim() || undefined,
      }, onUnauthorized)
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setDraftReadyToSubmit(true)
      setNotice(ar ? 'رُفع المرفق وحُفظ على الخادم.' : 'The attachment was uploaded and saved by the server.')
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const recordEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitting.current || saving) return
    if (!occurredAt || ![1, 2, 3, 4].includes(Number(eventType))) {
      setError(ar ? 'أدخل وقتًا واختر قيمة نوع الحدث المسموحة.' : 'Enter a time and choose a documented event type value.')
      return
    }
    submitting.current = true
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await leaveAttendanceApi.recordAttendanceEvent(session, {
        eventType: Number(eventType),
        occurredAt: new Date(occurredAt).toISOString(),
        sourceReference: sourceReference.trim() || undefined,
      }, onUnauthorized)
      setNotice(ar ? 'سجّل الخادم حدث الحضور.' : 'The server recorded the attendance event.')
      setOccurredAt('')
      await loadData()
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setActiveSearch(search.trim().toLocaleLowerCase())
    setActivePage(1)
  }

  const filteredLeaveRequests = useMemo(() => requests.filter((request) =>
    `${request.leaveTypeName ?? ''} ${request.requestReason ?? ''} ${request.requestStatus ?? ''}`
      .toLocaleLowerCase().includes(activeSearch)), [activeSearch, requests])
  const filteredLeaveApprovals = useMemo(() => leaveApprovals.filter((request) =>
    `${request.leaveTypeName ?? ''} ${request.requestReason ?? ''} ${request.requestStatus ?? ''}`
      .toLocaleLowerCase().includes(activeSearch)), [activeSearch, leaveApprovals])
  const filteredDays = useMemo(() => attendanceDays.filter((day) =>
    `${day.workDate ?? ''} ${day.employeeName ?? ''} ${day.employeeNumber ?? ''} ${day.departmentName ?? ''} ${day.attendanceStatus ?? ''}`
      .toLocaleLowerCase().includes(activeSearch)), [activeSearch, attendanceDays])
  const filteredEvents = useMemo(() => attendanceEvents.filter((item) =>
    `${item.occurredAt ?? ''} ${item.eventType ?? ''} ${item.sourceReference ?? ''}`
      .toLocaleLowerCase().includes(activeSearch)), [activeSearch, attendanceEvents])
  const filteredAttendanceApprovals = useMemo(() => attendanceApprovals.filter((item) =>
    `${item.attendanceDayId ?? ''} ${item.correctionType ?? ''} ${item.reason ?? ''} ${item.correctionStatus ?? ''}`
      .toLocaleLowerCase().includes(activeSearch)), [activeSearch, attendanceApprovals])

  const tabs: Array<{ key: Tab; label: string; visible: boolean }> = leave
    ? [
        { key: 'requests', label: ar ? 'الطلبات' : 'Requests', visible: canLeaveView || canLeaveManage },
        { key: 'balances', label: ar ? 'الأرصدة' : 'Balances', visible: canLeaveView },
        { key: 'approvals', label: ar ? 'الموافقات' : 'Approvals', visible: canLeaveApprove },
      ]
    : [
        { key: 'days', label: ar ? 'ملخص الأيام' : 'Daily summary', visible: canAttendanceView },
        { key: 'events', label: ar ? 'الأحداث' : 'Events', visible: canAttendanceView || canAttendanceManage },
        { key: 'approvals', label: ar ? 'تصحيحات بانتظار المراجعة' : 'Correction approvals', visible: canAttendanceApprove },
      ]

  const pageItems: unknown[] = leave
    ? tab === 'approvals' ? filteredLeaveApprovals : filteredLeaveRequests
    : tab === 'days' ? filteredDays : tab === 'events' ? filteredEvents : filteredAttendanceApprovals
  const visibleItems = paginate(pageItems, activePage)
  const pageCount = Math.max(1, Math.ceil(pageItems.length / 10))
  const title = leave ? (ar ? 'الإجازات' : 'Leave') : (ar ? 'الحضور والانصراف' : 'Attendance')
  const heading = leave
    ? (ar ? 'إدارة الإجازات' : 'Leave management')
    : (ar ? 'إدارة الحضور والانصراف' : 'Attendance management')

  const changeTab = (next: Tab) => {
    setTab(next)
    setActivePage(1)
    setSearch('')
    setActiveSearch('')
    setError(null)
    setNotice(null)
  }

  return <div className="page hr-operations-page">
    <div className="page-header">
      <div>
        <div className="eyebrow">{title}</div>
        <h1>{heading}</h1>
        <p>{leave
          ? (ar ? 'البيانات والإجراءات هنا مرتبطة بعقود خدمة الإجازات.' : 'Data and actions are connected to the documented leave service.')
          : (ar ? 'البيانات والإجراءات هنا مرتبطة بعقود خدمة الحضور.' : 'Data and actions are connected to the documented attendance service.')}</p>
      </div>
      <button className="button button-ghost" type="button" onClick={() => void loadData()} disabled={loading || saving}>
        {ar ? 'تحديث' : 'Refresh'}
      </button>
    </div>

    <p className="dashboard-data-note">
      {ar
        ? 'عمليات القراءة تعرض استجابات الخادم فقط. الصلاحيات المعروضة لا تستبدل تحقق Backend من النطاق والملكية وتعيين سير العمل.'
        : 'Reads show server responses only. UI permissions do not replace Backend checks for scope, ownership, or workflow assignment.'}
    </p>
    {!leave && canAttendanceManage && <p className="dashboard-data-note">
      {ar
        ? 'تصحيح السجلات وإعادة الإرسال غير متاحين بعد: قيم أنواع التصحيح لا تحمل أسماءً موثقة، ولا يمكن استبعاد VOID_EVENT بأمان.'
        : 'Correction and resubmission actions are unavailable: correction type values lack documented names, so VOID_EVENT cannot be excluded safely.'}
    </p>}

    {tabs.filter(({ visible }) => visible).length > 1 && <div className="hr-operations-tabs" role="tablist" aria-label={title}>
      {tabs.filter(({ visible }) => visible).map(({ key, label }) => <button
        key={key}
        type="button"
        role="tab"
        aria-selected={tab === key}
        className={`button ${tab === key ? 'button-primary' : 'button-ghost'}`}
        onClick={() => changeTab(key)}
      >{label}</button>)}
    </div>}

    {error && <div className="form-error hr-operations-message" role="alert">{error}</div>}
    {notice && <div className="dashboard-data-note hr-operations-message" role="status">{notice}</div>}

    {leave && tab === 'requests' && <div className="hr-operations-grid">
      {canLeaveManage && <section className="surface hr-operations-card">
        <h2>{ar ? 'إنشاء طلب إجازة' : 'Create a leave request'}</h2>
        <form className="hr-operations-form" onSubmit={(event) => void createRequest(event)}>
          <label className="form-field"><span>{ar ? 'نوع الإجازة' : 'Leave type'}</span>
            <select value={leaveTypeId} onChange={(event) => setLeaveTypeId(event.target.value)} required>
              <option value="">{ar ? 'اختر النوع' : 'Select type'}</option>
              {leaveTypes.filter((type) => type.leaveTypeId !== undefined).map((type) => <option key={type.leaveTypeId} value={type.leaveTypeId}>
                {type.leaveName || type.leaveCode || `${ar ? 'نوع' : 'Type'} ${type.leaveTypeId}`}
                {type.requiresAttachment ? ` · ${ar ? 'يتطلب مرفقًا' : 'Attachment required'}` : ''}
              </option>)}
            </select>
          </label>
          <label className="form-field"><span>{ar ? 'تاريخ البداية' : 'Start date'}</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
          </label>
          <label className="form-field"><span>{ar ? 'تاريخ النهاية' : 'End date'}</span>
            <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} required />
          </label>
          <label className="form-field"><span>{ar ? 'سبب الطلب' : 'Request reason'}</span>
            <textarea maxLength={2000} value={requestReason} onChange={(event) => setRequestReason(event.target.value)} />
          </label>
          <label className="form-field"><span>{ar ? 'المرفق (اختياري ما لم يطلبه النوع)' : 'Attachment (optional unless required by type)'}</span>
            <input ref={fileInputRef} type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          {file && <>
            <label className="form-field"><span>{ar ? 'غرض المرفق كما يقبله Backend' : 'Attachment purpose as accepted by Backend'}</span>
              <input maxLength={100} value={documentPurpose} onChange={(event) => setDocumentPurpose(event.target.value)} required />
            </label>
            <label className="form-field"><span>{ar ? 'عنوان المرفق (اختياري)' : 'Attachment title (optional)'}</span>
              <input maxLength={200} value={attachmentTitle} onChange={(event) => setAttachmentTitle(event.target.value)} />
            </label>
          </>}
          <button className="button button-primary" type="submit" disabled={saving || loading || leaveTypes.length === 0}>
            {saving ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : (ar ? 'حفظ المسودة' : 'Save draft')}
          </button>
        </form>
        {draftRequest?.leaveRequestId && <div className="hr-operations-draft">
          <p>{ar ? `المسودة رقم ${draftRequest.leaveRequestId} محفوظة على الخادم.` : `Draft ${draftRequest.leaveRequestId} is stored by the server.`}</p>
            {file && <button className="button button-ghost" type="button" disabled={saving || !documentPurpose.trim()} onClick={() => void uploadDraftAttachment()}>
              {ar ? 'إعادة محاولة رفع المرفق' : 'Retry attachment upload'}
            </button>}
          <button className="button button-primary" type="button" onClick={() => void submitDraft()} disabled={saving || !draftReadyToSubmit}>
            {ar ? 'إرسال الطلب' : 'Submit request'}
          </button>
        </div>}
      </section>}

      <section className="surface hr-operations-card">
        <h2>{ar ? 'طلبات الإجازة' : 'Leave requests'}</h2>
        {canLeaveView
          ?           <SearchForm
            ar={ar} loading={loading} search={search} setSearch={setSearch}
            applySearch={applySearch} placeholder={ar ? 'بحث بالنوع أو السبب أو رقم الحالة' : 'Search by type, reason, or status value'}
          />
          : <p className="dashboard-data-note">{ar ? 'عرض السجل يتطلب HR.LEAVE.VIEW.' : 'Listing requires HR.LEAVE.VIEW.'}</p>}
        {!canLeaveView ? null : loading
          ? <EmptyState>{ar ? 'جارٍ تحميل الطلبات…' : 'Loading requests…'}</EmptyState>
          : filteredLeaveRequests.length === 0
            ? <EmptyState>{ar ? 'لا توجد طلبات مطابقة.' : 'No matching leave requests.'}</EmptyState>
            : <LeaveRequestTable
              items={visibleItems as LeaveRequestResponse[]}
              ar={ar}
              canReadAttachments={canLeaveView || canLeaveApprove}
              onAttachments={(id) => void loadAttachments(id)}
              attachmentsFor={attachmentsFor}
              attachments={attachments}
              onDownload={(id, attachment) => void downloadAttachment(id, attachment)}
            />}
        {canLeaveView && <Pagination ar={ar} page={activePage} pageCount={pageCount} onChange={setActivePage} />}
      </section>
    </div>}

    {leave && tab === 'balances' && <section className="surface hr-operations-card">
      <h2>{ar ? 'أرصدة الإجازات' : 'Leave balances'}</h2>
      {loading ? <EmptyState>{ar ? 'جارٍ تحميل الأرصدة…' : 'Loading balances…'}</EmptyState>
        : balances.length === 0 ? <EmptyState>{ar ? 'لا توجد أرصدة في استجابة الخادم.' : 'The server returned no balances.'}</EmptyState>
          : <div className="table-wrap"><table className="data-table"><thead><tr>
            <th>{ar ? 'النوع' : 'Type'}</th><th>{ar ? 'الفترة' : 'Period'}</th>
            <th>{ar ? 'الممنوح' : 'Granted'}</th><th>{ar ? 'المستخدم' : 'Used'}</th><th>{ar ? 'المتاح' : 'Available'}</th>
          </tr></thead><tbody>{paginate(balances, activePage).map((balance, index) => <tr key={balance.leaveEntitlementId ?? index}>
            <td>{balance.leaveTypeName || '—'}</td><td>{balance.periodStart || '—'} – {balance.periodEnd || '—'}</td>
            <td>{balance.grantedDays ?? '—'}</td><td>{balance.usedDays ?? '—'}</td><td>{balance.availableDays ?? '—'}</td>
          </tr>)}</tbody></table></div>}
      <Pagination ar={ar} page={activePage} pageCount={Math.max(1, Math.ceil(balances.length / 10))} onChange={setActivePage} />
    </section>}

    {leave && tab === 'approvals' && <section className="surface hr-operations-card">
      <h2>{ar ? 'طلبات مسندة للموافقة' : 'Assigned leave approvals'}</h2>
      <p className="dashboard-data-note">{ar
        ? 'القرارات معطلة: OpenAPI الحالي يحدد decision كقيمة رقمية دون خريطة موثقة تربطها بالموافقة أو الرفض.'
        : 'Decisions are disabled: current OpenAPI defines decision as a number but does not map values to approve or reject.'}</p>
      {loading ? <EmptyState>{ar ? 'جارٍ تحميل الموافقات…' : 'Loading approvals…'}</EmptyState>
        : filteredLeaveApprovals.length === 0 ? <EmptyState>{ar ? 'لا توجد موافقات مسندة.' : 'No assigned approvals.'}</EmptyState>
          : <LeaveRequestTable items={paginate(filteredLeaveApprovals, activePage)} ar={ar} canReadAttachments={canLeaveApprove}
            onAttachments={(id) => void loadAttachments(id)} attachmentsFor={attachmentsFor} attachments={attachments}
            onDownload={(id, attachment) => void downloadAttachment(id, attachment)} />}
      <Pagination ar={ar} page={activePage} pageCount={Math.max(1, Math.ceil(filteredLeaveApprovals.length / 10))} onChange={setActivePage} />
    </section>}

    {!leave && tab !== 'approvals' && <div className="hr-operations-grid">
      {tab === 'events' && canAttendanceManage && <section className="surface hr-operations-card">
        <h2>{ar ? 'تسجيل حدث حضور' : 'Record attendance event'}</h2>
        <p className="dashboard-data-note">{ar
          ? 'Swagger ينشر القيم 1–4 لنوع الحدث دون أسماء؛ اختر القيمة المحددة في إعداد Backend، ولا تُفسَّر هنا كدخول أو خروج.'
          : 'Swagger publishes event-type values 1–4 without names. Choose the value configured by your Backend; this UI does not guess clock-in/out meanings.'}</p>
        <form className="hr-operations-form" onSubmit={(event) => void recordEvent(event)}>
          <label className="form-field"><span>{ar ? 'قيمة نوع الحدث (OpenAPI)' : 'Event type value (OpenAPI)'}</span>
            <select value={eventType} onChange={(event) => setEventType(event.target.value)}>
              {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="form-field"><span>{ar ? 'وقت الحدث' : 'Occurred at'}</span>
            <input type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} required />
          </label>
          <label className="form-field"><span>{ar ? 'مرجع المصدر (اختياري)' : 'Source reference (optional)'}</span>
            <input maxLength={200} value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} />
          </label>
          <button className="button button-primary" type="submit" disabled={saving}>{ar ? 'تسجيل الحدث' : 'Record event'}</button>
        </form>
      </section>}
      <section className="surface hr-operations-card">
        <h2>{tab === 'days' ? (ar ? 'ملخص الحضور اليومي' : 'Daily attendance summary') : (ar ? 'أحداث الحضور' : 'Attendance events')}</h2>
        <div className="hr-operations-date-range">
          <label className="form-field"><span>{ar ? 'من' : 'From'}</span><input type="date" value={range.from} max={range.to} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} /></label>
          <label className="form-field"><span>{ar ? 'إلى' : 'To'}</span><input type="date" value={range.to} min={range.from} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} /></label>
        </div>
        {canAttendanceView && <SearchForm ar={ar} loading={loading} search={search} setSearch={setSearch} applySearch={applySearch}
          placeholder={ar ? 'بحث في السجلات المعروضة' : 'Search loaded records'} />}
        {loading ? <EmptyState>{ar ? 'جارٍ تحميل السجلات…' : 'Loading records…'}</EmptyState>
          : !canAttendanceView ? <p className="dashboard-data-note">{ar ? 'عرض السجل يتطلب HR.ATTENDANCE.VIEW.' : 'Listing requires HR.ATTENDANCE.VIEW.'}</p>
          : tab === 'days'
            ? filteredDays.length === 0 ? <EmptyState>{ar ? 'لا توجد سجلات للفترة المحددة.' : 'No records for the selected range.'}</EmptyState>
              : <AttendanceDaysTable items={paginate(filteredDays, activePage)} ar={ar} />
            : filteredEvents.length === 0 ? <EmptyState>{ar ? 'لا توجد أحداث للفترة المحددة.' : 'No events for the selected range.'}</EmptyState>
              : <AttendanceEventsTable items={paginate(filteredEvents, activePage)} ar={ar} />}
        <Pagination ar={ar} page={activePage} pageCount={Math.max(1, Math.ceil((tab === 'days' ? filteredDays.length : filteredEvents.length) / 10))} onChange={setActivePage} />
      </section>
    </div>}

    {!leave && tab === 'approvals' && <section className="surface hr-operations-card">
      <h2>{ar ? 'تصحيحات الحضور المسندة' : 'Assigned attendance corrections'}</h2>
      <p className="dashboard-data-note">{ar
        ? 'الإجراءات معطلة: قيم نوع التصحيح والقرار رقمية بلا خريطة أسماء موثقة؛ لا يمكن ربطها بأمان بـ ADD_EVENT أو ADJUST_SUMMARY أو اعتماد/رفض.'
        : 'Actions are disabled: correction type and decision enums are numeric without documented name mappings, so ADD_EVENT/ADJUST_SUMMARY and approve/reject cannot be selected safely.'}</p>
      {loading ? <EmptyState>{ar ? 'جارٍ تحميل التصحيحات…' : 'Loading corrections…'}</EmptyState>
        : filteredAttendanceApprovals.length === 0 ? <EmptyState>{ar ? 'لا توجد تصحيحات مسندة.' : 'No assigned corrections.'}</EmptyState>
          : <AttendanceApprovalsTable items={paginate(filteredAttendanceApprovals, activePage)} ar={ar} />}
      <Pagination ar={ar} page={activePage} pageCount={Math.max(1, Math.ceil(filteredAttendanceApprovals.length / 10))} onChange={setActivePage} />
    </section>}
  </div>
}

function SearchForm({ ar, loading, search, setSearch, applySearch, placeholder }: {
  ar: boolean
  loading: boolean
  search: string
  setSearch: (value: string) => void
  applySearch: (event: FormEvent<HTMLFormElement>) => void
  placeholder: string
}) {
  return <form className="toolbar employee-search-toolbar" onSubmit={applySearch}>
    <label className="search-field"><span className="sr-only">{placeholder}</span>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={placeholder} maxLength={200} />
    </label>
    <button className="button button-primary" type="submit" disabled={loading}>{ar ? 'بحث' : 'Search'}</button>
  </form>
}

function Pagination({ ar, page, pageCount, onChange }: { ar: boolean; page: number; pageCount: number; onChange: (page: number) => void }) {
  return <div className="hr-operations-pagination">
    <button className="button button-ghost" type="button" onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1}>
      {ar ? 'السابق' : 'Previous'}
    </button>
    <span>{ar ? `صفحة ${page} من ${pageCount}` : `Page ${page} of ${pageCount}`}</span>
    <button className="button button-ghost" type="button" onClick={() => onChange(Math.min(pageCount, page + 1))} disabled={page >= pageCount}>
      {ar ? 'التالي' : 'Next'}
    </button>
  </div>
}

function LeaveRequestTable({
  items, ar, canReadAttachments, onAttachments, attachmentsFor, attachments, onDownload,
}: {
  items: LeaveRequestResponse[]
  ar: boolean
  canReadAttachments: boolean
  onAttachments: (id: number) => void
  attachmentsFor: number | null
  attachments: LeaveAttachmentResponse[]
  onDownload: (requestId: number, attachment: LeaveAttachmentResponse) => void
}) {
  return <div className="table-wrap"><table className="data-table"><thead><tr>
    <th>{ar ? 'الطلب' : 'Request'}</th><th>{ar ? 'الفترة' : 'Dates'}</th><th>{ar ? 'الأيام' : 'Days'}</th>
    <th>{ar ? 'الحالة كما أعادها الخادم' : 'Backend status value'}</th><th>{ar ? 'الإجراء' : 'Action'}</th>
  </tr></thead><tbody>{items.map((item, index) => <tr key={item.leaveRequestId ?? index}>
    <td>{item.leaveTypeName || item.leaveTypeId || '—'}{item.requestReason ? <small className="hr-operations-subtext">{item.requestReason}</small> : null}</td>
    <td>{item.startDate || '—'} – {item.endDate || '—'}</td><td>{item.requestedDays ?? '—'}</td>
    <td>{item.requestStatus === undefined ? '—' : `#${item.requestStatus}`}</td>
    <td>{canReadAttachments && item.leaveRequestId
      ? <button className="button button-ghost" type="button" onClick={() => onAttachments(item.leaveRequestId!)}>{ar ? 'المرفقات' : 'Attachments'}</button>
      : '—'}</td>
  </tr>)}</tbody></table>
    {attachmentsFor && <section className="hr-operations-attachments">
      <h3>{ar ? `مرفقات الطلب ${attachmentsFor}` : `Attachments for request ${attachmentsFor}`}</h3>
      {attachments.length === 0 ? <p>{ar ? 'لا توجد مرفقات ظاهرة أو لا يتيح الخادم عرضها.' : 'No attachments returned, or the server denied access.'}</p>
        : <ul>{attachments.map((item, index) => <li key={item.attachmentId ?? index}>
          <span>{item.fileName || item.documentPurpose || '—'}</span>
          {item.attachmentId && <button className="button button-ghost" type="button" onClick={() => onDownload(attachmentsFor, item)}>{ar ? 'تنزيل' : 'Download'}</button>}
        </li>)}</ul>}
    </section>}
  </div>
}

function AttendanceDaysTable({ items, ar }: { items: AttendanceDayResponse[]; ar: boolean }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr>
    <th>{ar ? 'التاريخ' : 'Date'}</th><th>{ar ? 'الموظف' : 'Employee'}</th><th>{ar ? 'أول دخول' : 'First in'}</th>
    <th>{ar ? 'آخر خروج' : 'Last out'}</th><th>{ar ? 'دقائق العمل' : 'Worked minutes'}</th>
    <th>{ar ? 'الحالة' : 'Status'}</th><th>{ar ? 'التصحيحات' : 'Corrections'}</th>
  </tr></thead><tbody>{items.map((item, index) => <tr key={item.attendanceDayId ?? index}>
    <td>{item.workDate || '—'}</td><td>{item.employeeName || item.employeeNumber || item.employeeId || '—'}</td>
    <td>{item.firstClockIn || '—'}</td><td>{item.lastClockOut || '—'}</td><td>{item.workedMinutes ?? '—'}</td><td>{item.attendanceStatus || '—'}</td>
    <td>{item.corrections?.length
      ? item.corrections.map((correction, correctionIndex) => <small className="hr-operations-subtext" key={correction.attendanceCorrectionId ?? correctionIndex}>
        {correction.attendanceCorrectionId ?? '—'} · {ar ? 'نوع' : 'Type'} #{correction.correctionType ?? '—'} · {ar ? 'حالة' : 'Status'} #{correction.correctionStatus ?? '—'}
        {correction.reason ? ` · ${correction.reason}` : ''}
      </small>)
      : '—'}</td>
  </tr>)}</tbody></table></div>
}

function AttendanceEventsTable({ items, ar }: { items: AttendanceEventResponse[]; ar: boolean }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr>
    <th>{ar ? 'الحدث' : 'Event'}</th><th>{ar ? 'القيمة المنشورة للنوع' : 'Published type value'}</th>
    <th>{ar ? 'وقت الحدث' : 'Occurred at'}</th><th>{ar ? 'المصدر' : 'Source'}</th>
  </tr></thead><tbody>{items.map((item, index) => <tr key={item.attendanceEventId ?? index}>
    <td>{item.attendanceEventId ?? '—'}</td><td>{item.eventType === undefined ? '—' : `#${item.eventType}`}</td>
    <td>{item.occurredAt || '—'}</td><td>{item.sourceReference || '—'}</td>
  </tr>)}</tbody></table></div>
}

function AttendanceApprovalsTable({ items, ar }: { items: AttendanceCorrectionResponse[]; ar: boolean }) {
  return <div className="table-wrap"><table className="data-table"><thead><tr>
    <th>{ar ? 'التصحيح' : 'Correction'}</th><th>{ar ? 'اليوم' : 'Day'}</th>
    <th>{ar ? 'قيمة النوع' : 'Type value'}</th><th>{ar ? 'الحالة' : 'Status value'}</th>
    <th>{ar ? 'السبب' : 'Reason'}</th>
  </tr></thead><tbody>{items.map((item, index) => <tr key={item.attendanceCorrectionId ?? index}>
    <td>{item.attendanceCorrectionId ?? '—'}</td><td>{item.attendanceDayId ?? '—'}</td>
    <td>{item.correctionType === undefined ? '—' : `#${item.correctionType}`}</td>
    <td>{item.correctionStatus === undefined ? '—' : `#${item.correctionStatus}`}</td><td>{item.reason || '—'}</td>
  </tr>)}</tbody></table></div>
}
