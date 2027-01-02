import { useEffect, useState, type FormEvent } from 'react'
import { attendanceApi } from '@/api/services/attendance.ts'
import type { Account } from '@/domain/identity/identity.ts'
import type { AttendanceCorrection, AttendanceCorrectionSubmission, AttendanceDay, AttendanceEvent } from '@/api/types/attendance.ts'
import { apiErrorMessage } from '@/api/errors.ts'
import { Badge, BusyMark, Heading, field, panel, primary, secondary } from '@/shared/components/hr-ui.tsx'
import { Label, Table } from '@/shared/components/hr-components.tsx'

type Props = { actor: Account; toast: (message: string) => void }
const dateOnly = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const currentMonth = () => dateOnly(new Date()).slice(0,7)
const monthRange = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return { from: `${month}-01`, to: dateOnly(new Date(year, number, 0)) }
}
const eventName = (type: number) => ({ 1:'حضور', 2:'انصراف', 3:'بدء استراحة', 4:'إنهاء استراحة' }[type] ?? `حدث ${type}`)
const statusName = (status: number) => ({ 1:'حاضر', 2:'غائب', 3:'متأخر', 4:'نصف يوم', 5:'عن بُعد', 6:'عطلة', 7:'إجازة', 8:'يوم راحة', 9:'غير مكتمل' }[status] ?? `حالة ${status}`)
const correctionName = (status: number) => ({ 1:'قيد المراجعة', 2:'معتمد', 3:'مرفوض', 4:'ملغى', 5:'معاد للتعديل' }[status] ?? `حالة ${status}`)
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA') : '—'
const duration = (minutes: number) => `${Math.floor(minutes/60)} س ${minutes%60} د`

