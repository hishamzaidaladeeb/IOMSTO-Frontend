import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { backendPermissions, canApproveJobRequisition, hasAnyDepartmentPermission, hasDepartmentPermission, hasDepartmentRole } from '../../auth/permissions'
import type { CurrentUserDepartmentScope } from '../../auth/api'
import type { AuthSession } from '../../auth/session'
import { usePreferences } from '../../preferences'
import { apiErrorMessage as backendErrorMessage } from '../../api/client'
import type {
  ExecutiveJobRequisitionDecisionRequest,
  JobRequisitionFilters,
  JobRequisitionInput,
  JobRequisitionPage,
  JobRequisitionResponse,
} from '../../api/contracts'
import { recruitmentApi as backendApi } from '../../api/service'

type Props = {
  session: AuthSession
  onUnauthorized: () => void
}

type DraftFilters = {
  search: string
  status: string
  departmentId: string
  createdFrom: string
  createdTo: string
}

const initialFilters: DraftFilters = { search: '', status: '', departmentId: '', createdFrom: '', createdTo: '' }
const pageSizeOptions = [20, 50, 100]
const workflowStatusCards = [
  { title: 'recruitment.applications', detail: 'recruitment.applicationAuthorizationGap' },
  { title: 'recruitment.interviews', detail: 'recruitment.applicationAuthorizationGap' },
  { title: 'recruitment.offers', detail: 'recruitment.applicationAuthorizationGap' },
] as const
// Swagger models requisitionStatus as a plain string; no draft value is safe to match yet.
const requisitionDraftStatusValues: readonly string[] = []

function parseInteger(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : undefined
}

function toIsoDateTime(value: string): string | undefined {
  if (!value) return undefined
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString()
}

function dateLabel(value: string | null | undefined, lang: string): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(date)
}

