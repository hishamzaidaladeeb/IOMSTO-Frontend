import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { formatDay, type Employee, type Entry } from '@/domain/hr/types.ts'
import { BusyMark, EmptyMark, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
const emptyEmployee:Employee = {id:'',name:'',job:'',dept:'',email:'',phone:'',date:'',status:'نشط',balance:21}
export function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  const titleId=useId()
  useEffect(()=>{const d=ref.current;d?.showModal();return ()=>d?.close()},[])
  return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget) close()}} aria-labelledby={titleId} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,660px)] rounded-[22px] border border-line bg-surface text-ink shadow-raised open:animate-[dialog-in_180ms_ease-out] backdrop:bg-night/55 backdrop:backdrop-blur-[2px]">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3 sm:px-6"><h2 id={titleId} className="border-s-[3px] border-brand ps-3 text-xl font-bold wrap-anywhere">{title}</h2><button className={`${secondary} shrink-0 !px-2.5`} aria-label="إغلاق" onClick={close}><Icon name="close" size={18}/></button></div>
    <div className="p-5 sm:p-6">{children}</div>
  </dialog>
}

export function Label({children,name}:{children:ReactNode;name:string}){return <label className="grid min-w-0 gap-1.5 font-semibold">{name}{children}</label>}

export function EmployeeForm({employee,employees,orgNames,requests,save,close,busy}:{employee?:Employee;employees:Employee[];orgNames:string[];requests:Entry[];save:(e:Employee,request?:Entry)=>void;close:()=>void;busy?:boolean}){
  const [draft,setDraft]=useState(employee||emptyEmployee)
  const existing=Boolean(employee?.id)
  const [requestId,setRequestId]=useState('')
  const request=requests.find(item=>item.id===requestId)
  const [step,setStep]=useState(existing?1:0)
  const review=useRef<HTMLDListElement>(null)
  useEffect(()=>{if(step===3)review.current?.focus()},[step])
  const [error,setError]=useState('')
  const update=(key:keyof Employee,value:string)=>{setDraft({...draft,[key]:value});setError('')}
  function submit(e:FormEvent) {
    e.preventDefault()
    if(step===1&&(!draft.name.trim()||!draft.email.trim()||!draft.phone.trim())){setError('يرجى إكمال الاسم والبريد الإلكتروني ورقم الجوال.');return}
    if(step===1&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())){setError('أدخل عنوان بريد إلكتروني صحيحًا.');return}
    if(step===1&&draft.phone.replace(/\D/g,'').length<8){setError('أدخل رقم جوال صحيحًا.');return}
    if(step===1&&employees.some(x=>x.id!==draft.id&&x.email.toLowerCase()===draft.email.trim().toLowerCase())){setError('البريد الإلكتروني مرتبط بموظف آخر.');return}
    if(step===0&&!request){setError('اختر طلب توظيف معتمدًا من بيانات العرض.');return}
    if(step===2&&(!draft.job.trim()||!draft.dept||!draft.date)){setError('يرجى تحديد المسمى الوظيفي والإدارة وتاريخ المباشرة.');return}
    if(step<3){setStep(step+1);setError('');return}
    save({...draft,name:draft.name.trim(),email:draft.email.trim(),job:draft.job.trim(),phone:draft.phone.trim()},request)
  }
  return <form noValidate onSubmit={submit} className="space-y-5">
    <p className="rounded-lg bg-success-soft p-3 text-brand">يُنشأ الملف في جلسة المستخدم. يمكنك إصدار دعوة تفعيل محاكية بعد الحفظ.</p>
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">{['الطلب المعتمد','البيانات الشخصية','البيانات الوظيفية','المراجعة'].map((s,i)=>existing&&i===0?null:<li key={s} aria-current={step===i?'step':undefined} className={`rounded-lg border p-2 font-semibold ${step===i?'border-brand bg-success-soft text-success':'border-line text-muted'}`}><bdi>{existing?i:i+1}</bdi> · {s}</li>)}</ol>
    {step===0&&<Label name="طلب التوظيف المعتمد · بيانات العرض"><select autoFocus className={field} value={requestId} onChange={e=>{const picked=requests.find(item=>item.id===e.target.value);setRequestId(e.target.value);setError('');if(picked)setDraft(current=>({...current,dept:picked.dept,job:employee?.job||picked.name}))}}><option value="">اختر طلبًا معتمدًا</option>{requests.map(item=><option value={item.id} key={item.id}>{item.name} · {item.dept} · {item.id}</option>)}</select></Label>}
    {step===0&&!requests.length&&<p className="text-muted">لا توجد طلبات معتمدة متاحة في البيانات القادمة من Backend.</p>}
    {step===1&&<div className="grid gap-4" key="personal"><Label name="الاسم الكامل *"><input required autoFocus className={field} placeholder="مثال: سارة العتيبي" value={draft.name} onChange={e=>update('name',e.target.value)}/></Label><Label name="البريد الإلكتروني *"><input required dir="ltr" type="email" className={field} placeholder="name@iomsto.sa" value={draft.email} onChange={e=>update('email',e.target.value)}/></Label><Label name="رقم الجوال *"><input required dir="ltr" type="tel" className={field} placeholder="+966" value={draft.phone} onChange={e=>update('phone',e.target.value)}/></Label></div>}
    {step===2&&<div className="grid gap-4 sm:grid-cols-2" key="job"><Label name="المسمى الوظيفي *"><input required autoFocus className={field} value={draft.job} onChange={e=>update('job',e.target.value)}/></Label><Label name="الإدارة *"><select required className={field} value={draft.dept} onChange={e=>update('dept',e.target.value)}><option value="">اختر الإدارة</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label><Label name="تاريخ المباشرة *"><input required className={field} type="date" value={draft.date} onChange={e=>update('date',e.target.value)}/></Label><Label name="حالة الموظف"><select className={field} value={draft.status} onChange={e=>update('status',e.target.value)}><option>نشط</option><option>غير نشط</option></select></Label></div>}
    {step===3&&<dl ref={review} className="grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-2" tabIndex={-1}>{[['الاسم',draft.name],['المسمى الوظيفي',draft.job],['البريد الإلكتروني',draft.email],['الإدارة',draft.dept],['رقم الجوال',draft.phone],['تاريخ المباشرة',formatDay(draft.date)],['الحالة من Backend',draft.status],...(request?[['الطلب المرتبط',request.id]]:[])].map(([k,v])=><div key={k}><dt className="text-muted">{k}</dt><dd className="font-bold break-all"><bdi>{v}</bdi></dd></div>)}</dl>}
    {error&&<p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger">{error}</p>}
    <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4"><button disabled={busy} type="button" className={secondary} onClick={()=>{if(step>(existing?1:0)){setStep(step-1);setError('')}else close()}}>{step>(existing?1:0)?'السابق':'إلغاء'}</button><button disabled={busy} className={primary}>{busy?'جارٍ الإنشاء…':step===3?'إنشاء الملف الوظيفي':'متابعة'}{busy?<BusyMark/>:<Icon name={step===3?'check':'arrow'} size={16}/>}</button></div>
  </form>
}

