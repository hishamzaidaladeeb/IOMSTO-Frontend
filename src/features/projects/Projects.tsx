import { useState } from 'react'
import { Label, Table } from '@/shared/components/hr-components.tsx'
import { Avatar, Badge, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { formatDay, isoDay, type Employee } from '@/domain/hr/types.ts'
import { type Account } from '@/domain/identity/identity.ts'
import { event, idFor, leadsProject, managesProject, progressOf, projectRisks, projectTasks, readsFinance, readsProject, sameTeam, taskStatus, type Project, type Risk, type Task } from '@/domain/operations/operations.ts'
import { AmountBars, EmptyView, History, OperationDialog, RequiredText, Stats, Tabs, Unavailable, sar as money, value, type Dialog } from '@/shared/components/operations-ui.tsx'

type Props = {
  actor: Account; path: string; people: Employee[]; accounts: Account[]; projects: Project[];
  go: (p: string) => void; save: (project: Project) => void; notify: (target: string, text: string, path: string) => void; toast: (text: string) => void;
}
const base = '/projects'
const projectPath = (p: Project) => `${base}/${p.id}`
const taskPath = (p: Project, t: Task) => `${projectPath(p)}/tasks/${t.id}`
const progressStates = ['لم يبدأ', 'قيد التنفيذ', 'مكتمل']
const projectStates = [...progressStates, 'متأخر']
const phase = (p: Project, tasks: Task[]) => {
  if (tasks.length > 0 && tasks.every(t => t.progress === 100)) return 'مكتمل'
  if (isoDay() > p.end) return 'متأخر'
  if (tasks.some(t => t.progress > 0)) return 'قيد التنفيذ'
  return 'لم يبدأ'
}
const spendState = (p: Project) => p.cost > p.budget ? 'تجاوز الميزانية' : p.budget ? 'ضمن الميزانية' : 'بلا ميزانية'
const amount = (value: number) => <bdi className="tabular-nums">{money(value)}</bdi>
const percent = (value: number) => new Intl.NumberFormat('ar-SA', {style:'percent',maximumFractionDigits:1}).format(value)

function ProjectFinancials({ projects, portfolio, go }: { projects: Project[]; portfolio?: boolean; go: Props['go'] }) {
  const budget = projects.reduce((n, p) => n + p.budget, 0)
  const cost = projects.reduce((n, p) => n + p.cost, 0)
  if (!projects.length) return <EmptyView>لا توجد مشاريع مالية مطابقة ضمن نطاق حسابك.</EmptyView>
  return <>
    <Stats items={[
      ['الميزانية', amount(budget), 'briefcase'], ['التكاليف الفعلية', amount(cost), 'file'],
      ['فرق الميزانية', <span className={cost > budget ? 'text-danger' : 'text-brand'}>{amount(budget - cost)}</span>, 'chart'],
      ['استهلاك الميزانية', budget > 0 ? <bdi>{percent(cost / budget)}</bdi> : '—', 'trend'],
    ]}/>
    <div className="grid gap-4 xl:grid-cols-2">
      <AmountBars title="الميزانية مقابل التكلفة الفعلية" entries={[
        { label: 'الميزانية المخططة', value: budget, tone: 'blue' },
        { label: 'التكلفة الفعلية', value: cost, tone: cost > budget ? 'amber' : undefined },
      ]}/>
      {portfolio
        ? <AmountBars title="توزيع التكلفة الفعلية حسب المشروع" entries={projects.map(p => ({label: `${p.title} · ${p.id}`, value:p.cost}))}/>
        : <section className={`${panel} space-y-2 p-5`}><h2 className="text-lg font-bold">قراءة الانحراف</h2><Badge status={spendState(projects[0])}/><p className="text-muted">{cost > budget ? 'التكلفة الفعلية أعلى من الميزانية.' : budget ? 'فرق الميزانية هو المبلغ المتبقي بعد طرح التكلفة الفعلية.' : 'لا توجد ميزانية لحساب نسبة الاستهلاك.'}</p><p className="border-t border-line pt-3 text-muted">المصدر هو إجمالي التكلفة المسجّل للمشروع؛ لا يتضمن هذا النموذج دفتر مصروفات أو توزيعًا للتكلفة على الموظفين.</p></section>}
    </div>
    {portfolio && <Table headers={['المشروع', 'الميزانية', 'التكلفة الفعلية', 'الفرق', 'حصة التكلفة', 'الحالة', 'التفاصيل']}
      sortValues={projects.map(p => [p.title, p.budget, p.cost, p.budget - p.cost, cost ? p.cost / cost : 0, spendState(p)])}
      rows={projects.map(p => [<strong>{p.title}</strong>, amount(p.budget), amount(p.cost), amount(p.budget - p.cost), cost ? <bdi>{percent(p.cost / cost)}</bdi> : '—', <Badge status={spendState(p)}/>, <button className={secondary} onClick={() => go(`${projectPath(p)}/finance`)}>عرض التفاصيل</button>])}/>}
  </>
}

function ProjectPhases({ project, tasks }: { project: Project; tasks: Task[] }) {
  const progress = progressOf(tasks)
  const current = phase(project, tasks)
  const passedStart = project.start <= isoDay()
  const steps = [
    { name: 'بداية الفترة المخططة', caption: formatDay(project.start), state: passedStart ? 'حلّ الموعد' : 'مجدول', icon: 'calendar' },
    { name: 'تنفيذ المهام', caption: `${tasks.filter(t => t.progress === 100).length} من ${tasks.length} مهام مكتملة`, state: current, icon: 'clipboard' },
    { name: 'نهاية الفترة المخططة', caption: formatDay(project.end), state: project.end < isoDay() ? 'انقضى الموعد' : 'مجدول', icon: 'calendar' },
  ]
  return <section className={`${panel} space-y-4 p-5`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">مراحل المتابعة</h2><Badge status={current}/></div>
    <Bar percent={progress}/>
    <ol className="grid gap-3 sm:grid-cols-3">{steps.map(({name,caption,state,icon}) => <li key={name} className="min-w-0 rounded-xl border border-line bg-canvas p-4">
      <Icon name={icon} size={18} className="mb-2 text-brand"/><strong className="block">{name}</strong><p className="mb-2 text-muted">{caption}</p><Badge status={state}/>
    </li>)}</ol>
    <p className="text-muted">المراحل مؤشر مشتق من التواريخ المخططة وحالة المهام المتاحة؛ لا تمثل نقاط اعتماد.</p>
  </section>
}

function Download({ file }: { file: File }) {
  return <button className={secondary} onClick={() => {
    const url = URL.createObjectURL(file), a = document.createElement('a')
    a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }}><Icon name="download" size={16}/><span className="wrap-anywhere">{file.name}</span></button>
}
function Bar({ percent }: { percent: number }) {
  return <div className="flex items-center gap-3"><div role="progressbar" aria-label="نسبة الإنجاز" aria-valuenow={percent} className="h-2.5 min-w-20 flex-1 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }}/></div><bdi className="font-bold">{percent}%</bdi></div>
}

export default function Projects({ actor, path, people, accounts, projects, go, save, notify, toast }: Props) {
  const [route, search] = path.split('?')
  const [selected, view, taskId, extra] = route.split('/').slice(2)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [openOnly,setOpenOnly] = useState(new URLSearchParams(search).get('open') === '1')
  const [board,setBoard] = useState(false)
  const [dialog, setDialog] = useState<Dialog>()
  const financeOnly = actor.role === 'FinanceManager'
  const visible = projects.filter(p => readsProject(actor, p))
  const portfolioAllowed = actor.role === 'ProjectManager' || financeOnly
  const project = visible.find(p => p.id === selected)
  const person = (id: string) => people.find(e => e.id === id)?.name ?? '—'
  const accountName = (id: string) => accounts.find(a => a.id === id)?.name ?? '—'
  const tasks = project ? projectTasks(actor, project) : []
  const task = tasks.find(t => t.id === taskId)
  const manager = !!project && managesProject(actor, project)
  const lead = !!project && leadsProject(actor, project)
  const financial = !!project && readsFinance(actor, project)
  const states = progressStates
  const latest = tasks.filter(t => (!status || taskStatus(t) === status) && t.name.includes(query.trim()))
  const setProject = (p: Project, title: string, text = '') => save({ ...p, history: [...p.history, event(actor, title, text)] })
  function tellEmployee(employeeId: string, message: string, url: string) {
    const account = accounts.find(a => a.employeeId === employeeId)
    if (account && account.id !== actor.id) notify(account.id, message, url)
  }
  function assignable(p: Project) {
    return people.filter(e => e.status === 'نشط' && p.members.includes(e.id) && (managesProject(actor,p) || (leadsProject(actor,p) && sameTeam(actor,e.id))))
  }
  function changeProject(p?: Project) {
    setDialog({ title: p ? 'تعديل المشروع' : 'إنشاء مشروع', confirm: 'حفظ المشروع',
      children: <><Label name="اسم المشروع"><input name="title" className={field} required defaultValue={p?.title}/></Label><Label name="الأهداف"><textarea name="objective" className={`${field} py-2`} required defaultValue={p?.objective}/></Label><div className="grid gap-3 sm:grid-cols-2"><Label name="تاريخ البدء"><input name="start" type="date" className={field} required defaultValue={p?.start ?? isoDay()}/></Label><Label name="تاريخ الانتهاء"><input name="end" type="date" className={field} required defaultValue={p?.end ?? isoDay(30)}/></Label></div><Label name="الميزانية (ريال)"><input name="budget" type="number" min="0" step="0.01" className={field} required defaultValue={p?.budget ?? 0}/></Label></>,
      submit: d => {
        if (actor.role !== 'ProjectManager' || (p && !managesProject(actor,p))) throw Error('إدارة هذا المشروع غير متاحة لحسابك.')
        const start = value(d,'start'), end = value(d,'end'), budget = Number(value(d,'budget'))
        if (!start || !end || end < start || !Number.isFinite(budget) || budget < 0) throw Error('تحقق من التواريخ والميزانية.')
        const next: Project = { ...(p ?? { id: idFor('PRJ'), manager: actor.id, lead: '', members: [], cost: 0, finance: [], tasks: [], risks: [], history: [] }),
          title: RequiredText(d,'title'), objective: RequiredText(d,'objective'), start, end, budget }
        setProject(next, p ? 'تعديل بيانات المشروع' : 'إنشاء المشروع'); go(projectPath(next)); toast('تم حفظ المشروع.')
      },
    })
  }
  function addMember(p: Project) {
    const candidates = people.filter(e => e.status === 'نشط' && !p.members.includes(e.id))
    setDialog({ title: 'إضافة عضو للمشروع', confirm: 'إضافة العضو',
      children: <Label name="الموظف"><select className={field} required name="member"><option value="">اختر موظفًا</option>{candidates.map(e => <option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select></Label>,
      submit: d => {
        const id = value(d, 'member'), employee = candidates.find(e => e.id === id)
        if (!managesProject(actor,p) || !employee) throw Error('الموظف غير متاح للإضافة.')
        setProject({ ...p, members: [...p.members, id] }, 'إضافة عضو', employee.name)
        // An employee gains project visibility only when assigned a task.
        toast('تمت إضافة العضو. سيظهر المشروع له عند إسناد مهمة.')
      },
    })
  }
  function setLead(p: Project) {
    const candidates = accounts.filter(a => a.role === 'TeamLead' && p.members.includes(a.employeeId))
    setDialog({ title: 'تعيين قائد الفريق', confirm: 'حفظ التعيين',
      children: <Label name="قائد الفريق"><select className={field} name="lead" defaultValue={p.lead}><option value="">دون قائد</option>{candidates.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Label>,
      submit: d => {
        const id = value(d, 'lead')
        if (!managesProject(actor,p) || (id && !candidates.some(a => a.id === id))) throw Error('اختر قائدًا من أعضاء المشروع.')
        setProject({ ...p, lead: id }, 'تحديث قائد الفريق', accountName(id))
        if (id) notify(id, `عُيّنت قائدًا لفريق مشروع ${p.title}`, projectPath(p))
        toast('تم حفظ تعيين قائد الفريق.')
      },
    })
  }
  function assign(p: Project, old?: Task) {
    const candidates = assignable(p)
    setDialog({ title: old ? 'تعديل إسناد المهمة' : 'إسناد مهمة جديدة', confirm: 'إرسال الإسناد',
      children: <><Label name="اسم المهمة"><input required name="name" className={field} defaultValue={old?.name}/></Label><Label name="المسند إليه"><select required name="assignee" className={field} defaultValue={old?.assignee || ''}><option value="">اختر عضوًا</option>{candidates.map(e => <option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select></Label></>,
      submit: d => {
        if ((!managesProject(actor,p) && !leadsProject(actor,p)) || (old && !projectTasks(actor,p).includes(old))) throw Error('لا تملك صلاحية إسناد هذه المهمة.')
        const id = value(d,'assignee')
        if (!candidates.some(e => e.id === id)) throw Error('اختر عضوًا ضمن نطاق الإسناد.')
        const name = RequiredText(d,'name'), title = old ? 'تعديل إسناد المهمة' : 'إسناد مهمة'
        const next: Task = { id: old?.id ?? idFor('TSK'), name, assignee: id, progress: old?.progress ?? 0, note: old?.note ?? '', files: old?.files ?? [], history: [...old?.history ?? [], event(actor, title, person(id))] }
        setProject({ ...p, tasks: old ? p.tasks.map(t => t.id === old.id ? next : t) : [...p.tasks, next] }, title, name)
        tellEmployee(id, `مهمة مسندة إليك: ${name}`, taskPath(p,next)); go(taskPath(p,next)); toast('تم حفظ الإسناد.')
      },
    })
  }
  function progress(p: Project, t: Task) {
    setDialog({ title: 'تحديث حالة المهمة', confirm: 'حفظ التقدم',
      children: <><Label name="الحالة"><select className={field} name="status" defaultValue={taskStatus(t)}>{states.map(s => <option key={s}>{s}</option>)}</select></Label><Label name="نسبة الإنجاز (0–100)"><input type="number" name="progress" className={field} min="0" max="100" required defaultValue={t.progress}/></Label><Label name="ملاحظات المهمة"><textarea name="note" className={`${field} py-2`} defaultValue={t.note}/></Label><Label name="مرفق إضافي (اختياري، حتى 10 ميغابايت)"><input type="file" name="file" className={`${field} py-2`}/></Label></>,
      submit: d => {
        if (!projectTasks(actor,p).includes(t) || !(managesProject(actor,p) || leadsProject(actor,p) || t.assignee === actor.employeeId)) throw Error('تحديث المهمة غير متاح لحسابك.')
        const state = value(d,'status'), percent = state === 'مكتمل' ? 100 : state === 'لم يبدأ' ? 0 : Number(value(d,'progress'))
        if (!Number.isInteger(percent) || (state === 'قيد التنفيذ' && (percent < 1 || percent > 99))) throw Error('للمهام قيد التنفيذ أدخل نسبة بين 1 و99.')
        const file = d.get('file')
        if (file instanceof File && file.size > 10 * 1024 * 1024) throw Error('حجم المرفق يتجاوز 10 ميغابايت.')
        const next = { ...t, progress: percent, note: value(d,'note'), files: file instanceof File && file.name ? [...t.files,file] : t.files, history: [...t.history,event(actor,'تحديث التقدم',`${state} · ${percent}%`)] }
        setProject({ ...p, tasks: p.tasks.map(x => x.id === t.id ? next : x) }, 'تحديث تقدم مهمة', `${t.name} · ${percent}%`)
        const url = taskPath(p,next)
        if (p.manager !== actor.id) notify(p.manager, `تحديث مهمة: ${t.name}`, url)
        const leadAccount = accounts.find(a => a.id === p.lead)
        if (leadAccount && leadAccount.id !== actor.id && sameTeam(leadAccount, t.assignee)) notify(p.lead, `تحديث مهمة ضمن فريقك: ${t.name}`, url)
        if (t.assignee !== actor.employeeId) tellEmployee(t.assignee, `تحديث حالة مهمتك: ${t.name}`, url)
        toast('تم تحديث حالة المهمة.')
      },
    })
  }
  function riskForm(p: Project) {
    setDialog({ title: 'رفع خطر أو عائق', confirm: 'تسجيل العائق',
      children: <><Label name="العنوان"><input name="title" required className={field}/></Label><Label name="الوصف"><textarea name="description" required className={`${field} py-2`}/></Label>{tasks.length > 0 && <Label name="المهمة المرتبطة (اختياري)"><select className={field} name="task"><option value="">عائق عام</option>{tasks.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></Label>}</>,
      submit: d => {
        if (!managesProject(actor,p) && !leadsProject(actor,p)) throw Error('رفع العوائق غير متاح لهذا الحساب.')
        const tid = value(d,'task')
        if (tid && !tasks.some(t => t.id === tid)) throw Error('المهمة خارج نطاقك.')
        const risk: Risk = { id: idFor('RSK'), title: RequiredText(d,'title'), description: RequiredText(d,'description'), owner: actor.id, resolved: false, taskId: tid || undefined }
        setProject({ ...p, risks: [risk,...p.risks] }, 'رفع عائق', risk.title)
        if (p.manager !== actor.id) notify(p.manager, `عائق بانتظار المعالجة: ${risk.title}`, `${projectPath(p)}/risks`)
        toast('تم تسجيل العائق.')
      },
    })
  }
  function resolve(p: Project, r: Risk) {
    setDialog({ title: 'إغلاق العائق', confirm: 'تأكيد الإغلاق',
      children: <Label name="ملاحظات الحل"><textarea name="resolution" className={`${field} py-2`} required/></Label>,
      submit: d => {
        if (!managesProject(actor,p) || r.resolved) throw Error('إغلاق العائق غير متاح.')
        setProject({ ...p, risks: p.risks.map(x => x.id === r.id ? { ...x, resolved: true } : x) }, `إغلاق عائق: ${r.title}`, RequiredText(d,'resolution'))
        if (r.owner !== actor.id) notify(r.owner, `أُغلق العائق: ${r.title}`, `${projectPath(p)}/risks`)
        toast('تم إغلاق العائق.')
      },
    })
  }
  function costForm(p: Project) {
    setDialog({ title: 'تحديث التكاليف', confirm: 'حفظ التكلفة',
      children: <><Label name="إجمالي التكلفة الفعلية (ريال)"><input name="cost" type="number" min="0" step="0.01" required className={field} defaultValue={p.cost}/></Label><Label name="سبب التحديث"><textarea name="note" required className={`${field} py-2`}/></Label></>,
      submit: d => {
        const cost = Number(value(d,'cost'))
        if (!managesProject(actor,p) || !Number.isFinite(cost) || cost < 0) throw Error('تحقق من الصلاحية وقيمة التكلفة.')
        setProject({ ...p, cost }, 'تحديث التكلفة الفعلية', RequiredText(d,'note'))
        p.finance.forEach(id => notify(id, `تحديث مالي لمشروع ${p.title}`, `${projectPath(p)}/finance`))
        toast('تم حفظ التكلفة.')
      },
    })
  }
  function taskTable(p: Project, rows: Task[]) {
    return <Table headers={['المهمة','المسند إليه','الحالة','الإنجاز','الإجراء']} rows={rows.map(t => [<strong>{t.name}</strong>,person(t.assignee),<Badge status={taskStatus(t)}/>,<Bar percent={t.progress}/>,<button className={secondary} onClick={() => go(taskPath(p,t))}>عرض المهمة</button>])}/>
  }
  function taskBoard(entries: {p:Project;t:Task}[]) {
    return <div className="grid gap-3 lg:grid-cols-3">{states.map(state => {
      const list=entries.filter(({t})=>taskStatus(t)===state)
      return <section key={state} className={`${panel} min-w-0 bg-raised p-3`}><h2 className="mb-3 flex items-center justify-between gap-2 font-bold"><span>{state}</span><span className="rounded-full bg-line px-2">{list.length}</span></h2><ul className="grid gap-2">{list.map(({p,t})=><li key={t.id}><button className={`${panel} grid min-h-20 w-full gap-1 p-3 text-start hover:border-brand`} onClick={()=>go(taskPath(p,t))}><strong className="wrap-anywhere">{t.name}</strong><span className="text-muted">{person(t.assignee)} · {p.title}</span><Bar percent={t.progress}/></button></li>)}</ul>{!list.length&&<p className="rounded-lg border border-dashed border-line p-3 text-muted">لا توجد مهام بهذه الحالة.</p>}</section>
    })}</div>
  }
  const boardToggle = <button className={secondary} aria-pressed={board} onClick={()=>setBoard(!board)}><Icon name={board?'clipboard':'grid'} size={17}/>{board?'عرض الجدول':'عرض Kanban'}</button>
  function overview(p: Project, reporting: boolean) {
    return <>
      <div className="grid items-start gap-4 xl:grid-cols-[1.65fr_1fr]"><ProjectPhases project={p} tasks={tasks}/>
        <section className={`${panel} space-y-4 p-5`}><h2 className="text-lg font-bold">ملخص التنفيذ</h2>{!reporting && <p className="wrap-anywhere text-muted">{p.objective}</p>}<dl className="divide-y divide-line">{[[manager?'إجمالي المهام':'المهام في نطاقك',tasks.length],['المهام المكتملة',tasks.filter(t=>t.progress===100).length],['قيد التنفيذ',tasks.filter(t=>taskStatus(t)==='قيد التنفيذ').length]].map(([label,count])=><div className="flex justify-between gap-3 py-2" key={label}><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{count}</dd></div>)}</dl></section>
      </div>
      {reporting && <section className={`${panel} space-y-4 p-5`}><h2 className="text-lg font-bold">توزيع المهام حسب الحالة</h2><ul className="grid gap-3 sm:grid-cols-3">{states.map(state => {
        const count = tasks.filter(t => taskStatus(t) === state).length
        return <li key={state} className="space-y-2 rounded-xl bg-canvas p-4"><div className="flex flex-wrap items-center justify-between gap-2"><Badge status={state}/><strong>{count}</strong></div><div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-brand" style={{width:`${tasks.length ? count / tasks.length * 100 : 0}%`}}/></div></li>
      })}</ul></section>}
      {taskTable(p,tasks)}
    </>
  }
  function body() {
    if (extra !== undefined || (taskId !== undefined && view !== 'tasks')) return <Unavailable/>
    if ((!selected && financeOnly) || (selected === 'finance' && !view && portfolioAllowed)) {
      const scope = visible.filter(p => readsFinance(actor,p))
      const results = scope.filter(p => `${p.title} ${p.id}`.toLowerCase().includes(query.trim().toLowerCase()) && (!status || spendState(p) === status))
      return <><Heading title="مالية المشاريع" desc={`قارن الميزانيات بالتكاليف الفعلية للمشاريع المصرّح بها.${financeOnly ? ' العرض للقراءة فقط.' : ''}`} action={<span className="inline-flex items-center gap-2 text-gold"><Icon name="chart" size={18}/>محفظة المشاريع</span>}/>
        <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}><Label name="بحث في المشاريع المالية"><input type="search" className={field} value={query} onChange={e=>setQuery(e.target.value)}/></Label><Label name="حالة الميزانية"><select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">كل الحالات</option>{['ضمن الميزانية','تجاوز الميزانية','بلا ميزانية'].map(s=><option key={s}>{s}</option>)}</select></Label></div>
        <p role="status" className="text-muted">{results.length} من {scope.length} مشاريع في النطاق</p><ProjectFinancials projects={results} portfolio go={go}/></>
    }
    if (selected === 'tasks' && !view && !financeOnly) {
      const entries = visible.flatMap(p=>projectTasks(actor,p).filter(t=>(!openOnly||t.progress<100)&&(!status||taskStatus(t)===status)&&`${t.name} ${p.title} ${person(t.assignee)}`.includes(query.trim())).map(t=>({p,t})))
      return <><Heading title={actor.role==='Employee'?'مهامي':actor.role==='TeamLead'?'مهام الفريق':'مهام المشاريع'} desc="المهام المتاحة في نطاقك عبر مشاريعك. لا توجد مواعيد منفصلة للمهام في نموذج العرض." action={boardToggle}/><div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}><Label name="بحث بالاسم أو المشروع"><input className={field} type="search" value={query} onChange={e=>setQuery(e.target.value)}/></Label><Label name="حالة المهمة"><select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">كل الحالات</option>{states.map(s=><option key={s}>{s}</option>)}</select></Label><label className="flex min-h-11 items-center gap-2 self-end"><input type="checkbox" className="size-5 accent-brand" checked={openOnly} onChange={e=>setOpenOnly(e.target.checked)}/> المهام المفتوحة فقط</label></div>{board?taskBoard(entries):<Table headers={['المهمة','المشروع','المسند إليه','الحالة','الإنجاز','الإجراء']} rows={entries.map(({p,t})=>[t.name,p.title,person(t.assignee),<Badge status={taskStatus(t)}/>,<Bar percent={t.progress}/>,<button className={secondary} onClick={()=>go(taskPath(p,t))}>عرض المهمة</button>])}/>}</>
    }
    if (selected === 'risks' && !view && ['ProjectManager','TeamLead'].includes(actor.role)) {
      return <><Heading title="العوائق المفتوحة" desc="العوائق ضمن المشاريع والمهام المتاحة لهذا الحساب."/><Table headers={['العائق','المشروع','الإجراء']} rows={visible.flatMap(p=>projectRisks(actor,p).filter(r=>!r.resolved).map(r=>[r.title,p.title,<button className={secondary} onClick={()=>go(`${projectPath(p)}/risks`)}>عرض عوائق المشروع</button>]))}/></>
    }
    if (!selected) {
      const results = visible.filter(p => `${p.title} ${p.id}`.toLowerCase().includes(query.trim().toLowerCase()) && (!status || phase(p, projectTasks(actor,p)) === status))
      return <><Heading title="إدارة المشاريع" desc="تابع المشاريع والمهام المتاحة في نطاق حسابك." action={actor.role === 'ProjectManager' && <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => go(`${base}/finance`)}><Icon name="chart" size={17}/>مقارنة التكاليف</button><button className={primary} onClick={() => changeProject()}><Icon name="plus" size={17}/>إنشاء مشروع</button></div>}/>
        <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}><Label name="بحث في المشاريع"><input type="search" className={field} value={query} onChange={e => setQuery(e.target.value)}/></Label><Label name={actor.role === 'ProjectManager' ? 'حالة المشروع' : 'حالة المهام ضمن نطاقك'}><select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">كل الحالات</option>{projectStates.map(s=><option key={s}>{s}</option>)}</select></Label></div>
        <p role="status" className="text-muted">{results.length} من {visible.length} مشاريع في النطاق</p>
        {results.length ? <div className="grid gap-4 lg:grid-cols-2">{results.map(p => <article key={p.id} className={`${panel} space-y-4 p-5`}><div className="flex items-start justify-between gap-2"><div><bdi className="text-muted">{p.id}</bdi><h2 className="text-xl font-bold wrap-anywhere">{p.title}</h2></div><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wash text-brand"><Icon name={financeOnly ? 'chart' : 'briefcase'}/></span></div>
          <div className="flex flex-wrap items-center justify-between gap-2"><Badge status={phase(p,projectTasks(actor,p))}/><span className="text-muted">النهاية المخططة: {formatDay(p.end)}</span></div><p className="text-muted wrap-anywhere">{p.objective}</p><div className="rounded-xl border border-line bg-canvas p-3"><p className="mb-1 font-medium text-muted">إنجاز المهام في نطاقك</p><Bar percent={progressOf(projectTasks(actor,p))}/></div>
          <button className={secondary} onClick={() => go(projectPath(p))}>عرض تفاصيل المشروع</button></article>)}</div> : <EmptyView>لا توجد مشاريع مطابقة ضمن نطاق حسابك.</EmptyView>}</>
    }
    if (!project) return <Unavailable/>
    const p = project, root = projectPath(p)
    if ((view === 'finance' || (!view && financeOnly)) && financial) return <><Heading title="الميزانية والتكاليف" desc={`${p.title} · ${financeOnly ? 'بيانات مالية للقراءة فقط' : 'تتبّع التكاليف مقارنة بالميزانية'}`} action={manager && <button className={primary} onClick={() => costForm(p)}>تحديث التكاليف</button>}/><ProjectFinancials projects={[p]} go={go}/></>
    if (financeOnly) return <Unavailable/>
    if (!view || view === 'progress' || view === 'reports') return <><Heading title={view === 'reports' ? 'تقارير المشروع' : view === 'progress' ? 'لوحة تقدم المشروع' : p.title} desc={`${p.id} · ${view ? p.title : 'تفاصيل المشروع والمهام المتاحة لك'}`} action={manager && !view && <button className={secondary} onClick={() => changeProject(p)}>تعديل المشروع</button>}/>{overview(p,view === 'reports')}</>
    if (view === 'members' && (manager || lead)) {
      const members = p.members.filter(id => manager || sameTeam(actor,id))
      return <><Heading title="أعضاء المشروع" desc={`قائد الفريق: ${accountName(p.lead)}`} action={manager && <div className="flex flex-wrap gap-2"><button className={primary} onClick={() => addMember(p)}>إضافة عضو</button><button className={secondary} onClick={() => setLead(p)}>تعيين قائد الفريق</button></div>}/><Table headers={['العضو','الرقم الوظيفي','المهام في النطاق','الملف']} rows={members.map(id => [<span className="flex items-center gap-2"><Avatar name={person(id)}/>{person(id)}</span>,<bdi>{id}</bdi>,tasks.filter(t => t.assignee === id).length,id === actor.employeeId ? <button className={secondary} onClick={() => go(`/profile/${id}`)}>فتح ملفي</button> : '—'])}/></>
    }
    if (view === 'tasks' && taskId) {
      if (!task) return <Unavailable/>
      return <><Heading title={task.name} desc={`${task.id} · ${p.title}`} action={<Badge status={taskStatus(task)}/>}/><section className={`${panel} space-y-4 p-5`}><p>المسند إليه: <strong>{person(task.assignee)}</strong></p><Bar percent={task.progress}/><p className="wrap-anywhere">{task.note || 'لا توجد ملاحظات.'}</p>{task.files.length>0&&<><p className="text-muted">مرفقات محلية في جلسة المستخدم، لم تُرفع إلى خادم.</p><div className="flex flex-wrap gap-2">{task.files.map((f,i) => <Download key={`${f.name}-${i}`} file={f}/>)}</div></>}<div className="flex flex-wrap gap-2">{(manager || lead || task.assignee === actor.employeeId) && <button className={primary} onClick={() => progress(p,task)}>تحديث حالة المهمة</button>}{(manager || lead) && <button className={secondary} onClick={() => assign(p,task)}>تعديل الإسناد</button>}{task.assignee === actor.employeeId && <button className={secondary} onClick={() => go(`/profile/${actor.employeeId}`)}>ملفي الوظيفي</button>}</div></section><History events={task.history}/></>
    }
    if (view === 'tasks') return <><Heading title="المهام" desc="تظهر المهام المسندة ضمن نطاق حسابك فقط." action={<div className="flex flex-wrap gap-2">{boardToggle}{(manager || lead) && <button className={primary} onClick={() => assign(p)}>إسناد مهمة</button>}</div>}/>{(manager || lead) && !assignable(p).length && <p className={`${panel} p-4 text-muted`}>أضف أعضاء مؤهلين للمشروع قبل إسناد المهام.</p>}<div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}><Label name="البحث عن مهمة"><input className={field} type="search" value={query} onChange={e => setQuery(e.target.value)}/></Label><Label name="حالة المهمة"><select className={field} value={status} onChange={e => setStatus(e.target.value)}><option value="">كل الحالات</option>{states.map(s => <option key={s}>{s}</option>)}</select></Label></div>{board?taskBoard(latest.map(t=>({p,t}))):taskTable(p,latest)}</>
    if (view === 'risks' && (manager || lead)) {
      const risks = projectRisks(actor,p)
      return <><Heading title="المخاطر والعوائق" desc="أحل العوائق إلى مدير المشروع وتابع حالتها." action={<button className={primary} onClick={() => riskForm(p)}>رفع عائق</button>}/><Table headers={['العائق','الوصف','مقدم البلاغ','الحالة','الإجراء']} rows={risks.map(r => [<strong>{r.title}</strong>,r.description,accountName(r.owner),<Badge status={r.resolved ? 'مكتمل' : 'مفتوح'}/>,manager && !r.resolved ? <button className={secondary} onClick={() => resolve(p,r)}>إغلاق العائق</button> : '—'])}/></>
    }
    if (view === 'history') return <><Heading title="سجل تحديثات المشروع" desc={manager ? 'الإجراءات المسجلة على المشروع.' : 'تحديثات المهام في نطاق حسابك.'}/><History events={manager ? p.history : tasks.flatMap(t => t.history.map(h => ({...h,title:`${t.name} · ${h.title}`})))}/></>
    return <Unavailable/>
  }
  const tabs: [string,string][] = [[base, financeOnly ? 'محفظة المشاريع المالية' : 'قائمة المشاريع']]
  if (actor.role === 'ProjectManager') tabs.push([`${base}/finance`,'مقارنة التكاليف'])
  if (project) {
    const root = projectPath(project)
    if (financeOnly) tabs.push([`${root}/finance`,'الميزانية والتكاليف'])
    else {
      tabs.push([root,'التفاصيل'],[`${root}/tasks`,'المهام'],[`${root}/progress`,'لوحة التقدم'])
      if (manager || lead) tabs.push([`${root}/members`,'الأعضاء'],[`${root}/risks`,'المخاطر والعوائق'])
      if (financial) tabs.push([`${root}/finance`,'الميزانية والتكاليف'])
      tabs.push([`${root}/reports`,'التقارير'],[`${root}/history`,'سجل التحديثات'])
    }
  }
  return <div className="space-y-5">{!!selected && <Tabs items={tabs} current={route} go={go}/>} {body()}{dialog && <OperationDialog dialog={dialog} close={() => setDialog(undefined)}/>}</div>
}
