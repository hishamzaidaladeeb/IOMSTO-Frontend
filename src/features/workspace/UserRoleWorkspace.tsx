import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { canAccessWorkspace, featurePermissionDecision, type ProtectedFeature, type WorkspaceRole } from '../../auth/permissions'
import { usePreferences } from '../../preferences'
import { WorkspaceShell, type WorkspaceNavigationItem } from '../../components/WorkspaceShell'
import { HrDashboardPage } from '../hr/HrDashboardPage'
import { VacancyDetailPage, VacanciesPage } from '../recruitment/VacanciesPage'
import ZipDesignApp from '../../zipDesign/App'

export type UserWorkspaceRole = WorkspaceRole

type PageDefinition = {
  key: string
  label: { ar: string; en: string }
  icon: ReactNode
  description: { ar: string; en: string }
  actions: Array<{ ar: string; en: string; linked?: string }>
  inDevelopment?: boolean
  route?: string
}

export function roleName(role: UserWorkspaceRole, lang: 'ar' | 'en'): string {
  const names: Record<UserWorkspaceRole, { ar: string; en: string }> = {
    admin: { ar: 'مدير النظام', en: 'Administrator' },
    'hr.manager': { ar: 'مدير الموارد البشرية', en: 'HR manager' },
    'finance.manager': { ar: 'مدير المالية', en: 'Finance manager' },
    'project.manager': { ar: 'مدير المشاريع', en: 'Project manager' },
    'team.lead': { ar: 'قائد الفريق', en: 'Team lead' },
    employee: { ar: 'الموظف', en: 'Employee' },
    employees: { ar: 'الموظفون', en: 'Employees' },
  }
  return names[role][lang]
}

function Icon({ name }: { name: 'grid' | 'users' | 'settings' | 'inbox' | 'clipboard' | 'bar' | 'folder' | 'file' }) {
  const symbols = { grid: '▦', users: '♙', settings: '⚙', inbox: '↳', clipboard: '✓', bar: '▥', folder: '▰', file: '▤' }
  return <span aria-hidden="true">{symbols[name]}</span>
}

