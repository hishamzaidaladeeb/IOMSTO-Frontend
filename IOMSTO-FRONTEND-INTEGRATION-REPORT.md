# تقرير تحويل IOMSTO إلى Frontend قابل للربط مع Backend REST

> **تحديث 2026-12-27:** هذا التقرير التاريخي مكمّل بوثيقة Backend الحالية `docs/IOMSTO_FRONTEND_INTEGRATION_HANDOFF.md` في مستودع EOMS-Backend. الفقرات التي تصف العقد بأنه غير متاح تعكس حالة ما قبل تسليم Backend، وليست وصفًا للحالة الحالية.

## ملخص التنفيذ

تم تحويل المشروع من واجهة تعتمد على سجلات وحسابات مولّدة داخل المتصفح إلى واجهة خالية من بيانات التشغيل المحلية، مع طبقة مركزية مهيأة للتعامل مع ASP.NET Core REST APIs. لم يتم إنشاء Backend، ولم يتم افتراض عقد إنتاجية غير موثقة. عند غياب `VITE_API_BASE_URL` أو عدم توفر Endpoint مؤكد، تعرض الواجهة حالة خطأ واضحة أو حالة فراغ، ولا تعرض نجاحًا وهميًا.

التصميم المرئي، أسماء الصفحات، مكونات الجداول والنماذج والفلاتر، وبنية التنقل بقيت كما هي قدر الإمكان. أزيلت فقط عناصر حسابات العرض وبيانات السجلات المصطنعة، لأنها كانت مصدر بيانات تجريبي لا يصلح للإنتاج.

## الملفات المعدلة أو المضافة

### طبقات المعمارية الجديدة

- `src/types/hr.ts`: أنواع `Employee` و`Entry` و`Audit` ودوال التاريخ المحايدة.
- `src/config/app.ts`: `VITE_API_BASE_URL` ونسخة API ومدة انتهاء الطلب.
- `src/config/ui.ts`: تعريفات القوائم والوحدات وحقول النماذج فقط، بلا سجلات أو أشخاص أو أرقام تشغيلية.
- `src/api/httpClient.ts`: عميل HTTP مركزي، JSON/FormData، timeout، `Authorization: Bearer`، تحليل الأخطاء، ومعالجة `401/403`.
- `src/api/authTokenStore.ts`: تخزين/حذف Access Token في `sessionStorage`.
- `src/api/errors.ts`: `ApiError` ورسائل موحدة لأخطاء الاتصال والصلاحيات.
- `src/api/services.ts`: واجهات API الخاصة بالمصادقة والموظفين والسجلات والتوظيف والحضور والمشاريع والمعاملات والإعدادات.
- `src/hooks/useApiResource.ts`: حالة مشتركة للتحميل والخطأ وإعادة التحميل دون fallback data.
- `src/state/appState.ts`: حالة تطبيق فارغة صراحة؛ لا تقوم بتوليد أي بيانات بديلة.
- `src/services/identity.ts`: أنواع الحسابات والأدوار ومساعدات نطاق القراءة، مع منع العمليات التي لا تملك Endpoint موثقًا.
- `src/services/operations.ts`: أنواع الحضور والمشاريع وقواعد النطاق والدوال الحسابية المحايدة، دون سجلات أولية.
- `src/services/transactions.ts`: أنواع الطلبات والمطالبات ومساعدات التحقق، دون `seed` أو معاملات أولية.
- `src/services/employees.ts`: مفاتيح موارد ملف الموظف، دون إنشاء سجلات في المتصفح.
- `src/services/payroll.ts`: حساب صافي لقيم واردة من DTO فقط، دون توليد كشوف.

### ملفات التطبيق التي تم تحديثها

