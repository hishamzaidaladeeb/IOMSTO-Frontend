import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Dashboard, { Charts } from './Dashboard'
import { dateAt, departments, formFields, groups, initialRecords, isoDay, modules, payrollNet, requestKinds, roles, shortDate, waiting, type Employee, type Entry, type Role } from './hr-data'
import { Avatar, Badge, Heading, Icon, field, panel, primary, secondary } from './hr-ui'
import { useAuth } from '../auth/context'
import { backendPermissions } from '../auth/permissions'
import { employeeApi, hiringApi, leaveAttendanceApi, reportApi, recruitmentApi } from '../api/service'
import { apiErrorMessage } from '../api/client'
import type { EmployeeListItemResponse, HiringRequestResponse, HiringRequisitionResponse } from '../api/contracts'

const pageNames:Record<string,string> = Object.fromEntries(groups.flatMap(g=>g.items.map(([key,label])=>[key,label])))
type DialogState = {type:'employee';employee?:Employee;offer?:string}|{type:'record';key:string;id?:string;seed?:Partial<Entry>}|{type:'search'}|{type:'notifications'}|{type:'delete';key:string;id:string;name:string}
const emptyEmployee:Employee = {id:'',name:'',job:'',dept:'',email:'',phone:'',date:'',status:'نشط',balance:21}
const leaveDays=(entry:Entry)=> entry.values?.start&&entry.values.end?Math.round((Date.parse(entry.values.end)-Date.parse(entry.values.start))/86400000)+1:Number(entry.detail?.match(/\d+/)?.[0])||({'يوم واحد':1,'يومان':2}[entry.detail||''])||0
const money=(n:number)=>new Intl.NumberFormat('ar-SA',{style:'currency',currency:'SAR'}).format(n)

function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current;d?.showModal();return ()=>d?.close()},[])
  return <dialog ref={ref} onCancel={close} onClick={e=>{if(e.target===e.currentTarget) close()}} aria-labelledby="dialog-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,630px)] rounded-2xl border border-line bg-white text-ink shadow-2xl backdrop:bg-[#0d1c35]/55">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-3 sm:px-6"><h2 id="dialog-title" className="text-xl font-bold">{title}</h2><button className={`${secondary} px-2.5`} aria-label="إغلاق" onClick={close}><Icon name="close"/></button></div>
    <div className="p-5 sm:p-6">{children}</div>
  </dialog>
}

function Label({children,name}:{children:ReactNode;name:string}){return <label className="grid gap-1.5 font-semibold">{name}{children}</label>}

