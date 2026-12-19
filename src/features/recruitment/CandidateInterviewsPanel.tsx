import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { AuthSession } from '../../auth/session'
import { apiErrorMessage } from '../../api/client'
import type { CandidateApplicationResponse, CandidateInterviewResponse } from '../../api/contracts'
import { recruitmentApi } from '../../api/service'
import { usePreferences } from '../../preferences'

type Props = {
  application: CandidateApplicationResponse
  session: AuthSession
  onUnauthorized: () => void
}

function dateTimeLabel(value: string, lang: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function dateTimeOffset(value: string): string | undefined {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function CandidateInterviewsPanel({ application, session, onUnauthorized }: Props) {
  const { t, lang } = usePreferences()
  const [interviews, setInterviews] = useState<CandidateInterviewResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const [completing, setCompleting] = useState<CandidateInterviewResponse | null>(null)

  const load = useCallback(async () => {
    if (application.id === undefined) return
    setLoading(true)
    setError(null)
    try {
      setInterviews(await recruitmentApi.listCandidateInterviews(session, application.id, onUnauthorized))
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
    } finally {
      setLoading(false)
    }
  }, [application.id, onUnauthorized, session, t])

  useEffect(() => { void load() }, [load])

  const schedule = async (input: {
    scheduledStart: string
    scheduledEnd: string
    timeZoneId: string
    interviewMode: string
    locationOrMeetingLink?: string
  }) => {
    if (application.id === undefined) return false
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const created = await recruitmentApi.scheduleCandidateInterview(session, application.id, {
        candidateApplicationId: application.id,
        ...input,
      }, onUnauthorized)
      setInterviews((current) => [...current, created])
      setScheduling(false)
      setNotice(t('recruitment.interviewScheduled'))
      return true
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
      return false
    } finally {
      setSaving(false)
    }
  }

  const complete = async (interview: CandidateInterviewResponse, result: string, notes: string) => {
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await recruitmentApi.completeCandidateInterview(session, interview.id, {
        result,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }, onUnauthorized)
      setInterviews((current) => current.map((item) => item.id === updated.id ? updated : item))
      setCompleting(null)
      setNotice(t('recruitment.interviewCompleted'))
      return true
    } catch (requestError) {
      setError(apiErrorMessage(requestError, t))
      return false
    } finally {
      setSaving(false)
    }
  }

  return <section className="surface" aria-label={`${t('recruitment.interviews')}: ${application.fullName || application.id}`}>
    <div className="section-head">
      <div><span className="section-kicker">{t('recruitment.interviews')}</span><h3>{t('recruitment.interviews')}</h3></div>
      <button className="button button-ghost" onClick={() => { setError(null); setScheduling(true) }} disabled={saving || application.id === undefined}>
        {t('recruitment.scheduleInterview')}
      </button>
    </div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {notice && <div className="auth-success" role="status">{notice}</div>}
    {loading ? <p role="status">{t('common.loading')}</p>
      : interviews.length === 0 ? <p className="dashboard-empty">{t('recruitment.interviewsEmpty')}</p>
        : <div className="table-wrap"><table className="projects-table">
          <thead><tr>
            <th>{t('recruitment.scheduledStart')}</th><th>{t('recruitment.scheduledEnd')}</th>
            <th>{t('recruitment.interviewMode')}</th><th>{t('recruitment.interviewStatus')}</th>
            <th>{t('recruitment.interviewResult')}</th><th>{t('table.action')}</th>
          </tr></thead>
          <tbody>{interviews.map((interview) => <tr key={interview.id}>
            <td>{dateTimeLabel(interview.scheduledStart, lang === 'ar' ? 'ar' : 'en')}</td>
            <td>{dateTimeLabel(interview.scheduledEnd, lang === 'ar' ? 'ar' : 'en')}</td>
            <td>{interview.mode || '—'}</td><td>{interview.status || '—'}</td><td>{interview.result || '—'}</td>
            <td><button className="button button-ghost" onClick={() => { setError(null); setCompleting(interview) }} disabled={saving || Boolean(interview.result)}>
              {t('recruitment.completeInterview')}
            </button></td>
          </tr>)}</tbody>
        </table></div>}
    {scheduling && <InterviewScheduleDialog onClose={() => setScheduling(false)} onSave={schedule} saving={saving} error={error} />}
    {completing && <InterviewCompleteDialog interview={completing} onClose={() => setCompleting(null)} onSave={(result, notes) => complete(completing, result, notes)} saving={saving} error={error} />}
  </section>
}

