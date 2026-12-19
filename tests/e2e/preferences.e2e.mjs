// IOMSTO prototype: light/dark theme, Arabic/English language, RTL/LTR layout.
// Usage: BASE=http://127.0.0.1:3000 node tests/e2e/preferences.e2e.mjs
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { installMockAuthSession } from './auth-fixture.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, detail = '') => { results.push({ ok }); console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ' :: ' + detail : ''}`); };
const block = async (name, fn) => { try { await fn() } catch (e) { check(`${name} (aborted)`, false, e.message.split('\n')[0]) } };
const newPage = async (width = 1280) => {
  const p = await browser.newPage({ viewport: { width, height: 900 } });
  await installMockAuthSession(p);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|Failed to load resource|fonts\.g/.test(m.text())) p.errors.push(m.text()) });
  return p;
};
const luminance = (rgb) => { const m = rgb.match(/\d+/g).map(Number); return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]); };
const htmlState = (p) => p.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, theme: document.documentElement.dataset.theme }));

// 1. Theme: toggles real colours and persists across reload
await block('theme', async () => {
  const p = await newPage();
  await p.goto(BASE + '/projects'); await p.waitForSelector('.projects-table');
  check('default theme is light', (await htmlState(p)).theme === 'light');
  const lightBg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check('light page background is light', luminance(lightBg) > 200, lightBg);
  await p.click('[data-testid="theme-toggle"]'); await p.waitForTimeout(100);
  check('toggle switches theme to dark', (await htmlState(p)).theme === 'dark');
  const darkBg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check('dark page background is dark', luminance(darkBg) < 60, darkBg);
  const surface = await p.evaluate(() => getComputedStyle(document.querySelector('.projects-table-card')).backgroundColor);
  check('card surface follows dark token (no white card)', luminance(surface) < 60, surface);
  const sidebar = await p.evaluate(() => getComputedStyle(document.querySelector('.sidebar')).backgroundColor);
  check('sidebar stays dark in both themes', luminance(sidebar) < 60, sidebar);
  await p.reload(); await p.waitForSelector('.projects-table');
  check('dark theme persists after reload', (await htmlState(p)).theme === 'dark');
  check('toggle reports pressed state', (await p.getAttribute('[data-testid="theme-toggle"]', 'aria-pressed')) === 'true');
  await p.click('[data-testid="theme-toggle"]'); await p.waitForTimeout(100);
  check('toggle returns to light', (await htmlState(p)).theme === 'light');
  check('theme page has no errors', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
});

// 2. Language: English labels, LTR direction, persistence, return to Arabic
await block('language', async () => {
  const p = await newPage();
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  check('default language is Arabic RTL', JSON.stringify(await htmlState(p)) === JSON.stringify({ dir: 'rtl', lang: 'ar', theme: 'light' }), JSON.stringify(await htmlState(p)));
  await p.click('[data-testid="lang-toggle"]'); await p.waitForTimeout(120);
  const st = await htmlState(p);
  check('English sets dir=ltr and lang=en', st.dir === 'ltr' && st.lang === 'en', JSON.stringify(st));
  const navText = await p.locator('a.nav-item').first().innerText();
  check('navigation shows English labels', navText.includes('Dashboard'), navText);
  check('dashboard action is English', (await p.locator('button:has-text("New project")').count()) === 1);
  await p.goto(BASE + '/projects'); await p.waitForSelector('.projects-table');
  check('projects header is English', (await p.locator('.page-header h1').innerText()) === 'Projects');
  check('status badges show English', (await p.locator('.projects-table').innerText()).includes('In progress'));
  check('table headers are English', (await p.locator('.projects-table thead').innerText()).includes('Client / product'));
  await p.reload(); await p.waitForSelector('.projects-table');
  check('English persists after reload', (await htmlState(p)).dir === 'ltr');
  await p.goto(BASE + '/tasks'); await p.waitForSelector('.projects-table');
  check('tasks action labels are English', (await p.locator('.projects-table tbody').innerText()).match(/Start|Finish|Reopen/) !== null);
  check('language page has no errors', p.errors.length === 0, p.errors.join(' | '));
  await p.click('[data-testid="lang-toggle"]'); await p.waitForTimeout(120);
  check('switching back restores Arabic RTL', (await htmlState(p)).dir === 'rtl');
  await p.close();
});

// 3. LTR geometry: sidebar on the left, content not overlapped, no page overflow
await block('ltr layout', async () => {
  const p = await newPage(1280);
  await p.goto(BASE + '/projects'); await p.waitForSelector('.projects-table');
  await p.evaluate(() => localStorage.setItem('iomsto-lang', 'en'));
  await p.reload(); await p.waitForSelector('.projects-table');
  const g = await p.evaluate(() => {
    const sb = document.querySelector('.sidebar').getBoundingClientRect();
    const mn = document.querySelector('.main-shell').getBoundingClientRect();
    return { sbLeft: sb.left, sbRight: sb.right, mainLeft: mn.left, mainRight: mn.right, vw: document.documentElement.clientWidth };
  });
  check('LTR: sidebar is on the left edge', g.sbLeft <= 1, JSON.stringify(g));
  check('LTR: content starts after sidebar (no overlap)', g.mainLeft >= g.sbRight - 2, JSON.stringify(g));
  const routes = ['/', '/projects', '/projects/atlas', '/tasks', '/requests', '/people'];
  const bad = [];
  for (const route of routes) {
    await p.goto(BASE + route); await p.waitForTimeout(120);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) bad.push(`${route}:+${over}`);
  }
  check('LTR: no page-level horizontal overflow at 1280px', bad.length === 0, bad.join(' '));
  await p.close();
});
await block('ltr mobile', async () => {
  const p = await newPage(390);
  await p.goto(BASE + '/'); await p.waitForSelector('.dashboard-page');
  await p.evaluate(() => localStorage.setItem('iomsto-lang', 'en'));
  await p.reload(); await p.waitForSelector('.dashboard-page');
  const hidden = await p.evaluate(() => getComputedStyle(document.querySelector('.sidebar')).transform);
  check('LTR mobile: drawer hidden toward the left edge', hidden.includes('-') || hidden.startsWith('matrix(1, 0, 0, 1, -'), hidden);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('LTR mobile: no page-level horizontal overflow', over <= 1, `+${over}`);
  await p.close();
});

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
