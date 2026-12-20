import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { AuthSession } from '../../auth/session'
import { useAuth } from '../../auth/context'
import { backendPermissions, hasPermission } from '../../auth/permissions'
import { usePreferences } from '../../preferences'
import type { CandidateApplicationResponse, HiringRequestResponse, HiringRequisitionResponse } from '../../api/contracts'
import { employeeApi as backendApi, hiringApi, recruitmentApi } from '../../api/service'
import { apiErrorMessage as backendErrorMessage } from '../../api/client'
import type { EmployeeDetailsResponse, EmployeeListItemResponse, EmployeeSearchPage } from '../../api/contracts'
import { EmployeeDetailsPanel } from './EmployeeDetailsPanel'

type EmployeesPageProps = {
  session: AuthSession
  onUnauthorized: () => void
}

const pageSize = 20

type EmployeeCreateDialogProps = {
  session: AuthSession
  onUnauthorized: () => void
  onClose: () => void
  onCreated: (employee: EmployeeDetailsResponse) => void
}

function EmployeeCreateDialog({ session, onUnauthorized, onClose, onCreated }: EmployeeCreateDialogProps) {
  const { t } = usePreferences()
  const [requisitions, setRequisitions] = useState<HiringRequisitionResponse[]>([])
  const [hiringRequests, setHiringRequests] = useState<HiringRequestResponse[]>([])
  const [applications, setApplications] = useState<CandidateApplicationResponse[]>([])
  const [requisitionId, setRequisitionId] = useState('')
  const [hiringRequestId, setHiringRequestId] = useState('')
  const [applicationId, setApplicationId] = useState('')
  const [employeeNumber, setEmployeeNumber] = useState('')
  const [fullName, setFullName] = useState('')
  const [nationalNumber, setNationalNumber] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [startDate, setStartDate] = useState('')
  const [departmentCode, setDepartmentCode] = useState('')
  const [positionCode, setPositionCode] = useState('')
  const [employmentTypeCode, setEmploymentTypeCode] = useState('FULL_TIME')
  const [workPatternCode, setWorkPatternCode] = useState('STANDARD_FULL_TIME')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    Promise.all([
      backendApi.listHiringRequisitions(session, onUnauthorized, controller.signal),
      hiringApi.listHiringRequests(session, onUnauthorized, controller.signal),
    ]).then(([availableRequisitions, requests]) => {
      if (controller.signal.aborted) return
      setRequisitions(availableRequisitions.filter((item) =>
        typeof item.jobRequisitionId === 'number'
        && (item.remainingVacancies ?? 0) > 0))
      setHiringRequests(requests.filter((item) =>
        item.employeeId == null
        && item.status?.toUpperCase() === 'APPROVED'))
    }).catch((requestError) => {
      if (!controller.signal.aborted) setError(backendErrorMessage(requestError, t))
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [onUnauthorized, session, t])

  useEffect(() => {
    const selectedRequisition = requisitions.find((item) => String(item.jobRequisitionId) === requisitionId)
    if (selectedRequisition) {
      setDepartmentCode(selectedRequisition.departmentCode ?? '')
      setPositionCode(selectedRequisition.positionCode ?? '')
      setEmploymentTypeCode(selectedRequisition.employmentTypeCode ?? 'FULL_TIME')
      setWorkPatternCode(selectedRequisition.workPatternCode ?? 'STANDARD_FULL_TIME')
      setStartDate(selectedRequisition.targetStartDate ?? '')
    }
    setApplicationId('')
    setApplications([])
    if (!selectedRequisition?.jobRequisitionId) return
    const controller = new AbortController()
    recruitmentApi.listCandidateApplications(session, selectedRequisition.jobRequisitionId, onUnauthorized, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setApplications(items.filter((item) =>
          item.status?.toUpperCase() === 'OFFER_ACCEPTED'
          || item.status?.toUpperCase() === 'OFFERED'))
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(backendErrorMessage(requestError, t))
      })
    return () => controller.abort()
  }, [onUnauthorized, requisitionId, requisitions, session, t])

  useEffect(() => {
    const request = hiringRequests.find((item) => String(item.id) === hiringRequestId)
    if (request) {
      setApplicationId(String(request.candidateApplicationId))
      const match = requisitions.find((item) =>
        typeof item.jobRequisitionId === 'number'
        && applications.some((application) => application.id === request.candidateApplicationId
          && application.jobRequisitionId === item.jobRequisitionId))
      if (match?.jobRequisitionId) setRequisitionId(String(match.jobRequisitionId))
    }
  }, [applications, hiringRequestId, hiringRequests, requisitions])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    const requisition = Number(requisitionId)
    const hiringRequest = Number(hiringRequestId)
    const candidateApplication = Number(applicationId)
    if (!employeeNumber.trim() || !fullName.trim() || !requisition || !hiringRequest
      || !departmentCode.trim() || !positionCode.trim() || !workPatternCode.trim()) {
      setError(t('employees.requiredFields'))
      return
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('employees.invalidEmail'))
      return
    }
    setSaving(true)
    try {
      const created = await backendApi.createEmployee(session, {
        jobRequisitionId: requisition,
        hiringRequestId: hiringRequest,
        candidateApplicationId: candidateApplication || undefined,
        employeeNumber: employeeNumber.trim(),
        fullName: fullName.trim(),
        nationalNumber: nationalNumber.trim() || undefined,
        birthDate: birthDate || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        startDate: startDate || undefined,
        departmentCode: departmentCode.trim(),
        positionCode: positionCode.trim(),
        employmentTypeCode: employmentTypeCode.trim() || undefined,
        workPatternCode: workPatternCode.trim(),
      }, onUnauthorized)
      onCreated({
        employeeId: created.employeeId,
        employeeNumber: created.employeeNumber,
        fullName: created.fullName,
        employment: {
          departmentCode,
          departmentName: requisitions.find((item) => String(item.jobRequisitionId) === requisitionId)?.departmentName,
          positionCode,
          positionName: requisitions.find((item) => String(item.jobRequisitionId) === requisitionId)?.jobTitle,
          employmentTypeCode,
          workPatternCode,
          statusCode: created.employmentStatus,
          statusName: created.employmentStatus,
        },
      })
      onClose()
    } catch (requestError) {
      setError(backendErrorMessage(requestError, t))
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" role="presentation">
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="create-employee-title">
      <div className="modal-head">
        <div><span className="section-kicker">{t('employees.title')}</span><h2 id="create-employee-title">{t('employees.add')}</h2></div>
        <button type="button" className="icon-button" onClick={onClose} disabled={saving} aria-label={t('action.close')}>×</button>
      </div>
      <form onSubmit={submit} noValidate>
        {loading
          ? <p role="status" className="dashboard-empty">{t('common.loading')}</p>
          : <>
            <div className="form-grid">
              <label className="form-field"><span>{t('employees.employeeNumber')} *</span><input required maxLength={100} value={employeeNumber} onChange={(event) => setEmployeeNumber(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.fullName')} *</span><input required maxLength={500} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.nationalNumber')}</span><input maxLength={100} value={nationalNumber} onChange={(event) => setNationalNumber(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.birthDate')}</span><input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.email')}</span><input type="email" maxLength={500} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.phone')}</span><input maxLength={500} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.hiringRequisition')} *</span><select required value={requisitionId} onChange={(event) => setRequisitionId(event.target.value)}>
                <option value="">{t('employees.noHiringRequisition')}</option>
                {requisitions.map((item) => <option key={item.jobRequisitionId} value={item.jobRequisitionId}>
                  {item.jobTitle || item.jobRequisitionId} · {item.departmentName || item.departmentCode} · {item.remainingVacancies ?? 0}
                </option>)}
              </select></label>
              <label className="form-field"><span>Hiring request *</span><select required value={hiringRequestId} onChange={(event) => setHiringRequestId(event.target.value)}>
                <option value="">Select approved request</option>
                {hiringRequests.map((item) => <option key={item.id} value={item.id}>
                  #{item.id} · candidate #{item.candidateApplicationId}
                </option>)}
              </select></label>
              <label className="form-field"><span>Candidate application</span><select value={applicationId} onChange={(event) => setApplicationId(event.target.value)}>
                <option value="">Not selected</option>
                {applications.map((item) => <option key={item.id} value={item.id}>
                  #{item.id} · {item.fullName || 'Candidate'} · {item.email || ''}
                </option>)}
              </select></label>
              <label className="form-field"><span>{t('employees.departmentCode')} *</span><input required maxLength={50} value={departmentCode} onChange={(event) => setDepartmentCode(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.positionCode')} *</span><input required maxLength={50} value={positionCode} onChange={(event) => setPositionCode(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.employmentTypeCode')}</span><input maxLength={50} value={employmentTypeCode} onChange={(event) => setEmploymentTypeCode(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.workPatternCode')} *</span><input required maxLength={50} value={workPatternCode} onChange={(event) => setWorkPatternCode(event.target.value)} /></label>
              <label className="form-field"><span>{t('employees.startDate')}</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
            </div>
            {applications.length === 0 && requisitionId && <p className="dashboard-data-note">No accepted candidate is available for this requisition.</p>}
          </>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button>
          <button type="submit" className="button button-primary" disabled={loading || saving}>{saving ? t('common.saving') : t('employees.save')}</button>
        </div>
      </form>
    </section>
  </div>
}

export function EmployeesPage({ session, onUnauthorized }: EmployeesPageProps) {
  const { t } = usePreferences()
  const { currentUser } = useAuth()
  const [employees, setEmployees] = useState<EmployeeListItemResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [queryDraft, setQueryDraft] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [departmentCode, setDepartmentCode] = useState('')
  const [statusCodeDraft, setStatusCodeDraft] = useState('')
  const [activeStatusCode, setActiveStatusCode] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState<EmployeeSearchPage | null>(null)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const canCreate = hasPermission(currentUser, backendPermissions.employeeCreate)

  const departmentOptions = useMemo(() => {
    const seen = new Set<string>()
    return (currentUser?.accessScope.departments ?? []).filter((department) => {
      const code = department.departmentCode
      if (!code || !department.permissions.includes(backendPermissions.employeeView) || seen.has(code)) return false
      seen.add(code)
      return true
    })
  }, [currentUser])

  const loadEmployees = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    setEmployees([])
    setPagination(null)
    try {
      const result = await backendApi.searchEmployees(session, {
        query: activeQuery || undefined,
        departmentCode: departmentCode || undefined,
        statusCode: activeStatusCode || undefined,
        page,
        pageSize,
      }, onUnauthorized, signal)
      setEmployees(result.items ?? [])
      setPagination(result)
    } catch (requestError) {
      if (!signal?.aborted) setError(backendErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [activeQuery, activeStatusCode, departmentCode, onUnauthorized, page, session, t])

  useEffect(() => {
    const controller = new AbortController()
    void loadEmployees(controller.signal)
    return () => controller.abort()
  }, [loadEmployees])

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setActiveQuery(queryDraft.trim())
    setActiveStatusCode(statusCodeDraft.trim())
    setPage(1)
  }

  const clearSearch = () => {
    setQueryDraft('')
    setActiveQuery('')
    setDepartmentCode('')
    setStatusCodeDraft('')
    setActiveStatusCode('')
    setPage(1)
    setError(null)
  }

  const updateEmployee = (updated: EmployeeDetailsResponse) => {
    setEmployees((current) => current.map((employee) => {
      if (employee.employeeId !== updated.employeeId) return employee
      return {
        ...employee,
        fullName: updated.fullName === undefined ? employee.fullName : updated.fullName,
        employeeNumber: updated.employeeNumber === undefined ? employee.employeeNumber : updated.employeeNumber,
        departmentName: updated.employment?.departmentName === undefined
          ? employee.departmentName
          : updated.employment.departmentName,
        jobTitle: updated.employment?.jobTitle === undefined ? employee.jobTitle : updated.employment.jobTitle,
        employmentStatus: updated.employment?.statusName ?? updated.employment?.statusCode ?? employee.employmentStatus,
      }
    }))
    void loadEmployees()
  }

  const responsePageSize = pagination?.pageSize && pagination.pageSize > 0
    ? pagination.pageSize
    : pageSize
  const totalCount = pagination?.totalCount !== undefined && pagination.totalCount >= 0
    ? pagination.totalCount
    : null
  const totalPages = totalCount === null ? null : Math.ceil(totalCount / responsePageSize)
  const currentPage = pagination?.page && pagination.page > 0 ? pagination.page : page

  return <div className="page">
    <div className="page-header">
      <div><div className="eyebrow">{t('employees.eyebrow')}</div><h1>{t('employees.title')}</h1><p>{t('employees.description')}</p></div>
      <div className="page-header-action">
        {canCreate
          ? <button type="button" className="button button-primary" onClick={() => setCreateOpen(true)}>{t('employees.add')}</button>
          : <p className="dashboard-data-note">{t('employees.creationNeedsApprovedRequest')}</p>}
      </div>
    </div>
    <p className="dashboard-data-note">{t('employees.readOnlyNote')}</p>
    <form className="toolbar employee-search-toolbar" onSubmit={submitSearch}>
      <label className="search-field"><span className="sr-only">{t('employees.search')}</span><input data-testid="employee-search-input" maxLength={200} value={queryDraft} onChange={(event) => setQueryDraft(event.target.value)} placeholder={t('employees.search')} /></label>
      {departmentOptions.length > 0 && <label className="form-field"><span>{t('employees.department')}</span><select value={departmentCode} onChange={(event) => {
        setDepartmentCode(event.target.value)
        setPage(1)
      }}>
        <option value="">{t('employees.allScopedDepartments')}</option>
        {departmentOptions.map((department) => <option key={department.departmentCode} value={department.departmentCode ?? ''}>
          {department.departmentName || department.departmentCode}
        </option>)}
      </select></label>}
      <label className="form-field"><span>{t('employees.statusCode')}</span><input
        data-testid="employee-status-code-filter"
        maxLength={50}
        value={statusCodeDraft}
        onChange={(event) => setStatusCodeDraft(event.target.value)}
        placeholder={t('employees.statusCodePlaceholder')}
      /></label>
      <div className="toolbar-actions">
        <button type="submit" className="button button-primary" disabled={loading}>{t('employees.searchAction')}</button>
        <button type="button" className="button button-ghost" onClick={clearSearch} disabled={loading || (!queryDraft && !activeQuery && !departmentCode && !statusCodeDraft && !activeStatusCode)}>{t('action.clearFilters')}</button>
      </div>
    </form>
    {error && <div className="form-error" role="alert">{error}</div>}
    {loading
      ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
      : error && employees.length === 0
        ? <section className="surface placeholder-page"><p>{error}</p><button className="button button-ghost" onClick={() => void loadEmployees()}>{t('common.retry')}</button></section>
        : <section className="surface projects-table-card">
          <div className="table-wrap"><table className="projects-table employee-table">
            <thead><tr>
              <th>{t('employees.employeeNumber')}</th><th>{t('employees.fullName')}</th>
              <th>{t('employees.department')}</th><th>{t('employees.jobTitle')}</th>
              <th>{t('employees.status')}</th><th>{t('table.action')}</th>
            </tr></thead>
            <tbody>{employees.length > 0
              ? employees.map((employee, index) => <tr key={`${employee.employeeId ?? employee.employeeNumber ?? 'employee'}-${index}`}>
                <td>{employee.employeeNumber || '—'}</td>
                <td>{employee.fullName || '—'}</td>
                <td>{employee.departmentName || '—'}</td>
                <td>{employee.jobTitle || '—'}</td>
                <td>{employee.employmentStatus || '—'}</td>
                <td><button className="button button-ghost" disabled={typeof employee.employeeId !== 'number'} onClick={() => {
                  if (typeof employee.employeeId === 'number') setSelectedEmployeeId(employee.employeeId)
                }}>{t('employees.details')}</button></td>
              </tr>)
              : <tr><td colSpan={6}><p className="dashboard-empty">{t('employees.empty')}</p></td></tr>}
            </tbody>
          </table></div>
        </section>}
    {!loading && !error && pagination && totalPages === null && <p className="dashboard-data-note" role="status">{t('employees.paginationUnavailable')}</p>}
    {!loading && !error && (totalCount !== null || (totalPages !== null && totalPages > 0)) && <div className="table-footer">
      <div className="employee-pagination-summary">
        {totalCount !== null && <span>{t('recruitment.total', { count: totalCount })}</span>}
        {totalPages !== null && totalPages > 0 && <span>{t('recruitment.pageOf', { page: currentPage, total: totalPages })}</span>}
      </div>
      {totalPages !== null && totalPages > 1 && <div className="toolbar-actions">
        <button className="button button-ghost" disabled={currentPage <= 1 || loading} onClick={() => setPage(Math.max(1, currentPage - 1))}>{t('recruitment.previous')}</button>
        <button className="button button-ghost" disabled={currentPage >= totalPages || loading} onClick={() => setPage(Math.min(totalPages, currentPage + 1))}>{t('recruitment.next')}</button>
      </div>}
    </div>}
    {createOpen && <EmployeeCreateDialog
      session={session}
      onUnauthorized={onUnauthorized}
      onClose={() => setCreateOpen(false)}
      onCreated={(created) => {
        setCreateOpen(false)
        updateEmployee(created)
        void loadEmployees()
      }}
    />}
    {selectedEmployeeId !== null && <EmployeeDetailsPanel
      key={selectedEmployeeId}
      employeeId={selectedEmployeeId}
      session={session}
      onUnauthorized={onUnauthorized}
      onClose={() => setSelectedEmployeeId(null)}
      onSaved={updateEmployee}
    />}
  </div>
}
