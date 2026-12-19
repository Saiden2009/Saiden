// Звёздный шпиль — сборка в один HTML-файл: стили, скрипты, шрифты и значок внутри.
// node tools/build.mjs → dist/index.html (и копия в android/app/src/main/assets)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const web = path.join(root, 'web');
const read = (rel) => fs.readFileSync(path.join(web, rel), 'utf8');
const b64 = (rel) => fs.readFileSync(path.join(web, rel)).toString('base64');

let html = read('index.html');

// стили: шрифты становятся data:-ссылками
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
  let css = read(href);
  const dir = path.dirname(href);
  css = css.replace(/url\(([^)]+\.woff2)\)/g, (mm, u) => 'url(data:font/woff2;base64,' + b64(path.join(dir, u)) + ')');
  if (css.includes('</style')) throw new Error('style end tag inside ' + href);
  return '<style>\n' + css + '\n</style>';
});

// скрипты
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const js = read(src);
  if (/<\/script/i.test(js)) throw new Error('script end tag inside ' + src);
  return '<script>\n' + js + '\n</script>';
});

// значок
html = html.replace('<link rel="icon" href="icon.png" type="image/png">', '<link rel="icon" href="data:image/png;base64,' + b64('icon.png') + '">');

if (/<script src=|<link rel="stylesheet"|url\(\.\.\//.test(html)) throw new Error('unresolved external resource');

const out = path.join(root, 'dist', 'index.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('dist/index.html', (html.length / 1024).toFixed(1) + ' KB');

const assets = path.join(root, 'android', 'app', 'src', 'main', 'assets');
if (fs.existsSync(path.join(root, 'android', 'app'))) {
  fs.mkdirSync(assets, { recursive: true });
  fs.writeFileSync(path.join(assets, 'index.html'), html);
  console.log('android assets updated');
}
