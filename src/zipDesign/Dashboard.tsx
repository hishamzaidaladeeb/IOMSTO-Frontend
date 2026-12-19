import { useState } from 'react'
import { Avatar, Badge, Heading, Icon, panel, secondary } from './hr-ui'
import { shortDate, type Employee, type Entry } from './hr-data'

export function HeroArt() {
  const rings = Array.from({length:11},(_,i)=>i)
  return <svg aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 h-full w-[45%] min-w-55 opacity-75" viewBox="0 0 470 160" preserveAspectRatio="xMinYMid slice" fill="none">
    <defs><pattern id="hero-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#83d8d4" strokeOpacity=".15"/></pattern><radialGradient id="hero-glow"><stop stopColor="#31b6ae" stopOpacity=".42"/><stop offset="1" stopColor="#31b6ae" stopOpacity="0"/></radialGradient><linearGradient id="hero-fade"><stop stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient><mask id="hero-mask"><rect width="470" height="160" fill="url(#hero-fade)"/></mask></defs>
    <g mask="url(#hero-mask)"><rect width="470" height="160" fill="url(#hero-grid)"/><ellipse cx="151" cy="80" rx="175" ry="110" fill="url(#hero-glow)"/>
    <g transform="translate(150 80) rotate(-23)"><circle r="66" stroke="#65ded0" strokeOpacity=".65"/><circle r="87" stroke="#65ded0" strokeOpacity=".4" strokeDasharray="3 5"/><circle r="104" stroke="#65ded0" strokeOpacity=".3"/>
    {rings.map(i=><ellipse key={i} rx={5+i*6.1} ry="66" transform={`rotate(${i*16})`} stroke="#6be1d3" strokeOpacity=".35"/>)}
    <path d="M-130 0H135M0-120v240" stroke="#79e7da" strokeOpacity=".45" strokeDasharray="4 5"/><circle cx="-87" r="4" fill="#89f5e6"/><circle cy="-104" r="3.5" fill="#89f5e6"/><circle cx="104" r="3" fill="#89f5e6"/></g>
    <path d="M38 43h12m-6-6v12m240 61h12m-6-6v12m-24-90h10m-5-5v10" stroke="#8ef7e6"/><circle cx="57" cy="118" r="2" fill="#a5fff1"/><circle cx="265" cy="58" r="2.5" fill="#a5fff1"/></g>
  </svg>
}

const arMonth = (d:Date) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{month:'short'}).format(d)