function pagesForRole(role: UserWorkspaceRole): PageDefinition[] {
  const dashboard: PageDefinition = {
    key: 'dashboard',
    label: { ar: 'لوحة التحكم', en: 'Dashboard' },
    icon: <Icon name="grid" />,
    description: { ar: 'ملخص واضح للوحدات المساندة لهذا الحساب.', en: 'A clear overview of units available to this account.' },
    actions: [{ ar: 'تحديث العرض', en: 'Refresh view' }],
  }
  const previews: Record<UserWorkspaceRole, PageDefinition[]> = {
    admin: [
      dashboard,
      { key: 'users', label: { ar: 'المستخدمون والأدوار', en: 'Users and roles' }, icon: <Icon name="users" />, description: { ar: 'إدارة الحسابات والأدوار وفق صلاحيات الإدارة المسموحة.', en: 'Review accounts and roles within approved administrative scope.' }, actions: [{ ar: 'إضافة مستخدم', en: 'Add user' }, { ar: 'تعديل دور', en: 'Edit role' }] },
      { key: 'permissions', label: { ar: 'الصلاحيات', en: 'Permissions' }, icon: <Icon name="settings" />, description: { ar: 'معاينة مصفوفة الصلاحيات ونطاق الأقسام والمشاريع.', en: 'Preview permissions and department/project scope.' }, actions: [{ ar: 'مراجعة الصلاحية', en: 'Review permission' }] },
      { key: 'audit', label: { ar: 'سجل التدقيق', en: 'Audit log' }, icon: <Icon name="clipboard" />, description: { ar: 'عرض الأحداث الإدارية عند توفير نقطة ربط موثقة.', en: 'View administrative events when a documented endpoint is available.' }, actions: [{ ar: 'تصدير السجل', en: 'Export log' }] },
    ],
    'hr.manager': [
      dashboard,
      { key: 'employees', label: { ar: 'الموظفون', en: 'Employees' }, icon: <Icon name="users" />, description: { ar: 'قائمة الموظفين والتفاصيل والمستندات المرتبطة بالوحدة الفعلية.', en: 'Employee directory and documents through the active employee module.' }, actions: [{ ar: 'فتح قائمة الموظفين', en: 'Open employee list', linked: '/employees' }] },
      { key: 'organization', label: { ar: 'الهيكل التنظيمي', en: 'Organization structure' }, icon: <Icon name="folder" />, description: { ar: 'عرض الإدارات والأقسام والهيكل الوظيفي.', en: 'View departments, divisions, and organizational structure.' }, actions: [], inDevelopment: true },
      { key: 'leave', label: { ar: 'الإجازات', en: 'Leave' }, icon: <Icon name="clipboard" />, description: { ar: 'طلبات الإجازات والأرصدة والموافقات.', en: 'Leave requests, balances, and approvals.' }, actions: [{ ar: 'فتح الإجازات', en: 'Open leave', linked: '/hr/leave' }], route: '/hr/leave' },
      { key: 'attendance', label: { ar: 'الحضور والانصراف', en: 'Attendance' }, icon: <Icon name="inbox" />, description: { ar: 'سجلات الحضور وتصحيحات الدوام.', en: 'Attendance records and time corrections.' }, actions: [{ ar: 'فتح الحضور', en: 'Open attendance', linked: '/hr/attendance' }], route: '/hr/attendance' },
      { key: 'documents', label: { ar: 'مستندات الموظفين', en: 'Employee documents' }, icon: <Icon name="file" />, description: { ar: 'المستندات وإصداراتها ضمن ملف الموظف.', en: 'Employee documents and versions in the employee profile.' }, actions: [{ ar: 'فتح ملفات الموظفين', en: 'Open employee files', linked: '/employees' }] },
      { key: 'recruitment', label: { ar: 'الاحتياج الوظيفي', en: 'Hiring requisitions' }, icon: <Icon name="inbox" />, description: { ar: 'طلبات الاحتياج الوظيفي والشواغر المرتبطة بها.', en: 'Hiring requisitions and their related vacancies.' }, actions: [{ ar: 'فتح طلبات الاحتياج', en: 'Open requisitions', linked: '/recruitment' }] },
      { key: 'jobs', label: { ar: 'الشواغر والمرشحون', en: 'Vacancies and candidates' }, icon: <Icon name="folder" />, description: { ar: 'عرض الشواغر العامة التي يعيدها الخادم؛ لا تتوفر هنا أدوات إدارة داخلية.', en: 'View public vacancies returned by the server; internal management controls are not available here.' }, actions: [{ ar: 'عرض الشواغر العامة', en: 'View public vacancies', linked: '/vacancies' }] },
      { key: 'interviews', label: { ar: 'المقابلات والتقييم', en: 'Interviews and evaluation' }, icon: <Icon name="clipboard" />, description: { ar: 'إدارة المقابلات وتقييم المرشحين من وحدة التوظيف.', en: 'Manage interviews and candidate evaluation in recruitment.' }, actions: [{ ar: 'فتح التوظيف', en: 'Open recruitment', linked: '/recruitment' }] },
      { key: 'offers', label: { ar: 'العروض والتعيين', en: 'Offers and hiring' }, icon: <Icon name="file" />, description: { ar: 'العروض تُدار ضمن تفاصيل طلب التوظيف والمرشح المرتبط به.', en: 'Offers are managed from the related requisition and candidate details.' }, actions: [{ ar: 'فتح طلبات التوظيف', en: 'Open recruitment', linked: '/recruitment' }] },
      { key: 'hiring-requests', label: { ar: 'طلبات التعيين', en: 'Hiring requests' }, icon: <Icon name="clipboard" />, description: { ar: 'مراجعة مراحل طلبات التعيين دون تنفيذ كتابة غير موثقة.', en: 'Review hiring stages without undocumented writes.' }, actions: [{ ar: 'فتح طلبات التعيين', en: 'Open hiring requests', linked: '/hiring-requests' }] },
      { key: 'performance', label: { ar: 'إدارة الأداء', en: 'Performance' }, icon: <Icon name="bar" />, description: { ar: 'الأهداف والتقييمات وخطط تحسين الأداء.', en: 'Goals, reviews, and performance improvement plans.' }, actions: [], inDevelopment: true },
      { key: 'training', label: { ar: 'التدريب والتطوير', en: 'Training and development' }, icon: <Icon name="users" />, description: { ar: 'البرامج التدريبية والمهارات وخطط التطوير.', en: 'Training programs, skills, and development plans.' }, actions: [], inDevelopment: true },
      { key: 'benefits', label: { ar: 'المزايا والتأمينات', en: 'Benefits and insurance' }, icon: <Icon name="settings" />, description: { ar: 'مزايا الموظفين والتأمينات.', en: 'Employee benefits and insurance.' }, actions: [], inDevelopment: true },
      { key: 'payroll', label: { ar: 'الرواتب والتعويضات', en: 'Payroll and compensation' }, icon: <Icon name="file" />, description: { ar: 'بيانات الرواتب والتعويضات ضمن الصلاحيات المعتمدة.', en: 'Payroll and compensation within approved access.' }, actions: [], inDevelopment: true },
      { key: 'offboarding', label: { ar: 'إنهاء الخدمة', en: 'Offboarding' }, icon: <Icon name="inbox" />, description: { ar: 'إجراءات إنهاء الخدمة وسجل المخالصة.', en: 'Employment separation and clearance workflow.' }, actions: [], inDevelopment: true },
      { key: 'reports', label: { ar: 'التقارير والإحصائيات', en: 'Reports and analytics' }, icon: <Icon name="bar" />, description: { ar: 'مؤشرات تقرير الموارد البشرية من Backend.', en: 'HR dashboard metrics from the Backend report.' }, actions: [] },
      { key: 'system', label: { ar: 'دليل المكونات', en: 'Design system' }, icon: <Icon name="settings" />, description: { ar: 'معاينة داخلية لمكونات الواجهة وحالاتها دون تغيير بيانات النظام.', en: 'Internal preview of interface components and states without changing system data.' }, actions: [] },
      { key: 'internal-preview', label: { ar: 'حالة تجريبية داخلية', en: 'Internal test state' }, icon: <Icon name="settings" />, description: { ar: 'معاينة حالات الواجهة محليًا دون إرسال طلبات أو تعديل بيانات.', en: 'Preview interface states locally without sending requests or changing data.' }, actions: [] },
    ],
    'finance.manager': [
      dashboard,
      { key: 'budgets', label: { ar: 'الميزانيات', en: 'Budgets' }, icon: <Icon name="bar" />, description: { ar: 'مراقبة إعداد الميزانيات واعتمادها عند توفر API موثق.', en: 'Monitor budgets when a documented API exists.' }, actions: [{ ar: 'إنشاء ميزانية', en: 'Create budget' }, { ar: 'اعتماد الميزانية', en: 'Approve budget' }] },
      { key: 'expenses', label: { ar: 'المصروفات', en: 'Expenses' }, icon: <Icon name="clipboard" />, description: { ar: 'تسجيل ومراجعة المصروفات من واجهة معاينة آمنة.', en: 'Record and review expenses in a safe preview.' }, actions: [{ ar: 'تسجيل مصروف', en: 'Record expense' }, { ar: 'تصدير المصروفات', en: 'Export expenses' }] },
      { key: 'reports', label: { ar: 'التقارير المالية', en: 'Financial reports' }, icon: <Icon name="folder" />, description: { ar: 'عرض تقارير مالية فقط عند تأكيد مصدرها وصلاحيتها.', en: 'Display financial reports only after source and permission are confirmed.' }, actions: [{ ar: 'عرض التقرير', en: 'View report' }] },
    ],
    'project.manager': [
      dashboard,
      { key: 'projects', label: { ar: 'المشاريع', en: 'Projects' }, icon: <Icon name="folder" />, description: { ar: 'المحفظة التنفيذية والتقدم والربط بالمشروع.', en: 'Project portfolio, progress, and project assignment.' }, actions: [{ ar: 'إنشاء مشروع', en: 'Create project' }, { ar: 'تعيين مدير', en: 'Assign manager' }] },
      { key: 'tasks', label: { ar: 'المهام', en: 'Tasks' }, icon: <Icon name="clipboard" />, description: { ar: 'متابعة المهام والتكليفات بعد تأكيد API العمل.', en: 'Monitor tasks after task API contracts are confirmed.' }, actions: [{ ar: 'إنشاء مهمة', en: 'Create task' }, { ar: 'تغيير الحالة', en: 'Change status' }] },
      { key: 'reports', label: { ar: 'تقارير المشاريع', en: 'Project reports' }, icon: <Icon name="bar" />, description: { ar: 'ملخص تنفيذي للمشاريع والمخاطر والإنجاز.', en: 'Executive project, risk, and completion summary.' }, actions: [{ ar: 'تصدير التقرير', en: 'Export report' }] },
    ],
    'team.lead': [
      dashboard,
      { key: 'team', label: { ar: 'فريقي', en: 'My team' }, icon: <Icon name="users" />, description: { ar: 'عرض أعضاء الفريق وتوزيع العمل المتاح.', en: 'View team members and available work assignments.' }, actions: [{ ar: 'إضافة عضو', en: 'Add member' }, { ar: 'عرض العضوية', en: 'View membership' }] },
      { key: 'tasks', label: { ar: 'المهام', en: 'Tasks' }, icon: <Icon name="clipboard" />, description: { ar: 'إنشاء المهام وتعيين المنفذين وتحديث الحالات.', en: 'Create tasks, assign owners, and update status.' }, actions: [{ ar: 'إنشاء مهمة', en: 'Create task' }, { ar: 'تعيين منفذ', en: 'Assign owner' }, { ar: 'تغيير الحالة', en: 'Change status' }] },
      { key: 'reports', label: { ar: 'تقارير الفريق', en: 'Team reports' }, icon: <Icon name="bar" />, description: { ar: 'تجميع بيانات الإنجاز بعد تأكيد المصدر.', en: 'Aggregate completion data after source confirmation.' }, actions: [{ ar: 'تصدير التقرير', en: 'Export report' }] },
    ],
    employee: [
      dashboard,
      { key: 'profile', label: { ar: 'ملف الموظف', en: 'My profile' }, icon: <Icon name="users" />, description: { ar: 'تحتاج بيانات الملف الشخصي إلى واجهة ذاتية موثقة؛ لا تُستخدم قائمة الموظفين بديلًا عنها.', en: 'A documented self-service profile endpoint is required; the employee directory is not a substitute.' }, actions: [{ ar: 'عرض التفاصيل', en: 'View details' }] },
      { key: 'documents', label: { ar: 'مستنداتي', en: 'My documents' }, icon: <Icon name="file" />, description: { ar: 'لا توجد واجهة موثقة لجلب مستندات الموظف الحالي دون فتح قائمة الموظفين.', en: 'No documented endpoint retrieves the current employee’s documents without opening the employee directory.' }, actions: [{ ar: 'فتح المستندات', en: 'Open documents' }] },
      { key: 'tasks', label: { ar: 'مهامي', en: 'My tasks' }, icon: <Icon name="clipboard" />, description: { ar: 'مهام الموظف بانتظار عقد وخدمة موثقة.', en: 'Employee tasks await a documented service contract.' }, actions: [{ ar: 'عرض المهام', en: 'View tasks' }] },
    ],
    employees: [
      dashboard,
      { key: 'directory', label: { ar: 'قائمة الموظفين', en: 'Employee directory' }, icon: <Icon name="users" />, description: { ar: 'قائمة Employees الفعلية مرتبطة بـ Backend عند توفر صلاحية العرض.', en: 'The real employee directory is linked when view permission is available.' }, actions: [{ ar: 'فتح قائمة الموظفين', en: 'Open employee directory', linked: '/employees' }] },
      { key: 'documents', label: { ar: 'المستندات', en: 'Documents' }, icon: <Icon name="file" />, description: { ar: 'مستندات الموظف المعتمدة مع فصل التعارضات وتنزيلات موثقة.', en: 'Approved employee documents with isolated data and documented downloads.' }, actions: [{ ar: 'فتح المستندات', en: 'Open documents', linked: '/employees' }] },
      { key: 'reports', label: { ar: 'تقارير الموظفين', en: 'Employee reports' }, icon: <Icon name="bar" />, description: { ar: 'التقارير في وضع المعاينة لحين توفير API المصدر.', en: 'Reports remain preview-only until source APIs exist.' }, actions: [{ ar: 'تصدير التقرير', en: 'Export report' }] },
    ],
  }
  return previews[role]
}

