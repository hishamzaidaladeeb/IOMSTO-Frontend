// IOMSTO prototype: browser regression tests for the project module.
// Usage: BASE=http://127.0.0.1:3000 node e2e/projects.e2e.mjs  (dev server must be running)
// Optional: PLAYWRIGHT_MODULE=<path to playwright>, CHROME_PATH=<path to chromium>
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { installMockAuthSession } from './auth-fixture.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`); };
const block = async (name, fn) => { try { await fn() } catch (e) { check(name + ' (scenario aborted)', false, e.message.split('\n')[0]) } };
const newPage = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 900 } }); await installMockAuthSession(p); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(m.text())) p.errors.push(m.text()); }); return p; };

// 1. Edit persists in-session and shows on list
await block('edit persists', async () => {
  const page = await newPage();
  await page.goto(BASE + '/projects/atlas'); await page.waitForSelector('.project-detail-page h1');
  await page.click('button:has-text("تعديل")'); await page.waitForSelector('.modal');
  check('edit form title says تعديل', (await page.locator('#project-form-title').innerText()) === 'تعديل المشروع');
  await page.fill('.modal input >> nth=0', 'اسم معدّل للاختبار');
  await page.click('button:has-text("حفظ التعديلات")'); await page.waitForTimeout(200);
  check('save shows success state', (await page.locator('.saved-panel').count()) === 1);
  await page.click('.saved-panel button:has-text("إغلاق")'); await page.waitForTimeout(100);
  const h1 = await page.locator('.project-detail-page h1').innerText();
  check('edited name shown on detail', h1 === 'اسم معدّل للاختبار', `h1=${h1}`);
  check('modal closed after closing success state', (await page.locator('.modal').count()) === 0);
  await page.click('a.nav-item[href="/projects"]'); await page.waitForURL('**/projects');
  const rowText = await page.locator('.projects-table tbody').innerText();
  check('edited name shown on list', rowText.includes('اسم معدّل للاختبار'));
  // edit must keep budget/progress/team (not reset to 0)
  await page.goto(BASE + '/projects/atlas'); await page.waitForSelector('.project-detail-page h1');
  const budget = await page.locator('.budget-number strong').innerText();
  check('edit preserved budget value', budget.includes('٨٦') || budget.includes('86'), `budget=${budget}`);
  check('no page errors', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
});
// 2. Unknown id -> explicit not-found, not Atlas
await block('unknown id', async () => {
  const page = await newPage();
  await page.goto(BASE + '/projects/does-not-exist'); await page.waitForSelector('.project-detail-page, .page h2');
  const body = await page.locator('.content-area').innerText();
  check('unknown id shows not-found', body.includes('المشروع غير موجود'));
  check('unknown id does not show Atlas', !body.includes('منصة أطلس للخدمات الداخلية'));
  check('no page errors', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
});
// 3. Breadcrumb reflects route
await block('breadcrumb', async () => {
  const page = await newPage();
  await page.goto(BASE + '/'); await page.waitForSelector('.dashboard-page');
  const crumb = async () => (await page.locator('.breadcrumb strong').innerText());
  check('breadcrumb on dashboard', (await crumb()) === 'لوحة التحكم');
  await page.click('a.nav-item[href="/projects"]'); await page.waitForURL('**/projects'); await page.waitForTimeout(150);
  check('breadcrumb updates to المشاريع', (await crumb()) === 'المشاريع', await crumb());
  await page.click('tr:has-text("منصة أطلس")'); await page.waitForURL('**/projects/atlas'); await page.waitForTimeout(150);
  check('breadcrumb on detail', (await crumb()) === 'تفاصيل المشروع', await crumb());
  await page.click('a.nav-item[href="/people"]'); await page.waitForURL('**/people'); await page.waitForTimeout(150);
  check('breadcrumb on people page', (await crumb()) === 'الموظفون', await crumb());
  await page.close();
});
// 4. New project: team count, budget guard, count consistency
await block('new project', async () => {
  const page = await newPage();
  await page.goto(BASE + '/projects?new=1'); await page.waitForSelector('.modal');
  check('create form title', (await page.locator('#project-form-title').innerText()) === 'إنشاء مشروع جديد');
  check('project manager is selected from the demo employee list', (await page.locator('select[aria-label="مدير المشروع"], select[aria-label="Project manager"]').locator('option').count()) === 6);
  await page.fill('.modal input >> nth=0', 'مشروع اختبار جديد');
  await page.locator('select[aria-label="مدير المشروع"], select[aria-label="Project manager"]').selectOption('هشام زيد ثابت الأديب');
  await page.click('button:has-text("حفظ المشروع التجريبي")'); await page.waitForTimeout(200);
  await page.click('.saved-panel button:has-text("إغلاق")'); await page.waitForTimeout(100);
  check('new project appears in list', (await page.locator('.projects-table tbody').innerText()).includes('مشروع اختبار جديد'));
  await page.click('tr:has-text("مشروع اختبار جديد")'); await page.waitForURL('**/projects/project-*');
  await page.waitForSelector('.project-detail-page h1');
  const team = await page.locator('.team-total').innerText();
  check('team footer has no negative count', !team.includes('-'), `team=${team}`);
  const style = await page.locator('.budget-bar span').getAttribute('style');
  check('budget bar with zero budget is 0%', style && style.includes('0%'), `style=${style}`);
  const fin = await page.locator('.detail-budget-card').innerText();
  check('budget card has no NaN', !/NaN/.test(fin));
  check('no page errors', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
});
// 5. Dashboard active count equals rows shown in its table
await block('dashboard count', async () => {
  const page = await newPage();
  await page.goto(BASE + '/'); await page.waitForSelector('.dashboard-page');
  const card = (await page.locator('.metric-card').first().locator('strong').innerText()).trim();
  const rows = await page.locator('.projects-preview tbody tr').count();
  const cardNum = Number(card.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const inProgress = await page.locator('.dashboard-status-item').first().locator('.dashboard-status-heading strong').innerText();
  const inProgressNum = Number(inProgress.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  check('dashboard in-progress project metric matches its status breakdown', cardNum === inProgressNum, `metric=${cardNum} status=${inProgressNum}`);
  check('dashboard lists all three non-completed projects', rows === 3, `rows=${rows}`);
  check('no page errors', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
});
await browser.close();
const failed = results.filter(r => !r.ok).length;
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
