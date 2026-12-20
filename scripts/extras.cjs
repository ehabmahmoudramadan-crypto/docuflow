/* Extra checks: real PDF download, the client portal, and the invalid-token path. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');

const BASE = process.env.BASE || 'http://127.0.0.1:8127/docuflow/';
const OUT = process.env.OUT || '/tmp/shots-ex';
const DL = '/tmp/downloads';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.rmSync(DL, { recursive: true, force: true });
  fs.mkdirSync(DL, { recursive: true });

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1440, height: 950 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

  const out = {};

  // 1. PDF export from the preview page
  await page.goto(BASE + '#/preview', { waitUntil: 'networkidle2' });
  await sleep(900);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Export PDF'));
    b.click();
  });
  await sleep(6000);
  const files = fs.readdirSync(DL);
  out.pdf = files.map((f) => ({ name: f, bytes: fs.statSync(`${DL}/${f}`).size }));
  out.pdfIsReal = files.some((f) => f.endsWith('.pdf') && fs.statSync(`${DL}/${f}`).size > 8000);

  // 2. Client portal with a valid token
  await page.goto(BASE + '#/portal/tok-1', { waitUntil: 'networkidle2' });
  await sleep(1000);
  out.portalHeading = await page.$eval('h1', (e) => e.textContent.trim()).catch(() => null);
  out.portalHasPaper = Boolean(await page.$('.paper'));
  out.portalStatus = await page.$eval('.badge', (e) => e.textContent.trim()).catch(() => null);
  await page.screenshot({ path: OUT + '/32-portal.png' });

  // 3. Approve from the portal
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Approve this document'));
    b.click();
  });
  await sleep(900);
  out.portalDecision = await page.$eval('.card .row', (e) => e.textContent.trim()).catch(() => null);

  // 4. Unknown token must show the invalid-link state, not a crash
  await page.goto(BASE + '#/portal/not-a-real-token', { waitUntil: 'networkidle2' });
  await sleep(900);
  out.invalidToken = await page.$eval('.card h3', (e) => e.textContent.trim()).catch(() => null);
  await page.screenshot({ path: OUT + '/33-portal-invalid.png' });

  // 5. A signed-out deep link lands on the login gate
  out.errors = errors;
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})();
