/* Грибница — отрисовка мира: разрез леса и вид планеты */
(function (root) {
  'use strict';
  const M = root.MYC = root.MYC || {};
  const D = M.data;
  const NG = D.GENS.length;

  const R = M.render = {};

  let cv = null, ctx = null;
  let W = 1, H = 1, DPR = 1;
  let S = null;
  let fxLow = false;
  let view = 'forest';
  let fade = 0;
  let groundY = 0, soilH = 1;
  let bg = null, bgx = null, netc = null, netx = null, starc = null, starx = null;
  let bgKey = '';
  let netDirty = true;
  let lastNetDraw = 0;
  let scene = null;
  let tNow = 0;

  // ---------------------------------------------------------------------------
  // Утилиты
  // ---------------------------------------------------------------------------
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    return c;
  }

  function hexRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbStr(c, a) {
    return a == null ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
      : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function shade(hex, k) { const c = hexRgb(hex); return rgbStr([c[0] * k, c[1] * k, c[2] * k]); }
  function shadeRgb(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  const spriteCache = {};
  function glow(color, size) {
    const key = color + size;
    if (spriteCache[key]) return spriteCache[key];
    const s = size * 2;
    const c = makeCanvas(s, s);
    const g = c.getContext('2d');
    const rgb = hexRgb(color);
    const grd = g.createRadialGradient(size, size, 0, size, size, size);
    grd.addColorStop(0, rgbStr([255, 255, 255], 1));
    grd.addColorStop(0.18, rgbStr(rgb, 0.95));
    grd.addColorStop(0.45, rgbStr(rgb, 0.35));
    grd.addColorStop(1, rgbStr(rgb, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    spriteCache[key] = c;
    return c;
  }
  function soft(color, size) {
    const key = 's' + color + size;
    if (spriteCache[key]) return spriteCache[key];
    const s = size * 2;
    const c = makeCanvas(s, s);
    const g = c.getContext('2d');
    const rgb = hexRgb(color);
    const grd = g.createRadialGradient(size, size, 0, size, size, size);
    grd.addColorStop(0, rgbStr(rgb, 0.55));
    grd.addColorStop(1, rgbStr(rgb, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    spriteCache[key] = c;
    return c;
  }

  // ---------------------------------------------------------------------------
  // Небо: время суток
  // ---------------------------------------------------------------------------
  const SKY = [
    [0, '#060a1a', '#121831', 1],
    [4.5, '#080d22', '#1d1c3a', 0.95],
    [6, '#27305c', '#c9866a', 0.5],
    [7.5, '#335c84', '#86afc0', 0.15],
    [12, '#2f5d86', '#8ab8c8', 0.05],
    [17.5, '#345d84', '#93b8c2', 0.12],
    [19.3, '#3a2f5e', '#d8835f', 0.45],
    [21, '#121736', '#2a2244', 0.88],
    [24, '#060a1a', '#121831', 1]
  ];
  function skyAt(now) {
    const d = new Date(now);
    const h = d.getHours() + d.getMinutes() / 60;
    let i = 0;
    while (i < SKY.length - 2 && h >= SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1];
    const t = (h - a[0]) / (b[0] - a[0]);
    return {
      top: mix(hexRgb(a[1]), hexRgb(b[1]), t),
      bottom: mix(hexRgb(a[2]), hexRgb(b[2]), t),
      dark: a[3] + (b[3] - a[3]) * t,
      hour: h
    };
  }

  // ---------------------------------------------------------------------------
  // Сцена леса (позиции декораций, зависят от seed и количества роста)
  // ---------------------------------------------------------------------------
  function sceneCounts() {
    const g = S.gens;
    return {
      trees: Math.min(8, 3 + Math.floor(Math.log2(1 + g[3]))) ,
      mother: g[7] > 0,
      shrooms: g[4] > 0 ? Math.min(14, 2 + Math.floor(Math.sqrt(g[4]) * 1.5)) : 0,
      logs: g[2] > 0 ? (g[2] >= 150 ? 3 : g[2] >= 50 ? 2 : 1) : 0,
      logGlow: Math.min(16, 2 + Math.floor(g[2] / 4)),
      rocks: g[5] > 0 ? Math.min(4, 1 + Math.floor(Math.log2(1 + g[5] / 5))) : 0,
      ring: g[6] > 0 ? Math.min(17, 7 + Math.floor(g[6] / 6)) : 0,
      cave: g[9] > 0,
      caveGlow: Math.min(14, 3 + Math.floor(g[9] / 5)),
      web: g[8] > 0
    };
  }

  function buildScene() {
    const r = mulberry(S.seed * 7 + 13);
    const c = sceneCounts();
    const sc = { c, trees: [], shrooms: [], logs: [], rocks: [], ring: null, cave: null, att: [] };
    // деревья
    const xs = [];
    let tries = 0;
    while (xs.length < 8 && tries++ < 200) {
      const x = 0.04 + r() * 0.92;
      if (xs.every((v) => Math.abs(v - x) > 0.085)) xs.push(x);
    }
    for (let i = 0; i < c.trees && i < xs.length; i++) {
      const kind = r() < 0.45 ? 'pine' : r() < 0.6 ? 'oak' : 'birch';
      sc.trees.push({ x: xs[i], h: 0.55 + r() * 0.4, kind, s: r() });
    }
    if (c.mother) sc.trees.push({ x: 0.3 + r() * 0.08, h: 1.15, kind: 'mother', s: r() });
    sc.trees.sort((a, b) => a.h - b.h);
    // брёвна
    for (let i = 0; i < c.logs; i++) sc.logs.push({ x: 0.08 + i * 0.13 + r() * 0.04, w: 0.11 + r() * 0.04, s: r() });
    // камни с лишайником
    for (let i = 0; i < c.rocks; i++) sc.rocks.push({ x: 0.36 + i * 0.09 + r() * 0.04, w: 0.04 + r() * 0.03, s: r() });
    // грибы
    for (let i = 0; i < c.shrooms; i++) {
      sc.shrooms.push({ x: 0.03 + r() * 0.94, s: 0.7 + r() * 0.6, kind: (r() * 3) | 0, glow: r() < 0.35 });
    }
    // ведьмин круг
    if (c.ring) sc.ring = { x: 0.8, n: c.ring };
    // пещера
    if (c.cave) sc.cave = { x: 0.72, y: 0.8, w: 0.36, h: 0.26, n: c.caveGlow };
    // точки притяжения нитей (нормированные координаты почвы)
    const att = [];
    for (let t = 0; t < NG; t++) att.push([]);
    sc.trees.forEach((tr) => {
      const k = tr.kind === 'mother' ? 7 : 3;
      for (let j = 0; j < 3; j++) att[k].push({ x: tr.x + (j - 1) * 0.03, y: 0.12 + j * 0.05 });
      att[8].push({ x: tr.x, y: 0.2 });
    });
    sc.logs.forEach((l) => { att[2].push({ x: l.x + l.w * 0.5, y: 0.04 }); });
    sc.shrooms.forEach((m) => { att[4].push({ x: m.x, y: 0.03 }); });
    sc.rocks.forEach((k) => { att[5].push({ x: k.x + k.w * 0.5, y: 0.05 }); });
    if (sc.ring) for (let j = 0; j < 5; j++) att[6].push({ x: sc.ring.x - 0.08 + j * 0.04, y: 0.04 });
    if (sc.cave) for (let j = 0; j < 4; j++) att[9].push({ x: sc.cave.x - 0.12 + j * 0.08, y: sc.cave.y - sc.cave.h * 0.4 });
    // глубинные цели: шнуры, лесная сеть, материк и ядро заполняют нижние слои
    for (let j = 0; j < 6; j++) att[1].push({ x: 0.08 + j * 0.17 + r() * 0.05, y: 0.3 + r() * 0.25 });
    for (let j = 0; j < 6; j++) att[8].push({ x: 0.06 + j * 0.18 + r() * 0.04, y: 0.35 + r() * 0.3 });
    for (let j = 0; j < 7; j++) att[10].push({ x: 0.05 + j * 0.15 + r() * 0.04, y: 0.6 + r() * 0.3 });
    for (let j = 0; j < 6; j++) att[11].push({ x: 0.1 + j * 0.16 + r() * 0.04, y: 0.86 + r() * 0.08 });
    for (let j = 0; j < 4; j++) att[0].push({ x: 0.1 + j * 0.27 + r() * 0.06, y: 0.5 + r() * 0.4 });
    sc.att = att;
    return sc;
  }

  // ---------------------------------------------------------------------------
  // Сеть грибницы (разрез почвы)
  // ---------------------------------------------------------------------------
  const SEG_K = [4, 3, 2.2, 2.4, 1.8, 1.6, 1.5, 1.4, 2, 1.6, 1.5, 1.4];
  const SEG_CAP = [340, 220, 150, 170, 130, 110, 100, 90, 160, 120, 110, 100];
  const SEG_W = [1, 2.2, 1.4, 1.5, 1.3, 1.3, 1.4, 1.8, 1.4, 1.5, 1.6, 1.8];
  const SEG_LEN = [1, 1.25, 0.9, 1.1, 1, 0.9, 1, 1.2, 1.1, 1.1, 1.3, 1.3];
  const GX = 32, GY = 16;
  const CORE_COLORS = D.GENS.map((g) => rgbStr(mix(hexRgb(g.color), [236, 255, 246], 0.38)));

  const NET = { nodes: [], tips: [], counts: new Array(NG).fill(0), grid: new Uint16Array(GX * GY), rng: mulberry(1), seed: -1 };

  function netTargets() {
    const out = new Array(NG).fill(0);
    for (let t = 0; t < NG; t++) {
      const n = S.gens[t];
      out[t] = n > 0 ? Math.min(SEG_CAP[t], Math.round(SEG_K[t] * Math.pow(n, 0.8)) + 2) : 0;
    }
    out[0] = Math.max(out[0], 4);
    return out;
  }

  function netReset(seed) {
    NET.nodes = [{ x: 0.5, y: 0.42, a: -Math.PI / 2, p: -1, t: 0, d: 0, tip: false }];
    NET.tips = [];
    NET.counts = new Array(NG).fill(0);
    NET.grid = new Uint16Array(GX * GY);
    NET.rng = mulberry(seed);
    NET.seed = seed;
    netDirty = true;
    pulses.length = 0;
  }

  function gridIdx(x, y) {
    const gx = Math.min(GX - 1, Math.max(0, (x * GX) | 0));
    const gy = Math.min(GY - 1, Math.max(0, (y * GY) | 0));
    return gy * GX + gx;
  }

  function netGrow(type) {
    const nodes = NET.nodes;
    const r = NET.rng;
    const att = scene && scene.att[type];
    const cap = Math.max(5, Math.ceil(nodes.length / (GX * GY) * 3.2) + 3);
    for (let attempt = 0; attempt < 10; attempt++) {
      let pi, angle;
      if (att && att.length && r() < 0.75) {
        const P = att[(r() * att.length) | 0];
        let best = 0, bd = Infinity;
        for (let k = 0; k < 32; k++) {
          const i = (r() * nodes.length) | 0;
          const n = nodes[i];
          const dx = (P.x - n.x) * W, dy = (P.y - n.y) * soilH;
          const dd = dx * dx + dy * dy;
          if (dd < bd) { bd = dd; best = i; }
        }
        pi = best;
        const pn = nodes[pi];
        if (bd < 49) {
          angle = pn.a + (r() - 0.5) * 2.4;
        } else {
          angle = Math.atan2((P.y - pn.y) * soilH, (P.x - pn.x) * W) + (r() - 0.5) * 0.9;
        }
      } else {
        let fromTip = false;
        if (NET.tips.length && r() < 0.72) {
          const k = (r() * NET.tips.length) | 0;
          pi = NET.tips[k];
          if (!nodes[pi].tip) { NET.tips[k] = NET.tips[NET.tips.length - 1]; NET.tips.pop(); pi = (r() * nodes.length) | 0; }
          else fromTip = true;
        } else {
          pi = (r() * nodes.length) | 0;
        }
        const pn = nodes[pi];
        if (fromTip) angle = pn.a + (r() - 0.5) * 0.85;
        else angle = pn.a + (r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.8);
        if (pi === 0) angle = r() * Math.PI * 2;
      }
      const pn = nodes[pi];
      const len = (5 + r() * 7) * SEG_LEN[type] * (fxLow ? 1.25 : 1);
      const nx = pn.x + Math.cos(angle) * len / W;
      const ny = pn.y + Math.sin(angle) * len / soilH;
      if (nx < 0.01 || nx > 0.99 || ny < 0.012 || ny > 0.96) continue;
      const gi = gridIdx(nx, ny);
      if (NET.grid[gi] >= cap) continue;
      NET.grid[gi]++;
      if (pn.tip) pn.tip = false;
      nodes.push({ x: nx, y: ny, a: angle, p: pi, t: type, d: pn.d + 1, tip: true });
      NET.tips.push(nodes.length - 1);
      NET.counts[type]++;
      return true;
    }
    NET.counts[type]++; // не удалось — считаем, чтобы не застрять
    return false;
  }

  function netUpdate(maxSteps) {
    const tg = netTargets();
    let steps = 0;
    let grew = false;
    for (let pass = 0; pass < 4 && steps < maxSteps; pass++) {
      for (let t = 0; t < NG && steps < maxSteps; t++) {
        if (NET.counts[t] < tg[t]) {
          netGrow(t);
          steps++;
          grew = true;
        }
      }
    }
    if (grew) netDirty = true;
    return grew;
  }

  function drawNet(dark) {
    const g = netx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const nodes = NET.nodes;
    const paths = [];
    for (let t = 0; t < NG; t++) paths.push(new Path2D());
    const has = new Array(NG).fill(false);
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i], p = nodes[n.p];
      const path = paths[n.t];
      path.moveTo(p.x * W, groundY + p.y * soilH);
      path.lineTo(n.x * W, groundY + n.y * soilH);
      has[n.t] = true;
    }
    const bright = 0.75 + dark * 0.25;
    for (let t = 0; t < NG; t++) {
      if (!has[t]) continue;
      const col = D.GENS[t].color;
      if (!fxLow) {
        g.globalAlpha = 0.13 * bright;
        g.strokeStyle = col;
        g.lineWidth = SEG_W[t] * 4;
        g.stroke(paths[t]);
      }
      g.globalAlpha = 0.82 * bright;
      g.strokeStyle = CORE_COLORS[t];
      g.lineWidth = SEG_W[t];
      g.stroke(paths[t]);
    }
    g.globalAlpha = 1;
    netDirty = false;
  }

  // ---------------------------------------------------------------------------
  // Импульсы, частицы, тексты
  // ---------------------------------------------------------------------------
  const pulses = [];
  const parts = [];
  const texts = [];
  const ripples = [];
  const skyParts = [];
  const motes = [];

  function pulseCount() {
    const d = S._d;
    const nps = d ? d.nps : 0;
    let n = Math.round(2 + Math.log10(1 + nps) * 1.7);
    n = Math.max(1, Math.min(fxLow ? 12 : 30, n));
    return Math.min(n, Math.floor(NET.nodes.length / 6));
  }

  function spawnPulse(list, nodes) {
    if (nodes.length < 3) return null;
    let i = 1 + ((Math.random() * (nodes.length - 1)) | 0);
    for (let k = 0; k < 4; k++) {
      const j = 1 + ((Math.random() * (nodes.length - 1)) | 0);
      if (nodes[j].d > nodes[i].d) i = j;
    }
    return { i, f: 0, sp: 50 + Math.random() * 60 };
  }

  function updatePulses(dt) {
    const nodes = NET.nodes;
    const want = pulseCount();
    while (pulses.length < want) { const p = spawnPulse(pulses, nodes); if (!p) break; pulses.push(p); }
    if (pulses.length > want) pulses.length = want;
    for (let k = 0; k < pulses.length; k++) {
      const p = pulses[k];
      let n = nodes[p.i];
      if (!n || n.p < 0) { pulses[k] = spawnPulse(pulses, nodes) || p; continue; }
      const pn = nodes[n.p];
      const len = Math.hypot((n.x - pn.x) * W, (n.y - pn.y) * soilH) || 1;
      p.f += (p.sp * dt) / len;
      while (p.f >= 1) {
        p.f -= 1;
        p.i = n.p;
        n = nodes[p.i];
        if (!n || n.p < 0) {
          const np = spawnPulse(pulses, nodes);
          if (np) { pulses[k] = np; }
          break;
        }
      }
    }
  }

  function drawPulses(g) {
    const nodes = NET.nodes;
    g.globalCompositeOperation = 'lighter';
    for (const p of pulses) {
      const n = nodes[p.i];
      if (!n || n.p < 0) continue;
      const pn = nodes[n.p];
      const x = (n.x + (pn.x - n.x) * p.f) * W;
      const y = groundY + (n.y + (pn.y - n.y) * p.f) * soilH;
      const spr = glow(D.GENS[n.t].color, 9);
      g.drawImage(spr, x - 9, y - 9);
    }
    g.globalCompositeOperation = 'source-over';
  }

  function addPart(p) {
    if (parts.length > (fxLow ? 90 : 240)) parts.shift();
    parts.push(p);
  }

  R.tapAt = function (x, y, amount, opts) {
    const o = opts || {};
    ripples.push({ x, y, r: 4, life: 0, max: 0.55, color: o.color || '#5ef0b8' });
    if (ripples.length > 14) ripples.shift();
    const n = fxLow ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 40 + Math.random() * 110;
      addPart({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.7 + Math.random() * 0.5, size: 5 + Math.random() * 4, color: o.pcolor || '#ffc46b', g: -40 });
    }
    if (amount != null) {
      texts.push({ x: x + (Math.random() - 0.5) * 16, y: y - 10, text: '+' + M.fmt.num(amount), life: 0, max: 1.1, color: o.tcolor || '#ffe3a6', size: o.size || 15 });
      if (texts.length > 28) texts.shift();
    }
  };

  R.floatText = function (x, y, text, color, size) {
    texts.push({ x, y, text, life: 0, max: 1.6, color: color || '#ffe3a6', size: size || 16 });
  };

  R.burst = function (kind) {
    const cx = W / 2, cy = view === 'planet' ? H * 0.52 : groundY + soilH * 0.42;
    const color = kind === 'prestige' ? '#c7a2ff' : kind === 'ark' ? '#ffb69e' : kind === 'achieve' ? '#ffc46b' : '#5ef0b8';
    const n = fxLow ? 30 : 90;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 220;
      addPart({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: 1.2 + Math.random() * 1.2, size: 6 + Math.random() * 7, color, g: 30 });
    }
    ripples.push({ x: cx, y: cy, r: 10, life: 0, max: 1.2, color, big: true });
    fade = kind === 'prestige' ? 0.9 : fade;
  };

  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt;
      p.vx *= 1 - 1.2 * dt;
      p.vy *= 1 - 1.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life += dt;
      if (t.life >= t.max) texts.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.life += dt;
      if (r.life >= r.max) ripples.splice(i, 1);
    }
  }

  function drawParts(g) {
    g.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const k = 1 - p.life / p.max;
      g.globalAlpha = Math.min(1, k * 1.6);
      const s = p.size * (0.6 + k * 0.4);
      g.drawImage(glow(p.color, 10), p.x - s, p.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    for (const r of ripples) {
      const k = r.life / r.max;
      g.strokeStyle = r.color;
      g.globalAlpha = (1 - k) * (r.big ? 0.7 : 0.55);
      g.lineWidth = r.big ? 3 : 1.6;
      g.beginPath();
      g.arc(r.x, r.y, r.r + k * (r.big ? Math.max(W, H) * 0.6 : 34), 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of texts) {
      const k = t.life / t.max;
      const y = t.y - k * 46;
      g.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
      g.font = '800 ' + t.size + 'px system-ui, -apple-system, Roboto, sans-serif';
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.strokeText(t.text, t.x, y);
      g.fillStyle = t.color;
      g.fillText(t.text, t.x, y);
    }
    g.globalAlpha = 1;
  }

  // сезонные частицы в небе
  function initSky() {
    skyParts.length = 0;
    const n = fxLow ? 10 : 26;
    for (let i = 0; i < n; i++) skyParts.push(newSkyPart(true));
    motes.length = 0;
    const m = fxLow ? 6 : 16;
    for (let i = 0; i < m; i++) motes.push({ x: Math.random() * W, y: groundY + Math.random() * soilH, vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 5, ph: Math.random() * 6 });
  }

  function newSkyPart(anywhere) {
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * groundY : -6 - Math.random() * 20,
      vx: (Math.random() - 0.3) * 14,
      vy: 8 + Math.random() * 14,
      ph: Math.random() * 6.28,
      s: 0.6 + Math.random() * 0.8,
      c: Math.random()
    };
  }

  function drawSky(g, dt, season, dark) {
    const sid = D.SEASONS[season].id;
    for (const p of skyParts) {
      p.ph += dt * (sid === 'autumn' ? 2.2 : 1.2);
      if (sid === 'summer') {
        p.x += Math.sin(p.ph) * 6 * dt;
        p.y -= p.vy * 0.12 * dt;
        if (p.y < -4) { p.y = groundY - 2; p.x = Math.random() * W; }
      } else {
        const fall = sid === 'winter' ? 0.55 : sid === 'spring' ? 0.45 : 0.75;
        p.x += (p.vx + Math.sin(p.ph) * (sid === 'autumn' ? 22 : 10)) * dt;
        p.y += p.vy * fall * dt;
        if (p.y > groundY - 1 || p.x < -10 || p.x > W + 10) Object.assign(p, newSkyPart(false));
      }
      if (sid === 'winter') {
        g.fillStyle = 'rgba(240,248,255,' + (0.75 - dark * 0.2) + ')';
        g.beginPath(); g.arc(p.x, p.y, 1.3 * p.s + 0.4, 0, Math.PI * 2); g.fill();
      } else if (sid === 'autumn') {
        const cols = ['#e0892e', '#c9502c', '#e8b23a'];
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.ph);
        g.fillStyle = shade(cols[(p.c * 3) | 0], 1 - dark * 0.5);
        g.beginPath(); g.ellipse(0, 0, 3.4 * p.s, 1.7 * p.s, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      } else if (sid === 'spring') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.ph * 0.7);
        g.fillStyle = 'rgba(255,190,214,' + (0.85 - dark * 0.4) + ')';
        g.beginPath(); g.ellipse(0, 0, 2.4 * p.s, 1.5 * p.s, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      } else {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.35 + 0.3 * Math.sin(p.ph * 2);
        g.drawImage(glow('#fff1a8', 5), p.x - 3, p.y - 3, 6, 6);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
  }

  function drawMotes(g, dt) {
    g.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      m.ph += dt;
      m.x += (m.vx + Math.sin(m.ph) * 4) * dt;
      m.y += m.vy * dt;
      if (m.y < groundY + 4 || m.x < 0 || m.x > W) { m.x = Math.random() * W; m.y = H - 2; }
      g.globalAlpha = 0.25 + 0.2 * Math.sin(m.ph * 1.7);
      g.drawImage(glow('#8fffd2', 4), m.x - 2.5, m.y - 2.5, 5, 5);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------------------
  // Фон леса
  // ---------------------------------------------------------------------------
  const SEASON_GRASS = ['#6cbf55', '#3f8f3e', '#b8862f', '#dfe8ee'];

  function drawTree(g, tr, season, dark) {
    const x = tr.x * W;
    const baseY = groundY + 3;
    const hh = tr.h * groundY * (tr.kind === 'mother' ? 1.05 : 0.78);
    const k = 1 - dark * 0.6;
    const sid = D.SEASONS[season].id;
    const r = mulberry(Math.floor(tr.s * 1e6) + 7);
    if (tr.kind === 'pine') {
      const w = hh * 0.36;
      g.fillStyle = shade('#3b2a1e', k);
      g.fillRect(x - 2, baseY - hh * 0.25, 4, hh * 0.25);
      const col = sid === 'winter' ? '#24463a' : sid === 'autumn' ? '#244634' : sid === 'spring' ? '#2c5a3f' : '#22503a';
      for (let i = 0; i < 3; i++) {
        const ty = baseY - hh * (0.22 + i * 0.25);
        const tw = w * (1 - i * 0.24);
        g.fillStyle = shade(col, k * (0.85 + i * 0.07));
        g.beginPath();
        g.moveTo(x, ty - hh * 0.36);
        g.lineTo(x + tw * 0.5, ty);
        g.lineTo(x - tw * 0.5, ty);
        g.closePath();
        g.fill();
        if (sid === 'winter') {
          g.fillStyle = 'rgba(235,244,250,' + (0.85 * k + 0.1) + ')';
          g.beginPath();
          g.moveTo(x, ty - hh * 0.36);
          g.lineTo(x + tw * 0.2, ty - hh * 0.22);
          g.lineTo(x - tw * 0.2, ty - hh * 0.22);
          g.closePath();
          g.fill();
        }
      }
      return;
    }
    const mother = tr.kind === 'mother';
    const birch = tr.kind === 'birch';
    const trunkW = mother ? Math.max(9, hh * 0.09) : birch ? 3.4 : 4.6;
    g.fillStyle = birch ? shade('#dcd6c8', k) : shade(mother ? '#4a3424' : '#3e2c20', k);
    g.beginPath();
    g.moveTo(x - trunkW * 0.7, baseY);
    g.lineTo(x - trunkW * 0.35, baseY - hh * 0.55);
    g.lineTo(x + trunkW * 0.35, baseY - hh * 0.55);
    g.lineTo(x + trunkW * 0.7, baseY);
    g.closePath();
    g.fill();
    if (birch) {
      g.fillStyle = shade('#2a2622', k);
      for (let i = 0; i < 4; i++) g.fillRect(x - 1.5, baseY - hh * (0.1 + i * 0.11), 3, 1.2);
    }
    // ветви
    g.strokeStyle = birch ? shade('#cfc8b8', k) : shade('#3e2c20', k);
    g.lineWidth = mother ? 3 : 1.4;
    g.beginPath();
    for (let i = 0; i < (mother ? 6 : 3); i++) {
      const by = baseY - hh * (0.45 + r() * 0.2);
      const dir = r() < 0.5 ? -1 : 1;
      g.moveTo(x, by);
      g.lineTo(x + dir * hh * (0.12 + r() * 0.14), by - hh * (0.12 + r() * 0.1));
    }
    g.stroke();
    if (sid === 'winter' && !mother) {
      g.fillStyle = 'rgba(235,244,250,' + (0.6 * k + 0.1) + ')';
      g.fillRect(x - hh * 0.12, baseY - hh * 0.62, hh * 0.24, 1.5);
      return;
    }
    // крона
    let col;
    if (mother) col = sid === 'autumn' ? '#c9822f' : sid === 'winter' ? '#5e7a6a' : sid === 'spring' ? '#6fbf63' : '#3a8a47';
    else if (birch) col = sid === 'autumn' ? '#e3b13a' : sid === 'spring' ? '#9ad37a' : '#5ea753';
    else col = sid === 'autumn' ? (r() < 0.5 ? '#d2782b' : '#c05428') : sid === 'spring' ? '#7cc46a' : '#3e8c45';
    const cr = hh * (mother ? 0.34 : 0.24);
    const cy = baseY - hh * (mother ? 0.72 : 0.72);
    const blobs = mother ? 7 : 4;
    for (let i = 0; i < blobs; i++) {
      const bx = x + (r() - 0.5) * cr * 1.5;
      const by = cy + (r() - 0.5) * cr * 0.9;
      const br = cr * (0.55 + r() * 0.4);
      g.fillStyle = shade(col, k * (0.8 + r() * 0.25));
      g.beginPath();
      g.arc(bx, by, br, 0, Math.PI * 2);
      g.fill();
    }
    if (sid === 'winter' && mother) {
      g.fillStyle = 'rgba(235,244,250,0.5)';
      g.beginPath(); g.arc(x, cy - cr * 0.55, cr * 0.7, Math.PI, 0); g.fill();
    }
    if (sid === 'spring' && !birch) {
      g.fillStyle = 'rgba(255,200,220,' + (0.85 * k) + ')';
      for (let i = 0; i < (mother ? 18 : 7); i++) {
        g.beginPath();
        g.arc(x + (r() - 0.5) * cr * 2, cy + (r() - 0.5) * cr * 1.4, 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (mother) {
      // мягкое свечение Древа-Матери
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.25 + dark * 0.35;
      const sp = soft('#ffc46b', 64);
      g.drawImage(sp, x - cr * 2, cy - cr * 2, cr * 4, cr * 4);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  function drawMushroom(g, m, dark) {
    const x = m.x * W;
    const y = groundY + 2;
    const s = m.s * Math.max(5, H * 0.022);
    const k = 1 - dark * 0.45;
    g.fillStyle = shade('#efe6d2', k);
    g.fillRect(x - s * 0.18, y - s * 0.9, s * 0.36, s * 0.9);
    const caps = ['#d8423a', '#8d5a36', '#e08a3a'];
    g.fillStyle = shade(caps[m.kind], k);
    g.beginPath();
    g.ellipse(x, y - s * 0.9, s * 0.62, s * 0.42, 0, Math.PI, 0);
    g.fill();
    if (m.kind === 0) {
      g.fillStyle = 'rgba(255,255,255,' + 0.9 * k + ')';
      g.beginPath(); g.arc(x - s * 0.22, y - s * 1.06, s * 0.07, 0, 7); g.arc(x + s * 0.18, y - s * 1.12, s * 0.06, 0, 7); g.fill();
    }
    if (m.glow && dark > 0.4) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = (dark - 0.3) * 0.8;
      g.drawImage(soft('#9dff7a', 20), x - s * 1.6, y - s * 2.2, s * 3.2, s * 3.2);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }

  function drawBackground(now, season) {
    const sky = skyAt(now);
    const c = scene.c;
    const key = [W, H, DPR, season, Math.round(sky.hour * 6), c.trees, c.mother, c.shrooms, c.logs, c.logGlow, c.rocks, c.ring, c.cave, c.caveGlow, S.seed, fxLow].join('|');
    if (key === bgKey) return sky;
    bgKey = key;
    netDirty = true;
    const g = bgx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, W, H);
    const sid = D.SEASONS[season].id;
    let top = sky.top, bottom = sky.bottom;
    if (sid === 'winter') { top = mix(top, [120, 130, 140], 0.12 * (1 - sky.dark)); bottom = mix(bottom, [200, 210, 220], 0.18 * (1 - sky.dark)); }
    if (sid === 'autumn') bottom = mix(bottom, [220, 160, 110], 0.12 * (1 - sky.dark));
    const sg = g.createLinearGradient(0, 0, 0, groundY);
    sg.addColorStop(0, rgbStr(top));
    sg.addColorStop(1, rgbStr(bottom));
    g.fillStyle = sg;
    g.fillRect(0, 0, W, groundY + 2);
    // звёзды
    if (sky.dark > 0.3) {
      const r = mulberry(99);
      for (let i = 0; i < 70; i++) {
        const sx = r() * W, sy = r() * groundY * 0.85, ss = r();
        g.fillStyle = 'rgba(255,255,255,' + (sky.dark - 0.3) * (0.4 + ss * 0.6) + ')';
        g.fillRect(sx, sy, ss > 0.85 ? 1.6 : 1, ss > 0.85 ? 1.6 : 1);
      }
    }
    // солнце / луна
    const h = sky.hour;
    if (h > 6 && h < 19.5) {
      const p = (h - 6) / 13.5;
      const sx = W * (0.12 + p * 0.76), sy = groundY * (0.85 - Math.sin(p * Math.PI) * 0.62);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(soft('#ffe9b0', 60), sx - 60, sy - 60, 120, 120);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(255,244,214,0.95)';
      g.beginPath(); g.arc(sx, sy, 8, 0, 7); g.fill();
    } else {
      const p = ((h + 24 - 19.5) % 24) / 10.5;
      const mx = W * (0.15 + p * 0.7), my = groundY * (0.8 - Math.sin(p * Math.PI) * 0.55);
      g.fillStyle = 'rgba(230,236,255,0.9)';
      g.beginPath(); g.arc(mx, my, 7, 0, 7); g.fill();
      g.fillStyle = rgbStr(top);
      g.beginPath(); g.arc(mx + 3, my - 2, 6, 0, 7); g.fill();
    }
    // холмы
    const hillCols = sid === 'winter' ? ['#6f7f8c', '#536370'] : sid === 'autumn' ? ['#4e5b3c', '#3b452c'] : ['#335744', '#27443a'];
    for (let layer = 0; layer < 2; layer++) {
      const r = mulberry(31 + layer * 17 + (S.seed % 100));
      const base = groundY - (layer === 0 ? groundY * 0.28 : groundY * 0.16);
      const amp = groundY * (layer === 0 ? 0.12 : 0.08);
      const f1 = 1.5 + r() * 2, f2 = 3 + r() * 3, p1 = r() * 6, p2 = r() * 6;
      g.fillStyle = shadeRgb(hexRgb(hillCols[layer]), 1 - sky.dark * 0.65).map((v) => v | 0).reduce((s, v, i) => s + (i ? ',' : '') + v, 'rgb(') + ')';
      g.beginPath();
      g.moveTo(0, groundY + 2);
      for (let x = 0; x <= W; x += 6) {
        const t = x / W;
        g.lineTo(x, base - Math.sin(t * f1 * 3.14 + p1) * amp - Math.sin(t * f2 * 3.14 + p2) * amp * 0.4);
      }
      g.lineTo(W, groundY + 2);
      g.closePath();
      g.fill();
    }
    // деревья
    scene.trees.forEach((tr) => drawTree(g, tr, season, sky.dark));
    // почва
    const soilG = g.createLinearGradient(0, groundY, 0, H);
    soilG.addColorStop(0, '#2a1d14');
    soilG.addColorStop(0.12, '#1b130d');
    soilG.addColorStop(1, '#070504');
    g.fillStyle = soilG;
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, groundY + 1);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, groundY + Math.sin(x * 0.05 + S.seed) * 1.6);
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    // слои и камешки
    const r = mulberry(S.seed + 5);
    g.strokeStyle = 'rgba(120,90,60,0.08)';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const y0 = groundY + soilH * (0.25 + i * 0.2);
      g.beginPath();
      for (let x = 0; x <= W; x += 10) g.lineTo(x, y0 + Math.sin(x * 0.02 + i * 2 + S.seed) * 4);
      g.stroke();
    }
    for (let i = 0; i < (fxLow ? 26 : 60); i++) {
      const px = r() * W, py = groundY + 6 + r() * (soilH - 8), ps = 0.8 + r() * 2.6;
      g.fillStyle = 'rgba(' + (60 + r() * 50 | 0) + ',' + (48 + r() * 30 | 0) + ',' + (36 + r() * 20 | 0) + ',' + (0.35 + r() * 0.35) + ')';
      g.beginPath(); g.ellipse(px, py, ps * 1.4, ps, r() * 3, 0, 7); g.fill();
    }
    // корни деревьев
    g.strokeStyle = 'rgba(92,64,42,0.55)';
    scene.trees.forEach((tr) => {
      const x = tr.x * W;
      const rr = mulberry(Math.floor(tr.s * 1e6) + 3);
      const n = tr.kind === 'mother' ? 7 : 4;
      for (let i = 0; i < n; i++) {
        g.lineWidth = tr.kind === 'mother' ? 2.4 : 1.4;
        g.beginPath();
        g.moveTo(x, groundY + 2);
        const ex = x + (rr() - 0.5) * W * (tr.kind === 'mother' ? 0.22 : 0.12);
        const ey = groundY + soilH * (0.1 + rr() * (tr.kind === 'mother' ? 0.3 : 0.18));
        g.quadraticCurveTo(x + (ex - x) * 0.2, ey * 0.6 + groundY * 0.4, ex, ey);
        g.stroke();
      }
    });
    // пещера
    if (scene.cave) {
      const cv = scene.cave;
      const cx = cv.x * W, cy = groundY + cv.y * soilH, rw = cv.w * W * 0.5, rh = cv.h * soilH * 0.5;
      const cg = g.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rw, rh));
      cg.addColorStop(0, '#020203');
      cg.addColorStop(0.85, '#050406');
      cg.addColorStop(1, 'rgba(10,8,8,0)');
      g.fillStyle = cg;
      g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 7); g.fill();
      g.fillStyle = '#1c140e';
      const rr = mulberry(S.seed + 77);
      for (let i = 0; i < 9; i++) {
        const sx = cx - rw * 0.8 + i * rw * 0.2, sl = rh * (0.25 + rr() * 0.4);
        g.beginPath(); g.moveTo(sx - 4, cy - rh * 0.82); g.lineTo(sx + 4, cy - rh * 0.82); g.lineTo(sx, cy - rh * 0.82 + sl); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < cv.n; i++) {
        const mx = cx - rw * 0.7 + rr() * rw * 1.4, my = cy + rh * (0.45 + rr() * 0.3);
        g.drawImage(glow('#8f9bff', 8), mx - 6, my - 6, 12, 12);
      }
      g.globalCompositeOperation = 'source-over';
    }
    // трава
    const grass = SEASON_GRASS[season];
    const gk = 1 - sky.dark * 0.55;
    g.strokeStyle = shade(grass, gk);
    g.lineWidth = 1.2;
    g.beginPath();
    const rg = mulberry(S.seed + 11);
    for (let x = 0; x < W; x += 3 + rg() * 4) {
      const hgt = 2 + rg() * (sid === 'winter' ? 2 : 6);
      g.moveTo(x, groundY + 1);
      g.lineTo(x + (rg() - 0.5) * 3, groundY + 1 - hgt);
    }
    g.stroke();
    if (sid === 'winter') {
      g.fillStyle = 'rgba(232,240,246,' + (0.85 * gk + 0.1) + ')';
      g.beginPath();
      g.moveTo(0, groundY + 3);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, groundY - 1.5 + Math.sin(x * 0.09 + S.seed) * 1.2);
      g.lineTo(W, groundY + 3);
      g.closePath();
      g.fill();
    }
    // брёвна-гнилушки
    scene.logs.forEach((l, li) => {
      const x = l.x * W, w = l.w * W, y = groundY - 2, hh = Math.max(7, H * 0.03);
      g.fillStyle = shade('#4a3526', gk);
      g.beginPath(); g.ellipse(x + w / 2, y, w / 2, hh / 2, 0, 0, 7); g.fill();
      g.fillStyle = shade('#6b4f39', gk);
      g.beginPath(); g.ellipse(x + w, y, hh * 0.3, hh / 2, 0, 0, 7); g.fill();
      g.globalCompositeOperation = 'lighter';
      const rr = mulberry(S.seed + 300 + li);
      const n = Math.ceil(c.logGlow / Math.max(1, scene.logs.length));
      for (let i = 0; i < n; i++) {
        const gx = x + rr() * w * 0.95, gy = y + (rr() - 0.5) * hh * 0.6;
        g.globalAlpha = 0.5 + sky.dark * 0.5;
        g.drawImage(glow('#9dff7a', 7), gx - 4, gy - 4, 8, 8);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    });
    // камни с лишайником
    scene.rocks.forEach((k, ki) => {
      const x = k.x * W, w = k.w * W, y = groundY;
      g.fillStyle = shade('#6c7074', gk);
      g.beginPath(); g.ellipse(x + w / 2, y - w * 0.18, w / 2, w * 0.36, 0, Math.PI, 0); g.fill();
      const rr = mulberry(S.seed + 500 + ki);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = shade(rr() < 0.6 ? '#c9e05a' : '#e2a34a', gk);
        g.beginPath(); g.arc(x + w * (0.2 + rr() * 0.6), y - w * (0.05 + rr() * 0.3), 1.2 + rr() * 1.8, 0, 7); g.fill();
      }
    });
    // ведьмин круг
    if (scene.ring) {
      const cx = scene.ring.x * W, n = scene.ring.n;
      const rw = W * 0.09, rh = 5;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (i / (n - 1)) * Math.PI;
        const mx = cx + Math.cos(a) * rw, my = groundY + 1 + Math.sin(a) * -rh * -1 - 1;
        g.fillStyle = shade('#efe0f5', gk);
        g.fillRect(mx - 0.8, my - 4, 1.6, 4);
        g.fillStyle = shade('#b07ad6', gk);
        g.beginPath(); g.ellipse(mx, my - 4, 2.6, 1.8, 0, Math.PI, 0); g.fill();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.35 + sky.dark * 0.5;
        g.drawImage(glow('#d49bff', 8), mx - 6, my - 10, 12, 12);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
      }
    }
    // грибы
    scene.shrooms.forEach((m) => drawMushroom(g, m, sky.dark));
    return sky;
  }

  // ---------------------------------------------------------------------------
  // Планета
  // ---------------------------------------------------------------------------
  const PNET = { nodes: [], tips: [], counts: new Array(NG).fill(0), grid: new Uint16Array(28 * 14), rng: mulberry(2), seed: -1 };
  const ppulses = [];

  function pTargets() {
    const g = S.gens;
    const out = new Array(NG).fill(0);
    let base = 0;
    for (let t = 0; t < 10; t++) base += g[t];
    const b = Math.min(640, 160 + Math.round(Math.pow(base, 0.7) * 2));
    for (let t = 0; t < 10; t++) out[t] = Math.round(b / 10);
    out[10] = g[10] > 0 ? Math.min(300, Math.round(6 * Math.pow(g[10], 0.8)) + 16) : 0;
    out[11] = g[11] > 0 ? Math.min(240, Math.round(5 * Math.pow(g[11], 0.8)) + 12) : 0;
    return out;
  }

  const PG_X = 28, PG_Y = 14;
  function pCell(p) {
    const u = Math.atan2(p[2], p[0]) / (Math.PI * 2) + 0.5;
    const v = Math.asin(Math.max(-1, Math.min(1, p[1]))) / Math.PI + 0.5;
    return Math.min(PG_Y - 1, (v * PG_Y) | 0) * PG_X + Math.min(PG_X - 1, (u * PG_X) | 0);
  }

  function pReset(seed) {
    PNET.rng = mulberry(seed + 1000);
    PNET.nodes = [];
    PNET.tips = [];
    PNET.counts = new Array(NG).fill(0);
    PNET.grid = new Uint16Array(PG_X * PG_Y);
    PNET.seed = seed;
    const r = PNET.rng;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 2;
      const rr = Math.sqrt(1 - y * y);
      const th = i * 2.39996 + r() * 0.6;
      const p = [Math.cos(th) * rr, y * 0.9, Math.sin(th) * rr];
      const len = Math.hypot(p[0], p[1], p[2]);
      p[0] /= len; p[1] /= len; p[2] /= len;
      const h = tangent(p, r);
      PNET.nodes.push({ p, h, par: -1, t: i % 10, tip: true });
      PNET.tips.push(PNET.nodes.length - 1);
      PNET.grid[pCell(p)]++;
    }
    ppulses.length = 0;
  }

  function tangent(p, r) {
    let v = [r() - 0.5, r() - 0.5, r() - 0.5];
    const d = v[0] * p[0] + v[1] * p[1] + v[2] * p[2];
    v = [v[0] - d * p[0], v[1] - d * p[1], v[2] - d * p[2]];
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function pGrow(type) {
    const nodes = PNET.nodes;
    const r = PNET.rng;
    const cap = Math.max(4, Math.ceil(nodes.length / (PG_X * PG_Y) * 2.4) + 2);
    for (let attempt = 0; attempt < 8; attempt++) {
      let pi;
      let fromTip = false;
      if (PNET.tips.length && r() < 0.6) {
        const k = (r() * PNET.tips.length) | 0;
        pi = PNET.tips[k];
        if (!nodes[pi].tip) { PNET.tips[k] = PNET.tips[PNET.tips.length - 1]; PNET.tips.pop(); pi = (r() * nodes.length) | 0; }
        else fromTip = true;
      } else pi = (r() * nodes.length) | 0;
      const n = nodes[pi];
      const p = n.p;
      // поворот направления вокруг нормали
      const phi = fromTip ? (r() - 0.5) * 0.9 : (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.8);
      const h = n.h;
      const cr = [p[1] * h[2] - p[2] * h[1], p[2] * h[0] - p[0] * h[2], p[0] * h[1] - p[1] * h[0]];
      const c = Math.cos(phi), sn = Math.sin(phi);
      let nh = [h[0] * c + cr[0] * sn, h[1] * c + cr[1] * sn, h[2] * c + cr[2] * sn];
      const step = (type >= 10 ? 0.06 : 0.05) + r() * 0.035;
      let np = [p[0] + nh[0] * step, p[1] + nh[1] * step, p[2] + nh[2] * step];
      const l = Math.hypot(np[0], np[1], np[2]);
      np = [np[0] / l, np[1] / l, np[2] / l];
      const cell = pCell(np);
      if (PNET.grid[cell] >= cap) continue;
      PNET.grid[cell]++;
      const d = nh[0] * np[0] + nh[1] * np[1] + nh[2] * np[2];
      nh = [nh[0] - d * np[0], nh[1] - d * np[1], nh[2] - d * np[2]];
      const hl = Math.hypot(nh[0], nh[1], nh[2]) || 1;
      nh = [nh[0] / hl, nh[1] / hl, nh[2] / hl];
      if (n.tip) n.tip = false;
      nodes.push({ p: np, h: nh, par: pi, t: type, tip: true });
      PNET.tips.push(nodes.length - 1);
      break;
    }
    PNET.counts[type]++;
  }

  function pUpdate(maxSteps) {
    const tg = pTargets();
    let steps = 0;
    for (let pass = 0; pass < 6 && steps < maxSteps; pass++) {
      for (let t = 0; t < NG && steps < maxSteps; t++) {
        if (PNET.counts[t] < tg[t]) { pGrow(t); steps++; }
      }
    }
  }

  function drawStars() {
    const g = starx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const bgG = g.createRadialGradient(W * 0.5, H * 0.5, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    bgG.addColorStop(0, '#0b1424');
    bgG.addColorStop(1, '#02040a');
    g.fillStyle = bgG;
    g.fillRect(0, 0, W, H);
    const r = mulberry(4242);
    for (let i = 0; i < 160; i++) {
      const s = r();
      g.fillStyle = 'rgba(' + (200 + r() * 55 | 0) + ',' + (210 + r() * 45 | 0) + ',255,' + (0.25 + s * 0.65) + ')';
      const z = s > 0.92 ? 1.8 : 1;
      g.fillRect(r() * W, r() * H, z, z);
    }
    // туманность
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.18;
    g.drawImage(soft('#7f5cff', 128), W * 0.05, H * 0.05, W * 0.6, H * 0.5);
    g.drawImage(soft('#2fbf8a', 128), W * 0.45, H * 0.45, W * 0.6, H * 0.55);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  function planetGeom() {
    const ark = S && S.ark > 0;
    const cx = W / 2;
    const cy = ark ? H * 0.57 : H * 0.5 + 4;
    const rad = ark ? Math.min(W * 0.31, H * 0.32) : Math.min(W * 0.33, H * 0.36);
    return { cx, cy, rad };
  }

  const PPATHS = [];
  function drawPlanet(g, now, dt) {
    g.drawImage(starc, 0, 0, W, H);
    const { cx, cy, rad } = planetGeom();
    const rot = now * 0.00007;
    const tilt = 0.38;
    const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
    // атмосфера
    g.globalCompositeOperation = 'lighter';
    const atm = g.createRadialGradient(cx, cy, rad * 0.92, cx, cy, rad * 1.32);
    atm.addColorStop(0, 'rgba(94,240,184,0.28)');
    atm.addColorStop(0.4, 'rgba(70,170,220,0.12)');
    atm.addColorStop(1, 'rgba(40,90,160,0)');
    g.fillStyle = atm;
    g.beginPath(); g.arc(cx, cy, rad * 1.32, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over';
    // тело
    const body = g.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.1, cx, cy, rad);
    body.addColorStop(0, '#1d3b45');
    body.addColorStop(0.55, '#0c1d26');
    body.addColorStop(1, '#03080c');
    g.fillStyle = body;
    g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill();
    // ядро
    if (S.gens[11] > 0) {
      const pulse = 0.55 + 0.25 * Math.sin(now * 0.002);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = pulse;
      g.drawImage(soft('#ff6f5e', 128), cx - rad * 0.75, cy - rad * 0.75, rad * 1.5, rad * 1.5);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    // проекция сети
    const nodes = PNET.nodes;
    if (!PPATHS.length) for (let t = 0; t <= NG; t++) PPATHS.push(null);
    for (let t = 0; t <= NG; t++) PPATHS[t] = new Path2D();
    const sx = new Float32Array(nodes.length), sy = new Float32Array(nodes.length), sz = new Float32Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i].p;
      const x1 = p[0] * cr + p[2] * sr;
      const z1 = -p[0] * sr + p[2] * cr;
      const y2 = p[1] * ct - z1 * st;
      const z2 = p[1] * st + z1 * ct;
      sx[i] = cx + x1 * rad;
      sy[i] = cy - y2 * rad;
      sz[i] = z2;
    }
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.par < 0) continue;
      const front = sz[i] > 0 && sz[n.par] > 0;
      const path = front ? PPATHS[n.t] : PPATHS[NG];
      path.moveTo(sx[n.par], sy[n.par]);
      path.lineTo(sx[i], sy[i]);
    }
    g.lineCap = 'round';
    g.globalAlpha = 0.08;
    g.strokeStyle = '#8fffd2';
    g.lineWidth = 1;
    g.stroke(PPATHS[NG]);
    for (let t = 0; t < NG; t++) {
      const col = D.GENS[t].color;
      const w = t >= 10 ? 1.7 : 1.1;
      if (!fxLow) {
        g.globalAlpha = 0.16;
        g.strokeStyle = col;
        g.lineWidth = w * 4;
        g.stroke(PPATHS[t]);
      }
      g.globalAlpha = 0.85;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.stroke(PPATHS[t]);
    }
    g.globalAlpha = 1;
    // импульсы
    const want = Math.min(fxLow ? 10 : 26, Math.round(3 + Math.log10(1 + (S._d ? S._d.nps : 0)) * 1.2));
    while (ppulses.length < want && nodes.length > 10) ppulses.push({ i: (Math.random() * nodes.length) | 0, f: 0 });
    if (ppulses.length > want) ppulses.length = want;
    g.globalCompositeOperation = 'lighter';
    for (const p of ppulses) {
      const n = nodes[p.i];
      if (!n || n.par < 0) { p.i = (Math.random() * nodes.length) | 0; continue; }
      p.f += dt * 2.2;
      if (p.f >= 1) { p.f = 0; p.i = n.par; continue; }
      const a = p.i, b = n.par;
      if (sz[a] <= 0 || sz[b] <= 0) continue;
      const x = sx[a] + (sx[b] - sx[a]) * p.f, y = sy[a] + (sy[b] - sy[a]) * p.f;
      g.drawImage(glow(D.GENS[n.t].color, 8), x - 8, y - 8);
    }
    g.globalCompositeOperation = 'source-over';
    // терминатор
    const sh = g.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(0.55, 'rgba(0,0,0,0.05)');
    sh.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = sh;
    g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill();
    // ковчег
    if (S.ark > 0) drawArk(g, cx, cy - rad, rad, now, dt);
  }

  function drawArk(g, x, y, rad, now, dt) {
    const stage = S.ark;
    const hgt = Math.max(12, Math.min(rad * (0.14 + 0.1 * Math.min(5, stage)), y - 30));
    g.strokeStyle = '#ffb69e';
    g.lineWidth = 2.5;
    g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(x, y + 6);
    g.quadraticCurveTo(x + 6, y - hgt * 0.5, x, y - hgt);
    g.stroke();
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter';
    const pulse = 0.7 + 0.3 * Math.sin(now * 0.004);
    g.globalAlpha = pulse;
    const s = 10 + stage * 3;
    g.drawImage(glow('#ffb69e', 24), x - s, y - hgt - s, s * 2, s * 2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffd9c9';
    g.beginPath(); g.ellipse(x, y - hgt, 4 + stage, 6 + stage * 1.4, 0, 0, 7); g.fill();
    if (S.ending && Math.random() < dt * (fxLow ? 10 : 28)) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      const sp = 40 + Math.random() * 90;
      addPart({ x, y: y - hgt, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 2.4 + Math.random() * 1.5, size: 4 + Math.random() * 4, color: Math.random() < 0.5 ? '#c7a2ff' : '#ffd9c9', g: -8 });
    }
  }

  // ---------------------------------------------------------------------------
  // Светлячок
  // ---------------------------------------------------------------------------
  const ffTrail = [];
  let ffLast = null;
  function ffPos(f, now) {
    const t = (now - f.born) / 1000;
    const r = mulberry(f.seed);
    const a = r() * 6.28, b = r() * 6.28, c = r() * 6.28;
    const x = W * (0.5 + 0.4 * Math.sin(t * 0.5 + a) * Math.cos(t * 0.23 + b));
    const y = H * (0.42 + 0.26 * Math.sin(t * 0.8 + c)) + Math.sin(t * 5) * 4;
    return { x: Math.max(22, Math.min(W - 22, x)), y: Math.max(48, Math.min(H - 40, y)) };
  }

  function drawFirefly(g, now) {
    const f = S.ff.active;
    if (!f) { ffTrail.length = 0; ffLast = null; return; }
    const p = ffPos(f, now);
    ffLast = p;
    ffTrail.push(p);
    if (ffTrail.length > 14) ffTrail.shift();
    const age = (now - f.born) / 1000;
    const left = (f.until - now) / 1000;
    let a = Math.min(1, age / 0.6);
    if (left < 2.5) a *= 0.45 + 0.55 * Math.abs(Math.sin(left * 7));
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ffTrail.length; i++) {
      const q = ffTrail[i];
      g.globalAlpha = a * (i / ffTrail.length) * 0.35;
      g.drawImage(glow('#e9ff8a', 6), q.x - 4, q.y - 4, 8, 8);
    }
    const pulse = 0.8 + 0.2 * Math.sin(now * 0.012);
    g.globalAlpha = a * 0.55 * pulse;
    g.drawImage(soft('#e9ff8a', 40), p.x - 40, p.y - 40, 80, 80);
    g.globalAlpha = a;
    g.drawImage(glow('#f4ffb0', 14), p.x - 14, p.y - 14, 28, 28);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    // крылышки
    g.strokeStyle = 'rgba(230,255,240,' + 0.5 * a + ')';
    g.lineWidth = 1;
    const flap = Math.sin(now * 0.05) * 4;
    g.beginPath();
    g.ellipse(p.x - 4, p.y - 3, 4, 2 + flap * 0.2, -0.5, 0, 7);
    g.ellipse(p.x + 4, p.y - 3, 4, 2 + flap * 0.2, 0.5, 0, 7);
    g.stroke();
  }

  R.hitFirefly = function (x, y) {
    if (!S || !S.ff.active || !ffLast) return false;
    return Math.hypot(x - ffLast.x, y - ffLast.y) < 38;
  };

  R.fireflyPos = function () { return ffLast; };

  R.catchFx = function () {
    if (!ffLast) return;
    const { x, y } = ffLast;
    for (let i = 0; i < (fxLow ? 16 : 40); i++) {
      const a = Math.random() * Math.PI * 2, sp = 50 + Math.random() * 160;
      addPart({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.8 + Math.random() * 0.8, size: 5 + Math.random() * 5, color: '#e9ff8a', g: 20 });
    }
    ripples.push({ x, y, r: 6, life: 0, max: 0.7, color: '#e9ff8a' });
  };

  // ---------------------------------------------------------------------------
  // Публичное API
  // ---------------------------------------------------------------------------
  R.init = function (canvas, state) {
    cv = canvas;
    ctx = cv.getContext('2d');
    S = state;
    R.resize();
  };

  R.setState = function (state) {
    S = state;
    scene = null;
    bgKey = '';
    netReset(S.seed);
    pReset(S.seed);
  };

  R.setFx = function (low) {
    fxLow = !!low;
    bgKey = '';
    netDirty = true;
    R.resize();
  };

  R.resize = function () {
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    DPR = Math.min(fxLow ? 1.5 : 2, root.devicePixelRatio || 1);
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    groundY = Math.round(H * 0.36);
    soilH = H - groundY - 10;
    bg = makeCanvas(cv.width, cv.height); bgx = bg.getContext('2d');
    netc = makeCanvas(cv.width, cv.height); netx = netc.getContext('2d');
    starc = makeCanvas(cv.width, cv.height); starx = starc.getContext('2d');
    bgKey = '';
    netDirty = true;
    drawStars();
    initSky();
  };

  R.setView = function (v) {
    if (v === view) return;
    view = v;
    fade = 1;
    parts.length = 0;
  };
  R.getView = function () { return view; };

  let lastCounts = '';
  R.frame = function (now, dt) {
    if (!ctx || !S) return;
    tNow = now;
    if (NET.seed !== S.seed) { netReset(S.seed); pReset(S.seed); scene = null; }
    const counts = sceneCounts();
    const ck = JSON.stringify(counts);
    if (!scene || ck !== lastCounts) { scene = buildScene(); lastCounts = ck; }
    const season = S._d ? S._d.season : 0;
    const g = ctx;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (view === 'planet') {
      pUpdate(fxLow ? 6 : 14);
      drawPlanet(g, now, dt);
    } else {
      const sky = drawBackground(now, season);
      const grew = netUpdate(fxLow ? 3 : 6);
      if (netDirty && (now - lastNetDraw > (grew ? 120 : 0))) { drawNet(sky.dark); lastNetDraw = now; }
      g.drawImage(bg, 0, 0, W, H);
      drawSky(g, dt, season, sky.dark);
      g.drawImage(netc, 0, 0, W, H);
      updatePulses(dt);
      drawPulses(g);
      // спора-источник
      const o = NET.nodes[0];
      const ox = o.x * W, oy = groundY + o.y * soilH;
      const pulse = 0.75 + 0.25 * Math.sin(now * 0.003);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = pulse;
      const gs = 16 + Math.min(14, Math.log10(1 + (S._d ? S._d.nps : 0)) * 1.5);
      g.drawImage(glow('#9effd8', 24), ox - gs, oy - gs, gs * 2, gs * 2);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      if (!fxLow) drawMotes(g, dt);
    }
    updateParts(dt);
    drawParts(g);
    drawFirefly(g, now);
    if (fade > 0) {
      g.fillStyle = 'rgba(2,6,5,' + Math.min(1, fade) + ')';
      g.fillRect(0, 0, W, H);
      fade = Math.max(0, fade - dt * 1.6);
    }
  };

  // мгновенно дорастить сеть (после загрузки)
  R.growAll = function () {
    if (!S) return;
    if (NET.seed !== S.seed) { netReset(S.seed); pReset(S.seed); }
    scene = buildScene();
    lastCounts = JSON.stringify(sceneCounts());
    netUpdate(5000);
    pUpdate(5000);
    netDirty = true;
  };

  R.size = function () { return { W, H, groundY }; };
})(typeof window !== 'undefined' ? window : globalThis);
