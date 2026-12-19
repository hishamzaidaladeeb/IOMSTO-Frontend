import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { usePreferences } from '../../preferences'
import { apiErrorMessage as backendErrorMessage } from '../../api/client'
import type { VacancyFilters, VacancyPage, VacancyResponse } from '../../api/contracts'
import { vacancyApi as backendApi } from '../../api/service'

function parsePositiveInteger(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : undefined
}

function VacancyPublicHeader() {
  const { t } = usePreferences()
  return <header className="topbar vacancy-public-header">
    <Link className="brand-lockup" to="/vacancies"><span className="brand-mark"><span>I</span><i /></span><strong>IOMSTO</strong></Link>
    <Link className="button button-ghost" to="/">{t('auth.submit')}</Link>
  </header>
}

function PublicVacancyShell({ children }: { children: ReactNode }) {
  return <div className="app-shell vacancy-public-shell"><main className="main-shell"><VacancyPublicHeader /><div className="content-area">{children}</div></main></div>
}

export function VacanciesPage({ embedded = false, basePath = '/vacancies' }: { embedded?: boolean; basePath?: string } = {}) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [draft, setDraft] = useState({ search: '', departmentId: '', employmentTypeId: '' })
  const [filters, setFilters] = useState<VacancyFilters>({ page: 1, pageSize: 20 })
  const [data, setData] = useState<VacancyPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const currentPage = data?.page ?? filters.page ?? 1
  const totalPages = data?.totalPages ?? 1
  const items = data?.items ?? []

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      setData(await backendApi.listVacancies(filters, signal))
    } catch (requestError) {
      if (!signal?.aborted) setError(backendErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [filters, t])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const departmentId = parsePositiveInteger(draft.departmentId)
    const employmentTypeId = parsePositiveInteger(draft.employmentTypeId)
    if ((draft.departmentId && departmentId === undefined) || (draft.employmentTypeId && employmentTypeId === undefined)) {
      setError(t('vacancies.invalidFilters'))
      return
    }
    setFilters({
      search: draft.search.trim() || undefined,
      departmentId,
      employmentTypeId,
      page: 1,
      pageSize: 20,
    })
  }

  const content = <div className="page">
      <div className="page-header"><div><div className="eyebrow">{t('vacancies.eyebrow')}</div><h1>{t('vacancies.title')}</h1><p>{t('vacancies.description')}</p></div></div>
      <form className="toolbar" onSubmit={search}>
        <label className="search-field"><span className="sr-only">{t('vacancies.search')}</span><input value={draft.search} onChange={(event) => setDraft((current) => ({ ...current, search: event.target.value }))} placeholder={t('vacancies.search')} /></label>
        <label className="form-field"><span>{t('vacancies.departmentId')}</span><input type="number" min="1" step="1" value={draft.departmentId} onChange={(event) => setDraft((current) => ({ ...current, departmentId: event.target.value }))} /></label>
        <label className="form-field"><span>{t('vacancies.employmentTypeId')}</span><input type="number" min="1" step="1" value={draft.employmentTypeId} onChange={(event) => setDraft((current) => ({ ...current, employmentTypeId: event.target.value }))} /></label>
        <div className="toolbar-actions"><button className="button button-primary" type="submit" disabled={loading}>{t('vacancies.searchButton')}</button>
          <button className="button button-ghost" type="button" disabled={loading} onClick={() => { setDraft({ search: '', departmentId: '', employmentTypeId: '' }); setFilters({ page: 1, pageSize: 20 }); setError(null) }}>{t('action.clearFilters')}</button></div>
      </form>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading
        ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
        : error && !data
          ? <section className="surface placeholder-page"><p>{error}</p><button className="button button-ghost" onClick={() => void load()}>{t('common.retry')}</button></section>
          : <section className="surface projects-table-card"><div className="table-wrap">
            <table className="projects-table"><thead><tr><th>{t('recruitment.jobTitle')}</th><th>{t('vacancies.department')}</th><th>{t('vacancies.employmentType')}</th><th>{t('recruitment.vacancyCount')}</th><th>{t('table.action')}</th></tr></thead>
              <tbody>{items.length
                ? items.map((vacancy) => <tr key={vacancy.id}><td>{vacancy.jobTitle || '—'}</td><td>{vacancy.departmentName || '—'}</td><td>{vacancy.employmentTypeName || '—'}</td><td>{vacancy.vacancyCount}</td>
                  <td><button className="button button-ghost" onClick={() => navigate(`${basePath}/${vacancy.id}`)}>{t('vacancies.details')}</button></td></tr>)
                : <tr><td colSpan={5}><p className="dashboard-empty">{t('vacancies.empty')}</p></td></tr>}</tbody>
            </table>
          </div></section>}
      {data && <div className="table-footer"><span>{t('recruitment.total', { count: data.totalCount ?? items.length })}</span>
        {totalPages > 0 && <div className="toolbar-actions"><button className="button button-ghost" disabled={currentPage <= 1 || loading} onClick={() => setFilters((current) => ({ ...current, page: currentPage - 1 }))}>{t('recruitment.previous')}</button>
          <span>{t('recruitment.pageOf', { page: currentPage, total: totalPages })}</span>
          <button className="button button-ghost" disabled={currentPage >= totalPages || loading} onClick={() => setFilters((current) => ({ ...current, page: currentPage + 1 }))}>{t('recruitment.next')}</button></div>}
      </div>}
      <p className="dashboard-data-note">{t('vacancies.applicationAccessNote')}</p>
    </div>
  return embedded ? content : <PublicVacancyShell>{content}</PublicVacancyShell>
}

