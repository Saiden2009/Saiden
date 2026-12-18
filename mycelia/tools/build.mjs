// Грибница — сборка в один HTML-файл (для Android и веб-публикации)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const web = path.join(root, 'web');
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');

const read = (rel) => fs.readFileSync(path.join(web, rel), 'utf8');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) => {
  const css = read(href);
  if (css.includes('</style')) throw new Error('style end tag inside ' + href);
  return '<style>\n' + css + '\n</style>';
});

html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const js = read(src);
  if (/<\/script/i.test(js)) throw new Error('script end tag inside ' + src);
  return '<script>\n' + js + '\n</script>';
});

const icon = read('icon.svg');
html = html.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">',
  '<link rel="icon" href="data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64') + '">');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');

if (/<script src=|<link rel="stylesheet"/.test(html)) throw new Error('unresolved external resource');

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
