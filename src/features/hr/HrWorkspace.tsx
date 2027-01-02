import { useState, type FormEvent } from 'react'
import { Charts } from '@/features/dashboard/Dashboard.tsx'
import { Modal, Label, Table, Filters, Timeline } from '@/shared/components/hr-components.tsx'
import { dateAt, isoDay, shortDate, type Employee, type Entry } from '@/domain/hr/types.ts'
import { modules, requestKinds, formFields } from '@/shared/config/ui.ts'
import { payrollNet } from '@/domain/hr/payroll.ts'
import { Avatar, Badge, Heading, Icon, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { isEmployeeResource } from '@/domain/hr/employees.ts'
import Payroll from '@/features/hr/Payroll.tsx'

const leaveDays=(entry:Entry)=> entry.values?.start&&entry.values.end?Math.round((Date.parse(entry.values.end)-Date.parse(entry.values.start))/86400000)+1:0
const money=(n:number)=>new Intl.NumberFormat('ar-SA',{style:'currency',currency:'SAR'}).format(n)
function download(name:string,blob:Blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}

function RecordForm({kind,entry,defaults,employees,orgNames,records,edit,decisions,decide,remove,links,save}:{kind:string;entry?:Entry;defaults?:Partial<Entry>;employees:Employee[];orgNames:string[];records:Record<string,Entry[]>;edit:boolean;decisions:[string,string][];decide:(status:string,note:string)=>string|void;remove?:()=>void;links:[string,()=>void][];save:(val:Entry)=>string|void}) {
  const meta=modules[kind]
  const request=requestKinds.includes(kind as typeof requestKinds[number])
  const [draft,setDraft]=useState<Entry>(entry||{id:'',name:kind==='attendance'?'سجل الدوام':'',person:'',dept:'',status:meta.statuses[0],date:dateAt(),day:isoDay(),detail:'',...defaults})
  const [file,setFile]=useState<File|null>(null)
  const [error,setError]=useState('')
  const [tab,setTab]=useState('details')
  const [decision,setDecision]=useState('')
  const [note,setNote]=useState('')
  const vals=draft.values||{}
  const setVal=(key:string,value:string)=>setDraft({...draft,values:{...vals,[key]:value}})
  const canEditStatus=edit&&!request&&kind!=='offers'
  function send(e:FormEvent){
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
    setError(save({...draft,dept:kind==='orgUnits'&&draft.detail==='إدارة'?draft.name.trim():draft.dept,detail,versions:file?[...baseVersions,file]:entry?.versions})||'')
  }
  const people=!['jobs','candidates','interviews','offers'].includes(kind)
  const linkKind=kind==='candidates'?'jobs':kind==='interviews'||kind==='offers'?'candidates':''
  return <div className="space-y-4">
    {entry&&<><div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-4"><div><h3 className="text-lg font-bold">{entry.name}</h3><p className="text-muted">{entry.person} · {entry.dept}</p></div><Badge status={entry.status}/></div><div role="group" aria-label="أقسام السجل" className="flex flex-wrap gap-2">{[['details','التفاصيل'],['history','سجل الإجراءات'],...(decisions.length?[['action','القرارات']]:[])].map(([k,label])=><button key={k} aria-pressed={tab===k} className={tab===k?primary:secondary} onClick={()=>{setTab(k);setError('')}}>{label}</button>)}</div></>}
  {tab==='details'&&<form noValidate onSubmit={send} className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <Label name={`${meta.field} *`}><input className={field} required readOnly={!edit} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></Label>
      <Label name={kind==='jobs'||kind==='orgUnits'?'المسؤول':people?'الموظف / مقدم الطلب *':'المرشح *'}>{edit&&people?<select className={field} disabled={request&&!!entry} value={draft.employeeId||employees.find(item=>item.name===draft.person)?.id||''} onChange={e=>{const person=employees.find(item=>item.id===e.target.value);setDraft({...draft,employeeId:isEmployeeResource(kind)?person?.id:undefined,person:person?.name||'',dept:kind==='orgUnits'?draft.dept:person?.dept||draft.dept})}}><option value="">اختر الموظف</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name} · {e.id}</option>)}</select>:<input className={field} readOnly={!edit} value={draft.person} onChange={e=>setDraft({...draft,person:e.target.value})}/>}</Label>
      <Label name="الإدارة"><select className={field} disabled={!edit||kind==='orgUnits'&&draft.detail==='إدارة'} value={draft.dept} onChange={e=>setDraft({...draft,dept:e.target.value})}><option value="">اختر الإدارة</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label>
      <Label name="تاريخ السجل"><input className={field} type={draft.day?'date':'text'} readOnly={!edit} value={draft.day||draft.date} onChange={e=>setDraft({...draft,day:e.target.value,date:e.target.value?shortDate(new Date(`${e.target.value}T12:00:00`)):draft.date})}/></Label>
      {canEditStatus&&<Label name="الحالة"><select className={field} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{meta.statuses.map(s=><option key={s}>{s}</option>)}</select></Label>}
      {kind==='orgUnits'?<Label name="النوع"><select className={field} disabled={!edit} value={draft.detail||'قسم'} onChange={e=>setDraft({...draft,detail:e.target.value})}>{['إدارة','قسم','مسمى وظيفي'].map(s=><option key={s}>{s}</option>)}</select></Label>:<Label name="ملاحظات"><textarea className={`${field} py-2`} readOnly={!edit} value={draft.detail||''} onChange={e=>setDraft({...draft,detail:e.target.value})}/></Label>}
      {linkKind&&<Label name={kind==='candidates'?'الشاغر المرتبط':'طلب التوظيف المرتبط'}><select className={field} disabled={!edit} value={draft.link||''} onChange={e=>{const link=records[linkKind].find(r=>r.id===e.target.value);setDraft({...draft,link:link?.id,dept:link?.dept||draft.dept,person:kind==='candidates'?draft.person:link?.person||draft.person,name:kind==='candidates'&&link?link.name:draft.name})}}><option value="">بدون ارتباط</option>{records[linkKind].map(r=><option key={r.id} value={r.id}>{linkKind==='jobs'?r.name:`${r.person} · ${r.name}`}</option>)}</select></Label>}
      {(formFields[kind]||[]).map(([key,label,type,required])=><Label key={key} name={`${label}${required?' *':''}`}>{type==='textarea'?<textarea className={`${field} py-2`} readOnly={!edit} value={vals[key]||''} onChange={e=>setVal(key,e.target.value)}/>:type==='check'?<input type="checkbox" disabled={!edit} checked={vals[key]==='1'} className="size-6 accent-brand" onChange={e=>setVal(key,e.target.checked?'1':'0')}/>:<input type={type||'text'} min={type==='number'?0:undefined} className={field} readOnly={!edit} value={vals[key]||''} onChange={e=>setVal(key,e.target.value)}/>}</Label>)}
    </div>
    {kind==='leave'&&leaveDays(draft)>0&&<p className="rounded-lg bg-canvas p-3">مدة الطلب: <strong>{leaveDays(draft)} يومًا</strong></p>}
    {kind==='payroll'&&<p className="rounded-lg bg-canvas p-3">صافي المستحقات: <strong><bdi>{money(payrollNet(vals))}</bdi></strong></p>}
    {kind==='documents'&&edit&&<Label name={entry?'رفع إصدار جديد':'اختيار ملف *'}><input type="file" className={`${field} py-2 file:me-3 file:rounded file:border-0 file:bg-success-soft file:px-2 file:py-1 file:text-brand`} onChange={e=>setFile(e.target.files?.[0]||null)}/></Label>}
    {kind==='documents'&&entry&&<section><h3 className="mb-2 font-bold">إصدارات المستند</h3>{entry.id.startsWith('DOC-')&&<p className="text-muted">الإصدار 1 · سجل قادم من Backend دون ملف مرفق</p>}{entry.versions?.map((f,i)=><button key={i} type="button" className={`${secondary} mt-2 me-2`} onClick={()=>download(f.name,f)}><Icon name="download" size={16}/>{f.name}</button>)}</section>}
    {error&&<p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2">{edit&&<button className={primary}><Icon name="check" size={16}/>{request&&!entry?'إرسال الطلب':`حفظ ${entry?'التغييرات':'السجل'}`}</button>}{links.map(([label,action])=><button key={label} type="button" className={secondary} onClick={action}>{label}<Icon name="arrow" size={16}/></button>)}{remove&&<button type="button" className={`${secondary} text-danger`} onClick={remove}>حذف السجل</button>}</div>
  </form>}
  {tab==='history'&&entry&&<section className="rounded-xl bg-canvas p-4"><h3 className="mb-3 font-bold">السجل الزمني للإجراءات</h3><Timeline events={entry.history||[{title:'إنشاء السجل',date:entry.date},{title:`الحالة الحالية: ${entry.status}`,date:entry.date}]}/></section>}
  {tab==='action'&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();if(!decision){setError('اختر القرار أولًا.');return}if(['مرفوض','معاد للتعديل','ملغى'].includes(decision)&&!note.trim()){setError('اكتب سبب القرار قبل التأكيد.');return}setError(decide(decision,note.trim())||'')}}><Label name="القرار"><select className={field} value={decision} onChange={e=>{setDecision(e.target.value);setError('')}}><option value="">اختر القرار</option>{decisions.map(([s,l])=><option value={s} key={s}>{l}</option>)}</select></Label><Label name="سبب القرار / ملاحظات"><textarea className={`${field} py-2`} value={note} onChange={e=>setNote(e.target.value)}/></Label>{error&&<p role="alert" className="rounded-lg bg-danger-soft p-3 text-danger">{error}</p>}<button className={primary}>تأكيد القرار</button></form>}
  </div>
}