function hrNavigationSection(key: string, lang: 'ar' | 'en'): string | undefined {
  const sections: Record<string, { ar: string; en: string }> = {
    dashboard: { ar: 'نظرة عامة', en: 'Overview' },
    employees: { ar: 'إدارة القوى العاملة', en: 'Workforce management' },
    organization: { ar: 'إدارة القوى العاملة', en: 'Workforce management' },
    leave: { ar: 'إدارة القوى العاملة', en: 'Workforce management' },
    attendance: { ar: 'إدارة القوى العاملة', en: 'Workforce management' },
    documents: { ar: 'إدارة القوى العاملة', en: 'Workforce management' },
    recruitment: { ar: 'التوظيف والاستقطاب', en: 'Recruitment' },
    jobs: { ar: 'التوظيف والاستقطاب', en: 'Recruitment' },
    interviews: { ar: 'التوظيف والاستقطاب', en: 'Recruitment' },
    offers: { ar: 'التوظيف والاستقطاب', en: 'Recruitment' },
    'hiring-requests': { ar: 'التوظيف والاستقطاب', en: 'Recruitment' },
    performance: { ar: 'تجربة الموظف', en: 'Employee experience' },
    training: { ar: 'تجربة الموظف', en: 'Employee experience' },
    benefits: { ar: 'تجربة الموظف', en: 'Employee experience' },
    payroll: { ar: 'تجربة الموظف', en: 'Employee experience' },
    offboarding: { ar: 'تجربة الموظف', en: 'Employee experience' },
    reports: { ar: 'التحليلات', en: 'Analytics' },
    system: { ar: 'التحليلات', en: 'Analytics' },
    'internal-preview': { ar: 'التحليلات', en: 'Analytics' },
  }
  return sections[key]?.[lang]
}

