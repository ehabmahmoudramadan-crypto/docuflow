/* Live verification: the deployed site, against the real backend.
 * Signs in with the demo account and checks the twelve pages render data that
 * came from Postgres, then screenshots the key ones. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');

const BASE = 'https://ehabmahmoudramadan-crypto.github.io/docuflow/';
const OUT = '/tmp/live';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1440, height: 950 },
  });
  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 240)); });
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 240)));

  const out = {};

  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(1500);
  out.loginVisible = Boolean(await page.$('.auth-card'));
  await page.screenshot({ path: OUT + '/L01-login.png' });

  // Demo sign-in through the real Supabase auth endpoint
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Enter the demo workspace'));
    b.click();
  });
  await sleep(4000);
  out.afterLoginUrl = page.url();
  out.dashboardStats = await page.$$eval('.stat .value', (els) => els.map((e) => e.textContent.trim())).catch(() => null);
  out.workspaceName = await page.$eval('.topbar-crumb', (e) => e.textContent.trim()).catch(() => null);
  await page.screenshot({ path: OUT + '/L02-dashboard.png' });

  const pages = [
    ['#/documents', 'L03-documents', 'table.table tbody tr'],
    ['#/templates', 'L04-templates', '.card h3'],
    ['#/approvals', 'L05-approvals', '.steps'],
    ['#/builder', 'L06-builder', '.block-item'],
    ['#/preview', 'L07-preview', '.paper'],
    ['#/workflows', 'L08-workflows', '.card label.check'],
    ['#/integrations', 'L09-integrations', 'pre'],
    ['#/settings', 'L10-settings', '.table-wrap'],
  ];
  out.pages = {};
  for (const [hash, file, sel] of pages) {
    await page.goto(BASE + hash, { waitUntil: 'networkidle2' });
    await sleep(2200);
    const count = await page.$$eval(sel, (els) => els.length).catch(() => 0);
    out.pages[hash] = { rows: count, heading: await page.$eval('.topbar h1', (e) => e.textContent.trim()).catch(() => null) };
    await page.screenshot({ path: `${OUT}/${file}.png` });
  }

  // A real write against the database: create a document, then read it back after reload
  await page.goto(BASE + '#/documents', { waitUntil: 'networkidle2' });
  await sleep(2000);
  const before = await page.$$eval('table.table tbody tr', (r) => r.length);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('New document'));
    b.click();
  });
  await sleep(800);
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.modal-foot button')];
    btns[btns.length - 1].click();
  });
  await sleep(3500);
  out.createdUrl = page.url().split('#')[1];
  await page.goto(BASE + '#/documents', { waitUntil: 'networkidle2' });
  await sleep(2500);
  const after = await page.$$eval('table.table tbody tr', (r) => r.length);
  out.documentsBefore = before;
  out.documentsAfter = after;

  // The customer portal, public, no session
  const anon = await browser.newPage();
  await anon.goto(BASE + '#/portal/tok-qt-0148', { waitUntil: 'networkidle2' });
  await sleep(3000);
  out.portalHeading = await anon.$eval('h1', (e) => e.textContent.trim()).catch(() => null);
  out.portalDocNumber = await anon.$eval('.paper .paper-meta div', (e) => e.textContent.trim()).catch(() => null);
  await anon.screenshot({ path: OUT + '/L11-portal.png' });

  // Mobile
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(2000);
  await page.screenshot({ path: OUT + '/L12-mobile.png' });

  out.consoleErrors = consoleErrors;
  out.pageErrors = pageErrors;
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})();
