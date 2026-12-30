import { useState } from 'react'
import { formatDay, isoDay, type Employee } from '@/domain/hr/types.ts'
import { Label, Table } from '@/shared/components/hr-components.tsx'
import { Badge, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { roles, type Account } from '@/domain/identity/identity.ts'
import { EmptyView, History, OperationDialog, Stats, Tabs, Unavailable, sar, value, type Dialog } from '@/shared/components/operations-ui.tsx'
import type { Project } from '@/domain/operations/operations.ts'
import { advanceService, canAct, canConsult, canPay, canSubmitService, consults, createService, eligibleProjects, kinds, labels, nextStep, reviewHistory, reviewUnit, serviceStatus, stepLabels, units, unitOf, type Kind, type Service, type Unit } from '@/domain/transactions/transactions.ts'

type Props = {
  actor: Account; unit: Unit; path: string; rows: Service[]; people: Employee[]; projects: Project[];
  go: (path: string) => void; save: (row: Service) => void; toast: (message: string) => void;
}

function Fields({ unit, actor, projects }: Pick<Props,'unit'|'actor'|'projects'>) {
  const options = eligibleProjects(actor,projects)
  const allowed = kinds[unit].filter(k => k !== 'expense' || options.length)
  const [kind,setKind] = useState<Kind>(allowed[0])
  const [start,setStart] = useState('')
  return <>
    <Label name="النوع"><select className={field} name="kind" value={kind} onChange={e=>setKind(e.target.value as Kind)}>{allowed.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></Label>
    <Label name="العنوان"><input className={field} name="title" required maxLength={100}/></Label>
    {kind === 'leave' && <div className="grid gap-3 sm:grid-cols-2"><Label name="من تاريخ"><input className={field} type="date" name="start" min={isoDay()} required value={start} onChange={e=>setStart(e.target.value)}/></Label><Label name="إلى تاريخ"><input className={field} type="date" name="end" min={start || isoDay()} required/></Label></div>}
    {kind === 'expense' && <Label name="المشروع"><select className={field} name="project" required defaultValue=""><option value="">اختر مشروعًا</option>{options.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></Label>}
    {(unit === 'claims' || kind === 'allowance') && <Label name="المبلغ بالريال السعودي"><input className={field} name="amount" type="number" min="0.01" max="1000000" step="0.01" required/></Label>}
    <Label name="التفاصيل"><textarea className={`${field} py-2`} name="detail" required rows={3} maxLength={1000}/></Label>
    {unit === 'claims' && <Label name="المستند الداعم (PDF أو PNG أو JPEG، حتى 10 ميغابايت)"><input className={`${field} py-2`} name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" required/><span className="text-muted">يُحتفظ بالمرفق في هذه الجلسة فقط، ولا يُرفع إلى خادم.</span></Label>}
  </>
}

export default function Services({ actor, unit, path, rows, people, projects, go, save, toast }: Props) {
  const base = `/${unit}`, name = units[unit]
  const [lane, id, extra] = path.split('?')[0].split('/').slice(2)
  const current = lane || 'mine'
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('')
  const [completed,setCompleted] = useState(false)
  const [dialog,setDialog] = useState<Dialog>()
  const review = reviewUnit(actor,unit)
  const consult = unit === 'claims' && canConsult(actor)
  const isClaims = unit === 'claims'
  const canSubmit = canSubmitService(actor)
  const tabs: [string,string][] = [[base,isClaims?'مطالباتي':'طلباتي'], ...(review ? [[`${base}/assigned`,'الموكلة إليّ']] as [string,string][] : []), ...(consult ? [[`${base}/consult`,'اطلاع الموارد البشرية']] as [string,string][] : [])]
  const act = (row: Service) => canAct(actor,row,people,projects)
  const pay = (row: Service) => canPay(actor,row,people)
  const past = (row: Service) => reviewHistory(actor,row,people,projects)
  const scope = rows.filter(r=>unitOf(r)===unit).filter(r=>current === 'mine' ? r.owner === actor.id :
    current === 'assigned' && review ? act(r) || pay(r) || past(r) : current === 'consult' && consult && consults(actor,r))
  if (extra !== undefined || !['mine','assigned','consult'].includes(current) || (current === 'assigned' && !review) || (current === 'consult' && !consult)) return <Unavailable/>
  const route = current === 'mine' ? base : `${base}/${current}`
  const row = scope.find(r=>r.id===id)
  if (id !== undefined && !row) return <Unavailable/>
  const person = (r: Service) => people.find(e=>e.id===r.employee)?.name ?? '—'
  const list = scope.filter(r=>current !== 'assigned' || (completed ? past(r) && !act(r) && !pay(r) : act(r) || pay(r)))
  const filtered = list.filter(r=>(!filter || serviceStatus(r) === filter) && `${r.title} ${r.id} ${current === 'mine' ? '' : person(r)}`.toLowerCase().includes(query.trim().toLowerCase()))
  const open = (r: Service) => go(`${base}/${current}/${r.id}`)
  const step = row && nextStep(row)
  const actionTitle = step?.action === 'review' ? 'إتمام المراجعة والإحالة' : step?.action === 'verify' ? 'تأكيد التحقق المالي' : 'اعتماد المعاملة'
  const title = current === 'mine' ? (isClaims ? 'مطالباتي المالية' : 'طلباتي الشخصية') : current === 'assigned' ? 'المراجعات والاعتمادات الموكلة إليّ' : 'المطالبات المتاحة للاطلاع'
  const subtitle = current === 'mine' ? 'تابع معاملاتك الشخصية وحالتها وسجل إجراءاتها.' : current === 'assigned' ? 'تظهر إجراءات المراجعة والاعتماد حسب إسناد المعاملة والمرحلة الحالية.' : 'عرض موجز للمعاملات المرتبطة بالموظفين ضمن النطاق المحدد، دون مستندات أو إجراءات مالية.'

  function change(item: Service, action: 'proceed'|'reject'|'pay') {
    const title = action === 'pay' ? 'تسجيل الصرف القادم من Backend' : action === 'reject' ? 'رفض المعاملة' : actionTitle
    setDialog({title,confirm:title,children:<>
      {action === 'pay' && <p className="text-muted">يحدّث هذا الإجراء الحالة في العرض فقط. لا يتم تحويل أموال.</p>}
      <Label name={action === 'reject' ? 'سبب الرفض' : 'ملاحظة (اختيارية)'}><textarea className={`${field} py-2`} name="note" required={action==='reject'} maxLength={500} rows={3}/></Label>
    </>,submit:d=>{save(advanceService(actor,item,action,value(d,'note'),people,projects));toast('تم تسجيل الإجراء في جلسة المستخدم.')}})
  }
  function create() {
    setDialog({ title: isClaims?'مطالبة مالية جديدة':'طلب جديد', confirm:'إرسال المعاملة', children:<Fields {...{actor,unit,projects}}/>,
      submit:d=>{const created=createService(actor,unit,d,people,projects);save(created);open(created);toast('تم إرسال المعاملة في جلسة المستخدم.')} })
  }
  function download(file: File) {
    const handle = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = handle; link.download = file.name; link.click()
    window.setTimeout(()=>URL.revokeObjectURL(handle),1000)
  }

  return <div className="space-y-5">
    {!row&&<Heading title={title} desc={subtitle} action={current === 'mine' && canSubmit && <button className={primary} onClick={create}><Icon name="plus" size={18}/>{isClaims?'مطالبة جديدة':'طلب جديد'}</button>}/>}
    <Tabs items={tabs} current={current === 'mine' ? base : route} go={go}/>
    {row ? <>
      <Heading title={row.title} desc={`${labels[row.kind]} · ${row.id}`} action={<button className={secondary} onClick={()=>go(route)}>العودة إلى القائمة</button>}/>
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className={`${panel} space-y-4 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">تفاصيل المعاملة</h2><Badge status={serviceStatus(row)}/></div>
          <dl className="grid gap-3 sm:grid-cols-2">
            {[['مقدم المعاملة',person(row)],['تاريخ التقديم',formatDay(row.day)],...(row.period ? [['فترة الإجازة',row.period.map(formatDay).join(' – ')]] : []),...(row.amount !== undefined && current !== 'consult' ? [['المبلغ',sar(row.amount)]] : []),...(row.project ? [['المشروع',projects.find(p=>p.id===row.project)?.title ?? '—']] : [])].map(([label,text])=><div key={label} className="rounded-xl bg-canvas p-3"><dt className="text-muted">{label}</dt><dd className="font-semibold">{text}</dd></div>)}
          </dl>
          {current !== 'consult' && <><p className="whitespace-pre-wrap wrap-anywhere">{row.detail}</p>{isClaims && <div className="border-t border-line pt-3"><h3 className="font-bold">المستند الداعم</h3>{row.file ? <button className={`${secondary} mt-2 max-w-full wrap-anywhere`} onClick={()=>download(row.file!)}>تنزيل {row.file.name}</button> : <p className="text-muted">لا يوجد ملف فعلي في هذا السجل القادم من Backend.</p>}</div>}</>}
          {(act(row) || pay(row)) && current === 'assigned' && <div className="flex flex-wrap gap-2 border-t border-line pt-4">{act(row) && <button className={primary} onClick={()=>change(row,'proceed')}>{actionTitle}</button>}{act(row) && step?.action !== 'review' && <button className={secondary} onClick={()=>change(row,'reject')}>رفض</button>}{pay(row) && <button className={primary} onClick={()=>change(row,'pay')}>تسجيل الصرف</button>}</div>}
        </section>
        {current !== 'consult' && <section className={`${panel} space-y-3 p-5`}><h2 className="text-lg font-bold">مسار المعاملة</h2><ol className="space-y-2">{row.steps.map((s,i)=><li key={i} className="flex items-center gap-3 rounded-xl bg-canvas p-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-wash font-bold text-brand">{i+1}</span><span className="grow"><strong className="block">{stepLabels[s.action]}</strong><span className="text-muted">{roles[s.role][0]}</span></span><Badge status={i<row.current?'مكتمل':i===row.current&&row.state==='rejected'?'مرفوض':i===row.current&&step?'المرحلة الحالية':'لم تبدأ'}/></li>)}</ol></section>}
      </div>
      {current !== 'consult' && <History events={row.audit}/>}
    </> : <>
      <Stats items={current === 'assigned' ? [['تتطلب إجراء',scope.filter(r=>act(r)||pay(r)).length,'inbox'],['في سجل المراجعة',scope.filter(r=>past(r)&&!act(r)&&!pay(r)).length,'file'],...(isClaims && actor.role==='FinanceManager' ? [['بانتظار الصرف',scope.filter(pay).length,'briefcase']] as [string,number,string][] : [])] : [
        ['إجمالي المعاملات',scope.length,'clipboard'],['قيد الإجراء',scope.filter(r=>r.state==='pending').length,'clock'],['معتمدة أو مصروفة',scope.filter(r=>r.state==='approved'||r.state==='paid').length,'checkcircle'],['مرفوضة',scope.filter(r=>r.state==='rejected').length,'shield'],
      ]}/>
      {current==='assigned' && <div className="flex flex-wrap gap-2"><button className={`${secondary} aria-pressed:bg-wash aria-pressed:text-brand`} aria-pressed={!completed} onClick={()=>setCompleted(false)}>بانتظار إجراء</button><button className={`${secondary} aria-pressed:bg-wash aria-pressed:text-brand`} aria-pressed={completed} onClick={()=>setCompleted(true)}>سجل المراجعات</button></div>}
      <div className={`${panel} grid gap-3 p-4 sm:grid-cols-2`}>
        <Label name="البحث"><input type="search" className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث بالعنوان أو الرقم"/></Label>
        <Label name="الحالة"><select className={field} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">جميع الحالات</option>{['قيد المراجعة','بانتظار الموافقة','معتمد','مرفوض',...(isClaims?['مصروف']:[])].map(s=><option key={s}>{s}</option>)}</select></Label>
      </div>
      {filtered.length ? <Table headers={['المعاملة','النوع',current === 'mine'?'التاريخ':'مقدم المعاملة','الحالة','التفاصيل']} rows={filtered.map(r=>[
        <span className="block min-w-32 max-w-64 wrap-anywhere"><strong className="block">{r.title}</strong><bdi className="text-muted">{r.id}</bdi></span>, labels[r.kind], current==='mine'?formatDay(r.day):person(r), <Badge status={serviceStatus(r)}/>, <button className={secondary} aria-label={`عرض ${r.title}`} onClick={()=>open(r)}>عرض التفاصيل</button>,
      ])}/> : <EmptyView>لا توجد معاملات تطابق هذا العرض.</EmptyView>}
    </>}
    {dialog && <OperationDialog dialog={dialog} close={()=>setDialog(undefined)}/>}
  </div>
}
