import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { attendanceApi } from '@/api/services/attendance.ts'
import { authApi } from '@/api/services/auth.ts'
import { employeesApi } from '@/api/services/employees.ts'
import { notificationsApi } from '@/api/services/notifications.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import type { AttendanceCorrection, AttendanceCorrectionSubmission, AttendanceDay, AttendanceEvent } from '@/api/types/attendance.ts'
import type { NotificationResponse } from '@/api/types/notifications.ts'
import type { Account } from '@/domain/identity/identity.ts'
import { Avatar, Badge, BusyMark, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table } from '@/shared/components/hr-components.tsx'

type Props = { actor: Account; path: string; go: (path: string) => void; signOut: () => void | Promise<void>; signOutBusy: boolean; toast: (message: string) => void }
type PortalPage = 'dashboard' | 'attendance' | 'notifications' | 'projects' | 'tasks' | 'profile' | 'password'

const dateOnly = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const currentMonth = () => dateOnly().slice(0, 7)
const monthRange = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return { from: `${month}-01`, to: dateOnly(new Date(year, number, 0)) }
}
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const duration = (minutes: number) => `${Math.floor(minutes / 60)} س ${minutes % 60} د`
const eventName = (type: number) => ({ 1: 'حضور', 2: 'انصراف', 3: 'بدء استراحة', 4: 'نهاية استراحة' }[type] ?? `حدث ${type}`)
const statusName = (status: number) => ({ 1: 'حاضر', 2: 'غائب', 3: 'متأخر', 4: 'نصف يوم', 5: 'عن بُعد', 6: 'عطلة', 7: 'إجازة', 8: 'يوم راحة', 9: 'غير مكتمل' }[status] ?? `حالة ${status}`)
const correctionName = (status: number) => ({ 1: 'قيد المراجعة', 2: 'معتمد', 3: 'مرفوض', 4: 'ملغى', 5: 'معاد للتعديل' }[status] ?? `حالة ${status}`)

