import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import RoleDashboard from '@/features/dashboard/RoleDashboard.tsx'
import HrWorkspace from '@/features/hr/HrWorkspace.tsx'
import EmployeeCreationWorkspace from '@/features/employee-creation/EmployeeCreationWorkspace.tsx'
import DepartmentRoleAssignmentsWorkspace from '@/features/iam/DepartmentRoleAssignmentsWorkspace.tsx'
import RecruitmentWorkspace from '@/features/recruitment/RecruitmentWorkspace.tsx'
import PublicCareersPortal from '@/features/careers/PublicCareersPortal.tsx'
import { Avatar, Badge, BusyMark, EmptyMark, Heading, Icon, field, panel, primary, secondary, tabStyle } from '@/shared/components/hr-ui.tsx'
import { Filters, Label, Modal, Table, Timeline } from '@/shared/components/hr-components.tsx'
import { dateAt, formatDay, isoDay, type Employee, type Entry } from '@/domain/hr/types.ts'
import { groups, modules } from '@/shared/config/ui.ts'
import { isEmployeeResource } from '@/domain/hr/employees.ts'
import { actions, canRead, decisionNames, isHR, makeLetter, notice, roles, stages, type Account, type HiringRequest, type Letter, type Notice, type Role, type Stage } from '@/domain/identity/identity.ts'
import Attendance, { clockDialog } from '@/features/attendance/Attendance.tsx'
import Projects from '@/features/projects/Projects.tsx'
import Services from '@/features/transactions/Services.tsx'
import { canAct, canConsult, canPay, nextStep, reviewHistory, reviewUnit, units, unitOf, type Service } from '@/domain/transactions/transactions.ts'
import OperationsSettings from '@/features/operations/OperationsSettings.tsx'
import { attendanceScope, attendanceStatus, correctionScope, emptyRules, operationAccess, projectTasks, readsProject, type Correction, type Project } from '@/domain/operations/operations.ts'
import { History, OperationDialog, type Dialog } from '@/shared/components/operations-ui.tsx'
import EmployeePortal from '@/features/employee-portal/EmployeePortalDemo.tsx'
import { emptyAppState } from '@/app/state/appState.ts'
import { authApi } from '@/api/services/auth.ts'
import { employeesApi } from '@/api/services/employees.ts'
import { requisitionsApi } from '@/api/services/requisitions.ts'
import { notificationsApi } from '@/api/services/notifications.ts'
import { hrDashboardApi } from '@/api/services/dashboards.ts'
import type { JobRequisitionLookups, JobRequisitionResponse, JobRequisitionType } from '@/api/types/requisitions.ts'
import { authTokenStore } from '@/api/authTokenStore.ts'
import { apiErrorMessage, ApiError } from '@/api/errors.ts'

const ROLE_PRIORITY: Role[] = [
  'SystemAdmin', 'HrManager', 'HrOfficer', 'ITManager', 'DepartmentHead',
  'FinanceManager', 'ExecutiveApprover', 'GeneralManager', 'ProjectManager', 'TeamLead', 'Employee',
]
const JOB_REQUISITION_ACCESS_PERMISSIONS = [
  'HR.RECRUITMENT.MANAGE',
  'HR.HIRING.REVIEW',
  'HR.HIRING.APPROVE',
  'HR.HIRING.REJECT',
  'HR.JOB_REQUISITION.DEPARTMENT.VIEW',
  'HR.JOB_REQUISITION.DEPARTMENT.CREATE',
  'HR.JOB_REQUISITION.DEPARTMENT.REVIEW',
  'HR.JOB_REQUISITION.DEPARTMENT.APPROVE',
  'HR.JOB_REQUISITION.DEPARTMENT.REJECT',
]
const JOB_REQUISITION_REVIEW_PERMISSIONS = [
  'HR.HIRING.REVIEW',
  'HR.HIRING.APPROVE',
  'HR.HIRING.REJECT',
  'HR.JOB_REQUISITION.DEPARTMENT.REVIEW',
  'HR.JOB_REQUISITION.DEPARTMENT.APPROVE',
  'HR.JOB_REQUISITION.DEPARTMENT.REJECT',
]
function collectPermissions(me: {
  permissions?: string[]
  accessScope?: {
    departments?: Array<{ permissions?: string[] }>
    projects?: Array<{ permissions?: string[] }>
  }
}): string[] {
  return [...new Set([
    ...(me.permissions ?? []),
    ...(me.accessScope?.departments ?? []).flatMap(department => department.permissions ?? []),
    ...(me.accessScope?.projects ?? []).flatMap(project => project.permissions ?? []),
  ])]
}

const readPath = () => location.hash.slice(1) || '/login'
const emptyHrRecords = (): Record<string, Entry[]> =>
  Object.fromEntries([...Object.keys(modules), 'attendance'].map(key => [key, []]))
function directoryDepartment(path:string){
  if(!path.startsWith('/directory/'))return ''
  try{return decodeURIComponent(path.split('/')[2])}catch{return ''}
}
const mailPath = (l:Letter) => `/${l.kind}/${l.id}`
const errorText = (e:unknown) => e instanceof Error?e.message:'تعذّر إتمام العملية. حاول مرة أخرى.'
const soft = 'bg-success-soft text-success'
const errorStyle = 'rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger'
const routeNames:Record<string,string> = {...Object.fromEntries(groups.flatMap(g=>g.items.map(([key,label])=>[key,label]))),orgUnits:modules.orgUnits.title,dashboard:'لوحة العمل',requests:'طلبات التوظيف',inbox:'مهامي',directory:'دليل الموظفين',reports:'التقارير',profile:'الملف الوظيفي',request:'تفاصيل الطلب',notifications:'الإشعارات',password:'تغيير كلمة المرور',system:'حالات الواجهة','employee-creation-requests':'طلبات إنشاء الموظفين','department-head-assignments':'تعيينات رؤساء الأقسام','hiring-requests':'طلبات التعيين'}
routeNames.projects = 'إدارة المشاريع'
Object.assign(routeNames,units)
routeNames['module-settings'] = 'إعدادات الوحدات'
routeNames['access-history'] = 'سجل تغييرات الإتاحة'
routeNames['activation-status'] = 'متابعة تفعيل الحسابات'
routeNames.decisions = 'سجل القرارات'
const legacyGroups = [
  {title:'إدارة الموظفين',items:groups[1].items.slice(1)},
  {title:'العمليات والتقارير',items:groups[3].items.filter(([key])=>key!=='attendance')},
  {title:'واجهات إضافية',items:groups[4].items.slice(1)},
]

function Logo({inverse=false}:{inverse?:boolean}){return <span className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand/20 bg-primary text-white shadow-surface"><Icon name="layers" size={23}/></span><span><strong dir="ltr" className="block text-left text-xl leading-none font-bold tracking-[.15em]">IOMSTO</strong><span className={`mt-1 block ${inverse?'text-[#c3d2df]':'text-muted'}`}>مساحة العمل المؤسسية</span></span></span>}
function Empty({children}:{children:ReactNode}){return <div className={`${panel} grid min-h-40 justify-items-center gap-3 p-7 text-center text-muted`}><EmptyMark/>{children}</div>}
function Data({items,highlightLabels}:{items:[string,string][];highlightLabels?:string[]}){return <dl className={`${panel} grid gap-3 p-4 sm:grid-cols-2 sm:p-5`}>{items.map(([label,value])=>{const highlighted=highlightLabels?.includes(label)??false;return <div key={label} className={`min-w-0 rounded-xl px-4 py-3 ${highlighted?'border border-gold/40 bg-warning-soft':'bg-canvas'}`}><dt className={highlighted?'text-gold':'text-muted'}>{label}{highlighted?' · بند مالي':''}</dt><dd className="mt-1 font-semibold wrap-anywhere"><bdi>{value||'—'}</bdi></dd></div>})}</dl>}
function PasswordFields({change=false}:{change?:boolean}){return <>
  {change&&<Label name="كلمة المرور الحالية"><input required name="current" dir="ltr" type="password" autoComplete="current-password" className={field}/></Label>}
  <Label name="كلمة المرور الجديدة"><input required name="password" dir="ltr" type="password" minLength={8} autoComplete="new-password" className={field}/></Label>
  <Label name="تأكيد كلمة المرور"><input required name="confirm" dir="ltr" type="password" minLength={8} autoComplete="new-password" className={field}/></Label>
  <p className="text-muted">استخدم ثمانية أحرف على الأقل، ولا تستخدم كلمة مرور حقيقية في هذه التجربة.</p>
</>}
function Form({submit,action,children,buttonClass=primary,layout,buttonIcon}:{submit:(data:FormData)=>Promise<void>;action:string;children?:ReactNode;buttonClass?:string;layout?:string;buttonIcon?:string}){
  const [busy,setBusy]=useState(false), [error,setError]=useState('')
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return
    const data=new FormData(e.currentTarget)
    setBusy(true);setError('')
    try{await submit(data)}catch(e){setError(errorText(e))}finally{setBusy(false)}
  }
  return <form className="space-y-3.5" onSubmit={send} aria-busy={busy}><fieldset disabled={busy} className={`min-w-0 ${layout??'space-y-3.5'}`}>{children}<button className={buttonClass}>{busy&&<BusyMark/>}{busy?'جارٍ التنفيذ…':action}{!busy&&buttonIcon&&<Icon name={buttonIcon} size={18}/>}</button></fieldset>{busy&&<p role="status" className="text-muted">جارٍ إرسال العملية إلى Backend…</p>}{error&&<p role="alert" className={`${errorStyle} flex items-start gap-2`}><Icon name="alert" size={18} className="mt-0.5"/>{error}</p>}</form>
}
const val=(data:FormData,key:string)=>String(data.get(key)??'')
const isJobRequisitionType=(value:string):value is JobRequisitionType=>value==='INTERNAL'||value==='RECRUITMENT'
function newPassword(data:FormData){
  const value=val(data,'password')
  if(value.length<8||value!==val(data,'confirm'))throw Error('تأكد من تطابق كلمتي المرور وأن الطول ثمانية أحرف على الأقل.')
  return value
}
const authAreas = [['users','الموارد البشرية'],['file','الرواتب'],['briefcase','المشاريع']]
const authInput = 'min-h-control w-full min-w-0 rounded-control border border-control bg-surface px-3.5 text-sm text-ink placeholder:text-muted hover:border-brand/70 focus:border-brand focus-visible:outline-brand'
const authButton = 'inline-flex min-h-control w-full items-center justify-between gap-2 rounded-control bg-primary px-4 text-base font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-brand disabled:bg-disabled disabled:text-muted'