function DesignSystemPreview({ lang, mode }: { lang: 'ar' | 'en'; mode: 'components' | 'states' }) {
  type PreviewState = 'components' | 'loading' | 'empty' | 'error' | 'success'
  const [previewState, setPreviewState] = useState<PreviewState>('components')
  const [actionFeedback, setActionFeedback] = useState('')
  const isEnglish = lang === 'en'
  const samples: Array<{ key: PreviewState; label: string }> = isEnglish
    ? [
        { key: 'components', label: 'Components' },
        { key: 'loading', label: 'Loading state' },
        { key: 'empty', label: 'Empty state' },
        { key: 'error', label: 'Error state' },
        { key: 'success', label: 'Success example' },
      ]
    : [
        { key: 'components', label: 'المكونات' },
        { key: 'loading', label: 'حالة التحميل' },
        { key: 'empty', label: 'حالة فارغة' },
        { key: 'error', label: 'حالة خطأ' },
        { key: 'success', label: 'مثال نجاح' },
      ]

  return <section className="design-system-preview">
    <div className="dashboard-data-note" role="note">
      {isEnglish
        ? 'Internal visual sandbox only. It sends no API requests and does not save or change business data.'
        : 'مساحة معاينة داخلية فقط؛ لا ترسل طلبات API ولا تحفظ أو تغيّر بيانات العمل.'}
    </div>
    {mode === 'states' && <>
      <div className="hr-operations-tabs" role="group" aria-label={isEnglish ? 'Preview states' : 'حالات المعاينة'}>
        {samples.filter(({ key }) => key !== 'components').map(({ key, label }) => <button
          key={key}
          type="button"
          className={`button ${previewState === key ? 'button-primary' : 'button-ghost'}`}
          aria-pressed={previewState === key}
          onClick={() => setPreviewState(key)}
        >{label}</button>)}
      </div>
      <section className="surface design-system-state" aria-live="polite">
        {previewState === 'loading' && <p role="status" aria-busy="true">
          {isEnglish ? 'Loading appearance preview; no request is running.' : 'معاينة شكل التحميل فقط؛ لا يوجد طلب جارٍ.'}
        </p>}
        {previewState === 'empty' && <p role="status">
          {isEnglish ? 'Empty state preview; no records were loaded.' : 'معاينة الحالة الفارغة؛ لم يتم تحميل سجلات.'}
        </p>}
        {previewState === 'error' && <p role="alert">
          {isEnglish ? 'Example error state only; no Backend request failed.' : 'مثال على حالة الخطأ فقط؛ لم يفشل أي طلب Backend.'}
        </p>}
        {previewState === 'success' && <p role="status">
          {isEnglish
            ? 'Success-state appearance preview only; no data was submitted or saved.'
            : 'معاينة شكل حالة النجاح فقط؛ لم تُرسل أو تُحفظ أي بيانات.'}
        </p>}
      </section>
    </>}
    {mode === 'components'
      ? <>
        <section className="surface design-system-card">
          <h2>{isEnglish ? 'Colors and typography' : 'الألوان والطباعة'}</h2>
          <div className="design-system-swatches">
            {(isEnglish
              ? [['Navy', '#111E33'], ['Teal', '#08766B'], ['Canvas', '#F4F7FB'], ['White', '#FFFFFF']]
              : [['الكحلي', '#111E33'], ['الأخضر البترولي', '#08766B'], ['الخلفية', '#F4F7FB'], ['الأبيض', '#FFFFFF']]
            ).map(([name, value]) => <div className="design-system-swatch" key={value}>
              <span style={{ backgroundColor: value }} />
              <strong>{name}</strong><code>{value}</code>
            </div>)}
          </div>
          <p className="design-system-heading-sample">{isEnglish ? 'Page heading · Manrope' : 'عنوان الصفحة · IBM Plex Sans Arabic'}</p>
          <p className="design-system-body-sample">{isEnglish ? 'Supporting text, form labels, and tables' : 'النص التوضيحي وعناوين الحقول والجداول'}</p>
        </section>
        <section className="surface design-system-card">
          <h2>{isEnglish ? 'Controls and status badges' : 'الأزرار والحالات والحقول'}</h2>
          <div className="design-system-controls">
            <button type="button" className="button button-primary" onClick={() => setPreviewState('success')}>
              {isEnglish ? 'Primary sample' : 'زر أساسي تجريبي'}
            </button>
            <button type="button" className="button button-ghost" onClick={() => setActionFeedback(isEnglish ? 'Local visual button preview only; no operation ran.' : 'معاينة شكل الزر محليًا فقط؛ لم تُنفذ أي عملية.')}>
              {isEnglish ? 'Secondary sample' : 'زر ثانوي تجريبي'}
            </button>
            <span className="workflow-status-badge">{isEnglish ? 'Approved' : 'معتمد'}</span>
            <span className="workflow-status-badge">{isEnglish ? 'In review' : 'قيد المراجعة'}</span>
          </div>
          <label className="design-system-field">
            <span>{isEnglish ? 'Text field sample' : 'حقل نصي تجريبي'}</span>
            <input type="text" placeholder={isEnglish ? 'Sample input' : 'مثال على إدخال البيانات'} />
          </label>
          {actionFeedback && <p className="design-system-body-sample" role="status">{actionFeedback}</p>}
        </section>
      </>
      : null}
  </section>
}

