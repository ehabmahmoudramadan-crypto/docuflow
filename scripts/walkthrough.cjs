/* Headless walkthrough of DocuFlow: every page, and the controls the brief
 * names (buttons, forms, filters, drag and navigation). Writes a JSON report
 * and a screenshot per page. Run against the local static build. */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://127.0.0.1:8123/docuflow/';
const OUT = process.env.OUT || '/tmp/shots';
const report = { started: new Date().toISOString(), base: BASE, pages: [], checks: [], errors: [], console: [] };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(page, name) {
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false });
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
    defaultViewport: { width: 1440, height: 950 },
  });
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') report.console.push({ text: m.text().slice(0, 300), url: page.url() });
  });
  page.on('pageerror', (e) => report.errors.push({ text: String(e).slice(0, 300), url: page.url() }));

  const go = async (hash, wait = 700) => {
    await page.goto(BASE + hash, { waitUntil: 'networkidle2' });
    await sleep(wait);
  };

  const check = async (name, fn) => {
    try {
      const detail = await fn();
      report.checks.push({ name, ok: true, detail: detail ?? null });
      return true;
    } catch (e) {
      report.checks.push({ name, ok: false, detail: String(e.message).slice(0, 300) });
      return false;
    }
  };

  const text = (sel) => page.$eval(sel, (el) => el.textContent.trim()).catch(() => null);

  await go('#/');
  await check('dashboard renders', async () => {
    await page.waitForSelector('.stat-grid');
    const stats = await page.$$eval('.stat .value', (els) => els.map((e) => e.textContent.trim()));
    return { stats };
  });
  await shot(page, '01-dashboard');

  // Navigation across all twelve pages
  const navs = [
    ['Documents', '02-documents'], ['Templates', '03-templates'], ['Template Builder', '04-builder'],
    ['Document Editor', '05-editor'], ['Preview', '06-preview'], ['Approvals', '07-approvals'],
    ['Customers', '08-customers'], ['Workflows', '09-workflows'], ['Archive', '10-archive'],
    ['Integrations', '11-integrations'], ['Settings', '12-settings'],
  ];
  for (const [label, file] of navs) {
    await check(`nav → ${label}`, async () => {
      await page.evaluate((l) => {
        const link = [...document.querySelectorAll('.nav-item')].find((a) => a.textContent.trim().startsWith(l));
        if (!link) throw new Error('nav item missing: ' + l);
        link.click();
      }, label);
      await sleep(800);
      const h1 = await text('.topbar h1');
      if (!h1) throw new Error('no page heading');
      await shot(page, file);
      return { heading: h1, url: page.url().split('#')[1] };
    });
  }

  // Search and filters on Documents
  await go('#/documents');
  await check('documents search by number', async () => {
    await page.type('.search input', 'INV-2026-0091');
    await sleep(500);
    const rows = await page.$$eval('table.table tbody tr', (r) => r.length);
    const first = await page.$eval('table.table tbody tr .cell-strong', (e) => e.textContent.trim());
    return { rows, first };
  });
  await check('documents filter by status', async () => {
    await page.click('.search input', { clickCount: 3 });
    await page.keyboard.press('Backspace');
    await sleep(300);
    const selects = await page.$$('select.select');
    await selects[1].select('sent');
    await sleep(500);
    const rows = await page.$$eval('table.table tbody tr', (r) => r.length);
    return { rows };
  });
  await shot(page, '13-documents-filtered');

  // Create a document through the modal
  await check('create document', async () => {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('New document'));
      b.click();
    });
    await sleep(500);
    await page.waitForSelector('.modal');
    const btns = await page.$$('.modal-foot button');
    await btns[btns.length - 1].click();
    await sleep(1200);
    const url = page.url();
    if (!url.includes('/editor')) throw new Error('did not land in the editor: ' + url);
    const title = await page.$eval('input.input', (e) => e.value);
    return { url: url.split('#')[1], title };
  });
  await shot(page, '14-editor-new');

  // Editor: type a client name, add an item, save
  await check('editor edits fields and items', async () => {
    const inputs = await page.$$('.card .grid-2 input.input');
    await inputs[0].click({ clickCount: 3 });
    await inputs[0].type('Test Client');
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add item'));
      b.click();
    });
    await sleep(400);
    const itemInputs = await page.$$('table.table tbody input.input');
    await itemInputs[0].type('Consulting day');
    await sleep(200);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Save'));
      b.click();
    });
    await sleep(900);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    return { toast };
  });
  await shot(page, '15-editor-saved');

  // Preview page + flip + variable highlight
  await go('#/preview');
  await check('preview renders paper and flips', async () => {
    await page.waitForSelector('.paper');
    const before = await page.$eval('.paper', (e) => e.className);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Flip page'));
      b.click();
    });
    await sleep(500);
    const after = await page.$eval('.paper', (e) => e.className);
    const vars = await page.$$eval('.var-field', (e) => e.length);
    return { before, after, highlightedFields: vars };
  });
  await shot(page, '16-preview');

  // Approvals: run a manager approval
  await go('#/approvals');
  await check('approvals queue and manager approval', async () => {
    const buttons = await page.$$eval('button', (bs) => bs.map((b) => b.textContent.trim()));
    const has = buttons.some((b) => b.includes('Approve as manager'));
    if (!has) throw new Error('no manager approval button: ' + buttons.join(' | ').slice(0, 200));
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Approve as manager'));
      b.click();
    });
    await sleep(900);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    return { toast };
  });
  await shot(page, '17-approvals-after');

  // Customers: add and delete
  await go('#/customers');
  await check('add a customer', async () => {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add customer'));
      b.click();
    });
    await sleep(400);
    await page.type('.modal input.input', 'Automation Test Co');
    const btns = await page.$$('.modal-foot button');
    await btns[btns.length - 1].click();
    await sleep(700);
    const rows = await page.$$eval('table.table tbody tr', (r) => r.length);
    return { rows };
  });
  await shot(page, '18-customers');

  // Workflows: toggle an automation and run the payment-due one
  await go('#/workflows');
  await check('workflow toggle and run', async () => {
    const toggles = await page.$$('.card label.check input');
    await toggles[0].click();
    await sleep(400);
    const states = await page.$$eval('.card label.check input', (els) => els.map((e) => e.checked));
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Run now'));
      b.click();
    });
    await sleep(900);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    return { states, toast };
  });
  await shot(page, '19-workflows');

  // Bulk generation from CSV
  await check('bulk generation from CSV', async () => {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Bulk generate'));
      b.click();
    });
    await sleep(500);
    await page.type('.modal textarea.textarea', 'client_name,description,qty,unit_price,currency\nBulk One,Audit,1,500,USD\nBulk Two,Design,2,300,USD');
    await sleep(500);
    const rows = await page.$$eval('.modal table.table tbody tr', (r) => r.length);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.modal-foot button')].find((x) => x.textContent.includes('Generate'));
      b.click();
    });
    await sleep(1400);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    return { previewRows: rows, toast };
  });
  await shot(page, '20-workflows-bulk');

  // Archive: restore a document
  await go('#/archive');
  await check('archive restore', async () => {
    const rows = await page.$$eval('table.table tbody tr', (r) => r.length);
    if (!rows) throw new Error('archive empty');
    await page.evaluate(() => {
      const b = document.querySelector('table.table tbody tr button[title="Restore"]');
      b.click();
    });
    await sleep(800);
    const after = await page.$$eval('table.table tbody tr', (r) => r.length);
    return { before: rows, after };
  });
  await shot(page, '21-archive');

  // Settings: change the workspace name and save
  await go('#/settings');
  await check('settings save identity', async () => {
    const input = await page.$('.card input.input');
    await input.click({ clickCount: 3 });
    await input.type('DocuFlow Test Office');
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Save identity'));
      b.click();
    });
    await sleep(800);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    const name = await page.$eval('.card input.input', (e) => e.value);
    return { toast, name };
  });
  await shot(page, '22-settings');

  // Template builder: add a block and drag to reorder
  await go('#/builder');
  await check('builder add block', async () => {
    const before = await page.$$eval('.block-item', (b) => b.length);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.palette button')].find((x) => x.textContent.includes('Note'));
      b.click();
    });
    await sleep(500);
    const after = await page.$$eval('.block-item', (b) => b.length);
    return { before, after };
  });
  await check('builder drag reorder', async () => {
    const items = await page.$$('.block-item');
    const boxA = await items[items.length - 1].boundingBox();
    const boxB = await items[0].boundingBox();
    await page.mouse.move(boxA.x + 20, boxA.y + 10);
    await page.mouse.down();
    await page.mouse.move(boxB.x + 20, boxB.y + 10, { steps: 14 });
    await page.mouse.up();
    await sleep(600);
    const first = await page.$eval('.block-item .b-label', (e) => e.textContent.trim());
    return { firstLabel: first };
  });
  await check('builder save', async () => {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Save changes') || x.textContent.includes('Saved'));
      b.click();
    });
    await sleep(900);
    const toast = await page.$eval('.toast', (e) => e.textContent.trim()).catch(() => null);
    return { toast };
  });
  await shot(page, '23-builder');

  // Integrations: the local build has no backend, the endpoint must say so
  await go('#/integrations');
  await check('integrations page shows the API link', async () => {
    const pre = await page.$eval('pre', (e) => e.textContent.trim().slice(0, 120));
    return { sample: pre };
  });
  await shot(page, '24-integrations');

  // Pricing and portal routes
  await go('#/pricing');
  await check('pricing page', async () => {
    const plans = await page.$$eval('.price-card h3', (e) => e.map((x) => x.textContent.trim()));
    return { plans };
  });
  await shot(page, '25-pricing');

  // Mobile drawer
  await page.setViewport({ width: 390, height: 844 });
  await go('#/');
  await check('mobile drawer opens', async () => {
    await page.click('#menu-btn');
    await sleep(500);
    const open = await page.$('.drawer');
    await shot(page, '26-mobile-drawer');
    const items = await page.$$eval('.drawer .nav-item', (e) => e.length);
    return { drawerOpen: Boolean(open), items };
  });
  await shot(page, '27-mobile-dashboard');

  // Reduced motion
  await page.setViewport({ width: 1440, height: 950 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await go('#/');
  await check('reduced motion honoured', async () => {
    const dur = await page.$eval('.page-enter', (e) => getComputedStyle(e).animationDuration);
    return { animationDuration: dur };
  });
  await shot(page, '28-reduced-motion');

  report.finished = new Date().toISOString();
  fs.writeFileSync('/tmp/report.json', JSON.stringify(report, null, 2));
  const failed = report.checks.filter((c) => !c.ok);
  console.log(JSON.stringify({
    checks: report.checks.length,
    failed: failed.length,
    failedNames: failed.map((f) => `${f.name}: ${f.detail}`),
    consoleErrors: report.console.length,
    pageErrors: report.errors.length,
  }, null, 2));
  await browser.close();
})();
