import { useState } from 'react'
import { Label, Table } from '@/shared/components/hr-components.tsx'
import { Avatar, Badge, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { formatDay, isoDay, type Employee, type Entry } from '@/domain/hr/types.ts'
import { roles, type Account } from '@/domain/identity/identity.ts'
import { attendanceScope, attendanceStatus, canDecideCorrection, correctionScope, currentTime, event, idFor, lateMinutes, managesProject, payrollAttendance, validHours, workMinutes, writeAttendance, type Correction, type Project, type Rules } from '@/domain/operations/operations.ts'
import { History, OperationDialog, RequiredText, Stats, Tabs, Unavailable, value, type Dialog } from '@/shared/components/operations-ui.tsx'
import { attendanceDetails, calculateAttendanceStats, formatDuration } from '@/features/attendance/attendanceStats.ts'
import type { Service } from '@/domain/transactions/transactions.ts'

type Props = {
  actor: Account; path: string; people: Employee[]; accounts: Account[]; rows: Entry[]; corrections: Correction[]; rules: Rules; projects: Project[]; services: Service[];
  go: (p: string) => void; save: (e: Entry) => void; saveCorrection: (c: Correction) => void;
  updateRules: (rules: Rules) => void; notify: (target: string, text: string, path: string) => void; toast: (text: string) => void;
}
export function clockDialog(actor: Account, person: Employee | undefined, row: Entry | undefined, rules: Rules, save: Props['save'], toast: Props['toast']): Dialog | undefined {
  const today = isoDay()
  if (actor.role !== 'Employee' || person?.id !== actor.employeeId || person.status !== 'نشط' || person.date > today || row?.values?.out) return
  const checkout = Boolean(row?.values?.in)
  const title = checkout ? 'تسجيل الانصراف' : 'تسجيل الحضور'
  return {
    title, confirm:'تأكيد التسجيل', children:<p className="text-muted">سيُسجل الوقت الحالي من جهازك على سجل اليوم لحسابك فقط.</p>,
    submit:() => {
      if (isoDay() !== today || (row && (row.day !== today || row.employeeId !== person.id))) throw Error('هذا الإجراء غير متاح لسجل اليوم.')
      const now = currentTime()
      save(writeAttendance(person,today,checkout ? row!.values!.in : now,checkout ? now : '',actor,rules,title,row))
      toast(checkout ? 'تم تسجيل الانصراف.' : 'تم تسجيل الحضور.')
    },
  }
}
const base = '/attendance'
const duration = (mins: number) => `${Math.floor(mins / 60)} س ${mins % 60} د`
const states = ['حاضر', 'متأخر', 'غائب', 'بانتظار الانصراف', 'لم يسجّل بعد']
const recordPath = (id: string) => `${base}/${id}`
const requestPath = (id: string) => `${base}/correction/${id}`
const total = (rows: Entry[], fn: (row: Entry) => number) => rows.reduce((n,r) => n + fn(r), 0)
const hours = (e?: Entry) => <><Label name="وقت الحضور"><input required name="start" type="time" className={field} defaultValue={e?.values?.in || '08:00'}/></Label><Label name="وقت الانصراف"><input name="end" type="time" className={field} defaultValue={e?.values?.out || ''}/></Label></>

export default function Attendance({ actor, path, people, accounts, rows, corrections, rules, projects, services, go, save, saveCorrection, updateRules, notify, toast }: Props) {
  const [route, search] = path.split('?')
  const [view, id, extra] = route.split('/').slice(2)
  const params = new URLSearchParams(search)
  const [day, setDay] = useState(isoDay)
  const [month, setMonth] = useState(() => (actor.role === 'FinanceManager' ? isoDay(-1) : isoDay()).slice(0, 7))
  const [filter, setFilter] = useState('')
  const [projectId, setProjectId] = useState('')
  const [status, setStatus] = useState(() => states.find(s => s === params.get('status')) ?? '')
  const [exceptionsOnly, setExceptionsOnly] = useState(params.get('exception') === '1')
  const [pendingOnly, setPendingOnly] = useState(params.get('pending') === '1')
  const [dialog, setDialog] = useState<Dialog>()
  const today = isoDay()
  const self = actor.role === 'Employee'
  const officer = actor.role === 'HrOfficer'
  const manager = actor.role === 'HrManager'
  const lead = actor.role === 'TeamLead'
  const dept = actor.role === 'DepartmentHead'
  const managedProjects = projects.filter(p=>managesProject(actor,p))
  const attendanceProjects = projectId ? managedProjects.filter(p=>p.id===projectId) : managedProjects
  const scopedPeople = people.filter(e => attendanceScope(actor, people, e.id, attendanceProjects))
  const person = scopedPeople.find(e => e.id === actor.employeeId)
  const canClock = self && person?.status === 'نشط' && person.date <= today
  const scopedIds = new Set(scopedPeople.map(e=>e.id))
  const scoped = rows.filter(e => !!e.employeeId && scopedIds.has(e.employeeId))
  const requests = corrections.filter(c => correctionScope(actor, people, c))
  const record = scoped.find(e => e.id === view)
  const correction = requests.find(c => c.id === id)
  const personal = view === 'employee' ? scopedPeople.find(e => e.id === (id || actor.employeeId)) : undefined
  const todays = scoped.filter(e => e.day === today)
  const myToday = todays.find(e => e.employeeId === actor.employeeId)
  const recordStatus = (e: Entry) => attendanceStatus(e, rules)
  const abnormal = (e: Entry) => ['متأخر','غائب'].includes(recordStatus(e)) || Boolean(e.values?.in && !e.values.out && e.day !== today)
  const [periodYear, periodMonth] = month.split('-').map(Number)
  const periodEnd = new Date(periodYear, periodMonth, 0).getDate()
  const period = { from: `${month}-01`, to: `${month}-${String(periodEnd).padStart(2, '0')}` }
  const periodRows = scoped.filter(e => e.day?.startsWith(month))
  const periodLeaves = services.filter(item => item.employee && scopedIds.has(item.employee))
  const hasAttendanceData = periodRows.length > 0
  const hasLeaveData = services.some(item => item.kind === 'leave')
  const overviewStats = calculateAttendanceStats(periodRows, rules, period, periodLeaves)
  const lateDetails = attendanceDetails(periodRows, rules, period, recordStatus).filter(detail => detail.lateMinutes !== undefined && detail.lateMinutes > 0)
  const metric = (label: string, metricValue: string | number, icon: string, tone: string, description?: string) =>
    <article className={`${panel} border-s-4 ${tone} p-4 sm:p-5`}><div className="mb-3 grid size-10 place-items-center rounded-xl bg-canvas"><Icon name={icon}/></div><p className="font-medium text-muted">{label}</p><strong className="mt-1 block min-h-9 text-2xl leading-tight tabular-nums">{metricValue}</strong>{description && <p className="mt-2 text-xs text-muted">{description}</p>}</article>
  const attendanceMetrics = () => <>
    <section aria-labelledby="attendance-period-stats" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="attendance-period-stats" className="text-xl font-bold">إحصائيات الفترة</h2><p className="text-sm text-muted">من {formatDay(period.from)} إلى {formatDay(period.to)} · من السجلات المتاحة</p></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metric('أيام الحضور', hasAttendanceData ? overviewStats.attendanceDays : 'غير متاح', 'calendar', 'border-success', hasAttendanceData ? 'أيام فريدة لها وقت حضور فعلي' : 'لا توجد سجلات حضور متاحة من المصدر الحالي')}
        {metric('أيام الغياب المؤكد', overviewStats.confirmedAbsenceDays ?? 'غير متاح', 'alert', 'border-danger', overviewStats.confirmedAbsenceDays === undefined ? 'يلزم تقويم أيام العمل من النظام' : 'بعد استبعاد الإجازات المعتمدة')}
        {metric('أيام الإجازات المعتمدة', hasLeaveData ? overviewStats.leaveDays : 'غير متاح', 'file', 'border-info', hasLeaveData ? 'الطلبات المعتمدة فقط' : 'لا يوجد مصدر إجازات محمّل لهذه الصفحة')}
        {metric('أيام التأخير', hasAttendanceData ? overviewStats.lateDays : 'غير متاح', 'trend', 'border-warning', hasAttendanceData ? 'وفق بداية الدوام وفترة السماح المسجلتين' : 'لا توجد سجلات حضور متاحة من المصدر الحالي')}
        {metric('إجمالي مدة التأخير', hasAttendanceData ? formatDuration(overviewStats.totalLateMinutes) : 'غير متاح', 'clock', 'border-warning', 'لا تُجمع السجلات الناقصة أو المكررة')}
        {metric('متوسط التأخير', !hasAttendanceData || overviewStats.averageLateMinutes === undefined ? 'غير متاح' : formatDuration(overviewStats.averageLateMinutes), 'chart', 'border-warning', overviewStats.lateDays ? 'متوسط أيام التأخير المسجلة' : 'لا توجد أيام تأخير مكتملة')}
      </div>
    </section>
    <section className={`${panel} space-y-3 p-4 sm:p-5`} aria-labelledby="attendance-late-details">
      <div><h2 id="attendance-late-details" className="text-xl font-bold">تفاصيل التأخير اليومية</h2><p className="mt-1 text-sm text-muted">تُعرض المدة فقط عند توفر وقت الحضور وبداية الدوام من قواعد النظام.</p></div>
      {lateDetails.length ? <Table headers={['التاريخ واليوم', 'الحضور الفعلي', 'بداية الدوام المتوقعة', 'مدة التأخير', 'الحالة', 'الملاحظات']} rows={lateDetails.map(detail => [formatDay(detail.day), <bdi>{detail.actualIn}</bdi>, <bdi>{detail.expectedStart || 'غير متاح'}</bdi>, formatDuration(detail.lateMinutes), <Badge status={detail.status}/>, detail.note || '—'])}/> : <p className="text-muted">لا توجد سجلات تأخير مكتملة في الفترة المحددة.</p>}
    </section>
  </>
  if (actor.role === 'FinanceManager') {
    if (view !== undefined) return <Unavailable/>
    const impact = payrollAttendance(actor,rows,rules).filter(e=>e.day?.startsWith(month))
    return <div className="space-y-5">
      <Heading title="أثر الحضور على الرواتب" desc="قراءة فقط للسجلات المحالة لهذا الحساب في العرض، دون تفاصيل الدوام أو مبالغ الرواتب."/>
      <div className={`${panel} max-w-sm p-4`}><Label name="الشهر"><input className={field} type="month" value={month} onChange={e=>setMonth(e.target.value || today.slice(0,7))}/></Label></div>
      <Stats items={ [['السجلات المحالة',impact.length,'file'],['دقائق التأخير',total(impact,e=>lateMinutes(e,rules)),'clock'],['حالات الغياب',impact.filter(e=>recordStatus(e)==='غائب').length,'calendar']] }/>
      <Table headers={['الموظف','يوم الدوام','نوع الاستثناء','دقائق التأخير']} rows={impact.map(e=>[e.person,formatDay(e.day ?? e.date),<Badge status={recordStatus(e)}/>,lateMinutes(e,rules)||'—'])}/>
    </div>
  }
  const filtered = (view === 'day' ? scoped.filter(e => e.day === day) : scoped.filter(e =>
    e.day?.startsWith(month) && (!personal || e.employeeId === personal.id) && (view !== 'exceptions' || abnormal(e))))
    .filter(e => (!status || recordStatus(e) === status) && (!exceptionsOnly || abnormal(e)) && `${e.person} ${e.employeeId} ${e.dept}`.includes(filter.trim()))
    .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? ''))
  const tabs: [string, string][] = [[base,'لوحة الحضور'],[`${base}/day`,'سجل اليوم'],
    ...(self ? [[`${base}/employee`, 'سجلي الشهري']] as [string,string][] : []),
    [`${base}/exceptions`,'التأخيرات والغياب'],[`${base}/reports`,'التقارير'],
    ...(self ? [[`${base}/requests`, 'طلبات التصحيح']] as [string,string][] : []),
    ...(officer || manager || dept ? [[`${base}/requests`, 'مراجعة الطلبات']] as [string,string][] : []),
    ...(manager ? [[`${base}/policy`, 'سياسة الدوام']] as [string,string][] : []),
  ]
  const clock = () => setDialog(clockDialog(actor,person,myToday,rules,save,toast))
  function requestForm(entry?: Entry) {
    setDialog({ title: 'طلب تصحيح الحضور', confirm: 'إرسال إلى الموارد البشرية',
      children: <><Label name="يوم الدوام"><input required name="day" type="date" max={today} defaultValue={entry?.day ?? today} className={field}/></Label>{hours(entry)}<Label name="سبب التصحيح"><textarea required name="reason" className={`${field} py-2`}/></Label></>,
      submit: data => {
        const date = value(data, 'day'), start = value(data, 'start'), end = value(data, 'end')
        const reason = RequiredText(data, 'reason')
        if (!self || !person || !date || date > isoDay() || date < person.date) throw Error('اختر يوم دوام صالحًا ضمن فترة عملك.')
        if (requests.some(c => c.day === date && c.state === 'قيد المراجعة')) throw Error('يوجد طلب قيد المراجعة لهذا اليوم.')
        validHours(start, end)
        const c: Correction = { id: idFor('COR'), employeeId: person.id, owner: actor.id, reviewer: 'HrOfficer', day: date, start, end, reason, state: 'قيد المراجعة', history: [event(actor, 'إرسال طلب التصحيح', reason)] }
        saveCorrection(c); notify(c.reviewer, 'طلب تصحيح حضور بانتظار مراجعتك', requestPath(c.id)); go(requestPath(c.id)); toast('تم إرسال الطلب إلى مسؤول الموارد البشرية.')
      },
    })
  }
  function review(c: Correction, approve: boolean) {
    setDialog({ title: approve ? 'اعتماد تصحيح الحضور' : 'رفض طلب التصحيح', confirm: 'تأكيد القرار',
      children: <Label name="سبب القرار"><textarea required name="reason" className={`${field} py-2`}/></Label>,
      submit: d => {
        if (!canDecideCorrection(actor, c)) throw Error('هذا الطلب غير مسند إليك أو تمت مراجعته.')
        const reason = RequiredText(d, 'reason')
        const employee = scopedPeople.find(e => e.id === c.employeeId)
        if (!employee) throw Error('لا يمكن الوصول إلى سجل الموظف.')
        if (approve) save(writeAttendance(employee, c.day, c.start, c.end, actor, rules, 'تصحيح معتمد', scoped.find(e => e.employeeId === c.employeeId && e.day === c.day), `${c.id} · ${reason}`))
        const state = approve ? 'معتمد' : 'مرفوض'
        saveCorrection({ ...c, state, history: [...c.history, event(actor, state, reason)] })
        notify(c.owner, `طلب تصحيح الحضور: ${state}`, requestPath(c.id)); toast('تم حفظ القرار.')
      },
    })
  }
  function manage(entry?: Entry) {
    setDialog({ title: entry ? 'تعديل سجل الدوام' : 'إضافة سجل دوام', confirm: 'حفظ السجل',
      children: <>{!entry && <><Label name="الموظف"><select required name="employee" className={field}><option value="">اختر الموظف</option>{scopedPeople.map(e => <option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select></Label><Label name="اليوم"><input required name="day" type="date" max={today} defaultValue={today} className={field}/></Label></>}{hours(entry)}<Label name="سبب تسجيل التعديل"><textarea name="reason" required className={`${field} py-2`}/></Label></>,
      submit: d => {
        const employee = scopedPeople.find(e => e.id === (entry?.employeeId ?? value(d, 'employee')))
        const date = entry?.day ?? value(d, 'day')
        if (!officer || !employee || !date || date > isoDay() || date < employee.date) throw Error('تعذّر حفظ السجل؛ تحقق من نطاق الموظف وتاريخ الدوام.')
        if (!entry && scoped.some(e => e.employeeId === employee.id && e.day === date)) throw Error('يوجد سجل لهذا اليوم. افتح ذلك السجل لتعديله.')
        const saved = writeAttendance(employee, date, value(d, 'start'), value(d, 'end'), actor, rules, entry ? 'تعديل سجل الدوام' : 'إضافة سجل الدوام', entry, RequiredText(d, 'reason'))
        save(saved); go(recordPath(saved.id)); toast('تم حفظ سجل الدوام.')
        const target = accounts.find(a => a.employeeId === employee.id && a.role === 'Employee')
        if (target) notify(target.id, 'حدّثت الموارد البشرية سجل دوامك', recordPath(saved.id))
      },
    })
  }
  function flag(entry: Entry) {
    setDialog({ title: 'إحالة الحالة للموارد البشرية', confirm: 'إرسال المراجعة',
      children: <Label name="ملاحظة المراجعة"><textarea className={`${field} py-2`} required name="note"/></Label>,
      submit: d => {
        if (!lead || !scoped.includes(entry) || !abnormal(entry)) throw Error('الحالة غير متاحة للمراجعة.')
        const note = RequiredText(d, 'note')
        save({ ...entry, history: [...entry.history ?? [], event(actor, 'إحالة من قائد الفريق', note)] })
        notify('HrOfficer', `حالة حضور محالة من قائد الفريق: ${entry.person}`, recordPath(entry.id)); toast('تمت إحالة الحالة.')
      },
    })
  }
  function stats(entries: Entry[], overview = false) {
    return <Stats items={[
      [overview ? 'سجلات اليوم' : 'عدد السجلات', entries.length, 'users'],
      ['ساعات العمل', duration(total(entries, workMinutes)), 'clock'],
      ['التأخير', `${entries.filter(e => lateMinutes(e, rules) > 0).length} · ${total(entries, e => lateMinutes(e, rules))} د`, 'trend'],
      ['أيام الغياب المسجّلة', entries.filter(e => recordStatus(e) === 'غائب').length, 'calendar'],
    ]}/>
  }
  function table(entries: Entry[]) {
    return <Table headers={['الموظف', 'اليوم', 'الحضور', 'الانصراف', 'ساعات العمل', 'الحالة', 'السجل']}
      rows={entries.map(e => [<span className="flex items-center gap-2"><Avatar name={e.person}/><span><strong className="block">{e.person}</strong><span className="text-muted">{e.dept}</span></span></span>, formatDay(e.day ?? e.date), <bdi>{e.values?.in || '—'}</bdi>, <bdi>{e.values?.out || '—'}</bdi>, duration(workMinutes(e)), <Badge status={recordStatus(e)}/>, <button className={secondary} onClick={() => go(recordPath(e.id))}>التفاصيل</button>])}/>
  }
  function listing() {
    const title = view === 'day' ? 'سجل اليوم' : view === 'employee' ? `سجل الموظف · ${personal?.name}` : view === 'exceptions' ? 'التأخيرات والغياب' : 'تقارير الحضور'
    return <><Heading title={title} desc="تنعكس عوامل التصفية على السجلات والمؤشرات أدناه." action={officer && view === 'day' && <button className={primary} onClick={() => manage()}><Icon name="plus" size={16}/>إضافة سجل</button>}/>
      <div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}>
        {view === 'day' ? <Label name="تاريخ الدوام"><input className={field} type="date" value={day} onChange={e => setDay(e.target.value || today)}/></Label> : <Label name="الشهر"><input className={field} type="month" value={month} onChange={e => setMonth(e.target.value || today.slice(0,7))}/></Label>}
        <Label name="حالة الدوام"><select className={field} value={status} onChange={e => setStatus(e.target.value)}><option value="">كل الحالات</option>{states.map(s => <option key={s}>{s}</option>)}</select></Label>
        {!self && <Label name="البحث بالاسم أو الإدارة"><input className={field} type="search" value={filter} onChange={e => setFilter(e.target.value)}/></Label>}
        {actor.role === 'ProjectManager' && <Label name="المشروع"><select className={field} value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">كل مشاريعي</option>{managedProjects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></Label>}
        {view === 'day' && !self && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-brand" checked={exceptionsOnly} onChange={e => setExceptionsOnly(e.target.checked)}/> الاستثناءات فقط</label>}
      </div>
      {stats(filtered)}{table(filtered)}</>
  }
  function body() {
    if (extra !== undefined || (id !== undefined && !['employee','correction'].includes(view))) return <Unavailable/>
    if (!view) return <>
      <Heading title="لوحة الحضور والانصراف" desc={`تابع سجلات الدوام ضمن نطاق ${roles[actor.role][0]}.`} action={<span className="inline-flex items-center gap-2 text-muted"><Icon name="calendar" size={17} className="text-brand"/>{formatDay(today)}</span>}/>
      <section aria-label="وردية اليوم" className={`${panel} flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6`}>
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-wash text-brand"><Icon name="clock"/></span><div><h2 className="font-bold">وردية اليوم</h2><p className="text-muted">توقيت الدوام المحلي</p></div></div>
        <dl className="flex flex-wrap gap-x-7 gap-y-2">{(self ? [['الحضور',myToday?.values?.in || '—'],['الانصراف',myToday?.values?.out || '—']] : [['بدء الدوام',rules.start],['فترة السماح',`${rules.grace} دقيقة`]]).map(([label,time])=><div key={label}><dt className="text-muted">{label}</dt><dd className="text-lg leading-tight font-bold tabular-nums"><bdi>{time}</bdi></dd></div>)}</dl>
        {canClock && <div className="flex flex-wrap items-center gap-2">{!myToday?.values?.in ? <button className={primary} onClick={clock}><Icon name="clock" size={17}/>تسجيل الحضور</button> : !myToday.values.out ? <button className={primary} onClick={clock}>تسجيل الانصراف</button> : <Badge status="اكتمل تسجيل اليوم"/>}<button className={secondary} onClick={() => requestForm(myToday)}>طلب تصحيح</button></div>}
      </section>
      {attendanceMetrics()}
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">آخر سجلات الدوام</h2><button className={secondary} onClick={() => go(`${base}/day`)}>عرض سجل اليوم<Icon name="arrow" size={16}/></button></div>
      {table(todays.slice(0, 6))}
    </>
    if (['day','reports','exceptions'].includes(view) || (view === 'employee' && personal)) return listing()
    if (view === 'requests' && (self || officer || manager || dept)) return <><Heading title={self ? 'طلبات تصحيح الحضور' : 'مراجعة طلبات التصحيح'} desc={officer ? 'لا يمكن اتخاذ قرار إلا في الطلبات المحالة إليك.' : 'تابع حالة التصحيح وسجل القرارات.'} action={self && <button className={primary} onClick={() => requestForm()}>طلب تصحيح جديد</button>}/><label className={`${panel} flex min-h-11 items-center gap-2 px-4`}><input type="checkbox" className="size-5 accent-brand" checked={pendingOnly} onChange={e=>setPendingOnly(e.target.checked)}/> قيد المراجعة فقط</label><Table headers={['الطلب','الموظف','يوم الدوام','الحالة','الإجراء']} rows={requests.filter(c=>!pendingOnly||c.state==='قيد المراجعة').map(c => [<bdi>{c.id}</bdi>, scopedPeople.find(e => e.id === c.employeeId)?.name, formatDay(c.day), <Badge status={c.state}/>, <button className={secondary} onClick={() => go(requestPath(c.id))}>عرض الطلب</button>])}/></>
    if (view === 'correction' && correction) return <><Heading title="تفاصيل طلب التصحيح" desc={correction.id} action={<Badge status={correction.state}/>}/><div className={`${panel} space-y-3 p-5`}><p>الموظف: <strong>{scopedPeople.find(e => e.id === correction.employeeId)?.name}</strong></p><p>يوم الدوام: {formatDay(correction.day)} · الوقت المقترح: <bdi>{correction.start} — {correction.end || '—'}</bdi></p><p className="wrap-anywhere">سبب الطلب: {correction.reason}</p>{correction.state === 'قيد المراجعة' && <p>المراجعة: مسؤول الموارد البشرية</p>}{canDecideCorrection(actor, correction) && <div className="flex flex-wrap gap-2"><button className={primary} onClick={() => review(correction, true)}>اعتماد التصحيح</button><button className={secondary} onClick={() => review(correction, false)}>رفض الطلب</button></div>}</div><History events={correction.history}/></>
    if (view === 'policy' && manager) return <><Heading title="سياسة الدوام" desc="تُطبَّق سياسة العرض الحالية على حساب التأخير في جميع السجلات القادمة من Backend."/><div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}><p>بدء الدوام: <bdi>{rules.start}</bdi> · السماح: {rules.grace} دقيقة</p><button className={primary} onClick={() => setDialog({ title: 'تعديل سياسة التأخير', confirm: 'حفظ السياسة', children: <><Label name="بدء الدوام"><input type="time" name="start" required className={field} defaultValue={rules.start}/></Label><Label name="فترة السماح بالدقائق"><input type="number" name="grace" min="0" max="120" required className={field} defaultValue={rules.grace}/></Label></>, submit: d => { const start = value(d,'start'), grace = Number(value(d,'grace')); validHours(start,''); if (!Number.isInteger(grace) || grace < 0 || grace > 120) throw Error('أدخل فترة سماح من 0 إلى 120 دقيقة.'); updateRules({ ...rules, start, grace, policyHistory: [...rules.policyHistory,event(actor,'تعديل سياسة الدوام',`${start} · سماح ${grace} دقيقة`)] }); toast('تم حفظ سياسة الدوام القادمة من Backend.') } })}>تعديل السياسة</button></div><History events={rules.policyHistory}/></>
    if (record && !id) return <><Heading title="تفاصيل سجل الدوام" desc={`${record.person} · ${formatDay(record.day ?? record.date)}`} action={<Badge status={recordStatus(record)}/>}/>{stats([record])}{table([record])}
      <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => go(`${base}/employee/${record.employeeId}`)}>عرض سجل الموظف</button>{(record.employeeId === actor.employeeId || manager || officer) && <button className={secondary} onClick={() => go(`/profile/${record.employeeId}`)}>فتح الملف الوظيفي</button>}{officer && <button className={primary} onClick={() => manage(record)}>تعديل السجل</button>}{self && <button className={primary} onClick={() => requestForm(record)}>طلب تصحيح</button>}{lead && abnormal(record) && <button className={primary} onClick={() => flag(record)}>إحالة للمراجعة</button>}</div><History events={record.history ?? []}/></>
    return <Unavailable/>
  }
  return <div className="space-y-5"><Tabs items={tabs} current={route} go={go}/>{body()}{dialog && <OperationDialog dialog={dialog} close={() => setDialog(undefined)}/>}</div>
}
