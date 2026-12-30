import { useState } from 'react'
import { Icon, field, panel, secondary } from '@/shared/components/hr-ui.tsx'
import type { Employee, Entry } from '@/domain/hr/types.ts'

export function HeroArt() {
  const rings = Array.from({length:11},(_,i)=>i)
  return <svg aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 h-full w-[45%] min-w-55 opacity-75" viewBox="0 0 470 160" preserveAspectRatio="xMinYMid slice" fill="none">
    <defs><pattern id="hero-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#8aaec7" strokeOpacity=".15"/></pattern><radialGradient id="hero-glow"><stop stopColor="#4d7795" stopOpacity=".42"/><stop offset="1" stopColor="#4d7795" stopOpacity="0"/></radialGradient><linearGradient id="hero-fade"><stop stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient><mask id="hero-mask"><rect width="470" height="160" fill="url(#hero-fade)"/></mask></defs>
    <g mask="url(#hero-mask)"><rect width="470" height="160" fill="url(#hero-grid)"/><ellipse cx="151" cy="80" rx="175" ry="110" fill="url(#hero-glow)"/>
    <g transform="translate(150 80) rotate(-23)"><circle r="66" stroke="#7b9db7" strokeOpacity=".65"/><circle r="87" stroke="#7b9db7" strokeOpacity=".4" strokeDasharray="3 5"/><circle r="104" stroke="#7b9db7" strokeOpacity=".3"/>
    {rings.map(i=><ellipse key={i} rx={5+i*6.1} ry="66" transform={`rotate(${i*16})`} stroke="#7392ae" strokeOpacity=".35"/>)}
    <path d="M-130 0H135M0-120v240" stroke="#a7bfd2" strokeOpacity=".45" strokeDasharray="4 5"/><circle cx="-87" r="4" fill="#bdd3e1"/><circle cy="-104" r="3.5" fill="#bdd3e1"/><circle cx="104" r="3" fill="#bdd3e1"/></g>
    <path d="M38 43h12m-6-6v12m240 61h12m-6-6v12m-24-90h10m-5-5v10" stroke="#c2d4e2"/><circle cx="57" cy="118" r="2" fill="#d2e0e9"/><circle cx="265" cy="58" r="2.5" fill="#d2e0e9"/></g>
  </svg>
}

const arMonth = (d:Date) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{month:'short'}).format(d)
const present = (entry:Entry) => ['حاضر','متأخر','بانتظار الانصراف'].includes(entry.status)
const attendanceRate = (entries:Entry[]) => entries.length ? `${(100*entries.filter(present).length/entries.length).toFixed(1)}%` : '—'