function IconTile({ name, tone = 'info' }: { name: string; tone?: 'info' | 'success' | 'warning' }) {
  const toneClass = tone === 'success' ? 'bg-success-soft text-success' : tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-info-soft text-info'
  return <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${toneClass}`}><Icon name={name} /></span>
}

function StateCard({ icon, title, description, action }: { icon: string; title: string; description: string; action?: ReactNode }) {
  return <div className={`${panel} flex min-h-60 flex-col items-center justify-center gap-3 px-5 py-9 text-center`}><IconTile name={icon} /><h2 className="text-xl font-bold text-brand">{title}</h2><p className="max-w-lg text-sm leading-7 text-muted">{description}</p>{action}</div>
}

function EmployeePortal({ actor, path, go, signOut, signOutBusy, toast }: Props) {
  const [employee, setEmployee] = useState<{ name: string; email?: string | null; phone?: string | null; employeeNumber?: string; department?: { departmentName: string } | null; jobTitle?: { jobTitleName: string } | null; hireDate?: string | null; employmentStatus?: string | null }>()
  const [month, setMonth] = useState(currentMonth)
  const [days, setDays] = useState<AttendanceDay[]>([])
  const [events, setEvents] = useState<AttendanceEvent[]>([])
  const [notifications, setNotifications] = useState<NotificationResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [notificationLoading, setNotificationLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notificationError, setNotificationError] = useState('')
  const [lastSubmission, setLastSubmission] = useState<AttendanceCorrection>()
  const [passwordMessage, setPasswordMessage] = useState('')

  const page = (path.split('?')[0].split('/')[1] || 'dashboard') as PortalPage
  const today = dateOnly()
  const todayEvents = events.filter(item => item.occurredAt.slice(0, 10) === today).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  const lastEvent = todayEvents.at(-1)
  const unread = notifications.filter(item => !item.readAt).length
  const canClock = month === currentMonth() && (!lastEvent || lastEvent.eventType === 2)
  const pageTitle = ({ dashboard: 'مساحتي الشخصية', attendance: 'الحضور والانصراف', notifications: 'الإشعارات', projects: 'المشاريع', tasks: 'مهامي', profile: 'الملف الوظيفي', password: 'تغيير كلمة المرور' } satisfies Record<PortalPage, string>)[page] ?? 'مساحتي الشخصية'

  async function loadAttendance() {
    setLoading(true); setError('')
    const range = monthRange(month)
    const result = await Promise.allSettled([attendanceApi.days(range.from, range.to), attendanceApi.events(range.from, range.to)])
    const failures: string[] = []
    if (result[0].status === 'fulfilled') setDays(result[0].value as AttendanceDay[]); else failures.push(apiErrorMessage(result[0].reason))
    if (result[1].status === 'fulfilled') setEvents(result[1].value as AttendanceEvent[]); else failures.push(apiErrorMessage(result[1].reason))
    setError(failures.join(' ')); setLoading(false)
  }

  useEffect(() => { void employeesApi.get(actor.employeeId).then(setEmployee).catch(reason => setError(apiErrorMessage(reason))) }, [actor.employeeId])
  useEffect(() => { void loadAttendance() }, [month, actor.id])
  useEffect(() => {
    let active = true
    setNotificationLoading(true); setNotificationError('')
    void notificationsApi.list().then(result => { if (active) setNotifications(result.items) }).catch(reason => { if (active) setNotificationError(apiErrorMessage(reason)) }).finally(() => { if (active) setNotificationLoading(false) })
    return () => { active = false }
  }, [actor.id])

  async function record(type: 1 | 2) {
    setSaving(true); setError('')
    try { await attendanceApi.recordEvent({ eventType: String(type), occurredAt: new Date().toISOString(), sourceReference: 'IOMSTO_WEB' }); toast(type === 1 ? 'تم تسجيل الحضور عبر Backend.' : 'تم تسجيل الانصراف عبر Backend.'); await loadAttendance() }
    catch (reason) { setError(apiErrorMessage(reason)) } finally { setSaving(false) }
  }

  async function submitCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); const dayId = Number(data.get('attendanceDayId')); const kind = Number(data.get('correctionType')) as 1 | 3; const reason = String(data.get('reason') ?? '').trim()
    if (!dayId || !reason) { setError('اختر يومًا مسجلًا واكتب سبب التصحيح.'); return }
    if (kind === 1 && !data.get('proposedOccurredAt')) { setError('أدخل وقت الحدث المقترح.'); return }
    const proposedMinutes = Number(data.get('proposedWorkedMinutes'))
    const request: AttendanceCorrectionSubmission = kind === 1
      ? { correctionType: kind, reason, proposedOccurredAt: new Date(String(data.get('proposedOccurredAt'))).toISOString(), proposedEventType: Number(data.get('proposedEventType')) as 1 | 2 }
      : { correctionType: kind, reason, proposedWorkedMinutes: proposedMinutes }
    if (kind === 3 && (!Number.isInteger(proposedMinutes) || proposedMinutes < 0 || proposedMinutes > 1440)) { setError('أدخل عدد دقائق صحيحًا بين 0 و1440.'); return }
    setSaving(true); setError('')
    try { const created = await attendanceApi.submitCorrection(dayId, request) as AttendanceCorrection; setLastSubmission(created); toast('تم إرسال طلب التصحيح إلى Workflow في Backend.'); await loadAttendance() }
    catch (reason) { setError(apiErrorMessage(reason)) } finally { setSaving(false) }
  }

  async function markRead(item: NotificationResponse) {
    if (item.readAt) return
    try { await notificationsApi.markRead(item.id); setNotifications(current => current.map(value => value.id === item.id ? { ...value, readAt: new Date().toISOString() } : value)) }
    catch (reason) { setNotificationError(apiErrorMessage(reason)) }
  }

  async function markAllRead() {
    try { await notificationsApi.markAllRead(); setNotifications(current => current.map(item => ({ ...item, readAt: item.readAt ?? new Date().toISOString() }))) }
    catch (reason) { setNotificationError(apiErrorMessage(reason)) }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPasswordMessage(''); setError(''); const data = new FormData(event.currentTarget); const next = String(data.get('password') ?? ''); const confirm = String(data.get('confirm') ?? '')
    if (next.length < 8 || next !== confirm) { setError('تأكد من تطابق كلمتي المرور وأن لا تقل عن 8 أحرف.'); return }
    setSaving(true); try { await authApi.changePassword({ currentPassword: String(data.get('current') ?? ''), newPassword: next }); setPasswordMessage('تم تغيير كلمة المرور عبر Backend.'); event.currentTarget.reset() } catch (reason) { setError(apiErrorMessage(reason)) } finally { setSaving(false) }
  }

  const nav = [
    ['dashboard', 'مساحتي الشخصية', 'grid'], ['attendance', 'الحضور والانصراف', 'clock'], ['notifications', `الإشعارات${unread ? ` (${unread})` : ''}`, 'bell'],
    ['projects', 'المشاريع', 'briefcase'], ['tasks', 'مهامي', 'clipboard'], ['profile', 'الملف الوظيفي', 'file'], ['password', 'تغيير كلمة المرور', 'shield'],
  ] as const
  const employeeName = employee?.name ?? actor.name
  const employeeSummary = `${employee?.jobTitle?.jobTitleName ?? 'موظف'} · ${employee?.department?.departmentName ?? actor.departmentName ?? '—'}`
  const monthlyHours = useMemo(() => duration(days.reduce((sum, item) => sum + item.workedMinutes, 0)), [days])

  function dashboard() {
    return <div className="space-y-5">
      <section className="relative isolate overflow-hidden rounded-panel border border-brand/30 bg-brand p-6 text-white shadow-raised sm:p-8"><div className="relative max-w-2xl"><p className="mb-3 font-semibold text-mint">بوابة الموظف</p><h1 className="text-3xl font-bold sm:text-4xl">مرحبًا بك في مساحة عملك</h1><p className="mt-2 text-[#d5e1ea]">تابع حضورك وإشعاراتك وملفك الوظيفي من مكان واحد.</p><div className="mt-5 flex flex-wrap gap-2">{canClock && <button className={`${primary} bg-mint text-night hover:bg-mint/80`} disabled={saving} onClick={() => void record(lastEvent ? 2 : 1)}><Icon name="clock" size={18} />{lastEvent ? 'تسجيل الانصراف' : 'تسجيل الحضور'}</button>}<button className={`${secondary} border-white/30 bg-transparent text-white hover:bg-white/10`} onClick={() => go('/profile')}><Icon name="user" size={18} />فتح الملف</button></div></div></section>
      <section><h2 className="mb-3 text-lg font-bold">مؤشرات سريعة</h2><div className="grid gap-3 sm:grid-cols-3"><button className={`${panel} p-4 text-start hover:border-brand`} onClick={() => go('/attendance')}><IconTile name="clock" tone="success" /><p className="mt-3 text-sm text-muted">ساعات هذا الشهر</p><strong className="text-xl text-brand">{monthlyHours}</strong></button><button className={`${panel} p-4 text-start hover:border-brand`} onClick={() => go('/notifications')}><IconTile name="bell" /><p className="mt-3 text-sm text-muted">الإشعارات غير المقروءة</p><strong className="text-xl text-brand">{unread}</strong></button><button className={`${panel} p-4 text-start hover:border-brand`} onClick={() => go('/projects')}><IconTile name="briefcase" tone="warning" /><p className="mt-3 text-sm text-muted">المشاريع والمهام</p><strong className="text-xl text-brand">غير متاحة</strong></button></div></section>
      <div className="grid gap-4 xl:grid-cols-2"><section className={`${panel} p-5`}><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-brand">حضور اليوم</h2><p className="mt-1 text-sm text-muted">{new Date().toLocaleDateString('ar-SA')}</p></div><Badge status={lastEvent ? 'حاضر' : 'لم يُسجّل بعد'} /></div><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-3"><p className="text-sm text-muted">آخر حضور</p><strong>{lastEvent?.eventType === 1 ? formatDate(lastEvent.occurredAt) : '—'}</strong></div><div className="rounded-xl bg-canvas p-3"><p className="text-sm text-muted">آخر انصراف</p><strong>{lastEvent?.eventType === 2 ? formatDate(lastEvent.occurredAt) : '—'}</strong></div></div><button className={`${secondary} mt-4`} onClick={() => go('/attendance')}>عرض سجل الحضور</button></section><section className={`${panel} p-5`}><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-brand">الإشعارات الأخيرة</h2><button className="text-sm font-semibold text-primary hover:underline" onClick={() => go('/notifications')}>عرض الكل</button></div>{notifications.slice(0, 3).length ? <div className="mt-3 divide-y divide-line">{notifications.slice(0, 3).map(item => <button key={item.id} className="flex w-full gap-3 py-3 text-start" onClick={() => void markRead(item)}><IconTile name="bell" /><span><strong>{item.title}</strong><span className="block text-sm text-muted">{item.body}</span></span></button>)}</div> : <p className="mt-8 text-center text-muted">لا توجد إشعارات للعرض.</p>}</section></div>
    </div>
  }

  function attendance() {
    return <div className="space-y-5"><Heading title="الحضور والانصراف" desc="سجلاتك الشخصية من Backend، دون إنشاء بيانات محلية." action={<Label name="شهر الدوام"><input type="month" className={`${field} w-auto`} value={month} onChange={event => setMonth(event.target.value || currentMonth())} /></Label>} />{error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}<button className={`${secondary} ms-2`} onClick={() => void loadAttendance()}>إعادة المحاولة</button></div>}{loading ? <p role="status" aria-busy="true"><BusyMark /> جارٍ تحميل بيانات Backend…</p> : <><section className={`${panel} p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">تسجيل الدوام</h2><p className="mt-1 text-sm text-muted">يُسجّل الحدث الحالي عبر Endpoint الحضور المتاح.</p></div>{canClock && <button className={primary} disabled={saving} onClick={() => void record(lastEvent ? 2 : 1)}>{lastEvent ? 'تسجيل الانصراف' : 'تسجيل الحضور'}</button>}</div></section><section className={`${panel} space-y-3 p-5`}><h2 className="text-lg font-bold">طلب تصحيح حضور</h2><form className="grid gap-3 sm:grid-cols-2" onSubmit={submitCorrection}><Label name="اليوم"><select name="attendanceDayId" className={field} required defaultValue=""><option value="">اختر يومًا مسجلًا</option>{days.map(day => <option key={day.attendanceDayId} value={day.attendanceDayId}>{day.workDate} · {statusName(day.attendanceStatus)}</option>)}</select></Label><Label name="نوع التصحيح"><select name="correctionType" className={field} defaultValue="1"><option value="1">إضافة حدث حضور أو انصراف</option><option value="3">تعديل ملخص دقائق العمل</option></select></Label><Label name="نوع الحدث المقترح"><select name="proposedEventType" className={field} defaultValue="1"><option value="1">حضور</option><option value="2">انصراف</option></select></Label><Label name="وقت الحدث المقترح"><input name="proposedOccurredAt" type="datetime-local" className={field} /></Label><Label name="الدقائق المقترحة"><input name="proposedWorkedMinutes" type="number" min="0" max="1440" className={field} /></Label><Label name="سبب التصحيح"><textarea name="reason" required maxLength={2000} className={`${field} py-2`} /></Label><button className={primary} disabled={saving}>إرسال طلب التصحيح</button></form>{lastSubmission && <p role="status" className="rounded-xl bg-success-soft p-3 text-success">تم إرسال الطلب #{lastSubmission.attendanceCorrectionId} · {correctionName(lastSubmission.correctionStatus)}.</p>}</section><section className={`${panel} space-y-3 p-5`}><h2 className="text-lg font-bold">أيام الحضور</h2>{days.length ? <Table headers={['التاريخ', 'أول حضور', 'آخر انصراف', 'ساعات العمل', 'التأخير', 'الحالة']} rows={days.map(day => [day.workDate, formatDate(day.firstClockIn), formatDate(day.lastClockOut), duration(day.workedMinutes), duration(day.lateMinutes), <Badge key={day.attendanceDayId} status={statusName(day.attendanceStatus)} />])} /> : <p className="text-muted">لا توجد أيام حضور في الفترة المحددة.</p>}</section><section className={`${panel} space-y-3 p-5`}><h2 className="text-lg font-bold">الأحداث الخام</h2>{events.length ? <Table headers={['الحدث', 'وقت الحدث', 'وقت الاستلام']} rows={[...events].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).map(item => [eventName(item.eventType), formatDate(item.occurredAt), formatDate(item.receivedAt)])} /> : <p className="text-muted">لا توجد أحداث مسجلة.</p>}</section></>}</div>
  }

  function profile() {
    return <div className="space-y-5"><Heading title="الملف الوظيفي" desc="البيانات المتاحة لحسابك من Backend." /><section className={`${panel} flex flex-wrap items-center gap-3 p-5`}><Avatar name={employeeName} large /><div><h2 className="text-xl font-bold">{employeeName}</h2><p className="text-muted">{employeeSummary}</p></div></section>{employee ? <dl className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}><div><dt className="text-muted">البريد الإلكتروني</dt><dd className="font-semibold" dir="ltr">{employee.email || '—'}</dd></div><div><dt className="text-muted">رقم الجوال</dt><dd className="font-semibold" dir="ltr">{employee.phone || '—'}</dd></div><div><dt className="text-muted">الرقم الوظيفي</dt><dd className="font-semibold" dir="ltr">{employee.employeeNumber || actor.employeeId}</dd></div><div><dt className="text-muted">تاريخ المباشرة</dt><dd className="font-semibold">{employee.hireDate || '—'}</dd></div></dl> : <p role="status"><BusyMark /> جارٍ تحميل الملف الوظيفي…</p>}</div>
  }

  function notificationsPage() {
    return <div className="space-y-5"><Heading title="الإشعارات" desc={`${unread} غير مقروءة من صندوق Backend.`} action={unread > 0 && <button className={secondary} onClick={() => void markAllRead()}>تحديد الكل كمقروء</button>} />{notificationError && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{notificationError}</div>}{notificationLoading ? <p role="status"><BusyMark /> جارٍ تحميل الإشعارات…</p> : notifications.length ? <div className={`${panel} divide-y divide-line`}>{notifications.map(item => <button key={item.id} className={`flex w-full items-start gap-3 p-4 text-start hover:bg-canvas ${item.readAt ? 'opacity-70' : ''}`} onClick={() => void markRead(item)}><IconTile name="bell" /><span><strong>{item.title}</strong><span className="block text-sm text-muted">{item.body}</span><span className="mt-1 block text-xs text-muted">{formatDate(item.createdAt)}{!item.readAt && ' · غير مقروء'}</span></span></button>)}</div> : <StateCard icon="bell" title="لا توجد إشعارات" description="ستظهر إشعاراتك هنا عند توفرها من Backend." />}</div>
  }

  function password() {
    return <div className="space-y-5"><Heading title="تغيير كلمة المرور" desc="سيتم تنفيذ التغيير عبر خدمة المصادقة الحالية." /><form className={`${panel} max-w-xl space-y-3 p-5`} onSubmit={changePassword}><Label name="كلمة المرور الحالية"><input name="current" required type="password" autoComplete="current-password" className={field} /></Label><Label name="كلمة المرور الجديدة"><input name="password" required minLength={8} type="password" autoComplete="new-password" className={field} /></Label><Label name="تأكيد كلمة المرور"><input name="confirm" required minLength={8} type="password" autoComplete="new-password" className={field} /></Label><button className={primary} disabled={saving}>حفظ كلمة المرور</button>{passwordMessage && <p role="status" className="rounded-xl bg-success-soft p-3 text-success">{passwordMessage}</p>}</form></div>
  }

  const body = page === 'dashboard' ? dashboard() : page === 'attendance' ? attendance() : page === 'notifications' ? notificationsPage() : page === 'profile' ? profile() : page === 'password' ? password() : <StateCard icon="briefcase" title={`${pageTitle} غير متاحة حاليًا`} description="لا يوجد Backend مثبت لهذه الوحدة في المشروع الحالي، لذلك لم يتم اختلاق بيانات أو وظيفة وهمية." action={<button className={secondary} onClick={() => go('/dashboard')}>العودة إلى لوحة الموظف</button>} />
  return <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[250px_minmax(0,1fr)]"><aside className="hidden min-h-screen flex-col bg-brand text-white lg:flex"><div className="border-b border-white/15 p-5"><button className="text-start" onClick={() => go('/dashboard')}><strong className="block text-xl tracking-[.15em]" dir="ltr">IOMSTO</strong><span className="text-sm text-[#c9d8e2]">بوابة الموظف</span></button></div><nav className="flex-1 space-y-1 p-3" aria-label="تنقل الموظف">{nav.map(([key, label, icon]) => <button key={key} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start ${page === key ? 'bg-primary-hover text-white' : 'text-[#d8e3eb] hover:bg-primary-hover'}`} onClick={() => go(`/${key}`)}><Icon name={icon} size={18} /><span className="grow">{label}</span></button>)}</nav><div className="border-t border-white/15 p-3"><button className="flex w-full items-center gap-3 rounded-xl p-2 text-start hover:bg-primary-hover" onClick={() => go('/profile')}><Avatar name={employeeName} /><span><strong className="block">{employeeName}</strong><span className="text-sm text-[#c9d8e2]">{employeeSummary}</span></span></button><button disabled={signOutBusy} aria-busy={signOutBusy} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-start text-[#d8e3eb] hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70" onClick={() => void signOut()}><Icon name="logout" size={18} /> {signOutBusy ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}</button></div></aside><div className="min-w-0"><header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-xl"><div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center justify-between gap-3 px-3 py-2 sm:px-7"><div><p className="text-sm text-muted">مساحتي الشخصية</p><h1 className="font-bold text-brand">{pageTitle}</h1></div><div className="flex items-center gap-2"><button className={`${secondary} relative px-0`} aria-label={`الإشعارات: ${unread} غير مقروءة`} onClick={() => go('/notifications')}><Icon name="bell" size={18} />{unread > 0 && <span className="absolute end-2 top-2 size-2 rounded-full bg-gold ring-2 ring-surface" />}</button><button className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-raised" aria-label="فتح الملف الوظيفي" onClick={() => go('/profile')}><Avatar name={employeeName} /></button></div></div></header><main className="mx-auto max-w-[1280px] space-y-5 px-3 pb-8 pt-5 sm:px-7 sm:pt-7">{body}<p className="border-t border-line pt-4 text-sm text-muted">IOMSTO · البيانات المعروضة من Backend ولا توجد بيانات تجريبية ضمن هذه الواجهة.</p></main></div></div>
}

export default EmployeePortal
