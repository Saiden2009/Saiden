// Звёздный шпиль — скриншот страницы через Chromium (для проверки графики)
// node tools/shot.cjs <url-or-file> <out.png> [width] [height] [scale] [waitMs] [js]
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const [src, out, w = '1400', h = '900', sc = '1', wait = '300', js] = process.argv.slice(2);
  const url = /^https?:|^file:/.test(src) ? src : 'file://' + path.resolve(src);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +sc });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  await page.goto(url);
  await page.waitForTimeout(+wait);
  if (js) {
    await page.evaluate(js);
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: out, fullPage: true });
  if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
  await browser.close();
})();
