import type { ReactNode } from 'react'

const paths:Record<string,ReactNode> = {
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
  shield:<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4"/>,
  download:<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>,
  edit:<path d="m15 5 4 4M4 20l1-5L16 4a2 2 0 0 1 4 4L9 19z"/>,
  layers:<path d="m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5m-20 5 10 5 10-5"/>,
}
export function Icon({name,size=20,className=''}:{name:string;size?:number;className?:string}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>{paths[name]||paths.file}</svg>
}

export const panel = 'min-w-0 rounded-2xl border border-line bg-white shadow-[0_2px_5px_#152f4910]'
export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 font-semibold text-white hover:bg-[#065e56]'
export const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-3.5 font-semibold text-ink hover:bg-canvas'
export const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 text-ink placeholder:text-muted'
export const statusColor = (status:string) => ['نشط','معتمد','حاضر','ساري','مقبول','تم التعيين','مكتمل','مصروف'].includes(status)?'bg-[#e6f7ef] text-[#126447]':['مرفوض','غائب','منتهي','ملغى'].includes(status)?'bg-[#fcebed] text-[#9d3146]':['قيد المراجعة','بانتظار الموافقة','متأخر','بانتظار الرد','معاد للتعديل','بانتظار الانصراف','قيد المخالصة'].includes(status)?'bg-[#fff3db] text-[#835517]':'bg-[#eaf0fb] text-[#354f89]'
export function Badge({status}:{status:string}) { return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${statusColor(status)}`}><span className="size-1.5 rounded-full bg-current"/>{status}</span> }
export function Avatar({name,i=0}:{name:string;i?:number}) {
  return <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-xl font-bold ${['bg-[#e4f4f0] text-[#087063]','bg-[#eaeafa] text-[#53449a]','bg-[#e7effa] text-[#275687]','bg-[#f9ecdf] text-[#885025]'][i%4]}`}>{name.split(' ').slice(0,2).map(x=>x[0]).join(' ')}</span>
}
export function Heading({title,desc,action}:{title:string;desc:string;action?:ReactNode}) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-[27px] font-bold leading-tight">{title}</h1><p className="mt-1.5 text-muted">{desc}</p></div>{action}</div>
}