export function Charts({employees,attendance,period,growth}:{employees:Employee[];attendance:Entry[];period:string;growth?:Array<{month:string;newEmployees:number;totalEmployees:number}>}) {
  const [point,setPoint] = useState<number|null>(null)
  const now = new Date()
  const active=employees.filter(e=>e.status==='نشط').length
  const months = period==='آخر ٣ أشهر'?3:6
  const calculatedSeries = Array.from({length:months},(_,i)=>{
    const end = new Date(now.getFullYear(),now.getMonth()-months+2+i,0)
    const cutoff = `${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,'0')}-${String(end.getDate()).padStart(2,'0')}`
    return { n:employees.filter(employee=>employee.status==='نشط'&&employee.date<=cutoff).length, label:arMonth(end) }
  })
  const series = growth?.length ? growth.slice(-months).map(point=>{
    const [year,month]=point.month.split('-').map(Number)
    return { n:point.totalEmployees, label:arMonth(new Date(year,month-1,1)) }
  }) : calculatedSeries
  const max=Math.max(4,Math.ceil(active/4)*4)
  const pts=series.map((v,i)=>[47+i*(550/(series.length-1)),152-v.n/max*134])
  const curve=pts.reduce((p,[x,y],i)=>i===0?`M${x},${y}`:`${p} C${(x+pts[i-1][0])/2},${pts[i-1][1]} ${(x+pts[i-1][0])/2},${y} ${x},${y}`,'')
  const attendanceStates=['حاضر','متأخر','غائب','بانتظار الانصراف','لم يسجّل بعد']
  const counts = attendanceStates.map(s=>attendance.filter(a=>a.status===s).length)
  const total = counts.reduce((a,b)=>a+b,0)
  const perc = counts.map(n=> total? n/total*100:0)
  const colors=['#376f96','#a36d0c','#b64255','#347b55','#738697']
  let offset=0
  return <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
    <section className={`${panel} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold">نمو عدد الموظفين</h2><p className="mt-1 text-muted">توزيع الموظفين النشطين حاليًا حسب تواريخ المباشرة</p></div><div className="flex h-9 items-center gap-2 rounded-lg bg-success-soft px-3 font-semibold text-success"><Icon name="trend" size={16}/><bdi>{series.at(-1)!.n-series[0].n > 0 ? '+' : ''}{series.at(-1)!.n-series[0].n}</bdi> موظف</div></div>
      <div className="relative mt-3">
        <svg role="img" aria-label={`تراكم المباشرات من ${series[0].n} إلى ${series.at(-1)!.n}`} className="block h-auto w-full" viewBox="0 0 630 185">
          <defs><linearGradient id="chart-fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#376f96" stopOpacity=".24"/><stop offset="1" stopColor="#376f96" stopOpacity=".015"/></linearGradient></defs>
          {[0,1,2,3,4].map(i=><g key={i}><path d={`M47 ${18+i*33.5}H608`} stroke="#dce5ec" strokeDasharray={i===4?'0':'4 4'}/><text x="32" y={22+i*33.5} textAnchor="end" fill="#586b7d" fontSize="13">{Math.round(max*(1-i/4))}</text></g>)}
          <path d={`${curve} L597,152 H47 Z`} fill="url(#chart-fill)"/><path d={curve} stroke="#245a80" strokeWidth="3" fill="none"/>
          {pts.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={point===i?6:4} fill="white" stroke="#245a80" strokeWidth="2.5"/><text x={x} y="176" textAnchor="middle" fill="#586b7d" fontSize="13">{series[i].label}</text>{point===i&&<g><rect x={x-19} y={y-30} width="38" height="21" rx="5" fill="#17344f"/><text x={x} y={y-15} textAnchor="middle" fill="white" fontSize="13">{series[i].n}</text></g>}</g>)}
        </svg>
        <div className="absolute inset-x-[3%] inset-y-0 flex justify-between" dir="ltr">{series.map((v,i)=><button key={i} className="w-11 rounded text-transparent" aria-label={`${v.label}: ${v.n} موظف`} aria-pressed={point===i} onMouseEnter={()=>setPoint(i)} onMouseLeave={()=>setPoint(null)} onFocus={()=>setPoint(i)} onBlur={()=>setPoint(null)} onClick={()=>setPoint(point===i?null:i)}/>)}</div>
      </div>
    </section>
    <section className={`${panel} p-5`}>
      <div><h2 className="text-lg font-bold">الحضور اليوم</h2><p className="mt-1 text-muted">توزيع حالات الدوام المسجّلة</p></div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-5 sm:gap-6">
        <div className="relative size-[146px] shrink-0"><svg aria-hidden="true" viewBox="0 0 144 144" className="size-full -rotate-90"><circle cx="72" cy="72" r="59" fill="none" stroke="#e0e8ed" strokeWidth="12"/>{perc.map((p,i)=>{const start=offset;offset+=p;return p>0&&<circle key={i} cx="72" cy="72" r="59" pathLength="100" fill="none" stroke={colors[i]} strokeWidth="12" strokeDasharray={`${Math.max(.5,p-1.4)} ${100-Math.max(.5,p-1.4)}`} strokeDashoffset={-start}/>})}</svg><div className="absolute inset-0 grid content-center justify-items-center"><strong dir="ltr" className="text-[27px] font-bold leading-none">{attendanceRate(attendance)}</strong><span className="mt-2 text-muted">نسبة الحضور</span></div></div>
        <div className="min-w-29 grow space-y-2.5">{attendanceStates.map((s,i)=>(i<3||counts[i]>0)&&<div key={s} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-full" style={{background:colors[i]}}/>{s}</span><strong>{counts[i]}</strong></div>)}</div>
      </div>
    </section>
  </div>
}

export default function Dashboard({employees,records,go,dateLabel}:{employees:Employee[];records:Record<string,Entry[]>;go:(key:string)=>void;dateLabel:string}) {
  const [period,setPeriod]=useState('آخر ٦ أشهر')
  const [department,setDepartment]=useState('')
  const departments=[...new Set([...employees,...records.attendance,...records.jobs,...records.leave].map(item=>item.dept).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'))
  const selection=(department&&departments.includes(department))?department:''
  const inScope=(item:{dept:string})=>!selection||item.dept===selection
  const staff=employees.filter(inScope)
  const attendance=records.attendance.filter(inScope)
  const vacancies=records.jobs.filter(item=>item.status==='مفتوح'&&inScope(item))
  const leaves=records.leave.filter(item=>item.status==='معتمد'&&inScope(item))
  const departmentRows=departments.filter(dept=>!selection||dept===selection).map(dept=>({
    dept,
    staff:staff.filter(item=>item.dept===dept).length,
    present:attendance.filter(item=>item.dept===dept&&present(item)).length,
    rate:attendanceRate(attendance.filter(item=>item.dept===dept)),
    vacancy:vacancies.filter(item=>item.dept===dept).length,
    leave:leaves.filter(item=>item.dept===dept).length,
  })).sort((a,b)=>b.staff-a.staff)
  const summary = [
    {label:'إجمالي الموظفين',n:staff.length,icon:'users',tone:'bg-wash text-brand',note:`${staff.filter(e=>e.status==='نشط').length} موظف نشط`},
    {label:'الحضور اليوم',n:attendanceRate(attendance),icon:'clock',tone:'bg-info-soft text-info',note:attendance.length?`${attendance.filter(present).length} من ${attendance.length} سجل دوام`:'لا توجد سجلات دوام اليوم'},
    {label:'الشواغر المفتوحة',n:vacancies.length,icon:'briefcase',tone:'bg-warning-soft text-warning',note:'الوظائف المتاحة حاليًا'},
    {label:'الإجازات المعتمدة',n:leaves.length,icon:'calendar',tone:'bg-success-soft text-success',note:'إجمالي الطلبات المعتمدة'},
  ]
  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-night px-5 py-5 text-white sm:px-6">
      <div><p className="flex items-center gap-2 font-medium text-[#c6d8e5]"><Icon name="calendar" size={16}/>{dateLabel}</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">تقارير الموارد البشرية</h1><p className="mt-1 text-[#d8e4ec]">ملخص القوى العاملة والحضور والتوظيف والإجازات.</p></div>
      <button className={`${secondary} focus-visible:outline-[#c6d8e5]`} onClick={()=>go('reports')}><Icon name="chart" size={18}/> التقارير التفصيلية <Icon name="arrow" size={16}/></button>
    </header>
    <div className={`${panel} flex flex-wrap items-end justify-between gap-3 px-4 py-3`}>
      <div className="grow"><h2 className="text-lg font-bold">المؤشرات الرئيسية</h2><p className="text-muted">الحضور لليوم، وبقية المؤشرات بحسب إجماليات الإدارة المختارة.</p></div>
      <label className="grid w-full gap-1 font-semibold sm:w-54">الإدارة<select className={field} value={selection} onChange={e=>setDepartment(e.target.value)}><option value="">جميع الإدارات</option>{departments.map(dept=><option key={dept}>{dept}</option>)}</select></label>
    </div>
    <section aria-label="المؤشرات الرئيسية" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {summary.map(m=><article key={m.label} className={`${panel} p-4`}><span className={`grid size-10 place-items-center rounded-xl ${m.tone}`}><Icon name={m.icon} size={20}/></span><h3 className="mt-2.5 font-semibold text-muted">{m.label}</h3><strong dir="ltr" className="mt-0.5 block w-fit text-[28px] leading-tight font-bold tabular-nums">{m.n}</strong><p className="mt-1 text-muted">{m.note}</p></article>)}
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">المخططات</h2><label className={secondary}><Icon name="calendar" size={17}/><select aria-label="فترة مخطط الموظفين" value={period} onChange={e=>setPeriod(e.target.value)} className="min-h-11 bg-transparent"><option>آخر ٦ أشهر</option><option>آخر ٣ أشهر</option></select></label></div>
    <Charts key={`${selection}/${period}`} employees={staff} attendance={attendance} period={period}/>
    <section className={`${panel} overflow-hidden`} aria-labelledby="department-report">
      <div className="px-4 py-4 sm:px-5"><h2 id="department-report" className="text-lg font-bold">مقارنة الإدارات</h2><p className="mt-1 text-muted">{selection||'جميع الإدارات'} · مرتبة حسب عدد الموظفين</p></div>
      {departmentRows.length?<div className="overflow-x-auto" tabIndex={0} role="region" aria-label="جدول مقارنة الإدارات">
        <table className="w-full min-w-[580px] text-start">
          <thead className="bg-canvas text-muted"><tr>{['الإدارة','الموظفون','حضر اليوم','نسبة الحضور','الشواغر','الإجازات المعتمدة'].map(label=><th key={label} scope="col" className="px-4 py-3 text-start font-semibold">{label}</th>)}</tr></thead>
          <tbody>{departmentRows.map(row=><tr key={row.dept} className="border-t border-line"><th scope="row" className="px-4 py-3 text-start font-semibold">{row.dept}</th>{[row.staff,row.present,row.rate,row.vacancy,row.leave].map((value,i)=><td className="px-4 py-3 tabular-nums" key={i}><bdi>{value}</bdi></td>)}</tr>)}</tbody>
        </table>
      </div>:<p className="border-t border-line px-5 py-6 text-muted">لا توجد بيانات للإدارات.</p>}
    </section>
  </div>
}
