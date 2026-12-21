import { useId } from 'react'

export default function WorkspaceArt({portrait=false}:{portrait?:boolean}) {
  const id = useId()
  return <svg aria-hidden="true" className={portrait?'pointer-events-none absolute inset-x-0 top-[12%] h-[55%] w-full opacity-40 lg:opacity-100':'pointer-events-none absolute inset-y-0 left-0 h-full w-[52%] opacity-30 sm:opacity-75'} viewBox="0 0 520 260" preserveAspectRatio={portrait?'xMidYMid meet':'xMinYMid meet'} fill="none">
    <defs>
      <pattern id={`${id}-grid`} width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" stroke="#9acdc9" strokeOpacity=".19"/></pattern>
      <radialGradient id={`${id}-fade`}><stop offset=".35" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
      <mask id={`${id}-mask`}><ellipse cx="232" cy="130" rx="275" ry="165" fill={`url(#${id}-fade)`}/></mask>
      <linearGradient id={`${id}-plane`} x2="100%" y2="100%"><stop stopColor="#85e8c5" stopOpacity=".32"/><stop offset="1" stopColor="#319d98" stopOpacity=".04"/></linearGradient>
    </defs>
    <g mask={`url(#${id}-mask)`}><rect width="520" height="260" fill={`url(#${id}-grid)`}/><path d="M15 199h86l42-21m246-29h90m-96-67 48-24h65" stroke="#9be4d6" strokeOpacity=".46" strokeDasharray="5 6"/></g>
    <g strokeLinejoin="round">
      {[83,55,27].map((y,i)=><g key={y} transform={`translate(76 ${y})`}><path d="m0 74 145-70 145 70-145 70Z" fill={`url(#${id}-plane)`} stroke="#8bdeca" strokeOpacity={.34+i*.18}/><path d="m48 51 145 70m-97-93 145 70m-193 0L193 28M96 121l145-70" stroke="#9be4d6" strokeOpacity=".2"/></g>)}
      <path d="M76 101v56m145 14v56m145-126v56" stroke="#7cdebf" strokeOpacity=".56" strokeDasharray="3 4"/>
      <path d="m173 100 48-23 49 23-49 23Z" fill="#88e6c4" fillOpacity=".32" stroke="#aaf8d9"/>
      {[[76,101],[221,171],[366,101],[101,199],[431,58]].map(([x,y])=><circle key={x} cx={x} cy={y} r="3" fill="#c0ffdf"/>)}
    </g>
  </svg>
}
