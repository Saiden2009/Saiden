// Грибница — рендер иконок Android (PNG) из tools/icon-art.cjs через Chromium
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { iconSVG } = require('./icon-art.cjs');

const RES = path.resolve(__dirname, '../android/app/src/main/res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = [];
  async function render(svg, size, file) {
    out.push(file);
    await page.setViewportSize({ width: size, height: size });
    const html = '<html><body style="margin:0;background:transparent">' +
      svg.replace('width="512" height="512"', 'width="' + size + '" height="' + size + '"') + '</body></html>';
    await page.setContent(html);
    await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  for (const [d, k] of Object.entries(DENS)) {
    const dir = path.join(RES, 'mipmap-' + d);
    fs.mkdirSync(dir, { recursive: true });
    await render(iconSVG('full'), Math.round(48 * k), path.join(dir, 'ic_launcher.png'));
    await render(iconSVG('round'), Math.round(48 * k), path.join(dir, 'ic_launcher_round.png'));
    await render(iconSVG('fg'), Math.round(108 * k), path.join(dir, 'ic_launcher_foreground.png'));
    await render(iconSVG('bg'), Math.round(108 * k), path.join(dir, 'ic_launcher_background.png'));
    await render(iconSVG('mono'), Math.round(108 * k), path.join(dir, 'ic_launcher_monochrome.png'));
  }
  // крупная иконка для README / магазина
  await render(iconSVG('full'), 512, path.resolve(__dirname, '../icon-512.png'));
  await browser.close();
  // палитра вместо полного цвета: иконки становятся в 5–10 раз легче (нужен Python с Pillow)
  try {
    execFileSync('python3', [path.join(__dirname, 'shrink-png.py'), ...out], { stdio: 'inherit' });
    console.log('icons rendered and compressed');
  } catch (e) {
    console.log('icons rendered (not compressed: python3 with Pillow not found)');
  }
})();