export function JobRequisitionsPage({ session, onUnauthorized }: Props) {
  const { t, lang } = usePreferences()
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initialFilters)
  const [filters, setFilters] = useState<JobRequisitionFilters>({ page: 1, pageSize: 20 })
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState<JobRequisitionPage | null>(null)
  const [pendingItems, setPendingItems] = useState<JobRequisitionResponse[]>([])
  const [showPending, setShowPending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const savingRef = useRef(false)
  const canManage = hasAnyDepartmentPermission(currentUser, [backendPermissions.recruitmentManage])
  const canApprove = hasAnyDepartmentPermission(currentUser, [backendPermissions.hiringApprove])
  const managedDepartments = currentUser?.accessScope.departments.filter((department) =>
    department.departmentId !== undefined && department.permissions.includes(backendPermissions.recruitmentManage)) ?? []

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      if (showPending || (!canManage && canApprove)) {
        setPendingItems(await backendApi.listPendingJobRequisitions(session, onUnauthorized, signal))
        setPage(null)
      } else if (canManage) {
        const result = await backendApi.listJobRequisitions(session, filters, onUnauthorized, signal)
        setPage(result)
        setPendingItems([])
      } else {
        setError(t('auth.permissionDenied'))
      }
    } catch (requestError) {
      if (!signal?.aborted) setError(backendErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [canApprove, canManage, filters, onUnauthorized, session, showPending, t])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const departmentId = parseInteger(draft.departmentId)
    const createdFrom = toIsoDateTime(draft.createdFrom)
    const createdTo = toIsoDateTime(draft.createdTo)
    if ((draft.departmentId && (departmentId === undefined || departmentId < 1))
      || (draft.createdFrom && !createdFrom) || (draft.createdTo && !createdTo)) {
      setError(t('recruitment.invalidFilters'))
      return
    }
    setFilters({
      search: draft.search.trim() || undefined,
      status: draft.status.trim() || undefined,
      departmentId,
      createdFrom,
      createdTo,
      page: 1,
      pageSize,
    })
    setShowPending(false)
    setError(null)
  }

  const createRequisition = async (input: JobRequisitionInput) => {
    if (savingRef.current) return false
    if (input.departmentId === undefined) {
      setError(t('recruitment.departmentIdRequired'))
      return false
    }
    if (!hasDepartmentPermission(currentUser, backendPermissions.recruitmentManage, { departmentId: input.departmentId })) {
      setError(t('recruitment.departmentScopeDenied'))
      return false
    }
    savingRef.current = true
    setSaving(true)
    setError(null)
    try {
      const created = await backendApi.createJobRequisition(session, { ...input, departmentId: input.departmentId }, onUnauthorized)
      setEditorOpen(false)
      navigate(`/recruitment/${created.id}`)
      return true
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
      return false
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const showPendingQueue = showPending || (!canManage && canApprove)
  const items = showPendingQueue ? pendingItems : page?.items ?? []
  const currentPage = page?.page ?? filters.page ?? 1
  const totalPages = page?.totalPages ?? 1

  return <div className="page">
    <div className="page-header">
      <div><div className="eyebrow">{t('recruitment.eyebrow')}</div><h1>{t('recruitment.title')}</h1><p>{t('recruitment.description')}</p></div>
      {canManage && <div className="page-header-action"><button className="button button-primary" onClick={() => { setError(null); setEditorOpen(true) }}>{t('recruitment.create')}</button></div>}
    </div>
    <p className="dashboard-data-note">{t('recruitment.catalogsNote')}</p>
    {error && !editorOpen && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="auth-success" role="status">{notice}</div>}
    {canManage && <form className="toolbar recruitment-filters" onSubmit={applyFilters}>
      <label className="search-field recruitment-filter recruitment-filter-search"><span className="sr-only">{t('recruitment.search')}</span><input value={draft.search} onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))} placeholder={t('recruitment.search')} /></label>
      <label className="form-field recruitment-filter"><span>{t('recruitment.statusFilter')}</span><input value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} /></label>
      <label className="form-field recruitment-filter"><span>{t('recruitment.departmentId')}</span><select value={draft.departmentId} onChange={(event) => setDraft((current) => ({ ...current, departmentId: event.target.value }))}>
        <option value="">{t('recruitment.allManagedDepartments')}</option>
        {managedDepartments.map((department) => <option key={department.departmentId} value={department.departmentId}>
          {department.departmentName || department.departmentCode || department.departmentId}
        </option>)}
      </select></label>
      <label className="form-field recruitment-filter"><span>{t('recruitment.createdFrom')}</span><input type="datetime-local" value={draft.createdFrom} onChange={(event) => setDraft((current) => ({ ...current, createdFrom: event.target.value }))} /></label>
      <label className="form-field recruitment-filter"><span>{t('recruitment.createdTo')}</span><input type="datetime-local" value={draft.createdTo} onChange={(event) => setDraft((current) => ({ ...current, createdTo: event.target.value }))} /></label>
      <div className="toolbar-actions recruitment-filter-actions"><button type="submit" className="button button-primary" disabled={loading}>{t('recruitment.applyFilters')}</button>
        <button type="button" className="button button-ghost" disabled={loading} onClick={() => { setDraft(initialFilters); setFilters({ page: 1, pageSize }); setShowPending(false); setError(null) }}>{t('action.clearFilters')}</button>
        {canApprove && <button type="button" disabled={loading} className={`button ${showPending ? 'button-primary' : 'button-ghost'}`} onClick={() => { setShowPending((current) => !current); setError(null) }}>{t('recruitment.pending')}</button>}
      </div>
    </form>}
    {loading
      ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
      : error && items.length === 0
        ? <section className="surface placeholder-page"><p>{error}</p><button className="button button-ghost" onClick={() => void load()}>{t('common.retry')}</button></section>
        : <section className="surface projects-table-card"><div className="table-wrap">
          <table className="projects-table recruitment-table"><thead><tr>
            <th>{t('recruitment.jobTitle')}</th><th>{t('recruitment.departmentId')}</th><th>{t('recruitment.vacancyCount')}</th><th>{t('recruitment.status')}</th><th>{t('recruitment.createdAt')}</th><th>{t('table.action')}</th>
          </tr></thead><tbody>
            {items.length > 0 ? items.map((item) => <tr key={item.id}>
              <td>{item.jobTitle}</td><td>{item.departmentId}</td><td>{item.vacancyCount}</td><td>{item.requisitionStatus}</td>
              <td>{dateLabel(item.createdAt, lang === 'ar' ? 'ar' : 'en')}</td>
              <td><Link className="button button-ghost" to={`/recruitment/${item.id}`}>{t('recruitment.details')}</Link></td>
            </tr>) : <tr><td colSpan={6}><p className="dashboard-empty">{t('recruitment.empty')}</p></td></tr>}
          </tbody></table>
        </div></section>}
    {!showPendingQueue && page && <div className="table-footer">
      <span>{t('recruitment.total', { count: page.totalCount ?? items.length })}</span>
      {totalPages > 0 && <div className="toolbar-actions">
        <label className="form-field"><span>{t('recruitment.pageSize')}</span><select value={pageSize} onChange={(event) => {
          const next = Number(event.target.value)
          setPageSize(next)
          setFilters((current) => ({ ...current, page: 1, pageSize: next }))
        }}>{pageSizeOptions.map((size) => <option key={size} value={size}>{size}</option>)}</select></label>
        <button className="button button-ghost" disabled={currentPage <= 1 || loading} onClick={() => setFilters((current) => ({ ...current, page: currentPage - 1 }))}>{t('recruitment.previous')}</button>
        <span>{t('recruitment.pageOf', { page: currentPage, total: totalPages })}</span>
        <button className="button button-ghost" disabled={currentPage >= totalPages || loading} onClick={() => setFilters((current) => ({ ...current, page: currentPage + 1 }))}>{t('recruitment.next')}</button>
      </div>}
    </div>}
    {editorOpen && <JobRequisitionForm departments={currentUser?.accessScope.departments.filter((department) =>
      department.permissions.includes(backendPermissions.recruitmentManage)) ?? []} onClose={() => setEditorOpen(false)} onSave={createRequisition} saving={saving} apiError={error} />}
  </div>
}