function AuthArtwork(){
  const uid=useId()
  return <svg aria-hidden="true" viewBox="0 0 560 350" className="mx-auto block h-full w-full max-w-[555px]" fill="none">
    <defs>
      <pattern id={`${uid}-dots`} width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#bdd2e1" opacity=".28"/></pattern>
      <radialGradient id={`${uid}-fade`}><stop offset=".22" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
      <mask id={`${uid}-mask`}><ellipse cx="284" cy="175" rx="282" ry="175" fill={`url(#${uid}-fade)`}/></mask>
      <linearGradient id={`${uid}-edge`} x1="130" y1="40" x2="435" y2="310" gradientUnits="userSpaceOnUse"><stop stopColor="#d7e5ef"/><stop offset=".48" stopColor="#88afc9"/><stop offset="1" stopColor="#315474"/></linearGradient>
      <linearGradient id={`${uid}-fill`} x1="136" y1="40" x2="428" y2="302" gradientUnits="userSpaceOnUse"><stop stopColor="#6f99b6" stopOpacity=".28"/><stop offset="1" stopColor="#294762" stopOpacity=".07"/></linearGradient>
    </defs>
    <g mask={`url(#${uid}-mask)`}><rect width="560" height="350" fill={`url(#${uid}-dots)`}/><path d="M20 175H540M280 8v334M73 281 493 63M79 66l404 219" stroke="#8caec3" strokeOpacity=".35" strokeDasharray="3 8"/></g>
    <g strokeLinejoin="round">
      {[94,72,50,28,6].map((offset,i)=><g key={offset} transform={`translate(0 ${offset})`}>
        <path d="M115 117 264 35a29 29 0 0 1 28 0l151 82a15 15 0 0 1 0 26l-151 83a29 29 0 0 1-28 0l-149-83a15 15 0 0 1 0-26Z" fill={`url(#${uid}-fill)`} stroke={`url(#${uid}-edge)`} strokeOpacity={.37+i*.13}/>
      </g>)}
      <path d="m205 134 71-39 72 39-72 40-71-40Z" fill="#7da7c3" fillOpacity=".16" stroke="#afc9db" strokeOpacity=".65"/>
      <path d="m250 134 26-14 27 14-27 15-26-15Z" fill="#8fb1c9" stroke="#d6e3ed"/>
      <path d="M103 134v88m175-83v73m173-78v88m-173 12v85" stroke="#91b4cc" strokeOpacity=".6" strokeDasharray="3 6"/>
      <circle cx="103" cy="134" r="3.2" fill="#c9dbe8"/><circle cx="451" cy="134" r="3.2" fill="#c9dbe8"/><circle cx="278" cy="233" r="3.2" fill="#c9dbe8"/><circle cx="278" cy="325" r="2.5" fill="#91b4cc"/>
      <path d="M61 134h29m376 0h32m-228 191h-29m44 0h29" stroke="#91b4cc" strokeOpacity=".48"/>
    </g>
  </svg>
}
function AuthIdentity(){
  return <aside className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-[#31516b] bg-night px-5 py-4 text-white shadow-raised sm:px-8 lg:rounded-[28px] lg:px-9 lg:py-8 xl:px-12">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_22%_48%,#245777_0%,transparent_72%)]"/>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <Logo inverse/>
      <span className="inline-flex items-center gap-2 rounded-full border border-[#54748b] px-3 py-1 font-medium text-[#d5e1ea] lg:hidden"><span className="size-1.5 rounded-full bg-[#7dccaa]"/>بوابة IOMSTO</span>
      <span lang="en" dir="ltr" className="hidden items-center gap-2 tracking-[.14em] text-[#bccbd8] xl:inline-flex"><span className="size-1.5 rounded-full bg-[#7dccaa]"/>WORKSPACE</span>
    </div>
    <div className="my-auto hidden pt-12 pb-6 lg:block">
      <p className="inline-flex items-center gap-2.5 rounded-full border border-brand/30 bg-white/10 px-3.5 py-1.5 font-semibold text-[#e2edf5]"><span className="size-2 rounded-full bg-[#88c9a5]"/>نظام إدارة الموارد والعمليات</p>
      <h2 className="mt-4 text-[clamp(2.45rem,3.9vw,4.25rem)] leading-[1.15] font-bold">كل ما تحتاجه للعمل،<br/><span className="text-[#a8c6db]">في مكان واحد.</span></h2>
      <p className="mt-4 max-w-[35ch] text-base leading-relaxed text-[#bccbd8]">شؤون الموظفين والرواتب والمشاريع، في مساحة عمل مخصّصة لدورك.</p>
      <div className="mt-2 h-[clamp(12rem,22vw,22rem)]"><AuthArtwork/></div>
    </div>
    <ul className="hidden grid-cols-3 gap-2 border-t border-[#35536c] pt-5 text-[#d5e1ea] lg:grid">{authAreas.map(([icon,label],i)=><li key={label} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#35536c] bg-night/50 px-3 py-2.5"><Icon name={icon} size={17} className={['text-[#b8d0df]','text-[#e4bd6a]','text-[#88c9a5]'][i]}/>{label}</li>)}</ul>
  </aside>
}

function Auth({path,users,letters,signIn,reset,redeem,go,loginEmail,setLoginEmail,message}:{path:string;users:Account[];letters:Letter[];signIn:(a:Account)=>void;reset:(email:string)=>Promise<void>;redeem:(l:Letter,password:string)=>void;go:(p:string)=>void;loginEmail:string;setLoginEmail:(e:string)=>void;message:string}){
  const [sent,setSent]=useState<{letter?:Letter}|null>(null)
  const [password,setPassword]=useState('')
  const [reveal,setReveal]=useState(false)
  async function authenticate(userName:string,enteredPassword:string){
    let login
    try {
      login = await authApi.login({userName:userName.trim(),password:enteredPassword})
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw Error('اسم المستخدم أو كلمة المرور غير صحيحة.')
      }
      throw error
    }
    if(!login.accessToken) throw Error('لم يُرجع Backend رمز دخول صالحًا. تحقق من استجابة عقد تسجيل الدخول.')
    authTokenStore.set(login.accessToken)
    try {
      const me = await authApi.me()
      const role = ROLE_PRIORITY.find(candidate => me.roles.includes(candidate))
      if(!role) throw Error('تم تسجيل الدخول، لكن دور الحساب غير مدعوم في واجهة العرض.')
      signIn({
        id:me.userId,
        role,
        roles:me.roles.filter((item): item is Role => item in roles),
        name:me.fullName?.trim()||me.username,
        email:me.username,
        employeeId:me.employeeId ? String(me.employeeId) : '',
        departmentId:me.accessScope?.departments?.[0]?.departmentId,
        departmentName:me.accessScope?.departments?.[0]?.departmentName,
        departmentScopes:me.accessScope?.departments?.map(department=>({departmentId:department.departmentId,departmentName:department.departmentName??String(department.departmentId)})),
        permissions:collectPermissions(me),
      })
    } catch (error) {
      authTokenStore.clear()
      throw error
    }
  }
  const [kind,tokenFromPath]=path.split('/').slice(1)
  const link=kind==='activate'||kind==='reset'
  const linkParams=new URLSearchParams(path.split('?')[1]??'')
  const token=linkParams.get('token')??tokenFromPath
  const userId=linkParams.get('userId')
  const externalLink=link&&!!token&&!!userId
  const letter=letters.find(l=>l.id===token&&l.kind===kind&&!l.used&&l.expires>Date.now())
  const forgot=kind==='forgot'
  const titles=forgot?['استعادة كلمة المرور','أدخل البريد الإلكتروني لحساب العرض.']:link?[kind==='activate'?'تفعيل حساب الموظف':'إعادة تعيين كلمة المرور','عيّن كلمة مرور خاصة بهذه الجلسة.']:['تسجيل الدخول','أدخل بيانات حسابك للوصول إلى مساحة العمل الخاصة بك.']
  return <main className="min-h-dvh bg-surface p-3 text-ink sm:p-5 lg:grid lg:grid-cols-[minmax(0,44fr)_minmax(0,56fr)] lg:gap-4">
    <AuthIdentity/>
    <div className="flex min-w-0 flex-col px-3 sm:px-8 lg:px-9">
    <div className="hidden min-h-14 justify-end pt-2 lg:flex"><span className="inline-flex h-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 font-semibold text-brand"><span className="size-1.5 rounded-full bg-success"/>بوابة IOMSTO</span></div>
    <section aria-labelledby="auth-title" className="mx-auto my-auto w-full max-w-[450px] space-y-6 py-8 sm:py-10">
      <header className="space-y-2.5">
        <span className="inline-flex items-center gap-2 font-semibold text-brand"><span className="grid size-8 place-items-center rounded-lg bg-wash"><Icon name="shield" size={17}/></span>بوابة الموظفين</span>
        <h1 id="auth-title" className="text-[clamp(2rem,4vw,3.25rem)] leading-tight font-bold">{titles[0]}</h1>
        <p className="text-base text-muted">{titles[1]}</p>
      </header>
      {message&&<p role="status" className={`rounded-lg p-3 ${soft}`}>{message}</p>}
      {link?(externalLink?<Form action={kind==='activate'?'تفعيل الحساب':'حفظ كلمة المرور'} submit={async d=>{const password=newPassword(d);if(kind==='activate')await authApi.activateEmployeeAccount({userId:userId!,token:token!,password});else await authApi.resetPassword({userId:userId!,token:token!,newPassword:password});go('/login')}}><p className="text-muted">الرابط صادر من Backend ومحدد بمدة صلاحية.</p><PasswordFields/></Form>:<p role="alert" className={errorStyle}>افتح رابط التفعيل أو الاستعادة الذي أرسله Backend بالبريد الإلكتروني.</p>):forgot?<><Form action="طلب رابط إعادة التعيين" submit={async d=>{await reset(val(d,'email'));setSent({})}}><Label name="البريد الإلكتروني"><input className={field} required type="email" name="email" dir="ltr" autoComplete="email" defaultValue={loginEmail}/></Label></Form>{sent&&<div role="status" className={`space-y-2 rounded-lg p-3 ${soft}`}><p>إذا كان العنوان مرتبطًا بحساب نشط، أرسل Backend رابط إعادة التعيين إلى البريد الإلكتروني.</p></div>}</>:<>
        <Form action="تسجيل الدخول" buttonIcon="arrow" buttonClass={authButton} layout="space-y-4" submit={async d=>authenticate(val(d,'userName'),val(d,'password'))}>
          <Label name="اسم المستخدم"><input value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} className={authInput} placeholder="اسم المستخدم" required type="text" name="userName" autoComplete="username" autoCapitalize="none" spellCheck={false} dir="ltr"/></Label>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <label htmlFor="login-password" className="font-semibold">كلمة المرور</label>
            </div>
            <div className="relative">
              <input id="login-password" value={password} onChange={e=>setPassword(e.target.value)} className={`${authInput} pl-13`} placeholder="••••••••" required type={reveal?'text':'password'} name="password" autoComplete="current-password" dir="ltr"/>
              <button type="button" aria-label="إظهار كلمة المرور" aria-pressed={reveal} className="absolute end-[3px] bottom-[3px] grid size-11 place-items-center rounded-lg text-muted hover:bg-wash hover:text-brand" onClick={()=>setReveal(!reveal)}><Icon name={reveal?'eye-off':'eye'} size={19}/></button>
            </div>
            <div className="flex justify-end">
              <button type="button" className="min-h-11 rounded-md px-1 font-semibold text-brand underline decoration-brand underline-offset-4 hover:decoration-current" onClick={()=>go('/forgot')}>نسيت كلمة المرور؟</button>
            </div>
          </div>
        </Form>
        <button className={secondary} onClick={()=>go('/careers')}>استعراض الشواغر والتقديم كمرشح</button>
        <p className="text-muted">لا تتوفر حسابات محلية. استخدم حسابًا صادرًا من Backend.</p>
      </>}
      {(link||forgot)&&<button className={secondary} onClick={()=>go('/login')}>العودة لتسجيل الدخول</button>}
    </section>
    <footer className="mx-auto flex w-full max-w-[450px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4 pb-3 text-muted">
      <span className="flex items-start gap-2"><Icon name="info" size={16} className="mt-0.5"/>عرض محلي. لا تستخدم بيانات دخول حقيقية.</span>
      <bdi className="font-bold tracking-[.12em] text-brand">IOMSTO</bdi>
    </footer>
    </div>
  </main>
}

function RequestList({rows,open}:{rows:HiringRequest[];open:(id:string)=>void}){
  return <Table headers={['الاحتياج الوظيفي','النوع','الإدارة','مقدم الطلب','الحالة','الإجراء']} sortValues={rows.map(r=>[r.entry.name,r.requestType??'',r.entry.dept,r.entry.person,r.entry.status])} rows={rows.map(({entry,requestType})=>[<span><strong className="block">{entry.name}</strong><bdi className="text-muted">{entry.id}</bdi></span>,requestType==='INTERNAL'?'داخلي':requestType==='RECRUITMENT'?'استقطاب خارجي':'غير محدد',entry.dept,entry.person,<Badge status={entry.status}/>,<button className={secondary} onClick={()=>open(entry.id)}>عرض التفاصيل</button>])}/>
}
const stepFor:Record<Stage,string> = {submit:'قيد المراجعة',approve:'بانتظار الاعتماد',returned:'معاد للتعديل',approved:'معتمد للتنفيذ',rejected:'مغلق بعد الرفض'}
const stepNames:Record<string,string>={
  DEPARTMENT_HEAD_REVIEW:'مراجعة رئيس القسم',
  IT_MANAGER_REVIEW:'مراجعة مدير تقنية المعلومات',
  FINANCE_MANAGER_REVIEW:'مراجعة مدير المالية',
  HR_MANAGER_APPROVAL:'اعتماد مدير الموارد البشرية',
}
const stepAliases:Record<string,string>={HR_MANAGER_FINAL_APPROVAL:'HR_MANAGER_APPROVAL'}
const decisionLabels:Record<string,string>={
  APPROVE:'تم الاعتماد',
  APPROVED:'تم الاعتماد',
  REJECT:'تم الرفض',
  REJECTED:'تم الرفض',
  RETURNED:'أُعيد للتعديل',
  REQUEST_CHANGES:'أُعيد للتعديل',
  SUBMITTED:'تم الإرسال',
  OPENED:'تم فتح الشاغر',
  PENDING:'قيد الانتظار',
}
const financeReviewFields=[
  {key:'budgetAvailability',label:'توفر الميزانية',options:['متاحة','غير متاحة','تحتاج تحقق']},
  {key:'appropriationSufficiency',label:'كفاية المخصصات',options:['كافية','غير كافية','تحتاج تحقق']},
  {key:'requestedQuantityFit',label:'ملاءمة العدد المطلوب',options:['ملائم','غير ملائم','يحتاج تعديل']},
  {key:'financialPlanAlignment',label:'التوافق مع الخطة المالية',options:['متوافق','غير متوافق','يحتاج تحقق']},
] as const
type FinanceReviewFieldKey=typeof financeReviewFields[number]['key']
const hrReviewFields=[
  {key:'organizationalFit',label:'توافق الوظيفة مع الهيكل والمسميات المعتمدة',options:['متوافق','غير متوافق','يحتاج مراجعة']},
  {key:'descriptionQualifications',label:'صحة الوصف الوظيفي والمؤهلات',options:['مكتملة وصحيحة','تحتاج تعديل','غير متوافقة']},
  {key:'requestedQuantityFit',label:'ملاءمة العدد المطلوب',options:['ملائم','غير ملائم','يحتاج تعديل']},
  {key:'workforcePlanFit',label:'التوافق مع خطة القوى العاملة',options:['متوافق','غير متوافق','يحتاج مراجعة']},
] as const
type HrReviewFieldKey=typeof hrReviewFields[number]['key']
function mapRequisition(item:JobRequisitionResponse,account:Account):HiringRequest{
  const status=item.requisitionStatus?.toUpperCase()
  const allowedActions=item.allowedActions??[]
  let stage:Stage='submit'
  if(status==='DRAFT')stage='returned'
  else if(['APPROVED','OPEN','FILLED','INTERNAL_FULFILLMENT_PENDING'].includes(status))stage='approved'
  else if(['CANCELLED','CLOSED','ON_HOLD'].includes(status))stage='rejected'
  else if(status==='SUBMITTED')stage=allowedActions.includes('APPROVE')?'approve':'submit'
  const isOwner=item.requestedByEmployeeId!=null&&String(item.requestedByEmployeeId)===account.employeeId
  const statusLabels:Record<string,string>={
    DRAFT:'مسودة',
    SUBMITTED:'قيد المراجعة',
    APPROVED:'معتمد للتنفيذ',
    OPEN:'تم فتح الشاغر',
    FILLED:'تم شغل الشاغر',
    INTERNAL_FULFILLMENT_PENDING:'بانتظار التلبية الداخلية',
    CANCELLED:'ملغي',
    CLOSED:'مغلق',
    ON_HOLD:'معلق',
  }
  const history=(item.approvalHistory??[]).map(decision=>({
    title:`${stepNames[decision.stepCode?.toUpperCase()??'']??decision.stepName??decision.stepCode??'قرار'} · ${decisionLabels[decision.decision?.toUpperCase()??'']??decision.decision}`,
    date:decision.decidedAt?formatDay(decision.decidedAt.slice(0,10)):'',
    note:decision.comment??undefined,
  }))
  const employmentTypeNames:Record<number,string>={1:'دوام كامل',2:'عقد',3:'مؤقت'}
  return{
    entry:{
      id:String(item.id),
      name:item.jobTitle,
      person:isOwner?account.name:item.requestedByEmployeeId?`مقدم الطلب #${item.requestedByEmployeeId}`:'مقدم الطلب',
      dept:item.departmentId===account.departmentId?(account.departmentName??`قسم ${item.departmentId}`):`قسم ${item.departmentId}`,
      date:item.createdAt?formatDay(item.createdAt.slice(0,10)):'',
      status:statusLabels[status]??status??'غير محدد',
      detail:item.jobDescription??undefined,
      history,
      // حفظ حقول الطلب الكاملة من استجابة Backend لعرضها في صفحة القرار
      values:{
        vacancyCount:String(item.vacancyCount),
        employmentType:item.employmentTypeId!=null?(employmentTypeNames[item.employmentTypeId]??`نوع توظيف ${item.employmentTypeId}`):'',
        requiredQualifications:item.requiredQualifications??'',
        targetStartDate:item.targetStartDate?formatDay(item.targetStartDate.slice(0,10)):'',
        positionId:item.positionId!=null?String(item.positionId):'',
        jobTitleId:item.jobTitleId!=null?String(item.jobTitleId):'',
        employmentTypeId:item.employmentTypeId!=null?String(item.employmentTypeId):'',
        evaluationTemplateId:item.recruitmentEvaluationTemplateId!=null?String(item.recruitmentEvaluationTemplateId):'',
        targetStartDateRaw:item.targetStartDate?item.targetStartDate.slice(0,10):'',
        priority:item.priority??'',
        needReason:item.needReason??'',
        justification:item.justification??'',
        requiredQualification:item.requiredQualification??item.requiredQualifications??'',
        minimumExperienceYears:item.minimumExperienceYears!=null?String(item.minimumExperienceYears):'',
        requiredSkills:item.requiredSkills??'',
        responsibilities:item.responsibilities??'',
        internalCoverageReason:item.internalCoverageReason??'',
        workNature:item.workNature??'',
        workPattern:item.workPattern??'',
        requiredCertificates:item.requiredCertificates??'',
      },
    },
    stage,
    owner:isOwner?account.id:'',
    reviewer:item.currentAssigneeUserIds?.[0]??'',
    approver:'',
    requestType:item.requestType??null,
    currentStage:item.currentStage,
    currentAssigneeUserIds:item.currentAssigneeUserIds??[],
    awaitingAssignment:item.awaitingAssignment,
    allowedActions,
    departmentId:item.departmentId,
  }
}
function NewRequisitionModal({actor,editing,close,onSaved}:{actor:Account;editing?:HiringRequest;close:()=>void;onSaved:(saved:JobRequisitionResponse)=>void}){
  const initial=editing?.entry.values??{}
  const [departmentId,setDepartmentId]=useState<number>(editing?.departmentId??actor.departmentId??0)
  const [lookups,setLookups]=useState<JobRequisitionLookups>()
  const [requestType,setRequestType]=useState<string>(editing?.requestType??'')
  const [title,setTitle]=useState(editing?.entry.name??'')
  const [vacancyCount,setVacancyCount]=useState(editing?.entry.values?.vacancyCount??'1')
  const [positionId,setPositionId]=useState(initial.positionId??'')
  const [jobTitleId,setJobTitleId]=useState(initial.jobTitleId??'')
  const [employmentTypeId,setEmploymentTypeId]=useState(initial.employmentTypeId??'')
  const [evaluationTemplateId,setEvaluationTemplateId]=useState(initial.evaluationTemplateId??'')
  const [targetStartDate,setTargetStartDate]=useState(initial.targetStartDateRaw??'')
  const [qualifications,setQualifications]=useState(initial.requiredQualification??initial.requiredQualifications??'')
  const [detail,setDetail]=useState(initial.justification??editing?.entry.detail??'')
  const [step,setStep]=useState(0)
  const [priority,setPriority]=useState(initial.priority??'MEDIUM')
  const [needReason,setNeedReason]=useState(initial.needReason??'')
  const [justification,setJustification]=useState(initial.justification??editing?.entry.detail??'')
  const [requiredQualification,setRequiredQualification]=useState(initial.requiredQualification??initial.requiredQualifications??'')
  const [minimumExperienceYears,setMinimumExperienceYears]=useState(initial.minimumExperienceYears??'')
  const [requiredSkills,setRequiredSkills]=useState(initial.requiredSkills??'')
  const [responsibilities,setResponsibilities]=useState(initial.responsibilities??'')
  const [internalCoverageReason,setInternalCoverageReason]=useState(initial.internalCoverageReason??'')
  const [workNature,setWorkNature]=useState(initial.workNature??'')
  const [workPattern,setWorkPattern]=useState(initial.workPattern??'')
  const [requiredCertificates,setRequiredCertificates]=useState(initial.requiredCertificates??'')
  const [loadError,setLoadError]=useState('')
  // تحميل قوائم القسم المختار: الأقسام المعروضة هي أقسام صلاحية الإنشاء فقط من Backend،
  // والمواقع والمسميات مقيدة بهذا القسم؛ تغيير القسم يعيد التحميل ويلغي الاختيارات المرتبطة به.
  useEffect(()=>{
    if(!departmentId)return
    let active=true
    setLoadError('')
    requisitionsApi.lookups(departmentId).then(data=>{if(active)setLookups(data)}).catch(error=>{if(active)setLoadError(errorText(error))})
    return()=>{active=false}
  },[departmentId])
  const departments=lookups?.departments??[]
  const showDepartmentPicker=!editing&&departments.length>1
  const positions=lookups?.positions??[]
  const jobTitles=lookups?.jobTitles??[]
  const isRecruitment=requestType==='RECRUITMENT'
  function pickPosition(value:string){
    setPositionId(value)
    const position=positions.find(item=>String(item.positionId)===value)
    if(position){
      setJobTitleId(String(position.jobTitleId))
      const titleItem=jobTitles.find(item=>item.jobTitleId===position.jobTitleId)
      if(titleItem)setTitle(titleItem.titleName)
    }
  }
  function pickJobTitle(value:string){
    setJobTitleId(value)
    const titleItem=jobTitles.find(item=>String(item.jobTitleId)===value)
    if(titleItem)setTitle(titleItem.titleName)
    if(value&&positionId){
      const position=positions.find(item=>String(item.positionId)===positionId)
      if(position&&String(position.jobTitleId)!==value)setPositionId('')
    }
  }
  function pickDepartment(value:number){
    setDepartmentId(value)
    setPositionId('')
    setJobTitleId('')
  }
  async function submit(){
    if(!departmentId)throw Error('لا يوجد نطاق قسم مخصص لهذا الحساب.')
    if(!isJobRequisitionType(requestType))throw Error('اختر نوع طلب الاحتياج.')
    const count=Number(vacancyCount)
    if(!Number.isInteger(count)||count<1)throw Error('أدخل عددًا صحيحًا موجبًا للشواغر.')
    if(!title.trim())throw Error('أدخل المسمى الوظيفي المطلوب.')
    if(!priority)throw Error('اختر أولوية الاحتياج.')
    if(!needReason)throw Error('اختر سبب الاحتياج.')
    if(!justification.trim())throw Error('أدخل مبررات الاحتياج.')
    if(!requiredQualification.trim())throw Error('أدخل المؤهل المطلوب.')
    if(!requiredSkills.trim())throw Error('أدخل المهارات المطلوبة.')
    if(!responsibilities.trim())throw Error('أدخل المهام والمسؤوليات.')
    if(isRecruitment&&!employmentTypeId)throw Error('اختر نوع التوظيف لطلبات الاستقطاب الخارجي.')
    if(isRecruitment&&!workNature)throw Error('اختر طبيعة الدوام للطلب الخارجي.')
    if(isRecruitment&&!workPattern)throw Error('اختر نمط العمل للطلب الخارجي.')
    if(requestType==='INTERNAL'&&!internalCoverageReason)throw Error('اختر نوع التغطية الداخلية.')
    if(!targetStartDate)throw Error('حدد موعد الحاجة للطلب.')
    const pos=positionId?Number(positionId):undefined
    const jt=jobTitleId?Number(jobTitleId):undefined
    if((pos&&!jt)||(!pos&&jt))throw Error('اختر الوظيفة والمسمى معًا من القوائم أو اتركهما دون تحديد.')
    if(targetStartDate&&targetStartDate<isoDay())throw Error('تاريخ المباشرة المستهدف لا يمكن أن يكون في الماضي.')
    if(minimumExperienceYears&&(!Number.isInteger(Number(minimumExperienceYears))||Number(minimumExperienceYears)<0||Number(minimumExperienceYears)>50))throw Error('أدخل سنوات خبرة صحيحة بين 0 و50.')
    const payload={
      requestType,
      jobTitle:title.trim(),
      vacancyCount:count,
      positionId:pos,
      jobTitleId:jt,
      employmentTypeId:employmentTypeId?Number(employmentTypeId):undefined,
      jobDescription:justification.trim(),
      requiredQualifications:requiredQualification.trim(),
      recruitmentEvaluationTemplateId:isRecruitment&&evaluationTemplateId?Number(evaluationTemplateId):undefined,
      targetStartDate:targetStartDate||undefined,
      priority,
      needReason,
      justification:justification.trim(),
      requiredQualification:requiredQualification.trim(),
      minimumExperienceYears:minimumExperienceYears?Number(minimumExperienceYears):undefined,
      requiredSkills:requiredSkills.trim(),
      responsibilities:responsibilities.trim(),
      internalCoverageReason:requestType==='INTERNAL'?internalCoverageReason:undefined,
      workNature:isRecruitment?workNature:undefined,
      workPattern:isRecruitment?workPattern:undefined,
      requiredCertificates:isRecruitment&&requiredCertificates.trim()?requiredCertificates.trim():undefined,
    }
    const saved=editing?await requisitionsApi.update(Number(editing.entry.id),payload):await requisitionsApi.create({departmentId,...payload})
    onSaved(saved)
  }
  return <Modal title={editing?'تعديل مسودة طلب الاحتياج':'طلب احتياج وظيفي جديد'} close={close}>
    <Form action={editing?'حفظ التعديلات':'حفظ المسودة'} submit={submit}>
      {loadError&&<p role="alert" className={errorStyle}>{loadError}</p>}
      <ol className="grid grid-cols-3 gap-2" aria-label="خطوات النموذج">
        {['البيانات التنظيمية','تفاصيل الاحتياج','المواصفات والتغطية'].map((label,index)=><li key={label}><button type="button" onClick={()=>setStep(index)} aria-current={step===index?'step':undefined} className={`min-h-11 w-full rounded-xl border px-2 text-sm font-semibold ${step===index?'border-brand bg-wash text-brand':'border-line text-muted'}`}>{index+1}. {label}</button></li>)}
      </ol>
      {step===0&&<div className="grid gap-4 sm:grid-cols-2">
        {showDepartmentPicker&&<Label name="الإدارة"><select required className={field} value={departmentId} onChange={e=>pickDepartment(Number(e.target.value))}>{departments.map(item=><option key={item.departmentId} value={item.departmentId}>{item.departmentName}</option>)}</select></Label>}
        {!editing&&departments.length<=1&&<div className="sm:col-span-2"><p className="rounded-xl bg-wash p-3 text-sm text-muted">الإدارة والقسم محددان تلقائيًا من صلاحياتك. لن يتم قبول قسم خارج نطاقك من الخادم.</p></div>}
        <Label name="نوع الطلب *"><select required name="requestType" value={requestType} onChange={e=>setRequestType(e.target.value)} className={field}><option value="" disabled>اختر نوع الطلب</option><option value="INTERNAL">داخلي — تغطية داخلية</option><option value="RECRUITMENT">استقطاب خارجي — فتح شاغر</option></select></Label>
        <Label name="المسمى الوظيفي المطلوب *"><input required name="title" value={title} onChange={e=>setTitle(e.target.value)} className={field}/></Label>
        <Label name="عدد الشواغر *"><input required min="1" step="1" type="number" value={vacancyCount} onChange={e=>setVacancyCount(e.target.value)} className={field}/></Label>
        <Label name="الأولوية *"><select required value={priority} onChange={e=>setPriority(e.target.value)} className={field}><option value="LOW">منخفضة</option><option value="MEDIUM">متوسطة</option><option value="HIGH">عالية</option><option value="URGENT">عاجلة</option></select></Label>
        <Label name="الموقع الوظيفي"><select value={positionId} onChange={e=>pickPosition(e.target.value)} className={field}><option value="">غير محدد</option>{positions.map(item=><option key={item.positionId} value={item.positionId}>{item.positionName}</option>)}</select></Label>
        <Label name="المسمى الوظيفي من الدليل"><select value={jobTitleId} onChange={e=>pickJobTitle(e.target.value)} className={field}><option value="">غير محدد</option>{jobTitles.map(item=><option key={item.jobTitleId} value={item.jobTitleId}>{item.titleName}</option>)}</select></Label>
      </div>}
      {step===1&&<div className="grid gap-4 sm:grid-cols-2">
        <Label name="سبب الاحتياج *"><select required value={needReason} onChange={e=>setNeedReason(e.target.value)} className={field}><option value="" disabled>اختر سبب الاحتياج</option><option value="NEW_POSITION">وظيفة جديدة</option><option value="REPLACEMENT">استبدال مغادر</option><option value="EXPANSION">توسع الفريق</option><option value="TEMPORARY_PROJECT">مشروع مؤقت</option><option value="INTERNAL_COVERAGE">تغطية داخلية</option><option value="OTHER">سبب آخر</option></select></Label>
        <Label name="موعد الحاجة *"><input required type="date" min={isoDay()} value={targetStartDate} onChange={e=>setTargetStartDate(e.target.value)} className={field}/></Label>
        <div className="sm:col-span-2"><Label name="مبررات الاحتياج *"><textarea required value={justification} onChange={e=>setJustification(e.target.value)} className={`${field} min-h-28 py-2`} placeholder="اشرح أثر عدم تغطية الاحتياج وأسباب تحديد العدد والموعد."/></Label></div>
      </div>}
      {step===2&&<div className="grid gap-4 sm:grid-cols-2">
        <Label name="المؤهل المطلوب *"><input required value={requiredQualification} onChange={e=>setRequiredQualification(e.target.value)} className={field} placeholder="مثال: بكالوريوس تقنية معلومات"/></Label>
        <Label name="سنوات الخبرة"><input min="0" max="50" step="1" type="number" value={minimumExperienceYears} onChange={e=>setMinimumExperienceYears(e.target.value)} className={field}/></Label>
        <div className="sm:col-span-2"><Label name="المهارات المطلوبة *"><textarea required value={requiredSkills} onChange={e=>setRequiredSkills(e.target.value)} className={`${field} min-h-24 py-2`} placeholder="مهارات تقنية، قيادية، أو لغوية مفصولة بفواصل."/></Label></div>
        <div className="sm:col-span-2"><Label name="المهام والمسؤوليات *"><textarea required value={responsibilities} onChange={e=>setResponsibilities(e.target.value)} className={`${field} min-h-28 py-2`} placeholder="اذكر المهام الأساسية ومسؤوليات الدور"/></Label></div>
        {requestType==='INTERNAL'&&<div className="sm:col-span-2"><Label name="نوع التغطية الداخلية *"><select required value={internalCoverageReason} onChange={e=>setInternalCoverageReason(e.target.value)} className={field}><option value="" disabled>اختر نوع التغطية</option><option value="TRANSFER">نقل</option><option value="PROMOTION">ترقية</option><option value="REASSIGNMENT">إعادة توزيع</option><option value="SECONDMENT">تكليف</option></select></Label></div>}
        {isRecruitment&&<>
          <Label name="نوع التوظيف *"><select required value={employmentTypeId} onChange={e=>setEmploymentTypeId(e.target.value)} className={field}><option value="">اختر نوع التوظيف</option>{lookups?.employmentTypes.map(item=><option key={item.employmentTypeId} value={item.employmentTypeId}>{item.typeName}</option>)}</select></Label>
          <Label name="طبيعة الدوام *"><select required value={workNature} onChange={e=>setWorkNature(e.target.value)} className={field}><option value="" disabled>اختر طبيعة الدوام</option><option value="PERMANENT">دوام دائم</option><option value="TEMPORARY">مؤقت</option><option value="CONTRACT">عقد</option><option value="INTERNSHIP">تدريب</option></select></Label>
          <Label name="نمط العمل *"><select required value={workPattern} onChange={e=>setWorkPattern(e.target.value)} className={field}><option value="" disabled>اختر نمط العمل</option><option value="ONSITE">من الموقع</option><option value="REMOTE">عن بُعد</option><option value="HYBRID">مختلط</option></select></Label>
          <Label name="الشهادات المطلوبة"><input value={requiredCertificates} onChange={e=>setRequiredCertificates(e.target.value)} className={field} placeholder="شهادات مهنية أو تراخيص"/></Label>
          <div className="sm:col-span-2"><Label name="قالب تقييم المرشحين"><select value={evaluationTemplateId} onChange={e=>setEvaluationTemplateId(e.target.value)} className={field}><option value="">غير محدد</option>{lookups?.evaluationTemplates.map(item=><option key={item.recruitmentEvaluationTemplateId} value={item.recruitmentEvaluationTemplateId}>{item.templateName}</option>)}</select></Label></div>
        </>}
      </div>}
      <div className="flex justify-between gap-2 border-t border-line pt-4">
        {step>0?<button type="button" className={secondary} onClick={()=>setStep(step-1)}>السابق</button>:<span/>}
        {step<2?<button type="button" className={primary} onClick={()=>setStep(step+1)}>التالي</button>:null}
      </div>
    </Form>
  </Modal>
}
function RequestDetails({actor,request,onDecision,editDraft,go}:{actor:Account;request:HiringRequest;onDecision:(s:Stage,n:string,d?:string)=>void|Promise<void>;editDraft:()=>void;go:(p:string)=>void}){
  const [choice,setChoice]=useState<'approve'|'returned'|'rejected'|null>(null)
  const [financeAssessment,setFinanceAssessment]=useState<Record<FinanceReviewFieldKey,string>>({
    budgetAvailability:'',
    appropriationSufficiency:'',
    requestedQuantityFit:'',
    financialPlanAlignment:'',
  })
  const [hrAssessment,setHrAssessment]=useState<Record<HrReviewFieldKey,string>>({
    organizationalFit:'',
    descriptionQualifications:'',
    requestedQuantityFit:'',
    workforcePlanFit:'',
  })
  const {entry,stage,employeeId}=request
  const available=actions(actor,request)
  const canEditDraft=request.allowedActions?.includes('EDIT_DRAFT')??false
  const normalizedStepCode=request.currentStage?.trim().toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'')??''
  const currentStepCode=stepAliases[normalizedStepCode]??normalizedStepCode
  const currentStepName=stepNames[currentStepCode]??request.currentStage??stepFor[stage]
  const myTurn=available.includes('approve')
  const itManagerReview=actor.role==='ITManager'&&currentStepCode==='IT_MANAGER_REVIEW'
  const hrManagerReview=actor.role==='HrManager'&&currentStepCode==='HR_MANAGER_APPROVAL'
  // تخصيص عرض مدير المالية: نفس النموذج الموحد، ببطاقة وإبراز مالي فقط
  const isFinanceStep=currentStepCode==='FINANCE_MANAGER_REVIEW'
  const isFinanceActor=actor.role==='FinanceManager'
  const financeView=isFinanceStep&&isFinanceActor
  const previousManagerDecision=entry.history?.find(item=>item.title.startsWith('مراجعة مدير تقنية المعلومات'))
  const previousApprovals=[
    {label:'رئيس القسم',prefix:'مراجعة رئيس القسم'},
    {label:'مدير الإدارة (مدير تقنية المعلومات)',prefix:'مراجعة مدير تقنية المعلومات'},
    {label:'مدير المالية',prefix:'مراجعة مدير المالية'},
  ].map(({label,prefix})=>({label,decision:entry.history?.find(item=>item.title.startsWith(prefix))}))
  const coveragePath=request.requestType==='INTERNAL'?'داخلي':request.requestType==='RECRUITMENT'?'خارجي':'غير محدد'
  const coverageDetails=request.requestType==='INTERNAL'
    ? (({TRANSFER:'نقل',PROMOTION:'ترقية',REASSIGNMENT:'إعادة توزيع',SECONDMENT:'تكليف'} as Record<string,string>)[entry.values?.internalCoverageReason??'']??entry.values?.internalCoverageReason)
    : request.requestType==='RECRUITMENT'
      ? [
          entry.values?.employmentType,
          ({PERMANENT:'دوام دائم',TEMPORARY:'مؤقت',CONTRACT:'عقد',INTERNSHIP:'تدريب'} as Record<string,string>)[entry.values?.workNature??'']??entry.values?.workNature,
          ({ONSITE:'من الموقع',REMOTE:'عن بُعد',HYBRID:'مختلط'} as Record<string,string>)[entry.values?.workPattern??'']??entry.values?.workPattern,
        ].filter(Boolean).join(' · ')
      : ''
  function financeDecisionComment(note:string){
    const missing=financeReviewFields.filter(({key})=>!financeAssessment[key])
    if(missing.length)throw Error(`أكمل التقييم المالي: ${missing.map(({label})=>label).join('، ')}.`)
    const assessment=`التقييم المالي:\n${financeReviewFields.map(({key,label})=>`${label}: ${financeAssessment[key]}`).join('\n')}`
    const normalizedNote=note.trim()
    const comment=[assessment,normalizedNote&&`ملاحظات مدير المالية: ${normalizedNote}`].filter(Boolean).join('\n\n')
    if(comment.length>1000)throw Error('اختصر الملاحظات ليبقى مجموع التقييم المالي والملاحظات ضمن 1000 حرف.')
    return comment
  }
  function hrDecisionComment(note:string){
    const missing=hrReviewFields.filter(({key})=>!hrAssessment[key])
    if(missing.length)throw Error(`أكمل مراجعة الموارد البشرية: ${missing.map(({label})=>label).join('، ')}.`)
    const assessment=`مراجعة الموارد البشرية:\n${hrReviewFields.map(({key,label})=>`${label}: ${hrAssessment[key]}`).join('\n')}`
    const route=`مسار التغطية: ${coveragePath}${coverageDetails?` — ${coverageDetails}`:''}`
    const normalizedNote=note.trim()
    const comment=[assessment,route,normalizedNote&&`ملاحظات مدير الموارد البشرية: ${normalizedNote}`].filter(Boolean).join('\n\n')
    if(comment.length>1000)throw Error('اختصر الملاحظات ليبقى تقييم الموارد البشرية وملاحظات القرار ضمن 1000 حرف.')
    return comment
  }
  const isCompleted=['APPROVED','OPEN','FILLED','INTERNAL_FULFILLMENT_PENDING'].includes(entry.status)||stage==='approved'
  // لا يُرسم مخطط سير عملية في نموذج القرار: الحالة الحالية تُعرض نصيًا في بطاقة الحالة أعلاه،
  // والتتبع الفعلي للخطوات يبقى في سجل الإجراءات والقرارات وحده.
  return <div className="space-y-5">
    <Heading title={entry.name} desc={`طلب احتياج وظيفي · ${entry.id}`} action={<button className={secondary} onClick={()=>go('/requests')}>العودة للطلبات</button>}/>
    {/* بطاقة الحالة الذكية: تجيب فورًا هل القرار عند هذا المستخدم أم عند غيره */}
    {myTurn&&financeView&&<section className="rounded-2xl bg-warning p-5 text-white"><h2 className="text-lg font-bold">هذا الطلب بانتظار قرارك المالي الآن</h2><p className="mt-1 text-sm opacity-90">وصل الطلب إلى خطوة المالية بعد اعتماد الخطوات السابقة. قرارك هنا هو المراجعة المالية قبل الاعتماد النهائي من مدير الموارد البشرية — بعد اعتمادك ينتقل الطلب تلقائيًا إلى الخطوة التالية.</p></section>}
    {myTurn&&itManagerReview&&<section className="rounded-2xl bg-primary p-5 text-white"><h2 className="text-lg font-bold">مراجعة مدير الإدارة</h2><p className="mt-1 text-sm opacity-90">راجع مبررات الاحتياج والعدد والمؤهلات قبل اتخاذ القرار. بالموافقة ينتقل الطلب إلى مدير المالية وفق مسار الاعتماد المعتمد.</p></section>}
    {myTurn&&hrManagerReview&&<section className="rounded-2xl bg-primary p-5 text-white"><h2 className="text-lg font-bold">المراجعة النهائية للموارد البشرية</h2><p className="mt-1 text-sm opacity-90">راجع الموافقات السابقة، والهيكل التنظيمي، ومواصفات الوظيفة، والعدد، وخطة القوى العاملة ومسار التغطية قبل اتخاذ القرار النهائي.</p></section>}
    {myTurn&&!financeView&&!itManagerReview&&!hrManagerReview&&<section className="rounded-2xl bg-primary p-5 text-white"><h2 className="text-lg font-bold">هذا الطلب بانتظار قرارك الآن</h2><p className="mt-1 text-sm opacity-90">أنت المسند إليه هذه الخطوة ({currentStepName}). بعد اعتمادك ينتقل الطلب تلقائيًا إلى الخطوة التالية في المسار دون أي إجراء إضافي منك.</p></section>}
    {isCompleted&&!myTurn&&<section className="rounded-2xl bg-success-soft p-5 text-success"><h2 className="text-lg font-bold">اكتمل اعتماد هذا الطلب</h2><p className="mt-1 text-sm">تم اعتماد الطلب وفتح الشاغر. راجع سجل القرارات بالأسفل لتفاصيل كل خطوة.</p></section>}
    {!myTurn&&!isCompleted&&currentStepName&&<section className="rounded-2xl bg-info-soft p-5 text-info"><h2 className="text-lg font-bold">الطلب الآن لدى: {currentStepName}</h2><p className="mt-1 text-sm">{request.awaitingAssignment?'بانتظار تعيين المسؤول عن هذه الخطوة من النظام.':'سيظهر نموذج القرار هنا فور وصول الطلب إلى خطوتك.'}</p></section>}
    <div className={`${panel} grid gap-4 p-5 sm:grid-cols-3`}><div><p className="text-muted">الحالة</p><span className="mt-2 block"><Badge status={employeeId?'تم التعيين':entry.status}/></span></div><div><p className="text-muted">الخطوة الحالية</p><strong>{employeeId?'اكتمل إنشاء الملف الوظيفي':currentStepName}</strong></div><div><p className="text-muted">المسند إليه</p><strong>{request.awaitingAssignment?'بانتظار تعيين المسؤول':myTurn?'أنت':currentStepName}</strong></div></div>
    {/* بيانات الطلب كاملة */}
    <Data highlightLabels={itManagerReview?['عدد الشواغر','المؤهل المطلوب','مبررات الاحتياج']:financeView?['عدد الشواغر','نوع التوظيف','مبررات الاحتياج','تاريخ المباشرة المستهدف']:hrManagerReview?['المسمى الوظيفي','عدد الشواغر','نوع الطلب','المؤهل المطلوب','مبررات الاحتياج','المهام والمسؤوليات']:undefined} items={ [
      ['المسمى الوظيفي',entry.name],
      ['عدد الشواغر',entry.values?.vacancyCount??''],
      ['الأولوية',({LOW:'منخفضة',MEDIUM:'متوسطة',HIGH:'عالية',URGENT:'عاجلة'} as Record<string,string>)[entry.values?.priority??'']??entry.values?.priority??'غير محدد'],
      ['نوع الطلب',request.requestType==='INTERNAL'?'داخلي — تغطية داخلية':request.requestType==='RECRUITMENT'?'استقطاب خارجي — فتح شاغر':'غير محدد'],
      ['سبب الاحتياج',({NEW_POSITION:'وظيفة جديدة',REPLACEMENT:'استبدال مغادر',EXPANSION:'توسع الفريق',TEMPORARY_PROJECT:'مشروع مؤقت',INTERNAL_COVERAGE:'تغطية داخلية',OTHER:'سبب آخر'} as Record<string,string>)[entry.values?.needReason??'']??entry.values?.needReason??'غير محدد'],
      ['الإدارة',entry.dept],
      ['مقدم الطلب',entry.person],
      ['تاريخ الطلب',entry.date],
      ['نوع التوظيف',entry.values?.employmentType??'غير محدد'],
      ['طبيعة الدوام',({PERMANENT:'دوام دائم',TEMPORARY:'مؤقت',CONTRACT:'عقد',INTERNSHIP:'تدريب'} as Record<string,string>)[entry.values?.workNature??'']??entry.values?.workNature??'غير محدد'],
      ['نمط العمل',({ONSITE:'من الموقع',REMOTE:'عن بُعد',HYBRID:'مختلط'} as Record<string,string>)[entry.values?.workPattern??'']??entry.values?.workPattern??'غير محدد'],
      ['نوع التغطية الداخلية',({TRANSFER:'نقل',PROMOTION:'ترقية',REASSIGNMENT:'إعادة توزيع',SECONDMENT:'تكليف'} as Record<string,string>)[entry.values?.internalCoverageReason??'']??entry.values?.internalCoverageReason??'غير مطبق'],
      ['تاريخ المباشرة المستهدف',entry.values?.targetStartDate??''],
      ['المؤهل المطلوب',entry.values?.requiredQualification??entry.values?.requiredQualifications??''],
      ['سنوات الخبرة',entry.values?.minimumExperienceYears?`${entry.values.minimumExperienceYears} سنة`:'غير محدد'],
      ['المهارات المطلوبة',entry.values?.requiredSkills??''],
      ['المهام والمسؤوليات',entry.values?.responsibilities??''],
      ['الشهادات المطلوبة',entry.values?.requiredCertificates??'غير مطلوبة'],
      ['مبررات الاحتياج',entry.values?.justification??entry.detail??''],
    ] }/>
    {itManagerReview&&<section className={`${panel} space-y-3 border-primary/30 p-5`}><h2 className="text-lg font-bold">تقييم الاحتياج</h2><p className="text-sm text-muted">مراجعة مركزة للعناصر الأساسية قبل إحالة الطلب إلى المالية أو إعادته لمقدم الطلب.</p><dl className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">مبررات الاحتياج</dt><dd className="mt-1 whitespace-pre-wrap">{entry.values?.justification??entry.detail??'غير محددة'}</dd></div><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">العدد المطلوب</dt><dd className="mt-1">{entry.values?.vacancyCount??'غير محدد'} · {entry.values?.priority?`الأولوية: ${({LOW:'منخفضة',MEDIUM:'متوسطة',HIGH:'عالية',URGENT:'عاجلة'} as Record<string,string>)[entry.values.priority]??entry.values.priority}`:''}</dd></div><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">المؤهل والخبرة</dt><dd className="mt-1 whitespace-pre-wrap">{entry.values?.requiredQualification??entry.values?.requiredQualifications??'غير محدد'}{entry.values?.minimumExperienceYears!==undefined?` · خبرة ${entry.values.minimumExperienceYears} سنة`:''}</dd></div><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">المهارات المطلوبة</dt><dd className="mt-1 whitespace-pre-wrap">{entry.values?.requiredSkills??'غير محددة'}</dd></div><div className="rounded-xl bg-canvas p-3 sm:col-span-2"><dt className="font-semibold text-muted">المهام والمسؤوليات</dt><dd className="mt-1 whitespace-pre-wrap">{entry.values?.responsibilities??'غير محددة'}</dd></div></dl></section>}
    {financeView&&<section className={`${panel} space-y-3 border-warning/30 p-5`}><h2 className="text-lg font-bold">قرار مدير الإدارة السابق</h2>{previousManagerDecision?<dl className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">القرار</dt><dd className="mt-1">{previousManagerDecision.title.split(' · ').slice(1).join(' · ')||'مسجل في سجل الموافقات'}</dd></div><div className="rounded-xl bg-canvas p-3"><dt className="font-semibold text-muted">التاريخ</dt><dd className="mt-1">{previousManagerDecision.date||'غير محدد'}</dd></div><div className="rounded-xl bg-canvas p-3 sm:col-span-2"><dt className="font-semibold text-muted">ملاحظات مدير الإدارة</dt><dd className="mt-1 whitespace-pre-wrap">{previousManagerDecision.note||'لم تُسجل ملاحظات مع القرار السابق.'}</dd></div></dl>:<p role="status" className="text-muted">لا يظهر قرار سابق لمدير الإدارة في سجل الموافقات لهذا الطلب.</p>}</section>}
    {financeView&&<section className={`${panel} space-y-4 border-warning/30 p-5`}><div><h2 className="text-lg font-bold">التقييم المالي</h2><p className="mt-1 text-sm text-muted">قيّم عناصر الطلب المالية؛ لا تُعرض مبالغ أو مخصصات غير موجودة في بيانات الطلب.</p></div><div className="grid gap-4 sm:grid-cols-2">{financeReviewFields.map(({key,label,options})=><Label key={key} name={`${label} *`}><select aria-required={myTurn} disabled={!myTurn} value={financeAssessment[key]} onChange={event=>setFinanceAssessment(current=>({...current,[key]:event.target.value}))} className={field}><option value="">اختر التقييم</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select></Label>)}</div><p className="text-xs text-muted">يلزم استكمال التقييم قبل إرسال أي قرار. يُحفظ التقييم مع ملاحظات القرار في سجل الموافقات باستخدام حقل التعليق الحالي.</p></section>}
    {hrManagerReview&&<section className={`${panel} space-y-4 border-primary/30 p-5`}><h2 className="text-lg font-bold">سجل الموافقات السابقة</h2><div className="grid gap-3 sm:grid-cols-3">{previousApprovals.map(({label,decision})=><article key={label} className="rounded-xl bg-canvas p-3"><h3 className="font-semibold">{label}</h3>{decision?<dl className="mt-2 space-y-2 text-sm"><div><dt className="text-muted">القرار</dt><dd>{decision.title.split(' · ').slice(1).join(' · ')||'مسجل في سجل الموافقات'}</dd></div><div><dt className="text-muted">التاريخ</dt><dd>{decision.date||'غير محدد'}</dd></div><div><dt className="text-muted">الملاحظات</dt><dd className="whitespace-pre-wrap">{decision.note||'لا توجد ملاحظات مسجلة.'}</dd></div></dl>:<p className="mt-2 text-sm text-muted">لا يوجد قرار مسجل في سجل الموافقات.</p>}</article>)}</div></section>}
    {hrManagerReview&&<section className={`${panel} space-y-4 border-primary/30 p-5`}><div><h2 className="text-lg font-bold">مراجعة الموارد البشرية</h2><p className="mt-1 text-sm text-muted">قيّم توافق الطلب، ثم راجع مسار التغطية المحدد في بياناته. تحفظ نتائج المراجعة مع الملاحظة في حقل التعليق الحالي.</p></div><div className="grid gap-4 sm:grid-cols-2">{hrReviewFields.map(({key,label,options})=><Label key={key} name={`${label} *`}><select aria-required={myTurn} disabled={!myTurn} value={hrAssessment[key]} onChange={event=>setHrAssessment(current=>({...current,[key]:event.target.value}))} className={field}><option value="">اختر التقييم</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select></Label>)}<div className="rounded-xl bg-canvas p-3 sm:col-span-2"><p className="font-semibold text-muted">مسار التغطية في الطلب</p><p className="mt-1">{coveragePath}{coverageDetails?` — ${coverageDetails}`:''}</p><p className="mt-1 text-xs text-muted">المسار معروض من بيانات الطلب الحالية ولا يمكن تغييره من قرار المراجعة.</p></div></div><p className="text-xs text-muted">يلزم استكمال عناصر المراجعة الأربعة قبل إرسال أي قرار.</p></section>}
    {/* نموذج القرار: يظهر فقط لمن يملك إجراءً مصرحًا به من Backend */}
    {myTurn&&<section className={`${panel} space-y-4 p-5`}><h2 className="text-lg font-bold">{itManagerReview?'قرار مدير الإدارة':financeView?'قرار مدير المالية':hrManagerReview?'الاعتماد النهائي لمدير الموارد البشرية':'قرارك'}</h2>
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="اختر القرار">
        <button type="button" role="radio" aria-checked={choice==='approve'} onClick={()=>setChoice('approve')} className={`rounded-xl border-2 p-4 text-start ${choice==='approve'?'border-success bg-success-soft':'border-line hover:border-control'}`}><strong className="block">✓ {hrManagerReview?'الاعتماد النهائي':financeView?'الموافقة وإحالة الطلب إلى مدير الموارد البشرية':itManagerReview?'الموافقة وإحالة الطلب':'اعتماد'}</strong><span className="mt-1 block text-sm text-muted">{hrManagerReview?'يعتمد الطلب نهائيًا بعد مراجعة الموارد البشرية.':financeView?'ينتقل الطلب إلى مدير الموارد البشرية للمراجعة التالية.':itManagerReview?'يحيل الطلب إلى مدير المالية لمراجعته.':'ينتقل الطلب مباشرة إلى الخطوة التالية في المسار.'}</span></button>
        {available.includes('returned')&&<button type="button" role="radio" aria-checked={choice==='returned'} onClick={()=>setChoice('returned')} className={`rounded-xl border-2 p-4 text-start ${choice==='returned'?'border-warning bg-warning-soft':'border-line hover:border-control'}`}><strong className="block">↩ {financeView?'إعادة لاستكمال أو تعديل البيانات':itManagerReview?'إعادة لرئيس القسم للتعديل':hrManagerReview?'إعادة الطلب للتعديل':'إعادة للتعديل'}</strong><span className="mt-1 block text-sm text-muted">{financeView?'يعاد الطلب إلى مقدمه مع ملاحظاتك لاستكمال البيانات أو تعديلها.':itManagerReview?'يعود الطلب إلى مقدمه مسودةً مع تعليقك لتصحيحه وإعادة إرساله.':hrManagerReview?'يعاد الطلب إلى مقدمه مع ملاحظات الموارد البشرية للتعديل.':'يعود الطلب إلى مقدمه مسودةً مع تعليقك لتصحيحه وإعادة إرساله.'}</span></button>}
        {available.includes('rejected')&&<button type="button" role="radio" aria-checked={choice==='rejected'} onClick={()=>setChoice('rejected')} className={`rounded-xl border-2 p-4 text-start ${choice==='rejected'?'border-danger bg-danger-soft':'border-line hover:border-control'}`}><strong className="block">✕ {hrManagerReview?'رفض الطلب نهائيًا':'رفض الطلب'}</strong><span className="mt-1 block text-sm text-muted">{financeView?'يُغلق الطلب نهائيًا مع ذكر سبب الرفض المالي في السجل.':'يُغلق الطلب نهائيًا مع ذكر سبب الرفض في السجل.'}</span></button>}
      </div>
      {choice&&<Form action={hrManagerReview&&choice==='approve'?'اعتماد طلب الاحتياج نهائيًا':hrManagerReview&&choice==='returned'?'إعادة الطلب للتعديل':(financeView||hrManagerReview)&&choice==='rejected'?'رفض الطلب':financeView&&choice==='approve'?'الموافقة وإحالة الطلب إلى مدير الموارد البشرية':financeView&&choice==='returned'?'إعادة الطلب لاستكمال البيانات':itManagerReview&&choice==='approve'?'الموافقة وإحالة الطلب إلى المالية':itManagerReview&&choice==='returned'?'إعادة الطلب لرئيس القسم':decisionNames[choice]} buttonClass={choice==='approve'?primary:secondary} submit={async d=>{await onDecision(choice,financeView?financeDecisionComment(val(d,'note')):hrManagerReview?hrDecisionComment(val(d,'note')):val(d,'note'));setChoice(null)}}>
        {choice==='returned'&&<Label name={financeView?'ملاحظات مدير المالية لاستكمال أو تعديل البيانات (مطلوبة)':itManagerReview?'ملاحظات مدير الإدارة لإعادة الطلب (مطلوبة)':hrManagerReview?'ملاحظات مدير الموارد البشرية لإعادة الطلب (مطلوبة)':'تعليق إعادة التعديل (مطلوب)'}><textarea required autoFocus maxLength={1000} className={`${field} py-2`} name="note" placeholder={financeView?'حدد البيانات المطلوب استكمالها أو تعديلها...':hrManagerReview?'حدد الملاحظات والتعديلات المطلوبة قبل إعادة الطلب...':'اكتب التعديلات المطلوبة ليعالجها رئيس القسم قبل إعادة الإرسال...'}/></Label>}
        {choice==='rejected'&&<Label name={itManagerReview?'سبب الرفض (مطلوب)':financeView?'سبب الرفض المالي (مطلوب)':hrManagerReview?'سبب الرفض النهائي من مدير الموارد البشرية (مطلوب)':'سبب الرفض (مطلوب)'}><textarea required autoFocus minLength={3} maxLength={1000} className={`${field} py-2`} name="note" placeholder={itManagerReview?"اشرح سبب رفض الاحتياج ليظهر في سجل القرار...":financeView?"اذكر سبب الرفض المالي لهذا الطلب...":hrManagerReview?"اذكر السبب النهائي لرفض الطلب...":"اذكر سبب رفض هذا الطلب..."}/></Label>}
        {choice==='approve'&&<Label name={financeView?'ملاحظات مدير المالية (اختيارية)':itManagerReview?'ملاحظات مدير الإدارة (اختيارية)':hrManagerReview?'ملاحظات مدير الموارد البشرية (اختيارية)':'ملاحظة الاعتماد (اختياري)'}><textarea maxLength={1000} className={`${field} py-2`} name="note" placeholder={financeView?'أضف أي ملاحظة إضافية على التقييم المالي...':itManagerReview||hrManagerReview?"أضف ملاحظة تُحفظ مع قرارك وتظهر في سجل الاعتماد...":"ملاحظة اختيارية على قرار الاعتماد..."}/></Label>}
      </Form>}
    </section>}
    {canEditDraft&&<section className={`${panel} p-5`}><button className={secondary} onClick={editDraft}>تعديل المسودة</button></section>}
    {available.includes('submit')&&!myTurn&&<section className={`${panel} space-y-3 p-5`}><h2 className="text-lg font-bold">إرسال الطلب</h2><Form action={decisionNames['submit']} submit={async d=>{await onDecision('submit','',val(d,'detail'))}}><Label name="مبررات الاحتياج"><textarea required className={`${field} py-2`} name="detail" defaultValue={entry.detail}/></Label></Form></section>}
    <section className={`${panel} p-5`}><h2 className="mb-4 text-lg font-bold">سجل الإجراءات والقرارات</h2><Timeline events={entry.history??[]}/></section>
  </div>
}

function Profile({employee,account,request,canInvite,letter,invite,go,back,records,attendanceLink,projectsLink,accountTab}:{employee:Employee;account?:Account;request?:HiringRequest;canInvite:boolean;letter?:Letter;invite:()=>Promise<void>;go:(p:string)=>void;back:boolean;records?:Record<string,Entry[]>;attendanceLink:boolean;projectsLink:boolean;accountTab:boolean}){
  const [tab,setTab]=useState(accountTab?3:0)
  const resources=['documents','leave','attendance','performance','training','benefits']
  const resource=resources[tab-4]
  const entries=resource?records?.[resource].filter(e=>e.employeeId===employee.id)??[]:[]
  return <div className="space-y-4"><Heading title="الملف الوظيفي" desc="بيانات الموظف وحالة حسابه ضمن جلسة المستخدم." action={back&&<button className={secondary} onClick={()=>go('/directory')}>العودة إلى الدليل</button>}/>
    <section className={`${panel} flex flex-wrap items-center justify-between gap-3 from-wash p-5 sm:p-6`}><div className="flex min-w-0 items-center gap-3"><Avatar name={employee.name} large/><div className="min-w-0"><h2 className="text-xl font-bold wrap-anywhere sm:text-2xl">{employee.name}</h2><p className="wrap-anywhere text-muted">{employee.job} · {employee.dept} · <bdi>{employee.id}</bdi></p></div></div><Badge status={employee.status}/></section>
    {(attendanceLink||projectsLink)&&<div className="flex flex-wrap gap-2">{attendanceLink&&<button className={secondary} onClick={()=>go(`/attendance/employee/${employee.id}`)}><Icon name="clock" size={16}/>سجل الحضور الشهري</button>}{projectsLink&&<button className={secondary} onClick={()=>go('/projects')}><Icon name="briefcase" size={16}/>مشاريعي ومهامي</button>}</div>}
    <div role="group" aria-label="أقسام الملف الوظيفي" className={`${panel} flex flex-wrap gap-1 p-2`}>{['البيانات الشخصية','البيانات الوظيفية','السجل الوظيفي','الحساب والدعوة',...(records?resources.map(key=>routeNames[key]):[])].map((t,i)=><button key={t} aria-pressed={tab===i} className={tabStyle} onClick={()=>setTab(i)}>{t}</button>)}</div>
    {tab===0&&<Data items={ [['الاسم',employee.name],['البريد الإلكتروني',employee.email],['رقم الجوال',employee.phone]] }/>}
    {tab===1&&<Data items={ [['الرقم الوظيفي',employee.id],['الإدارة',employee.dept],['المسمى الوظيفي',employee.job],['تاريخ المباشرة',formatDay(employee.date)]] }/>}
    {tab===2&&<section className={`${panel} space-y-4 p-5`}><Timeline events={employee.history??[{title:'تاريخ المباشرة',date:formatDay(employee.date)}]}/>{request&&back&&<button className={secondary} onClick={()=>go(`/request/${request.entry.id}`)}>عرض طلب التوظيف المرتبط</button>}</section>}
    {tab===3&&<section className={`${panel} space-y-4 p-5`}><Heading title="الحساب والدعوة" desc={account?.email??'لا يوجد حساب مرتبط بهذا الملف من Backend.'}/>{account&&<Badge status={account.password?'نشط':letter?'بانتظار تفعيل الدعوة':'بانتظار إرسال الدعوة'}/>}
      {canInvite&&<><p className="text-muted">يظهر رابط الدعوة في حالة الدعوة من Backend لهذا الملف. لا يُرسل بريد فعلي.</p>{letter&&<div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg p-3 ${soft}`}><span>حالة الدعوة من Backend · دعوة تفعيل الحساب</span><a className={secondary} href={`#${mailPath(letter)}`}>فتح الدعوة كموظف</a></div>}<Form action={letter?'إصدار دعوة بديلة':'إرسال دعوة تفعيل'} submit={invite}/></>}
    </section>}
    {resource&&records&&<>{resource==='leave'&&<p className={`${panel} p-4`}>الرصيد السنوي: <strong>{employee.balance} يومًا</strong></p>}<Table key={resource} headers={['السجل','التاريخ','الحالة','الإجراء']} sortValues={entries.map(e=>[e.name,e.day??e.date,e.status])} rows={entries.map(e=>[e.name,e.date,<Badge status={e.status}/>,<button className={secondary} onClick={()=>go(`/${resource}/${e.id}`)}>عرض السجل</button>])}/></>}
  </div>
}

function SystemStates(){
  const [state,setState]=useState('normal')
  async function load(fail:boolean){setState(fail?'error':'loading')}
  return <><section className={`${panel} space-y-4 p-5`}><Heading title="حالة التكامل" desc="تعرض هذه الصفحة ما يعمل عبر Backend وما بقي غير موصول."/><dl className="grid gap-3 sm:grid-cols-2">{[['المصادقة والتفويض','JWT و /api/auth/me والصلاحيات الفعلية من Backend'],['طلبات الموارد البشرية','الموظفون وطلبات الاحتياج وطلبات إنشاء الموظفين عبر REST'],['الإشعارات','REST inbox موصول؛ SignalR متاح في Backend ويظل REST مصدر الحقيقة'],['الوحدات غير المكتملة','المشاريع والمطالبات والرواتب لا تعرض عمليات محلية على أنها Backend']].map(([label,value])=><div key={label} className="rounded-xl bg-canvas p-3"><dt className="font-bold">{label}</dt><dd className="text-muted">{value}</dd></div>)}</dl></section><section className={`${panel} space-y-4 p-5`}><Heading title="حالات الواجهة" desc="اختبر التحميل والخطأ وإعادة المحاولة دون تغيير بيانات العمل."/><div className="flex flex-wrap gap-2"><button disabled={state==='loading'} className={secondary} onClick={()=>void load(true)}>إعادة تحميل بيانات API</button><button className={secondary} disabled={state==='loading'} onClick={()=>setState('empty')}>عرض حالة الفراغ</button></div>{state==='loading'?<p role="status" aria-busy="true">جارٍ التحميل…</p>:state==='error'?<div className={errorStyle}><p role="alert">تعذّر تحميل السجلات من Backend.</p><button className={`${secondary} mt-2`} onClick={()=>void load(false)}>إعادة المحاولة</button></div>:state==='empty'?<Empty>لا توجد سجلات.</Empty>:<p role="status">لم تُحمّل سجلات من Backend بعد.</p>}</section></>
}

export default function App(){
  const [path,setPath]=useState(readPath),[actorId,setActorId]=useState('')
  const sessionRestoreAttempted=useRef(false)
  const [users,setUsers]=useState(emptyAppState.users),[requests,setRequests]=useState(emptyAppState.requests)
  const [requestsActorId,setRequestsActorId]=useState('')
  const [requestRefresh,setRequestRefresh]=useState(0),[requestLoadError,setRequestLoadError]=useState(''),[requestLoading,setRequestLoading]=useState(false)
  const [requestDetailLoading,setRequestDetailLoading]=useState(false)
  const [employees,setEmployees]=useState(emptyAppState.employees),[employeeRefresh,setEmployeeRefresh]=useState(0),[records,setRecords]=useState<Record<string,Entry[]>>(emptyHrRecords)
  const [projects,setProjects]=useState(emptyAppState.projects),[rules,setRules]=useState(emptyRules)
  const [services,setServices]=useState(emptyAppState.services)
  const [corrections,setCorrections]=useState(emptyAppState.corrections)
  const [hrDashboard,setHrDashboard]=useState<any>(null)
  const [letters,setLetters]=useState<Letter[]>([])
  const [notices,setNotices]=useState<Notice[]>(emptyAppState.notices),[serverNotices,setServerNotices]=useState<Notice[]>([])
  const [notificationRefresh,setNotificationRefresh]=useState(0),[notificationLoading,setNotificationLoading]=useState(false),[notificationError,setNotificationError]=useState(''),[serverUnreadCount,setServerUnreadCount]=useState(0)
  const [dialog,setDialog]=useState<'new'|null>(null)
  const [editingRequisitionId,setEditingRequisitionId]=useState<number>()
  const [operation,setOperation]=useState<Dialog>()
  const [toast,setToast]=useState(''),[menu,setMenu]=useState(false)
  const [signingOut,setSigningOut]=useState(false)
  const [destination,setDestination]=useState('')
  const searchInput=useRef<HTMLInputElement>(null)
  const menuButton=useRef<HTMLButtonElement>(null)
  const navStart=useRef<HTMLButtonElement>(null)
  const mobileNav=useRef<HTMLElement>(null)
  const [loginEmail,setLoginEmail]=useState(''),[message,setMessage]=useState('')
  const main=useRef<HTMLElement>(null)
  const [query,setQuery]=useState(''),[dept,setDept]=useState(''),[status,setStatus]=useState('')
  const go=(p:string)=>{if(readPath()!==p)location.hash=p;setPath(p);setMenu(false);setDestination('');setDialog(null);setOperation(undefined)}
  useEffect(()=>{
    if(sessionRestoreAttempted.current || actorId || !authTokenStore.get()) return
    sessionRestoreAttempted.current=true
    void authApi.me().then(me=>{
      const role=ROLE_PRIORITY.find(candidate=>me.roles.includes(candidate))
      if(!role) throw Error('تم تسجيل الدخول، لكن دور الحساب غير مدعوم في واجهة العرض.')
      const departmentScopes=me.accessScope?.departments?.map(department=>({departmentId:department.departmentId,departmentName:department.departmentName??String(department.departmentId)}))
      const account:Account={id:me.userId,role,roles:me.roles.filter((item):item is Role=>item in roles),name:me.fullName?.trim()||me.username,email:me.username,employeeId:me.employeeId ? String(me.employeeId) : '',departmentId:departmentScopes?.[0]?.departmentId,departmentName:departmentScopes?.[0]?.departmentName,departmentScopes,permissions:collectPermissions(me)}
      setUsers([account])
      setActorId(account.id)
      if(readPath()==='/login') go('/dashboard')
    }).catch(()=>{
      authTokenStore.clear()
      sessionRestoreAttempted.current=false
    })
  },[actorId])
  useEffect(()=>{
    if(!actorId) return
    const account=users.find(user=>user.id===actorId)
    if(!account || !['SystemAdmin','HrManager','HrOfficer'].includes(account.role)) return
    void employeesApi.list({pageSize:100}).then(page=>{
      setEmployees(page.items.map((item:any)=>({
        id:String(item.employeeId),
        name:item.fullName,
        job:item.jobTitle?.jobTitleName ?? '',
        dept:item.department?.departmentName ?? '',
        email:item.email ?? '',
        phone:item.phoneNumber ?? '',
        date:item.hireDate ?? '',
        status:item.employmentStatus === 'ACTIVE' ? 'نشط' : item.employmentStatus ?? 'غير نشط',
        balance:0,
      })))
    }).catch(()=>setEmployees([]))
  },[actorId,users,employeeRefresh])
  useEffect(()=>{
    if(!actorId) return
    const account=users.find(user=>user.id===actorId)
    if(!account) return
    const canAccessRequests=['DepartmentHead','HrManager','HrOfficer','ExecutiveApprover','ITManager','FinanceManager'].includes(account.role)
      || (account.permissions?.some(permission=>JOB_REQUISITION_ACCESS_PERMISSIONS.includes(permission))??false)
    if(!canAccessRequests)return
    let active=true
    const load=async()=>{
      setRequestLoading(true)
      setRequestLoadError('')
      const canReview=['DepartmentHead','HrManager','HrOfficer','ExecutiveApprover','ITManager','FinanceManager'].includes(account.role)
        || (account.permissions?.some(permission=>JOB_REQUISITION_REVIEW_PERMISSIONS.includes(permission))??false)
      const [list,assigned]=await Promise.allSettled([
        requisitionsApi.list({pageSize:100}),
        canReview?requisitionsApi.pendingReview():Promise.resolve([] as JobRequisitionResponse[]),
      ])
      if(!active)return
      const items=list.status==='fulfilled'?list.value.items:[]
      const pendingItems=assigned.status==='fulfilled'?assigned.value:[]
      const failures=[
        list.status==='rejected'?'تعذر تحميل طلباتك.':'',
        canReview&&assigned.status==='rejected'?'تعذر تحميل الطلبات المسندة للمراجعة.':'',
      ].filter(Boolean)
      if(failures.length)setRequestLoadError(failures.join(' '))
      else setRequestLoadError('')
        const merged=new Map<number,JobRequisitionResponse>()
        items.forEach(item=>merged.set(item.id,item))
        pendingItems.forEach(item=>merged.set(item.id,item))
        setRequests([...merged.values()].map(item=>mapRequisition(item,account)))
        setRequestsActorId(account.id)
        setHrDashboard((previous:any)=>({
          ...(previous ?? {}),
          pendingJobRequisitions: pendingItems,
        }))
      setRequestLoading(false)
    }
    void load()
    return()=>{active=false}
  },[actorId,users,requestRefresh])
  useEffect(()=>{
    const [currentRoute,requestId]=path.split('?')[0].split('/').slice(1)
    if(currentRoute!=='request'||!requestId||!actorId||requests.some(item=>item.entry.id===requestId))return
    const account=users.find(user=>user.id===actorId)
    const id=Number(requestId)
    if(!account||!Number.isSafeInteger(id)||id<1)return
    let active=true
    setRequestDetailLoading(true)
    setRequestLoadError('')
    void requisitionsApi.get(id).then(response=>{
      if(active){
        setRequests(prev=>prev.some(item=>item.entry.id===requestId)?prev:[...prev,mapRequisition(response,account)])
        setRequestsActorId(account.id)
        setRequestLoadError('')
      }
    }).catch(error=>{
      if(active)setRequestLoadError(errorText(error))
    }).finally(()=>{
      if(active)setRequestDetailLoading(false)
    })
    return()=>{active=false}
  },[path,actorId,users,requests,requestRefresh])
  useEffect(()=>{
    if(!actorId)return
    let active=true
    setNotificationLoading(true)
    setNotificationError('')
    void notificationsApi.list().then(page=>{
      if(!active)return
      setServerNotices(page.items.map(item=>({
        id:`server-${item.id}`,
        serverId:item.id,
        target:actorId,
        text:item.body?`${item.title} · ${item.body}`:item.title,
        path:item.relatedEntityType==='JOB_REQUISITION'&&item.relatedEntityId?`/request/${item.relatedEntityId}`:item.relatedEntityType==='EMPLOYEE_CREATION_REQUEST'&&item.relatedEntityId?`/employee-creation-requests/${item.relatedEntityId}`:'/notifications',
        date:item.createdAt?formatDay(item.createdAt.slice(0,10)):'',
        read:!!item.readAt,
      })))
      setServerUnreadCount(page.unreadCount)
    }).catch(error=>{
      if(active)setNotificationError(errorText(error))
    }).finally(()=>{
      if(active)setNotificationLoading(false)
    })
    return()=>{active=false}
  },[actorId,notificationRefresh])
  useEffect(()=>{
    if(!actorId) return
    const account=users.find(user=>user.id===actorId)
    if(!account || !['HrManager','HrOfficer','SystemAdmin'].includes(account.role)) return
    Promise.allSettled([
      hrDashboardApi.employeeSummary(),
      hrDashboardApi.employeeGrowth('6m'),
      hrDashboardApi.recruitmentSummary(),
      hrDashboardApi.attendanceSummary(),
      hrDashboardApi.attendanceDistribution(),
      hrDashboardApi.leaveSummary(),
      hrDashboardApi.pendingRequests(),
      hrDashboardApi.notificationsSummary(),
    ]).then(results=>{
      const value=(index:number)=>results[index].status==='fulfilled' ? (results[index] as PromiseFulfilledResult<any>).value : null
      setHrDashboard((previous:any)=>({
        ...(previous ?? {}),
        employees:value(0), employeeGrowth:value(1), recruitment:value(2), attendance:value(3), attendanceDistribution:value(4),
        leave:value(5), pendingRequests:value(6), notifications:value(7),
      }))
    })
  },[actorId,users])
  useEffect(()=>{if(menu)navStart.current?.focus()},[menu])
  useEffect(()=>{const sync=()=>setPath(readPath());window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[])
  useEffect(()=>{const [route,search]=path.split('?');const selected=new URLSearchParams(search).get('status')??'';setQuery('');setDept(directoryDepartment(route));setStatus(selected==='approved-pending'?'معتمد للتنفيذ':selected);setMenu(false);setDialog(null);setOperation(undefined);window.scrollTo(0,0);main.current?.focus({preventScroll:true})},[path,actorId])
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),4200);return()=>clearTimeout(t)}},[toast])
  const actor=users.find(a=>a.id===actorId)
  const [route,search]=path.split('?')
  const params=new URLSearchParams(search)
  const [page,id,sub]=route.split('/').slice(1)
  const auth=['login','forgot','activate','reset'].includes(page)
  useEffect(()=>{
    if(!actor && page!=='careers' && !auth && !authTokenStore.get() && readPath()!=='/login'){
      location.hash='/login'
      setPath('/login')
    }
  },[actor,auth,page,path])
  async function signOut(){
    if(signingOut)return
    setSigningOut(true)
    try{
      // No logout endpoint is exposed by the current Backend contract. Clear only
      // authentication state and all user-derived in-memory data locally.
      authTokenStore.clear()
      setActorId('')
      setUsers([])
      setRequests([])
      setRequestsActorId('')
      setRequestLoadError('')
      setEmployees([])
      setRecords(emptyHrRecords())
      setProjects([])
      setRules(emptyRules)
      setServices([])
      setCorrections([])
      setHrDashboard(null)
      setLetters([])
      setNotices([])
      setServerNotices([])
      setServerUnreadCount(0)
      setNotificationError('')
      setLoginEmail('')
      setMessage('')
      setToast('')
      go('/login')
    } finally {
      setSigningOut(false)
    }
  }
  async function reset(email:string):Promise<void>{ await authApi.forgotPassword(email.trim()) }
  function redeem(_l:Letter,_password:string){ throw Error('لم يتم توفير Endpoint تفعيل أو تحديث كلمة المرور من Backend بعد.') }
  if(page==='careers')return <PublicCareersPortal go={go}/>
  if(auth||!actor)return <Auth key={auth?path:'/login'} path={auth?path:'/login'} users={users} letters={letters} loginEmail={loginEmail} setLoginEmail={setLoginEmail} message={message} go={go} reset={reset} redeem={redeem} signIn={a=>{setUsers([a]);setActorId(a.id);setMessage('');go('/dashboard')}}/>
  const employeePortal = actor.role==='Employee' ? <EmployeePortal actor={actor} path={path} go={go} signOut={signOut} signOutBusy={signingOut} toast={setToast}/> : null
  if(employeePortal) return employeePortal

  const hr=isHR(actor.role)
  const canCreateRequest=!!actor.departmentId&&(actor.permissions?.some(permission=>['HR.JOB_REQUISITION.DEPARTMENT.CREATE','HR.RECRUITMENT.MANAGE'].includes(permission))??false)
  const workflow=hr||['DepartmentHead','ExecutiveApprover','ITManager','FinanceManager'].includes(actor.role)||canCreateRequest||(actor.permissions?.some(permission=>JOB_REQUISITION_ACCESS_PERMISSIONS.includes(permission))??false)
  const manager=actor.role==='HrManager'
  const admin=actor.role==='SystemAdmin'
  const attendanceAccess=operationAccess(actor,'attendance',rules)
  const projectAccess=operationAccess(actor,'projects',rules)
  const reportRecords={...records,attendance:attendanceAccess?(records.attendance ?? []).map(e=>({...e,status:attendanceStatus(e,rules)})):[]}
  function notify(target:string,text:string,url:string){
    if(target!==actor?.id&&users.some(u=>u.id===target))setNotices(prev=>[notice(target,text,url),...prev])
  }
  async function markAllNoticesRead(){
    try{
      await notificationsApi.markAllRead()
      setServerNotices(prev=>prev.map(n=>({...n,read:true})))
      setServerUnreadCount(0)
      setNotices(prev=>prev.map(n=>n.target===actor?.id?{...n,read:true}:n))
      setNotificationError('')
    }catch(error){setNotificationError(errorText(error))}
  }
  function persistAttendance(_entry:Entry){ throw Error('لم يتم توفير Endpoint حفظ الحضور من Backend بعد.') }
  function persistCorrection(_entry:Correction){ throw Error('لم يتم توفير Endpoint تصحيح الحضور من Backend بعد.') }
  function persistProject(_entry:Project){ throw Error('لم يتم توفير Endpoint حفظ المشاريع من Backend بعد.') }
  const hrGroups=legacyGroups.filter(g=>manager)
  const showLegacy=hrGroups.some(g=>g.items.some(([key])=>key===page))||(manager&&page==='orgUnits')
  const own=`/profile/${actor.employeeId}`
  const visible=requestsActorId===actor.id?requests.filter(r=>canRead(actor,r)):[]
  const tasks=visible.filter(r=>actions(actor,r).length)
  const alerts=[...serverNotices,...notices].filter(n=>{
    if(n.target!==actor.id)return false
    const [unit,rid,view,tid]=n.path.split('/').slice(1)
    if(unit==='attendance')return attendanceAccess&&(rid==='correction'
      ? corrections.some(c=>c.id===view&&correctionScope(actor,employees,c))
      : records.attendance.some(e=>e.id===rid&&e.employeeId&&attendanceScope(actor,employees,e.employeeId,projects)))
    if(unit==='services'||unit==='claims'){
      const item=services.find(r=>unitOf(r)===unit&&r.id===view)
      return !!item&&(rid==='mine'?item.owner===actor.id:rid==='assigned'&&(canAct(actor,item,employees,projects)||canPay(actor,item,employees)||reviewHistory(actor,item,employees,projects)))
    }
    if(unit==='projects'){
      const p=projects.find(item=>item.id===rid)
      return projectAccess&&!!p&&readsProject(actor,p)&&(!tid||view!=='tasks'||projectTasks(actor,p).some(t=>t.id===tid))
    }
    if(unit==='request')return !!n.serverId||visible.some(r=>r.entry.id===rid)
    if(unit==='employee-creation-requests')return !!n.serverId
    return true
  })
  const unread=serverUnreadCount+alerts.filter(n=>!n.serverId&&!n.read).length
  const request=visible.find(r=>r.entry.id===id)
  const employee=employees.find(e=>e.id===id&&(hr||e.id===actor.employeeId))
  const employeeAccount=users.find(a=>a.employeeId===employee?.id)
  const linked=requests.find(r=>r.employeeId===employee?.id)
  const letter=letters.find(l=>l.accountId===employeeAccount?.id&&l.kind==='activate'&&!l.used&&l.expires>Date.now())
  const invitedAccounts=hr?visible.flatMap(r=>{
    const person=r.employeeId&&employees.find(e=>e.id===r.employeeId)
    const account=person&&users.find(a=>a.employeeId===person.id)
    if(!person||!account)return []
    const sent=letters.some(l=>l.accountId===account.id&&l.kind==='activate'&&!l.used&&l.expires>Date.now())
    return [{person,r,active:!!account.password,state:account.password?'نشط':sent?'بانتظار تفعيل الدعوة':'بانتظار إرسال الدعوة'}]
  }):[]
  const visibleEmployees=hr?employees:employees.filter(e=>e.id===actor.employeeId)
  const orgNames=[...new Set(visibleEmployees.map(e=>e.dept))]
  const openRequest=(rid:string)=>go(`/request/${rid}`)
  const openProfile=(eid:string)=>go(`/profile/${eid}`)
  const editDraft=(rid:string)=>{setEditingRequisitionId(Number(rid));setDialog('new')}
  const pass=(name:string,d:string,s:string)=>name.toLowerCase().includes(query.trim().toLowerCase())&&(!dept||d===dept)&&(!status||s===status)
  const filterProps={query,setQuery,dept,setDept,status,setStatus,orgNames:hr?orgNames:[...new Set(visible.map(r=>r.entry.dept))]}
  const nav=[
    {title:'نظرة عامة',items:[['/dashboard',roles[actor.role][1],'grid'],['/notifications','الإشعارات','bell']]},
    {title:'مساحة العمل',items:[...(workflow?[['/requests','طلبات الاحتياج','clipboard'],['/inbox',actor.role==='ExecutiveApprover'?'صندوق الاعتماد':'مهامي','inbox']]:[]),...(actor.permissions?.includes('HR.EMPLOYEE_CREATION.VIEW')?[['/employee-creation-requests','طلبات إنشاء الموظفين','users']]:[]),...(['HrManager','SystemAdmin'].includes(actor.role)?[['/department-head-assignments','تعيينات رؤساء الأقسام','tree']]:[]),...(['HrManager','HrOfficer'].includes(actor.role)?[['/hiring-requests','طلبات التعيين','checkcircle']]:[]),...(actor.role==='ExecutiveApprover'?[['/decisions','سجل القرارات التنفيذية','checkcircle']]:[]),...(hr?[['/directory','دليل الموظفين','users'],['/activation-status','متابعة تفعيل الحسابات','file']]:[]),...((hr||actor.permissions?.includes('HR.RECRUITMENT.MANAGE'))?[['/jobs','الشواغر','briefcase'],['/candidates','المرشحون','users'],['/interviews','المقابلات','calendar'],['/offers','العروض الوظيفية','file']]:[]),...(admin?[['/system','حالة التكامل','shield'],['/access-history','سجل تغييرات الإتاحة','file']]:[])]},
    {title:'معاملات الموظفين',items:[['/services','الطلبات','clipboard'],...(actor.role==='Employee'||reviewUnit(actor,'claims')||canConsult(actor)?[['/claims','المطالبات','file']]:[])]},
    {title:'وحدات التشغيل',items:[...(attendanceAccess?[['/attendance',actor.role==='Employee'?'حضوري':actor.role==='TeamLead'?'حضور الفريق':actor.role==='DepartmentHead'?'حضور القسم':actor.role==='ProjectManager'?'حضور أعضاء المشاريع':actor.role==='FinanceManager'?'أثر الحضور على الرواتب':'الحضور والانصراف','clock']]:[]),...(projectAccess?[['/projects',actor.role==='FinanceManager'?'مالية المشاريع':'المشاريع','briefcase'],...(actor.role!=='FinanceManager'?[['/projects/tasks',actor.role==='Employee'?'مهامي':actor.role==='TeamLead'?'مهام الفريق':'مهام المشاريع','clipboard']]:[])]:[]),...(admin?[['/module-settings','إعدادات الوحدات','shield']]:[])]},
    ...hrGroups.map(g=>({title:g.title,items:g.items.map(([key,label,icon])=>[`/${key}`,label,icon])})),
    {title:'حسابي',items:[[own,'ملفي الوظيفي','file'],['/password','تغيير كلمة المرور','shield']]},
  ].filter(g=>g.items.length)
  function persistService(item:Service) {
    setServices(prev=>prev.some(r=>r.id===item.id)?prev.map(r=>r.id===item.id?item:r):[item,...prev])
    const unit=unitOf(item), next=nextStep(item)
    if(next)notify(next.assignee,`معاملة محالة إليك: ${item.title}`,`/${unit}/assigned/${item.id}`)
    if(item.state==='approved'&&unit==='claims'&&next===undefined) {
      const finance=item.steps.find(s=>s.role==='FinanceManager'&&s.action==='verify')
      if(finance)notify(finance.assignee,`مطالبة بانتظار الصرف: ${item.title}`,`/claims/assigned/${item.id}`)
    }
    notify(item.owner,`تحديث حالة المعاملة: ${item.title}`,`/${unit}/mine/${item.id}`)
  }
  function render(){
    if(page==='services'||page==='claims'){
      return <Empty><p role="alert">هذه الوحدة غير مفعّلة: لا يوجد عقد Backend موثق للطلبات أو المطالبات العامة.</p></Empty>
    }
    if((sub!==undefined&&!['attendance','projects'].includes(page))||(id!==undefined&&!showLegacy&&!['attendance','projects','request','directory','profile','employee-creation-requests'].includes(page)))return <Empty><p role="alert">الصفحة غير متاحة لهذا الدور في العرض.</p></Empty>
    if(page==='employee-creation-requests'&&actor)return <EmployeeCreationWorkspace actor={actor} recordId={id} go={go} toast={setToast} onEmployeeFinalized={()=>setEmployeeRefresh(value=>value+1)}/>
    if(page==='department-head-assignments'&&actor)return <DepartmentRoleAssignmentsWorkspace actor={actor} toast={setToast}/>
    if(['jobs','candidates','interviews','offers','hiring-requests'].includes(page)&&actor)return <RecruitmentWorkspace page={page} actor={actor} toast={setToast} go={go}/>
    if(page==='attendance'&&attendanceAccess)return <Attendance key={path} actor={actor!} path={path} people={employees} accounts={users} rows={records.attendance ?? []} corrections={corrections} rules={rules} projects={projects} services={services} go={go} save={persistAttendance} saveCorrection={persistCorrection} updateRules={(_next: typeof rules) => { throw Error('لم يتم توفير Endpoint إعدادات التشغيل من Backend بعد.') }} notify={notify} toast={setToast}/>
    if(page==='projects'&&projectAccess)return <Empty><p role="alert">هذه الوحدة غير مفعّلة: لم يثبت عقد Backend للمشاريع والمهام والتكاليف.</p></Empty>
    if(page==='module-settings'&&admin)return <OperationsSettings actor={actor!} rules={rules} update={next=>{setRules(next);setToast('تم تحديث صلاحيات الوصول في جلسة المستخدم.')}}/>
    if(page==='dashboard'&&!id)return <RoleDashboard actor={actor!} people={employees} requests={visible} rows={records.attendance ?? []} corrections={corrections} projects={projects} services={services} rules={rules} notices={alerts} attendance={attendanceAccess} projectsEnabled={projectAccess} pendingInvitations={invitedAccounts.filter(a=>!a.active).length} go={go} newRequest={()=>{setEditingRequisitionId(undefined);setDialog('new')}} canCreateRequest={canCreateRequest} hrDashboard={hrDashboard} clock={()=>{if(attendanceAccess&&actor?.role==='Employee')setOperation(clockDialog(actor,employees.find(e=>e.id===actor.employeeId),(records.attendance ?? []).find(e=>e.employeeId===actor.employeeId&&e.day===isoDay()),rules,persistAttendance,setToast))}}/>
    if(page==='access-history'&&admin&&!id)return <><Heading title="سجل تغييرات الإتاحة" desc="إجراءات جلسة المستخدم فقط، وليست سجل تدقيق للخادم."/><History events={[...rules.accessHistory].reverse()}/></>
    if(page==='activation-status'&&hr&&!id)return <><Heading title="متابعة تفعيل الحسابات" desc="حالة الحسابات المرتبطة بالتعيينات المحلية؛ الدعوات لا تُرسل بالبريد." action={<button className={secondary} onClick={()=>go(params.has('pending')?'/activation-status':'/activation-status?pending=1')}>{params.has('pending')?'عرض كل الحسابات':'عرض غير المفعّلة فقط'}</button>}/><Table headers={['الموظف','طلب التعيين','حالة الحساب','الإجراء']} rows={invitedAccounts.filter(a=>!params.has('pending')||!a.active).map(({person,r,state})=>[person.name,<button className={secondary} onClick={()=>openRequest(r.entry.id)}>{r.entry.name}</button>,<Badge status={state}/>,<button className={secondary} onClick={()=>go(`/profile/${person.id}?tab=account`)}>الحساب والدعوة</button>])}/></>
    if(page==='decisions'&&actor?.role==='ExecutiveApprover'&&!id){
      const decision=params.get('decision')
      return <><Heading title="سجل القرارات التنفيذية" desc="الطلبات المعتمدة والمرفوضة ضمن إسناد حسابك فقط." action={<button className={secondary} onClick={()=>go('/decisions')}>كل القرارات</button>}/><RequestList rows={visible.filter(r=>['approved','rejected'].includes(r.stage)&&(!decision||r.stage===decision))} open={openRequest}/></>
    }
    if((page==='requests'||page==='inbox')&&workflow){
      const reviewOnly=page==='inbox'&&hr&&params.get('review')==='1'
      const items=page==='inbox'?(reviewOnly?tasks.filter(r=>actor&&actions(actor,r).length):tasks):visible
      if(reviewOnly)return <><Heading title="مراجعات التوظيف المسندة" desc="طلبات الاحتياج التي تنتظر مراجعة هذا الحساب." action={<button className={secondary} onClick={()=>go('/inbox')}>كل المهام</button>}/><RequestList rows={items} open={openRequest}/></>
      const requestRows=items.filter(item=>
        `${item.entry.name} ${item.entry.person} ${item.entry.id}`.toLowerCase().includes(query.trim().toLowerCase())
        && (!dept||item.entry.dept===dept)
        && (!status||item.entry.status===status||stages[item.stage]===status))
      const requestStatuses=[...new Set(items.map(item=>item.entry.status))]
      return <><Heading title={page==='inbox'&&actor?.role==='ExecutiveApprover'?'صندوق الاعتماد':routeNames[page]} desc={page==='inbox'?'الإجراءات المتاحة لهذا الحساب حسب الإسناد والمرحلة.':'تابع طلب الاحتياج ومساره التنفيذي.'} action={canCreateRequest&&<button className={primary} onClick={()=>{setEditingRequisitionId(undefined);setDialog('new')}}><Icon name="plus" size={16}/>طلب احتياج جديد</button>}/>{requestLoadError&&<div role="alert" className={errorStyle}>{requestLoadError}<button className={`${secondary} ms-2`} onClick={()=>setRequestRefresh(value=>value+1)}>إعادة المحاولة</button></div>}{requestLoading&&!items.length?<p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل الطلبات…</p>:<><Filters {...filterProps} statuses={requestStatuses}/><RequestList key={`${page}/${query}/${dept}/${status}`} rows={requestRows} open={openRequest}/></>}</>
    }
    if(page==='request'&&!request&&actor)return requestDetailLoading?<p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل تفاصيل الطلب…</p>:<div role="alert" className={errorStyle}>{requestLoadError||'الطلب غير موجود أو لا يمكن عرضه لهذا الحساب.'}<button className={`${secondary} ms-2`} onClick={()=>setRequestRefresh(value=>value+1)}>إعادة المحاولة</button></div>
    if(page==='request'&&request&&actor)return <>{requestLoadError&&<div role="alert" className={errorStyle}>{requestLoadError}<button className={`${secondary} ms-2`} onClick={()=>setRequestRefresh(value=>value+1)}>إعادة المحاولة</button></div>}<RequestDetails key={id} {...{actor,request,go}} editDraft={()=>editDraft(id)} onDecision={async (s,n,d)=>{
      const requisitionId=Number(request.entry.id)
      if(!Number.isFinite(requisitionId)) throw Error('معرّف الطلب غير صالح.')
      let updated:JobRequisitionResponse
      if(s==='approve')updated=await requisitionsApi.approve(requisitionId,n)
      else if(s==='returned')updated=await requisitionsApi.requestChanges(requisitionId,n)
      else if(s==='rejected')updated=await requisitionsApi.reject(requisitionId,n)
      else if(s==='approved')updated=await requisitionsApi.open(requisitionId)
      else if(s==='submit')updated=await requisitionsApi.submit(requisitionId)
      else throw Error('الإجراء غير مدعوم.')
      setRequests(prev=>prev.map(item=>item.entry.id===String(updated.id)?mapRequisition(updated,actor):item))
      setRequestsActorId(actor.id)
      setRequestLoadError('')
      setNotificationRefresh(value=>value+1)
      setToast('تم تنفيذ الإجراء على Backend وتحديث الطلب.')
    }}/></>
    if(page==='directory'&&hr){
      const filtered=employees.filter(e=>pass(`${e.name} ${e.id} ${e.job} ${e.email}`,e.dept,e.status))
      return <><Heading title="دليل الموظفين" desc="ابحث في ملفات الموظفين الحالية واعرض بياناتهم."/><Filters {...filterProps} statuses={['نشط','غير نشط']}/><Table key={`${query}/${dept}/${status}`} headers={['الموظف','الإدارة','المسمى الوظيفي','الحالة','الإجراء']} sortValues={filtered.map(e=>[e.name,e.dept,e.job,e.status])} rows={filtered.map((e,i)=>[<span className="flex items-center gap-2"><Avatar name={e.name} i={i}/><span><strong className="block">{e.name}</strong><bdi className="text-muted">{e.id}</bdi></span></span>,e.dept,e.job,<Badge status={e.status}/>,<button className={secondary} onClick={()=>openProfile(e.id)}>فتح الملف</button>])}/></>
    }
    if(page==='profile'&&employee)return <Profile key={path} accountTab={params.get('tab')==='account'} {...{employee,letter,go}} attendanceLink={attendanceAccess&&attendanceScope(actor!,employees,employee.id)} projectsLink={projectAccess&&employee.id===actor!.employeeId&&actor!.role!=='FinanceManager'} records={manager?reportRecords:undefined} account={employeeAccount} request={linked} back={hr} canInvite={hr&&!!linked&&!!employeeAccount&&!employeeAccount.password} invite={async()=>{if(!hr||!employeeAccount||employeeAccount.password)throw Error('إرسال الدعوة غير متاح.');await employeesApi.inviteAccount(employee.id);setToast('تم إرسال دعوة تفعيل الحساب عبر Backend.')}}/>
    if(page==='notifications')return <><Heading title="الإشعارات" desc={`${unread} غير مقروءة · تحديثات مساحة العمل`} action={unread>0&&<button className={secondary} onClick={()=>void markAllNoticesRead()}>تحديد الكل كمقروء</button>}/>{notificationError&&<div role="alert" className={errorStyle}>{notificationError}<button className={`${secondary} ms-2`} onClick={()=>setNotificationRefresh(value=>value+1)}>إعادة المحاولة</button></div>}{notificationLoading&&!alerts.length?<p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل الإشعارات…</p>:alerts.length?<div className={`${panel} divide-y divide-line`}>{alerts.map(n=><button key={n.id} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-start hover:bg-canvas" onClick={async()=>{if(n.serverId){try{await notificationsApi.markRead(n.serverId);setServerNotices(prev=>prev.map(item=>item.id===n.id?{...item,read:true}:item));if(!n.read)setServerUnreadCount(count=>Math.max(0,count-1))}catch(error){setNotificationError(errorText(error));return}}else setNotices(prev=>prev.map(item=>item.id===n.id?{...item,read:true}:item));go(n.path)}}><span><strong>{n.text}</strong><span className="block text-muted">{n.date}{!n.read?' · غير مقروء':''}</span></span><Icon name="arrow" size={16}/></button>)}</div>:<Empty>لا توجد إشعارات لهذا الحساب.</Empty>}</>
    if(page==='password'&&actor)return <section className={`${panel} max-w-xl space-y-5 p-5`}><Heading title="تغيير كلمة المرور" desc="أكّد كلمة المرور الحالية قبل تعيين كلمة مرور أخرى."/ ><Form action="حفظ كلمة المرور" submit={async d=>{const password=newPassword(d);await authApi.changePassword({currentPassword:val(d,'current'),newPassword:password});setMessage('تم تغيير كلمة المرور عبر Backend.')}}><PasswordFields change/></Form></section>
    if(page==='system'&&actor?.role==='SystemAdmin')return <SystemStates/>
    if(showLegacy)return <HrWorkspace key={page} page={page} recordId={id} employees={employees} records={reportRecords} hires={visible.filter(r=>r.employeeId).map(r=>r.entry.dept)} notify={setToast} navigate={(key,rid)=>go(`/${key}${rid?`/${rid}`:''}`)} openDepartment={d=>go(`/directory/${encodeURIComponent(d)}`)}/>
    return <Empty><p role="alert">الصفحة غير موجودة أو غير متاحة لهذا الدور في العرض.</p><button className={secondary} onClick={()=>go('/dashboard')}>العودة إلى اللوحة</button></Empty>
  }
  const pageLabel=page==='payroll'&&!showLegacy || page==='projects'&&!projectAccess
    ? 'مساحة العمل'
    : page==='projects'&&actor.role==='FinanceManager'
      ? 'مالية المشاريع'
      : routeNames[page]??'مساحة العمل'
  const destinations=destination.trim()?nav.flatMap(group=>group.items).filter(([,label])=>label.includes(destination.trim())).slice(0,7):[]
  const closeNav=()=>{setMenu(false);requestAnimationFrame(()=>menuButton.current?.focus())}
  return <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
    <a href="#hr-main" onClick={e=>{e.preventDefault();main.current?.focus()}} className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">انتقل إلى المحتوى</a>
    {menu&&<div aria-hidden="true" className="fixed inset-0 z-30 bg-night/75 backdrop-blur-[2px] lg:hidden" onClick={closeNav}/>}
    <aside id="navigation" ref={mobileNav} onKeyDown={e=>{
      if(!menu)return
      if(e.key==='Escape'){e.stopPropagation();closeNav()}
      if(e.key==='Tab'){
        const controls=mobileNav.current?.querySelectorAll('button')
        if(!controls?.length)return
        const first=controls[0],last=controls[controls.length-1]
        if(e.shiftKey&&e.target===first){e.preventDefault();last.focus()}
        if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus()}
      }
    }} className={`${menu?'flex':'hidden lg:flex'} fixed inset-y-0 start-0 z-40 w-[min(85vw,240px)] flex-col border-e border-line bg-surface text-ink lg:sticky lg:top-0 lg:h-dvh`}>
      <div className="flex min-h-[72px] shrink-0 items-center justify-between gap-2 border-b border-line px-3"><button ref={navStart} className="min-w-0 truncate rounded-lg py-1 text-start" onClick={()=>go('/dashboard')}><Logo/></button><button className={`${secondary} shrink-0 px-0 lg:hidden`} aria-label="إغلاق التنقل" onClick={closeNav}><Icon name="close" size={17}/></button></div>
      <nav aria-label="التنقل الرئيسي" className="min-h-0 grow space-y-5 overflow-y-auto overscroll-contain px-3 py-5">{nav.map(g=><section className="space-y-0.5" key={g.title}><h2 className="mb-1 px-3 font-medium text-muted">{g.title}</h2>{g.items.map(([url,label,icon])=>{const active=route===url||(url===`/${page}`&&!route.startsWith('/projects/tasks'))||(url==='/requests'&&page==='request')||(url==='/directory'&&page==='profile'&&route!==own)||(url==='/organization'&&page==='orgUnits')||(url==='/projects/tasks'&&route.startsWith('/projects/tasks/'));return <button aria-current={active?'page':undefined} key={url} className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-start font-medium transition-colors focus-visible:-outline-offset-2 ${active?'bg-wash font-bold text-brand':'text-muted hover:bg-raised'}`} onClick={()=>go(url)}>{active&&<span className="absolute inset-y-2.5 start-0 w-[3px] rounded-full bg-brand"/>}<Icon name={icon} size={18}/><span className="grow">{label}</span>{url==='/inbox'&&tasks.length>0&&<span className="rounded-full bg-info-soft px-2 text-xs text-info">{tasks.length}</span>}</button>})}</section>)}</nav>
      <div className="shrink-0 border-t border-line p-3"><button className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 text-start hover:bg-raised" onClick={()=>go(own)}><Avatar name={actor.name}/><span><strong className="block">{actor.name}</strong><span className="text-muted">{roles[actor.role][0]}</span></span></button><button disabled={signingOut} aria-busy={signingOut} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 text-start text-muted hover:bg-raised disabled:cursor-wait disabled:opacity-70" onClick={()=>void signOut()}><Icon name="logout" size={18}/>{signingOut?'جارٍ تسجيل الخروج…':'تسجيل الخروج / تبديل الدور'}</button></div>
    </aside>
    <div className="min-w-0" inert={menu||undefined}><header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-xl"><div className="mx-auto flex min-h-[72px] max-w-[1560px] items-center justify-between gap-3 px-3 py-2 sm:px-7">
      <div className="flex min-w-0 items-center gap-2.5"><button ref={menuButton} className={`${secondary} px-0 lg:hidden`} aria-label="فتح التنقل" aria-expanded={menu} aria-controls="navigation" onClick={()=>setMenu(true)}><Icon name="menu" size={18}/></button><span className="hidden items-center gap-2 text-muted xl:inline-flex"><Icon name="grid" size={16}/>مساحة العمل<Icon name="chevron" size={14} className="rotate-180"/></span><span className="font-semibold wrap-anywhere">{pageLabel}</span></div>
      <form role="search" className="relative hidden w-full max-w-[320px] sm:block" onSubmit={e=>{e.preventDefault();if(destinations[0])go(destinations[0][0])}} onKeyDown={e=>{if(e.key==='Escape'){setDestination('');searchInput.current?.focus()}}}>
        <Icon name="search" size={17} className="pointer-events-none absolute start-3 top-3.5 text-muted"/><input ref={searchInput} type="search" value={destination} onChange={e=>setDestination(e.target.value)} className={`${field} border-line bg-raised ps-9`} aria-label="البحث عن صفحة" placeholder="ابحث عن صفحة في مساحة العمل…"/>
        {destination.trim()&&<div className={`${panel} absolute inset-x-0 top-full mt-2 p-1.5 shadow-raised`}>{destinations.length?destinations.map(([url,label,icon])=><button type="button" key={url} onClick={()=>go(url)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-start hover:bg-wash"><Icon name={icon} size={16} className="text-brand"/>{label}</button>):<p role="status" className="p-3 text-muted">لا توجد صفحات مطابقة.</p>}</div>}
      </form>
      <div className="flex shrink-0 items-center gap-2"><button className={`${secondary} relative px-0`} aria-label={`الإشعارات: ${unread} غير مقروءة`} onClick={()=>go('/notifications')}><Icon name="bell" size={18}/>{unread>0&&<span className="absolute end-2 top-2 size-2 rounded-full bg-gold ring-2 ring-surface"/>}</button><button className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-raised" aria-label={`الملف الوظيفي: ${actor.name}`} onClick={()=>go(own)}><Avatar name={actor.name}/></button></div></div></header>
      <main id="hr-main" ref={main} tabIndex={-1} className="mx-auto max-w-[1560px] space-y-5 px-3 pb-8 pt-5 sm:px-7 sm:pt-7">{render()}<p className="flex items-start gap-2 border-t border-line pt-4 text-muted"><Icon name="info" size={16} className="mt-0.5 text-success"/><span>IOMSTO · البيانات معروضة من Backend. تُحدّث بعد نجاح طلب API.</span></p></main>
    </div>
    {toast&&<div role="status" className="fixed bottom-4 end-4 z-50 flex max-w-[calc(100vw-2rem)] animate-[dialog-in_180ms_ease-out] items-center gap-3 rounded-xl border border-mint/25 bg-night px-4 py-3 text-white shadow-xl"><Icon name="checkcircle" size={20} className="text-mint"/>{toast}</div>}
    {operation&&<OperationDialog dialog={operation} close={()=>setOperation(undefined)}/>}
    {dialog==='new'&&canCreateRequest&&<NewRequisitionModal actor={actor} editing={editingRequisitionId?requests.find(item=>item.entry.id===String(editingRequisitionId)):undefined} close={()=>{setDialog(null);setEditingRequisitionId(undefined)}} onSaved={saved=>{const wasEditing=editingRequisitionId;const mapped=mapRequisition(saved,actor);setRequests(prev=>prev.some(item=>item.entry.id===String(saved.id))?prev.map(item=>item.entry.id===String(saved.id)?mapped:item):[mapped,...prev]);setRequestsActorId(actor.id);setRequestLoadError('');setDialog(null);setEditingRequisitionId(undefined);openRequest(String(saved.id));setToast(wasEditing?'تم حفظ تعديلات المسودة.':'تم حفظ المسودة. أرسلها للمراجعة من صفحة التفاصيل.')}}/>}
  </div>
}