function InterviewScheduleDialog({ onClose, onSave, saving, error }: {
  onClose: () => void
  onSave: (input: { scheduledStart: string; scheduledEnd: string; timeZoneId: string; interviewMode: string; locationOrMeetingLink?: string }) => Promise<boolean>
  saving: boolean
  error: string | null
}) {
  const { t } = usePreferences()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [timeZoneId, setTimeZoneId] = useState('')
  const [mode, setMode] = useState('')
  const [location, setLocation] = useState('')
  const [validationError, setValidationError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const scheduledStart = dateTimeOffset(start)
    const scheduledEnd = dateTimeOffset(end)
    if (!scheduledStart || !scheduledEnd || new Date(scheduledStart) >= new Date(scheduledEnd)
      || !timeZoneId.trim() || !mode.trim() || mode.trim().length > 20
      || timeZoneId.trim().length > 100 || location.trim().length > 1000) {
      setValidationError(t('recruitment.interviewFieldsInvalid'))
      return
    }
    await onSave({
      scheduledStart,
      scheduledEnd,
      timeZoneId: timeZoneId.trim(),
      interviewMode: mode.trim(),
      ...(location.trim() ? { locationOrMeetingLink: location.trim() } : {}),
    })
  }

  return <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="schedule-interview-title">
    <div className="modal-head"><div><span className="section-kicker">{t('recruitment.interviews')}</span><h2 id="schedule-interview-title">{t('recruitment.scheduleInterview')}</h2></div>
      <button className="icon-button" onClick={onClose} disabled={saving} aria-label={t('action.close')}>×</button></div>
    <form onSubmit={submit} noValidate><div className="form-grid">
      <label className="form-field"><span>{t('recruitment.scheduledStart')} *</span><input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.scheduledEnd')} *</span><input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.timeZoneId')} *</span><input maxLength={100} value={timeZoneId} onChange={(event) => setTimeZoneId(event.target.value)} /></label>
      <label className="form-field"><span>{t('recruitment.interviewMode')} *</span><input maxLength={20} value={mode} onChange={(event) => setMode(event.target.value)} /></label>
      <label className="form-field form-field-wide"><span>{t('recruitment.locationOrMeetingLink')}</span><input maxLength={1000} value={location} onChange={(event) => setLocation(event.target.value)} /></label>
    </div>
      <p className="dashboard-data-note">{t('recruitment.interviewModeNote')}</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      {validationError && <div className="form-error" role="alert">{validationError}</div>}
      <div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button>
        <button type="submit" className="button button-primary" disabled={saving}>{saving ? t('common.saving') : t('recruitment.scheduleInterview')}</button></div>
    </form>
  </section></div>
}

function InterviewCompleteDialog({ interview, onClose, onSave, saving, error }: {
  interview: CandidateInterviewResponse
  onClose: () => void
  onSave: (result: string, notes: string) => Promise<boolean>
  saving: boolean
  error: string | null
}) {
  const { t } = usePreferences()
  const [result, setResult] = useState('')
  const [notes, setNotes] = useState('')
  const [validationError, setValidationError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!result.trim() || result.trim().length > 30 || notes.length > 4000) {
      setValidationError(t('recruitment.interviewResultInvalid'))
      return
    }
    await onSave(result.trim(), notes)
  }
  return <div className="modal-backdrop" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="complete-interview-title">
    <div className="modal-head"><div><span className="section-kicker">{t('recruitment.interviews')}</span><h2 id="complete-interview-title">{t('recruitment.completeInterview')}</h2></div>
      <button className="icon-button" onClick={onClose} disabled={saving} aria-label={t('action.close')}>×</button></div>
    <form onSubmit={submit} noValidate><div className="form-grid">
      <label className="form-field form-field-wide"><span>{t('recruitment.interviewResult')} *</span><input maxLength={30} value={result} onChange={(event) => setResult(event.target.value)} /></label>
      <label className="form-field form-field-wide"><span>{t('recruitment.interviewNotes')}</span><textarea rows={4} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    </div>
      <p className="dashboard-data-note">{t('recruitment.interviewResultNote')}</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      {validationError && <div className="form-error" role="alert">{validationError}</div>}
      <div className="modal-actions"><button type="button" className="button button-ghost" onClick={onClose} disabled={saving}>{t('action.cancel')}</button>
        <button type="submit" className="button button-primary" disabled={saving}>{saving ? t('common.saving') : t('recruitment.completeInterview')}</button></div>
    </form>
  </section></div>
}