function JobRequisitionForm({ initial, departments = [], onClose, onSave, saving, apiError }: {
  initial?: JobRequisitionResponse
  departments?: CurrentUserDepartmentScope[]
  onClose: () => void
  onSave: (input: JobRequisitionInput) => Promise<boolean>
  saving: boolean
  apiError: string | null
}) {
  const { t } = usePreferences()
  const [values, setValues] = useState({
    jobTitle: initial?.jobTitle ?? '',
    vacancyCount: initial?.vacancyCount?.toString() ?? '',
    jobDescription: initial?.jobDescription ?? '',
    requiredQualifications: initial?.requiredQualifications ?? '',
    targetStartDate: initial?.targetStartDate ?? '',
    departmentId: initial?.departmentId?.toString() ?? '',
  })
  const [validationError, setValidationError] = useState('')

  const update = (key: keyof typeof values, value: string) => {
    setValues((current) => ({ ...current, [key]: value }))
    setValidationError('')
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const jobTitle = values.jobTitle.trim()
    if (!jobTitle) {
      setValidationError(t('recruitment.titleRequired'))
      return
    }
    if (jobTitle.length > 200) {
      setValidationError(t('recruitment.jobTitleTooLong'))
      return
    }
    if (!initial && !values.departmentId.trim()) {
      setValidationError(t('recruitment.departmentIdRequired'))
      return
    }
    const numericKeys = ['vacancyCount', 'departmentId'] as const
    const numbers: Partial<Record<typeof numericKeys[number], number>> = {}
    for (const key of numericKeys) {
      if (!values[key]) continue
      const parsed = parseInteger(values[key])
      const max = ['jobTitleId', 'vacancyCount', 'employmentTypeId'].includes(key) ? 2147483647 : Number.MAX_SAFE_INTEGER
      if (parsed === undefined || parsed < 1 || parsed > max) {
        setValidationError(t('recruitment.integerFields'))
        return
      }
      numbers[key] = parsed
    }
    const input: JobRequisitionInput = {
      jobTitle,
      ...numbers,
      ...(values.jobDescription.trim() ? { jobDescription: values.jobDescription.trim() } : {}),
      ...(values.requiredQualifications.trim() ? { requiredQualifications: values.requiredQualifications.trim() } : {}),
      ...(values.targetStartDate ? { targetStartDate: values.targetStartDate } : {}),
    }
    await onSave(input)
  }

  const fields: Array<{ key: keyof typeof values; label: string; type?: string; maxLength?: number; max?: number; required?: boolean }> = [
    { key: 'jobTitle', label: t('recruitment.jobTitle'), maxLength: 200, required: true },
    { key: 'vacancyCount', label: t('recruitment.vacancyCount'), type: 'number', max: 2147483647 },
    { key: 'targetStartDate', label: t('recruitment.targetStartDate'), type: 'date' },
  ]

  return <div className="modal-backdrop" role="presentation">
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="requisition-form-title">
      <div className="modal-head"><div><span className="section-kicker">{t('recruitment.eyebrow')}</span><h2 id="requisition-form-title">{t(initial ? 'recruitment.edit' : 'recruitment.create')}</h2></div>
        <button className="icon-button" onClick={onClose} disabled={saving} aria-label={t('action.close')}>×</button></div>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">{fields.map((field) => <label className="form-field" key={field.key}>
          <span>{field.label}{field.required && <i> *</i>}</span>
          <input type={field.type ?? 'text'} step={field.type === 'number' ? '1' : undefined} min={field.type === 'number' ? 1 : undefined} max={field.max} maxLength={field.maxLength} required={field.required} disabled={saving} value={values[field.key]} onChange={(event) => update(field.key, event.target.value)} />
        </label>)}
          {!initial && <label className="form-field"><span>{t('recruitment.departmentId')} *</span><select required disabled={saving} value={values.departmentId} onChange={(event) => update('departmentId', event.target.value)}>
            <option value="">{t('recruitment.departmentIdRequired')}</option>
            {departments.filter((department) => department.departmentId !== undefined).map((department) => <option key={department.departmentId} value={department.departmentId}>
              {department.departmentName || department.departmentCode || department.departmentId}
            </option>)}
          </select></label>}
          <label className="form-field form-field-wide"><span>{t('recruitment.jobDescription')}</span><textarea rows={3} disabled={saving} value={values.jobDescription} onChange={(event) => update('jobDescription', event.target.value)} /></label>
          <label className="form-field form-field-wide"><span>{t('recruitment.requiredQualifications')}</span><textarea rows={3} disabled={saving} value={values.requiredQualifications} onChange={(event) => update('requiredQualifications', event.target.value)} /></label>
        </div>
        {apiError && <div className="form-error" role="alert">{apiError}</div>}
        {validationError && <div className="form-error" role="alert">{validationError}</div>}
        <p className="dashboard-data-note">{t('recruitment.catalogsNote')}</p>
        <div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button>
          <button type="submit" className="button button-primary" disabled={saving}>{saving ? t('common.saving') : t('action.save')}</button></div>
      </form>
    </section>
  </div>
}

