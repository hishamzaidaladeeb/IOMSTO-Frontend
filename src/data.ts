export type ProjectStatus = 'قيد التنفيذ' | 'مخطط' | 'متوقف مؤقتًا' | 'مكتمل'
export type ProjectPriority = 'عالية' | 'متوسطة' | 'منخفضة'

export type Project = {
  id: string
  code: string
  name: string
  description: string
  client: string
  product: string
  manager: string
  status: ProjectStatus
  priority: ProjectPriority
  startDate: string
  plannedEndDate: string
  progress: number
  budget: number
  spent: number
  currency: string
  teamSize: number
  milestones: number
  openTasks: number
  risks: number
  accent: 'teal' | 'amber' | 'violet' | 'blue'
}

export const demoProjects: Project[] = [
  {
    id: 'atlas',
    code: 'PRJ-024',
    name: 'منصة أطلس للخدمات الداخلية',
    description: 'توحيد طلبات الخدمات الداخلية وربط مسارات الموافقة بين الإدارات.',
    client: 'مؤسسة التقنية المتقدمة',
    product: 'بوابة الخدمات الداخلية',
    manager: 'هشام زيد ثابت الأديب',
    status: 'قيد التنفيذ',
    priority: 'عالية',
    startDate: '2026-09-01',
    plannedEndDate: '2027-02-28',
    progress: 68,
    budget: 86000,
    spent: 54700,
    currency: 'ر.س',
    teamSize: 9,
    milestones: 6,
    openTasks: 14,
    risks: 2,
    accent: 'teal',
  },
  {
    id: 'gitea-sync',
    code: 'PRJ-021',
    name: 'مزامنة مستودعات التطوير',
    description: 'ربط المشاريع والمهام بأحداث Gitea ومتابعة حالة المزامنة.',
    client: 'قسم المنتجات الرقمية',
    product: 'تكامل Gitea',
    manager: 'حمدي عبدالله ناصر جربان',
    status: 'قيد التنفيذ',
    priority: 'متوسطة',
    startDate: '2026-10-15',
    plannedEndDate: '2027-01-30',
    progress: 42,
    budget: 42000,
    spent: 18300,
    currency: 'ر.س',
    teamSize: 5,
    milestones: 4,
    openTasks: 11,
    risks: 1,
    accent: 'violet',
  },
  {
    id: 'people-hub',
    code: 'PRJ-019',
    name: 'مركز بيانات الموظفين',
    description: 'تحديث دورة حياة الموظف والوثائق والمهارات في سجل موحد.',
    client: 'الموارد البشرية',
    product: 'هوية وموارد بشرية',
    manager: 'خليل عادل الخولي',
    status: 'مخطط',
    priority: 'متوسطة',
    startDate: '2027-01-10',
    plannedEndDate: '2027-04-20',
    progress: 8,
    budget: 56000,
    spent: 6200,
    currency: 'ر.س',
    teamSize: 6,
    milestones: 5,
    openTasks: 6,
    risks: 0,
    accent: 'amber',
  },
  {
    id: 'insights',
    code: 'PRJ-014',
    name: 'مركز التقارير التشغيلية',
    description: 'تجميع مؤشرات المشاريع والطلبات في مساحة متابعة موحدة.',
    client: 'الإدارة التنفيذية',
    product: 'التقارير والخدمات المشتركة',
    manager: 'ياسر محمد علي السري',
    status: 'مكتمل',
    priority: 'منخفضة',
    startDate: '2026-05-01',
    plannedEndDate: '2026-08-31',
    progress: 100,
    budget: 31000,
    spent: 29800,
    currency: 'ر.س',
    teamSize: 4,
    milestones: 4,
    openTasks: 0,
    risks: 0,
    accent: 'blue',
  },
]

export const activity = [
  { type: 'approval', tone: 'amber' },
  { type: 'task', tone: 'teal' },
  { type: 'risk', tone: 'rose' },
  { type: 'report', tone: 'violet' },
] as const