type EmployeeCreateMeta = { employeeNumber:string; departmentCode:string; positionCode:string; jobRequisitionId:number; hiringRequestId:number; startDate:string; nationalNumber?:string; birthDate?:string; employmentTypeCode:string; workPatternCode:string; candidateApplicationId?:number }
function EmployeeForm({employee,employees,orgNames,hiringRequisitions,hiringRequests,save,close}:{employee?:Employee;employees:Employee[];orgNames:string[];hiringRequisitions:HiringRequisitionResponse[];hiringRequests:HiringRequestResponse[];save:(e:Employee,meta?:EmployeeCreateMeta)=>Promise<string|void>|string|void;close:()=>void}){
  const [draft,setDraft]=useState(employee||emptyEmployee)
  const [employeeNumber,setEmployeeNumber]=useState(employee?.id||'')
  const [departmentCode,setDepartmentCode]=useState('')
  const [positionCode,setPositionCode]=useState('')
  const [jobRequisitionId,setJobRequisitionId]=useState('')
  const [hiringRequestId,setHiringRequestId]=useState('')
  const [nationalNumber,setNationalNumber]=useState('')
  const [birthDate,setBirthDate]=useState('')
  const [employmentTypeCode,setEmploymentTypeCode]=useState('FULL_TIME')
  const [workPatternCode,setWorkPatternCode]=useState('STANDARD_FULL_TIME')
  const [candidateApplicationId,setCandidateApplicationId]=useState('')
  const [step,setStep]=useState(0)
  const [error,setError]=useState('')
  const availableHiringRequest=hiringRequests.find(item=>!item.employeeId&&item.status?.toUpperCase()==='APPROVED')??hiringRequests.find(item=>!item.employeeId)
  const resolvedHiringRequestId=Number(hiringRequestId||availableHiringRequest?.id||0)
  useEffect(()=>{
    if(employee||!jobRequisitionId)return
    const selected=hiringRequisitions.find(item=>String(item.jobRequisitionId)===jobRequisitionId)
    if(!selected)return
    if(selected.departmentCode)setDepartmentCode(selected.departmentCode)
    if(selected.positionCode)setPositionCode(selected.positionCode)
    if(selected.jobTitle)setDraft(previous=>({...previous,job:selected.jobTitle||previous.job}))
    if(selected.departmentName)setDraft(previous=>({...previous,dept:selected.departmentName||previous.dept}))
  },[employee,jobRequisitionId,hiringRequisitions])
  const update=(key:keyof Employee,value:string)=>{setDraft({...draft,[key]:value});setError('')}
  async function submit(e:FormEvent) {
    e.preventDefault()
    if(step===0&&(!draft.name.trim()||!draft.email.trim()||!draft.phone.trim())){setError('يرجى إكمال الاسم والبريد الإلكتروني ورقم الجوال.');return}
    if(step===0&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())){setError('أدخل عنوان بريد إلكتروني صحيحًا.');return}
    if(step===0&&draft.phone.replace(/\D/g,'').length<8){setError('أدخل رقم جوال صحيحًا.');return}
    if(step===0&&employees.some(x=>x.id!==draft.id&&x.email.toLowerCase()===draft.email.trim().toLowerCase())){setError('البريد الإلكتروني مرتبط بموظف آخر.');return}
    if(step===1&&(!draft.job.trim()||!draft.dept||!draft.date)){setError('يرجى تحديد المسمى الوظيفي والإدارة وتاريخ المباشرة.');return}
    if(step===1&&!employee){
      const missing:string[]=[]
      if(!employeeNumber.trim())missing.push('الرقم الوظيفي')
      if(!departmentCode.trim())missing.push('رمز القسم')
      if(!positionCode.trim())missing.push('رمز الوظيفة')
      if(!jobRequisitionId)missing.push('طلب الاحتياج الوظيفي')
      if(!workPatternCode.trim())missing.push('نمط العمل')
      if(missing.length){setError(`أكمل الحقول التالية: ${missing.join('، ')}.`);return}
    }
    if(step===2&&!employee&&!resolvedHiringRequestId){setError('لا يمكن الحفظ قبل اختيار طلب تعيين معتمد ومفتوح.');return}
    if(step<3){setStep(step+1);setError('');return}
    const result=await save({...draft,name:draft.name.trim(),email:draft.email.trim(),job:draft.job.trim()},employee?undefined:{employeeNumber:employeeNumber.trim(),departmentCode:departmentCode.trim(),positionCode:positionCode.trim(),jobRequisitionId:Number(jobRequisitionId),hiringRequestId:resolvedHiringRequestId,startDate:draft.date,nationalNumber:nationalNumber.trim()||undefined,birthDate:birthDate||undefined,employmentTypeCode,workPatternCode,candidateApplicationId:candidateApplicationId?Number(candidateApplicationId):undefined})
    if(result)setError(result)
  }
  return <form noValidate onSubmit={submit} className="space-y-5">
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">{['البيانات الشخصية','البيانات الوظيفية','بيانات التوظيف','المراجعة والحفظ'].map((s,i)=><li key={s} aria-current={step===i?'step':undefined} className={`rounded-lg border p-2 font-semibold ${step===i?'border-brand bg-[#e9f7f5] text-brand':'border-line text-muted'}`}><bdi>{i+1}</bdi> · {s}</li>)}</ol>
    {step===0&&<div className="grid gap-4 sm:grid-cols-2" key="personal"><Label name="الاسم الكامل *"><input required autoFocus className={field} placeholder="مثال: أحمد محمد علي" value={draft.name} onChange={e=>update('name',e.target.value)}/></Label><Label name="الرقم الوطني"><input dir="ltr" className={field} value={nationalNumber} onChange={e=>setNationalNumber(e.target.value)}/></Label><Label name="تاريخ الميلاد"><input dir="ltr" type="date" className={field} value={birthDate} onChange={e=>setBirthDate(e.target.value)}/></Label><Label name="البريد الإلكتروني *"><input required dir="ltr" type="email" className={field} placeholder="name@iomsto.sa" value={draft.email} onChange={e=>update('email',e.target.value)}/></Label><Label name="رقم الجوال *"><input required dir="ltr" type="tel" className={field} placeholder="+967" value={draft.phone} onChange={e=>update('phone',e.target.value)}/></Label></div>}
    {step===1&&<div className="grid gap-4 sm:grid-cols-2" key="employment">{!employee&&<Label name="الرقم الوظيفي *"><input required className={field} value={employeeNumber} onChange={e=>setEmployeeNumber(e.target.value)}/></Label>}<Label name="رمز القسم من Backend *"><input required className={field} value={departmentCode} onChange={e=>setDepartmentCode(e.target.value)}/></Label><Label name="رمز الوظيفة من Backend *"><input required className={field} value={positionCode} onChange={e=>setPositionCode(e.target.value)}/></Label><Label name="المسمى الوظيفي *"><input required className={field} value={draft.job} onChange={e=>update('job',e.target.value)}/></Label><Label name="الإدارة *"><select required className={field} value={draft.dept} onChange={e=>update('dept',e.target.value)}><option value="">اختر الإدارة</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label><Label name="نوع التوظيف"><select className={field} value={employmentTypeCode} onChange={e=>setEmploymentTypeCode(e.target.value)}><option value="FULL_TIME">دوام كامل</option><option value="PART_TIME">دوام جزئي</option><option value="CONTRACT">عقد</option></select></Label><Label name="نمط العمل *"><input required className={field} value={workPatternCode} onChange={e=>setWorkPatternCode(e.target.value)}/></Label><Label name="تاريخ المباشرة *"><input required className={field} type="date" value={draft.date} onChange={e=>update('date',e.target.value)}/></Label><Label name="حالة الموظف"><select className={field} value={draft.status} onChange={e=>update('status',e.target.value)}><option>نشط</option><option>غير نشط</option></select></Label></div>}
    {step===2&&<div className="grid gap-4" key="recruitment"><Label name="طلب الاحتياج الوظيفي المعتمد *"><select required className={field} value={jobRequisitionId} onChange={e=>setJobRequisitionId(e.target.value)}><option value="">اختر طلباً معتمداً</option>{hiringRequisitions.map(r=><option key={r.jobRequisitionId} value={r.jobRequisitionId}>{r.jobTitle||'وظيفة'} · {r.departmentName||r.departmentCode} · {r.remainingVacancies??0} شاغر</option>)}</select></Label><Label name="طلب التعيين المعتمد *"><select required className={field} value={hiringRequestId||String(availableHiringRequest?.id||'')} onChange={e=>setHiringRequestId(e.target.value)}><option value="">اختر طلب تعيين معتمداً</option>{hiringRequests.filter(r=>!r.employeeId&&r.status?.toUpperCase()==='APPROVED').map(r=><option key={r.id} value={r.id}>طلب تعيين #{r.id} · طلب مرشح #{r.candidateApplicationId}</option>)}</select></Label><Label name="طلب المرشح المرتبط (اختياري)"><input dir="ltr" inputMode="numeric" className={field} value={candidateApplicationId} onChange={e=>setCandidateApplicationId(e.target.value.replace(/\D/g,''))}/></Label>{!hiringRequests.length&&<p className="rounded-lg bg-[#fff7e6] p-3 text-[#8a5a00]">لم يتم تحميل طلبات التعيين من Backend؛ يلزم وجود طلب معتمد قبل الحفظ.</p>}</div>}
    {step===3&&<dl className="grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-2" tabIndex={-1}>{[['الاسم',draft.name],['الرقم الوظيفي',employeeNumber],['المسمى الوظيفي',draft.job],['رمز القسم',departmentCode],['رمز الوظيفة',positionCode],['البريد الإلكتروني',draft.email],['الإدارة',draft.dept],['نوع التوظيف',employmentTypeCode],['نمط العمل',workPatternCode],['تاريخ المباشرة',draft.date],['طلب الاحتياج',jobRequisitionId],['طلب التعيين',resolvedHiringRequestId||'غير محدد']].map(([k,v])=><div key={k}><dt className="text-muted">{k}</dt><dd className="font-bold break-all"><bdi>{v}</bdi></dd></div>)}</dl>}
    {error&&<p role="alert" className="rounded-lg bg-[#fcebed] p-3 text-[#9d3146]">{error}</p>}
    <div className="flex justify-between border-t border-line pt-4"><button type="button" className={secondary} onClick={()=>{if(step){setStep(step-1);setError('')}else close()}}>{step?'السابق':'إلغاء'}</button><button className={primary}>{step===3?'حفظ الموظف':'متابعة'}<Icon name={step===3?'check':'arrow'} size={16}/></button></div>
  </form>
}

function Table({headers,rows,sortValues}:{headers:string[];rows:ReactNode[][];sortValues?:(string|number)[][]}){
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
    <div className="overflow-x-auto"><table className="w-full min-w-[610px] text-start">
      <thead className="bg-[#f6f8fb] text-muted"><tr>{headers.map((h,i)=><th key={h} scope="col" aria-sort={sort?.col===i?(sort.asc?'ascending':'descending'):undefined} className="px-4 text-start font-semibold">{sortValues?.[0]?.[i]!==undefined?<button className="flex min-h-11 items-center gap-1.5" onClick={()=>{setSort({col:i,asc:sort?.col!==i||!sort.asc});setPage(0)}}>{h}<Icon name="down" size={13} className={sort?.col===i&&sort.asc?'rotate-180':''}/></button>:<span className="block py-3">{h}</span>}</th>)}</tr></thead>
      <tbody>{ordered.slice(p*size,(p+1)*size).map((r,i)=><tr key={i} className="border-t border-line hover:bg-[#f9fbfd]">{r.map((c,j)=><td key={j} className="px-4 py-2.5">{c}</td>)}</tr>)}</tbody>
    </table></div>
    {!rows.length&&<div className="grid justify-items-center gap-2 py-12 text-muted"><Icon name="inbox" size={30}/>لا توجد نتائج مطابقة.</div>}
    {rows.length>0&&<div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-muted"><span aria-live="polite">عرض {p*size+1}–{Math.min((p+1)*size,rows.length)} من {rows.length}</span><div className="flex flex-wrap items-center gap-2"><select aria-label="عدد الصفوف في الصفحة" className={`${field} w-auto`} value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0)}}>{[8,16,32].map(n=><option key={n} value={n}>{n} صفوف</option>)}</select><button className={`${secondary} disabled:cursor-not-allowed disabled:text-muted`} disabled={p===0} onClick={()=>setPage(p-1)}>السابق</button><button className={`${secondary} disabled:cursor-not-allowed disabled:text-muted`} disabled={p>=pages-1} onClick={()=>setPage(p+1)}>التالي</button></div></div>}
  </div>
}

function Filters({query,setQuery,dept,setDept,status,setStatus,statuses,orgNames=departments}:{query:string;setQuery:(s:string)=>void;dept:string;setDept:(s:string)=>void;status:string;setStatus:(s:string)=>void;statuses:string[];orgNames?:string[]}){
  return <div className={`${panel} grid gap-2.5 p-3 sm:grid-cols-[1.5fr_1fr_1fr]`}><div className="relative"><Icon name="search" size={18} className="absolute start-3 top-3.5 text-muted"/><input className={`${field} ps-10`} value={query} onChange={e=>setQuery(e.target.value)} aria-label="بحث في السجلات" placeholder="ابحث بالاسم أو الرقم..."/></div><select className={field} aria-label="تصفية حسب الإدارة" value={dept} onChange={e=>setDept(e.target.value)}><option value="">جميع الإدارات</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select><select className={field} aria-label="تصفية حسب الحالة" value={status} onChange={e=>setStatus(e.target.value)}><option value="">جميع الحالات</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></div>
}

function Timeline({events}:{events:NonNullable<Entry['history']>}){return <ol className="space-y-3 border-s border-line ps-5">{events.map((e,i)=><li key={i} className="relative"><span className="absolute -start-[25px] top-2 size-2.5 rounded-full bg-brand ring-4 ring-[#e0f2ee]"/><strong className="block">{e.title}</strong><span className="text-muted">{e.date}</span>{e.note&&<p className="mt-1 break-words text-muted">{e.note}</p>}</li>)}</ol>}

function download(name:string,blob:Blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

function RecordForm({kind,entry,seed,employees,orgNames,records,role,edit,decisions,decide,remove,links,save}:{kind:string;entry?:Entry;seed?:Partial<Entry>;employees:Employee[];orgNames:string[];records:Record<string,Entry[]>;role:Role;edit:boolean;decisions:[string,string][];decide:(status:string,note:string)=>string|void|Promise<string|void>;remove?:()=>void;links:[string,()=>void][];save:(val:Entry)=>string|void|Promise<string|void>}) {
  const meta=modules[kind]
  const request=requestKinds.includes(kind)
  const [draft,setDraft]=useState<Entry>(entry||{id:'',name:kind==='attendance'?'سجل الدوام':'',person:role==='الموظف'?employees[0]?.name||'':'',dept:role==='الموظف'||role==='رئيس القسم'?employees[0]?.dept||'التقنية':'',status:meta.statuses[0],date:dateAt(),day:isoDay(),detail:'',...seed})
  const [file,setFile]=useState<File|null>(null)
  const [error,setError]=useState('')
  const [tab,setTab]=useState('details')
  const [decision,setDecision]=useState('')
  const [note,setNote]=useState('')
  const vals=draft.values||{}
  const setVal=(key:string,value:string)=>setDraft({...draft,values:{...vals,[key]:value}})
  const canEditStatus=edit&&!request&&kind!=='offers'
  async function send(e:FormEvent){
    e.preventDefault()
    if(!draft.name.trim()||(!['jobs','orgUnits'].includes(kind)&&!draft.person.trim())||(!draft.dept&&kind!=='orgUnits')||!draft.date.trim()){setError('يرجى إكمال الحقول المطلوبة قبل الحفظ.');return}
    if(kind==='documents'&&!entry&&!file){setError('اختر ملفًا لرفع المستند.');return}
    if(file&&file.size>15*1024*1024){setError('حجم الملف الأقصى 15 ميغابايت.');return}
    for(const [key,label,type,required] of formFields[kind]||[]){
      if(required&&(!entry||kind==='offboarding'&&draft.status==='مكتمل')&&!vals[key]){setError(`يرجى إدخال ${label}.`);return}
      if(type==='number'&&vals[key]&&(Number(vals[key])<0||key==='score'&&(Number(vals[key])<1||Number(vals[key])>5)||key==='slots'&&Number(vals[key])<1)){setError(`القيمة غير صالحة في حقل ${label}.`);return}
      if(type==='email'&&vals[key]&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals[key])){setError('أدخل عنوان بريد إلكتروني صحيحًا.');return}
    }
    if(kind==='leave'&&((vals.start&&vals.end&&leaveDays(draft)<1)||Boolean(vals.start)!==Boolean(vals.end))){setError('أدخل فترة إجازة صالحة.');return}
    if(kind==='interviews'&&draft.status==='مكتمل'&&(!vals.score||!vals.feedback)&&entry?.status!=='مكتمل'){setError('أدخل الدرجة والملاحظات قبل إكمال المقابلة.');return}
    if(kind==='attendance'&&vals.in&&vals.out&&vals.out<=vals.in){setError('يجب أن يكون وقت الانصراف بعد وقت الحضور.');return}
    if(kind==='offboarding'&&draft.status==='مكتمل'&&(vals.assets!=='1'||vals.clearance!=='1')){setError('أكّد تسليم العهد واعتماد المخالصة قبل إغلاق الملف.');return}
    if(kind==='payroll'&&payrollNet(vals)<0){setError('لا يمكن أن يتجاوز مجموع الخصومات المستحقات.');return}
    const baseVersions=entry?.versions||[]
    const detail=kind==='documents'&&file?`الإصدار ${1+baseVersions.length+(entry?.id.startsWith('DOC-')?1:0)}`:kind==='attendance'&&vals.in?`${vals.in} — ${vals.out||'بانتظار الانصراف'}`:draft.detail
    setError(await save({...draft,dept:kind==='orgUnits'&&draft.detail==='إدارة'?draft.name.trim():draft.dept,detail,versions:file?[...baseVersions,file]:entry?.versions})||'')
  }
  const people=!['jobs','candidates','interviews','offers'].includes(kind)
  const linkKind=kind==='candidates'?'jobs':kind==='interviews'||kind==='offers'?'candidates':''
  return <div className="space-y-4">
    {entry&&<><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-4"><div><h3 className="text-lg font-bold">{entry.name}</h3><p className="text-muted">{entry.person} · {entry.dept}</p></div><Badge status={entry.status}/></div><div role="group" aria-label="أقسام السجل" className="flex flex-wrap gap-2">{[['details','التفاصيل'],['history','سجل الإجراءات'],...(decisions.length?[['action','القرارات']]:[])].map(([k,label])=><button key={k} aria-pressed={tab===k} className={tab===k?primary:secondary} onClick={()=>{setTab(k);setError('')}}>{label}</button>)}</div></>}
  {tab==='details'&&<form noValidate onSubmit={send} className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <Label name={`${meta.field} *`}><input className={field} required readOnly={!edit} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></Label>
      <Label name={kind==='jobs'||kind==='orgUnits'?'المسؤول':people?'الموظف / مقدم الطلب *':'المرشح *'}>{edit&&people&&role!=='الموظف'?<select className={field} disabled={request&&!!entry} value={draft.person} onChange={e=>{const person=e.target.value;setDraft({...draft,person,dept:kind==='orgUnits'?draft.dept:employees.find(x=>x.name===person)?.dept||draft.dept})}}><option value="">اختر الموظف</option>{employees.map(e=><option key={e.id}>{e.name}</option>)}</select>:<input className={field} readOnly={!edit||role==='الموظف'} value={draft.person} onChange={e=>setDraft({...draft,person:e.target.value})}/>}</Label>
      <Label name="الإدارة"><select className={field} disabled={!edit||role==='الموظف'||role==='رئيس القسم'||kind==='orgUnits'&&draft.detail==='إدارة'} value={draft.dept} onChange={e=>setDraft({...draft,dept:e.target.value})}><option value="">اختر الإدارة</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label>
      <Label name="تاريخ السجل"><input className={field} type={draft.day?'date':'text'} readOnly={!edit} value={draft.day||draft.date} onChange={e=>setDraft({...draft,day:e.target.value,date:e.target.value?shortDate(new Date(`${e.target.value}T12:00:00`)):draft.date})}/></Label>
      {canEditStatus&&<Label name="الحالة"><select className={field} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{meta.statuses.filter(s=>kind!=='payroll'||role===roles[0]||!['معتمد','مصروف'].includes(s)||s===entry?.status).map(s=><option key={s}>{s}</option>)}</select></Label>}
      {kind==='orgUnits'?<Label name="النوع"><select className={field} disabled={!edit} value={draft.detail||'قسم'} onChange={e=>setDraft({...draft,detail:e.target.value})}>{['إدارة','قسم','مسمى وظيفي'].map(s=><option key={s}>{s}</option>)}</select></Label>:<Label name="ملاحظات"><textarea className={`${field} py-2`} readOnly={!edit} value={draft.detail||''} onChange={e=>setDraft({...draft,detail:e.target.value})}/></Label>}
      {linkKind&&<Label name={kind==='candidates'?'الشاغر المرتبط':'طلب التوظيف المرتبط'}><select className={field} disabled={!edit} value={draft.link||''} onChange={e=>{const link=records[linkKind].find(r=>r.id===e.target.value);setDraft({...draft,link:link?.id,dept:link?.dept||draft.dept,person:kind==='candidates'?draft.person:link?.person||draft.person,name:kind==='candidates'&&link?link.name:draft.name})}}><option value="">بدون ارتباط</option>{records[linkKind].map(r=><option key={r.id} value={r.id}>{linkKind==='jobs'?r.name:`${r.person} · ${r.name}`}</option>)}</select></Label>}
      {(formFields[kind]||[]).map(([key,label,type,required])=><Label key={key} name={`${label}${required?' *':''}`}>{type==='textarea'?<textarea className={`${field} py-2`} readOnly={!edit} value={vals[key]||''} onChange={e=>setVal(key,e.target.value)}/>:type==='check'?<input type="checkbox" disabled={!edit} checked={vals[key]==='1'} className="size-6 accent-brand" onChange={e=>setVal(key,e.target.checked?'1':'0')}/>:<input type={type||'text'} min={type==='number'?0:undefined} className={field} readOnly={!edit} value={vals[key]||''} onChange={e=>setVal(key,e.target.value)}/>}</Label>)}
    </div>
    {kind==='leave'&&leaveDays(draft)>0&&<p className="rounded-lg bg-canvas p-3">مدة الطلب: <strong>{leaveDays(draft)} يومًا</strong></p>}
    {kind==='payroll'&&<p className="rounded-lg bg-canvas p-3">صافي المستحقات: <strong><bdi>{money(payrollNet(vals))}</bdi></strong></p>}
    {kind==='documents'&&edit&&<Label name={entry?'رفع إصدار جديد':'اختيار ملف *'}><input type="file" className={`${field} py-2 file:me-3 file:rounded file:border-0 file:bg-[#e7f4f2] file:px-2 file:py-1 file:text-brand`} onChange={e=>setFile(e.target.files?.[0]||null)}/></Label>}
    {kind==='documents'&&entry&&<section><h3 className="mb-2 font-bold">إصدارات المستند</h3>{entry.id.startsWith('DOC-')&&<p className="text-muted">الإصدار 1 · سجل تجريبي دون ملف مرفق</p>}{entry.versions?.map((f,i)=><button key={i} type="button" className={`${secondary} mt-2 me-2`} onClick={()=>download(f.name,f)}><Icon name="download" size={16}/>{f.name}</button>)}</section>}
    {error&&<p role="alert" className="rounded-lg bg-[#fcebed] p-3 text-[#9d3146]">{error}</p>}
    <div className="flex flex-wrap gap-2">{edit&&<button className={primary}><Icon name="check" size={16}/>{request&&!entry?'إرسال الطلب':`حفظ ${entry?'التغييرات':'السجل'}`}</button>}{links.map(([label,action])=><button key={label} type="button" className={secondary} onClick={action}>{label}<Icon name="arrow" size={16}/></button>)}{remove&&<button type="button" className={`${secondary} text-[#9d3146]`} onClick={remove}>حذف السجل</button>}</div>
  </form>}
  {tab==='history'&&entry&&<section className="rounded-xl bg-canvas p-4"><h3 className="mb-3 font-bold">السجل الزمني للإجراءات</h3><Timeline events={entry.history||[{title:'إنشاء السجل',date:entry.date},{title:`الحالة الحالية: ${entry.status}`,date:entry.date}]}/></section>}
  {tab==='action'&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!decision){setError('اختر القرار أولًا.');return}if(['مرفوض','معاد للتعديل','ملغى'].includes(decision)&&!note.trim()){setError('اكتب سبب القرار قبل التأكيد.');return}void Promise.resolve(decide(decision,note.trim())).then(result=>setError(result||''))}}><Label name="القرار"><select className={field} value={decision} onChange={e=>{setDecision(e.target.value);setError('')}}><option value="">اختر القرار</option>{decisions.map(([s,l])=><option value={s} key={s}>{l}</option>)}</select></Label><Label name="سبب القرار / ملاحظات"><textarea className={`${field} py-2`} value={note} onChange={e=>setNote(e.target.value)}/></Label>{error&&<p role="alert" className="rounded-lg bg-[#fcebed] p-3 text-[#9d3146]">{error}</p>}<button className={primary}>تأكيد القرار</button></form>}
  </div>
}

function Profile({employee,records,edit,go,open}:{employee:Employee;records:Record<string,Entry[]>;edit?:()=>void;go:()=>void;open:(key:string,id:string)=>void}) {
  const [tab,setTab]=useState(0)
  const tabs=['البيانات الشخصية','البيانات الوظيفية','المستندات','الإجازات','الحضور','السجل الوظيفي','الأداء','التدريب','المزايا']
  const key=['','','documents','leave','attendance','','performance','training','benefits'][tab]
  const related=key?records[key].filter(x=>x.person===employee.name):[]
  return <div className="space-y-4"><Heading title="الملف الوظيفي" desc="البيانات والسجلات الوظيفية للموظف" action={<button className={secondary} onClick={go}><Icon className="rotate-180" name="arrow" size={16}/>العودة إلى الموظفين</button>}/>
    <section className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}><div className="flex items-center gap-3"><Avatar name={employee.name}/><div><h2 className="text-xl font-bold">{employee.name}</h2><p className="text-muted">{employee.job} · {employee.dept} · <bdi>{employee.id}</bdi></p></div><Badge status={employee.status}/></div>{edit&&<button className={primary} onClick={edit}><Icon name="edit" size={16}/>تعديل البيانات</button>}</section>
    <div role="group" aria-label="أقسام الملف الوظيفي" className={`${panel} flex flex-wrap gap-2 p-2`}>{tabs.map((t,i)=><button aria-pressed={tab===i} key={t} className={tab===i?primary:secondary} onClick={()=>setTab(i)}>{t}</button>)}</div>
    {tab<2&&<dl className={`${panel} grid gap-4 p-5 sm:grid-cols-2`}>{(tab===0?[['الاسم الكامل',employee.name],['البريد الإلكتروني',employee.email],['رقم الجوال',employee.phone]]:[['الرقم الوظيفي',employee.id],['الإدارة',employee.dept],['المسمى',employee.job],['تاريخ المباشرة',employee.date],['الحالة',employee.status]]).map(([k,v])=><div key={k}><dt className="text-muted">{k}</dt><dd className="mt-1 font-bold"><bdi>{v}</bdi></dd></div>)}</dl>}
    {key&&<>{tab===3&&<p className={`${panel} p-4`}>الرصيد السنوي: <strong>{employee.balance} يومًا</strong></p>}<Table key={key} headers={['السجل','التاريخ','الحالة','الإجراء']} sortValues={related.map(r=>[r.name,r.day||r.date,r.status])} rows={related.map(r=>[r.name,r.date,<Badge status={r.status}/>,<button className={secondary} onClick={()=>open(key,r.id)}>عرض السجل</button>])}/></>}
    {tab===5&&<section className={`${panel} p-5`}><Timeline events={[{title:'انضم إلى المؤسسة',date:employee.date},{title:`المسمى الحالي: ${employee.job}`,date:employee.date},...(employee.history||[])]}/></section>}
  </div>
}

