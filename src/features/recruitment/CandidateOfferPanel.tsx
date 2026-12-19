import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { AuthSession } from '../../auth/session'
import { apiErrorMessage } from '../../api/client'
import type { CandidateApplicationResponse, JobOfferResponse, JobRequisitionResponse, OfferResponseRequest } from '../../api/contracts'
import { hiringApi, recruitmentApi } from '../../api/service'
import { usePreferences } from '../../preferences'

type Props = {
  application: CandidateApplicationResponse
  requisition: JobRequisitionResponse
  session: AuthSession
  onUnauthorized: () => void
}

function dateTimeOffset(value: string): string | undefined {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function CandidateOfferPanel({ application, requisition, session, onUnauthorized }: Props) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [creatingHiringRequest, setCreatingHiringRequest] = useState(false)
  const [hiringRequestCreated, setHiringRequestCreated] = useState(false)
  const [offer, setOffer] = useState<JobOfferResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const runOfferAction = async (action: 'send' | OfferResponseRequest['status']) => {
    if (!offer) return
    const confirmation = action === 'send' ? t('recruitment.confirmSendOffer') : t('recruitment.confirmOfferResponse')
    if (!window.confirm(confirmation)) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = action === 'send'
        ? await recruitmentApi.sendJobOffer(session, offer.id, onUnauthorized)
        : await recruitmentApi.respondToJobOffer(session, offer.id, { status: action }, onUnauthorized)
      setOffer(updated)
      setNotice(action === 'send' ? t('recruitment.offerSent') : t('recruitment.offerResponded'))
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setSaving(false)
    }
  }

  const create = async (input: {
    offerNumber: string
    offeredJobTitle: string
    departmentId: number
    proposedStartDate?: string
    currencyCode?: string
    salaryBasis?: string
    proposedSalary?: number
    expiresAt?: string
  }) => {
    if (application.id === undefined) return false
    if (!window.confirm(t('recruitment.confirmCreateOffer'))) return false
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const created = await recruitmentApi.createJobOffer(session, {
        candidateApplicationId: application.id,
        ...input,
        ...(requisition.positionId === undefined || requisition.positionId === null ? {} : { positionId: requisition.positionId }),
        ...(requisition.jobTitleId === undefined || requisition.jobTitleId === null ? {} : { jobTitleId: requisition.jobTitleId }),
        ...(requisition.employmentTypeId === undefined || requisition.employmentTypeId === null ? {} : { employmentTypeId: requisition.employmentTypeId }),
      }, onUnauthorized)
      setOffer(created)
      setCreating(false)
      setNotice(t('recruitment.offerCreated'))
      return true
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
      return false
    } finally {
      setSaving(false)
    }
  }

  const createHiringRequest = async () => {
    if (!offer || offer.status !== 'ACCEPTED' || application.id === undefined || creatingHiringRequest) return
    if (!window.confirm(t('hiring.confirmCreate'))) return
    setCreatingHiringRequest(true)
    setError(null)
    setNotice(null)
    try {
      await hiringApi.createHiringRequest(session, {
        candidateApplicationId: application.id,
        jobOfferId: offer.id,
      }, onUnauthorized)
      setHiringRequestCreated(true)
      setNotice(t('hiring.requestCreated'))
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setCreatingHiringRequest(false)
    }
  }

  return <section className="surface" aria-label={`${t('recruitment.offers')}: ${application.fullName || application.id}`}>
    <div className="section-head">
      <div><span className="section-kicker">{t('recruitment.offers')}</span><h3>{t('recruitment.offers')}</h3></div>
      {!offer && <button className="button button-ghost" onClick={() => { setError(null); setCreating(true) }} disabled={saving || application.id === undefined}>{t('recruitment.createOffer')}</button>}
    </div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="auth-success" role="status">{notice}</div>}
    {offer && <div className="detail-meta-grid">
      <div><span>{t('recruitment.offerNumber')}</span><strong>{offer.offerNumber || '—'}</strong></div>
      <div><span>{t('recruitment.offerStatus')}</span><strong>{offer.status || '—'}</strong></div>
      <div><span>{t('recruitment.jobTitle')}</span><strong>{offer.offeredJobTitle || '—'}</strong></div>
      <div><span>{t('recruitment.offerExpiresAt')}</span><strong>{offer.expiresAt || '—'}</strong></div>
      {offer.status === 'DRAFT' && <button className="button button-primary" disabled={saving} onClick={() => void runOfferAction('send')}>
        {saving ? t('common.saving') : t('recruitment.sendOffer')}
      </button>}
      {offer.status === 'SENT' && <>
        <button className="button button-primary" disabled={saving} onClick={() => void runOfferAction('ACCEPTED')}>{t('recruitment.acceptOffer')}</button>
        <button className="button button-ghost" disabled={saving} onClick={() => void runOfferAction('DECLINED')}>{t('recruitment.declineOffer')}</button>
      </>}
      {offer.status === 'ACCEPTED' && <div className="row-actions">
        <button className="button button-primary" disabled={creatingHiringRequest || hiringRequestCreated} onClick={() => void createHiringRequest()}>
          {creatingHiringRequest ? t('common.saving') : hiringRequestCreated ? t('hiring.requestCreated') : t('hiring.createRequest')}
        </button>
        {hiringRequestCreated && <button className="button button-ghost" onClick={() => navigate('/hiring-requests')}>{t('hiring.openRequests')}</button>}
      </div>}
    </div>}
    {!offer && <p className="dashboard-empty">{t('recruitment.noOfferCreated')}</p>}
    <p className="dashboard-data-note">{t('recruitment.offerContractNote')}</p>
    {creating && <OfferCreateDialog
      initialDepartmentId={requisition.departmentId}
      initialTitle={requisition.jobTitle || ''}
      onClose={() => setCreating(false)}
      onSave={create}
      saving={saving}
      error={error}
    />}
  </section>
}