export default function HrWorkspace({page,recordId,employees:scopedEmployees,records:scopedRecords,hires,navigate,openDepartment,notify}:{page:string;recordId?:string;employees:Employee[];records:Record<string,Entry[]>;hires:string[];navigate:(page:string,id?:string)=>void;openDepartment:(dept:string)=>void;notify:(msg:string)=>void}){
  const [query,setQuery]=useState(''),[dept,setDept]=useState(''),[status,setStatus]=useState('')
  const [leaveTab,setLeaveTab]=useState('requests'),[caseTab,setCaseTab]=useState('all')
  const [period,setPeriod]=useState('آخر ٦ أشهر'),[reportType,setReportType]=useState('workforce')
  const [orgDept,setOrgDept]=useState<string|null>(null),[dateFilter,setDateFilter]=useState('')
  const orgNames=[...new Set([...scopedRecords.orgUnits.filter(x=>x.detail==='إدارة').map(x=>x.name),...scopedEmployees.map(e=>e.dept)])]
  const go=(key:string)=>navigate(key)
  const openRecord=(key:string,id:string)=>navigate(key,id)
  const reset=()=>{setQuery('');setDept('');setStatus('');setDateFilter('')}
  const match=(key:string,d:string,s:string)=> (!query.trim()||key.toLowerCase().includes(query.trim().toLowerCase()))&&(!dept||dept===d)&&(!status||status===s)
  const todayAttendance=scopedRecords.attendance.filter(e=>e.day===isoDay()&&scopedEmployees.some(x=>x.status==='نشط'&&x.id===e.employeeId))
  const record=recordId?scopedRecords[page]?.find(r=>r.id===recordId):undefined
  const links:[string,()=>void][]=[]
  const relatedKey=page==='candidates'?'jobs':['interviews','offers'].includes(page)?'candidates':''
  if(relatedKey&&record?.link){const id=record.link;links.push(['فتح السجل المرتبط',()=>openRecord(relatedKey,id)])}
  if(page==='jobs'&&record)for(const candidate of scopedRecords.candidates.filter(r=>r.link===record.id))links.push([`عرض المرشح: ${candidate.person}`,()=>openRecord('candidates',candidate.id)])
  if(page==='candidates'&&record)for(const key of ['interviews','offers'])for(const item of scopedRecords[key].filter(r=>r.link===record.id))links.push([item.name,()=>openRecord(key,item.id)])
  if(page==='offers')links.push(['فتح دورة طلبات التوظيف',()=>go('requests')])
  const setToast=notify
  const reportHeaders=reportType==='recruitment'?['الإدارة','الشواغر المفتوحة','طلبات التوظيف','المقابلات المكتملة','التعيينات']:reportType==='development'?['الإدارة','التقييمات المكتملة','التدريبات المكتملة','المزايا السارية']:['الإدارة','إجمالي الموظفين','حاضر اليوم','إجازات معتمدة']
  const reportRows=orgNames.filter(d=>!dept||d===dept).map(d=>{
    const n=(k:string,s?:string)=>scopedRecords[k].filter(e=>e.dept===d&&(!s||e.status===s)).length
    return reportType==='recruitment'?[d,n('jobs','مفتوح'),n('candidates'),n('interviews','مكتمل'),hires.filter(dept=>dept===d).length]:reportType==='development'?[d,n('performance','مكتمل'),n('training','مكتمل'),n('benefits','ساري')]:[d,scopedEmployees.filter(e=>e.dept===d).length,todayAttendance.filter(e=>e.dept===d&&['حاضر','متأخر','بانتظار الانصراف'].includes(e.status)).length,n('leave','معتمد')]
  })

  if (page === 'payroll') return <Payroll rows={scopedRecords.payroll} recordId={recordId} navigate={id=>navigate('payroll',id)}/>
  return <>
    {page!=='reports'&&<p className="rounded-lg border border-line bg-surface p-3 text-muted">هذه الوحدة تنتظر عقد API وصلاحيات Backend المؤكدة.</p>}
        {page==='organization'&&<><Heading title="الهيكل التنظيمي" desc="استعرض الإدارات والأقسام والمسميات الوظيفية." action={<button className={primary} onClick={()=>go('orgUnits')}><Icon name="tree" size={17}/>دليل الهيكل التنظيمي</button>}/><section className={`${panel} p-5`}><div className="mx-auto grid max-w-xs justify-items-center gap-2 rounded-xl bg-night p-4 text-white"><Icon name="tree"/><strong>IOMSTO · الإدارة التنفيذية</strong></div><div className="mx-auto h-6 w-px bg-line"/><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orgNames.map((d,i)=><button key={d} aria-pressed={orgDept===d} className={`${panel} flex items-center gap-3 p-4 text-start hover:border-brand ${orgDept===d?'border-brand':''}`} onClick={()=>setOrgDept(orgDept===d?null:d)}><Avatar name={d} i={i}/><span><strong className="block">{d}</strong><span className="text-muted">{scopedEmployees.filter(e=>e.dept===d).length} موظفًا</span></span></button>)}</div></section>{orgDept&&<section className={`${panel} p-5`}><h2 className="mb-3 text-lg font-bold">الأقسام والمسميات · {orgDept}</h2><div className="grid gap-3 sm:grid-cols-2">{scopedRecords.orgUnits.filter(e=>e.dept===orgDept&&e.detail!=='إدارة').map(e=><button key={e.id} onClick={()=>openRecord('orgUnits',e.id)} className="rounded-lg bg-canvas p-3 text-start hover:text-brand"><span className="text-muted">{e.detail}</span><strong className="block">{e.name}</strong></button>)}</div><button className={`${secondary} mt-4`} onClick={()=>openDepartment(orgDept)}>عرض موظفي الإدارة <Icon name="arrow" size={16}/></button></section>}</>}
        {modules[page]&&(()=>{const key=page;const meta=modules[key];const balance=page==='leave'&&leaveTab==='balance';const visibleRecords=scopedRecords[key].filter(e=>match(`${e.name} ${e.person} ${e.id} ${e.detail||''}`,e.dept,e.status)&&(!dateFilter||(e.day|| (e.date===dateAt()?isoDay():''))===dateFilter)&&(caseTab==='all'||caseTab==='hiring'&&['مقبول','تم التعيين'].includes(e.status)||caseTab===e.detail));const visibleEmployees=scopedEmployees.filter(e=>match(`${e.name} ${e.id}`,e.dept,e.status));return <>
          <Heading title={meta.title} desc={meta.desc} action={key==='orgUnits'&&<button className={secondary} onClick={()=>go('organization')}>العودة للمخطط</button>}/>
          {['jobs','candidates'].includes(page)&&<div role="group" aria-label="أقسام الاستقطاب" className="flex flex-wrap gap-2">{[['jobs','الشواغر'],['candidates','المرشحون']].map(([key,label])=><button className={page===key?primary:secondary} aria-pressed={page===key} key={key} onClick={()=>go(key)}>{label}</button>)}</div>}
          {page==='leave'&&<div role="group" aria-label="أقسام الإجازات" className="flex flex-wrap gap-2">{[['requests','طلبات الإجازة'],['balance','أرصدة الإجازات']].map(([k,s])=><button className={leaveTab===k?primary:secondary} aria-pressed={leaveTab===k} key={k} onClick={()=>{setLeaveTab(k);reset()}}>{s}</button>)}</div>}
          {['offers','orgUnits'].includes(key)&&<div role="group" aria-label="العروض الفرعية" className="flex flex-wrap gap-2">{(key==='offers'?[['all','عروض العمل'],['hiring','إجراءات التعيين']]:[['all','كل العناصر'],['إدارة','الإدارات'],['قسم','الأقسام'],['مسمى وظيفي','المسميات الوظيفية']]).map(([k,s])=><button className={caseTab===k?primary:secondary} aria-pressed={caseTab===k} key={k} onClick={()=>{setCaseTab(k);reset()}}>{s}</button>)}</div>}
          {!balance&&<div role="group" aria-label="تصفية سريعة بالحالة" className="flex flex-wrap gap-2">{meta.statuses.map(s=><button key={s} aria-pressed={status===s} onClick={()=>setStatus(status===s?'':s)} className={`${secondary} px-2.5 aria-pressed:border-brand aria-pressed:bg-wash`}><Badge status={s}/><strong className="min-w-4 tabular-nums">{scopedRecords[key].filter(x=>match(`${x.name} ${x.person} ${x.id} ${x.detail||''}`,x.dept,status)&&x.status===s&&(!dateFilter||(x.day||(x.date===dateAt()?isoDay():''))===dateFilter)&&(caseTab==='all'||caseTab==='hiring'&&['مقبول','تم التعيين'].includes(x.status)||caseTab===x.detail)).length}</strong></button>)}</div>}
          <Filters {...{query,setQuery,dept,setDept,status,setStatus,orgNames}} statuses={balance?['نشط','غير نشط']:meta.statuses}/>
          {(query||dept||status)&&<button className={secondary} onClick={reset}>مسح البحث والفلاتر</button>}
          {key==='attendance'&&<div className="flex flex-wrap items-center gap-3"><Label name="تصفية حسب يوم الدوام"><input type="date" className={field} value={dateFilter} onChange={e=>setDateFilter(e.target.value)}/></Label><button className={`${secondary} self-end`} onClick={()=>setDateFilter(isoDay())}>اليوم</button>{dateFilter&&<button className={`${secondary} self-end`} onClick={()=>setDateFilter('')}>كل الأيام</button>}</div>}
          {balance?<Table key={`balance/${query}/${dept}/${status}`} headers={['الموظف','الإدارة','الرصيد السنوي','الحالة']} sortValues={visibleEmployees.map(e=>[e.name,e.dept,e.balance,e.status])} rows={visibleEmployees.map(e=>[e.name,e.dept,`${e.balance} يومًا`,<Badge status={e.status}/>])}/>:<Table key={`${key}/${query}/${dept}/${status}/${dateFilter}/${caseTab}`} headers={['السجل','الموظف / المسؤول','الإدارة','التاريخ','الحالة',...(key==='payroll'?['صافي المستحقات']:key==='attendance'?['أوقات الدوام']:key==='orgUnits'?['النوع']:[]),'الإجراء']} sortValues={visibleRecords.map(e=>[e.name,e.person,e.dept,e.day||e.date,e.status,...(key==='payroll'?[payrollNet(e.values)]:key==='attendance'||key==='orgUnits'?[e.detail||'']:[])])} rows={visibleRecords.map(e=>[<span><strong className="block">{e.name}</strong><bdi className="text-muted">{e.id.slice(0,20)}</bdi></span>,e.person||'—',e.dept,e.date,<Badge status={e.status}/>,...(key==='payroll'?[<bdi>{money(payrollNet(e.values))}</bdi>]:key==='attendance'||key==='orgUnits'?[e.detail||'—']:[]),<button className={secondary} onClick={()=>openRecord(key,e.id)}>التفاصيل</button>])}/>}
        </>})()}
        {page==='reports'&&<><Heading title="التقارير والإحصائيات" desc="اختر نوع التقرير والإدارة، ثم صدّر النتائج المعروضة." action={<button className={primary} onClick={()=>{const rows=[reportHeaders,...reportRows];download(`iomsto-${reportType}.csv`,new Blob(['\ufeff'+rows.map(r=>r.map(c=>{const t=String(c);return `"${(/^[=+@-]/.test(t)?"'"+t:t).replaceAll('"','""')}"`}).join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));setToast('تم تصدير التقرير محليًا فقط؛ لم يتم حفظ أي تغيير على الخادم.')}}><Icon name="download" size={18}/>تصدير CSV</button>}/><div className={`${panel} grid gap-3 p-4 sm:grid-cols-3`}><Label name="نوع التقرير"><select className={field} value={reportType} onChange={e=>setReportType(e.target.value)}><option value="workforce">القوى العاملة والدوام</option><option value="recruitment">مسار التوظيف</option><option value="development">الأداء والتطوير والمزايا</option></select></Label><Label name="الإدارة"><select className={field} value={dept} onChange={e=>setDept(e.target.value)}><option value="">جميع الإدارات</option>{orgNames.map(d=><option key={d}>{d}</option>)}</select></Label>{reportType==='workforce'&&<Label name="فترة مخطط النمو"><select className={field} value={period} onChange={e=>setPeriod(e.target.value)}><option>آخر ٦ أشهر</option><option>آخر ٣ أشهر</option></select></Label>}</div>{reportType==='workforce'&&<Charts employees={scopedEmployees.filter(e=>!dept||e.dept===dept)} attendance={todayAttendance.filter(e=>!dept||e.dept===dept)} period={period}/>}<Table key={`${reportType}/${dept}`} headers={reportHeaders} sortValues={reportRows} rows={reportRows}/></>}

    {recordId&&<Modal key={`${page}/${recordId}`} title={record?`تفاصيل السجل · ${record.id}`:'السجل غير متاح'} close={()=>go(page)}>{record?<RecordForm kind={page} entry={record} employees={scopedEmployees} orgNames={orgNames} records={scopedRecords} edit={false} decisions={[]} decide={()=>undefined} links={links} save={()=>undefined}/>:<p role="alert">تعذّر العثور على السجل في جلسة المستخدم.</p>}</Modal>}
  </>
}
