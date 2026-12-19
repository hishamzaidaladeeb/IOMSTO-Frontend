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
    manager: 'سارة العمري',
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
    manager: 'عمر الحربي',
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
    manager: 'ليان السالم',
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
    manager: 'محمد الكعبي',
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
  { type: 'approval', title: 'طلب اعتماد ينتظر المراجعة', detail: 'تعديل ميزانية مشروع PRJ-024', time: 'منذ 18 دقيقة', tone: 'amber' },
  { type: 'task', title: 'تم إسناد مهمة جديدة', detail: 'مراجعة خريطة الصلاحيات إلى فريق الهوية', time: 'منذ 42 دقيقة', tone: 'teal' },
  { type: 'risk', title: 'تم تسجيل مخاطرة', detail: 'تأخر اعتماد بيئة التكامل مع Gitea', time: 'اليوم، 09:20', tone: 'rose' },
  { type: 'report', title: 'اكتمل تقرير المتابعة', detail: 'التقرير الأسبوعي لمشروع PRJ-021', time: 'أمس، 16:45', tone: 'violet' },
]

export const chartData = [
  { label: 'أسبوع 1', value: 34 },
  { label: 'أسبوع 2', value: 41 },
  { label: 'أسبوع 3', value: 48 },
  { label: 'أسبوع 4', value: 56 },
  { label: 'أسبوع 5', value: 61 },
  { label: 'أسبوع 6', value: 68 },
]

export const teamMembers = [
  { name: 'سارة العمري', role: 'مديرة المشروع', initials: 'سع', color: 'teal' },
  { name: 'عمر الحربي', role: 'قائد الفريق التقني', initials: 'عه', color: 'violet' },
  { name: 'ليان السالم', role: 'محللة أعمال', initials: 'لس', color: 'amber' },
  { name: 'محمد الكعبي', role: 'مهندس تكامل', initials: 'مك', color: 'blue' },
  { name: 'نورة القحطاني', role: 'مصممة تجربة المستخدم', initials: 'نق', color: 'rose' },
]

export const projectTasks = [
  { id: 1, title: 'اعتماد نطاق المرحلة الأولى', owner: 'سارة العمري', status: 'منجز', date: '06 ديسمبر 2026', priority: 'عالية' },
  { id: 2, title: 'تجهيز نموذج طلب الخدمة', owner: 'نورة القحطاني', status: 'قيد التنفيذ', date: '11 ديسمبر 2026', priority: 'متوسطة' },
  { id: 3, title: 'ربط حالات الموافقة مع API', owner: 'عمر الحربي', status: 'قيد التنفيذ', date: '14 ديسمبر 2026', priority: 'عالية' },
  { id: 4, title: 'مراجعة صلاحيات مدير القسم', owner: 'ليان السالم', status: 'لم تبدأ', date: '18 ديسمبر 2026', priority: 'منخفضة' },
]
