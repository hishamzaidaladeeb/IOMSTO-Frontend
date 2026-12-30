import { useState } from 'react'
import { roles, type Account } from '@/domain/identity/identity.ts'
import { Heading, panel, secondary } from '@/shared/components/hr-ui.tsx'
import { event, type Module, type Rules } from '@/domain/operations/operations.ts'
import { History, OperationDialog, type Dialog } from '@/shared/components/operations-ui.tsx'
import { ModuleMatrix } from '@/features/dashboard/RoleDashboard.tsx'

const modules: [Module, string][] = [['attendance', 'الحضور والانصراف'], ['projects', 'إدارة المشاريع']]
export default function OperationsSettings({ actor, rules, update }: { actor: Account; rules: Rules; update: (r: Rules) => void }) {
  const [dialog, setDialog] = useState<Dialog>()
  return <><Heading title="إعدادات الوحدات والصلاحيات" desc="تحكّم في إتاحة الوحدات للأدوار أثناء جلسة المستخدم. لا يوسّع هذا الإعداد نطاق أي دور ولا يمنح مسؤول النظام صلاحية قراءة بيانات التشغيل."/>
    <section className={`${panel} overflow-hidden`}><ModuleMatrix rules={rules} action={(role,key) => {
        const label = modules.find(([module])=>module===key)![1]
        const denied = rules.blocked[role]?.includes(key) ?? false
        return <button className={secondary} aria-label={`${denied ? 'استعادة' : 'تعليق'} وصول ${roles[role][0]} إلى ${label}`} onClick={() => setDialog({
          title: `${denied ? 'استعادة' : 'تعليق'} الوصول`, confirm: 'تأكيد التغيير',
          children: <p>{label} · {roles[role][0]}</p>,
          submit: () => {
            if (actor.role !== 'SystemAdmin') throw Error('تعديل الصلاحيات غير متاح لهذا الحساب.')
            update({ ...rules, blocked: { ...rules.blocked, [role]: denied ? rules.blocked[role]?.filter(m => m !== key) : [...rules.blocked[role] ?? [], key] }, accessHistory: [...rules.accessHistory, event(actor, denied ? 'استعادة إتاحة الوحدة' : 'تعليق إتاحة الوحدة', `${roles[role][0]} · ${label}`)] })
          },
        })}>{denied ? 'استعادة' : 'تعليق'}</button>
      }}/></section>
    <History events={rules.accessHistory}/>{dialog && <OperationDialog dialog={dialog} close={() => setDialog(undefined)}/>}</>
}
