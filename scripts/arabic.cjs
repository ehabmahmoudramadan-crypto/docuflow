/* Arabic content check: a document with an Arabic client name and note must
 * render in Alexandria inside the paper, and the UI must stay intact. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');

const BASE = process.env.BASE || 'http://127.0.0.1:8125/docuflow/';
const OUT = process.env.OUT || '/tmp/shots-ar';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1440, height: 950 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(BASE + '#/editor', { waitUntil: 'networkidle2' });
  await sleep(900);

  // Client name field is the first input inside the details grid.
  const fields = await page.$$('.card .grid-2 input.input');
  await fields[0].click({ clickCount: 3 });
  await fields[0].type('منى خليل');
  const company = fields[1];
  await company.click({ clickCount: 3 });
  await company.type('استوديو النيل');

  const note = await page.$('textarea.textarea');
  await note.click();
  await note.type('يرجى تحويل المبلغ خلال أسبوع من تاريخ الفاتورة.');

  await sleep(400);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: OUT + '/30-editor-arabic.png' });

  const paperFont = await page.$eval('.paper .var-field', (e) => getComputedStyle(e).fontFamily);
  const paperText = await page.$eval('.paper', (e) => e.innerText.slice(0, 200));

  await page.goto(BASE + '#/preview', { waitUntil: 'networkidle2' });
  await sleep(900);
  await page.screenshot({ path: OUT + '/31-preview-arabic.png' });

  console.log(JSON.stringify({ paperFont, hasArabic: /[\u0600-\u06FF]/.test(paperText), errors }, null, 2));
  await browser.close();
})();