export function UserRoleWorkspace({ role }: { role: UserWorkspaceRole }) {
  const { status, session, currentUser, expireSession, signOut } = useAuth()
  const { t, lang } = usePreferences()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  if (status !== 'authenticated' || !currentUser || !session || Date.parse(session.expiresAt) <= Date.now()) return <Navigate to="/" replace />
  if (session.mustChangePassword) return <Navigate to="/change-password" replace />
  if (!canAccessWorkspace(currentUser, role)) return <Navigate to="/access-denied" replace />

  // The zip design is the primary visual workspace for every verified role.
  // Backend feature routes remain separately protected in App.tsx.
  return <ZipDesignApp />

  const allPages = pagesForRole(role)
  const guardedHrFeature: Partial<Record<string, ProtectedFeature>> = {
    employees: 'employees',
    documents: 'employees',
    recruitment: 'recruitment',
    interviews: 'recruitment',
    offers: 'recruitment',
    'hiring-requests': 'hiringRequests',
    reports: 'reports',
    leave: 'leave',
    attendance: 'attendance',
  }
  const pages = allPages.filter((page) => {
    const feature = role === 'hr.manager' ? guardedHrFeature[page.key] : undefined
    return !feature || featurePermissionDecision(currentUser, feature) === 'allowed'
  })
  const base = `/${role === 'hr.manager' ? 'hr-manager'
    : role === 'finance.manager' ? 'finance-manager'
    : role === 'project.manager' ? 'project-manager'
    : role === 'team.lead' ? 'team-lead'
    : role === 'employees' ? 'employees-workspace'
    : role}`
  const internalVacancyDetail = role === 'hr.manager' && pathname.startsWith(`${base}/jobs/`)
  const navigation: WorkspaceNavigationItem[] = pages.map((page) => ({
    to: page.route ?? (page.key === 'dashboard' ? base : `${base}/${page.key}`),
    label: page.label[lang],
    icon: page.icon,
    section: role === 'hr.manager' ? hrNavigationSection(page.key, lang) : undefined,
    pinned: page.key === 'dashboard',
    disabled: page.inDevelopment,
    status: page.inDevelopment ? (lang === 'ar' ? 'قيد التطوير' : 'In development') : undefined,
  }))
  const active = pages.find((page) => pathname === (page.route ?? (page.key === 'dashboard' ? base : `${base}/${page.key}`)))
    ?? (internalVacancyDetail ? pages.find((page) => page.key === 'jobs') : undefined)
    ?? pages[0]

  const runAction = (action: PageDefinition['actions'][number]) => {
    if (action.linked) navigate(action.linked)
  }

  const linkedRouteCount = new Set(pages.flatMap((page) =>
    page.actions.flatMap((action) => action.linked ? [action.linked] : []))).size
  const previewActionCount = pages.reduce((count, page) =>
    count + page.actions.filter((action) => !action.linked).length, 0)
  const metrics = active.key === 'dashboard'
    ? [
        { label: lang === 'ar' ? 'الوحدات المتاحة' : 'Available units', value: String(navigation.length) },
        { label: lang === 'ar' ? 'مسارات Backend المرتبطة' : 'Linked Backend routes', value: String(linkedRouteCount) },
        { label: lang === 'ar' ? 'إجراءات المعاينة' : 'Preview actions', value: String(previewActionCount) },
      ]
    : []

  const displayName = currentUser!.fullName?.trim() || currentUser!.username?.trim() || t('auth.sessionActive')
  const showHrDashboard = role === 'hr.manager' && (active.key === 'dashboard' || active.key === 'reports')
  const embeddedVacancyPage = active.key === 'jobs' || internalVacancyDetail
  return <WorkspaceShell
    navigation={navigation}
    breadcrumb={active.label[lang]}
    currentUserName={displayName}
    currentUserRole={roleName(role, lang)}
    onSignOut={signOut}
    session={session!}
    onUnauthorized={expireSession}
    designSystemTo={role === 'hr.manager' ? `${base}/system` : undefined}
  >
    <div className="page role-workspace-page">
      {!showHrDashboard && !embeddedVacancyPage && <div className="page-header">
        <div>
          <div className="eyebrow">{roleName(role, lang)} / {lang === 'ar' ? 'مساحة العمل' : 'Workspace'}</div>
          <h1>{active.label[lang]}</h1>
          <p>{active.description[lang]}</p>
        </div>
      </div>}
      {!showHrDashboard && !embeddedVacancyPage && active.key !== 'dashboard' && <Link className="back-link" to={base}>
        <span aria-hidden="true">←</span>{lang === 'ar' ? 'العودة إلى لوحة التحكم' : 'Back to dashboard'}
      </Link>}
      {!embeddedVacancyPage && active.key !== 'system' && <p className="dashboard-data-note role-preview-disclaimer" role="note">
        {role === 'hr.manager'
          ? (lang === 'ar'
            ? 'تظهر الوحدات وفق الدور الموثق، لكن الدور وحده لا يمنح صلاحية تشغيلية. تقرأ لوحة المؤشرات البيانات من Backend، وتتحقق كل وحدة مرتبطة من الصلاحية والنطاق بشكل مستقل.'
            : 'Modules are shown for the verified role, but the role alone grants no operational permission. Dashboard metrics come from the Backend; every linked module checks permission and scope independently.')
          : (lang === 'ar'
            ? `هذه معاينة لواجهة «${roleName(role, lang)}» فقط؛ ظهورها مبني على الدور الموثق في الجلسة ولا يمنح صلاحية تشغيلية. الروابط إلى وظائف Backend تتحقق من الصلاحية والنطاق بشكل مستقل.`
            : `This is a UI preview for “${roleName(role, lang)}” only; visibility uses the role claim in the authenticated session and grants no operational permissions. Backend routes independently enforce permissions and scope.`)}
      </p>}
      {active.key === 'dashboard' && role !== 'hr.manager' && <section className="metrics-grid role-metrics" aria-label={lang === 'ar' ? 'ملخص الوحدة' : 'Unit summary'}>
        {metrics.map((metric) => <article className="metric-card" key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong></article>)}
      </section>}
      {active.key === 'system'
        ? <DesignSystemPreview lang={lang} mode="components" />
        : active.key === 'internal-preview'
          ? <DesignSystemPreview lang={lang} mode="states" />
        : internalVacancyDetail
          ? <VacancyDetailPage embedded basePath={`${base}/jobs`} />
          : active.key === 'jobs'
            ? <VacanciesPage embedded basePath={`${base}/jobs`} />
        : showHrDashboard
        ? active.key === 'dashboard'
          ? <ZipDesignApp />
          : <HrDashboardPage
          session={session!}
          onUnauthorized={expireSession}
          canViewReports={featurePermissionDecision(currentUser, 'reports') === 'allowed'}
          canOpenEmployees={featurePermissionDecision(currentUser, 'employees') === 'allowed'}
          canOpenRecruitment={featurePermissionDecision(currentUser, 'recruitment') === 'allowed'}
          canOpenHiringRequests={featurePermissionDecision(currentUser, 'hiringRequests') === 'allowed'}
          heading={active.label[lang]}
          onOpenEmployees={() => navigate('/employees')}
          onOpenRecruitment={() => navigate('/recruitment')}
          onOpenHiringRequests={() => navigate('/hiring-requests')}
        />
        : active.inDevelopment
          ? <section className="surface role-action-card role-development-state" role="status">
            <div className="section-head">
              <div><span className="section-kicker">{lang === 'ar' ? 'حالة الوحدة' : 'Module status'}</span><h2>{lang === 'ar' ? 'قيد التطوير' : 'In development'}</h2></div>
              <span className="workflow-status-badge">{lang === 'ar' ? 'غير متاح للتنفيذ' : 'Not executable'}</span>
            </div>
            <p>{active.description[lang]}</p>
            <p>{lang === 'ar'
              ? 'لا يتوفر لهذه الوحدة حاليًا مسار API موثق ومتكامل في المشروع؛ لذلك لا توجد أزرار كتابة أو نجاح محلي.'
              : 'This module does not yet have a documented, integrated API route in the project; write actions and local success states are therefore unavailable.'}</p>
          </section>
          : <section className="surface role-action-card">
          <div className="section-head">
            <div><span className="section-kicker">{lang === 'ar' ? 'الإجراءات المتاحة' : 'Available actions'}</span><h2>{lang === 'ar' ? 'أقسام الصفحة' : 'Page sections'}</h2></div>
          </div>
          <div className="role-action-grid">
            {active.actions.map((action) => <div className="role-action-item" key={action[lang]}>
              <button
                type="button"
                className={action.linked ? 'button button-primary' : 'button button-ghost'}
                disabled={!action.linked}
                onClick={() => runAction(action)}
              >
                {action[lang]}{action.linked ? ' · Backend' : ''}
              </button>
              {!action.linked && <span className="role-action-status" role="note">
                {lang === 'ar' ? 'قيد التطوير' : 'In development'}
              </span>}
            </div>)}
          </div>
        </section>}
      {role !== 'hr.manager' && active.key !== 'dashboard' && <section className="surface role-detail-card">
        <h2>{lang === 'ar' ? 'حالة المكون' : 'Component status'}</h2>
        <p>{active.actions.some((action) => action.linked)
          ? (lang === 'ar' ? 'هذا المكون مرتبط بمسار موجود؛ استخدم الزر أعلاه للفتح.' : 'This component uses an existing route; use the button above to open it.')
          : (lang === 'ar' ? 'واجهة معاينة مكتملة بصريًا، والربط بالـ Backend غير موثق بعد.' : 'The interface is visually complete; Backend integration is not documented yet.')}</p>
      </section>}
    </div>
  </WorkspaceShell>
}
