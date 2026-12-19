# خطوات التثبيت والتحقق على Windows (MUI)

هذه الخطوات لا يمكن تنفيذها من بيئة التطوير الحالية لأنها لا تصل إلى npm. نفّذها على جهاز له وصول إلى npm.

## 1. تجهيز البيئة
```powershell
node -v          # يجب أن يكون 20 أو أحدث
npm i -g pnpm    # إن لم يكن pnpm موجودًا
pnpm -v
```

## 2. تثبيت المشروع كما هو (قبل MUI)
```powershell
cd <مجلد IOMSTO_project>
pnpm install     # يستخدم pnpm-lock.yaml
pnpm exec tsc -p tsconfig.app.json --noEmit
pnpm exec tsc -p tsconfig.node.json --noEmit
pnpm build
```
إذا فشل `pnpm build` هنا فالمشكلة قبل MUI؛ أوقف الخطوات وأبلغ.

## 3. التحقق من الإصدارات قبل إضافة MUI
```powershell
pnpm view @mui/material version
pnpm view @mui/material@latest peerDependencies
pnpm view react version
```
تأكد أن `peerDependencies` لـ `@mui/material` تشمل React 19 (الإصدار المقفل 19.3.1). ثبّت الإصدار الذي يطابق ذلك.

## 4. إضافة MUI
```powershell
pnpm add @mui/material @emotion/react @emotion/styled
```
ثم راجع `package.json` والقفل: لا تُحدَّث إصدارات React أو Vite.

## 5. الاختبارات بعد كل مرحلة
```powershell
pnpm dev                                  # يعمل على http://127.0.0.1:3000 في نافذة أخرى
pnpm add -D playwright
pnpm exec playwright install chromium

$env:BASE="http://127.0.0.1:3000"
node tests/e2e/workflows.e2e.mjs          # متوقع 62/62
node tests/e2e/preferences.e2e.mjs        # متوقع 26/26
node tests/e2e/data-reports.e2e.mjs       # متوقع 14/14
node tests/e2e/projects.e2e.mjs           # متوقع 22/22
```
أعد `pnpm build` بعد كل مرحلة. لا تنتقل إلى المرحلة التالية إن فشل أي اختبار.

## 6. ترتيب الانتقال
اتبع `MUI_MIGRATION_PLAN.md` بالترتيب: المرحلة 0 (الثيم والتخطيط الأساسي) ثم المرحلة 1 (الأزرار والشارات) ثم 2 (النماذج والنوافذ) ثم 3 (الجداول والقائمة الجانبية على الهاتف) ثم 4 (التخطيط) ثم 5 (الرسوم).

## ملاحظة عن الاختبارات
اختبارات المتصفح تبحث عن نصوص وسمات مثل `aria-label` و`data-testid`. إذا استبدل MUI مكونًا فقد تتغير هذه السمات؛ عدّل الاختبار فقط بعد التأكد أن السلوك نفسه، ووثّق التعديل في التقرير.