export default function AttendanceApiWorkspace({ actor, toast }: Props) {
  const [month,setMonth]=useState(currentMonth)
  const [days,setDays]=useState<AttendanceDay[]>([])
  const [events,setEvents]=useState<AttendanceEvent[]>([])
  const [approvals,setApprovals]=useState<AttendanceCorrection[]>([])
  const [lastSubmission,setLastSubmission]=useState<AttendanceCorrection>()
  const [loading,setLoading]=useState(true)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const canReview=actor.permissions?.includes('HR.ATTENDANCE.APPROVE')===true
  const isEmployee=actor.role==='Employee'

  async function load() {
    setLoading(true); setError('')
    const range=monthRange(month)
    const requests: Promise<unknown>[]=[attendanceApi.days(range.from,range.to),attendanceApi.events(range.from,range.to)]
    if(canReview) requests.push(attendanceApi.corrections())
    const results=await Promise.allSettled(requests)
    const failures:string[]=[]
    if(results[0].status==='fulfilled') setDays(results[0].value as AttendanceDay[])
    else failures.push(`تعذر تحميل أيام الحضور: ${apiErrorMessage(results[0].reason)}`)
    if(results[1].status==='fulfilled') setEvents(results[1].value as AttendanceEvent[])
    else failures.push(`تعذر تحميل الأحداث: ${apiErrorMessage(results[1].reason)}`)
    if(canReview) {
      const result=results[2]
      if(result.status==='fulfilled') setApprovals(result.value as AttendanceCorrection[])
      else failures.push(`تعذر تحميل التصحيحات المسندة: ${apiErrorMessage(result.reason)}`)
    }
    setError(failures.join(' '));setLoading(false)
  }
  useEffect(()=>{void load()},[month,actor.id,actor.permissions?.join(',')])

  const today=dateOnly(new Date())
  const todayDay=days.find(day=>day.workDate===today)
  const todayEvents=events.filter(item=>item.occurredAt.slice(0,10)===today).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt))
  const lastEvent=todayEvents.at(-1)
  const canClock=isEmployee&&month===currentMonth()&&(!lastEvent||lastEvent.eventType===2)
  async function record(type:1|2) {
    setSaving(true);setError('')
    try {
      await attendanceApi.recordEvent({eventType:String(type),occurredAt:new Date().toISOString(),sourceReference:'IOMSTO_WEB'})
      toast(type===1?'تم تسجيل الحضور في Backend.':'تم تسجيل الانصراف في Backend.')
      await load()
    } catch(reason) { setError(apiErrorMessage(reason)) }
    finally { setSaving(false) }
  }
  async function submitCorrection(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    const dayId=Number(form.get('attendanceDayId'))
    const correctionKind=Number(form.get('correctionType')) as 1|3
    const reason=String(form.get('reason')??'').trim()
    if(!dayId||!reason){setError('اختر يومًا مسجلًا واكتب سبب التصحيح.');return}
    const request:AttendanceCorrectionSubmission={correctionType:correctionKind,reason}
    if(correctionKind===1) {
      const local=String(form.get('proposedOccurredAt')??'')
      if(!local){setError('أدخل وقت الحدث المقترح.');return}
      request.proposedOccurredAt=new Date(local).toISOString()
      request.proposedEventType=Number(form.get('proposedEventType')) as 1|2
    } else {
      const minutes=Number(form.get('proposedWorkedMinutes'))
      if(!Number.isInteger(minutes)||minutes<0||minutes>1440){setError('أدخل عدد دقائق صحيحًا بين 0 و1440.');return}
      request.proposedWorkedMinutes=minutes
    }
    setSaving(true);setError('')
    try {
      const created=await attendanceApi.submitCorrection(dayId,request) as AttendanceCorrection
      setLastSubmission(created);toast('تم إرسال طلب التصحيح إلى Workflow في Backend.');await load()
    } catch(reason) { setError(apiErrorMessage(reason)) }
    finally { setSaving(false) }
  }
  async function decide(correction:AttendanceCorrection,decision:1|2|3) {
    const reason=window.prompt(decision===1?'ملاحظة الاعتماد (اختياري)':'اكتب سبب القرار')
    if(reason===null)return
    if(decision!==1&&!reason.trim()){setError('سبب الرفض أو الإرجاع مطلوب.');return}
    setSaving(true);setError('')
    try {
      await attendanceApi.decideCorrection(correction.attendanceCorrectionId,{decision:String(decision),reason:reason.trim()||undefined})
      toast(decision===1?'تم اعتماد التصحيح.':decision===2?'تم رفض التصحيح.':'أعيد التصحيح إلى مقدمه.')
      await load()
    } catch(error) { setError(apiErrorMessage(error)) }
    finally { setSaving(false) }
  }

  return <section className="space-y-4">
    <Heading title={isEmployee?'حضوري':'الحضور والانصراف'} desc={isEmployee?'سجلاتك الشخصية من Backend، دون إنشاء بيانات محلية.':'تعرض هذه الصفحة سجل الحساب الحالي والتصحيحات المسندة لصاحب صلاحية الاعتماد.'}/>
    {error&&<div role="alert" className="rounded-xl border border-danger/25 bg-danger-soft p-3 text-danger">{error}<button className={`${secondary} ms-2`} onClick={()=>void load()}>إعادة المحاولة</button></div>}
    <section className={`${panel} grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-end`}>
      <Label name="شهر الدوام"><input type="month" className={field} value={month} onChange={event=>setMonth(event.target.value||currentMonth())}/></Label>
      {canClock&&<div className="flex gap-2">{lastEvent?.eventType===1?<button className={primary} disabled={saving} onClick={()=>void record(2)}>تسجيل الانصراف</button>:<button className={primary} disabled={saving} onClick={()=>void record(1)}>تسجيل الحضور</button>}</div>}
    </section>
    {loading?<p role="status" aria-busy="true"><BusyMark/> جارٍ تحميل بيانات Backend…</p>:<>
      {isEmployee&&<section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">طلب تصحيح حضور</h2><p className="text-muted">تُرسل الطلبات إلى Workflow؛ لا يُعدّل السجل مباشرة. يتيح Backend إضافة حدث أو تعديل ملخص الدوام، ولا يدعم إلغاء الحدث حاليًا.</p>
        {days.length?<form className="grid gap-3 sm:grid-cols-2" onSubmit={submitCorrection}>
          <Label name="اليوم"><select name="attendanceDayId" className={field} required defaultValue=""><option value="">اختر يومًا</option>{days.map(day=><option key={day.attendanceDayId} value={day.attendanceDayId}>{day.workDate} · {statusName(day.attendanceStatus)}</option>)}</select></Label>
          <Label name="نوع التصحيح"><select name="correctionType" className={field} defaultValue="1"><option value="1">إضافة حدث حضور/انصراف</option><option value="3">تعديل ملخص دقائق العمل</option></select></Label>
          <Label name="نوع الحدث المقترح"><select name="proposedEventType" className={field} defaultValue="1"><option value="1">حضور</option><option value="2">انصراف</option></select></Label>
          <Label name="وقت الحدث المقترح"><input name="proposedOccurredAt" type="datetime-local" className={field}/></Label>
          <Label name="دقائق العمل المقترحة (لتعديل الملخص)"><input name="proposedWorkedMinutes" type="number" min="0" max="1440" className={field}/></Label>
          <Label name="سبب التصحيح"><textarea name="reason" required maxLength={2000} className={`${field} py-2`}/></Label>
          <button className={primary} disabled={saving}>إرسال طلب التصحيح</button>
        </form>:<p className="text-muted">لا توجد أيام حضور مسجلة في هذا الشهر لتقديم تصحيح عليها.</p>}
      </section>}
      {lastSubmission&&<p role="status" className={`${panel} p-3`}>آخر طلب أرسلته في هذه الجلسة: #{lastSubmission.attendanceCorrectionId} · {correctionName(lastSubmission.correctionStatus)}. سجل الطلبات الشخصية بعد تحديث الصفحة يتطلب endpoint قائمة للمالك غير متاح حاليًا.</p>}
      <section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">أيام الحضور</h2>{days.length?<Table headers={['التاريخ','أول حضور','آخر انصراف','ساعات العمل','التأخير','الحالة']} rows={days.map(day=>[day.workDate,formatDate(day.firstClockIn),formatDate(day.lastClockOut),duration(day.workedMinutes),duration(day.lateMinutes),<Badge key={day.attendanceDayId} status={statusName(day.attendanceStatus)}/>])}/>:<p className="text-muted">لا توجد أيام حضور مسجلة في الفترة المحددة.</p>}</section>
      <section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">الأحداث الخام</h2>{events.length?<Table headers={['الحدث','وقت الحدث','وقت الاستلام']} rows={[...events].sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)).map(item=>[eventName(item.eventType),formatDate(item.occurredAt),formatDate(item.receivedAt)])}/>:<p className="text-muted">لا توجد أحداث مسجلة.</p>}</section>
      {canReview&&<section className={`${panel} space-y-3 p-4`}><h2 className="text-lg font-bold">تصحيحات مسندة إليك</h2>{approvals.length?<Table headers={['رقم الطلب','يوم الحضور','التصحيح','السبب','الإجراء']} rows={approvals.map(item=>[item.attendanceCorrectionId,item.attendanceDayId,correctionName(item.correctionStatus),item.reason||'—',<div key={item.attendanceCorrectionId} className="flex flex-wrap gap-1"><button className={primary} disabled={saving} onClick={()=>void decide(item,1)}>اعتماد</button><button className={secondary} disabled={saving} onClick={()=>void decide(item,2)}>رفض</button><button className={secondary} disabled={saving} onClick={()=>void decide(item,3)}>إرجاع</button></div>])}/>:<p className="text-muted">لا توجد تصحيحات معلقة مسندة لهذا الحساب.</p>}</section>}
    </>}
  </section>
}
