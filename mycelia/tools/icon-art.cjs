// Грибница — рисунок иконки (SVG). mode: full | round | fg | bg | mono
const THREADS = [
  'M256 300C222 328 172 342 120 402',
  'M182 350C164 380 152 418 142 452',
  'M256 300C252 350 240 402 250 462',
  'M256 300C298 328 350 346 394 400',
  'M338 344C360 372 372 410 380 452',
  'M256 300C226 318 152 310 92 332',
  'M256 300C288 318 368 312 420 334',
  'M250 402C226 420 206 426 188 442',
  'M247 380C274 404 300 412 318 436'
].join(' ');
const CAP = 'M146 234C156 160 208 120 256 120S356 160 366 234C336 258 176 258 146 234Z';
const SPOTS = [[214, 168, 11], [263, 148, 8], [306, 178, 12], [240, 202, 6.5], [332, 214, 6.5], [184, 210, 7.5]];
const TIPS = [[120, 402], [142, 452], [250, 462], [394, 400], [380, 452], [92, 332], [420, 334], [188, 442], [318, 436]];

function iconSVG(mode) {
  if (mode === 'mono') return monoSVG();
  const bg = mode === 'fg' ? '' :
    mode === 'round' ? '<circle cx="256" cy="256" r="256" fill="url(#bg)"/>' :
    mode === 'bg' ? '<rect width="512" height="512" fill="url(#bg)"/>' :
    '<rect width="512" height="512" rx="112" fill="url(#bg)"/>';
  if (mode === 'bg') {
    return svgWrap(bg);
  }
  const threads = THREADS;
  const tips = [
    [120, 402, '#ffc46b', 9], [142, 452, '#c7a2ff', 8], [250, 462, '#9effd8', 9], [394, 400, '#ffc46b', 9],
    [380, 452, '#c7a2ff', 8], [92, 332, '#9effd8', 8], [420, 334, '#9effd8', 8], [188, 442, '#ffc46b', 7], [318, 436, '#c7a2ff', 7]
  ].map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="${c}" opacity="0.28" filter="url(#blur)"/><circle cx="${x}" cy="${y}" r="${r * 0.75}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="0.9"/>`).join('');
  const motes = [[188, 92, '#c7a2ff', 5], [322, 80, '#ffc46b', 6], [258, 58, '#ffffff', 4], [374, 122, '#9effd8', 4], [138, 132, '#9effd8', 4]]
    .map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="${c}" opacity="0.3" filter="url(#blur)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
  const art = `
  <circle cx="256" cy="200" r="190" fill="url(#glow)" opacity="0.7"/>
  <path d="M70 300Q256 284 442 300" fill="none" stroke="#5ef0b8" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round"/>
  <g fill="none" stroke-linecap="round">
    <path d="${threads}" stroke="#5ef0b8" stroke-opacity="0.45" stroke-width="18" filter="url(#blur)"/>
    <path d="${threads}" stroke="#c8ffea" stroke-width="6"/>
  </g>
  ${tips}
  <path d="M234 302C239 272 237 246 241 222H271C275 246 273 272 278 302Z" fill="#eafff5"/>
  <path d="M234 302C239 272 237 246 241 222H252C249 248 250 276 247 302Z" fill="#bfe9d8"/>
  <path d="M146 234C156 160 208 120 256 120S356 160 366 234C330 248 182 248 146 234Z" fill="url(#cap)"/>
  <path d="M146 234C182 248 330 248 366 234C336 258 176 258 146 234Z" fill="#1d8f68"/>
  <g fill="#f2fff9" opacity="0.9">
    <circle cx="214" cy="168" r="11"/><circle cx="263" cy="148" r="8"/><circle cx="306" cy="178" r="12"/>
    <circle cx="240" cy="202" r="6.5"/><circle cx="332" cy="214" r="6.5"/><circle cx="184" cy="210" r="7.5"/>
  </g>
  ${motes}`;
  const content = mode === 'fg'
    ? `<g transform="translate(256 256) scale(0.62) translate(-256 -262)">${art}</g>`
    : art;
  return svgWrap(bg + content);
}

// Одноцветный силуэт для тематических иконок Android 13+: система берёт только прозрачность.
function monoSVG() {
  const holes = SPOTS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 1.5}"/>`).join('');
  const tips = TIPS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13"/>`).join('');
  const art = `
  <path d="M70 300Q256 284 442 300" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="7" stroke-linecap="round"/>
  <path d="${THREADS}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>
  <g fill="#fff">${tips}
    <path d="M232 304C237 272 235 246 239 222H273C277 246 275 272 280 304Z"/>
    <circle cx="188" cy="92" r="8"/><circle cx="322" cy="80" r="9"/><circle cx="374" cy="122" r="7"/>
  </g>
  <path d="${CAP}" fill="#fff" mask="url(#spots)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><mask id="spots"><rect width="512" height="512" fill="#fff"/><g fill="#000">${holes}</g></mask></defs>
  <g transform="translate(256 256) scale(0.62) translate(-256 -262)">${art}</g>
</svg>
`;
}

function svgWrap(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="56%" r="72%">
      <stop offset="0" stop-color="#14402f"/>
      <stop offset="0.55" stop-color="#081a12"/>
      <stop offset="1" stop-color="#030806"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#9effd8" stop-opacity="0.75"/>
      <stop offset="0.4" stop-color="#5ef0b8" stop-opacity="0.25"/>
      <stop offset="1" stop-color="#5ef0b8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d4fff0"/>
      <stop offset="0.5" stop-color="#6ff5c2"/>
      <stop offset="1" stop-color="#27b07e"/>
    </linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  ${body}
</svg>
`;
}

module.exports = { iconSVG };
if (require.main === module) process.stdout.write(iconSVG(process.argv[2] || 'full'));