function OfferCreateDialog({ initialDepartmentId, initialTitle, onClose, onSave, saving, error }: {
  initialDepartmentId: number
  initialTitle: string
  onClose: () => void
  onSave: (input: {
    offerNumber: string
    offeredJobTitle: string
    departmentId: number
    proposedStartDate?: string
    currencyCode?: string
    salaryBasis?: string
    proposedSalary?: number
    expiresAt?: string
  }) => Promise<boolean>
  saving: boolean
  error: string | null
}) {
  const { t } = usePreferences()
  const [offerNumber, setOfferNumber] = useState('')
  const [title, setTitle] = useState(initialTitle)
  const [departmentId, setDepartmentId] = useState(String(initialDepartmentId))
  const [proposedStartDate, setProposedStartDate] = useState('')
  const [currencyCode, setCurrencyCode] = useState('')
  const [salaryBasis, setSalaryBasis] = useState('')
  const [proposedSalary, setProposedSalary] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [validationError, setValidationError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedDepartment = Number(departmentId)
    const parsedSalary = proposedSalary ? Number(proposedSalary) : undefined
    const expiry = expiresAt ? dateTimeOffset(expiresAt) : undefined
    if (!offerNumber.trim() || offerNumber.trim().length > 50 || !title.trim() || title.trim().length > 200
      || !Number.isSafeInteger(parsedDepartment) || parsedDepartment < 1
      || currencyCode.length > 3 || salaryBasis.length > 10
      || (proposedSalary && (parsedSalary === undefined || !Number.isFinite(parsedSalary) || parsedSalary < 0))
      || (expiresAt && !expiry)) {
      setValidationError(t('recruitment.offerFieldsInvalid'))
      return
    }
    await onSave({
      offerNumber: offerNumber.trim(),
      offeredJobTitle: title.trim(),
      departmentId: parsedDepartment,
      ...(proposedStartDate ? { proposedStartDate } : {}),
      ...(currencyCode ? { currencyCode } : {}),
      ...(salaryBasis ? { salaryBasis } : {}),
      ...(parsedSalary === undefined ? {} : { proposedSalary: parsedSalary }),
      ...(expiry ? { expiresAt: expiry } : {}),
    })
  }

  return <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="create-offer-title">
    <div className="modal-head"><div><span className="section-kicker">{t('recruitment.offers')}</span><h2 id="create-offer-title">{t('recruitment.createOffer')}</h2></div>
      <button className="icon-button" onClick={onClose} disabled={saving} aria-label={t('action.close')}>×</button></div>
    <form onSubmit={submit} noValidate><div className="form-grid">
      <label className="form-field"><span>{t('recruitment.offerNumber')} *</span><input maxLength={50} value={offerNumber} onChange={(event) => setOfferNumber(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.jobTitle')} *</span><input maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.departmentId')} *</span><input type="number" min="1" step="1" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.targetStartDate')}</span><input type="date" value={proposedStartDate} onChange={(event) => setProposedStartDate(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.proposedSalary')}</span><input type="number" min="0" step="any" value={proposedSalary} onChange={(event) => setProposedSalary(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.currencyCode')}</span><input maxLength={3} value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.salaryBasis')}</span><input maxLength={10} value={salaryBasis} onChange={(event) => setSalaryBasis(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.offerExpiresAt')}</span><input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
    </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {validationError && <div className="form-error" role="alert">{validationError}</div>}
      <div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button>
        <button type="submit" className="button button-primary" disabled={saving}>{saving ? t('common.saving') : t('recruitment.createOffer')}</button></div>
    </form>
  </section></div>
}
