export type DemoProject = { id: string; name: string; team: string; status: string; progress: number; updated: string }
export type DemoTask = { id: string; title: string; project: string; priority: 'عالية' | 'متوسطة' | 'منخفضة'; status: 'قيد التنفيذ' | 'مراجعة' | 'لم تبدأ'; due: string }
export type DemoRequest = { id: string; type: string; date: string; status: 'قيد المراجعة' | 'معتمد' | 'مرفوض'; priority: 'عادية' | 'عالية'; details: string }
export type DemoNotification = { id: string; title: string; body: string; date: string; read: boolean }
export type DemoDocument = { id: string; name: string; category: string; project: string; updated: string }

export const demoProjects: DemoProject[] = [
  { id: 'PRJ-014', name: 'تطوير بوابة IOMSTO', team: 'فريق التطبيقات', status: 'نشط', progress: 72, updated: '2027-01-01' },
  { id: 'PRJ-009', name: 'تكامل نظام الحضور', team: 'فريق الأنظمة', status: 'قيد المراجعة', progress: 48, updated: '2026-12-29' },
  { id: 'PRJ-021', name: 'تحسين تجربة الموظف', team: 'فريق المنتجات', status: 'مخطط', progress: 18, updated: '2026-12-24' },
]

export const demoTasks: DemoTask[] = [
  { id: 'TSK-104', title: 'مراجعة واجهة لوحة الموظف', project: 'تطوير بوابة IOMSTO', priority: 'عالية', status: 'قيد التنفيذ', due: '2027-01-04' },
  { id: 'TSK-098', title: 'توثيق حقول الحضور', project: 'تكامل نظام الحضور', priority: 'متوسطة', status: 'مراجعة', due: '2027-01-07' },
  { id: 'TSK-087', title: 'إعداد خريطة رحلة الموظف', project: 'تحسين تجربة الموظف', priority: 'منخفضة', status: 'لم تبدأ', due: '2027-01-12' },
]

export const demoRequests: DemoRequest[] = [
  { id: 'REQ-302', type: 'إجازة سنوية', date: '2027-01-06', status: 'قيد المراجعة', priority: 'عادية', details: 'إجازة لمدة يومين' },
  { id: 'REQ-296', type: 'تعديل بيانات وظيفية', date: '2026-12-28', status: 'معتمد', priority: 'عادية', details: 'تحديث رقم الجوال' },
  { id: 'REQ-281', type: 'دعم تقني', date: '2026-12-21', status: 'مرفوض', priority: 'عالية', details: 'استبدال جهاز العمل' },
]

export const demoNotifications: DemoNotification[] = [
  { id: 'NTF-1', title: 'أُسندت إليك مهمة جديدة', body: 'مراجعة واجهة لوحة الموظف', date: '2027-01-02 09:15', read: false },
  { id: 'NTF-2', title: 'تم تحديث حالة طلبك', body: 'تم اعتماد طلب تعديل البيانات الوظيفية', date: '2027-01-01 14:30', read: false },
  { id: 'NTF-3', title: 'تذكير بموعد التسليم', body: 'توثيق حقول الحضور يستحق في 7 يناير', date: '2026-12-31 10:00', read: true },
]

export const demoDocuments: DemoDocument[] = [
  { id: 'DOC-11', name: 'دليل الموظف.pdf', category: 'سياسات', project: 'الموارد البشرية', updated: '2026-12-20' },
  { id: 'DOC-12', name: 'مواصفات تكامل الحضور.pdf', category: 'تقنية', project: 'تكامل نظام الحضور', updated: '2026-12-28' },
  { id: 'DOC-13', name: 'خطة إطلاق البوابة.docx', category: 'مشاريع', project: 'تطوير بوابة IOMSTO', updated: '2027-01-01' },
]

export const demoAttendance = [
  { date: '2027-01-02', in: '08:05', out: '16:20', hours: '8 س 15 د', status: 'حاضر' },
  { date: '2027-01-01', in: '08:12', out: '16:02', hours: '7 س 50 د', status: 'متأخر' },
  { date: '2026-12-31', in: '08:00', out: '16:10', hours: '8 س 10 د', status: 'حاضر' },
  { date: '2026-12-30', in: '—', out: '—', hours: '—', status: 'إجازة' },
]