export function JobRequisitionDetailPage({ session, onUnauthorized }: Props) {
  const { t, lang } = usePreferences()
  const { currentUser } = useAuth()
  const { id: rawId } = useParams()
  const id = Number(rawId)
  const validId = Number.isSafeInteger(id) && id > 0
  const [requisition, setRequisition] = useState<JobRequisitionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [pendingForUser, setPendingForUser] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [executiveDecision, setExecutiveDecision] = useState<ExecutiveJobRequisitionDecisionRequest['decision'] | null>(null)
  const [decisionReason, setDecisionReason] = useState('')
  const [decisionValidationError, setDecisionValidationError] = useState<string | null>(null)
  const busyActionRef = useRef(false)
  const canApproveAny = hasAnyDepartmentPermission(currentUser, [backendPermissions.hiringApprove])

  const loadRequisition = useCallback(async (signal?: AbortSignal) => {
    if (!validId) {
      setError(t('recruitment.invalidId'))
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const pending = canApproveAny
        ? await backendApi.listPendingJobRequisitions(session, onUnauthorized, signal)
        : []
      const isPendingForUser = pending.some((item) => item.id === id)
      const result = await backendApi.getJobRequisition(session, id, onUnauthorized, signal)
      const canManageThis = hasDepartmentPermission(currentUser, backendPermissions.recruitmentManage, {
        departmentId: result.departmentId,
      })
      const canApproveThis = isPendingForUser && hasDepartmentPermission(currentUser, backendPermissions.hiringApprove, {
        departmentId: result.departmentId,
      })
      const isOwner = result.requestedByEmployeeId !== undefined
        && result.requestedByEmployeeId !== null
        && result.requestedByEmployeeId === currentUser?.employeeId
      if (!canManageThis && !canApproveThis && !isOwner) {
        setRequisition(null)
        setError(t('recruitment.requisitionScopeDenied'))
        return
      }
      setPendingForUser(isPendingForUser)
      setRequisition(result)
    } catch (requestError) {
      if (!signal?.aborted) setError(backendErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [canApproveAny, currentUser, id, onUnauthorized, session, t, validId])

  useEffect(() => {
    const controller = new AbortController()
    void loadRequisition(controller.signal)
    return () => controller.abort()
  }, [loadRequisition])

  const canManageThis = requisition !== null && hasDepartmentPermission(currentUser, backendPermissions.recruitmentManage, {
    departmentId: requisition.departmentId,
  })
  const isDocumentedDraft = requisition !== null
    && requisitionDraftStatusValues.includes(requisition.requisitionStatus ?? '')
  const ownerIdentityKnown = requisition?.requestedByEmployeeId !== undefined
    && requisition.requestedByEmployeeId !== null
    && currentUser?.employeeId !== undefined
    && currentUser.employeeId !== null
  const isOwner = requisition?.requestedByEmployeeId !== undefined
    && requisition.requestedByEmployeeId !== null
    && requisition.requestedByEmployeeId === currentUser?.employeeId
  const canEditThis = isDocumentedDraft && (canManageThis || isOwner)
  const canSubmitThis = isDocumentedDraft && isOwner
  const canApproveThis = requisition !== null && canApproveJobRequisition(
    currentUser, requisition.departmentId, requisition.requestedByEmployeeId, pendingForUser,
  )
  const isExecutiveApprover = requisition !== null && hasDepartmentRole(currentUser, 'ExecutiveApprover', {
    departmentId: requisition.departmentId,
  })

  const runSubmit = async () => {
    if (!canSubmitThis || busyActionRef.current) return
    busyActionRef.current = true
    setBusyAction('submit')
    setError(null)
    setNotice(null)
    try {
      setRequisition(await backendApi.submitJobRequisition(session, id, onUnauthorized))
      setNotice(t('recruitment.action.submit'))
      setConfirmSubmit(false)
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
    } finally {
      busyActionRef.current = false
      setBusyAction(null)
    }
  }

  const runApproval = async () => {
    if (!canApproveThis || busyActionRef.current) return
    busyActionRef.current = true
    setBusyAction('approve')
    setError(null)
    setNotice(null)
    try {
      setRequisition(await backendApi.approveJobRequisition(session, id, onUnauthorized))
      setPendingForUser(false)
      setNotice(t('recruitment.approved'))
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
    } finally {
      busyActionRef.current = false
      setBusyAction(null)
    }
  }

  const saveUpdate = async (input: JobRequisitionInput) => {
    if (!canEditThis || busyActionRef.current) {
      setError(t('auth.permissionDenied'))
      return false
    }
    const { departmentId: _departmentId, ...updateInput } = input
    busyActionRef.current = true
    setBusyAction('update')
    setError(null)
    try {
      setRequisition(await backendApi.updateJobRequisition(session, id, updateInput, onUnauthorized))
      setEditing(false)
      setNotice(t('recruitment.updated'))
      return true
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
      return false
    } finally {
      busyActionRef.current = false
      setBusyAction(null)
    }
  }

  const runExecutiveDecision = async () => {
    if (!executiveDecision || !isExecutiveApprover || !canApproveThis || busyActionRef.current) return
    const reason = decisionReason.trim()
    if (reason.length < 3 || reason.length > 1000) {
      setDecisionValidationError(t('recruitment.executiveReasonRequired'))
      return
    }
    busyActionRef.current = true
    setBusyAction('executive-decision')
    setError(null)
    try {
      const updated = await backendApi.executiveDecisionJobRequisition(session, id, {
        decision: executiveDecision,
        reason,
      }, onUnauthorized)
      setRequisition(updated)
      setPendingForUser(false)
      setNotice(t('recruitment.executiveDecisionSaved'))
      setExecutiveDecision(null)
      setDecisionReason('')
      setDecisionValidationError(null)
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
    } finally {
      busyActionRef.current = false
      setBusyAction(null)
    }
  }

  return <div className="page">
    <Link className="back-link" to="/recruitment">{t('recruitment.back')}</Link>
    {loading
      ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
      : error || !requisition
        ? <section className="surface placeholder-page"><p role="alert">{error || t('api.invalidResponse')}</p><button className="button button-ghost" onClick={() => void loadRequisition()}>{t('common.retry')}</button></section>
        : <>
          <div className="page-header"><div><div className="eyebrow">{t('recruitment.eyebrow')} · #{requisition.id}</div><h1>{requisition.jobTitle}</h1><p>{t('recruitment.status')}: {requisition.requisitionStatus}</p></div>
            {canEditThis && <div className="page-header-action"><button className="button button-ghost" onClick={() => setEditing(true)}>{t('recruitment.edit')}</button></div>}
          </div>
          {error && !editing && <div className="form-error" role="alert">{error}</div>}
          {notice && <div className="auth-success" role="status">{notice}</div>}
          <section className="surface detail-progress-card">
            <div className="section-head"><div><span className="section-kicker">{t('recruitment.details')}</span><h2>{t('recruitment.jobDescription')}</h2></div></div>
            <p>{requisition.jobDescription || '—'}</p>
            <div className="detail-meta-grid">
              <div><span>{t('recruitment.departmentId')}</span><strong>{requisition.departmentId}</strong></div>
              <div><span>{t('recruitment.vacancyCount')}</span><strong>{requisition.vacancyCount}</strong></div>
              <div><span>{t('recruitment.positionId')}</span><strong>{requisition.positionId ?? '—'}</strong></div>
              <div><span>{t('recruitment.jobTitleId')}</span><strong>{requisition.jobTitleId ?? '—'}</strong></div>
              <div><span>{t('recruitment.employmentTypeId')}</span><strong>{requisition.employmentTypeId ?? '—'}</strong></div>
              <div><span>{t('recruitment.evaluationTemplateId')}</span><strong>{requisition.recruitmentEvaluationTemplateId ?? '—'}</strong></div>
              <div><span>{t('recruitment.requestedByEmployeeId')}</span><strong>{requisition.requestedByEmployeeId ?? '—'}</strong></div>
              <div><span>{t('recruitment.targetStartDate')}</span><strong>{dateLabel(requisition.targetStartDate, lang === 'ar' ? 'ar' : 'en')}</strong></div>
              <div><span>{t('recruitment.createdAt')}</span><strong>{dateLabel(requisition.createdAt, lang === 'ar' ? 'ar' : 'en')}</strong></div>
              <div><span>{t('recruitment.openedAt')}</span><strong>{dateLabel(requisition.openedAt, lang === 'ar' ? 'ar' : 'en')}</strong></div>
              <div><span>{t('recruitment.closedAt')}</span><strong>{dateLabel(requisition.closedAt, lang === 'ar' ? 'ar' : 'en')}</strong></div>
            </div>
            <p className="dashboard-data-note">{t('recruitment.workflowServerValidation')}</p>
            <p className="dashboard-data-note">{t('recruitment.requisitionStatusContractGap')}</p>
            {pendingForUser && !ownerIdentityKnown && <p className="dashboard-data-note">{t('recruitment.selfApprovalIdentityGap')}</p>}
            <div className="row-actions">
              {canSubmitThis && <button className="button button-ghost" disabled={busyAction !== null} onClick={() => setConfirmSubmit(true)}>
                {busyAction === 'submit' ? t('common.saving') : t('recruitment.button.submit')}
              </button>}
              {canApproveThis && !isExecutiveApprover && <button className="button button-primary" disabled={busyAction !== null} onClick={() => void runApproval()}>
                {busyAction === 'approve' ? t('common.saving') : t('recruitment.approve')}
              </button>}
              {canApproveThis && isExecutiveApprover && <button className="button button-primary" disabled={busyAction !== null} onClick={() => {
                setDecisionReason('')
                setExecutiveDecision('APPROVE')
              }}>{t('recruitment.executiveDecision')}</button>}
            </div>
          </section>
          <section className="surface detail-progress-card recruitment-workflow-availability">
            <div className="section-head"><div><span className="section-kicker">{t('recruitment.eyebrow')}</span><h2>{t('recruitment.workflowAvailability')}</h2></div></div>
            <div className="workflow-status-grid">
              {workflowStatusCards.map(({ title, detail }) => (
                <article className="workflow-status-card" key={title}>
                  <div className="workflow-status-header">
                    <h3>{t(title)}</h3>
                    <span className="workflow-status-badge">{t('featureStatus.blocked')}</span>
                  </div>
                  <p>{t(detail)}</p>
                </article>
              ))}
            </div>
            <p className="dashboard-data-note">{t('recruitment.openStatusContractGap')}</p>
          </section>
        </>}
    {editing && requisition && <JobRequisitionForm initial={requisition} onClose={() => setEditing(false)} onSave={saveUpdate} saving={busyAction === 'update'} apiError={error} />}
    {confirmSubmit && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="workflow-confirm-title">
      <div className="modal-head"><div><span className="section-kicker">{t('recruitment.eyebrow')}</span><h2 id="workflow-confirm-title">{t('recruitment.confirmWorkflowTitle')}</h2></div>
        <button className="icon-button" onClick={() => setConfirmSubmit(false)} disabled={busyAction !== null} aria-label={t('action.close')}>×</button></div>
      <div className="modal-content">
        <p>{t('recruitment.confirmWorkflowText', { action: t('recruitment.button.submit') })}</p>
      </div>
      <div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setConfirmSubmit(false)} disabled={busyAction !== null}>{t('action.cancel')}</button>
        <button type="button" className="button button-primary" onClick={() => void runSubmit()} disabled={busyAction !== null}>{busyAction ? t('common.saving') : t('action.confirmDecision')}</button></div>
    </section></div>}
    {executiveDecision && <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="executive-decision-title">
      <div className="modal-head"><div><span className="section-kicker">{t('recruitment.eyebrow')}</span><h2 id="executive-decision-title">{t('recruitment.executiveDecision')}</h2></div>
        <button className="icon-button" onClick={() => setExecutiveDecision(null)} disabled={busyAction !== null} aria-label={t('action.close')}>×</button></div>
      <div className="modal-content">
        <label className="form-field form-field-wide"><span>{t('recruitment.executiveDecision')}</span><select value={executiveDecision} onChange={(event) => {
          const value = event.target.value
          if (value === 'APPROVE' || value === 'REJECT' || value === 'RETURN') setExecutiveDecision(value)
        }}>
          <option value="APPROVE">APPROVE</option><option value="REJECT">REJECT</option><option value="RETURN">RETURN</option>
        </select></label>
        <label className="form-field form-field-wide"><span>{t('recruitment.decisionReason')} *</span><textarea rows={3} minLength={3} maxLength={1000} required aria-required="true" value={decisionReason} onChange={(event) => {
          setDecisionReason(event.target.value)
          setDecisionValidationError(null)
        }} /></label>
        {decisionValidationError && <div className="form-error" role="alert">{decisionValidationError}</div>}
      </div>
      <div className="modal-actions"><button type="button" className="button button-ghost" onClick={() => setExecutiveDecision(null)} disabled={busyAction !== null}>{t('action.cancel')}</button>
        <button type="button" className="button button-primary" onClick={() => void runExecutiveDecision()} disabled={busyAction !== null}>{busyAction ? t('common.saving') : t('action.confirmDecision')}</button></div>
    </section></div>}
  </div>
}
