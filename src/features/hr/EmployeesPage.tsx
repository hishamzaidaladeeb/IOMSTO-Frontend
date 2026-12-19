import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { AuthSession } from '../../auth/session'
import { useAuth } from '../../auth/context'
import { backendPermissions } from '../../auth/permissions'
import { usePreferences } from '../../preferences'
import { apiErrorMessage as backendErrorMessage } from '../../api/client'
import type { EmployeeDetailsResponse, EmployeeListItemResponse, EmployeeSearchPage } from '../../api/contracts'
import { employeeApi as backendApi } from '../../api/service'
import { EmployeeDetailsPanel } from './EmployeeDetailsPanel'

type EmployeesPageProps = {
  session: AuthSession
  onUnauthorized: () => void
}

const pageSize = 20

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
      <div className="page-header-action"><p className="dashboard-data-note">{t('employees.creationNeedsApprovedRequest')}</p></div>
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
