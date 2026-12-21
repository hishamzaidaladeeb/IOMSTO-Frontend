import type { ReactNode } from 'react'

const paths:Record<string,ReactNode> = {
  logout:<path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M14 12H3m4-4-4 4 4 4"/>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  alert:<path d="M12 3 2.5 20h19L12 3Zm0 6v5m0 3h.01"/>,
  grid:<><rect x="3" y="3" width="7" height="7" rx="1.25"/><rect x="14" y="3" width="7" height="7" rx="1.25"/><rect x="3" y="14" width="7" height="7" rx="1.25"/><rect x="14" y="14" width="7" height="7" rx="1.25"/></>,
  users:<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/></>,
  tree:<><rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  file:<><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10zm0 0v7h7M8 14h8m-8 3h6"/></>,
  clipboard:<><rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="currentColor" stroke="none"/><path d="M9 12h6m-6 4h6"/></>,
  briefcase:<><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13a28 28 0 0 0 18 0m-9 0v3"/></>,
  message:<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-3.5A8.5 8.5 0 1 1 21 11.5ZM8 11h8m-8 4h5"/>,
  award:<><circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9"/></>,
  chart:<path d="M4 4v16h16M9 15v-4m5 4V7m5 8V4"/>,
  search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>,
  bell:<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  chevron:<path d="m9 18 6-6-6-6"/>,
  down:<path d="m6 9 6 6 6-6"/>,
  plus:<path d="M12 5v14M5 12h14"/>,
  arrow:<path d="M20 12H4m7-7-7 7 7 7"/>,
  trend:<path d="m3 17 6-6 4 4 7-8m-5 0h5v5"/>,
  check:<path d="m5 12 4 4L19 6"/>,
  checkcircle:<><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  inbox:<path d="M3 13l3-8h12l3 8v6H3Zm0 0h5l2 3h4l2-3h5"/>,
  menu:<path d="M4 6h16M4 12h16M4 18h16"/>,
  close:<path d="m6 6 12 12M6 18 18 6"/>,
  eye:<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></>,
  'eye-off':<><path d="m3 3 18 18M10.5 6.1c.5-.1 1-.1 1.5-.1 6.5 0 10 6 10 6s-.9 1.5-2.6 3M6.1 7.8A17 17 0 0 0 2 12s3.5 6 10 6c1.7 0 3.2-.4 4.5-1"/></>,
  shield:<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4"/>,
  download:<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>,
  edit:<path d="m15 5 4 4M4 20l1-5L16 4a2 2 0 0 1 4 4L9 19z"/>,
  layers:<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5m-20 5 10 5 10-5"/>,
}
export function Icon({name,size=20,className=''}:{name:string;size?:number;className?:string}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>{paths[name]||paths.file}</svg>
}

export const panel = 'min-w-0 rounded-[18px] border border-line bg-linear-to-br from-surface to-[#101422] shadow-surface'
const buttonBase = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[10px] px-4 text-center text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed'
export const primary = `${buttonBase} bg-primary text-white hover:bg-[#503ac0] focus-visible:outline-brand disabled:bg-[#25283a] disabled:text-[#aab4cb]`
export const secondary = `${buttonBase} border border-line bg-surface text-ink hover:border-[#7060bd] hover:bg-wash focus-visible:outline-brand disabled:bg-canvas disabled:text-muted`
export const field = 'min-h-11 w-full min-w-0 rounded-[10px] border border-control bg-surface px-3 text-sm text-ink transition-colors placeholder:text-muted hover:border-brand focus:border-brand focus-visible:outline-brand disabled:bg-canvas'
export const tabStyle = `${buttonBase} text-muted hover:bg-canvas aria-current:bg-wash aria-current:text-brand aria-pressed:bg-wash aria-pressed:text-brand`
export const hero = 'relative isolate overflow-hidden rounded-[22px] border border-white/10 bg-night bg-linear-to-br from-[#201a42] to-night text-white shadow-raised'
export const iconTones = ['bg-wash text-brand','bg-[#362a1e] text-gold','bg-[#17322f] text-mint','bg-[#222c4c] text-[#a9c4ff]']
export const statusColor = (status:string) => ['نشط','معتمد','حاضر','ساري','مقبول','تم التعيين','مكتمل','مصروف','اكتمل تسجيل اليوم','متاح ضمن النطاق'].includes(status)?'bg-[#12332d] text-[#89e9ba]':['مرفوض','غائب','منتهي','ملغى','موقوف'].includes(status)?'bg-[#382131] text-[#ffa8b6]':['قيد المراجعة','بانتظار الموافقة','متأخر','بانتظار الرد','معاد للتعديل','قيد المخالصة'].includes(status)?'bg-[#362a1e] text-[#f7d083]':status==='لم يسجّل بعد'?'bg-[#252c40] text-[#cad4ee]':'bg-[#222c4c] text-[#a9c4ff]'
export function Badge({status}:{status:string}) { return <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-snug font-semibold ${statusColor(status)}`}><span className="size-1.5 shrink-0 rounded-full bg-current"/>{status}</span> }
export function Avatar({name,i=0,large=false}:{name:string;i?:number;large?:boolean}) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-xl font-bold ${large?'size-14 text-xl':'size-9'} ${iconTones[i%4]}`}>{name.split(' ').slice(0,2).map(x=>x[0]).join(' ')}</span>
}
export function Heading({title,desc,action}:{title:string;desc:string;action?:ReactNode}) {
  return <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-line pb-4 pt-1"><div className="min-w-0"><h1 className="text-[27px] leading-tight font-bold wrap-anywhere sm:text-[34px]">{title}</h1><p className="mt-2 max-w-3xl wrap-anywhere text-muted" dir="auto">{desc}</p></div>{action}</div>
}

export function EmptyMark() {
  return <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-wash text-brand"><Icon name="inbox" size={22}/></span>
}

export function BusyMark() {
  return <span aria-hidden="true" className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-none"/>
}