export function Table({headers,rows,sortValues}:{headers:string[];rows:ReactNode[][];sortValues?:(string|number)[][]}){
  const [page,setPage]=useState(0)
  const [size,setSize]=useState(8)
  const [sort,setSort]=useState<{col:number;asc:boolean}|null>(null)
  const ordered=sort&&sortValues?[...rows.keys()].sort((a,b)=>{
    const x=sortValues[a]?.[sort.col]??'',y=sortValues[b]?.[sort.col]??''
    return (sort.asc?1:-1)*(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'ar',{numeric:true}))
  }).map(i=>rows[i]):rows
  const pages=Math.max(1,Math.ceil(rows.length/size))
  const p=Math.min(page,pages-1)
  return <div className={`${panel} overflow-hidden`}>
    <div className="overflow-x-auto overscroll-x-contain focus-visible:-outline-offset-2" tabIndex={0} role="region" aria-label="جدول السجلات"><table className="w-full min-w-[610px] text-start tabular-nums">
      <thead className="bg-raised text-ink"><tr>{headers.map((h,i)=><th key={h} scope="col" aria-sort={sort?.col===i?(sort.asc?'ascending':'descending'):undefined} className="px-4 text-start font-semibold sm:px-5">{sortValues?.[0]?.[i]!==undefined?<button className={`flex min-h-11 min-w-11 items-center gap-1.5 rounded text-start transition-colors hover:text-brand ${sort?.col===i?'text-brand':''}`} onClick={()=>{setSort({col:i,asc:sort?.col!==i||!sort.asc});setPage(0)}}>{h}<Icon name="down" size={14} className={sort?.col===i&&sort.asc?'rotate-180':''}/></button>:<span className="block py-3">{h}</span>}</th>)}</tr></thead>
      <tbody>{ordered.slice(p*size,(p+1)*size).map((r,i)=><tr key={i} className="border-t border-line transition-colors even:bg-raised hover:bg-wash/65 focus-within:bg-wash/65">{r.map((c,j)=><td key={j} className="px-4 py-2.5 sm:px-5">{c}</td>)}</tr>)}</tbody>
    </table></div>
    {!rows.length&&<div className="grid justify-items-center gap-3 p-10 text-center text-muted"><EmptyMark/>لا توجد نتائج مطابقة.</div>}
    {rows.length>0&&<div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-muted"><span aria-live="polite">عرض {p*size+1}–{Math.min((p+1)*size,rows.length)} من {rows.length}</span><div className="flex flex-wrap items-center gap-2"><select aria-label="عدد الصفوف في الصفحة" className={`${field} w-auto`} value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0)}}>{[8,16,32].map(n=><option key={n} value={n}>{n} صفوف</option>)}</select><button className={`${secondary} disabled:cursor-not-allowed disabled:text-muted`} disabled={p===0} onClick={()=>setPage(p-1)}>السابق</button><button className={`${secondary} disabled:cursor-not-allowed disabled:text-muted`} disabled={p>=pages-1} onClick={()=>setPage(p+1)}>التالي</button></div></div>}
  </div>
}

