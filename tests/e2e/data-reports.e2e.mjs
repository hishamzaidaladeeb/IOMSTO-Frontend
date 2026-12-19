// IOMSTO prototype: reports derived from state, data boundary behaviour, English reports labels.
// Usage: BASE=http://127.0.0.1:3000 node tests/e2e/data-reports.e2e.mjs
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { installMockAuthSession } from './auth-fixture.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => { results.push({ ok }); console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`); };
const block = async (name, fn) => { try { await fn() } catch (e) { check(`${name} (aborted)`, false, e.message.split('\n')[0]) } };
const newPage = async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await installMockAuthSession(p);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource|fonts\.g/.test(m.text())) p.errors.push(m.text()) });
  return p;
};
// Row of the report table for a given status label
const reportRow = (p, title, label) => p.locator(`section:has(h2:has-text("${title}")) tr:has-text("${label}")`).first();

// 1. Data boundary: the page waits for the repository before rendering
await block('loading then ready', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects');
  await p.waitForSelector('.projects-table tbody tr');
  check('projects render after repository load', (await p.locator('.projects-table tbody tr').count()) === 4);
  check('no page errors after load', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});

// 2. Reports are derived from state and follow changes
await block('reports derived from state', async () => {
  const p = await newPage();
  await p.goto(BASE + '/reports'); await p.waitForSelector('.report-card');
  check('report shows four projects in total', (await p.locator('section:has(h2:has-text("المشاريع حسب الحالة")) tr:has-text("الإجمالي") td').nth(1).innerText()).includes('٤'));
  check('report shows three requests awaiting review', (await reportRow(p, 'الطلبات حسب الحالة', 'بانتظار المراجعة').locator('td').nth(1).innerText()).includes('٣'));
  check('reports page has the demo label', (await p.locator('.ghost-label').innerText()).includes('بيانات تجريبية'));
  await navTo(p, '/requests');
  await p.locator('tr:has-text("RQ-101") button:has-text("قبول")').click();
  await navTo(p, '/reports');
  check('approving a request updates the report', (await reportRow(p, 'الطلبات حسب الحالة', 'بانتظار المراجعة').locator('td').nth(1).innerText()).includes('٢'));
  check('reports page has no page errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});
async function navTo(p, path) { await p.click(`a.nav-item[href="${path}"]`); await p.waitForURL(`**${path}`); await p.waitForTimeout(120) }

// 3. Budgets: totals are computed from projects, grouped by currency
await block('budget totals', async () => {
  const p = await newPage();
  await p.goto(BASE + '/reports'); await p.waitForSelector('.report-card');
  const text = await p.locator('section:has(h2:has-text("الميزانيات حسب العملة"))').innerText();
  check('budget table lists the currency', text.includes('ر.س'));
  check('budget table has remaining column', text.includes('المتبقي'));
  await p.close();
});

// 4. English reports and people search through the boundary
await block('english reports', async () => {
  const p = await newPage();
  await p.goto(BASE + '/reports'); await p.waitForSelector('.report-card');
  await p.click('[data-testid="lang-toggle"]'); await p.waitForTimeout(120);
  check('English reports title', (await p.locator('.page-header h1').innerText()) === 'Reports');
  check('English summary headers', (await p.locator('.report-card').first().innerText()).includes('Total'));
  check('English budget headers', (await p.locator('.report-grid, body').first().innerText()).includes('Remaining'));
  check('English reports page has no errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});
await block('people via boundary', async () => {
  const p = await newPage();
  await p.goto(BASE + '/people'); await p.waitForSelector('.projects-table tbody tr');
  check('people list loads through the repository', (await p.locator('.projects-table tbody tr').count()) === 5);
  await p.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
