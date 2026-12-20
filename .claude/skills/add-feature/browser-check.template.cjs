// Browser check template for /add-feature.
// Copy to the scratchpad, fill in STEPS, run with: node <copy>.cjs
// Needs the dev server: npx vite --port 5199 --strictPort
const { chromium } = require('playwright');

const URL = 'http://localhost:5199/';
const EVIDENCE = process.argv[2] || 'production/qa/evidence'; // pass an absolute path

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => { console.log('dialog:', d.message().replace(/\n+/g, ' / ')); d.accept(); });

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // Helpers for the control panel (opens with the ` key, closes with Escape).
  const panel = {
    open: async () => { await page.keyboard.press('`'); await page.waitForTimeout(250); },
    close: async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); },
  };
  const text = (sel) => page.textContent(sel);

  // ---- STEPS: replace with the feature's checks -------------------------
  console.log('gold:', await text('#gold'), 'gps:', await text('#gps'));
  await panel.open();
  await page.click('button[data-gold="10000"]');
  await panel.close();
  console.log('gold after +10K:', await text('#gold'));
  await page.screenshot({ path: `${EVIDENCE}/FEATURE-main.png` });
  // ----------------------------------------------------------------------

  console.log('errors:', errors);
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