export function Charts({employees,attendance,period}:{employees:Employee[];attendance:Entry[];period:string}) {
  const [point,setPoint] = useState<number|null>(null)
  const now = new Date()
  const active=employees.filter(e=>e.status==='نشط').length
  const full = period==='آخر ٣ أشهر'?[26,12,0]:[75,57,64,33,44,0]
  const series = full.map((loss,i)=>({ n:Math.max(0,active-loss), label:arMonth(new Date(now.getFullYear(),now.getMonth()-full.length+1+i,1)) }))
  const max=Math.max(100,Math.ceil(active/50)*50)
  const pts=series.map((v,i)=>[47+i*(550/(series.length-1)),152-v.n/max*134])
  const curve=pts.reduce((p,[x,y],i)=>i===0?`M${x},${y}`:`${p} C${(x+pts[i-1][0])/2},${pts[i-1][1]} ${(x+pts[i-1][0])/2},${y} ${x},${y}`,'')
  const attendanceStates=['حاضر','متأخر','غائب','بانتظار الانصراف']
  const counts = attendanceStates.map(s=>attendance.filter(a=>a.status===s).length)
  const total = counts.reduce((a,b)=>a+b,0)
  const perc = counts.map(n=> total? n/total*100:0)
  const colors=['#0a8b7e','#efb750','#e67c86','#3c70bb']
  let offset=0
  return <div className="grid gap-4 xl:grid-cols-[1.8fr_1fr]">
    <section className={`${panel} p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-bold">نمو عدد الموظفين</h2><p className="mt-1 text-muted">تطوّر حجم القوى العاملة خلال الفترة</p></div><div className="flex h-9 items-center gap-2 rounded-lg bg-[#e8f6f3] px-3 font-semibold text-[#087063]"><Icon name="trend" size={16}/><bdi>{series.at(-1)!.n-series[0].n > 0 ? '+' : ''}{series.at(-1)!.n-series[0].n}</bdi> موظف</div></div>
      <div className="relative mt-3">
        <svg role="img" aria-label={`نمو الموظفين من ${series[0].n} إلى ${active}`} className="block h-auto w-full" viewBox="0 0 630 185">
          <defs><linearGradient id="chart-fill" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#15aa96" stopOpacity=".24"/><stop offset="1" stopColor="#15aa96" stopOpacity=".015"/></linearGradient></defs>
          {[0,1,2,3,4].map(i=><g key={i}><path d={`M47 ${18+i*33.5}H608`} stroke="#e5edf3" strokeDasharray={i===4?'0':'4 4'}/><text x="32" y={22+i*33.5} textAnchor="end" fill="#52627a" fontSize="13">{Math.round(max*(1-i/4))}</text></g>)}
          <path d={`${curve} L597,152 H47 Z`} fill="url(#chart-fill)"/><path d={curve} stroke="#0a8b7e" strokeWidth="3" fill="none"/>
          {pts.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={point===i?6:4} fill="white" stroke="#0a8b7e" strokeWidth="2.5"/><text x={x} y="176" textAnchor="middle" fill="#52627a" fontSize="13">{series[i].label}</text>{point===i&&<g><rect x={x-19} y={y-30} width="38" height="21" rx="5" fill="#14243b"/><text x={x} y={y-15} textAnchor="middle" fill="white" fontSize="13">{series[i].n}</text></g>}</g>)}
        </svg>
        <div className="absolute inset-x-[3%] inset-y-0 flex justify-between" dir="ltr">{series.map((v,i)=><button key={i} className="w-11 rounded text-transparent" aria-label={`${v.label}: ${v.n} موظف`} aria-pressed={point===i} onMouseEnter={()=>setPoint(i)} onMouseLeave={()=>setPoint(null)} onFocus={()=>setPoint(i)} onBlur={()=>setPoint(null)} onClick={()=>setPoint(point===i?null:i)}/>)}</div>
      </div>
    </section>
    <section className={`${panel} p-5`}>
      <div><h2 className="text-lg font-bold">الحضور اليوم</h2><p className="mt-1 text-muted">توزيع حالات الدوام المسجّلة</p></div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-5 sm:gap-6">
        <div className="relative size-[146px] shrink-0"><svg aria-hidden="true" viewBox="0 0 144 144" className="size-full -rotate-90"><circle cx="72" cy="72" r="59" fill="none" stroke="#e8eff4" strokeWidth="12"/>{perc.map((p,i)=>{const start=offset;offset+=p;return p>0&&<circle key={i} cx="72" cy="72" r="59" pathLength="100" fill="none" stroke={colors[i]} strokeWidth="12" strokeDasharray={`${Math.max(.5,p-1.4)} ${100-Math.max(.5,p-1.4)}`} strokeDashoffset={-start}/>})}</svg><div className="absolute inset-0 grid content-center justify-items-center"><strong dir="ltr" className="text-[27px] font-bold leading-none">{(perc[0]+perc[3]).toFixed(1)}%</strong><span className="mt-2 text-muted">نسبة الحضور</span></div></div>
        <div className="min-w-29 grow space-y-2.5">{attendanceStates.map((s,i)=>(i!==3||counts[i]>0)&&<div key={s} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-full" style={{background:colors[i]}}/>{s}</span><strong>{counts[i]}</strong></div>)}</div>
      </div>
    </section>
  </div>
}

type RecordLink={key:string;entry:Entry}
export default function Dashboard({employees,records,go,open,canAdd,add}:{employees:Employee[];records:Record<string,Entry[]>;go:(key:string)=>void;open:(key:string,id:string)=>void;canAdd:boolean;add:()=>void}) {
  const [period,setPeriod]=useState('آخر ٦ أشهر')
  const pending:RecordLink[] = ['needs','leave'].flatMap(key=>records[key].filter(x=>['قيد المراجعة','بانتظار الموافقة','معاد للتعديل'].includes(x.status)).map(entry=>({key,entry})))
  const summary = [
    {label:'إجمالي الموظفين',n:employees.length,icon:'users',tone:'bg-[#e3f5f0] text-[#0a7669]',note:`${employees.filter(e=>e.status==='نشط').length} موظف نشط`,page:'employees'},
    canAdd?{label:'الشواغر المفتوحة',n:records.jobs.filter(e=>e.status==='مفتوح').length,icon:'briefcase',tone:'bg-[#e8efff] text-[#365eb3]',note:'الوظائف المتاحة حاليًا',page:'jobs'}:{label:'المستندات السارية',n:records.documents.filter(e=>e.status==='ساري').length,icon:'file',tone:'bg-[#e8efff] text-[#365eb3]',note:'ضمن نطاق صلاحياتك',page:'documents'},
    {label:'الإجازات المعتمدة',n:records.leave.filter(e=>e.status==='معتمد').length,icon:'calendar',tone:'bg-[#f0eafb] text-[#7147a0]',note:'إجمالي الطلبات المعتمدة',page:'leave'},
    {label:'الحضور اليوم',n:`${(records.attendance.length?100*records.attendance.filter(e=>['حاضر','بانتظار الانصراف'].includes(e.status)).length/records.attendance.length:0).toFixed(1)}%`,icon:'clock',tone:'bg-[#e0f3fb] text-[#196881]',note:'من إجمالي سجلات الدوام',page:'attendance'},
    {label:'الطلبات المعلّقة',n:pending.length,icon:'inbox',tone:'bg-[#fff1dc] text-[#93611d]',note:'إجازات واحتياج وظيفي',page:pending[0]?.key||'leave'},
  ]
  return <div className="space-y-5">
    <Heading title="لوحة التحكم" desc="نظرة عامة على عمليات الموارد البشرية ومؤشرات الأداء" action={<label className={secondary}><Icon name="calendar" size={17}/><select aria-label="فترة نمو الموظفين" value={period} onChange={e=>setPeriod(e.target.value)} className="min-h-10 bg-transparent"><option>آخر ٦ أشهر</option><option>آخر ٣ أشهر</option></select></label>}/>
    <section className="relative isolate flex min-h-[146px] flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl bg-linear-to-l from-[#142640] via-[#14384b] to-[#155059] px-5 py-5 text-white sm:px-7">
      <HeroArt/>
      <div className="relative"><p className="mb-2 flex items-center gap-2 font-medium text-[#99e4dc]"><span className="size-2 rounded-full bg-[#67e2cc] ring-4 ring-[#72e7d638]"/> مساحة عمل الموارد البشرية</p><h2 className="text-[26px] leading-tight font-bold sm:text-[30px]">مرحبًا بك في نظام IOMSTO</h2><p className="mt-2 text-[#d4e9ef]">تابع شؤون الموظفين والتوظيف والطلبات اليومية من مكان واحد.</p></div>
      {canAdd&&<button onClick={add} className="relative flex min-h-11 items-center gap-2 rounded-lg bg-[#a0ece0] px-4 font-bold text-[#102e39] hover:bg-white"><Icon name="plus" size={18}/> إضافة موظف</button>}
    </section>
    <section aria-label="المؤشرات الرئيسية" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {summary.map(m=><button key={m.label} onClick={()=>go(m.page)} className={`${panel} p-4 text-start hover:border-brand`}><div className="flex items-center justify-between gap-2"><span className={`grid size-10 place-items-center rounded-xl ${m.tone}`}><Icon name={m.icon} size={20}/></span><Icon name="arrow" size={15} className="text-muted"/></div><p className="mt-2.5 font-semibold text-muted">{m.label}</p><strong dir="ltr" className="mt-0.5 block w-fit text-[28px] leading-tight font-bold tabular-nums">{m.n}</strong><p className="mt-1 text-muted">{m.note}</p></button>)}
    </section>
    <Charts employees={employees} attendance={records.attendance} period={period}/>
    <div className="grid gap-4 xl:grid-cols-[1.8fr_1fr]">
      <section className={`${panel} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"><div><h2 className="text-lg font-bold">أحدث الطلبات</h2><p className="mt-1 text-muted">طلبات تحتاج إلى مراجعة أو موافقة</p></div><button className={`${secondary} text-brand`} onClick={()=>go(pending[0]?.key||'leave')}>عرض الطلبات <Icon name="arrow" size={16}/></button></div>
        <div className="grid grid-cols-[1.5fr_1fr_auto] gap-3 bg-[#f6f8fb] px-5 py-2.5 font-semibold text-muted"><span>الطلب / مقدم الطلب</span><span>الإدارة</span><span>الحالة</span></div>
        {pending.length?pending.slice(0,4).map(({key,entry},i)=><button onClick={()=>open(key,entry.id)} key={entry.id} className="grid min-h-15 w-full grid-cols-[1.5fr_1fr_auto] items-center gap-3 border-t border-line px-5 py-2 text-start hover:bg-canvas"><span className="flex min-w-0 items-center gap-2"><span className="hidden sm:inline-flex"><Avatar name={entry.person} i={i}/></span><span className="min-w-0"><strong className="block truncate">{entry.name}</strong><span className="block truncate text-muted">{entry.person}</span></span></span><span className="text-muted">{entry.dept}</span><Badge status={entry.status}/></button>):<p className="p-5 text-muted">لا توجد طلبات تنتظر المراجعة حاليًا.</p>}
      </section>
      <section className={`${panel} p-5`}><h2 className="text-lg font-bold">النشاط الأخير</h2><p className="mt-1 text-muted">آخر المستجدات في مساحة العمل</p><div className="mt-4 space-y-3">{employees.slice(-3).reverse().map((e,i)=><div key={e.id} className="flex items-center gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${summary[i].tone}`}><Icon name="users" size={17}/></span><span><strong className="block">إضافة {e.name}</strong><span className="text-muted">{e.dept} · {e.date||shortDate()}</span></span></div>)}</div></section>
    </div>
  </div>
}
