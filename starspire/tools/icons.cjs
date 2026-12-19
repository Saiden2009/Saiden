// Звёздный шпиль — значки Android (PNG), значок страницы и крупный значок для README.
// Рисуются кодом игры (tools/icon.html) в Chromium: node tools/icons.cjs
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const PAGE = 'file://' + path.join(__dirname, 'icon.html');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const out = [];
  async function render(mode, size, file) {
    out.push(file);
    await page.setViewportSize({ width: size, height: size });
    await page.goto(PAGE + '?mode=' + mode + '&size=' + size);
    await page.waitForFunction(() => document.title === 'ready');
    await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  if (fs.existsSync(path.join(ROOT, 'android/app'))) {
    for (const [d, k] of Object.entries(DENS)) {
      const dir = path.join(RES, 'mipmap-' + d);
      fs.mkdirSync(dir, { recursive: true });
      await render('full', Math.round(48 * k), path.join(dir, 'ic_launcher.png'));
      await render('round', Math.round(48 * k), path.join(dir, 'ic_launcher_round.png'));
      await render('fg', Math.round(108 * k), path.join(dir, 'ic_launcher_foreground.png'));
      await render('bg', Math.round(108 * k), path.join(dir, 'ic_launcher_background.png'));
      await render('mono', Math.round(108 * k), path.join(dir, 'ic_launcher_monochrome.png'));
    }
  }
  await render('full', 192, path.join(ROOT, 'web/icon.png'));
  await render('full', 512, path.join(ROOT, 'icon-512.png'));
  await browser.close();
  try {
    // фон с плавным градиентом не сжимаем в палитру: появились бы полосы
    execFileSync('python3', [path.join(__dirname, 'shrink-png.py'), ...out.filter((f) => !/_background\.png$/.test(f))], { stdio: 'inherit' });
    console.log('icons rendered and compressed:', out.length);
  } catch (e) {
    console.log('icons rendered (not compressed: python3 with Pillow not found)');
  }
})();
