import { useCallback, useEffect, useState } from 'react'
import type { AuthSession } from '../../auth/session'
import { apiErrorMessage } from '../../api/client'
import type { HiringRequestResponse } from '../../api/contracts'
import { hiringApi } from '../../api/service'
import { usePreferences } from '../../preferences'

type Props = {
  session: AuthSession
  onUnauthorized: () => void
}

function dateTimeLabel(value: string | null | undefined, lang: string): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function HiringRequestsPage({ session, onUnauthorized }: Props) {
  const { t, lang } = usePreferences()
  const [items, setItems] = useState<HiringRequestResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      setItems(await hiringApi.listHiringRequests(session, onUnauthorized, signal))
    } catch (requestError) {
      if (!signal?.aborted) setError(apiErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [onUnauthorized, session, t])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  return <div className="page hiring-requests-page">
    <div className="page-header">
      <div>
        <div className="eyebrow">{t('hiring.eyebrow')}</div>
        <h1>{t('hiring.title')}</h1>
        <p>{t('hiring.description')}</p>
      </div>
    </div>
    <section className="workflow-status-grid hiring-workflow-statuses" aria-label={t('hiring.title')}>
      <article className="workflow-status-card">
        <div className="workflow-status-header">
          <h2>{t('hiring.approvalActions')}</h2>
          <span className="workflow-status-badge">{t('featureStatus.blocked')}</span>
        </div>
        <p>{t('hiring.approvalContractGap')}</p>
      </article>
      <article className="workflow-status-card">
        <div className="workflow-status-header">
          <h2>{t('hiring.employeeCreation')}</h2>
          <span className="workflow-status-badge">{t('featureStatus.blocked')}</span>
        </div>
        <p>{t('hiring.employeeCreationAuthorizationGap')}</p>
      </article>
    </section>
    {loading
      ? <section className="surface placeholder-page hiring-state" role="status"><p>{t('common.loading')}</p></section>
      : error && items.length === 0
        ? <section className="surface placeholder-page hiring-state hiring-state-error">
          <p role="alert">{error}</p>
          <button className="button button-ghost" onClick={() => void load()}>{t('common.retry')}</button>
        </section>
        : items.length === 0
          ? <section className="surface placeholder-page hiring-state hiring-state-empty" role="status">
            <p>{t('hiring.empty')}</p>
          </section>
          : <>
            {error && <div className="form-error" role="alert">{error}</div>}
            <section className="surface projects-table-card">
          <div className="table-wrap"><table className="projects-table hiring-requests-table">
            <thead><tr>
              <th>{t('hiring.requestId')}</th><th>{t('hiring.applicationId')}</th><th>{t('hiring.offerId')}</th>
              <th>{t('hiring.status')}</th><th>{t('hiring.employeeId')}</th><th>{t('hiring.approvals')}</th>
            </tr></thead>
            <tbody>{items.map((item) => <tr key={item.id}>
                <td>#{item.id}</td>
                <td>{item.candidateApplicationId}</td>
                <td>{item.jobOfferId}</td>
                <td>{item.status || '—'}{item.rejectionReason && <small className="muted-text">{item.rejectionReason}</small>}</td>
                <td>{item.employeeId ?? '—'}</td>
                <td>{item.approvals?.length
                  ? <ol className="hiring-approval-list">{[...item.approvals].sort((a, b) => a.stepOrder - b.stepOrder).map((approval) => <li key={approval.id}>
                    <strong>{approval.stepCode || t('hiring.approvalStep', { order: approval.stepOrder })}</strong>
                    <span>{approval.approverRole || '—'} · {approval.decision || '—'}</span>
                    {approval.decidedAt && <small>{dateTimeLabel(approval.decidedAt, lang === 'ar' ? 'ar' : 'en')}</small>}
                    {approval.reason && <small>{approval.reason}</small>}
                  </li>)}</ol>
                  : '—'}</td>
              </tr>)}
            </tbody>
          </table></div>
            </section>
          </>}
  </div>
}
