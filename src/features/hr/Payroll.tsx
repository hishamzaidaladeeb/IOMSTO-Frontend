import { useState } from 'react'
import { Label, Table } from '@/shared/components/hr-components.tsx'
import { isoDay, type Entry } from '@/domain/hr/types.ts'
import { modules } from '@/shared/config/ui.ts'
import { payrollNet } from '@/domain/hr/payroll.ts'
import { Avatar, Badge, Heading, Icon, field, hero, panel, secondary, tabStyle } from '@/shared/components/hr-ui.tsx'
import { AmountBars, History, Stats, Unavailable, sar } from '@/shared/components/operations-ui.tsx'

const views = ['نظرة عامة', 'كشوف الموظفين', 'المسيرات', 'البدلات والاستقطاعات', 'حالات الاعتماد', 'التقارير'] as const
const fields = [['base', 'الراتب الأساسي'], ['allowance', 'البدلات'], ['overtime', 'العمل الإضافي'], ['deduction', 'الاستقطاعات']] as const
const component = (row: Entry, key: string) => Number(row.values?.[key] || 0)
const total = (rows: Entry[], key: string) => rows.reduce((sum, row) => sum + (key === 'net' ? payrollNet(row.values) : component(row, key)), 0)
const date = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { month: 'long', year: 'numeric' })
const monthName = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? date.format(new Date(`${value}-01T12:00:00`)) : 'غير محدد'
const num = new Intl.NumberFormat('ar-SA')
const amount = (value: number) => <bdi>{sar(value)}</bdi>
const counts = (rows: Entry[]) => new Set(rows.map(row => row.employeeId || row.person)).size