export function VacancyDetailPage({ embedded = false, basePath = '/vacancies' }: { embedded?: boolean; basePath?: string } = {}) {
  const { t, lang } = usePreferences()
  const { id: rawId } = useParams()
  const id = Number(rawId)
  const validId = Number.isSafeInteger(id) && id > 0
  const [vacancy, setVacancy] = useState<VacancyResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!validId) {
      setError(t('vacancies.invalidId'))
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setVacancy(await backendApi.getVacancy(id, signal))
    } catch (requestError) {
      if (!signal?.aborted) setError(backendErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [id, t, validId])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])
  const date = vacancy?.targetStartDate ? new Date(vacancy.targetStartDate) : null
  const targetDate = date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', { dateStyle: 'medium' }).format(date)
    : vacancy?.targetStartDate || '—'
  const openedDate = vacancy?.openedAt ? new Date(vacancy.openedAt) : null

  const content = <div className="page">
      <Link className="back-link" to={basePath}>{t('vacancies.back')}</Link>
      {loading ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
        : error || !vacancy
          ? <section className="surface placeholder-page"><p role="alert">{error || t('api.invalidResponse')}</p><button className="button button-ghost" onClick={() => void load()}>{t('common.retry')}</button></section>
          : <>
            <div className="page-header"><div><div className="eyebrow">{vacancy.departmentName}</div><h1>{vacancy.jobTitle}</h1><p>{vacancy.employmentTypeName || '—'}</p></div></div>
            <section className="surface detail-progress-card">
              <div className="detail-meta-grid">
                <div><span>{t('recruitment.vacancyCount')}</span><strong>{vacancy.vacancyCount}</strong></div>
                <div><span>{t('vacancies.department')}</span><strong>{vacancy.departmentName}</strong></div>
                <div><span>{t('vacancies.employmentType')}</span><strong>{vacancy.employmentTypeName || '—'}</strong></div>
                <div><span>{t('recruitment.targetStartDate')}</span><strong>{targetDate}</strong></div>
                <div><span>{t('recruitment.openedAt')}</span><strong>{openedDate && !Number.isNaN(openedDate.getTime()) ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', { dateStyle: 'medium' }).format(openedDate) : '—'}</strong></div>
              </div>
              <h2>{t('recruitment.jobDescription')}</h2><p>{vacancy.jobDescription || '—'}</p>
              <h2>{t('recruitment.requiredQualifications')}</h2><p>{vacancy.requiredQualifications || '—'}</p>
            </section>
          </>}
    </div>
  return embedded ? content : <PublicVacancyShell>{content}</PublicVacancyShell>
}