export function Filters({query,setQuery,dept,setDept,status,setStatus,statuses,orgNames=[]}:{query:string;setQuery:(s:string)=>void;dept:string;setDept:(s:string)=>void;status:string;setStatus:(s:string)=>void;statuses:string[];orgNames?:string[]}){
  return <div className={`${panel} grid gap-3 p-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]`}><Label name="البحث"><span className="relative block min-w-0"><Icon name="search" size={18} className="pointer-events-none absolute start-3 top-3.5 text-muted"/><input className={`${field} ps-10`} value={query} onChange={e=>setQuery(e.target.value)} aria-label="بحث في السجلات" placeholder="ابحث بالاسم أو الرقم..."/></span></Label><Label name="الإدارة"><select className={field} aria-label="تصفية حسب الإدارة" value={dept} onChange={e=>setDept(e.target.value)}><option value="">جميع الإدارات</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label><Label name="الحالة"><select className={field} aria-label="تصفية حسب الحالة" value={status} onChange={e=>setStatus(e.target.value)}><option value="">جميع الحالات</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></Label></div>
}

export function Timeline({events}:{events:NonNullable<Entry['history']>}){return <ol className="ms-1.5 space-y-3 border-s border-line ps-5">{events.map((e,i)=><li key={i} className="relative rounded-xl bg-canvas px-3 py-2.5"><span className="absolute -start-[26px] top-4 size-2.5 rounded-full bg-brand ring-4 ring-wash"/><strong className="block wrap-anywhere">{e.title}</strong><span className="text-muted">{e.date}</span>{e.note&&<p className="mt-1 wrap-anywhere text-muted">{e.note}</p>}</li>)}</ol>}