export default function Payroll({ rows, recordId, navigate }: { rows: Entry[]; recordId?: string; navigate: (id?: string) => void }) {
  const [view, setView] = useState<(typeof views)[number]>(views[0])
  const [month, setMonth] = useState(isoDay().slice(0, 7))
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const months = [...new Set([isoDay().slice(0, 7), ...rows.map(row => row.values?.month || '').filter(Boolean)])].sort().reverse()
  const departments = [...new Set(rows.map(row => row.dept))].sort()
  const states = modules.payroll.statuses
  const filtered = rows.filter(row => (!month || row.values?.month === month) &&
    (!department || row.dept === department) && (!status || row.status === status) &&
    `${row.person} ${row.employeeId ?? ''} ${row.id} ${row.name}`.toLowerCase().includes(query.trim().toLowerCase()))
  const record = rows.find(row => row.id === recordId)
  const summary = (items: Entry[]) => [
    ...fields.map(([key, label]) => ({ label, value: total(items, key) })),
    { label: 'صافي المستحقات', value: total(items, 'net') },
  ]
  if (recordId !== undefined) return record ? <>
    <Heading title={record.name} desc={`${record.id} · ${monthName(record.values?.month || '')}`} action={<button className={secondary} onClick={() => navigate()}>العودة إلى الرواتب</button>}/>
    <section className={`${panel} flex flex-wrap items-center gap-3 p-5`}><Avatar name={record.person} large/><div className="min-w-0 grow"><h2 className="text-lg font-bold">{record.person}</h2><p className="text-muted">{record.dept} · <bdi>{record.employeeId || record.id}</bdi></p></div><Badge status={record.status}/></section>
    <div className="grid items-start gap-4 xl:grid-cols-[1.4fr_1fr]">
      <section className={`${panel} p-5 sm:p-6`}><h2 className="text-lg font-bold">تفصيل مكونات الراتب</h2><dl className="mt-3 divide-y divide-line">{summary([record]).map(({label,value},i)=><div key={label} className={`flex flex-wrap justify-between gap-2 py-3 tabular-nums ${i===4?'text-success text-lg font-bold':'text-muted'}`}><dt>{label}</dt><dd className={i===4?'':'font-semibold text-ink'}>{amount(value)}</dd></div>)}</dl></section>
      <div className="grid gap-4">{record.detail && <section className={`${panel} p-5`}><h2 className="text-lg font-bold">ملاحظات السجل</h2><p className="mt-1 text-muted">{record.detail}</p></section>}<History events={record.history ?? []}/></div>
    </div>
  </> : <Unavailable/>

  const grouped = (key: 'month' | 'dept') => {
    const groups = new Map<string, Entry[]>()
    for (const row of filtered) {
      const label = key === 'month' ? row.values?.month || '' : row.dept
      const group = groups.get(label)
      if (group) group.push(row)
      else groups.set(label, [row])
    }
    return [...groups.entries()].sort(([a], [b]) => key === 'month' ? b.localeCompare(a) : a.localeCompare(b, 'ar'))
  }
  const reportRows = () => grouped('dept').map(([label, entries]) => [label, counts(entries), entries.length, total(entries, 'deduction'), total(entries, 'net')] as const)
  function exportSummary() {
    const csv = [['الإدارة', 'الموظفون', 'السجلات', 'الاستقطاعات (SAR)', 'صافي المستحقات (SAR)'], ...reportRows()]
      .map(row => row.map(cell => {
        const text = String(cell)
        return `"${(typeof cell === 'string' && /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
      }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], {type:'text/csv;charset=utf-8'}))
    const link = document.createElement('a')
    link.href = url; link.download = `iomsto-payroll-${month || 'all'}.csv`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const balances = (key: 'month' | 'dept') => {
    const data = grouped(key).map(([label, entries]) => [key === 'month' ? monthName(label) : label, counts(entries), entries.length, total(entries, 'deduction'), total(entries, 'net')] as const)
    return <Table key={`${key}/${month}/${department}/${status}/${query}`} headers={[key === 'month' ? 'شهر المسير' : 'الإدارة', 'الموظفون', 'السجلات', 'الاستقطاعات', 'صافي المستحقات']} sortValues={data.map(row => [...row])} rows={data.map(([label, people, records, deductions, net]) => [label, num.format(people), num.format(records), amount(deductions), amount(net)])}/>
  }
  const rowTable = (deductions = false) => <Table
    key={`${view}/${month}/${department}/${status}/${query}`}
    headers={['الموظف / السجل', 'الإدارة', 'شهر المسير', 'الحالة', ...(deductions ? ['البدلات', 'الاستقطاعات'] : ['صافي المستحقات']), 'التفاصيل']}
    sortValues={filtered.map(row => [row.person, row.dept, row.values?.month || '', row.status, ...(deductions ? [component(row, 'allowance'), component(row, 'deduction')] : [payrollNet(row.values)])])}
    rows={filtered.map(row => [
      <span className="flex items-center gap-2"><Avatar name={row.person}/><span><strong className="block">{row.person}</strong><span className="text-muted">{row.name} · <bdi>{row.id}</bdi></span></span></span>,
      row.dept, monthName(row.values?.month || ''), <Badge status={row.status}/>,
      ...(deductions ? [amount(component(row, 'allowance')), amount(component(row, 'deduction'))] : [amount(payrollNet(row.values))]),
      <button className={secondary} aria-label={`عرض ${row.name} — ${row.person}`} onClick={() => navigate(row.id)}>عرض الكشف</button>,
    ])}/>

  return <>
    <Heading title="الرواتب والتعويضات" desc="استعرض الكشوف ومكونات الرواتب والمسيرات المسجلة دون تنفيذ اعتماد أو صرف." action={<span className="inline-flex items-center gap-2 rounded-full bg-warning-soft px-3 py-1.5 font-semibold text-gold"><Icon name="shield" size={16}/>للقراءة فقط</span>}/>
    <div className={`${panel} flex flex-wrap gap-1 p-2`} role="group" aria-label="أقسام الرواتب">{views.map(label => <button key={label} className={tabStyle} aria-pressed={view === label} onClick={() => setView(label)}>{label}</button>)}</div>
    <section aria-label="تصفية الرواتب" className={`${panel} grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4`}>
      <Label name="بحث في الكشوف"><input type="search" className={field} placeholder="اسم الموظف أو رقم السجل" value={query} onChange={e => setQuery(e.target.value)}/></Label>
      <Label name="شهر المسير"><select className={field} value={month} onChange={e => setMonth(e.target.value)}><option value="">كل الفترات</option>{months.map(m => <option key={m} value={m}>{monthName(m)}</option>)}</select></Label>
      <Label name="الإدارة"><select className={field} value={department} onChange={e => setDepartment(e.target.value)}><option value="">جميع الإدارات</option>{departments.map(d => <option key={d}>{d}</option>)}</select></Label>
      <Label name="حالة السجل"><select className={field} value={status} onChange={e => setStatus(e.target.value)}><option value="">كل الحالات</option>{states.map(s => <option key={s}>{s}</option>)}</select></Label>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{view}</h2><div className="flex flex-wrap items-center gap-3"><p role="status" className="text-muted">{num.format(filtered.length)} سجل · {num.format(counts(filtered))} موظف</p>{view === views[5] && <button className={secondary} disabled={!filtered.length} onClick={exportSummary}><Icon name="download" size={17}/>تصدير ملخص CSV</button>}</div></div>
    {view === views[0] && <><div className="grid items-stretch gap-4 xl:grid-cols-[.82fr_1.18fr]">
      <section className={`${hero} flex flex-col justify-between gap-5 p-5 sm:p-6`}><div><span className="inline-flex items-center gap-2 font-semibold text-mint"><Icon name="chart" size={18}/>صافي المستحقات</span><strong className="mt-2 block text-[clamp(1.5rem,3vw,2.6rem)] font-bold wrap-anywhere tabular-nums">{amount(total(filtered,'net'))}</strong><p className="text-white/75">{month ? monthName(month) : 'جميع فترات المسير'}</p></div><dl className="space-y-2 border-t border-line pt-4">{summary(filtered).slice(0,4).map(({label,value})=><div key={label} className="flex flex-wrap justify-between gap-2"><dt className="text-white/75">{label}</dt><dd className="font-semibold tabular-nums">{amount(value)}</dd></div>)}</dl></section>
      <AmountBars title="مكونات المستحقات" entries={summary(filtered).slice(0,4).map((line,i)=>({...line,tone:i===3?'amber':i===0?'blue':undefined}))}/>
    </div>{rowTable()}</>}
    {view === views[1] && rowTable()}
    {view === views[2] && <>{balances('month')}<p className="text-muted">تجميع للسجلات حسب شهر المسير، وليس أمر صرف.</p>{rowTable()}</>}
    {view === views[3] && <><AmountBars title="إجماليات البدلات والاستقطاعات" entries={summary(filtered).filter(({label}) => label === 'البدلات' || label === 'الاستقطاعات')}/>{rowTable(true)}</>}
    {view === views[4] && <><Stats items={states.map(s => [s, num.format(filtered.filter(row => row.status === s).length), 'file'])}/><p className="text-muted">حالات سجلّ قادم من Backend للقراءة فقط؛ لا توجد إجراءات اعتماد أو صرف معرّفة هنا.</p>{rowTable()}</>}
    {view === views[5] && <><AmountBars title="صافي المستحقات حسب الإدارة" entries={grouped('dept').map(([label, entries]) => ({ label, value: total(entries, 'net') }))}/>{balances('dept')}</>}
  </>
}
