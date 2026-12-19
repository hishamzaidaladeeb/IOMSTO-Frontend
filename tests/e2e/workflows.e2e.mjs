// IOMSTO prototype: functional and readability tests for all pages.
// Usage: BASE=http://127.0.0.1:3000 node tests/e2e/workflows.e2e.mjs
// Optional: PLAYWRIGHT_MODULE=<path to playwright>, CHROME_PATH=<path to chromium>
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { installMockAuthSession } from './auth-fixture.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`); };
const block = async (name, fn) => { try { await fn() } catch (e) { check(`${name} (aborted)`, false, e.message.split('\n')[0]) } };
const newPage = async (width = 1280) => {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  await installMockAuthSession(p);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource|fonts\.g/.test(m.text())) p.errors.push(m.text()) });
  return p;
};
const navTo = async (p, path) => { await p.click(`a.nav-item[href="${path}"]`); await p.waitForURL(`**${path}`); await p.waitForTimeout(120) };
const navBadge = async (p) => { const el = p.locator('a.nav-item[href="/requests"] em'); return (await el.count()) ? (await el.innerText()) : '0' };
const rowOf = (p, text) => p.locator(`tr:has-text("${text}")`).first();

// 1. Requests: approve, return (reason required), resubmit, reject (final), sidebar badge
await block('requests workflow', async () => {
  const p = await newPage();
  await p.goto(BASE + '/requests'); await p.waitForSelector('.projects-table');
  check('pending badge starts at ٣', (await navBadge(p)) === '٣', await navBadge(p));
  await rowOf(p, 'RQ-101').locator('button:has-text("قبول")').click();
  check('approve sets status مقبول', (await rowOf(p, 'RQ-101').innerText()).includes('مقبول'));
  check('approve removes actions on that row', (await rowOf(p, 'RQ-101').locator('button:has-text("قبول")').count()) === 0);
  check('badge drops to ٢ after approve', (await navBadge(p)) === '٢', await navBadge(p));

  await rowOf(p, 'RQ-102').locator('button:has-text("إعادة للتعديل")').click();
  await p.click('.modal button:has-text("تأكيد القرار")');
  check('return without reason shows validation error', (await p.locator('.modal .form-error').count()) === 1);
  check('return without reason keeps row pending', (await rowOf(p, 'RQ-102').innerText()).includes('بانتظار المراجعة'));
  await p.fill('.modal textarea', 'أحتاج تفاصيل أكثر عن الميزانية');
  await p.click('.modal button:has-text("تأكيد القرار")'); await p.waitForTimeout(120);
  check('return with reason sets معاد للتعديل', (await rowOf(p, 'RQ-102').innerText()).includes('معاد للتعديل'));
  check('decision note is shown on the request row', (await rowOf(p, 'RQ-102').innerText()).includes('أحتاج تفاصيل أكثر عن الميزانية'));
  await p.waitForTimeout(700);
  await rowOf(p, 'RQ-102').locator('button:has-text("إعادة الإرسال")').click();
  check('resubmit returns row to بانتظار المراجعة', (await rowOf(p, 'RQ-102').innerText()).includes('بانتظار المراجعة'));

  await rowOf(p, 'RQ-103').locator('button:has-text("رفض")').click();
  await p.fill('.modal textarea', 'الصلاحية تتجاوز نطاق المشروع');
  await p.click('.modal button:has-text("تأكيد القرار")'); await p.waitForTimeout(120);
  check('reject sets مرفوض and shows final decision', (await rowOf(p, 'RQ-103').innerText()).includes('قرار نهائي'));
  check('rejected request has no action buttons', (await rowOf(p, 'RQ-103').locator('button').count()) === 0);
  check('badge is ١ after approve + reject', (await navBadge(p)) === '١', await navBadge(p));

  await p.click('button:has-text("مرفوض")'); await p.waitForTimeout(80);
  check('status filter isolates rejected', (await p.locator('.projects-table tbody tr').count()) === 1);
  check('requests page has no page errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});

// 2. Notification popover opens the requests page
await block('notification link', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  await p.click('button[aria-label="الإشعارات"]');
  check('notification popover marks its entries as preview data', (await p.locator('.popover-demo-note').innerText()).includes('إشعارات معاينة ثابتة'));
  check('notification toggle exposes its expanded state', (await p.locator('button[aria-label="الإشعارات"]').getAttribute('aria-expanded')) === 'true');
  await p.click('button[aria-label="إغلاق الإشعارات"]');
  check('notification close button closes the popover', (await p.locator('.notification-popover').count()) === 0);
  check('notification toggle reports collapsed state', (await p.locator('button[aria-label="الإشعارات"]').getAttribute('aria-expanded')) === 'false');
  await p.click('button[aria-label="الإشعارات"]');
  await p.click('.popover-link'); await p.waitForURL('**/requests');
  check('notification link navigates to requests', p.url().endsWith('/requests'));
  await p.close();
});

// 2b. Double click on a task action must advance it only one step
await block('task double click', async () => {
  const p = await newPage();
  await p.goto(BASE + '/tasks'); await p.waitForSelector('.projects-table');
  await rowOf(p, 'مراجعة صلاحيات مدير القسم').locator('button:has-text("بدء")').dblclick();
  await p.waitForTimeout(150);
  const text = await rowOf(p, 'مراجعة صلاحيات مدير القسم').innerText();
  check('double click on بدء does not finish the task', text.includes('قيد التنفيذ') && !text.includes('منجز'), text.split('\n').slice(-1)[0]);
  await p.close();
});

// 3. Tasks: advance status, dashboard metric follows state, search and filter
await block('tasks workflow', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  const metric = async () => (await p.locator('.metric-card').nth(1).locator('strong').innerText());
  const before = await metric();
  await navTo(p, '/tasks');
  check('tasks page shows four tasks', (await p.locator('.projects-table tbody tr').count()) === 4);
  await rowOf(p, 'مراجعة صلاحيات مدير القسم').locator('button:has-text("بدء")').click();
  check('start moves task to قيد التنفيذ', (await rowOf(p, 'مراجعة صلاحيات مدير القسم').innerText()).includes('قيد التنفيذ'));
  await rowOf(p, 'تجهيز نموذج طلب الخدمة').locator('button:has-text("إنهاء")').click();
  check('finish moves task to منجز', (await rowOf(p, 'تجهيز نموذج طلب الخدمة').innerText()).includes('منجز'));
  await navTo(p, '/');
  check('dashboard counts start and finish (٣ started, ١ finished: net ٢)', (await metric()) === '٢', await metric());
  await navTo(p, '/tasks');
  await p.fill('input[aria-label="البحث في المهام"]', 'الصلاحيات');
  check('search narrows to one task', (await p.locator('.projects-table tbody tr').count()) === 1);
  await p.fill('input[aria-label="البحث في المهام"]', 'لا يوجد هذا');
  check('empty search shows empty state', (await p.locator('.empty-state').count()) === 1);
  await p.fill('input[aria-label="البحث في المهام"]', '');
  await p.click('.filter-chip:has-text("منجز")');
  check('status filter منجز shows completed tasks', (await p.locator('.projects-table tbody tr').count()) === 2, `rows=${await p.locator('.projects-table tbody tr').count()}`);
  await navTo(p, '/');
  const after = await metric();
  check('dashboard in-progress metric before was ٢', before === '٢', before);
  check('dashboard in-progress metric after is derived from task state', after === '٢', after);
  check('tasks flow has no page errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});

// 4. Personnel search
await block('people search', async () => {
  const p = await newPage();
  await p.goto(BASE + '/people'); await p.waitForSelector('.projects-table');
  check('people list shows five members', (await p.locator('.projects-table tbody tr').count()) === 5);
  await p.fill('input[aria-label="البحث في الموظفين"]', 'مهندس');
  check('search by role finds integration engineer', (await p.locator('.projects-table tbody tr').count()) === 1 && (await p.locator('.projects-table tbody').innerText()).includes('ياسر محمد علي السري'));
  await p.fill('input[aria-label="البحث في الموظفين"]', 'zzz');
  check('no match shows empty state', (await p.locator('.empty-state').count()) === 1);
  check('people page has no page errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});

// 5. Project form: validation, double-submit guard, unsaved-changes guard
await block('project form validation', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects?new=1'); await p.waitForSelector('.modal');
  await p.fill('.modal input >> nth=0', 'مشروع تحقق');
  await p.locator('select[aria-label="مدير المشروع"], select[aria-label="Project manager"]').selectOption('هشام زيد ثابت الأديب');
  await p.fill('input[type="date"] >> nth=1', '2026-01-01');
  await p.click('button:has-text("حفظ المشروع التجريبي")');
  check('end date before start shows error', (await p.locator('.modal .form-error').innerText()).includes('بعد تاريخ البداية'));
  check('invalid form does not create project', (await p.locator('.modal').count()) === 1);
  await p.close();
});
await block('double submit', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects?new=1'); await p.waitForSelector('.modal');
  await p.fill('.modal input >> nth=0', 'مشروع نقرة مزدوجة');
  await p.locator('select[aria-label="مدير المشروع"], select[aria-label="Project manager"]').selectOption('هشام زيد ثابت الأديب');
  await p.locator('button:has-text("حفظ المشروع التجريبي")').dblclick();
  await p.waitForTimeout(200);
  check('double click shows the saved state, not the list', (await p.locator('.saved-panel').count()) === 1);
  check('double click keeps the user on the projects page', p.url().endsWith('/projects?new=1') || p.url().endsWith('/projects'), p.url());
  await p.click('.saved-panel button:has-text("إغلاق")'); await p.waitForTimeout(100);
  const count = await p.locator('.projects-table tbody tr:has-text("مشروع نقرة مزدوجة")').count();
  check('double click creates exactly one project', count === 1, `count=${count}`);
  check('double click page has no errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});
await block('unsaved changes guard', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects/atlas'); await p.waitForSelector('.project-detail-page h1');
  await p.click('button:has-text("تعديل")'); await p.waitForSelector('.modal');
  await p.fill('.modal input >> nth=0', 'تغيير غير محفوظ');
  await p.click('button[aria-label="إغلاق النموذج"]');
  check('closing with changes asks for confirmation', (await p.locator('.modal .form-error').innerText()).includes('تغييرات غير محفوظة'));
  await p.click('button:has-text("تجاهل التغييرات")'); await p.waitForTimeout(80);
  check('discard closes modal', (await p.locator('.modal').count()) === 0);
  check('discard keeps saved name', (await p.locator('.project-detail-page h1').innerText()) === 'منصة أطلس للخدمات الداخلية');
  await p.close();
});

// 6. Honest disabled controls (no fake actions)
await block('disabled controls', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  check('settings nav is disabled', await p.locator('button.nav-button:has-text("الإعدادات")').isDisabled());
  check('theme toggle is now functional (not disabled)', !(await p.locator('[data-testid="theme-toggle"]').isDisabled()));
  await p.goto(BASE + '/projects/atlas'); await p.waitForSelector('.project-detail-page h1');
  await p.click('.detail-tabs button:has-text("فريق")');
  check('add member is disabled', await p.locator('button:has-text("إضافة عضو")').isDisabled());
  await p.click('.detail-tabs button:has-text("الملفات")');
  check('file upload is disabled', await p.locator('button:has-text("رفع ملف")').isDisabled());
  await p.close();
});

// 7. Readability: computed font sizes
await block('typography', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects'); await p.waitForSelector('.projects-table');
  const sizes = await p.evaluate(() => {
    const px = (sel) => { const el = document.querySelector(sel); return el ? parseFloat(getComputedStyle(el).fontSize) : null };
    return { h1: px('.page-header h1'), td: px('.projects-table td'), th: px('.projects-table th'), body: px('body'), search: px('.search-field input') };
  });
  check('page title is at least 24px', sizes.h1 >= 24, `h1=${sizes.h1}`);
  check('table cells are at least 14px', sizes.td >= 14, `td=${sizes.td}`);
  check('table headers are at least 14px', sizes.th >= 14, `th=${sizes.th}`);
  check('body text is at least 16px', sizes.body >= 16, `body=${sizes.body}`);
  check('inputs are at least 15px', sizes.search >= 15, `input=${sizes.search}`);
  await p.close();
});

// 8. Layout: no page-level horizontal overflow at several widths
for (const width of [1440, 1024, 390]) {
  await block(`overflow ${width}px`, async () => {
    const p = await newPage(width);
    const routes = ['/', '/projects', '/projects/atlas', '/people', '/tasks', '/requests'];
    const bad = [];
    for (const route of routes) {
      await p.goto(BASE + route); await p.waitForTimeout(150);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) bad.push(`${route}:+${over}px`);
    }
    check(`no page-level horizontal overflow at ${width}px`, bad.length === 0, bad.join(' '));
    await p.close();
  });
}

// 9. Dashboard date is computed, not hard-coded
await block('dashboard date', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  const eyebrow = await p.locator('.dashboard-page .eyebrow').first().innerText();
  const expected = new Intl.DateTimeFormat('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  check('dashboard date matches device date', eyebrow === expected, `shown=${eyebrow} expected=${expected}`);
  await p.close();
});

// 10. Remaining controls: dashboard, projects list, detail navigation
await block('dashboard controls', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  await p.click('button:has-text("مشروع جديد")');
  await p.waitForSelector('.modal');
  check('dashboard new-project button opens the form', (await p.locator('#project-form-title').innerText()) === 'إنشاء مشروع جديد');
  await p.click('button[aria-label="إغلاق النموذج"]');
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  await p.click('.notice-banner button[aria-label="إخفاء التنبيه"]');
  check('notice banner can be dismissed', (await p.locator('.notice-banner').count()) === 0);
  await p.click('.activity-card a:has-text("التقارير المشتقة")'); await p.waitForURL('**/reports');
  check('preview activity links to derived reports, not a fake audit page', p.url().endsWith('/reports'));
  await p.close();
});
await block('general administration dashboard', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  check('dashboard states that admin permissions are not verifiable', (await p.locator('.notice-banner').innerText()).includes('لا يمكن التحقق من صلاحيات المدير العام'));
  check('dashboard shows 2 in-progress preview projects', (await p.locator('.metric-card').nth(0).locator('strong').innerText()) === '٢');
  check('dashboard shows 2 in-progress preview tasks', (await p.locator('.metric-card').nth(1).locator('strong').innerText()) === '٢');
  check('dashboard shows 5 preview team members', (await p.locator('.metric-card').nth(2).locator('strong').innerText()) === '٥');
  check('dashboard shows 3 pending preview requests', (await p.locator('.metric-card').nth(3).locator('strong').innerText()) === '٣');
  check('project status chart is derived from all 4 projects', (await p.locator('.dashboard-status-heading strong').allInnerTexts()).map((n) => Number(n.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)))).reduce((sum, n) => sum + n, 0) === 4);
  check('pending request list shows only the three preview requests', (await p.locator('section[aria-labelledby="dashboard-approvals-title"] .dashboard-queue-item').count()) === 3);
  await p.locator('.dashboard-queue-item').first().click(); await p.waitForURL('**/requests');
  check('request shortcut opens the existing requests page', p.url().endsWith('/requests'));
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  await p.locator('.dashboard-project-link').first().click(); await p.waitForURL('**/projects/atlas');
  check('project shortcut opens the matching project details', p.url().endsWith('/projects/atlas'));
  check('dashboard interactions produce no browser errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});
await block('projects list controls', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects'); await p.waitForSelector('.projects-table');
  const total = await p.locator('.projects-table tbody tr').count();
  await p.fill('input[aria-label="البحث في المشاريع"]', 'أطلس');
  check('search narrows project list', (await p.locator('.projects-table tbody tr').count()) === 1, `total=${total}`);
  await p.fill('input[aria-label="البحث في المشاريع"]', '');
  await p.click('button:has-text("الفلاتر")');
  await p.click('.filter-chip:has-text("مكتمل")');
  check('status filter مكتمل shows completed project', (await p.locator('.projects-table tbody tr').count()) === 1);
  await p.fill('input[aria-label="البحث في المشاريع"]', 'zzz');
  await p.click('button:has-text("مسح الفلاتر")');
  check('reset clears search and status', (await p.locator('input[aria-label="البحث في المشاريع"]').inputValue()) === '' && (await p.locator('.projects-table tbody tr').count()) === total);
  await p.click('.projects-table tbody tr >> nth=0'); await p.waitForURL('**/projects/*');
  check('row click opens project detail', /\/projects\/.+/.test(p.url()));
  await p.click('.back-link'); await p.waitForURL('**/projects');
  check('back link returns to projects', p.url().endsWith('/projects'));
  await p.close();
});
await block('detail tab links', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects/atlas'); await p.waitForSelector('.project-detail-page h1');
  await p.click('.detail-tasks-card button:has-text("كل المهام")');
  check('"all tasks" link opens the plan tab', (await p.locator('.detail-tabs button[aria-selected="true"]').innerText()).includes('المراحل'));
  await p.goto(BASE + '/projects/atlas'); await p.waitForSelector('.project-detail-page h1');
  await p.click('.detail-team-card button:has-text("إدارة الفريق")');
  check('"manage team" link opens the team tab', (await p.locator('.detail-tabs button[aria-selected="true"]').innerText()).includes('الفريق'));
  await p.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