export const teamMembers = [
  { name: 'هشام زيد ثابت الأديب', role: 'مدير مشروع', initials: 'هز', color: 'teal' },
  { name: 'حمدي عبدالله ناصر جربان', role: 'قائد الفريق التقني', initials: 'حع', color: 'violet' },
  { name: 'خليل عادل الخولي', role: 'محلل أعمال', initials: 'خع', color: 'amber' },
  { name: 'ياسر محمد علي السري', role: 'مهندس تكامل', initials: 'يم', color: 'blue' },
  { name: 'مروان عبد الملك الأنسي', role: 'مصمم تجربة المستخدم', initials: 'مع', color: 'rose' },
]

export const projectTasks: TaskItem[] = [
  { id: 1, title: 'اعتماد نطاق المرحلة الأولى', owner: 'هشام زيد ثابت الأديب', status: 'منجز', date: '06 ديسمبر 2026', priority: 'عالية' },
  { id: 2, title: 'تجهيز نموذج طلب الخدمة', owner: 'مروان عبد الملك الأنسي', status: 'قيد التنفيذ', date: '11 ديسمبر 2026', priority: 'متوسطة' },
  { id: 3, title: 'ربط حالات الموافقة مع API', owner: 'حمدي عبدالله ناصر جربان', status: 'قيد التنفيذ', date: '14 ديسمبر 2026', priority: 'عالية' },
  { id: 4, title: 'مراجعة صلاحيات مدير القسم', owner: 'خليل عادل الخولي', status: 'لم تبدأ', date: '18 ديسمبر 2026', priority: 'منخفضة' },
]

// ---- Tasks and approval requests (prototype: in-memory demo data, not stored) ----
export type TaskStatus = 'لم تبدأ' | 'قيد التنفيذ' | 'منجز'
export type TaskItem = { id: number; title: string; owner: string; status: TaskStatus; date: string; priority: ProjectPriority }

// Status labels follow the approval flow in the process diagram (submit / approve / return with reason / reject with reason / resubmit).
// The official status list is NOT confirmed by the documents; treat these as prototype values.
export type RequestStatus = 'بانتظار المراجعة' | 'معاد للتعديل' | 'مقبول' | 'مرفوض'
export type RequestItem = { id: string; title: string; type: string; projectCode: string; requester: string; submittedAt: string; status: RequestStatus; decisionNote?: string }

export const demoRequests: RequestItem[] = [
  { id: 'RQ-101', title: 'تعديل ميزانية مشروع منصة أطلس', type: 'تعديل ميزانية', projectCode: 'PRJ-024', requester: 'هشام زيد ثابت الأديب', submittedAt: '04 ديسمبر 2026', status: 'بانتظار المراجعة' },
  { id: 'RQ-102', title: 'اعتماد خطة المرحلة الثانية', type: 'اعتماد خطة', projectCode: 'PRJ-021', requester: 'حمدي عبدالله ناصر جربان', submittedAt: '03 ديسمبر 2026', status: 'بانتظار المراجعة' },
  { id: 'RQ-103', title: 'إضافة صلاحية عرض للفريق', type: 'صلاحيات', projectCode: 'PRJ-019', requester: 'خليل عادل الخولي', submittedAt: '05 ديسمبر 2026', status: 'بانتظار المراجعة' },
  { id: 'RQ-104', title: 'تمديد نهاية المرحلة الأولى', type: 'تمديد مدة', projectCode: 'PRJ-014', requester: 'ياسر محمد علي السري', submittedAt: '01 ديسمبر 2026', status: 'مقبول' },
  { id: 'RQ-105', title: 'تعديل نطاق التكامل مع Gitea', type: 'تعديل نطاق', projectCode: 'PRJ-024', requester: 'مروان عبد الملك الأنسي', submittedAt: '02 ديسمبر 2026', status: 'معاد للتعديل', decisionNote: 'ينقصه تحليل أثر التعديل على الميزانية.' },
]
