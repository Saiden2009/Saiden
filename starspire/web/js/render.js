/* Звёздный шпиль — отрисовка поля: фон, портал, враги, барьер, башня, герои, снаряды, эффекты, частицы.
   Векторные спрайты один раз рисуются в отдельные холсты (кэш кадров) и дальше только копируются. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit, U = SS.util, L = SS.L, A = SS.art, D = SS.data;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max;
  const R = SS.render = {};

  let cv = null, ctx = null;
  let W = 1, H = 1, dpr = 1, k = 1, offX = 0, offY = 0; // k — пикселей холста на мировую единицу
  let view = { x0: 0, y0: 0, x1: 400, y1: 560 };
  let bg = null, bgOld = null, bgFade = 0, biome = null;
  let wallCv = null;
  let time = 0;
  let shake = 0;
  const fx = []; // эффекты
  const parts = []; // частицы
  const nums = []; // всплывающие числа
  const ripples = [];
  const bolts = []; // молнии
  const amb = [];
  const ghosts = []; // исчезающие тела
  let flash = 0, flashCol = '#ffffff', frost = 0;
  R.quality = 1;

  // ---------------------------------------------------------------------------
  // Кэш кадров
  // ---------------------------------------------------------------------------
  const cache = new Map();
  let warmQ = [];
  function res(base) { return Math.max(0.5, Math.round(base * k * 4) / 4); }
  function frameKey(key, anim, f, r) { return key + '|' + anim + '|' + f + '|' + r; }
  function renderFrame(def, anim, f, n, r, opts) {
    const b = def.box;
    const c2 = K.canvas(b.w * r, b.h * r);
    const g = c2.getContext('2d');
    g.scale(r, r);
    g.translate(b.ox, b.oy);
    try { def.draw(g, anim, f / n, opts); } catch (e) { /* кадр не должен ронять игру */ }
    return c2;
  }
  function frame(key, def, anim, f, n, base, opts) {
    const r = res(base);
    const fk = frameKey(key, anim, f, r);
    let c2 = cache.get(fk);
    if (!c2) {
      c2 = renderFrame(def, anim, f, n, r, opts);
      cache.set(fk, c2);
    }
    return c2;
  }
  function has(key, anim, f, base) { return cache.has(frameKey(key, anim, f, res(base))); }
  // постепенный прогрев кадров (не больше ~5 мс за кадр игры)
  function warm(key, def, base, opts) {
    for (const [anim, n] of Object.entries(def.anims)) for (let f = 0; f < n; f++) warmQ.push([key, def, anim, f, n, base, opts]);
  }
  function pumpWarm(budget) {
    const t0 = performance.now();
    while (warmQ.length && performance.now() - t0 < budget) {
      const [key, def, anim, f, n, base, opts] = warmQ.shift();
      if (!has(key, anim, f, base)) frame(key, def, anim, f, n, base, opts);
    }
  }
  R.warmAll = function (kinds) { for (const kd of kinds) { const s = mobSprite(kd); if (s) warm(s.key, s.def, s.base, s.opts); } };

  // простые спрайты (снаряды, частицы)
  const simple = new Map();
  function spr(def, key, f) {
    const r = res(1);
    const fk = key + '|' + (f || 0) + '|' + r;
    let c2 = simple.get(fk);
    if (!c2) {
      const b = def.box;
      c2 = K.canvas(b.w * r, b.h * r);
      const g = c2.getContext('2d');
      g.scale(r, r);
      g.translate(b.ox, b.oy);
      try { def.draw(g, f || 0); } catch (e) { /* */ }
      simple.set(fk, c2);
    }
    return c2;
  }
  function drawSpr(def, key, x, y, s, ang, alpha, f) {
    const c2 = spr(def, key, f);
    const b = def.box;
    ctx.save();
    ctx.translate(x, y);
    if (ang) ctx.rotate(ang);
    if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.drawImage(c2, -b.ox * s, -b.oy * s, b.w * s, b.h * s);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Размеры
  // ---------------------------------------------------------------------------
  R.init = function (canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
  };
  R.resize = function (cssW, cssH, ratio) {
    dpr = Math.min(ratio || 1, 2);
    W = Math.max(1, Math.round(cssW * dpr));
    H = Math.max(1, Math.round(cssH * dpr));
    cv.width = W;
    cv.height = H;
    // низ поля (основание башни) можно чуть срезать: там полоса прочности
    const sc = Math.min(cssW / L.W, cssH / L.VIS_H);
    k = sc * dpr;
    offX = (W - L.W * k) / 2;
    offY = Math.max(0, (H - L.H * k) / 2);
    view = { x0: -offX / k, y0: -offY / k, x1: (W - offX) / k, y1: (H - offY) / k };
    cache.clear();
    simple.clear();
    warmQ = [];
    towerCv = {};
    pylonCv = null;
    portalCv = null;
    if (biome) paintBg(biome, false);
    wallCv = null;
  };
  R.screenToWorld = function (cx, cy) { return [(cx * dpr - offX) / k, (cy * dpr - offY) / k]; };
  R.worldToScreen = function (x, y) { return [(offX + x * k) / dpr, (offY + y * k) / dpr]; };

  function paintBg(id, fade) {
    const c2 = K.canvas(W, H);
    const g = c2.getContext('2d');
    g.setTransform(k, 0, 0, k, offX, offY);
    A.world.paintBackground(g, id, view);
    if (fade && bg) { bgOld = bg; bgFade = 1; }
    bg = c2;
  }
  R.setBiome = function (id, fade) {
    if (id === biome && bg) return;
    biome = id;
    paintBg(id, fade);
    amb.length = 0;
  };

  // ---------------------------------------------------------------------------
  // Спрайты врагов и героев
  // ---------------------------------------------------------------------------
  const MOB_BASE = 0.82, BOSS_BASE = 0.8, HERO_BASE = 0.64;
  function mobSprite(kind, small, biomeIdx) {
    if (A.bosses[kind]) return { key: 'b:' + kind, def: A.bosses[kind], base: BOSS_BASE };
    const def = A.mobs[kind];
    if (!def) return null;
    if (kind === 'slime') {
      const col = D.biomes[biomeIdx == null ? curBiomeIdx : biomeIdx].slime;
      return { key: 'm:slime:' + col, def, base: MOB_BASE, opts: { color: col } };
    }
    return { key: 'm:' + kind, def, base: MOB_BASE };
  }
  let curBiomeIdx = 0;

  function enemyFrame(e) {
    const s = mobSprite(e.kind, e.small);
    if (!s) return null;
    const def = s.def;
    let anim = e.state === 'atk' ? 'atk' : 'walk';
    let n = def.anims[anim] || 8;
    let f;
    if (anim === 'atk') {
      const per = 1 / e.rate;
      f = Math.floor(((e.atkT % per) / per) * n) % n;
    } else {
      const cyc = 0.8 * (22 / Math.max(8, e.spd));
      f = Math.floor((e.t / cyc) * n) % n;
    }
    if (!has(s.key, anim, f, s.base)) {
      // кадр ещё не готов: берём любой готовый, иначе рисуем сразу
      warm(s.key, def, s.base, s.opts);
      for (let i = 0; i < n; i++) if (has(s.key, anim, i, s.base)) { f = i; break; }
    }
    return { c: frame(s.key, def, anim, f, n, s.base, s.opts), def, base: s.base };
  }

  // ---------------------------------------------------------------------------
  // Кадр
  // ---------------------------------------------------------------------------
  R.frame = function (run, meta, dt) {
    if (!ctx) return;
    time += dt;
    curBiomeIdx = SS.engine.biomeIndex(Math.max(1, run.wave));
    pumpWarm(5);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (bg) ctx.drawImage(bg, 0, 0);
    if (bgOld && bgFade > 0) {
      ctx.globalAlpha = bgFade;
      ctx.drawImage(bgOld, 0, 0);
      ctx.globalAlpha = 1;
      bgFade -= dt * 0.8;
      if (bgFade <= 0) bgOld = null;
    }
    let sx = 0, sy = 0;
    if (shake > 0) {
      sx = (Math.random() - 0.5) * shake * 2;
      sy = (Math.random() - 0.5) * shake * 2;
      shake = Math.max(0, shake - dt * 30);
    }
    ctx.setTransform(k, 0, 0, k, offX + sx * k, offY + sy * k);

    drawPortal(run);
    // враги по глубине
    const list = run.enemies.slice().sort((a, b) => a.y - b.y);
    for (const e of list) drawShadow(e);
    drawGhosts(dt);
    for (const e of list) drawEnemy(e);
    // вражеские снаряды
    for (const s of run.shots) if (s.enemy) drawShot(s);
    drawBarrier(run, dt);
    drawTower(run);
    drawHeroes(run);
    for (const s of run.shots) if (!s.enemy) drawShot(s);
    drawBolts(dt);
    drawFx(dt);
    drawParts(dt);
    drawAmbient(dt);
    drawNums(dt);
    // общие вспышки
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (frost > 0) {
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(190,235,255,0)');
      g.addColorStop(1, 'rgba(190,235,255,' + (0.45 * Math.min(1, frost)).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      frost -= dt * 0.5;
    }
    const hpP = run.hp / run.maxHp;
    if (!run.over && hpP < 0.3) {
      const a = (0.3 - hpP) / 0.3 * (0.35 + 0.15 * sin(time * 6));
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(200,20,40,0)');
      g.addColorStop(1, 'rgba(200,20,40,' + a.toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (flash > 0) {
      ctx.globalAlpha = Math.min(1, flash) * 0.5;
      ctx.fillStyle = flashCol;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      flash -= dt * 2.5;
    }
  };

  // ---------------------------------------------------------------------------
  // Портал
  // ---------------------------------------------------------------------------
  let portalCv = null;
  function drawPortal(run) {
    const P = L.portal;
    const def = { box: A.world.portalBox, draw: (g) => A.world.portalFrame(g) };
    if (!portalCv) portalCv = renderFrame(def, '', 0, 1, res(P.s), null);
    const b = def.box;
    ctx.drawImage(portalCv, P.x - b.ox * P.s, P.y - b.oy * P.s, b.w * P.s, b.h * P.s);
    ctx.save();
    ctx.translate(P.x, P.y);
    ctx.scale(P.s, P.s);
    const active = run.phase === 'fight' ? 1 : 0.55;
    A.world.portalSwirl(ctx, time, active);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Враги
  // ---------------------------------------------------------------------------
  function enemyScale(e) { return e.sc * L.persp(e.y); }
  function drawShadow(e) {
    const s = mobSprite(e.kind);
    if (!s) return;
    const sc = enemyScale(e);
    const r = (s.def.shadow || 16) * sc;
    const a = Math.min(1, e.spawnT * 2);
    ctx.fillStyle = 'rgba(20,10,35,' + (0.3 * a).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y, r, r * 0.32, 0, 0, TAU);
    ctx.fill();
  }
  function drawEnemy(e) {
    const fr = enemyFrame(e);
    if (!fr) return;
    const b = fr.def.box;
    let sc = enemyScale(e);
    const appear = Math.min(1, e.spawnT / 0.45);
    if (appear < 1) sc *= 0.55 + 0.45 * U.outBack(appear);
    const x = e.x - b.ox * sc, y = e.y - b.oy * sc, w = b.w * sc, h = b.h * sc;
    if (e.elite || e.boss) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(e.x, e.y - h * 0.4, 0, e.x, e.y - h * 0.4, h * 0.6);
      const col = e.boss ? '255,80,60' : '255,200,70';
      g.addColorStop(0, 'rgba(' + col + ',' + (e.boss ? 0.28 : 0.35) + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(e.x - h * 0.6, e.y - h, h * 1.2, h * 1.1);
      ctx.restore();
    }
    ctx.globalAlpha = appear;
    ctx.drawImage(fr.c, x, y, w, h);
    if (e.hitT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, e.hitT / 0.14) * 0.55;
      ctx.drawImage(fr.c, x, y, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // лёд и замедление
    if (e.freezeT > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#bfefff';
      const iw = w * 0.62, ih = h * 0.8;
      roundRect(e.x - iw / 2, e.y - ih, iw, ih, 6 * sc);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    } else if (e.slowT > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(160,230,255,0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y, 14 * sc + 4, 4 * sc + 1.6, 0, time * 3, time * 3 + 4.4);
      ctx.stroke();
      ctx.restore();
    }
    if (e.stunT > 0) {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + (i * TAU) / 3;
        drawSpr(A.fx.spark.gold, 'sg', e.x + cos(a) * 10 * sc, y + h * 0.12 + sin(a) * 3 * sc, 0.5);
      }
    }
    // полоска прочности
    if (!e.boss && e.hp < e.maxHp) {
      const bw = Math.max(14, 30 * sc), bh = 3.2;
      const bx = e.x - bw / 2, by = y + h * 0.06 - 4;
      ctx.fillStyle = 'rgba(20,10,30,0.7)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.elite ? '#ffc93d' : '#ff5a6a';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawGhosts(dt) {
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      g.t += dt;
      const f = g.t / 0.32;
      if (f >= 1) { ghosts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = 1 - f;
      const s = 1 + f * 0.25;
      ctx.translate(g.cx, g.cy);
      ctx.scale(s, 1 - f * 0.5);
      ctx.drawImage(g.c, g.x - g.cx, g.y - g.cy, g.w, g.h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - f) * 0.7;
      ctx.drawImage(g.c, g.x - g.cx, g.y - g.cy, g.w, g.h);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Барьер
  // ---------------------------------------------------------------------------
  let pylonCv = null;
  const PYL = 11;
  function buildWall() {
    wallCv = K.canvas(W, H);
    const g = wallCv.getContext('2d');
    g.setTransform(k, 0, 0, k, offX, offY);
    const N = 72;
    for (let i = 0; i < N; i++) {
      const a0 = -Math.PI + (i / N) * Math.PI, a1 = -Math.PI + ((i + 1) / N) * Math.PI;
      const p0 = L.barAt(a0), p1 = L.barAt(a1);
      const h = 34 * L.persp(p0[1]);
      const gr = g.createLinearGradient(0, p0[1] - h, 0, p0[1]);
      gr.addColorStop(0, 'rgba(111,242,255,0)');
      gr.addColorStop(0.7, 'rgba(111,242,255,0.14)');
      gr.addColorStop(1, 'rgba(160,250,255,0.34)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(p0[0], p0[1] + 0.5);
      g.lineTo(p1[0], p1[1] + 0.5);
      g.lineTo(p1[0], p1[1] - h);
      g.lineTo(p0[0], p0[1] - h);
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(170,250,255,0.8)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(L.bar.cx, L.bar.cy, L.bar.rx, L.bar.ry, 0, Math.PI, TAU);
    g.stroke();
  }
  function drawBarrier(run, dt) {
    if (!wallCv) buildWall();
    const hpP = Math.max(0, run.hp / run.maxHp);
    const flick = hpP < 0.25 ? 0.6 + 0.4 * Math.abs(sin(time * 13)) : 1;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = (0.45 + 0.55 * hpP) * flick * (run.over ? 0.2 : 1);
    ctx.drawImage(wallCv, 0, 0);
    ctx.restore();
    // бегущие блики
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const ph = ((time * 0.12 + i / 3) % 1);
      const a = -Math.PI + ph * Math.PI;
      const p = L.barAt(a);
      const h = 34 * L.persp(p[1]);
      const g = ctx.createLinearGradient(0, p[1] - h, 0, p[1]);
      g.addColorStop(0, 'rgba(200,255,255,0)');
      g.addColorStop(1, 'rgba(200,255,255,0.35)');
      ctx.fillStyle = g;
      ctx.fillRect(p[0] - 5, p[1] - h, 10, h);
    }
    // щит
    if (run.shield > 0) {
      ctx.strokeStyle = 'rgba(255,230,140,' + (0.35 + 0.2 * sin(time * 4)).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(L.bar.cx, L.bar.cy - 6, L.bar.rx - 2, L.bar.ry - 2, 0, Math.PI, TAU);
      ctx.stroke();
    }
    // волны от ударов
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.t += dt;
      const f = r.t / 0.45;
      if (f >= 1) { ripples.splice(i, 1); continue; }
      const s = L.persp(r.y);
      ctx.strokeStyle = 'rgba(' + (r.boss ? '255,120,120' : '170,250,255') + ',' + (0.9 * (1 - f)).toFixed(3) + ')';
      ctx.lineWidth = 2.2 * (1 - f) + 0.6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y - 14 * s, (6 + f * 26) * s, (4 + f * 16) * s, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    // рунные камни
    const def = { box: A.world.pylonBox, draw: (g) => A.world.pylon(g, 0) };
    const def2 = { box: A.world.pylonBox, draw: (g) => A.world.pylon(g, 1) };
    if (!pylonCv) pylonCv = [renderFrame(def, '', 0, 1, res(0.95), null), renderFrame(def2, '', 0, 1, res(0.95), null)];
    for (let i = 0; i < PYL; i++) {
      const a = -Math.PI + ((i + 0.5) / PYL) * Math.PI;
      const p = L.barAt(a);
      const s = L.persp(p[1]) * 0.78;
      const b = def.box;
      ctx.drawImage(pylonCv[i % 2], p[0] - b.ox * s, p[1] - b.oy * s, b.w * s, b.h * s);
    }
  }

  // ---------------------------------------------------------------------------
  // Башня и герои
  // ---------------------------------------------------------------------------
  let towerCv = {};
  function towerLayer(tier, layer) {
    const key = tier + layer;
    if (!towerCv[key]) {
      const def = { box: A.world.towerBox, draw: (g) => A.world.tower(g, tier, layer) };
      towerCv[key] = renderFrame(def, '', 0, 1, res(L.tower.s), null);
    }
    return towerCv[key];
  }
  let tierFlash = 0;
  function drawTower(run) {
    const T = L.tower, b = A.world.towerBox, s = T.s;
    const tier = run.tier || 1;
    ctx.drawImage(towerLayer(tier, 'back'), T.x - b.ox * s, T.y - b.oy * s, b.w * s, b.h * s);
    ctx.save();
    ctx.translate(L.star.x, L.star.y);
    ctx.scale(s, s);
    const hpP = run.hp / run.maxHp;
    A.world.star(ctx, time, tier, hpP < 0.3 ? 'hurt' : run.phase === 'perk' ? 'happy' : null);
    ctx.restore();
    // герои на площадке
    for (const h of run.heroes) { const sl = L.slots[h.slot]; if (sl && sl.top) drawHero(h, sl); }
    ctx.drawImage(towerLayer(tier, 'front'), T.x - b.ox * s, T.y - b.oy * s, b.w * s, b.h * s);
    if (tierFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = tierFlash;
      ctx.drawImage(towerLayer(tier, 'back'), T.x - b.ox * s, T.y - b.oy * s, b.w * s, b.h * s);
      ctx.restore();
      tierFlash -= 0.02;
    }
  }
  function drawHeroes(run) {
    const list = run.heroes.filter((h) => L.slots[h.slot] && !L.slots[h.slot].top).sort((a, b) => L.slots[a.slot].y - L.slots[b.slot].y);
    for (const h of list) drawHero(h, L.slots[h.slot]);
  }
  function drawHero(h, sl) {
    const def = A.heroes[h.id];
    if (!def) return;
    const anim = h.anim === 'atk' ? 'atk' : 'idle';
    const n = def.anims[anim];
    let f;
    if (anim === 'atk') f = Math.min(n - 1, Math.floor((h.animT / 0.6) * n));
    else f = Math.floor(((h.animT % 2.4) / 2.4) * n) % n;
    const key = 'h:' + h.id;
    if (!has(key, anim, f, HERO_BASE)) warm(key, def, HERO_BASE);
    const c2 = frame(key, def, anim, f, n, HERO_BASE);
    const b = def.box, s = sl.s;
    if (!sl.top) {
      ctx.fillStyle = 'rgba(20,10,35,0.3)';
      ctx.beginPath();
      ctx.ellipse(sl.x, sl.y, 22 * s, 7 * s, 0, 0, TAU);
      ctx.fill();
    }
    if (h.cast > 0) {
      const col = K.rgba(D.heroes[h.id].color, 0.55 * Math.min(1, h.cast));
      const g = ctx.createRadialGradient(sl.x, sl.y - 40 * s, 0, sl.x, sl.y - 40 * s, 60 * s);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(sl.x - 60 * s, sl.y - 100 * s, 120 * s, 120 * s);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(sl.x, sl.y);
    if (sl.flip) ctx.scale(-1, 1);
    ctx.drawImage(c2, -b.ox * s, -b.oy * s, b.w * s, b.h * s);
    ctx.restore();
  }
  R.heroPortrait = function (id, size) {
    const def = A.heroes[id];
    const c2 = K.canvas(size, size);
    const g = c2.getContext('2d');
    const b = def.box;
    const sc = (size / (b.h * 0.62));
    g.scale(sc, sc);
    g.translate(b.w * 0.42 + 2, b.h * 0.66);
    try { def.draw(g, 'idle', 0.1); } catch (e) { /* */ }
    return c2;
  };
  // круглый значок героя: лицо по центру (ищем голову по непрозрачным пикселям верхней части спрайта)
  const FACE_FIX = { aria: [0, 4], brom: [2, 1], mirel: [0, 3], kaiden: [0, 4], zephyra: [-1, 4], murlin: [0, 12] };
  R.heroFace = function (id, size) {
    const def = A.heroes[id];
    const b = def.box, r = 3;
    const src = K.canvas(b.w * r, b.h * r);
    const g0 = src.getContext('2d');
    g0.scale(r, r);
    g0.translate(b.ox, b.oy);
    try { def.draw(g0, 'idle', 0.1); } catch (e) { /* */ }
    const W0 = src.width, H0 = src.height;
    let top = H0, bot = 0;
    let data = null;
    try { data = g0.getImageData(0, 0, W0, H0).data; } catch (e) { data = null; }
    let cx = W0 / 2, cy = H0 * 0.3;
    if (data) {
      for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x += 2) if (data[(y * W0 + x) * 4 + 3] > 40) { if (y < top) top = y; if (y > bot) bot = y; }
      const band = top + (bot - top) * 0.34;
      let sx = 0, sw = 0;
      for (let y = top; y < band; y++) for (let x = 0; x < W0; x += 2) { const a = data[(y * W0 + x) * 4 + 3]; if (a > 40) { sx += x * a; sw += a; } }
      if (sw > 0) cx = sx / sw;
      cy = top + (bot - top) * 0.25;
    }
    const fix = FACE_FIX[id] || [0, 0];
    cx += fix[0] * r;
    cy += fix[1] * r;
    const win = (bot - top) * 0.5 || H0 * 0.5;
    const c2 = K.canvas(size, size);
    const g = c2.getContext('2d');
    g.drawImage(src, cx - win / 2, cy - win / 2, win, win, 0, 0, size, size);
    return c2;
  };
  R.mobPortrait = function (kind, size, dark) {
    const s = mobSprite(kind, false, 0);
    const c2 = K.canvas(size, size);
    if (!s) return c2;
    const g = c2.getContext('2d');
    const b = s.def.box;
    const sc = Math.min(size / b.w, size / b.h) * 0.98;
    g.translate(size / 2, size / 2 + (b.oy - b.h / 2) * sc);
    g.scale(sc, sc);
    try { s.def.draw(g, 'walk', 0.15, s.opts); } catch (e) { /* */ }
    if (dark) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#2a2240';
      g.fillRect(0, 0, size, size);
    }
    return c2;
  };

  // ---------------------------------------------------------------------------
  // Снаряды
  // ---------------------------------------------------------------------------
  function drawShot(s) {
    if (s.delay > 0) return;
    const F = A.fx;
    switch (s.k) {
      case 'bolt': trail(s, 'rgba(255,230,150,', 4); drawSpr(F.bolt, 'bolt', s.x, s.y, s.crit ? 0.75 : 0.55, time * 8); break;
      case 'arrow': {
        const ang = s.rain ? Math.PI / 2 + 0.25 : s.ang || 0;
        trail(s, 'rgba(160,240,255,', 2);
        drawSpr(F.arrow, 'arrow', s.x, s.y, 0.6, ang);
        break;
      }
      case 'ball': {
        const f = Math.min(1, s.t / s.dur);
        const gx = U.lerp(s.sx, s.tx, f), gy = U.lerp(s.sy, s.ty, f);
        ctx.fillStyle = 'rgba(20,10,30,0.25)';
        ctx.beginPath();
        ctx.ellipse(gx, gy + 4, 5, 2, 0, 0, TAU);
        ctx.fill();
        drawSpr(F.ball, 'ball', s.x, s.y, s.big ? 1.5 : 0.85);
        if (Math.random() < 0.5) addPart('smoke', s.x, s.y, 0, -8, 0.5, 0.35);
        break;
      }
      case 'shard': trail(s, 'rgba(190,240,255,', 3); drawSpr(F.shard, 'shard', s.x, s.y, 0.6, s.ang || 0); break;
      case 'arcane': trail(s, 'rgba(255,140,230,', 3); drawSpr(F.arcane, 'arcane', s.x, s.y, 0.6, time * 6); break;
      case 'meteor': {
        drawSpr(F.meteor, 'meteor', s.x, s.y, 0.9, time * 4);
        if (Math.random() < 0.9) addPart('fire', s.x + U.rand(-4, 4), s.y + U.rand(-4, 4), 60, -40, 0.45, 0.7);
        break;
      }
      case 'fire': drawSpr(F.fireball, 'fireball', s.x, s.y, 0.55); break;
      case 'breath': drawSpr(F.fireball, 'fireball', s.x, s.y, 1.2); if (Math.random() < 0.6) addPart('fire', s.x, s.y, 0, -10, 0.4, 0.6); break;
      case 'orb': drawSpr(F.darkOrb, 'orb', s.x, s.y, 0.55); break;
    }
  }
  function trail(s, col, w) {
    if (s.px == null) return;
    const dx = s.x - s.px, dy = s.y - s.py;
    const l = Math.hypot(dx, dy);
    if (l < 0.01) return;
    const len = Math.min(26, l * 3.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(s.x - (dx / l) * len, s.y - (dy / l) * len, s.x, s.y);
    g.addColorStop(0, col + '0)');
    g.addColorStop(1, col + '0.85)');
    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - (dx / l) * len, s.y - (dy / l) * len);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Эффекты
  // ---------------------------------------------------------------------------
  function addPart(kind, x, y, vx, vy, life, s, o) {
    if (parts.length > 420 * R.quality) return;
    parts.push(Object.assign({ kind, x, y, vx, vy, t: 0, life, s, rot: Math.random() * TAU, vr: U.rand(-3, 3), g: 0 }, o || {}));
  }
  function drawParts(dt) {
    const F = A.fx;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      const f = p.t / p.life;
      if (p.home) {
        // летит к счётчику золота
        const tx = p.home[0], ty = p.home[1];
        const q = Math.min(1, Math.max(0, (p.t - p.hold) / (p.life - p.hold)));
        if (p.t > p.hold) {
          const e = U.inCubic(q);
          p.x = U.lerp(p.hx, tx, e);
          p.y = U.lerp(p.hy, ty, e) - sin(q * Math.PI) * 30;
          if (q >= 1 && !p.done) { p.done = true; if (SS.ui && SS.ui.bumpGold) SS.ui.bumpGold(); }
        } else {
          p.vy += 260 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; }
          p.hx = p.x; p.hy = p.y;
        }
        drawSpr(F.coin, 'coin', p.x, p.y, 0.62, 0, 1, Math.floor(time * 12 + i) % 6);
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      const a = f < 0.7 ? 1 : (1 - f) / 0.3;
      switch (p.kind) {
        case 'smoke': case 'fire': case 'ice': case 'poison': case 'void': case 'holy': case 'dust': case 'blood':
          drawSpr(F.puff[p.kind], 'pf' + p.kind, p.x, p.y, p.s * (0.5 + f * 0.9), p.rot, a * 0.8);
          break;
        case 'gold': case 'cyan': case 'white': case 'violet': case 'red': case 'green': case 'blue':
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawSpr(F.spark[p.kind], 'sp' + p.kind, p.x, p.y, p.s * (1 - f * 0.6), p.rot, a);
          ctx.restore();
          break;
        case 'coinfall':
          drawSpr(F.coin, 'coin', p.x, p.y, 0.62, 0, a, Math.floor(time * 12 + i) % 6);
          break;
        case 'feather':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = a;
          ctx.fillStyle = '#ffb24a';
          ctx.beginPath();
          ctx.ellipse(0, 0, 6 * p.s, 2 * p.s, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
          break;
      }
    }
  }
  function burst(kind, x, y, n, speed, life, s, up) {
    for (let i = 0; i < n * R.quality; i++) {
      const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.8);
      addPart(kind, x, y, cos(a) * v, sin(a) * v * 0.6 - (up || 0), life * (0.7 + Math.random() * 0.6), s * (0.7 + Math.random() * 0.6));
    }
  }
  function drawFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const e = fx[i];
      e.t += dt;
      const f = e.t / e.life;
      if (f >= 1) { fx.splice(i, 1); continue; }
      ctx.save();
      switch (e.k) {
        case 'ring': {
          const s = L.persp(e.y);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = K.rgba(e.col, (1 - f) * 0.9);
          ctx.lineWidth = (e.w || 3) * (1 - f) + 0.5;
          ctx.beginPath();
          ctx.ellipse(e.x, e.y, e.r * U.outCubic(f) * s, e.r * U.outCubic(f) * s * 0.6, 0, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'beam': {
          ctx.globalCompositeOperation = 'lighter';
          const w = (1 - f) * 16 + 2;
          const g = ctx.createLinearGradient(e.x - w, 0, e.x + w, 0);
          g.addColorStop(0, K.rgba(e.col, 0));
          g.addColorStop(0.5, K.rgba(e.col, 0.85 * (1 - f)));
          g.addColorStop(1, K.rgba(e.col, 0));
          ctx.fillStyle = g;
          ctx.fillRect(e.x - w, view.y0, w * 2, e.y - view.y0);
          break;
        }
        case 'holy': {
          ctx.globalCompositeOperation = 'lighter';
          const grow = U.outCubic(f);
          ctx.strokeStyle = 'rgba(255,225,130,' + (0.8 * (1 - f)).toFixed(3) + ')';
          ctx.lineWidth = 10 * (1 - f) + 1;
          ctx.beginPath();
          ctx.ellipse(L.bar.cx, L.bar.cy, L.bar.rx + 4 + grow * 30, L.bar.ry + 4 + grow * 24, 0, Math.PI, TAU);
          ctx.stroke();
          break;
        }
        case 'dome': {
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(L.tower.x, L.tower.y - 90, 10, L.tower.x, L.tower.y - 90, 170);
          g.addColorStop(0, 'rgba(255,240,170,' + (0.5 * (1 - f)).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,240,170,0)');
          ctx.fillStyle = g;
          ctx.fillRect(L.tower.x - 170, L.tower.y - 260, 340, 340);
          break;
        }
        case 'text': {
          const s = 1 + (f < 0.15 ? (1 - f / 0.15) * 0.6 : 0);
          ctx.globalAlpha = f < 0.75 ? 1 : (1 - f) / 0.25;
          txt(e.text, e.x, e.y - f * 18, e.size * s, e.col, e.stroke);
          break;
        }
      }
      ctx.restore();
    }
  }
  function drawBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.t += dt;
      if (b.t >= b.life) { bolts.splice(i, 1); continue; }
      const a = 1 - b.t / b.life;
      ctx.save();
      ctx.globalAlpha = a;
      for (let j = 0; j < b.pts.length - 1; j++) {
        const p = b.pts[j], q = b.pts[j + 1];
        A.bolt(ctx, p[0], p[1], q[0], q[1], (Math.floor(time * 30) + j * 7) | 0, b.w, b.col);
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Числа урона
  // ---------------------------------------------------------------------------
  const FONT = '"Rubik", "Segoe UI", system-ui, sans-serif';
  function txt(s, x, y, size, col, stroke) {
    ctx.font = '700 ' + size.toFixed(1) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, size * 0.22);
    ctx.strokeStyle = stroke || 'rgba(30,14,40,0.9)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = col;
    ctx.fillText(s, x, y);
  }
  function addNum(x, y, v, col, size, vy) {
    if (nums.length > 70) nums.shift();
    nums.push({ x: x + U.rand(-5, 5), y, v, col, size, t: 0, vy: vy || -32 });
  }
  function drawNums(dt) {
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i];
      n.t += dt;
      if (n.t > 0.9) { nums.splice(i, 1); continue; }
      n.y += n.vy * dt;
      n.vy *= 0.94;
      const pop = n.t < 0.12 ? 1 + (1 - n.t / 0.12) * 0.5 : 1;
      ctx.globalAlpha = n.t < 0.6 ? 1 : (0.9 - n.t) / 0.3;
      txt(n.v, n.x, n.y, n.size * pop, n.col);
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Частицы окружения по краю
  // ---------------------------------------------------------------------------
  const AMB = {
    valley: { kind: 'petal', n: 16 }, swamp: { kind: 'firefly', n: 18 }, necro: { kind: 'wisp', n: 14 },
    winter: { kind: 'snow', n: 40 }, ash: { kind: 'ember', n: 30 }, abyss: { kind: 'mote', n: 24 }
  };
  function spawnAmb(cfg, init) {
    const x = U.rand(view.x0, view.x1), y = init ? U.rand(view.y0, view.y1) : 0;
    const p = { x, y, t: 0, ph: Math.random() * TAU, s: U.rand(0.6, 1.1) };
    switch (cfg.kind) {
      case 'petal': p.vx = U.rand(10, 22); p.vy = U.rand(12, 22); if (!init) { p.y = view.y0 - 6; } break;
      case 'snow': p.vx = U.rand(-6, 6); p.vy = U.rand(14, 30); if (!init) p.y = view.y0 - 6; break;
      case 'ember': p.vx = U.rand(-6, 6); p.vy = -U.rand(12, 26); if (!init) p.y = view.y1 + 6; break;
      default: p.vx = U.rand(-6, 6); p.vy = U.rand(-6, 6); if (!init) p.y = U.rand(L.horizon, view.y1);
    }
    return p;
  }
  function drawAmbient(dt) {
    const cfg = AMB[biome];
    if (!cfg) return;
    const n = Math.round(cfg.n * R.quality);
    while (amb.length < n) amb.push(spawnAmb(cfg, amb.length < n / 2 && time < 2));
    const def = A.fx.ambient[cfg.kind];
    const glow = cfg.kind !== 'petal' && cfg.kind !== 'snow';
    if (glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; }
    for (let i = amb.length - 1; i >= 0; i--) {
      const p = amb[i];
      p.t += dt;
      p.x += (p.vx + sin(p.t * 1.3 + p.ph) * 8) * dt;
      p.y += p.vy * dt;
      if (cfg.kind === 'firefly' || cfg.kind === 'mote' || cfg.kind === 'wisp') { p.vx += U.rand(-20, 20) * dt; p.vy += U.rand(-20, 20) * dt - (cfg.kind === 'wisp' ? 4 * dt : 0); p.vx *= 0.99; p.vy *= 0.99; }
      if (p.y > view.y1 + 10 || p.y < view.y0 - 12 || p.x < view.x0 - 12 || p.x > view.x1 + 12 || p.t > 30) { amb.splice(i, 1); continue; }
      const a = cfg.kind === 'firefly' ? 0.4 + 0.6 * Math.abs(sin(p.t * 2 + p.ph)) : 0.9;
      drawSpr(def, 'amb' + cfg.kind, p.x, p.y, p.s * L.persp(Math.max(p.y, L.horizon)) * 1.3, cfg.kind === 'petal' ? p.t * 2 + p.ph : 0, a);
    }
    if (glow) ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // События движка → эффекты
  // ---------------------------------------------------------------------------
  const IMPACT = { bolt: 'gold', arrow: 'cyan', shard: 'white', arcane: 'violet' };
  const DEATH = { goblin: 'dust', slime: 'poison', mushroom: 'dust', bat: 'void', wolf: 'void', spider: 'smoke', skeleton: 'dust', wraith: 'void', cultist: 'void', orc: 'dust', imp: 'fire', golem: 'dust' };
  R.onEvent = function (ev, run, meta) {
    const showNums = meta.settings.numbers;
    switch (ev.t) {
      case 'dmg':
        if (showNums) addNum(ev.x, ev.y - 30 * L.persp(ev.y), U.fmt(ev.v), ev.crit ? '#ffe07a' : '#ffffff', ev.crit ? 15 : 10.5, ev.crit ? -44 : -30);
        break;
      case 'miss':
        if (showNums) addNum(ev.x, ev.y - 30 * L.persp(ev.y), 'промах', '#c8c0e0', 9);
        break;
      case 'exec':
        fx.push({ k: 'text', text: 'казнь!', x: ev.x, y: ev.y - 40 * L.persp(ev.y), size: 11, col: '#ff8a8a', t: 0, life: 0.8 });
        break;
      case 'impact':
        burst(IMPACT[ev.k] || 'white', ev.x, ev.y, 3, 50, 0.3, 0.45);
        break;
      case 'kill': {
        const s = L.persp(ev.y) * (ev.sc || 0.7);
        if (ev.e) R.ghost(ev.e);
        burst(DEATH[ev.kind] || (ev.boss ? 'void' : 'smoke'), ev.x, ev.y - 20 * s, ev.boss ? 16 : 5, ev.boss ? 90 : 40, 0.55, ev.boss ? 1.4 : 0.6, 10);
        burst('gold', ev.x, ev.y - 24 * s, ev.boss ? 12 : 3, 60, 0.4, 0.45);
        // монеты летят к счётчику
        const home = SS.ui && SS.ui.goldPos ? SS.ui.goldPos() : null;
        const nc = ev.boss ? 12 : ev.elite ? 5 : 1 + (Math.random() < 0.4 ? 1 : 0);
        if (home) {
          const hw = R.screenToWorld(home[0], home[1]);
          for (let i = 0; i < nc * R.quality; i++) {
            parts.push({ kind: 'coin', x: ev.x, y: ev.y - 16 * s, vx: U.rand(-40, 40), vy: U.rand(-110, -60), t: 0, life: 1.1 + Math.random() * 0.3, hold: 0.45 + Math.random() * 0.15, home: hw, floor: ev.y + U.rand(-4, 4), s: 1 });
          }
        }
        if (showNums) addNum(ev.x, ev.y - 46 * s, '+' + U.fmt(ev.gold), '#ffd24a', ev.boss ? 15 : 9, -22);
        if (ev.boss) { shake = Math.max(shake, 8); flash = 0.8; flashCol = '#fff0c0'; }
        break;
      }
      case 'hit':
        ripples.push({ x: ev.x, y: ev.y, t: 0, boss: ev.boss });
        if (ev.boss) shake = Math.max(shake, 4);
        break;
      case 'boom': {
        const big = ev.big;
        const s = L.persp(ev.y);
        fx.push({ k: 'ring', x: ev.x, y: ev.y, r: ev.r * 1.1, col: ev.k === 'meteor' ? '#ffb24a' : '#ffd27a', t: 0, life: 0.45, w: big ? 6 : 3 });
        burst('fire', ev.x, ev.y - 6 * s, big ? 14 : 6, big ? 110 : 60, 0.5, big ? 1.1 : 0.7, 20);
        burst('smoke', ev.x, ev.y - 6 * s, big ? 10 : 4, big ? 70 : 40, 0.9, big ? 1.2 : 0.7, 26);
        burst('gold', ev.x, ev.y - 6 * s, big ? 10 : 4, 120, 0.4, 0.5);
        if (big) { shake = Math.max(shake, 7); flash = Math.max(flash, 0.35); flashCol = '#ffd27a'; }
        break;
      }
      case 'chain':
        bolts.push({ pts: ev.pts, t: 0, life: 0.2, w: ev.gold ? 2.2 : 3, col: ev.gold ? '#ffe7a0' : '#b8e0ff' });
        for (const p of ev.pts.slice(1)) burst('blue', p[0], p[1], 2, 40, 0.25, 0.4);
        break;
      case 'storm':
        for (const p of ev.strikes) {
          bolts.push({ pts: [[p[0] + U.rand(-30, 30), view.y0 - 10], [p[0], p[1] - 10]], t: 0, life: 0.3, w: 4, col: '#c8b0ff' });
          burst('violet', p[0], p[1] - 8, 5, 70, 0.35, 0.6);
        }
        flash = 0.5; flashCol = '#d8c8ff';
        shake = Math.max(shake, 4);
        break;
      case 'holy':
        fx.push({ k: 'holy', t: 0, life: 0.5 });
        break;
      case 'blizzard':
        frost = 2.5;
        flash = 0.6; flashCol = '#e8fbff';
        for (let i = 0; i < 40 * R.quality; i++) addPart('ice', U.rand(view.x0, view.x1), U.rand(L.horizon, L.bar.cy), U.rand(-30, 30), U.rand(10, 40), 1.4, 0.6);
        break;
      case 'heal':
        fx.push({ k: 'dome', t: 0, life: 0.8 });
        for (let i = 0; i < 16 * R.quality; i++) addPart('gold', L.tower.x + U.rand(-60, 60), L.tower.y - U.rand(20, 200), 0, -U.rand(20, 50), 1, 0.7);
        if (showNums) fx.push({ k: 'text', text: '+' + U.fmt(ev.v), x: L.star.x, y: L.star.y - 30, size: 15, col: '#8aff9a', t: 0, life: 1 });
        break;
      case 'coinRain': {
        const home = SS.ui && SS.ui.goldPos ? R.screenToWorld(...SS.ui.goldPos()) : [view.x0 + 30, view.y0 + 20];
        for (let i = 0; i < 26 * R.quality; i++) {
          const x = U.rand(view.x0 + 20, view.x1 - 20);
          parts.push({ kind: 'coin', x, y: view.y0 - U.rand(0, 120), vx: 0, vy: U.rand(60, 140), t: 0, life: 1.8 + Math.random() * 0.4, hold: 0.9 + Math.random() * 0.3, home, floor: U.rand(200, 520), s: 1 });
        }
        fx.push({ k: 'text', text: '+' + U.fmt(ev.gold), x: 200, y: 240, size: 22, col: '#ffd24a', t: 0, life: 1.4 });
        break;
      }
      case 'starfall':
        fx.push({ k: 'beam', x: ev.x, y: ev.y, col: '#ffe7a0', t: 0, life: 0.45 });
        burst('gold', ev.x, ev.y - 10, 10, 90, 0.5, 0.7);
        break;
      case 'summon': burst('void', ev.x, ev.y - 10, 10, 60, 0.6, 0.8, 10); break;
      case 'split': burst('poison', ev.x, ev.y - 10, 10, 60, 0.6, 0.8, 10); break;
      case 'enemyHeal': fx.push({ k: 'ring', x: ev.x, y: ev.y, r: 60, col: '#9aff6a', t: 0, life: 0.6 }); break;
      case 'boss': shake = Math.max(shake, 10); flash = 0.6; flashCol = '#ff6a5a'; break;
      case 'revive':
        flash = 1; flashCol = '#ffd27a';
        for (let i = 0; i < 30; i++) addPart('feather', L.star.x + U.rand(-40, 40), L.star.y + U.rand(-30, 30), U.rand(-60, 60), U.rand(-80, -20), 1.4, 1);
        fx.push({ k: 'dome', t: 0, life: 1.2 });
        break;
      case 'tier':
        tierFlash = 1;
        for (let i = 0; i < 24; i++) addPart('gold', L.tower.x + U.rand(-55, 55), L.tower.y - U.rand(10, 220), 0, -U.rand(20, 60), 1.2, 0.8);
        break;
      case 'meteorCast': shake = Math.max(shake, 1); break;
      case 'fire': break;
      case 'over': flash = 0.8; flashCol = '#ffffff'; shake = 8; break;
      case 'wave':
        if (ev.biome !== biome) R.setBiome(ev.biome, !!biome);
        break;
    }
  };
  // тело на миг остаётся и тает (вызывается до удаления врага)
  R.ghost = function (e) {
    const fr = enemyFrame(e);
    if (!fr) return;
    const b = fr.def.box;
    const sc = enemyScale(e);
    ghosts.push({ c: fr.c, x: e.x - b.ox * sc, y: e.y - b.oy * sc, w: b.w * sc, h: b.h * sc, cx: e.x, cy: e.y, t: 0 });
  };
  R.clearFx = function () { fx.length = 0; parts.length = 0; nums.length = 0; ripples.length = 0; bolts.length = 0; ghosts.length = 0; frost = 0; flash = 0; };
})(typeof window !== 'undefined' ? window : globalThis);
