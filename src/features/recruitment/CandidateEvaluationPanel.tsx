import { useRef, useState, type FormEvent } from 'react'
import { recruitmentApi } from '@/api/services/recruitment.ts'
import type { CandidateEvaluation } from '@/api/types/candidates.ts'
import type { CandidateApplication } from '@/api/types/candidates.ts'
import type { CandidateInterview } from '@/api/types/recruitment.ts'
import type { JobRequisitionLookups } from '@/api/types/requisitions.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label } from '@/shared/components/hr-components.tsx'

type EvaluationTemplate = JobRequisitionLookups['evaluationTemplates'][number]
type Props = {
  application: CandidateApplication
  interview: CandidateInterview
  template?: EvaluationTemplate
  evaluation?: CandidateEvaluation
  onSaved: (evaluation: CandidateEvaluation) => void
}

const recommendations = ['STRONG_HIRE', 'HIRE', 'HOLD', 'NO_HIRE']

export default function CandidateEvaluationPanel({ application, interview, template, evaluation, onSaved }: Props) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submitIntent = useRef(false)
  const [recommendation, setRecommendation] = useState(evaluation?.recommendation ?? '')
  const [notes, setNotes] = useState(evaluation?.evaluationNotes ?? '')
  const [scores, setScores] = useState<Record<number, string>>(() =>
    Object.fromEntries((evaluation?.items ?? []).map(item => [item.criterionId, String(item.score)])))
  const [comments, setComments] = useState<Record<number, string>>(() =>
    Object.fromEntries((evaluation?.items ?? []).map(item => [item.criterionId, item.comments ?? ''])))

  if (interview.status !== 'COMPLETED') return null
  if (!template?.criteria.length) {
    return <p className={`${panel} p-3 text-sm text-muted`}>لا يتوفر نموذج تقييم معتمد مرتبط بهذا الشاغر.</p>
  }
  const activeTemplate = template

  async function persist() {
    const items = activeTemplate.criteria.map(criterion => {
      const criterionId = criterion.recruitmentEvaluationCriterionId
      const rawScore = scores[criterionId]
      return {
        criterionId,
        score: rawScore === undefined || rawScore.trim() === '' ? Number.NaN : Number(rawScore),
        comments: comments[criterionId]?.trim() || undefined,
      }
    })
    const invalidItem = items.find((item, index) =>
      !Number.isFinite(item.score) || item.score < 0 || item.score > activeTemplate.criteria[index].maximumScore)
    if (invalidItem || !recommendation) {
      throw new Error('أكمل درجات جميع المعايير واختر التوصية قبل الحفظ.')
    }
    const request = {
      recommendation,
      evaluationNotes: notes.trim() || undefined,
      items,
    }
    return evaluation?.status === 'DRAFT'
      ? recruitmentApi.updateEvaluation(evaluation.id, request)
      : recruitmentApi.createEvaluation({
          ...request,
          candidateApplicationId: application.id,
          candidateInterviewId: interview.id,
          recruitmentEvaluationTemplateId: activeTemplate.recruitmentEvaluationTemplateId,
        })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submit = submitIntent.current
    submitIntent.current = false
    setSaving(true)
    setError('')
    try {
      const draft = await persist()
      const result = submit ? await recruitmentApi.submitEvaluation(draft.id) : draft
      onSaved(result)
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'أكمل درجات جميع المعايير واختر التوصية قبل الحفظ.'
        ? reason.message
        : apiErrorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  const readOnly = evaluation?.status === 'SUBMITTED'
  return <section className={`${panel} space-y-3 p-4`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-semibold">تقييم المقابلة · {activeTemplate.templateName}</h3>
        <p className="text-xs text-muted">النموذج والمعايير من إعدادات الـBackend المعتمدة.</p>
      </div>
      {evaluation && <Badge status={evaluation.status}/>}
    </div>
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-2 text-sm text-danger">{error}</p>}
    {readOnly ? <div className="space-y-2">
      <p>النتيجة الموزونة: <strong>{evaluation.overallScore ?? '—'}%</strong> · التوصية: <strong>{evaluation.recommendation ?? '—'}</strong></p>
      {evaluation.items.map(item => {
        const criterion = activeTemplate.criteria.find(candidate => candidate.recruitmentEvaluationCriterionId === item.criterionId)
        return <p key={item.criterionId} className="text-sm">{criterion?.criterionName ?? item.criterionId}: {item.score}/{criterion?.maximumScore ?? '—'}{item.comments ? ` · ${item.comments}` : ''}</p>
      })}
      {evaluation.evaluationNotes && <p className="text-sm text-muted">{evaluation.evaluationNotes}</p>}
    </div> : <form className="grid gap-3 sm:grid-cols-2" onSubmit={event => void save(event)}>
      {activeTemplate.criteria.map(criterion => {
        const criterionId = criterion.recruitmentEvaluationCriterionId
        return <div key={criterionId} className="rounded-lg border border-line p-3">
          <Label name={`${criterion.criterionName} · الوزن ${criterion.weightPercent}%`}>
            <input className={field} type="number" min="0" max={criterion.maximumScore} step="0.01" required
              value={scores[criterionId] ?? ''} onChange={event => setScores(previous => ({ ...previous, [criterionId]: event.target.value }))}/>
          </Label>
          <Label name="ملاحظة المعيار">
            <input className={field} maxLength={2000} value={comments[criterionId] ?? ''}
              onChange={event => setComments(previous => ({ ...previous, [criterionId]: event.target.value }))}/>
          </Label>
          <p className="mt-1 text-xs text-muted">الدرجة القصوى: {criterion.maximumScore}</p>
        </div>
      })}
      <Label name="التوصية">
        <select className={field} required value={recommendation} onChange={event => setRecommendation(event.target.value)}>
          <option value="">اختر التوصية</option>
          {recommendations.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      </Label>
      <Label name="ملاحظات التقييم"><textarea className={`${field} min-h-20`} maxLength={4000} value={notes} onChange={event => setNotes(event.target.value)}/></Label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button disabled={saving} type="submit" className={secondary}>{saving ? <BusyMark/> : null}حفظ مسودة التقييم</button>
        <button disabled={saving} type="submit" className={primary} onClick={() => { submitIntent.current = true }}>{saving ? <BusyMark/> : null}إرسال التقييم</button>
      </div>
    </form>}
    {!readOnly && <p className="text-xs text-muted">يتطلب الـBackend أن يكون المقيم عضوًا في لجنة المقابلة. صلاحية التقييم لا تغيّر حالة المرشح ولا تعتمد العرض أو تنشئ موظفًا.</p>}
  </section>
}
