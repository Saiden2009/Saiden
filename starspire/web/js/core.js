/* Звёздный шпиль — общее ядро: пространство имён, математика, случайные числа, формат чисел */
(function (root) {
  'use strict';
  const SS = root.SS = root.SS || {};
  const TAU = Math.PI * 2;

  const U = SS.util = {
    TAU,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    inv: (a, b, v) => (b === a ? 0 : (v - a) / (b - a)),
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    chance: (p) => Math.random() < p,
    dist: (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay),
    // детерминированный генератор (mulberry32)
    rng(seed) {
      let s = seed | 0;
      return function () {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    smooth: (t) => t * t * (3 - 2 * t),
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inCubic: (t) => t * t * t,
    outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    pulse: (t, a, b) => (t < a || t > b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI)),
    // взвешенный выбор: items = [[value, weight], ...]
    weighted(items, r) {
      let sum = 0;
      for (const it of items) sum += it[1];
      let x = (r == null ? Math.random() : r) * sum;
      for (const it of items) { x -= it[1]; if (x <= 0) return it[0]; }
      return items[items.length - 1][0];
    }
  };

  // ---------------------------------------------------------------------------
  // Формат чисел: 999, 1,23К, 45,6М, 7,89Б, 1,2Т, затем aa, ab, ...
  // ---------------------------------------------------------------------------
  const SUF = ['', 'К', 'М', 'Б', 'Т'];
  function suffix(e) {
    if (e < SUF.length) return SUF[e];
    const k = e - SUF.length; // 0 → aa
    const a = 'abcdefghijklmnopqrstuvwxyz';
    return a[Math.floor(k / 26) % 26] + a[k % 26];
  }
  U.fmt = function (n) {
    if (n !== n) return '0';
    if (!isFinite(n)) return '∞';
    if (n < 0) return '−' + U.fmt(-n);
    if (n < 10 && n % 1 !== 0) return (Math.floor(n * 10) / 10).toFixed(1).replace('.', ',');
    if (n < 1000) return String(Math.floor(n));
    const e = Math.floor(Math.log10(n) / 3 + 1e-9);
    const v = n / Math.pow(10, e * 3);
    const s = v < 10 ? (Math.floor(v * 100) / 100).toFixed(2) : v < 100 ? (Math.floor(v * 10) / 10).toFixed(1) : String(Math.floor(v));
    return s.replace('.', ',') + suffix(e);
  };
  U.pct = (x) => {
    const v = x * 100;
    return (Math.abs(v) < 10 && v % 1 ? v.toFixed(1).replace('.', ',') : String(Math.round(v))) + '%';
  };
  U.time = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + ' ч ' + (m < 10 ? '0' : '') + m + ' мин';
    if (m > 0) return m + ' мин ' + (s < 10 ? '0' : '') + s + ' с';
    return s + ' с';
  };
  // склонение: plural(5, ['волна','волны','волн'])
  U.plural = function (n, forms) {
    n = Math.abs(Math.floor(n)) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  };

  // ---------------------------------------------------------------------------
  // Раскладка поля (мировые единицы). Поле 400×560: портал на горизонте, барьер — дуга эллипса,
  // башня внизу по центру. Перспектива: чем выше (дальше), тем мельче.
  // ---------------------------------------------------------------------------
  const L = SS.L = {
    W: 400, H: 560, VIS_H: 538,
    horizon: 112,
    portal: { x: 200, y: 118, s: 0.72 },
    bar: { cx: 200, cy: 540, rx: 206, ry: 180 },
    tower: { x: 200, y: 578, s: 0.92 },
    persp: (y) => U.clamp(0.4 + ((y - 112) / 358) * 0.6, 0.34, 1.12),
    // точка барьера по углу (−π слева … −π/2 вверху … 0 справа)
    barAt(a) { return [L.bar.cx + L.bar.rx * Math.cos(a), L.bar.cy + L.bar.ry * Math.sin(a)]; },
    // внутри барьера?
    inBar(x, y) { const dx = (x - L.bar.cx) / L.bar.rx, dy = (y - L.bar.cy) / L.bar.ry; return dx * dx + dy * dy < 1; },
    // места героев: на площади у башни и на верхней площадке башни
    slots: [
      { x: 98, y: 506, s: 0.62, flip: false },
      { x: 302, y: 506, s: 0.62, flip: true },
      { x: 50, y: 468, s: 0.6, flip: false },
      { x: 350, y: 468, s: 0.6, flip: true },
      { x: 166, y: 431, s: 0.5, flip: false, top: true },
      { x: 234, y: 431, s: 0.5, flip: true, top: true }
    ]
  };
  // звезда на вершине башни (из неё бьёт башня)
  L.star = { x: L.tower.x, y: L.tower.y - 204 * L.tower.s };
})(typeof window !== 'undefined' ? window : globalThis);
