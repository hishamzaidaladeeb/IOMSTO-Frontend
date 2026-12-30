import { useState, type ReactNode } from 'react'
import { BusyMark, EmptyMark, Icon, iconTones, panel, primary, secondary, tabStyle } from '@/shared/components/hr-ui.tsx'
import { Modal, Timeline } from '@/shared/components/hr-components.tsx'
import type { Audit } from '@/domain/operations/operations.ts'

export const value = (d: FormData, key: string) => String(d.get(key) ?? '').trim()
export function RequiredText(d: FormData, key: string) {
  const text = value(d, key)
  if (!text) throw Error('أكمل الحقول المطلوبة قبل الحفظ.')
  return text
}
export function EmptyView({ children }: { children: ReactNode }) {
  return <div className={`${panel} grid min-h-40 justify-items-center gap-3 p-7 text-center text-muted`}><EmptyMark/>{children}</div>
}
export function Unavailable() { return <EmptyView><p role="alert">السجل أو الصفحة غير متاحين ضمن نطاق حسابك.</p></EmptyView> }
export function Tabs({ items, current, go }: { items: [string, string][]; current: string; go: (path: string) => void }) {
  return <nav aria-label="صفحات الوحدة" className={`${panel} flex flex-wrap gap-1 p-2`}>
    {items.map(([path, label]) => <button key={path} aria-current={path === current ? 'page' : undefined} className={tabStyle} onClick={() => go(path)}>{label}</button>)}
  </nav>
}
export function Stats({ items }: { items: [string, ReactNode, string][] }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map(([label, value, icon], i) =>
    <article key={label} className={`${panel} p-4 sm:p-5`}><div className={`mb-3 grid size-11 place-items-center rounded-xl ${iconTones[i % 4]}`}><Icon name={icon}/></div><p className="font-medium text-muted">{label}</p><strong className="mt-1 block text-[28px] leading-tight wrap-anywhere tabular-nums">{value}</strong></article>,
  )}</div>
}
const currency = new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR', maximumFractionDigits: 2 })
export const sar = (value: number) => currency.format(value)
export function AmountBars({ title, entries }: { title: string; entries: { label: string; value: number; tone?: 'blue' | 'amber' }[] }) {
  const max = Math.max(1, ...entries.map(e => e.value))
  return <section className={`${panel} space-y-4 p-5`}>
    <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="chart" size={19} className="text-brand"/>{title}</h2>
    {!entries.length ? <p className="text-muted">لا توجد بيانات مطابقة.</p> : <ul className="grid gap-4">{entries.map(({label, value, tone}) => <li key={label}>
      <div className="mb-1 flex flex-wrap justify-between gap-x-4 gap-y-1"><span className="wrap-anywhere text-muted">{label}</span><bdi className="font-bold tabular-nums">{sar(value)}</bdi></div>
      <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-canvas"><div className={`h-full rounded-full ${tone === 'blue' ? 'bg-[#376f96]' : tone === 'amber' ? 'bg-[#a36d0c]' : 'bg-brand'}`} style={{width: `${Math.max(0, value / max * 100)}%`}}/></div>
    </li>)}</ul>}
  </section>
}
export function History({ events }: { events: Audit }) {
  return <section className={`${panel} space-y-4 p-5`}><h2 className="text-lg font-bold">سجل الإجراءات والتحديثات</h2>{events.length ? <Timeline events={events}/> : <p className="text-muted">لا توجد تحديثات مسجلة بعد.</p>}</section>
}
export type Dialog = { title: string; confirm: string; children?: ReactNode; submit: (data: FormData) => void }
export function OperationDialog({ dialog, close }: { dialog: Dialog; close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Modal title={dialog.title} close={() => { if (!busy) close() }}>
    <form aria-busy={busy} onSubmit={async e => {
      e.preventDefault()
      if (busy) return
      const data = new FormData(e.currentTarget)
      setBusy(true); setError('')
      try { dialog.submit(data); close() }
      catch (err) { setError(err instanceof Error ? err.message : 'تعذّر إتمام الإجراء. حاول مرة أخرى.') }
      finally { setBusy(false) }
    }}>
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
        {dialog.children}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4"><button className={primary}>{busy&&<BusyMark/>}{busy ? 'جارٍ التنفيذ…' : dialog.confirm}</button><button type="button" className={secondary} onClick={close}>إلغاء</button></div>
      </fieldset>
      {busy && <p className="mt-3 text-muted" role="status">جارٍ إرسال العملية إلى Backend…</p>}
      {error && <p className="mt-3 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger" role="alert"><Icon name="alert" size={18} className="mt-0.5"/>{error}</p>}
    </form>
  </Modal>
}
