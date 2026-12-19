import { useCallback, useEffect, useState } from 'react'
import type { AuthSession } from '../../auth/session'
import { apiErrorMessage } from '../../api/client'
import type { HrDashboardReport, HrReportGroup } from '../../api/contracts'
import { reportApi } from '../../api/service'
import { usePreferences } from '../../preferences'

type Props = {
  session: AuthSession
  onUnauthorized: () => void
  canViewReports: boolean
  canOpenEmployees: boolean
  canOpenRecruitment: boolean
  canOpenHiringRequests: boolean
  heading: string
  onOpenEmployees: () => void
  onOpenRecruitment: () => void
  onOpenHiringRequests: () => void
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function initialRange(): { from: string; to: string } {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - 30)
  return { from: isoDate(from), to: isoDate(to) }
}

function ReportGroups({ title, groups, emptyLabel }: { title: string; groups: HrReportGroup[] | null | undefined; emptyLabel: string }) {
  const { lang } = usePreferences()
  const validGroups = (groups ?? []).filter((group) => typeof group.count === 'number' && group.count >= 0)
  const max = Math.max(1, ...validGroups.map((group) => group.count ?? 0))

  return <section className="surface hr-report-groups">
    <h2>{title}</h2>
    {validGroups.length === 0
      ? <p className="dashboard-empty">{emptyLabel}</p>
      : <ul>{validGroups.map((group, index) => {
        const name = group.name?.trim() || group.code?.trim() || (lang === 'ar' ? 'غير محدد' : 'Unspecified')
        const count = group.count ?? 0
        return <li key={`${group.code ?? name}-${index}`}>
          <div className="hr-report-group-heading"><span>{name}</span><strong>{count}</strong></div>
          <div className="hr-report-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (count / max) * 100)}%` }} /></div>
        </li>
      })}</ul>}
  </section>
}

