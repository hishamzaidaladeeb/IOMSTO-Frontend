import type { ReactNode } from 'react'
import { Charts } from '@/features/dashboard/Dashboard.tsx'
import { Badge, Icon, iconTones, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { formatDay, isoDay, type Employee, type Entry } from '@/domain/hr/types.ts'
import { actions, roles, stages, type Account, type HiringRequest, type Notice } from '@/domain/identity/identity.ts'
import { attendanceScope, attendanceStatus, correctionScope, editableRoles, leadsProject, managesProject, payrollAttendance, progressOf, projectRisks, projectTasks, readsFinance, readsProject, taskStatus, workMinutes, type Correction, type Project, type Rules } from '@/domain/operations/operations.ts'
import { canAct, canConsult, canPay, consults, reviewUnit, units, unitOf, type Service, type Unit } from '@/domain/transactions/transactions.ts'

type Props = {
  actor: Account; people: Employee[]; requests: HiringRequest[]; rows: Entry[]; corrections: Correction[]; services: Service[];
  projects: Project[]; rules: Rules; notices: Notice[]; attendance: boolean; projectsEnabled: boolean; pendingInvitations: number;
  go: (path: string) => void; newRequest: () => void; canCreateRequest?: boolean; clock: () => void; hrDashboard?: any;
}
type Metric = [label: string, value: ReactNode, icon: string, path: string, note: string]
type Item = { title: string; note: string; path: string; badge?: string; progress?: number; side?: ReactNode }
const money = new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR', maximumFractionDigits: 2 })
const number = new Intl.NumberFormat('ar-SA')
const currency = (n: number) => <bdi>{money.format(n)}</bdi>
const duration = (n: number) => `${Math.floor(n / 60)} س ${n % 60} د`
const roleCodes = Object.keys(roles) as Account['role'][]

export function ModuleMatrix({ rules, action }: { rules: Rules; action?: (role: Account['role'], module: 'attendance' | 'projects') => ReactNode }) {
  return <div className="overflow-x-auto" role="region" aria-label="مصفوفة إتاحة الوحدات" tabIndex={0}>
    <table className="w-full min-w-[365px] text-start">
      <thead className="bg-canvas text-muted"><tr>{['الدور','الحضور والانصراف','المشاريع'].map(label => <th key={label} scope="col" className="px-3 py-3 text-start sm:px-5">{label}</th>)}</tr></thead>
      <tbody>{roleCodes.map(role => <tr key={role} className="border-t border-line"><th scope="row" className="px-3 py-2.5 text-start sm:px-5">{roles[role][0]}</th>{(['attendance','projects'] as const).map(module => {
        const eligible = role !== 'SystemAdmin' && editableRoles(module).includes(role)
        const blocked = rules.blocked[role]?.includes(module)
        return <td key={module} className="px-3 py-2.5 sm:px-5"><div className="flex flex-wrap items-center gap-2">{eligible ? <><Badge status={blocked ? 'موقوف' : 'متاح ضمن النطاق'}/>{action?.(role,module)}</> : <span className="text-muted">{role === 'SystemAdmin' ? 'إعدادات فقط' : 'غير متاح'}</span>}</div></td>
      })}</tr>)}</tbody>
    </table>
  </div>
}

function Section({ label, title, icon, path, go, children }: { label: string; title: string; icon: string; path?: string; go: Props['go']; children: ReactNode }) {
  return <section className={`${panel} overflow-hidden`}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-wash text-brand"><Icon name={icon} size={19}/></span><div><p className="font-medium text-muted">{label}</p><h2 className="text-lg leading-tight font-bold">{title}</h2></div></div>
      {path && <button className={`${secondary} border-transparent text-brand`} onClick={() => go(path)}>عرض الكل <Icon name="arrow" size={16}/></button>}
    </div>
    {children}
  </section>
}

function Items({ items, go, empty = 'لا توجد عناصر ضمن نطاق حسابك.' }: { items: Item[]; go: Props['go']; empty?: string }) {
  if (!items.length) return <div className="grid min-h-28 place-content-center justify-items-center gap-2 p-5 text-center text-muted"><Icon name="inbox" size={24}/>{empty}</div>
  return <ul className="divide-y divide-line">{items.slice(0, 5).map((item, i) => <li key={`${item.path}-${i}`}><button onClick={() => go(item.path)} className="grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 text-start hover:bg-canvas sm:px-5">
    <span className="min-w-0"><strong className="block wrap-anywhere">{item.title}</strong><span className="block wrap-anywhere text-muted">{item.note}</span>
      {item.progress !== undefined && <span className="mt-2 flex max-w-52 items-center gap-2"><span className="h-1.5 grow overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-brand" style={{width:`${item.progress}%`}}/></span><bdi className="font-bold text-brand">{item.progress}%</bdi></span>}
    </span><span className="flex max-w-32 flex-wrap items-center justify-end gap-1 text-end sm:max-w-none">{item.badge && <Badge status={item.badge}/>} {item.side}<Icon name="arrow" size={15} className="text-brand"/></span>
  </button></li>)}</ul>
}

export default function RoleDashboard({ actor, people, requests, rows, corrections, services, projects, rules, notices, attendance, projectsEnabled, pendingInvitations, go, newRequest, canCreateRequest = false, clock, hrDashboard }: Props) {
  people = people ?? []
  rows = rows ?? []
  corrections = corrections ?? []
  services = services ?? []
  projects = projects ?? []
  const role = actor.role, [roleName, title, description] = roles[role]
  const today = isoDay(), month = today.slice(0,7), own = `/profile/${actor.employeeId}`
  const ownEmployee = people.find(e => e.id === actor.employeeId)
  const staff = people.filter(e => attendanceScope(actor, people, e.id, projects))
  const staffIds = new Set(staff.map(e=>e.id))
  const scoped = attendance ? rows.filter(e => e.employeeId && staffIds.has(e.employeeId)) : []
  const todays = scoped.filter(e => e.day === today).map(e => ({...e,status:attendanceStatus(e,rules)}))
  const todayEntry = todays.find(e => e.employeeId === actor.employeeId)
  const canClock = attendance && role === 'Employee' && ownEmployee?.status === 'نشط' && ownEmployee.date <= today && !todayEntry?.values?.out
  const work = scoped.filter(e => e.day?.startsWith(month)).reduce((n,e) => n + workMinutes(e),0)
  const pending = attendance ? corrections.filter(c => correctionScope(actor, people, c) && c.state === 'قيد المراجعة') : []
  const scopedProjects = projectsEnabled ? projects.filter(p => readsProject(actor,p)) : []
  const financial = scopedProjects.filter(p => readsFinance(actor,p))
  const operationalProjects = scopedProjects.filter(p => managesProject(actor,p) || leadsProject(actor,p))
  const tasks = scopedProjects.flatMap(p => projectTasks(actor,p).map(t => ({p,t})))
  const open = tasks.filter(({t}) => t.progress < 100)
  const risks = operationalProjects.flatMap(p => projectRisks(actor,p).filter(r => !r.resolved).map(r => ({p,r})))
  const review = requests.filter(r => actions(actor,r).length)
  const reqItems = (list: HiringRequest[]) => list.map(r => ({ title:r.entry.name,note:`${r.entry.dept} · ${r.entry.date}`,path:`/request/${r.entry.id}`,badge:r.employeeId ? 'تم التعيين' : r.entry.status }))
  const projectItems = scopedProjects.map(p => ({
    title:p.title, note:role === 'FinanceManager' ? `الميزانية: ${money.format(p.budget)}` : `${p.id} · ينتهي ${formatDay(p.end)}`,
    path:`/projects/${p.id}${role === 'FinanceManager' ? '/finance' : ''}`,
    progress: role === 'FinanceManager' ? undefined : progressOf(projectTasks(actor,p)), side:role === 'FinanceManager' ? currency(p.cost) : undefined,
  }))
  const taskItems = [...open,...tasks.filter(({t}) => t.progress === 100)].map(({p,t}) => ({title:t.name,note:p.title,path:`/projects/${p.id}/tasks/${t.id}`,badge:taskStatus(t),progress:t.progress}))
  const unread = notices.filter(n => !n.read).length
  const alerts = notices.map(n => ({title:n.text,note:n.date,path:'/notifications',badge:n.read ? undefined : 'جديد'}))
  const todayLink = (status = '') => `/attendance/day${status ? `?status=${encodeURIComponent(status)}` : ''}`
  const daily = (title: string, label: string) => <Section title={title} label={label} icon="clock" path="/attendance/day" go={go}>
    <div className="space-y-2.5 p-4 sm:p-5">{['حاضر','بانتظار الانصراف','متأخر','غائب','لم يسجّل بعد'].map((s,i) => {
      const count = todays.filter(e => e.status === s).length
      return <button key={s} className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_minmax(35px,1fr)_2ch] items-center gap-2 rounded-lg px-2 text-start hover:bg-canvas" onClick={() => go(todayLink(s))}>
        <span>{s}</span><span className="h-2 overflow-hidden rounded-full bg-canvas"><span className="block h-full rounded-full" style={{width:`${todays.length ? count/todays.length*100 : 0}%`,background:['#347b55','#376f96','#a36d0c','#b64255','#738697'][i]}}/></span><strong>{count}</strong>
      </button>
    })}</div>
  </Section>
  const requestPanel = (title: string, list: HiringRequest[], path: string) => <Section title={title} label="دورة التوظيف" icon="clipboard" path={path} go={go}><Items items={reqItems(list)} go={go}/></Section>
  const noticePanel = <Section title="آخر الإشعارات" label="تحديثات الحساب" icon="bell" path="/notifications" go={go}><Items items={alerts} go={go} empty="لا توجد إشعارات جديدة في مساحة العمل."/></Section>
  const stagesPanel = <Section title="الطلبات حسب المرحلة" label="متابعة التوظيف" icon="chart" path="/requests" go={go}><div className="space-y-1 p-4">{Object.entries(stages).map(([key,label]) => <button key={key} onClick={() => go(`/requests?status=${encodeURIComponent(label)}`)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-start hover:bg-canvas"><span>{label}</span><strong>{requests.filter(r => r.stage === key && !r.employeeId).length}</strong></button>)}</div></Section>
  const projectsPanel = (name: string, label: string) => <Section title={name} label={label} icon="briefcase" path="/projects" go={go}><Items items={projectItems} go={go}/></Section>
  const tasksPanel = (name: string) => <Section title={name} label="التنفيذ والمتابعة" icon="clipboard" path="/projects/tasks" go={go}><Items items={taskItems} go={go}/></Section>
  const riskPanel = <Section title="العوائق المفتوحة" label="متابعة التنفيذ" icon="shield" go={go}><Items items={risks.map(({p,r}) => ({title:r.title,note:p.title,badge:'مفتوح',path:`/projects/${p.id}/risks`}))} go={go}/></Section>
  const noticesMetric: Metric = ['غير مقروءة',unread,'bell','/notifications','إشعارات مساحة العمل']
  let metrics: Metric[] = [], main: ReactNode, aside: ReactNode, extra: ReactNode, cta: [string, () => void, string] | undefined
  switch (role) {
    case 'SystemAdmin':
      metrics = [['الأدوار المرسلة من Backend',roleCodes.length,'users','/module-settings','مصفوفة الأدوار والوحدات'],['الوحدات القابلة للضبط',2,'layers','/module-settings','الحضور والمشاريع'],['حالات تعليق الوصول',Object.values(rules.blocked).flat().length,'shield','/module-settings','إتاحة محلية فقط'],['تغييرات الإتاحة',rules.accessHistory.length,'file','/access-history','سجل جلسة المستخدم']]
      cta = ['إعدادات الوحدات',() => go('/module-settings'),'shield']
      main = <Section title="إتاحة الوحدات حسب الدور" label="مصفوفة الوصول" icon="layers" path="/module-settings" go={go}><ModuleMatrix rules={rules}/></Section>
      aside = <><Section title="حالة التكامل" label="بيئة التشغيل" icon="shield" path="/system" go={go}><p className="p-5 text-muted">البيانات محلية. لا يوجد اتصال بخادم ولا صلاحية تشغيلية تلقائية لمسؤول النظام.</p></Section><Section title="تغييرات الإتاحة" label="سجل الجلسة" icon="clock" path="/access-history" go={go}><Items items={[...rules.accessHistory].reverse().map(e => ({title:e.title,note:[e.date,e.note].filter(Boolean).join(' · '),path:'/access-history'}))} go={go}/></Section></>
      break
    case 'HrManager':
    case 'HrOfficer': {
      const manager = role === 'HrManager'
      const employeeData = hrDashboard?.employees
      const recruitment = hrDashboard?.recruitment
      const attendanceData = hrDashboard?.attendance
      const leaveData = hrDashboard?.leave
      const pendingJobRequisitions = hrDashboard?.pendingJobRequisitions ?? []
      metrics = [[manager ? 'الموظفون في الدليل' : 'مراجعات التوظيف',manager ? (employeeData?.totalEmployees ?? people.length) : review.length,manager ? 'users' : 'inbox',manager ? '/directory' : '/inbox?review=1',manager ? 'القوى العاملة من Backend' : 'المسندة إليك'],['طلبات توظيف معلّقة',pendingJobRequisitions.length,'clipboard','/requests','طلبات بحالة SUBMITTED'],...(attendance ? [['حضور اليوم',attendanceData?.present ?? pending.length,'clock','/attendance/day','من سجلات Backend']] as Metric[] : []),[manager ? 'طلبات الإجازة المعلّقة' : 'حسابات بانتظار التفعيل',leaveData?.pending ?? pendingInvitations,'file',manager ? '/leave' : '/activation-status?pending=1',manager ? 'ضمن نطاق المراجعة' : 'الحسابات الناتجة عن التعيين']]
      cta = manager ? ['التقارير التفصيلية',() => go('/reports'),'chart'] : ['فتح صندوق المهام',() => go('/inbox'),'inbox']
      main = requestPanel(manager ? 'متابعة طلبات الاحتياج':'مراجعات طلبات الاحتياج المسندة',manager ? requests : review,manager ? '/requests' : '/inbox?review=1')
      aside = <>{attendance && daily(manager ? 'حضور المؤسسة اليوم' : 'حالات الدوام اليوم','الحضور والانصراف')}{manager ? stagesPanel : noticePanel}{manager && <Section title="الرواتب والتعويضات" label="استعراض قادم من Backend" icon="file" path="/payroll" go={go}><p className="p-5 text-muted">كشوف الموظفين والمسيرات والبدلات والاستقطاعات والحالات المسجلة.</p></Section>}</>
      if (manager) extra = <Charts employees={people} attendance={todays} period="آخر ٦ أشهر" growth={hrDashboard?.employeeGrowth?.data}/>
      break
    }
    case 'DepartmentHead': {
      const returned = requests.filter(r => r.stage === 'returned')
      metrics = [['الموظفون ضمن نطاق القسم',staff.length,'users','/attendance/day','قسم التقنية'],['احتياجات القسم',requests.length,'clipboard','/requests','الطلبات التي قدمتها'],['معادة للتعديل',returned.length,'inbox',`/requests?status=${encodeURIComponent(stages.returned)}`,'تنتظر تحديث المبررات'],...(attendance ? [['استثناءات اليوم',todays.filter(e => ['متأخر','غائب'].includes(e.status)).length,'clock','/attendance/day?exception=1','تأخر أو غياب']] as Metric[] : [])]
      if (!attendance) metrics = metrics.filter(m => m[3] !== '/attendance/day')
      cta = canCreateRequest ? ['طلب احتياج جديد',newRequest,'plus'] : undefined
      main = requestPanel('طلبات احتياج القسم',[...returned,...requests.filter(r => r.stage !== 'returned')],'/requests')
      aside = attendance ? daily('حضور قسم التقنية','قراءة ضمن نطاق القسم') : stagesPanel
      break
    }
    case 'ExecutiveApprover': {
      const approved = requests.filter(r => r.stage === 'approved'), rejected = requests.filter(r => r.stage === 'rejected')
      metrics = [['بانتظار قرارك',review.length,'inbox','/inbox','طلبات محالة لك'],['معتمدة',approved.length,'checkcircle','/decisions?decision=approved','قرارات ضمن إسنادك'],['مرفوضة',rejected.length,'file','/decisions?decision=rejected','قرارات ضمن إسنادك'],noticesMetric]
      cta = ['صندوق الاعتماد',() => go('/inbox'),'inbox']
      main = requestPanel('الطلبات بانتظار القرار',review,'/inbox')
      aside = requestPanel('القرارات التنفيذية',requests.filter(r => ['approved','rejected'].includes(r.stage)),'/decisions')
      extra = noticePanel
      break
    }
    case 'FinanceManager': {
      const budget = financial.reduce((sum,p)=>sum+p.budget,0), cost = financial.reduce((sum,p)=>sum+p.cost,0)
      metrics = projectsEnabled ? [['المشاريع المالية',financial.length,'briefcase','/projects','المصرّح بها لحسابك'],['إجمالي الميزانيات',currency(budget),'chart','/projects','للقراءة فقط'],['التكلفة الفعلية',currency(cost),'file','/projects','حسب المشاريع المسندة'],['المتبقي',currency(budget-cost),'trend','/projects','الميزانية ناقص التكلفة']] : [noticesMetric]
      if (projectsEnabled) {
        cta = ['مالية المشاريع',() => go('/projects'),'chart']
        main = projectsPanel('التكاليف حسب المشروع','القراءة المالية')
        aside = <Section title="استخدام الميزانية" label="ملخص مالي" icon="chart" go={go}><div className="space-y-3 p-5"><p className="text-muted">{budget > 0 ? 'نسبة التكلفة إلى الميزانية المتاحة' : 'لا توجد ميزانية لحساب النسبة'}</p><strong className="block text-3xl"><bdi>{budget > 0 ? `${(cost/budget*100).toFixed(1)}%` : '—'}</bdi></strong>{budget > 0 && <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{width:`${Math.min(100,cost/budget*100)}%`}}/></div>}</div></Section>
      }
      if (attendance) extra = <Section title="أثر الحضور على الرواتب" label="اطلاع مالي محدود" icon="clock" path="/attendance" go={go}><p className="p-5 text-muted">{payrollAttendance(actor,rows,rules).length} من سجلات التأخير والغياب المحالة لهذا الحساب.</p></Section>
      break
    }
    case 'ProjectManager':
    case 'TeamLead': {
      const lead = role === 'TeamLead'
      metrics = [...(projectsEnabled ? [[lead ? 'المشاريع ضمن نطاقك' : 'المشاريع التي تديرها',scopedProjects.length,'briefcase','/projects','حسب الإسناد'],['المهام المفتوحة',open.length,'clipboard','/projects/tasks?open=1','لم تبدأ أو قيد التنفيذ'],['العوائق المفتوحة',risks.length,'shield','/projects/risks','عناصر ضمن النطاق']] as Metric[] : []),...(lead && attendance ? [['سجلات حضور الفريق اليوم',todays.length,'clock','/attendance/day',`${staff.length} أعضاء في نطاق الحضور`]] as Metric[] : [noticesMetric])]
      cta = projectsEnabled ? ['فتح المشاريع',() => go('/projects'),'briefcase'] : attendance ? ['حضور الفريق',() => go('/attendance'),'clock'] : undefined
      main = projectsEnabled ? <>{lead ? tasksPanel('أولويات مهام الفريق') : projectsPanel('تقدم المشاريع التي تديرها','متابعة محفظة المشاريع')}{lead ? projectsPanel('مشاريع الفريق','المشاريع ضمن النطاق') : tasksPanel('المهام حسب الإسناد')}</> : null
      aside = <>{attendance && daily(lead?'حضور الفريق اليوم':'حضور أعضاء المشاريع اليوم',lead?'الدوام والإحالات':'للقراءة ضمن المشاريع المسندة')}{projectsEnabled && riskPanel}{!lead && projectsEnabled && <Section title="الميزانية والتكلفة" label="المشاريع التي تديرها" icon="chart" path="/projects/finance" go={go}><Items items={financial.map(p => ({title:p.title,note:`الميزانية: ${money.format(p.budget)}`,side:currency(p.cost),path:`/projects/${p.id}/finance`}))} go={go}/></Section>}</>
      if (projectsEnabled) extra = <Section title="آخر تحديث في كل مشروع" label="نشاط المشاريع" icon="clock" go={go}><Items items={scopedProjects.flatMap(p => {
        const h = managesProject(actor,p) ? p.history.at(-1) : projectTasks(actor,p).find(t => t.history.length)?.history.at(-1)
        return h ? [{title:h.title,note:`${p.title} · ${h.date}`,path:`/projects/${p.id}/history`}] : []
      })} go={go}/></Section>
      break
    }
    case 'Employee':
      metrics = [...(attendance ? [['ساعات هذا الشهر',duration(work),'clock','/attendance/employee','من السجلات المكتملة'],['تصحيحات قيد المراجعة',pending.length,'file','/attendance/requests?pending=1','طلبات الدوام الخاصة بك']] as Metric[] : []),...(projectsEnabled ? [['مهام مفتوحة',open.length,'clipboard','/projects/tasks?open=1','المسندة إليك فقط']] as Metric[] : []),noticesMetric]
      cta = canClock ? [todayEntry?.values?.in ? 'تسجيل الانصراف' : 'تسجيل الحضور',clock,'clock'] : attendance ? ['عرض سجل دوامي',() => go('/attendance/employee'),'clock'] : undefined
      main = projectsEnabled ? tasksPanel('مهامي الحالية') : noticePanel
      aside = attendance ? <Section title="دوامي اليوم" label="سجل الوقت" icon="clock" path="/attendance" go={go}><div className="space-y-3 p-5"><Badge status={todayEntry?.status ?? 'لم يسجّل بعد'}/><dl className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-canvas p-3"><dt className="text-muted">الحضور</dt><dd className="text-lg font-bold"><bdi>{todayEntry?.values?.in || '—'}</bdi></dd></div><div className="rounded-xl bg-canvas p-3"><dt className="text-muted">الانصراف</dt><dd className="text-lg font-bold"><bdi>{todayEntry?.values?.out || '—'}</bdi></dd></div></dl><p className="text-muted">يستخدم التسجيل توقيت جهازك لهذه الجلسة.</p></div></Section> : null
      if (projectsEnabled) extra = noticePanel
      break
  }
  if (canCreateRequest && role !== 'DepartmentHead') cta = ['طلب احتياج جديد',newRequest,'plus']
  const serviceLinks = (Object.keys(units) as Unit[]).flatMap(unit=>{
    const list = services.filter(r=>unitOf(r)===unit)
    const icon = unit==='claims'?'file':'clipboard'
    const links: Item[] = []
    if (unit === 'services' || role === 'Employee') links.push({title:unit==='claims'?'مطالباتي المالية':'طلباتي الشخصية',note:`${list.filter(r=>r.owner===actor.id).length} معاملات شخصية`,path:`/${unit}`})
    if (reviewUnit(actor,unit)) links.push({title:`${units[unit]} الموكلة إليّ`,note:`${list.filter(r=>canAct(actor,r,people,projects)||canPay(actor,r,people)).length} بانتظار إجراء`,path:`/${unit}/assigned`,side:<Icon name={icon} size={17}/>})
    if (unit==='claims' && canConsult(actor)) links.push({title:'الاطلاع على مطالبات الموظفين',note:`${list.filter(r=>consults(actor,r)).length} ضمن النطاق المحدد`,path:'/claims/consult'})
    return links
  })
  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4 pb-1">
      <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-semibold text-brand"><Icon name="calendar" size={16}/>{formatDay(today)} <span aria-hidden="true">·</span> {roleName}</p><h1 className="mt-2 text-3xl leading-tight font-bold sm:text-[38px]">{title}</h1><p className="mt-2 max-w-2xl text-muted">{description}</p></div>
      <div className="flex flex-wrap gap-2">{cta && <button className={primary} onClick={cta[1]}><Icon name={cta[2]} size={17}/>{cta[0]}</button>}<button className={secondary} onClick={() => go(own)}><Icon name="file" size={16}/>ملفي الوظيفي</button></div>
    </header>
    <section aria-label="مؤشرات الدور" className={`grid gap-3 sm:grid-cols-2 ${role==='FinanceManager'?'xl:grid-cols-[.8fr_1.15fr_1.15fr_1.15fr]':'xl:grid-cols-4'}`}>{(metrics.length ? metrics : [noticesMetric]).map(([label,value,icon,path,note],i) => <button key={label} onClick={() => go(path)} className={`${panel} group relative min-h-28 p-4 text-start hover:border-brand sm:p-5`}>
      <span className="flex items-center justify-between gap-2"><span className="font-semibold text-muted">{label}</span><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${iconTones[i%4]}`}><Icon name={icon} size={17}/></span></span>
      <strong className="mt-1 block text-[clamp(1.35rem,2vw,1.9rem)] leading-tight wrap-anywhere tabular-nums">{typeof value === 'number' ? number.format(value) : value}</strong><span className="mt-2 flex items-center justify-between gap-2 text-muted">{note}<Icon name="arrow" size={15} className="group-hover:text-brand"/></span>
    </button>)}</section>
    {role==='HrManager'&&extra}
    <div className={`grid items-start gap-4 ${aside ? (['FinanceManager','ExecutiveApprover'].includes(role)?'xl:grid-cols-2':'xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]') : ''}`}><div className="grid min-w-0 gap-4">{main ?? noticePanel}</div>{aside&&<div className="grid min-w-0 gap-4">{aside}</div>}</div>
    {role!=='HrManager'&&extra}
    <Section title="معاملات الموظفين" label="وصول سريع" icon="clipboard" go={go}><Items items={serviceLinks} go={go}/></Section>
  </div>
}