- `src/App.tsx`: إزالة التهيئة المحلية والحسابات التجريبية والانتظار الاصطناعي؛ المصادقة تستخدم `authApi` وتحفظ التوكن بعد نجاح الرد فقط. عمليات الكتابة غير المؤكدة ترجع خطأ API واضحًا بدل تحديث الذاكرة أو إظهار نجاح.
- `src/Attendance.tsx`, `src/Projects.tsx`, `src/Services.tsx`, `src/OperationsSettings.tsx`: تستمر في عرض نفس المسارات والمكونات، لكن نقاط الكتابة تمر عبر callbacks جاهزة للربط أو تتوقف برسالة Endpoint غير موفر.
- `src/HrWorkspace.tsx`, `src/Payroll.tsx`, `src/RoleDashboard.tsx`, `src/hr-components.tsx`, `src/operations-ui.tsx`: إزالة عبارات العرض التجريبي وتوحيد الحالات الفارغة/المعلّقة.
- `tests/role-access.cjs`: أصبح اختبار smoke معماريًا يتحقق من عدم وجود مصادر demo/fixture/seed أو حسابات اختبار، ومن وجود طبقات API الأساسية.
- `.env.example`: متغيرات إعداد Backend.

### ملفات حُذفت

تم حذف الملفات التي كانت تحتوي على بيانات أو مولدات العرض:

- `src/hr-data.ts`
- `src/hr-demo.ts`
- `src/iomsto-demo.ts`
- `src/operations-demo.ts`
- `src/payroll-fixtures.ts`
- `src/services-demo.ts`

## البيانات التجريبية التي أزيلت ومصادرها

أزيلت بالكامل مصفوفات الموظفين والسجلات والرواتب والحضور والمشاريع والمخاطر والمهام والطلبات والمطالبات، بالإضافة إلى حسابات الأدوار التسعة وكلمات المرور وروابط الدعوة المحلية. أزيلت كذلك مولدات `seedServices` و`payrollFixtures` و`loadDemoWorkspace` و`buildDemoEmployee` و`demoEmployeeRecords` و`demoWait`.

لم يتم وضع بيانات فارغة تشبه بيانات الإنتاج؛ الحالة الابتدائية الآن فارغة وتنتظر API. توجد فقط تعريفات UI ثابتة مثل عناوين الوحدات وأسماء الحقول والأيقونات، وهي ليست سجلات أعمال.

## المعمارية الجديدة

```text
Pages / UI
  └─ App.tsx, Attendance.tsx, Projects.tsx, Services.tsx, HrWorkspace.tsx
      └─ domain helpers
          └─ src/services/* + src/types/*
              └─ src/api/services.ts
                  └─ src/api/httpClient.ts
                      └─ ASP.NET Core REST API
```

الإعدادات في `src/config`، حالة الواجهة العامة في `src/state`، وحالات التحميل والخطأ القابلة لإعادة الاستخدام في `src/hooks`. لا ينبغي لأي Page أن ينشئ DTO أو يستدعي `fetch` مباشرة.

## خريطة Endpoint المطلوبة

العقد المؤكدة الحالية موثقة في handoff المذكور أعلاه، وتستهلك الواجهة فعليًا المصادقة، الموظفين، طلبات الاحتياج، طلبات إنشاء الموظفين، الإشعارات ولوحات HR. ما عدا ذلك يبقى غير مفعّل حتى يثبت عقده:

| المجال | المسار الموضوعي في طبقة API | الحالة | المطلوب من فريق Backend |
|---|---|---|---|
| المصادقة | `POST /api/auth/login`, `GET /api/auth/me`, تدفقات كلمة المرور والتفعيل | موصول | JWT و`AccessScope` والصلاحيات من Backend؛ لا يوجد logout أو refresh endpoint مثبت |
| الموظفون | `GET /employees`, `GET /employees/{id}`, `POST /employees`, `PUT /employees/{id}` | غير مؤكد | DTOs، paging/filter، permission codes، ربط طلب التوظيف |
| موارد HR | `GET /{resource}` | غير مؤكد | Endpoint مستقل لكل مورد، DTO، paging، حالات وصلاحيات |
| التوظيف | `GET /hiring-requests`, `POST /hiring-requests`, `POST /hiring-requests/{id}/decision` | غير مؤكد | مراحل workflow الفعلية، القرار، السبب، المعيّن، permission/scope |
| الحضور | `GET /attendance`, `POST /attendance`, `GET /attendance/corrections` | غير مؤكد | DTO الحدث، clock-in/out، التصحيح، الموافقات، نطاق الوصول |
| المشاريع | `GET /projects`, `POST /projects` | غير مؤكد | عمليات التحديث والمهام والمخاطر والتكلفة، وقيود الدور |
| الطلبات/المطالبات | `GET/POST /services` و`GET/POST /claims`، و`POST /{unit}/{id}/actions` | غير مؤكد | أنواع الطلبات، رفع الملفات، خطوات الإسناد، الصرف، الحالات |
| إعدادات التشغيل | `GET/PUT /settings/operations` | غير مؤكد | هل توجد هذه الموارد؟ ومن يملك صلاحية تغيير السياسة؟ |
| الإشعارات | `/api/notifications` وعمليات القراءة | موصول | REST مصدر الحقيقة؛ SignalR موثق كإشارة تحديث |
| الدعوات/كلمة المرور | `/api/employees/{id}/account-invitations` و`/api/auth/*` | موصول جزئيًا | رابط البريد/الرمز يظل صادرًا من Backend ولا يُولّد محليًا |

## الأزرار والعمليات الجاهزة للربط

تم الحفاظ على الأزرار والواجهات الحالية، ومنها تسجيل الدخول، استعادة كلمة المرور، التفعيل، إنشاء الموظف، طلب التوظيف، قرارات الطلب، الحضور والتصحيح، المشاريع والمهام، الطلبات والمطالبات، إعدادات التشغيل، وتغيير كلمة المرور.

العمليات التي لها خدمة API منظمة يمكن ربطها مباشرة بعد تثبيت العقد: `authApi`, `employeesApi`, `hiringApi`, `attendanceApi`, `projectsApi`, `transactionsApi`, و`settingsApi`. أما العمليات التي لا يوجد لها عقد مؤكد فتتوقف برسالة واضحة بدل تعديل state أو عرض Toast نجاح.

## الحالات التي تم الحفاظ عليها أو تجهيزها

- Loading: موجودة في النماذج و`useApiResource` وعميل HTTP.
- Empty: الحالة الابتدائية فارغة، والجداول/الصفحات لا تستبدلها ببيانات مصطنعة.
- Error: `ApiError` و`apiErrorMessage` مع رسائل 401/403/الاتصال.
- Success: لا يظهر نجاح عملية كتابة إلا في موضع إنشاء الموظف بعد `employeesApi.create` وإرجاع DTO؛ بقية العمليات غير المؤكدة تتوقف برسالة TODO واضحة.

## نقاط تحتاج قرارًا من Backend

1. تزويد OpenAPI أو ملفات Controllers/DTOs وسياسات الصلاحية الفعلية.
2. تثبيت أسماء المسارات، النسخة، pagination، envelope، وأكواد الأخطاء.
3. تثبيت شكل المصادقة: JWT، refresh token، مدة التوكن، والـ claims.
4. تزويد permission codes وscopes بدل الاعتماد على اسم الدور فقط.
5. تحديد DTOs الحقيقية للموظف والتوظيف والحضور والمشروع والرواتب والطلبات.
6. تحديد عمليات الرفع والتنزيل، خصوصًا مستندات الموظفين ومرفقات المطالبات.
7. تحديد ما إذا كانت الإشعارات REST polling أم SignalR.
8. بعد استلام العقد، يجب ربط `useApiResource` داخل صفحات القراءة، وإضافة invalidation/refetch بعد كل mutation ناجح.

## التحقق المنفذ

تم تشغيل الأوامر التالية بنجاح:

```text
node tests/role-access.cjs
pnpm exec tsc --noEmit
pnpm run build
```

كما تم فحص `src` نصيًا للتأكد من عدم وجود مصادر `demo`, `mock`, `fixture`, `seed`، أو كلمات مرور/حسابات العرض القديمة.
