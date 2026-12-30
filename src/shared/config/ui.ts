// UI metadata only. Runtime records, departments, statuses, and lookup values come from REST APIs.
export const groups = [
  { title: 'نظرة عامة', items: [['dashboard', 'لوحة HR', 'grid']] },
  { title: 'إدارة الموظفين', items: [['employees', 'الموظفون', 'users'], ['organization', 'الهيكل التنظيمي', 'tree']] },
  { title: 'التوظيف والاستقطاب', items: [['needs', 'طلبات التوظيف', 'clipboard'], ['candidates', 'المرشحون', 'users'], ['interviews', 'المقابلات', 'message'], ['offers', 'العروض الوظيفية', 'award']] },
  { title: 'العمليات والتقارير', items: [['leave', 'الإجازات', 'calendar'], ['attendance', 'الحضور والانصراف', 'clock'], ['documents', 'مستندات الموظفين', 'file'], ['reports', 'التقارير', 'chart']] },
  { title: 'واجهات إضافية', items: [['jobs', 'الشواغر', 'briefcase'], ['performance', 'إدارة الأداء', 'trend'], ['training', 'التدريب والتطوير', 'award'], ['benefits', 'المزايا والتأمينات', 'shield'], ['payroll', 'الرواتب والتعويضات', 'file'], ['offboarding', 'إنهاء الخدمة', 'inbox']] },
] as const

export const modules: Record<string, { title: string; desc: string; action: string; field: string; statuses: string[] }> = {
  leave: { title: 'إدارة الإجازات', desc: 'تابع طلبات الإجازة وأرصدة الموظفين من مكان واحد.', action: 'طلب إجازة', field: 'نوع الإجازة', statuses: [] },
  attendance: { title: 'الحضور والانصراف', desc: 'راجع سجلات الدوام وحالات التأخر والغياب.', action: 'إضافة سجل', field: 'اسم السجل', statuses: [] },
  documents: { title: 'مستندات الموظفين', desc: 'نظّم مستندات الموظفين وراجع إصدارات الملفات.', action: 'رفع مستند', field: 'اسم المستند', statuses: [] },
  needs: { title: 'طلبات التوظيف', desc: 'أدر طلبات الاحتياج الوظيفي وتابع مراحل الموافقة.', action: 'طلب توظيف جديد', field: 'المسمى الوظيفي', statuses: [] },
  jobs: { title: 'الشواغر', desc: 'أدر الشواغر المفتوحة وطلبات الترشيح الداخلية.', action: 'إضافة شاغر', field: 'المسمى الوظيفي', statuses: [] },
  candidates: { title: 'المرشحون', desc: 'تابع طلبات المرشحين ومراحل الفرز الداخلي.', action: 'إضافة مرشح', field: 'الوظيفة المطلوبة', statuses: [] },
  interviews: { title: 'المقابلات والتقييم', desc: 'جدول المقابلات ووثّق تقييمات المرشحين.', action: 'جدولة مقابلة', field: 'عنوان المقابلة', statuses: [] },
  offers: { title: 'العروض الوظيفية', desc: 'تابع عروض العمل واستكمل إجراءات التعيين.', action: 'إنشاء عرض عمل', field: 'عنوان العرض', statuses: [] },
  orgUnits: { title: 'الإدارات والأقسام والمسميات', desc: 'إدارة دليل البنية التنظيمية.', action: 'إضافة عنصر تنظيمي', field: 'اسم العنصر', statuses: [] },
  performance: { title: 'إدارة الأداء', desc: 'تابع الأهداف والتقييمات الدورية وخطط تحسين الأداء.', action: 'إضافة تقييم', field: 'عنوان التقييم أو الخطة', statuses: [] },
  training: { title: 'التدريب والتطوير', desc: 'تابع البرامج التدريبية والمهارات وخطط التطوير المهني.', action: 'إضافة تسجيل تدريبي', field: 'اسم البرنامج', statuses: [] },
  benefits: { title: 'المزايا والتأمينات', desc: 'أدر التغطيات والمزايا والاستحقاقات الداخلية.', action: 'إضافة ميزة', field: 'اسم الميزة أو التأمين', statuses: [] },
  payroll: { title: 'الرواتب والتعويضات', desc: 'راجع مسيرات الرواتب والبدلات والخصومات والعمل الإضافي.', action: 'إضافة بند راتب', field: 'عنوان البند', statuses: [] },
  offboarding: { title: 'إنهاء الخدمة', desc: 'تابع الاستقالات وانتهاء العقود وتسليم العهد والمخالصة.', action: 'فتح حالة إنهاء خدمة', field: 'نوع إنهاء الخدمة', statuses: [] },
}

type Spec = [key: string, label: string, type?: string, required?: boolean]
export const formFields: Record<string, Spec[]> = {
  leave: [['start', 'تاريخ بدء الإجازة', 'date', true], ['end', 'تاريخ نهاية الإجازة', 'date', true]],
  needs: [['slots', 'عدد الوظائف', 'number', true], ['contract', 'نوع العقد'], ['justification', 'مبررات الاحتياج', 'textarea']],
  jobs: [['location', 'مقر العمل'], ['deadline', 'إغلاق التقديم', 'date'], ['requirements', 'متطلبات الوظيفة', 'textarea']],
  candidates: [['email', 'البريد الإلكتروني', 'email'], ['experience', 'سنوات الخبرة', 'number'], ['screening', 'ملاحظات الفرز', 'textarea']],
  interviews: [['schedule', 'تاريخ ووقت المقابلة', 'datetime-local', true], ['panel', 'لجنة المقابلة'], ['score', 'التقييم من 5', 'number'], ['feedback', 'ملاحظات المقابلة', 'textarea']],
  offers: [['salary', 'الراتب الشهري (ر.س)', 'number', true], ['start', 'تاريخ المباشرة', 'date', true], ['expiry', 'آخر موعد للرد', 'date', true], ['contract', 'نوع العقد', undefined, true]],
  attendance: [['in', 'وقت الحضور', 'time'], ['out', 'وقت الانصراف', 'time']],
  documents: [['expiry', 'تاريخ الانتهاء', 'date'], ['category', 'تصنيف المستند']],
  performance: [['cycle', 'فترة التقييم'], ['goals', 'الأهداف ومؤشرات القياس', 'textarea'], ['score', 'التقييم من 5', 'number'], ['plan', 'خطة تحسين الأداء', 'textarea']],
  training: [['provider', 'الجهة التدريبية'], ['start', 'تاريخ البداية', 'date'], ['hours', 'الساعات التدريبية', 'number'], ['skills', 'المهارات وخطة التطوير', 'textarea']],
  benefits: [['provider', 'مزود الخدمة'], ['policy', 'رقم الوثيقة أو الاستحقاق'], ['expiry', 'تاريخ انتهاء التغطية', 'date']],
  payroll: [['month', 'شهر المسير', 'month', true], ['base', 'الراتب الأساسي (ر.س)', 'number', true], ['allowance', 'البدلات (ر.س)', 'number'], ['overtime', 'العمل الإضافي (ر.س)', 'number'], ['deduction', 'الخصومات (ر.س)', 'number']],
  offboarding: [['last', 'آخر يوم عمل', 'date', true], ['assets', 'تسليم العهد', 'check'], ['clearance', 'اعتماد المخالصة', 'check']],
}
export const requestKinds = ['leave', 'needs'] as const
export const waiting = [] as const