export default function App() {
  const { session, hasPermission, expireSession } = useAuth()
  const canCreateEmployees = hasPermission(backendPermissions.employeeCreate)
  const canViewEmployees = hasPermission(backendPermissions.employeeView)
  const canViewHiring = hasPermission(backendPermissions.hiringReview)
  const canViewLeave = hasPermission(backendPermissions.leaveView)
  const canViewAttendance = hasPermission(backendPermissions.attendanceView)
  const canViewReports = hasPermission(backendPermissions.reportView)
  const canViewRecruitment = hasPermission(backendPermissions.recruitmentManage)||hasPermission(backendPermissions.hiringApprove)
  const [page,setPage]=useState('dashboard')
  const [role,setRole]=useState<Role>(roles[0])
  const [employees,setEmployees]=useState<Employee[]>([])
  const [records,setRecords]=useState(initialRecords)
  const [dialog,setDialog]=useState<DialogState|null>(null)
  const [hiringRequisitions,setHiringRequisitions]=useState<HiringRequisitionResponse[]>([])
  const [hiringRequests,setHiringRequests]=useState<HiringRequestResponse[]>([])
  const [leaveTypes,setLeaveTypes]=useState<Array<{leaveTypeId?:number;leaveName?:string|null}>>([])
  const [hiringRequisitionsError,setHiringRequisitionsError]=useState('')
  const [hiringRequisitionsLoading,setHiringRequisitionsLoading]=useState(false)
  const [menu,setMenu]=useState(false)
  const [roleMenu,setRoleMenu]=useState(false)
  const [jobTab,setJobTab]=useState('jobs')
  const [leaveTab,setLeaveTab]=useState('requests')
  const [profileId,setProfileId]=useState('')
  const [query,setQuery]=useState('')
  const [dept,setDept]=useState('')
  const [status,setStatus]=useState('')
  const [search,setSearch]=useState('')
  const [toast,setToast]=useState('')
  const [period,setPeriod]=useState('آخر ٦ أشهر')
  const [reportType,setReportType]=useState('workforce')
  const [orgDept,setOrgDept]=useState<string|null>(null)
  const [dateFilter,setDateFilter]=useState('')
  const [caseTab,setCaseTab]=useState('all')
  const [demo,setDemo]=useState('normal')
  const demoTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
  const hr=role===roles[0]||role===roles[1]
  const manager=role===roles[0]
  const lead=role===roles[2]
  const self=employees.find(e=>e.id==='EMP-1001')??employees[0]??emptyEmployee
  const leadDept=self.dept
  const orgNames=[...new Set([...records.orgUnits.filter(e=>e.detail==='إدارة'&&e.status==='نشط').map(e=>e.name),...employees.map(e=>e.dept),...Object.values(records).flat().filter(e=>e.dept&&e.detail!=='إدارة').map(e=>e.dept)])]
  const personal=['leave','attendance','documents','performance','training','benefits','payroll','offboarding']
  const scopedEmployees=employees.filter(e=>hr||(lead?e.dept===leadDept:e.id===self.id))
  const scopedRecords=Object.fromEntries(Object.entries(records).map(([k,list])=>[k,list.filter(e=>hr?(k!=='payroll'||manager||e.status!=='مصروف'):(k==='payroll'?e.person===self.name&&e.status==='مصروف':lead?e.dept===leadDept:e.person===self.name&&personal.includes(k)&&(k!=='performance'&&k!=='offboarding'||e.status!=='مسودة')))]))
  const canPage=(k:string)=>hr||['dashboard','employees','profile','system',...personal].includes(k)||(lead&&['organization','needs'].includes(k))
  const pending=requestKinds.flatMap(k=>scopedRecords[k].filter(e=>[...waiting,'معاد للتعديل'].includes(e.status)).map(e=>({k,e})))
  const reset=()=>{setQuery('');setDept('');setStatus('');setDateFilter('')}
  const go=(k:string)=>{if(!canPage(k))return;setPage(k);reset();setCaseTab('all');setMenu(false);setDialog(null);setRoleMenu(false);setJobTab('jobs');setLeaveTab('requests');window.scrollTo(0,0)}
  const openRecord=(key:string,id:string)=>setDialog({type:'record',key,id})
  const showProfile=(id:string)=>{go('profile');setProfileId(id)}
  const match=(key:string,d:string,s:string)=> (!query.trim()||key.toLowerCase().includes(query.trim().toLowerCase()))&&(!dept||dept===d)&&(!status||status===s)
  const canCreate=(key:string)=>key==='orgUnits'?manager:hr||(lead&&['leave','needs','performance'].includes(key))||key==='leave'
  const activeProfile=scopedEmployees.find(e=>e.id===profileId)
  const record=dialog?.type==='record'?scopedRecords[dialog.key].find(x=>x.id===dialog.id):undefined
  const close=()=>setDialog(null)
  useEffect(()=>{
    if(!session||!canViewEmployees)return
    let active=true
    employeeApi.listEmployees(session,expireSession).then(items=>{
      if(!active)return
      setEmployees(items.map((item:EmployeeListItemResponse)=>({
        id:item.employeeNumber||`EMP-${item.employeeId??''}`,
        backendId:item.employeeId,
        name:item.fullName||'موظف بدون اسم',
        job:item.jobTitle||'غير محدد',
        dept:item.departmentName||'غير محدد',
        email:item.email||'',
        phone:'',
        date:'',
        status:item.employmentStatus||'نشط',
        balance:21,
      })))
    }).catch(()=>setToast('تعذر تحميل قائمة الموظفين من الخادم.'))
    return ()=>{active=false}
  },[session,canViewEmployees,expireSession])
  useEffect(()=>{
    if(!session)return
    let active=true
    const tasks:Promise<unknown>[]=[]
    if(canViewHiring||canCreateEmployees)tasks.push(hiringApi.listHiringRequests(session,expireSession).then(items=>{
      if(!active)return
      setHiringRequests(items)
      const statuses:Record<string,string>={APPROVED:'معتمد',REJECTED:'مرفوض',PENDING:'قيد المراجعة',UNDER_REVIEW:'قيد المراجعة'}
      setRecords(prev=>({...prev,needs:items.map(item=>({id:`HIR-${item.id}`,name:`طلب تعيين #${item.id}`,person:`طلب توظيف #${item.candidateApplicationId}`,dept:'',date:dateAt(),status:statuses[item.status?.toUpperCase()||'']||item.status||'قيد المراجعة',detail:item.rejectionReason||'',values:{hiringRequestId:String(item.id),candidateApplicationId:String(item.candidateApplicationId),jobOfferId:String(item.jobOfferId),employeeId:String(item.employeeId??'')}}))}))
    }))
    if(canViewLeave)tasks.push(Promise.all([leaveAttendanceApi.listLeaveRequests(session,expireSession),leaveAttendanceApi.listLeaveTypes(session,expireSession)]).then(([items,types])=>{
      if(!active)return
      setLeaveTypes(types)
      const statuses:Record<number,string>={1:'قيد المراجعة',2:'بانتظار الموافقة',3:'معتمد',4:'مرفوض',5:'ملغى',6:'معاد للتعديل'}
      setRecords(prev=>({...prev,leave:items.map(item=>({id:`LV-${item.leaveRequestId??crypto.randomUUID()}`,name:item.leaveTypeName||'طلب إجازة',person:'',dept:'',date:item.startDate||dateAt(),status:statuses[item.requestStatus??1]||'قيد المراجعة',detail:item.requestReason||`${item.requestedDays??0} يوم`,values:{start:item.startDate||'',end:item.endDate||'',leaveRequestId:String(item.leaveRequestId??'')}}))}))
    }))
    if(canViewAttendance)tasks.push(leaveAttendanceApi.listAttendanceDays(session,{from:isoDay(-31),to:isoDay()},expireSession).then(items=>{
      if(!active)return
      setRecords(prev=>({...prev,attendance:items.map(item=>({id:`AT-${item.attendanceDayId??crypto.randomUUID()}`,name:'سجل الدوام',person:item.employeeName||item.employeeNumber||'',dept:item.departmentName||item.departmentCode||'',date:item.workDate||dateAt(),day:item.workDate||isoDay(),status:item.attendanceStatus||'غير محدد',detail:`${item.firstClockIn||'—'} · ${item.lastClockOut||'—'}`,values:{in:item.firstClockIn||'',out:item.lastClockOut||'',workedMinutes:String(item.workedMinutes??'')}}))}))
    }))
    if(canViewReports)tasks.push(reportApi.getHrDashboard(session,{},expireSession).catch(()=>undefined))
    Promise.allSettled(tasks)
    return ()=>{active=false}
  },[session,canViewHiring,canCreateEmployees,canViewLeave,canViewAttendance,canViewReports,expireSession])
  useEffect(()=>{
    if(!session||!canViewRecruitment)return
    let active=true
    recruitmentApi.listJobRequisitions(session,{page:1,pageSize:100},expireSession).then(async pageResult=>{
      if(!active)return
      const requisitions=pageResult.items||[]
      setRecords(prev=>({...prev,jobs:requisitions.map(item=>({id:`JOB-${item.id}`,name:item.jobTitle||`شاغر #${item.id}`,person:'',dept:'',date:item.targetStartDate||item.createdAt||dateAt(),status:item.requisitionStatus||'مفتوح',detail:item.jobDescription||'',values:{jobRequisitionId:String(item.id),vacancyCount:String(item.vacancyCount),departmentId:String(item.departmentId)}}))}))
      const applications=await Promise.allSettled(requisitions.map(item=>recruitmentApi.listCandidateApplications(session,item.id,expireSession)))
      if(!active)return
      const rows=applications.flatMap((result,index)=>result.status==='fulfilled'?(result.value||[]).map(item=>({id:`CAN-${item.id??crypto.randomUUID()}`,name:item.fullName||'مرشح',person:item.email||'',dept:requisitions[index].jobTitle||'',date:item.appliedAt||dateAt(),status:item.status||'قيد المراجعة',detail:`طلب ترشيح #${item.id??''}`,values:{candidateApplicationId:String(item.id??''),jobRequisitionId:String(item.jobRequisitionId??requisitions[index].id)}})):[])
      setRecords(prev=>({...prev,candidates:rows}))
    }).catch(()=>setToast('تعذر تحميل بيانات التوظيف من الخادم.'))
    return ()=>{active=false}
  },[session,canViewRecruitment,expireSession])
  useEffect(()=>{
    if(dialog?.type!=='employee'||dialog.employee||!canCreateEmployees||!session)return
    let active=true
    setHiringRequisitionsLoading(true)
    setHiringRequisitionsError('')
    employeeApi.listHiringRequisitions(session,expireSession).then(value=>{
      if(!active)return
      setHiringRequisitions(value.filter(item=>typeof item.jobRequisitionId==='number'&&(item.remainingVacancies??0)>0))
    }).catch(()=>{if(active)setHiringRequisitionsError('تعذر تحميل طلبات الاحتياج المعتمدة.')})
      .finally(()=>{if(active)setHiringRequisitionsLoading(false)})
    return ()=>{active=false}
  },[dialog,canCreateEmployees,session,expireSession])
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4200);return()=>clearTimeout(t)},[toast])
  useEffect(()=>()=>{if(demoTimer.current)clearTimeout(demoTimer.current)},[])
  function simulate(state:string){
    if(demoTimer.current)clearTimeout(demoTimer.current)
    setDemo(state)
    if(['loading','retry'].includes(state))demoTimer.current=setTimeout(()=>setDemo(state==='loading'?'error':'normal'),850)
  }
  async function saveEmployee(draft:Employee,offerId?:string,meta?:EmployeeCreateMeta):Promise<string|void>{
    const old=employees.find(e=>e.id===draft.id)
    let employeeId=draft.id
    let backendEmployeeId=old?.backendId
    if(!old&&!offerId){
      if(!session||!canCreateEmployees)return 'لا تملك صلاحية إنشاء موظف.'
      if(!meta)return 'أكمل بيانات الموظف وطلب الاحتياج المعتمد.'
      try{
        const created=await employeeApi.createEmployee(session,{jobRequisitionId:meta.jobRequisitionId,hiringRequestId:meta.hiringRequestId,employeeNumber:meta.employeeNumber,fullName:draft.name,nationalNumber:meta.nationalNumber||null,birthDate:meta.birthDate||null,email:draft.email||null,phone:draft.phone||null,startDate:meta.startDate||null,departmentCode:meta.departmentCode,positionCode:meta.positionCode,employmentTypeCode:meta.employmentTypeCode||'FULL_TIME',workPatternCode:meta.workPatternCode,candidateApplicationId:meta.candidateApplicationId},expireSession)
        employeeId=created.employeeNumber||`EMP-${created.employeeId}`
        backendEmployeeId=created.employeeId
      }catch(error){
        return apiErrorMessage(error,key=>({
          'api.network':'تعذر الاتصال بالخادم.','api.timeout':'انتهت مهلة الاتصال بالخادم.','api.aborted':'تم إلغاء الطلب.','api.invalidResponse':'استجابة غير صالحة من الخادم.','api.unauthorized':'انتهت جلسة الدخول.','api.forbidden':'لا تملك صلاحية إنشاء موظف.','api.notFound':'طلب الاحتياج غير موجود.','api.conflict':'يوجد موظف أو رقم وظيفي مكرر.','api.validation':'تحقق من بيانات الموظف وطلب الاحتياج.','api.rateLimited':'تم تجاوز عدد الطلبات، حاول لاحقاً.','api.server':'تعذر إنشاء الموظف من الخادم.'
        }[key]))
      }
    }
    const next={...draft,id:employeeId||`EMP-${1+Math.max(1000,...employees.map(e=>Number(e.id.split('-')[1])||0))}`,backendId:backendEmployeeId,history:old?[...(old.history||[]),{title:old.job!==draft.job||old.dept!==draft.dept?`انتقال وظيفي: ${draft.job} · ${draft.dept}`:'تحديث بيانات الموظف',date:shortDate()}]:offerId?[{title:`تعيين من عرض العمل ${offerId}`,date:shortDate()}]:undefined}
    setEmployees(prev=>old?prev.map(e=>e.id===old.id?next:e):[...prev,next])
    if(old) {
      setRecords(prev=>Object.fromEntries(Object.entries(prev).map(([k,v])=>[k,v.map(r=>r.person===old.name?{...r,person:next.name,dept:next.dept}:r)])))
    }
    if(next.status==='نشط'&&(!old||old.status!=='نشط')) setRecords(prev=>({...prev,attendance:[...prev.attendance,{id:`AT-${Date.now()}`,name:'سجل اليوم',person:next.name,dept:next.dept,date:dateAt(),status:'غائب',detail:'لا يوجد تسجيل'}]}))
    if(offerId){
      const offer=records.offers.find(e=>e.id===offerId)
      if(offer)updateRecords('offers',{...offer,status:'تم التعيين',values:{...offer.values,employeeId:next.id}},'إنشاء ملف الموظف وربطه بالعرض')
    }
    showProfile(next.id);setToast(old?'تم تحديث بيانات الموظف.':'تمت إضافة الموظف بنجاح.')
  }
  function updateRecords(k:string,draft:Entry,note?:string){
    const old=records[k].find(e=>e.id===draft.id)
    const event={title:old?(old.status!==draft.status?`تغيير الحالة إلى ${draft.status}`:draft.versions?.length!==old.versions?.length?'إضافة إصدار جديد':'تحديث تفاصيل السجل'):'إنشاء السجل',date:`${shortDate()} · ${role}`,note}
    const next={...draft,id:draft.id||`${k.toUpperCase()}-${crypto.randomUUID().slice(0,8)}`,history:[...(old?.history||(old?[{title:'إنشاء السجل',date:old.date}]:[])),event]}
    setRecords(prev=>{
      const updated={...prev,[k]:old?prev[k].map(e=>e.id===old.id?next:e):[next,...prev[k]]}
      if(k==='orgUnits'&&old?.detail==='إدارة'&&next.detail==='إدارة'&&old.name!==next.name)for(const key of Object.keys(updated))updated[key]=updated[key].map(r=>r.dept===old.name?{...r,dept:next.name}:r)
      const stage=k==='interviews'?(draft.status==='مكتمل'?'تمت المقابلة':draft.status==='مجدول'?'مرشح للمقابلة':''):k==='offers'?(draft.status==='تم التعيين'?'تم التعيين':draft.status!=='مرفوض'?'عرض عمل':''):''
      if(stage&&draft.link){
        const stages=['قيد المراجعة','مرشح للمقابلة','تمت المقابلة','عرض عمل','تم التعيين','مرفوض']
        updated.candidates=prev.candidates.map(r=>r.id===draft.link&&stages.indexOf(stage)>stages.indexOf(r.status)?{...r,status:stage,history:[...(r.history||[{title:'إنشاء طلب التوظيف',date:r.date}]),{...event,title:`تقدم الطلب إلى: ${stage}`}]}:r)
      }
      return updated
    })
    if(k==='leave'){
      setEmployees(prev=>prev.map(e=>{const delta=(old?.status==='معتمد'&&old.person===e.name?leaveDays(old):0)-(draft.status==='معتمد'&&draft.person===e.name?leaveDays(draft):0);return delta?{...e,balance:e.balance+delta}:e}))
    }
    if(k==='orgUnits'&&old?.detail==='إدارة'&&next.detail==='إدارة'&&old.name!==next.name){
      setEmployees(prev=>prev.map(e=>e.dept===old.name?{...e,dept:next.name}:e));setOrgDept(next.name)
    }
    if(k==='offboarding'&&draft.status==='مكتمل'&&old?.status!=='مكتمل')setEmployees(prev=>prev.map(e=>e.name===draft.person?{...e,status:'غير نشط',history:[...(e.history||[]),{title:'إغلاق الملف الوظيفي بعد المخالصة',date:draft.values?.last||shortDate()}]}:e))
  }
  async function saveRecord(k:string,draft:Entry,note?:string):Promise<string|void>{
    const old=records[k].find(e=>e.id===draft.id)
    if(k==='orgUnits'&&(!draft.detail||draft.detail!=='إدارة'&&!draft.dept))return 'اختر نوع العنصر والإدارة التابعة له.'
    if(k==='orgUnits'&&old?.detail==='إدارة'&&draft.detail!=='إدارة')return 'لا يمكن تغيير نوع الإدارة إلى عنصر تابع.'
    if(k==='orgUnits'&&records.orgUnits.some(e=>e.id!==draft.id&&e.name===draft.name&&e.detail===draft.detail&&e.dept===draft.dept))return 'يوجد عنصر مطابق في الدليل التنظيمي.'
    if(k==='leave'&&draft.status==='معتمد'){
      const person=employees.find(e=>e.name===draft.person)
      if(leaveDays(draft)>(person?.balance||0)+(old?.status==='معتمد'?leaveDays(old):0))return 'رصيد الإجازة غير كافٍ لاعتماد هذا الطلب.'
    }
    if(k==='attendance'&&records.attendance.some(e=>e.id!==draft.id&&e.person===draft.person&&(e.day&&draft.day?e.day===draft.day:e.date===draft.date)))return 'يوجد سجل حضور لهذا الموظف في التاريخ نفسه. عدّل السجل الموجود.'
    if(k==='needs'&&old&&session&&draft.values?.hiringRequestId&&['معتمد','مرفوض'].includes(draft.status)){
      const hiringRequestId=Number(draft.values.hiringRequestId)
      if(!Number.isInteger(hiringRequestId)||hiringRequestId<1)return 'رقم طلب التعيين غير صالح.'
      try{
        const updated=draft.status==='معتمد'
          ?await hiringApi.approveHiringRequest(session,hiringRequestId,{},expireSession)
          :await hiringApi.rejectHiringRequest(session,hiringRequestId,{reason:note||undefined},expireSession)
        updateRecords(k,{...draft,status:updated.status?.toUpperCase()==='APPROVED'?'معتمد':updated.status?.toUpperCase()==='REJECTED'?'مرفوض':draft.status},note)
        close();setToast('تم حفظ قرار طلب التعيين في الخادم.');return
      }catch(error){
        return apiErrorMessage(error,key=>({
          'api.network':'تعذر الاتصال بالخادم.','api.timeout':'انتهت مهلة الاتصال بالخادم.','api.aborted':'تم إلغاء الطلب.','api.invalidResponse':'استجابة غير صالحة من الخادم.','api.unauthorized':'انتهت جلسة الدخول.','api.forbidden':'لا تملك صلاحية اتخاذ قرار التعيين.','api.notFound':'طلب التعيين غير موجود.','api.conflict':'لا يمكن تغيير حالة طلب التعيين الحالية.','api.validation':'تحقق من سبب القرار وبيانات الطلب.','api.rateLimited':'تم تجاوز عدد الطلبات، حاول لاحقاً.','api.server':'تعذر حفظ قرار طلب التعيين.'
        }[key]))
      }
    }
    if(k==='documents'&&!old){
      if(!session)return 'انتهت جلسة الدخول.'
      const employee=employees.find(item=>item.name===draft.person)
      const file=draft.versions?.[draft.versions.length-1]
      const documentType=({عقد:'CONTRACT',هوية:'ID_DOCUMENT',مؤهل:'QUALIFICATION',شهادة:'CERTIFICATE'} as Record<string,string>)[draft.values?.category||'']||'OTHER'
      if(!employee?.backendId||!file)return 'اختر موظفًا وملفًا صالحًا لرفع الوثيقة.'
      try{
        const uploaded=await employeeApi.uploadEmployeeDocument(session,employee.backendId,{file,fileName:file.name,documentType:documentType as 'CONTRACT'|'ID_DOCUMENT'|'QUALIFICATION'|'CERTIFICATE'|'ADMINISTRATIVE_DECISION'|'OTHER',title:draft.name,note:draft.detail||undefined},expireSession)
        updateRecords(k,{...draft,id:`DOC-${uploaded.documentId}`,detail:uploaded.fileStatus||'تم الرفع'},note)
        close();setToast('تم رفع وثيقة الموظف وحفظها في الخادم.');return
      }catch(error){
        return apiErrorMessage(error,key=>({
          'api.network':'تعذر الاتصال بالخادم.','api.timeout':'انتهت مهلة الاتصال بالخادم.','api.aborted':'تم إلغاء الرفع.','api.invalidResponse':'استجابة غير صالحة من الخادم.','api.unauthorized':'انتهت جلسة الدخول.','api.forbidden':'لا تملك صلاحية رفع وثائق الموظفين.','api.notFound':'الموظف غير موجود.','api.conflict':'الوثيقة موجودة مسبقًا.','api.validation':'تحقق من نوع الوثيقة والملف.','api.rateLimited':'تم تجاوز عدد الطلبات، حاول لاحقاً.','api.server':'تعذر رفع الوثيقة إلى الخادم.'
        }[key]))
      }
    }
    if(k==='leave'&&!old){
      if(!session)return 'انتهت جلسة الدخول.'
      const leaveType=leaveTypes.find(type=>type.leaveName===draft.name)||leaveTypes[0]
      const start=draft.values?.start
      const end=draft.values?.end
      if(!leaveType?.leaveTypeId||!start||!end)return 'لا يوجد نوع إجازة صالح أو فترة إجازة مكتملة من Backend.'
      try{
        const created=await leaveAttendanceApi.createLeaveRequest(session,{leaveTypeId:leaveType.leaveTypeId,startDate:start,endDate:end,requestReason:draft.detail||undefined},expireSession)
        const statuses:Record<number,string>={1:'قيد المراجعة',2:'بانتظار الموافقة',3:'معتمد',4:'مرفوض',5:'ملغى',6:'معاد للتعديل'}
        updateRecords(k,{...draft,id:`LV-${created.leaveRequestId??crypto.randomUUID()}`,status:statuses[created.requestStatus??1]||'قيد المراجعة',values:{...draft.values,leaveRequestId:String(created.leaveRequestId??'')}},note)
        close();setToast('تم إرسال طلب الإجازة إلى الخادم.');return
      }catch(error){
        return apiErrorMessage(error,key=>({
          'api.network':'تعذر الاتصال بالخادم.','api.timeout':'انتهت مهلة الاتصال بالخادم.','api.aborted':'تم إلغاء الطلب.','api.invalidResponse':'استجابة غير صالحة من الخادم.','api.unauthorized':'انتهت جلسة الدخول.','api.forbidden':'لا تملك صلاحية إنشاء طلب إجازة.','api.notFound':'نوع الإجازة غير موجود.','api.conflict':'يوجد طلب إجازة متعارض.','api.validation':'تحقق من بيانات طلب الإجازة.','api.rateLimited':'تم تجاوز عدد الطلبات، حاول لاحقاً.','api.server':'تعذر حفظ طلب الإجازة.'
        }[key]))
      }
    }
    updateRecords(k,draft,note)
    close();setToast(note?'تم تسجيل القرار في السجل الزمني.':'تم حفظ السجل بنجاح.')
  }
  function allowedDelete(k:string,e:Entry){
    if(!manager||records.candidates.some(x=>x.link===e.id)||records.interviews.some(x=>x.link===e.id)||records.offers.some(x=>x.link===e.id))return false
    if(k==='orgUnits'&&e.detail==='إدارة')return !employees.some(x=>x.dept===e.name)&&!Object.values(records).flat().some(x=>x.id!==e.id&&x.dept===e.name)
    if(requestKinds.includes(k))return ['ملغى','مرفوض'].includes(e.status)
    return !['تم التعيين','مصروف','مكتمل'].includes(e.status)
  }
  function allowedEmployeeDelete(e:Employee){return manager&&e.status==='غير نشط'&&e.id!=='EMP-1001'&&!Object.values(records).flat().some(r=>r.person===e.name||r.values?.employeeId===e.id)}
  function decisionsFor(k:string,e:Entry):[string,string][]{
    if(requestKinds.includes(k)){
      const own=e.person===self.name
      const reviewer=hr||lead&&!own
      if(e.status==='معاد للتعديل')return hr||own||lead?[['قيد المراجعة','إعادة إرسال الطلب'],['ملغى','سحب الطلب']]:[]
      if(!waiting.includes(e.status))return []
      const result:[string,string][]=[]
      if(reviewer&&e.status==='قيد المراجعة')result.push(['بانتظار الموافقة','تمت المراجعة · إحالة للاعتماد'])
      if(manager&&e.status==='بانتظار الموافقة')result.push(['معتمد','اعتماد الطلب'])
      if(reviewer)result.push(['معاد للتعديل','إعادة الطلب للتعديل'])
      if(manager||lead&&!own)result.push(['مرفوض','رفض الطلب'])
      if(own)result.push(['ملغى','سحب الطلب'])
      return result
    }
    if(k==='offers'&&hr&&e.status==='بانتظار الرد')return [['مقبول','تسجيل قبول العرض'],['مرفوض','تسجيل رفض العرض']]
    return []
  }
  function recordLinks(k:string,e:Entry):[string,()=>void][]{
    const result:[string,()=>void][]=[]
    const add=(key:string,label:string,seed:Partial<Entry>)=>result.push([label,()=>setDialog({type:'record',key,seed})])
    if(hr&&k==='needs'&&e.status==='معتمد'){
      const job=records.jobs.find(r=>r.values?.need===e.id)
      if(job)result.push(['فتح الشاغر المرتبط',()=>openRecord('jobs',job.id)])
      else add('jobs','إنشاء شاغر من الطلب',{name:e.name,dept:e.dept,values:{need:e.id}})
    }
    if(hr&&k==='jobs'&&e.status!=='مغلق')add('candidates','إضافة طلب توظيف',{name:e.name,dept:e.dept,link:e.id})
    if(hr&&k==='candidates'&&!['مرفوض','تم التعيين','عرض عمل'].includes(e.status))add('interviews','جدولة مقابلة',{name:`مقابلة ${e.name}`,person:e.person,dept:e.dept,link:e.id})
    if(hr&&k==='interviews'&&e.status==='مكتمل'){
      const offer=e.link&&records.offers.find(r=>r.link===e.link)
      if(offer)result.push(['فتح العرض المرتبط',()=>openRecord('offers',offer.id)])
      else add('offers','إعداد عرض عمل',{name:`عرض ${e.person}`,person:e.person,dept:e.dept,link:e.link})
    }
    if(hr&&k==='offers'&&e.status==='مقبول')result.push(['استكمال التعيين',()=>{const candidate=records.candidates.find(r=>r.id===e.link)||records.candidates.find(r=>r.person===e.person);setDialog({type:'employee',offer:e.id,employee:{...emptyEmployee,name:e.person,job:candidate?.name||e.name.replace(/^عرض /,''),dept:e.dept,email:candidate?.values?.email||'',date:e.values?.start||''}})}])
    if(hr&&k==='offers'&&e.values?.employeeId)result.push(['فتح الملف الوظيفي',()=>showProfile(e.values!.employeeId)])
    return result
  }
  const todayAttendance=scopedRecords.attendance.filter(e=>(e.day|| (e.date===dateAt()?isoDay():''))===isoDay()&&scopedEmployees.some(x=>x.status==='نشط'&&x.name===e.person))
  function clock(){
    const existing=todayAttendance.find(e=>e.person===self.name)
    const local=new Date()
    const time=`${String(local.getHours()).padStart(2,'0')}:${String(local.getMinutes()).padStart(2,'0')}`
    const out=existing?.status==='بانتظار الانصراف'
    if(existing&&!out&&existing.status!=='غائب')return
    updateRecords('attendance',{id:existing?.id||'',name:'سجل الدوام',person:self.name,dept:self.dept,date:dateAt(),day:isoDay(),status:out&&existing?.values?.in&&existing.values.in>'08:15'?'متأخر':out?'حاضر':'بانتظار الانصراف',detail:out?`${existing?.values?.in} — ${time}`:`${time} — بانتظار الانصراف`,values:out?{...existing?.values,out:time}:{in:time}},out?'تسجيل الانصراف الذاتي':'تسجيل الحضور الذاتي')
    setToast(out?'تم تسجيل الانصراف.':'تم تسجيل الحضور.')
  }
  const navigation=groups.map(g=>({...g,items:g.items.filter(([k])=>canPage(k))})).filter(g=>g.items.length)
  const searchTerm=search.trim().toLowerCase()
  const searchPages=Object.entries({...pageNames,orgUnits:'الإدارات والأقسام والمسميات'}).filter(([k,v])=>canPage(k)&&v.toLowerCase().includes(searchTerm))
  const searchEmployees=searchTerm?scopedEmployees.filter(e=>`${e.name} ${e.id} ${e.job}`.toLowerCase().includes(searchTerm)).slice(0,6):[]
  const dateLabel=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{weekday:'long',day:'numeric',month:'long',year:'numeric',numberingSystem:'latn'}).format(new Date())
  const reportHeaders=reportType==='recruitment'?['الإدارة','الشواغر المفتوحة','طلبات التوظيف','المقابلات المكتملة','التعيينات']:reportType==='development'?['الإدارة','التقييمات المكتملة','التدريبات المكتملة','المزايا السارية']:['الإدارة','إجمالي الموظفين','حاضر اليوم','إجازات معتمدة']
  const reportRows=orgNames.filter(d=>!dept||d===dept).map(d=>{
    const n=(k:string,s?:string)=>scopedRecords[k].filter(e=>e.dept===d&&(!s||e.status===s)).length
    return reportType==='recruitment'?[d,n('jobs','مفتوح'),n('candidates'),n('interviews','مكتمل'),n('offers','تم التعيين')]:reportType==='development'?[d,n('performance','مكتمل'),n('training','مكتمل'),n('benefits','ساري')]:[d,scopedEmployees.filter(e=>e.dept===d).length,todayAttendance.filter(e=>e.dept===d&&['حاضر','بانتظار الانصراف'].includes(e.status)).length,n('leave','معتمد')]
  })

  return <div className="min-h-screen lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
    {menu&&<button aria-label="إغلاق قائمة التنقل" className="fixed inset-0 z-30 bg-[#111e33]/55 lg:hidden" onClick={()=>setMenu(false)}/>}
    <aside className={`${menu?'flex':'hidden lg:flex'} fixed inset-y-0 start-0 z-40 w-[232px] flex-col overflow-y-auto bg-night text-white lg:sticky lg:top-0 lg:h-dvh`}>
      <button onClick={()=>go('dashboard')} className="flex min-h-[77px] shrink-0 items-center gap-3 border-b border-[#2b3b52] px-5 text-start"><span className="grid size-10 place-items-center rounded-xl bg-[#9ce8dc] text-[#143b47]"><Icon name="layers" size={23}/></span><span><strong className="block text-[21px] leading-none font-bold tracking-[.11em]">IOMSTO</strong><span className="mt-1 block text-[#bdcbe0]">إدارة الموارد البشرية</span></span></button>
      <nav aria-label="التنقل الرئيسي" className="grow space-y-4 px-3 py-4">{navigation.map(g=><section key={g.title}><h2 className="mb-1 px-3 font-medium text-[#9eb0c9]">{g.title}</h2>{g.items.map(([k,v,icon])=>{const active=page===k||(k==='employees'&&page==='profile');return <button aria-current={active?'page':undefined} key={k} onClick={()=>go(k)} className={`relative flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-start font-medium ${active?'bg-[#214651] text-[#b5f6ea]':'text-[#d0dcee] hover:bg-[#24354c]'}`}>{active&&<span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-[#75e4ce]"/>}<Icon name={icon} size={18}/><span className="grow">{!hr&&!lead&&k==='employees'?'ملفي الوظيفي':v}</span>{k==='needs'&&pending.some(x=>x.k==='needs')&&<span className="rounded-md bg-[#334259] px-1.5 text-xs text-[#e8eff9]">{pending.filter(x=>x.k==='needs').length}</span>}</button>})}</section>)}</nav>
      <div className="shrink-0 border-t border-[#2b3b52] p-3"><button onClick={()=>go('system')} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-start text-[#d0dcee] hover:bg-[#24354c]" aria-current={page==='system'?'page':undefined}><Icon name="layers" size={17}/>دليل المكونات</button><p className="px-3 pt-1 text-[#aebfd4]">نسخة تجريبية داخلية</p></div>
    </aside>
    <div className="min-w-0">
      <header className="relative z-20 flex min-h-[68px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line bg-white px-4 sm:px-7">
        <div className="flex items-center gap-2"><button className={`${secondary} lg:hidden`} onClick={()=>setMenu(true)} aria-expanded={menu} aria-label="فتح قائمة التنقل"><Icon name="menu"/></button><div className="hidden items-center gap-2 text-muted sm:flex"><Icon name="grid" size={16}/><span>الموارد البشرية</span><Icon name="chevron" className="rotate-180" size={13}/><strong className="text-ink">{pageNames[page]||(page==='profile'?'الملف الوظيفي':'دليل المكونات')}</strong></div></div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button onClick={()=>{setSearch('');setDialog({type:'search'})}} aria-label="بحث شامل" className="flex min-h-11 min-w-11 items-center gap-2 rounded-lg border border-line bg-[#f7f9fc] px-3 text-muted hover:bg-canvas"><Icon name="search" size={18}/><span className="hidden md:inline">بحث في النظام...</span></button>
          <button onClick={()=>setDialog({type:'notifications'})} aria-label={`الإشعارات: ${pending.length} طلبات معلقة`} className="relative grid size-11 place-items-center rounded-lg border border-line text-muted hover:bg-canvas"><Icon name="bell" size={19}/>{pending.length>0&&<span className="absolute end-2.5 top-2 size-2 rounded-full bg-[#d57540] ring-2 ring-white"/>}</button>
          <div className="relative"><button className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-start hover:bg-canvas" aria-label={`الدور الحالي: ${role}. تغيير الدور التجريبي`} aria-expanded={roleMenu} onClick={()=>setRoleMenu(!roleMenu)}><Avatar name={manager?'محمد القحطاني':lead?'أحمد المطيري':hr?'سارة العتيبي':self.name||'المستخدم الحالي'}/><span className="hidden leading-tight sm:block"><strong className="block">{manager?'محمد القحطاني':lead?'أحمد المطيري':hr?'سارة العتيبي':self.name||'المستخدم الحالي'}</strong><span className="block text-muted">{role}</span></span><Icon name="down" size={15}/></button>
            {roleMenu&&<div className={`${panel} absolute end-0 top-[calc(100%+8px)] w-60 p-2`} onKeyDown={e=>{if(e.key==='Escape')setRoleMenu(false)}}><p className="px-2 py-1 font-semibold text-muted">تبديل الدور التجريبي</p>{roles.map(r=><button key={r} aria-pressed={r===role} className={`flex min-h-11 w-full items-center justify-between rounded-lg px-2 text-start hover:bg-canvas ${r===role?'font-bold text-brand':''}`} onClick={()=>{setRole(r);go('dashboard')}}>{r}{r===role&&<Icon name="check" size={16}/>}</button>)}</div>}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1560px] space-y-5 px-4 pt-4 pb-8 sm:px-7 sm:pt-5">
        {page==='dashboard'&&<><div className="flex items-center gap-2 text-muted"><Icon name="calendar" size={16}/>{dateLabel}</div><Dashboard employees={scopedEmployees} records={{...scopedRecords,attendance:todayAttendance}} go={go} open={openRecord} canAdd={canCreateEmployees} add={()=>setDialog({type:'employee'})}/></>}
        {page==='employees'&&(!hr&&!lead?(self.id?<Profile key={self.id} employee={self} records={scopedRecords} go={()=>go('dashboard')} open={openRecord}/>:<section className={`${panel} p-6`}><h2 className="text-xl font-bold">لا توجد بيانات موظف</h2><p className="mt-2 text-muted">سيظهر ملفك الوظيفي بعد تحميل بياناتك من Backend.</p></section>):<>
          <Heading title="الموظفون" desc="دليل الموظفين وإدارة بياناتهم الوظيفية." action={canCreateEmployees&&<button className={primary} onClick={()=>setDialog({type:'employee'})}><Icon name="plus" size={18}/>إضافة موظف</button>}/>
          <Filters {...{query,setQuery,dept,setDept,status,setStatus,orgNames}} statuses={['نشط','غير نشط']}/>
          {(()=>{const filtered=scopedEmployees.filter(e=>match(`${e.name} ${e.id} ${e.email} ${e.job}`,e.dept,e.status));return <Table key={`${query}/${status}/${dept}`} headers={['الموظف','الإدارة','المسمى الوظيفي','الحالة','الإجراءات']} sortValues={filtered.map(e=>[e.name,e.dept,e.job,e.status])} rows={filtered.map((e,i)=>[<button onClick={()=>showProfile(e.id)} className="flex min-h-11 items-center gap-2 text-start hover:text-brand"><Avatar name={e.name} i={i}/><span><strong className="block">{e.name}</strong><bdi className="text-muted">{e.id}</bdi></span></button>,e.dept,e.job,<Badge status={e.status}/>,<div className="flex gap-2"><button className={secondary} onClick={()=>showProfile(e.id)}>الملف</button>{hr&&<button className={secondary} aria-label={`تعديل ${e.name}`} onClick={()=>setDialog({type:'employee',employee:e})}><Icon name="edit" size={16}/></button>}{allowedEmployeeDelete(e)&&<button className={`${secondary} text-[#9d3146]`} onClick={()=>setDialog({type:'delete',key:'employees',id:e.id,name:e.name})}>حذف</button>}</div>])}/ >})()}
        </>)}
        {page==='profile'&&activeProfile&&<Profile key={activeProfile.id} employee={activeProfile} records={scopedRecords} edit={hr?()=>setDialog({type:'employee',employee:activeProfile}):undefined} go={()=>go('employees')} open={openRecord}/>}
        {page==='organization'&&<><Heading title="الهيكل التنظيمي" desc="استعرض الإدارات والأقسام والمسميات الوظيفية." action={hr&&<button className={primary} onClick={()=>go('orgUnits')}><Icon name="tree" size={17}/>دليل الهيكل التنظيمي</button>}/><section className={`${panel} p-5`}><div className="mx-auto grid max-w-xs justify-items-center gap-2 rounded-xl bg-night p-4 text-white"><Icon name="tree"/><strong>IOMSTO · الإدارة التنفيذية</strong></div><div className="mx-auto h-6 w-px bg-line"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orgNames.filter(d=>hr||d===leadDept).map((d,i)=><button key={d} aria-pressed={orgDept===d} className={`${panel} flex items-center gap-3 p-4 text-start hover:border-brand ${orgDept===d?'border-brand':''}`} onClick={()=>setOrgDept(orgDept===d?null:d)}><Avatar name={d} i={i}/><span><strong className="block">{d}</strong><span className="text-muted">{scopedEmployees.filter(e=>e.dept===d).length} موظفًا</span></span></button>)}</div></section>{orgDept&&<section className={`${panel} p-5`}><h2 className="mb-3 text-lg font-bold">الأقسام والمسميات · {orgDept}</h2><div className="grid gap-3 sm:grid-cols-2">{scopedRecords.orgUnits.filter(e=>e.dept===orgDept&&e.detail!=='إدارة').map(e=><button key={e.id} onClick={()=>openRecord('orgUnits',e.id)} className="rounded-lg bg-canvas p-3 text-start hover:text-brand"><span className="text-muted">{e.detail}</span><strong className="block">{e.name}</strong></button>)}</div><button className={`${secondary} mt-4`} onClick={()=>{go('employees');setDept(orgDept)}}>عرض موظفي الإدارة <Icon name="arrow" size={16}/></button></section>}</>}
        {modules[page]&&(()=>{const key=page==='jobs'?jobTab:page;const meta=modules[key];const balance=page==='leave'&&leaveTab==='balance';const ownAttendance=todayAttendance.find(e=>e.person===self.name);const clockable=!hr&&self.status==='نشط'&&(!ownAttendance||['غائب','بانتظار الانصراف'].includes(ownAttendance.status));const visibleRecords=scopedRecords[key].filter(e=>match(`${e.name} ${e.person} ${e.id} ${e.detail||''}`,e.dept,e.status)&&(!dateFilter||(e.day|| (e.date===dateAt()?isoDay():''))===dateFilter)&&(caseTab==='all'||caseTab==='inbox'&&[...waiting,'معاد للتعديل'].includes(e.status)||caseTab==='hiring'&&['مقبول','تم التعيين'].includes(e.status)||caseTab===e.detail));const visibleEmployees=scopedEmployees.filter(e=>match(`${e.name} ${e.id}`,e.dept,e.status));return <>
          <Heading title={meta.title} desc={meta.desc} action={<div className="flex flex-wrap gap-2">{key==='orgUnits'&&<button className={secondary} onClick={()=>go('organization')}>العودة للمخطط</button>}{!balance&&canCreate(key)&&<button className={primary} onClick={()=>setDialog({type:'record',key,seed:key==='orgUnits'?{detail:'قسم'}:undefined})}><Icon name="plus" size={18}/>{meta.action}</button>}{key==='attendance'&&clockable&&<button className={primary} onClick={clock}><Icon name="clock" size={18}/>{ownAttendance?.status==='بانتظار الانصراف'?'تسجيل الانصراف':'تسجيل الحضور'}</button>}</div>}/>
          {page==='jobs'&&<div role="group" aria-label="أقسام التوظيف" className="flex flex-wrap gap-2">{[['jobs','الشواغر'],['candidates','المرشحون وطلبات التوظيف']].map(([k,s])=><button className={jobTab===k?primary:secondary} aria-pressed={jobTab===k} key={k} onClick={()=>{setJobTab(k);reset()}}>{s}</button>)}</div>}
          {page==='leave'&&<div role="group" aria-label="أقسام الإجازات" className="flex flex-wrap gap-2">{[['requests','طلبات الإجازة'],['balance','أرصدة الإجازات']].map(([k,s])=><button className={leaveTab===k?primary:secondary} aria-pressed={leaveTab===k} key={k} onClick={()=>{setLeaveTab(k);reset()}}>{s}</button>)}</div>}
          {['needs','offers','orgUnits'].includes(key)&&<div role="group" aria-label="العروض الفرعية" className="flex flex-wrap gap-2">{(key==='needs'?[['all','كل الطلبات'],['inbox','صندوق الموافقات']]:key==='offers'?[['all','عروض العمل'],['hiring','إجراءات التعيين']]:[['all','كل العناصر'],['إدارة','الإدارات'],['قسم','الأقسام'],['مسمى وظيفي','المسميات الوظيفية']]).map(([k,s])=><button className={caseTab===k?primary:secondary} aria-pressed={caseTab===k} key={k} onClick={()=>{setCaseTab(k);reset()}}>{s}</button>)}</div>}
          {!balance&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{meta.statuses.map(s=><button key={s} aria-pressed={status===s} onClick={()=>setStatus(status===s?'':s)} className={`${panel} p-4 text-start hover:border-brand ${status===s?'border-brand':''}`}><Badge status={s}/><strong className="mt-2 block text-2xl">{scopedRecords[key].filter(x=>x.status===s).length}</strong></button>)}</div>}
          <Filters {...{query,setQuery,dept,setDept,status,setStatus,orgNames}} statuses={balance?['نشط','غير نشط']:meta.statuses}/>
          {key==='attendance'&&<div className="flex flex-wrap items-center gap-3"><Label name="تصفية حسب يوم الدوام"><input type="date" className={field} value={dateFilter} onChange={e=>setDateFilter(e.target.value)}/></Label><button className={`${secondary} self-end`} onClick={()=>setDateFilter(isoDay())}>اليوم</button>{dateFilter&&<button className={`${secondary} self-end`} onClick={()=>setDateFilter('')}>كل الأيام</button>}</div>}
          {balance?<Table key={`balance/${query}/${dept}/${status}`} headers={['الموظف','الإدارة','الرصيد السنوي','الحالة']} sortValues={visibleEmployees.map(e=>[e.name,e.dept,e.balance,e.status])} rows={visibleEmployees.map(e=>[e.name,e.dept,`${e.balance} يومًا`,<Badge status={e.status}/>])}/>:<Table key={`${key}/${query}/${dept}/${status}/${dateFilter}/${caseTab}`} headers={['السجل','الموظف / المسؤول','الإدارة','التاريخ','الحالة',...(key==='payroll'?['صافي المستحقات']:key==='attendance'?['أوقات الدوام']:key==='orgUnits'?['النوع']:[]),'الإجراء']} sortValues={visibleRecords.map(e=>[e.name,e.person,e.dept,e.day||e.date,e.status,...(key==='payroll'?[payrollNet(e.values)]:key==='attendance'||key==='orgUnits'?[e.detail||'']:[])])} rows={visibleRecords.map(e=>[<span><strong className="block">{e.name}</strong><bdi className="text-muted">{e.id.slice(0,20)}</bdi></span>,e.person||'—',e.dept,e.date,<Badge status={e.status}/>,...(key==='payroll'?[<bdi>{money(payrollNet(e.values))}</bdi>]:key==='attendance'||key==='orgUnits'?[e.detail||'—']:[]),<button className={secondary} onClick={()=>openRecord(key,e.id)}>التفاصيل</button>])}/>}
        </>})()}
        {page==='reports'&&<><Heading title="التقارير والإحصائيات" desc="اختر نوع التقرير والإدارة، ثم صدّر النتائج المعروضة." action={<button className={primary} onClick={()=>{const rows=[reportHeaders,...reportRows];download(`iomsto-${reportType}.csv`,new Blob(['\ufeff'+rows.map(r=>r.map(c=>{const t=String(c);return `"${(/^[=+@-]/.test(t)?"'"+t:t).replaceAll('"','""')}"`}).join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));setToast('تم تصدير التقرير.')}}><Icon name="download" size={18}/>تصدير CSV</button>}/><div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}><Label name="نوع التقرير"><select className={field} value={reportType} onChange={e=>setReportType(e.target.value)}><option value="workforce">القوى العاملة والدوام</option><option value="recruitment">مسار التوظيف</option><option value="development">الأداء والتطوير والمزايا</option></select></Label><Label name="الإدارة"><select className={field} value={dept} onChange={e=>setDept(e.target.value)}><option value="">جميع الإدارات</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label>{reportType==='workforce'&&<Label name="فترة مخطط النمو"><select className={field} value={period} onChange={e=>setPeriod(e.target.value)}><option>آخر ٦ أشهر</option><option>آخر ٣ أشهر</option></select></Label>}</div>{reportType==='workforce'&&<Charts employees={scopedEmployees.filter(e=>!dept||e.dept===dept)} attendance={todayAttendance.filter(e=>!dept||e.dept===dept)} period={period}/>}<Table key={`${reportType}/${dept}`} headers={reportHeaders} sortValues={reportRows} rows={reportRows}/></>}
        {page==='system'&&<section className={`${panel} p-5`}><h2 className="text-xl font-bold">معاينة حالات الواجهة</h2><p className="mb-3 text-muted">جرّب الحالات دون تغيير بيانات مساحة العمل.</p><div className="mb-4 flex flex-wrap gap-2">{[['normal','بيانات متاحة'],['loading','تحميل ثم خطأ'],['empty','بيانات فارغة'],['success','رسالة نجاح']].map(([k,v])=><button className={demo===k?primary:secondary} aria-pressed={demo===k} key={k} onClick={()=>simulate(k)}>{v}</button>)}</div>{demo==='normal'?<Table headers={['الموظف','الحالة']} rows={scopedEmployees.slice(0,3).map(e=>[e.name,<Badge status={e.status}/>])}/>:demo==='empty'?<Table headers={['الموظف','الحالة']} rows={[]}/>:demo==='loading'||demo==='retry'?<div role="status" aria-busy="true" className="rounded-xl bg-canvas p-4"><p className="font-bold">جارٍ تحميل السجلات…</p><div aria-hidden="true" className="mt-3 h-3 w-1/2 animate-pulse rounded bg-line"/></div>:demo==='error'?<section className="rounded-xl bg-[#fcebed] p-4 text-[#9d3146]"><p role="alert" className="mb-2 font-bold">تعذر تحميل السجلات في هذه المحاكاة.</p><button className={secondary} onClick={()=>simulate('retry')}>إعادة المحاولة</button></section>:<p role="status" className="rounded-xl bg-[#e6f7ef] p-4 font-bold text-[#126447]">تم حفظ التغييرات بنجاح.</p>}</section>}
        {page==='system'&&<><Heading title="دليل المكونات" desc="نظام التصميم الموحّد لواجهات IOMSTO."/><section className={`${panel} space-y-4 p-5`}><h2 className="text-xl font-bold">الألوان والطباعة</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['الكحلي','#111E33'],['الأخضر البترولي','#08766B'],['الخلفية','#F4F7FB'],['الأبيض','#FFFFFF']].map(([label,color])=><div key={color} className="overflow-hidden rounded-xl border border-line"><div className="h-16" style={{background:color}}/><div className="p-3 font-semibold">{label}<bdi className="block text-muted">{color}</bdi></div></div>)}</div><p className="text-[27px] font-bold">عنوان الصفحة · IBM Plex Sans Arabic</p><p className="text-muted">النص التوضيحي وعناوين الحقول والجداول</p></section><section className={`${panel} space-y-4 p-5`}><h2 className="text-xl font-bold">الأزرار والحالات والحقول</h2><div className="flex flex-wrap items-center gap-2"><button className={primary} onClick={()=>setToast('تم تفعيل الزر الأساسي.')}>إجراء أساسي</button><button className={secondary} onClick={()=>setToast('تم تفعيل الزر الثانوي.')}>إجراء ثانوي</button>{['معتمد','قيد المراجعة','مرفوض','مفتوح'].map(s=><Badge key={s} status={s}/>)}</div><Label name="حقل نصي"><input className={`${field} max-w-xs`} placeholder="مثال على إدخال البيانات"/></Label></section><Table headers={['الموظف','الإدارة','الحالة']} rows={employees.slice(0,3).map(e=>[e.name,e.dept,<Badge status={e.status}/>])}/></>}
      </main>
    </div>
    {toast&&<div role="status" className="fixed bottom-4 end-4 z-40 flex max-w-[90vw] items-center gap-2 rounded-xl bg-night px-4 py-3 text-white shadow-xl"><Icon name="checkcircle" size={19}/>{toast}</div>}
    {dialog?.type==='employee'&&<Modal title={dialog.offer?'استكمال التعيين · إنشاء ملف موظف':dialog.employee?'تعديل بيانات الموظف':'إضافة موظف جديد'} close={close}><EmployeeForm employee={dialog.employee} employees={employees} orgNames={orgNames} hiringRequisitions={hiringRequisitions} hiringRequests={hiringRequests} save={(e,meta)=>saveEmployee(e,dialog.offer,meta)} close={close}/></Modal>}
    {dialog?.type==='record'&&(()=>{const k=dialog.key;const edit=!record?canCreate(k):requestKinds.includes(k)?record.status==='معاد للتعديل'&&(hr||lead||record.person===self.name):k==='orgUnits'?manager:k==='payroll'?hr&&(manager||!['معتمد','مصروف'].includes(record.status))&&record.status!=='مصروف':k==='offboarding'?hr&&record.status!=='مكتمل':k==='offers'?hr&&record.status==='بانتظار الرد':hr||lead&&k==='performance';return <Modal key={`${k}/${dialog.id}`} title={record?`تفاصيل السجل · ${record.id}`:modules[k].action} close={close}>{dialog.id&&!record?<p role="alert" className="rounded-lg bg-[#fcebed] p-3 text-[#9d3146]">هذا السجل غير متاح أو لا تملك صلاحية عرضه.</p>:<RecordForm kind={k} entry={record} seed={dialog.seed} employees={scopedEmployees} orgNames={orgNames} records={scopedRecords} role={role} edit={edit} decisions={record?decisionsFor(k,record):[]} decide={(status,note)=>{if(record)void saveRecord(k,{...record,status},note||'تسجيل القرار')}} remove={record&&allowedDelete(k,record)?()=>setDialog({type:'delete',key:k,id:record.id,name:record.name}):undefined} links={record?recordLinks(k,record):[]} save={v=>saveRecord(k,v)}/>}</Modal>})()}
    {dialog?.type==='delete'&&<Modal title="تأكيد الحذف" close={close}><div className="space-y-4"><p>سيُحذف <strong>{dialog.name}</strong> من هذه الجلسة. لا يمكن التراجع عن هذا الإجراء.</p><div className="flex flex-wrap gap-2"><button className={secondary} onClick={close} autoFocus>إلغاء</button><button className={`${primary} bg-[#9d3146] hover:bg-[#7f2236]`} onClick={()=>{const {key,id}=dialog;if(key==='employees'){const e=employees.find(x=>x.id===id);if(!e||!allowedEmployeeDelete(e))return;setEmployees(prev=>prev.filter(x=>x.id!==id))}else{const e=records[key].find(x=>x.id===id);if(!e||!allowedDelete(key,e))return;setRecords(prev=>({...prev,[key]:prev[key].filter(x=>x.id!==id)}))}close();setToast('تم حذف السجل.')}}>حذف نهائي</button></div></div></Modal>}
    {dialog?.type==='search'&&<Modal title="بحث في النظام" close={close}><input autoFocus className={field} aria-label="البحث الشامل" placeholder="اسم شاشة أو موظف أو رقم وظيفي" value={search} onChange={e=>setSearch(e.target.value)}/><div className="mt-4 grid gap-2">{searchPages.map(([k,v])=><button key={k} onClick={()=>go(k)} className={`${secondary} justify-between`}>{v}<Icon name="arrow" size={16}/></button>)}{searchEmployees.map(e=><button key={e.id} onClick={()=>showProfile(e.id)} className={`${secondary} justify-between`}>{e.name}<bdi>{e.id}</bdi></button>)}{!searchPages.length&&!searchEmployees.length&&<p className="text-muted">لا توجد نتائج مطابقة.</p>}</div></Modal>}
    {dialog?.type==='notifications'&&<Modal title="الإشعارات والطلبات المعلّقة" close={close}><div className="grid gap-2">{pending.map(({k,e})=><button key={e.id} className={`${secondary} justify-between text-start`} onClick={()=>openRecord(k,e.id)}><span>{e.name} · {e.person}</span><Badge status={e.status}/></button>)}{!pending.length&&<p className="text-muted">لا توجد إشعارات جديدة.</p>}</div></Modal>}
  </div>
}