export function HrDashboardPage({
  session,
  onUnauthorized,
  canViewReports,
  canOpenEmployees,
  canOpenRecruitment,
  canOpenHiringRequests,
  heading,
  onOpenEmployees,
  onOpenRecruitment,
  onOpenHiringRequests,
}: Props) {
  const { lang, t } = usePreferences()
  const [range, setRange] = useState(initialRange)
  const [report, setReport] = useState<HrDashboardReport | null>(null)
  const [loading, setLoading] = useState(canViewReports)
  const [error, setError] = useState<string | null>(null)

  const loadReport = useCallback(async (signal?: AbortSignal) => {
    if (!canViewReports) {
      setLoading(false)
      setReport(null)
      return
    }
    setLoading(true)
    setError(null)
    setReport(null)
    try {
      const result = await reportApi.getHrDashboard(session, range, onUnauthorized, signal)
      setReport(result)
    } catch (requestError) {
      if (!signal?.aborted) setError(apiErrorMessage(requestError, t))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [canViewReports, onUnauthorized, range, session, t])

  useEffect(() => {
    const controller = new AbortController()
    void loadReport(controller.signal)
    return () => controller.abort()
  }, [loadReport])

  const today = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date())
  const metricItems = [
    { key: 'totalEmployees', label: lang === 'ar' ? 'إجمالي الموظفين' : 'Total employees', target: canOpenEmployees ? onOpenEmployees : undefined },
    { key: 'activeEmployees', label: lang === 'ar' ? 'الموظفون النشطون' : 'Active employees', target: canOpenEmployees ? onOpenEmployees : undefined },
    { key: 'pendingHiringRequests', label: lang === 'ar' ? 'طلبات التعيين المعلقة' : 'Pending hiring requests', target: canOpenHiringRequests ? onOpenHiringRequests : undefined },
    { key: 'rejectedHiringRequests', label: lang === 'ar' ? 'طلبات التعيين المرفوضة' : 'Rejected hiring requests', target: canOpenHiringRequests ? onOpenHiringRequests : undefined },
    { key: 'newHiresLast30Days', label: lang === 'ar' ? 'تعيينات آخر 30 يومًا' : 'Hires in the last 30 days', target: canOpenEmployees ? onOpenEmployees : undefined },
    { key: 'inactiveEmployees', label: lang === 'ar' ? 'الموظفون غير النشطين' : 'Inactive employees', target: canOpenEmployees ? onOpenEmployees : undefined },
    { key: 'terminationsLast30Days', label: lang === 'ar' ? 'إنهاءات آخر 30 يومًا' : 'Terminations in the last 30 days', target: canOpenEmployees ? onOpenEmployees : undefined },
  ] as const

  return <div className="page hr-dashboard-page">
    <div className="hr-dashboard-heading">
      <div>
        <p className="hr-dashboard-date">{today}</p>
        <h1>{heading}</h1>
        <p>{lang === 'ar' ? 'نظرة عامة على بيانات الموارد البشرية التي أعادها الخادم.' : 'Overview of HR data returned by the server.'}</p>
      </div>
      <div className="hr-dashboard-period">
        <label>
          <span>{lang === 'ar' ? 'من' : 'From'}</span>
          <input type="date" value={range.from} max={range.to} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} />
        </label>
        <label>
          <span>{lang === 'ar' ? 'إلى' : 'To'}</span>
          <input type="date" value={range.to} min={range.from} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} />
        </label>
        <button className="button button-ghost" type="button" onClick={() => void loadReport()} disabled={loading || !canViewReports}>
          {lang === 'ar' ? 'تحديث' : 'Refresh'}
        </button>
      </div>
    </div>

    <section className="hr-welcome-banner">
      <div>
        <span className="hr-welcome-eyebrow">{lang === 'ar' ? 'مساحة عمل الموارد البشرية' : 'Human resources workspace'}</span>
        <h2>{lang === 'ar' ? 'مرحبًا بك في نظام IOMSTO' : 'Welcome to IOMSTO'}</h2>
        <p>{lang === 'ar' ? 'تابع بيانات الموظفين وطلبات التعيين من مصدرها المعتمد.' : 'Review employee and hiring-request data from its authorized source.'}</p>
      </div>
      <div className="hr-welcome-actions">
        {canOpenEmployees && <button className="button button-primary" type="button" onClick={onOpenEmployees}>
          {lang === 'ar' ? 'قائمة الموظفين' : 'Employee directory'}
        </button>}
        {canOpenRecruitment && <button className="button button-light" type="button" onClick={onOpenRecruitment}>
          {lang === 'ar' ? 'طلبات التوظيف' : 'Recruitment'}
        </button>}
      </div>
    </section>

    {!canViewReports
      ? <p className="dashboard-data-note" role="note">{lang === 'ar'
        ? 'لا تتضمن صلاحيات هذه الجلسة صلاحية عرض تقارير الموارد البشرية؛ لم يُرسل طلب التقرير.'
        : 'This session lacks the HR reports permission. No report request was sent.'}</p>
      : <>
        <p className="dashboard-data-note">{lang === 'ar'
          ? 'المؤشرات أدناه مأخوذة من تقرير Backend. لا تُعرض أرقام نموذج Figma كبيانات حقيقية.'
          : 'The metrics below come from the Backend report. Figma prototype values are not shown as real data.'}</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        {loading
          ? <section className="surface placeholder-page" role="status"><p>{t('common.loading')}</p></section>
          : error && !report
            ? <section className="surface placeholder-page"><p>{error}</p><button className="button button-ghost" type="button" onClick={() => void loadReport()}>{t('common.retry')}</button></section>
            : report && <>
              <section className="hr-report-metrics" aria-label={lang === 'ar' ? 'مؤشرات الموارد البشرية' : 'HR metrics'}>
                {metricItems.map(({ key, label, target }) => {
                  const content = <>
                    <span className="hr-report-metric-label">{label}</span>
                    <strong dir="ltr">{report[key] ?? '—'}</strong>
                  </>
                  return target
                    ? <button className="surface hr-report-metric" key={key} type="button" onClick={target}>{content}</button>
                    : <article className="surface hr-report-metric" key={key}>{content}</article>
                })}
              </section>
              <div className="hr-report-grid">
                <ReportGroups
                  title={lang === 'ar' ? 'توزيع الموظفين حسب القسم' : 'Employees by department'}
                  groups={report.byDepartment}
                  emptyLabel={lang === 'ar' ? 'لا توجد بيانات أقسام في استجابة التقرير.' : 'No department breakdown was returned.'}
                />
                <ReportGroups
                  title={lang === 'ar' ? 'توزيع الموظفين حسب المسمى الوظيفي' : 'Employees by position'}
                  groups={report.byPosition}
                  emptyLabel={lang === 'ar' ? 'لا توجد بيانات مسميات وظيفية في استجابة التقرير.' : 'No position breakdown was returned.'}
                />
                <ReportGroups
                  title={lang === 'ar' ? 'حالة الموظفين' : 'Employee status'}
                  groups={report.byStatus}
                  emptyLabel={lang === 'ar' ? 'لا توجد بيانات حالات في استجابة التقرير.' : 'No status breakdown was returned.'}
                />
              </div>
            </>}
      </>}

    <section className="hr-development-note" role="note">
      <strong>{lang === 'ar' ? 'الوحدات غير المرتبطة قيد التطوير' : 'Unlinked modules are in development'}</strong>
      <span>{lang === 'ar'
        ? 'تظهر البيانات التي أعادها Backend فقط. لا يعيد عقد التقرير سجلات الحضور أو الإجازات أو الأنشطة الحديثة؛ لذلك لا تعرض اللوحة قيمًا تجريبية لهذه الأقسام.'
        : 'Only Backend-returned data is shown. The report contract does not return attendance, leave, or recent activity records, so this dashboard does not display prototype values for them.'}</span>
    </section>
  </div>
}
