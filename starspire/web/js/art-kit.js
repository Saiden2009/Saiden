/* Звёздный шпиль — набор для рисования: цвета, мультяшная заливка с тенью и бликом, обводка, глаза, свечение.
   Свет всегда падает сверху слева в экранных координатах: тень и блик считаются с учётом поворота
   и зеркального отражения детали, поэтому руки, оружие и хвосты освещены одинаково. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const TAU = Math.PI * 2;
  const K = SS.kit = {};
  const NONE = {};

  // ---------------------------------------------------------------------------
  // Цвета
  // ---------------------------------------------------------------------------
  const rgbCache = new Map();
  function hex2rgb(h) {
    let v = rgbCache.get(h);
    if (v) return v;
    let s = h.charAt(0) === '#' ? h.slice(1) : h;
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(h, v);
    return v;
  }
  const c255 = (x) => (x < 0 ? 0 : x > 255 ? 255 : Math.round(x));
  function rgb2hex(r, g, b) {
    return '#' + ((1 << 24) | (c255(r) << 16) | (c255(g) << 8) | c255(b)).toString(16).slice(1);
  }
  const mixCache = new Map();
  K.mix = function (a, b, t) {
    const key = a + b + t;
    let v = mixCache.get(key);
    if (v) return v;
    const A = hex2rgb(a), B = hex2rgb(b);
    v = rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
    if (mixCache.size > 6000) mixCache.clear();
    mixCache.set(key, v);
    return v;
  };
  K.light = (c, t) => K.mix(c, '#fff6df', t);
  K.dark = (c, t) => K.mix(c, '#170d2b', t);
  K.rgba = function (c, a) {
    const v = hex2rgb(c);
    return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')';
  };
  const palCache = new Map();
  // палитра детали: основа, тень, блик, обводка
  K.pal = function (c) {
    let p = palCache.get(c);
    if (p) return p;
    p = {
      b: c,
      sh: K.mix(K.dark(c, 0.30), '#4b2f86', 0.08),
      deep: K.dark(c, 0.52),
      hl: K.light(c, 0.36),
      ol: K.mix(K.dark(c, 0.66), '#140a1e', 0.25)
    };
    palCache.set(c, p);
    return p;
  };

  // ---------------------------------------------------------------------------
  // Направление света в локальных координатах (с учётом поворота и отражения)
  // ---------------------------------------------------------------------------
  const LX = -0.55, LY = -0.835;
  K.lightDir = function (c) {
    const m = c.getTransform();
    const det = m.a * m.d - m.b * m.c || 1;
    const x = (m.d * LX - m.c * LY) / det, y = (-m.b * LX + m.a * LY) / det;
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };

  // ---------------------------------------------------------------------------
  // Построители контуров: функция (ctx) => добавляет замкнутый контур, у неё есть .b = [x0,y0,x1,y1]
  // ---------------------------------------------------------------------------
  function withBox(f, x0, y0, x1, y1) { f.b = [x0, y0, x1, y1]; return f; }
  K.ell = function (cx, cy, rx, ry, rot) {
    rot = rot || 0;
    return withBox(function (c) {
      c.moveTo(cx + rx * Math.cos(rot), cy + rx * Math.sin(rot));
      c.ellipse(cx, cy, rx, ry, rot, 0, TAU);
    }, cx - rx, cy - ry, cx + rx, cy + ry);
  };
  K.circ = (cx, cy, r) => K.ell(cx, cy, r, r, 0);
  function boxOf(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] < x0) x0 = p[i];
      if (p[i] > x1) x1 = p[i];
      if (p[i + 1] < y0) y0 = p[i + 1];
      if (p[i + 1] > y1) y1 = p[i + 1];
    }
    return [x0, y0, x1, y1];
  }
  K.boxOf = boxOf;
  // гладкий замкнутый контур через точки (Катмулл — Ром)
  K.smoothPath = function (c, p, k) {
    const n = p.length >> 1;
    k = k == null ? 1 / 6 : k;
    c.moveTo(p[0], p[1]);
    for (let i = 0; i < n; i++) {
      const i0 = ((i - 1 + n) % n) * 2, i1 = i * 2, i2 = ((i + 1) % n) * 2, i3 = ((i + 2) % n) * 2;
      c.bezierCurveTo(
        p[i1] + (p[i2] - p[i0]) * k, p[i1 + 1] + (p[i2 + 1] - p[i0 + 1]) * k,
        p[i2] - (p[i3] - p[i1]) * k, p[i2 + 1] - (p[i3 + 1] - p[i1 + 1]) * k,
        p[i2], p[i2 + 1]);
    }
    c.closePath();
  };
  // открытая гладкая линия через точки
  K.smoothLine = function (c, p, k) {
    const n = p.length >> 1;
    k = k == null ? 1 / 6 : k;
    c.moveTo(p[0], p[1]);
    for (let i = 0; i < n - 1; i++) {
      const i0 = Math.max(0, i - 1) * 2, i1 = i * 2, i2 = (i + 1) * 2, i3 = Math.min(n - 1, i + 2) * 2;
      c.bezierCurveTo(
        p[i1] + (p[i2] - p[i0]) * k, p[i1 + 1] + (p[i2 + 1] - p[i0 + 1]) * k,
        p[i2] - (p[i3] - p[i1]) * k, p[i2 + 1] - (p[i3 + 1] - p[i1 + 1]) * k,
        p[i2], p[i2 + 1]);
    }
  };
  K.blob = function (p, k) {
    const b = boxOf(p);
    return withBox(function (c) { K.smoothPath(c, p, k); }, b[0], b[1], b[2], b[3]);
  };
  K.poly = function (p) {
    const b = boxOf(p);
    return withBox(function (c) {
      c.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
      c.closePath();
    }, b[0], b[1], b[2], b[3]);
  };
  K.rrect = function (x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    return withBox(function (c) {
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }, x, y, x + w, y + h);
  };
  // сужающаяся «капсула» между двумя точками (конечности, хвосты, рукояти)
  K.limb = function (x1, y1, x2, y2, r1, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const h = Math.PI / 2;
    return withBox(function (c) {
      c.moveTo(x1 + r1 * Math.cos(a + h), y1 + r1 * Math.sin(a + h));
      c.arc(x1, y1, r1, a + h, a - h + TAU);
      c.lineTo(x2 + r2 * Math.cos(a - h), y2 + r2 * Math.sin(a - h));
      c.arc(x2, y2, r2, a - h, a + h);
      c.closePath();
    }, Math.min(x1 - r1, x2 - r2), Math.min(y1 - r1, y2 - r2), Math.max(x1 + r1, x2 + r2), Math.max(y1 + r1, y2 + r2));
  };
  K.path = function (fn, b) { return withBox(fn, b[0], b[1], b[2], b[3]); };

  // ---------------------------------------------------------------------------
  // Главная функция: деталь с мультяшной светотенью и обводкой
  // o: so — смещение тени (доля размера), ho — смещение блика, hla — сила блика,
  //    grad — [верх, низ] вертикальный градиент основы, alpha, gloss — глянцевое пятно,
  //    rim — цвет отражённого света по теневому краю, tex(ctx, pal) — рисунок поверх (внутри контура),
  //    lw / olc / ol:false — обводка, flat — без светотени, shc / hlc — свои цвета тени и блика
  // ---------------------------------------------------------------------------
  K.lw = 1.6;
  K.part = function (c, build, col, o) {
    o = o || NONE;
    const p = typeof col === 'string' ? K.pal(col) : col;
    const b = build.b || [-10, -10, 10, 10];
    const sz = Math.max(2, Math.min(b[2] - b[0], b[3] - b[1]));
    const alpha = o.alpha == null ? 1 : o.alpha;
    const base = c.globalAlpha;
    c.save();
    if (alpha < 1) c.globalAlpha = base * alpha;
    c.beginPath();
    build(c);
    if (o.grad) {
      const g = c.createLinearGradient(0, b[1], 0, b[3]);
      g.addColorStop(0, o.grad[0]);
      g.addColorStop(1, o.grad[1]);
      c.fillStyle = g;
    } else c.fillStyle = p.b;
    c.fill();
    if (!o.flat) {
      c.clip();
      const L = K.lightDir(c);
      const so = (o.so == null ? 0.2 : o.so) * sz;
      if (so > 0) {
        c.beginPath();
        build(c);
        c.translate(L[0] * so, L[1] * so);
        build(c);
        c.translate(-L[0] * so, -L[1] * so);
        c.fillStyle = o.shc || p.sh;
        c.fill('evenodd');
      }
      if (o.rim) {
        const r = Math.max(0.8, sz * 0.06);
        c.beginPath();
        build(c);
        c.translate(L[0] * r, L[1] * r);
        build(c);
        c.translate(-L[0] * r, -L[1] * r);
        c.globalAlpha = base * alpha * (o.rima || 0.55);
        c.fillStyle = o.rim;
        c.fill('evenodd');
        c.globalAlpha = base * alpha;
      }
      const ho = (o.ho == null ? 0.09 : o.ho) * sz;
      if (ho > 0) {
        c.beginPath();
        build(c);
        c.translate(-L[0] * ho, -L[1] * ho);
        build(c);
        c.translate(L[0] * ho, L[1] * ho);
        c.globalAlpha = base * alpha * (o.hla == null ? 0.85 : o.hla);
        c.fillStyle = o.hlc || p.hl;
        c.fill('evenodd');
        c.globalAlpha = base * alpha;
      }
      if (o.gloss) {
        const gx = b[0] + (b[2] - b[0]) * 0.32, gy = b[1] + (b[3] - b[1]) * 0.28;
        const gr = sz * 0.42;
        const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
        g.addColorStop(0, 'rgba(255,255,255,' + (o.gloss === true ? 0.55 : o.gloss) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      if (o.tex) o.tex(c, p);
    }
    c.restore();
    if (o.ol !== false) {
      c.save();
      if (alpha < 1) c.globalAlpha = base * alpha;
      c.beginPath();
      build(c);
      c.lineWidth = o.lw || K.lw;
      c.lineJoin = 'round';
      c.strokeStyle = o.olc || p.ol;
      c.stroke();
      c.restore();
    }
  };

  // просто залить контур (без светотени), например для внутренних деталей
  K.fill = function (c, build, color, alpha) {
    c.save();
    if (alpha != null) c.globalAlpha *= alpha;
    c.beginPath();
    build(c);
    c.fillStyle = color;
    c.fill();
    c.restore();
  };
  // линия-штрих (складки, швы, трещины, пряди)
  K.line = function (c, pts, color, lw, o) {
    o = o || NONE;
    c.save();
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    c.beginPath();
    if (o.smooth) K.smoothLine(c, pts);
    else {
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    }
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = color;
    c.stroke();
    c.restore();
  };
  // мягкое пятно (контактная тень, затенение под головой и т. п.)
  K.soft = function (c, x, y, rx, ry, color, a) {
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, K.rgba(color, a));
    g.addColorStop(1, K.rgba(color, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU);
    c.fill();
    c.restore();
  };
  // свечение (аддитивное)
  K.glow = function (c, x, y, r, color, a) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, K.rgba(color, a == null ? 0.8 : a));
    g.addColorStop(0.4, K.rgba(color, (a == null ? 0.8 : a) * 0.35));
    g.addColorStop(1, K.rgba(color, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.restore();
  };
  // мелкая крапинка внутри текущего клипа/области
  K.speckle = function (c, rnd, b, n, color, r0, r1, a) {
    c.save();
    c.fillStyle = color;
    if (a != null) c.globalAlpha *= a;
    for (let i = 0; i < n; i++) {
      const x = b[0] + rnd() * (b[2] - b[0]), y = b[1] + rnd() * (b[3] - b[1]);
      const r = r0 + rnd() * (r1 - r0);
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.restore();
  };
  // клип по контуру и рисование внутри
  K.inside = function (c, build, fn) {
    c.save();
    c.beginPath();
    build(c);
    c.clip();
    fn(c);
    c.restore();
  };

  // ---------------------------------------------------------------------------
  // Глаза. o: iris, pupil, white, look:[dx,dy], lid (0..1 закрыто), slit, glow, lash, brow, irisR, shine
  // ---------------------------------------------------------------------------
  K.eye = function (c, x, y, rx, ry, o) {
    o = o || NONE;
    const lid = o.lid || 0;
    const lw = o.lw || Math.max(0.9, Math.min(rx, ry) * 0.22);
    const lk = o.look || [0, 0];
    c.save();
    if (lid >= 0.95) {
      // закрытый глаз — дуга
      c.beginPath();
      c.ellipse(x, y + ry * 0.1, rx, ry * 0.35, 0, 0.1, Math.PI - 0.1);
      c.lineWidth = lw * 1.1;
      c.lineCap = 'round';
      c.strokeStyle = o.olc || '#2a1626';
      c.stroke();
      c.restore();
      return;
    }
    if (o.glow) K.glow(c, x, y, Math.max(rx, ry) * 2.6, o.glow, 0.55);
    const eyeShape = (cc) => {
      cc.moveTo(x + rx, y);
      cc.ellipse(x, y, rx, ry, 0, 0, TAU);
    };
    // белок
    c.beginPath();
    eyeShape(c);
    c.fillStyle = o.white || '#fbf7ee';
    c.fill();
    c.save();
    c.clip();
    // тень от века
    c.fillStyle = K.rgba(o.shade || '#7a6a8f', 0.35);
    c.beginPath();
    c.ellipse(x, y - ry * 0.95, rx * 1.3, ry * 0.7, 0, 0, TAU);
    c.fill();
    // радужка
    const ir = (o.irisR || 0.62) * Math.min(rx, ry * 1.15);
    const ix = x + lk[0] * rx * 0.35, iy = y + lk[1] * ry * 0.3 + ry * 0.06;
    if (o.iris) {
      const g = c.createRadialGradient(ix, iy + ir * 0.35, ir * 0.1, ix, iy, ir);
      g.addColorStop(0, K.light(o.iris, 0.45));
      g.addColorStop(0.55, o.iris);
      g.addColorStop(1, K.dark(o.iris, 0.45));
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(ix, iy, ir, ir * (o.irisY || 1.08), 0, 0, TAU);
      c.fill();
      // зрачок
      c.fillStyle = o.pupil || '#120a18';
      c.beginPath();
      if (o.slit) c.ellipse(ix, iy, ir * 0.22, ir * 0.85, 0, 0, TAU);
      else c.ellipse(ix, iy, ir * 0.48, ir * 0.52, 0, 0, TAU);
      c.fill();
    }
    // веко (полуприкрытый глаз)
    if (lid > 0) {
      c.fillStyle = o.lidc || '#c98f74';
      c.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 * lid + 1);
    }
    c.restore();
    // блики
    if (o.shine !== false && o.iris) {
      c.fillStyle = 'rgba(255,255,255,0.95)';
      c.beginPath();
      c.ellipse(ix - ir * 0.38, iy - ir * 0.42, ir * 0.3, ir * 0.26, -0.5, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(ix + ir * 0.35, iy + ir * 0.4, ir * 0.13, 0, TAU);
      c.fill();
    }
    if (o.anime) {
      // «анимешный» глаз: без общего контура, толстая линия ресниц сверху с хвостиком у внешнего угла
      const w = o.wing || 1;
      c.strokeStyle = o.olc || '#2a1626';
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(x - w * rx * 1.02, y - ry * 0.2);
      c.quadraticCurveTo(x - w * rx * 0.75, y - ry * 1.12, x + w * rx * 0.1, y - ry * 1.08);
      c.quadraticCurveTo(x + w * rx * 0.85, y - ry * 1.02, x + w * rx * 1.12, y - ry * 0.42);
      c.quadraticCurveTo(x + w * rx * 1.35, y - ry * 0.62, x + w * rx * 1.5, y - ry * 0.9);
      c.lineWidth = lw * 1.75;
      c.stroke();
      c.beginPath();
      c.moveTo(x + w * rx * 0.25, y + ry * 1.0);
      c.quadraticCurveTo(x + w * rx * 0.8, y + ry * 0.9, x + w * rx * 0.98, y + ry * 0.4);
      c.lineWidth = lw * 0.5;
      c.stroke();
      c.restore();
      return;
    }
    // контур и верхнее веко потолще
    c.beginPath();
    eyeShape(c);
    c.lineWidth = lw * 0.7;
    c.strokeStyle = o.olc || '#2a1626';
    c.stroke();
    if (o.lash !== false) {
      c.beginPath();
      const top = lid > 0 ? y - ry + ry * 2 * lid : y - ry;
      c.ellipse(x, lid > 0 ? top + ry * 0.0 : y, rx * 1.02, lid > 0 ? ry * 0.25 : ry, 0, Math.PI * 1.08, Math.PI * 1.92);
      c.lineWidth = lw * 1.3;
      c.lineCap = 'round';
      c.stroke();
    }
    c.restore();
  };

  // светящийся глаз нежити/демона: без белка, яркий центр
  K.glowEye = function (c, x, y, r, color, core) {
    K.glow(c, x, y, r * 3.2, color, 0.6);
    c.save();
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, core || '#ffffff');
    g.addColorStop(0.45, K.light(color, 0.3));
    g.addColorStop(1, K.rgba(color, 0.0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.restore();
  };

  // ---------------------------------------------------------------------------
  // Полоса-взмах оружия (дуга с прозрачностью)
  // ---------------------------------------------------------------------------
  K.swoosh = function (c, x, y, r, a0, a1, width, color, alpha) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      c.beginPath();
      c.arc(x, y, r, a0 + (a1 - a0) * t0, a0 + (a1 - a0) * t1, a1 < a0);
      c.lineWidth = width * (0.3 + 0.7 * t1);
      c.strokeStyle = K.rgba(color, alpha * t1);
      c.lineCap = 'round';
      c.stroke();
    }
    c.restore();
  };

  // звезда (n лучей)
  K.star = function (cx, cy, r1, r2, n, rot) {
    const p = [];
    n = n || 5;
    rot = rot == null ? -Math.PI / 2 : rot;
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n;
      p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    return K.poly(p);
  };

  // холст
  K.canvas = function (w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w));
    cv.height = Math.max(1, Math.ceil(h));
    return cv;
  };


  // двухзвенная конечность: по плечу (sx,sy), кисти (hx,hy) и длинам находит локоть; bend = ±1 — в какую сторону сгиб
  K.ik = function (sx, sy, hx, hy, l1, l2, bend) {
    const dx = hx - sx, dy = hy - sy;
    let d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    d = Math.min(Math.max(d, 0.01), l1 + l2 - 0.01);
    const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const ang = a + (bend || 1) * Math.acos(cosA);
    return [sx + Math.cos(ang) * l1, sy + Math.sin(ang) * l1];
  };

  // Плавная анимационная кривая атаки: замах (0..a), удар (a..b), возврат
  K.atk = function (t, a, b) {
    a = a == null ? 0.45 : a;
    b = b == null ? 0.65 : b;
    if (t < a) return -SS.util.smooth(t / a); // замах: 0 → −1
    if (t < b) return -1 + 2 * SS.util.outCubic((t - a) / (b - a)); // удар: −1 → 1
    return 1 - SS.util.smooth((t - b) / (1 - b)); // возврат: 1 → 0
  };
})(typeof window !== 'undefined' ? window : globalThis);
