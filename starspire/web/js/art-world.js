/* Звёздный шпиль — мир: башня (4 ступени роста), звезда-хранительница, рунные камни барьера, портал Разлома,
   фоны шести краёв с декорациями. Всё рисуется векторно тем же мультяшным набором. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit;
  const U = SS.util;
  const L = SS.L;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
  SS.art = SS.art || {};
  const W = SS.art.world = {};

  // ===========================================================================
  // Башня. Начало координат — середина основания, вверх — минус. Два слоя:
  // 'back' (всё до героев на площадке) и 'front' (передний парапет с зубцами).
  // ===========================================================================
  const TW = {
    stone: ['#c9bba3', '#cfc4b2', '#d9d3c8', '#ece8e2'],
    teal: '#1d8f8a', gold: '#f3c24f', wood: '#8a5a34', iron: '#4a4658', moss: '#6f9a45',
    crystal: '#7fe3ff', rune: '#6ff2ff', glass: '#ffd77a', dark: '#2c2540'
  };
  W.towerBox = { w: 200, h: 290, ox: 100, oy: 262 };
  const RX = 54, RY = 13, YC = -162; // кольцо парапета
  const ringY = (th) => YC + RY * sin(th);
  const bodyHW = (y) => U.lerp(52, 45, U.clamp((-20 - y) / 120, 0, 1));

  function stoneCol(tier) { return TW.stone[min(3, tier - 1)]; }

  W.tower = function (c, tier, layer) {
    tier = U.clamp(tier | 0, 1, 4);
    const st = stoneCol(tier);
    const P = K.pal(st);
    const rnd = U.rng(7 + tier);
    if (layer !== 'front') towerBack(c, tier, st, P, rnd);
    else towerFront(c, tier, st, P, rnd);
  };

  function towerBack(c, tier, st, P, rnd) {
    // холм с травой
    K.soft(c, 0, 4, 100, 18, '#1a1030', 0.35);
    K.part(c, K.blob([-90, 6, -70, -8, -30, -14, 30, -14, 70, -8, 90, 6, 40, 14, -40, 14]), '#6e9f4a', { so: 0.1, ho: 0.25, lw: 1.4 });
    // фундамент из крупных камней
    const found = K.blob([-72, 2, -74, -14, -62, -26, -30, -30, 30, -30, 62, -26, 74, -14, 72, 2, 30, 6, -30, 6], 0.12);
    K.part(c, found, K.dark(st, 0.18), {
      so: 0.18, tex(cc, p) {
        const r = U.rng(3);
        for (let row = 0; row < 2; row++) {
          let x = -74 + row * 9;
          while (x < 74) {
            const w = 16 + r() * 12;
            const y0 = row ? -14 : -28, y1 = row ? 4 : -14;
            K.part(cc, K.rrect(x + 1, y0 + 1, w - 2, y1 - y0 - 2, 4), K.mix(p.b, r() < 0.5 ? p.hl : p.sh, r() * 0.35), { so: 0.25, ho: 0.18, lw: 1.1, olc: p.ol });
            x += w;
          }
        }
      }
    });
    // тело башни: цилиндр с кладкой
    const body = K.path((cc) => {
      cc.moveTo(-52, -20);
      cc.quadraticCurveTo(-47, -80, -45, -140);
      cc.lineTo(45, -140);
      cc.quadraticCurveTo(47, -80, 52, -20);
      cc.closePath();
    }, [-52, -140, 52, -20]);
    c.save();
    c.beginPath();
    body(c);
    const g = c.createLinearGradient(-52, 0, 52, 0);
    g.addColorStop(0, K.mix(st, P.sh, 0.25));
    g.addColorStop(0.22, K.light(st, 0.22));
    g.addColorStop(0.55, st);
    g.addColorStop(0.85, P.sh);
    g.addColorStop(1, K.mix(P.sh, P.deep, 0.5));
    c.fillStyle = g;
    c.fill();
    c.clip();
    // кладка: ряды кирпичей, ширина сжимается к краям цилиндра
    const mortar = K.rgba(P.ol, 0.32);
    c.lineWidth = 1;
    c.strokeStyle = mortar;
    const r = U.rng(11);
    for (let row = 0, y = -20; y > -142; row++, y -= 10.5) {
      const hw = bodyHW(y) + 1;
      c.beginPath();
      c.moveTo(-hw, y);
      c.lineTo(hw, y);
      c.stroke();
      const off = row % 2 ? 0.5 : 0;
      for (let k = -4; k <= 4; k++) {
        const ph = ((k + off) / 9) * Math.PI;
        if (abs(ph) >= Math.PI / 2) continue;
        const x = hw * sin(ph);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y - 10.5);
        c.stroke();
        if (r() < 0.22) {
          const ph2 = ((k + 1 + off) / 9) * Math.PI;
          const x2 = hw * sin(min(ph2, Math.PI / 2));
          c.fillStyle = r() < 0.5 ? K.rgba(P.hl, 0.35) : K.rgba(P.sh, 0.3);
          c.fillRect(x + 1, y - 9.5, x2 - x - 2, 8.5);
        }
      }
    }
    // руны (ступень 3+) — светящийся пояс
    if (tier >= 3) {
      c.fillStyle = K.rgba('#1b4a6a', 0.55);
      c.fillRect(-60, -76, 120, 9);
      for (let i = -4; i <= 4; i++) {
        const ph = (i / 9) * Math.PI, x = 49 * sin(ph);
        const w = 4 * cos(ph);
        K.line(c, [x - w, -73, x, -69, x + w, -73], TW.rune, 1.3);
        K.line(c, [x, -74.5, x, -69.5], TW.rune, 1);
      }
      K.glow(c, -10, -71, 40, TW.rune, 0.25);
    }
    // тень от парапета
    const sh = c.createLinearGradient(0, -140, 0, -118);
    sh.addColorStop(0, K.rgba(P.deep, 0.5));
    sh.addColorStop(1, K.rgba(P.deep, 0));
    c.fillStyle = sh;
    c.fillRect(-60, -140, 120, 22);
    c.restore();
    c.beginPath();
    body(c);
    c.lineWidth = K.lw;
    c.strokeStyle = P.ol;
    c.stroke();

    // окна
    const lit = tier >= 2;
    const win = (x, y, w, h) => {
      const sh = K.path((cc) => {
        cc.moveTo(x - w, y + h);
        cc.lineTo(x - w, y);
        cc.arc(x, y, w, Math.PI, 0);
        cc.lineTo(x + w, y + h);
        cc.closePath();
      }, [x - w, y - w, x + w, y + h]);
      K.part(c, K.path((cc) => {
        cc.moveTo(x - w - 3, y + h + 2);
        cc.lineTo(x - w - 3, y);
        cc.arc(x, y, w + 3, Math.PI, 0);
        cc.lineTo(x + w + 3, y + h + 2);
        cc.closePath();
      }, [x - w - 3, y - w - 3, x + w + 3, y + h + 2]), K.dark(st, 0.1), { so: 0.2, lw: 1.2 });
      c.save();
      c.beginPath();
      sh(c);
      const gg = c.createLinearGradient(0, y - w, 0, y + h);
      if (lit) { gg.addColorStop(0, '#fff3c4'); gg.addColorStop(1, '#ffa94a'); }
      else { gg.addColorStop(0, '#3b3456'); gg.addColorStop(1, '#1c1730'); }
      c.fillStyle = gg;
      c.fill();
      c.clip();
      c.strokeStyle = lit ? 'rgba(140,80,30,0.55)' : 'rgba(0,0,0,0.4)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y - w);
      c.lineTo(x, y + h);
      c.moveTo(x - w, y + h * 0.35);
      c.lineTo(x + w, y + h * 0.35);
      c.stroke();
      c.restore();
      c.beginPath();
      sh(c);
      c.lineWidth = 1.2;
      c.strokeStyle = P.ol;
      c.stroke();
      K.part(c, K.rrect(x - w - 4, y + h, w * 2 + 8, 3.6, 1.5), K.light(st, 0.1), { so: 0.3, lw: 1 });
      if (lit) K.glow(c, x, y + h * 0.3, w * 3.4, '#ffbe5c', 0.35);
    };
    win(0, -104, 7.5, 16);
    win(-28, -114, 4.4, 11);
    win(28, -114, 4.4, 11);
    win(-33, -64, 4, 9);

    // плющ (ступени 1–2)
    if (tier <= 2) {
      const vine = [-48, -22, -44, -40, -47, -58, -41, -74, -44, -92];
      K.line(c, vine, '#4a6e2e', 2.2, { smooth: true });
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const k = Math.floor(t * 4) * 2;
        const x = U.lerp(vine[k], vine[min(k + 2, 8)], (t * 4) % 1), y = U.lerp(vine[k + 1], vine[min(k + 3, 9)], (t * 4) % 1);
        const sd = i % 2 ? 1 : -1;
        K.part(c, K.ell(x + sd * 4, y, 4, 2.6, sd * 0.6), i % 3 ? TW.moss : '#87b356', { so: 0.25, lw: 0.9 });
      }
      K.part(c, K.blob([30, -22, 40, -30, 52, -26, 54, -20, 40, -18]), TW.moss, { so: 0.2, lw: 1 });
    }

    // знамёна (ступень 2+)
    if (tier >= 2) {
      for (const sd of [-1, 1]) {
        const x = sd * 31;
        c.save();
        c.translate(x, -140);
        const ban = K.path((cc) => {
          cc.moveTo(-9, 0);
          cc.lineTo(9, 0);
          cc.quadraticCurveTo(10, 22, 9, 42);
          cc.lineTo(0, 35);
          cc.lineTo(-9, 42);
          cc.quadraticCurveTo(-10, 22, -9, 0);
          cc.closePath();
        }, [-10, 0, 10, 42]);
        K.part(c, ban, TW.teal, {
          so: 0.22, ho: 0.12, tex(cc) {
            K.line(cc, [-9, 4, 9, 4], TW.gold, 1.6);
            K.line(cc, [-7, 37, 0, 31.5, 7, 37], TW.gold, 1.3);
            K.part(cc, K.star(0, 17, 6.4, 2.8, 5), TW.gold, { so: 0.2, lw: 0.9, gloss: 0.5 });
          }
        });
        c.restore();
      }
      // фонари у двери
      for (const sd of [-1, 1]) {
        K.part(c, K.rrect(sd * 24 - 1, -46, 2, 8, 1), TW.iron, { so: 0.2, lw: 0.8 });
        K.part(c, K.rrect(sd * 24 - 4, -40, 8, 10, 2), TW.iron, { so: 0.25, lw: 1, tex(cc) { K.fill(cc, K.rrect(sd * 24 - 2.6, -38.6, 5.2, 7, 1.5), '#ffe08a'); } });
        K.glow(c, sd * 24, -35, 16, '#ffb24a', 0.45);
      }
    }

    // дверь
    const door = K.path((cc) => {
      cc.moveTo(-14, -20);
      cc.lineTo(-14, -46);
      cc.arc(0, -46, 14, Math.PI, 0);
      cc.lineTo(14, -20);
      cc.closePath();
    }, [-14, -60, 14, -20]);
    K.part(c, K.path((cc) => {
      cc.moveTo(-19, -18);
      cc.lineTo(-19, -46);
      cc.arc(0, -46, 19, Math.PI, 0);
      cc.lineTo(19, -18);
      cc.closePath();
    }, [-19, -65, 19, -18]), K.dark(st, 0.08), {
      so: 0.2, tex(cc, p) {
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI + (i / 6) * Math.PI;
          K.line(cc, [cos(a) * 14, -46 + sin(a) * 14, cos(a) * 19, -46 + sin(a) * 19], p.ol, 1, { alpha: 0.6 });
        }
      }
    });
    K.part(c, door, TW.wood, {
      so: 0.25, tex(cc) {
        for (const x of [-7, 0, 7]) K.line(cc, [x, -62, x, -20], '#5e3a1e', 1.2);
        for (const y of [-50, -30]) K.part(cc, K.rrect(-15, y - 2, 30, 4, 1), tier >= 4 ? TW.gold : TW.iron, { so: 0.25, lw: 0.8 });
        K.part(cc, K.circ(6, -38, 2.4), tier >= 4 ? TW.gold : '#8a8698', { so: 0.25, lw: 0.8 });
      }
    });
    // ступени
    K.part(c, K.rrect(-22, -21, 44, 7, 2.5), K.light(st, 0.05), { so: 0.25, lw: 1.2 });
    K.part(c, K.rrect(-27, -15, 54, 8, 2.5), K.dark(st, 0.05), { so: 0.25, lw: 1.2 });

    // задняя стенка парапета (внутренняя сторона) и зубцы
    const wallBack = K.path((cc) => {
      cc.moveTo(-RX, YC);
      for (let i = 0; i <= 24; i++) { const th = Math.PI + (i / 24) * Math.PI; cc.lineTo(RX * cos(th), ringY(th)); }
      for (let i = 24; i >= 0; i--) { const th = Math.PI + (i / 24) * Math.PI; cc.lineTo(RX * cos(th), ringY(th) - 12); }
      cc.closePath();
    }, [-RX, YC - RY - 12, RX, YC]);
    K.part(c, wallBack, K.dark(st, 0.2), { so: 0.12, ho: 0.05, lw: 1.3 });
    for (let i = 0; i < 7; i++) {
      const th = Math.PI + ((i + 0.5) / 7) * Math.PI;
      const x = RX * cos(th), y = ringY(th) - 12;
      const w = 4.6 * (0.5 + 0.5 * abs(sin(th)));
      K.part(c, K.rrect(x - w, y - 8, w * 2, 9, 1.5), K.dark(st, 0.12), { so: 0.2, lw: 1.1 });
    }
    // пол площадки
    K.part(c, K.ell(0, YC, RX - 4, RY - 2), K.dark(st, 0.3), {
      so: 0, ho: 0, lw: 1.1, tex(cc, p) {
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; K.line(cc, [0, YC, cos(a) * 60, YC + sin(a) * 14], p.ol, 0.8, { alpha: 0.35 }); K.line(cc, [0, YC, -cos(a) * 60, YC - sin(a) * 14], p.ol, 0.8, { alpha: 0.35 }); }
        cc.beginPath();
        cc.ellipse(0, YC, 28, 6.5, 0, 0, TAU);
        cc.strokeStyle = K.rgba(p.ol, 0.35);
        cc.lineWidth = 0.8;
        cc.stroke();
      }
    });
    // постамент и полумесяц-колыбель для звезды
    if (tier >= 4) {
      for (const sd of [-1, 1]) {
        c.save();
        c.scale(sd, 1);
        const wing = K.path((cc) => {
          cc.moveTo(6, -186);
          cc.quadraticCurveTo(26, -206, 52, -214);
          cc.quadraticCurveTo(46, -206, 48, -200);
          cc.quadraticCurveTo(38, -200, 40, -192);
          cc.quadraticCurveTo(30, -192, 30, -184);
          cc.quadraticCurveTo(18, -184, 8, -178);
          cc.closePath();
        }, [6, -214, 52, -178]);
        K.part(c, wing, '#fff1c8', { so: 0.2, ho: 0.1, rim: TW.gold, rima: 0.6, lw: 1.3, olc: '#a77a1e' });
        c.restore();
      }
    }
    K.part(c, K.blob([-10, YC + 2, -8, YC - 10, -12, YC - 16, 12, YC - 16, 8, YC - 10, 10, YC + 2, 0, YC + 4]), K.dark(st, 0.05), { so: 0.22, lw: 1.2 });
    const cr = tier >= 3 ? TW.gold : tier >= 2 ? '#e8b448' : '#c49a5a';
    const crescent = K.path((cc) => {
      cc.moveTo(-20, -198);
      cc.quadraticCurveTo(-22, -176, 0, -175);
      cc.quadraticCurveTo(22, -176, 20, -198);
      cc.quadraticCurveTo(14, -184, 0, -183);
      cc.quadraticCurveTo(-14, -184, -20, -198);
      cc.closePath();
    }, [-22, -198, 22, -175]);
    K.part(c, crescent, cr, { so: 0.25, ho: 0.15, gloss: 0.5, lw: 1.3 });
    if (tier >= 3) for (const sd of [-1, 1]) K.part(c, K.ell(sd * 16, -184, 2.4, 3), '#5fd2ff', { so: 0.2, gloss: 0.8, lw: 0.8 });
  }

  function towerFront(c, tier, st, P) {
    // передняя стенка парапета: внешняя сторона кольца, вместе с поясом-машикулями
    const face = K.path((cc) => {
      for (let i = 0; i <= 28; i++) { const th = (i / 28) * Math.PI; const x = RX * cos(th), y = ringY(th) + 10; if (i) cc.lineTo(x, y); else cc.moveTo(x, y); }
      for (let i = 28; i >= 0; i--) { const th = (i / 28) * Math.PI; cc.lineTo(RX * cos(th), ringY(th) - 12); }
      cc.closePath();
    }, [-RX, YC - 12, RX, YC + RY + 10]);
    // кронштейны под поясом
    for (let i = 0; i < 9; i++) {
      const th = ((i + 0.5) / 9) * Math.PI;
      const x = RX * 0.92 * cos(th), y = ringY(th) + 9;
      const w = 3.2 * (0.35 + 0.65 * sin(th));
      K.part(c, K.poly([x - w, y, x + w, y, x + w * 0.5, y + 8, x - w * 0.5, y + 8]), K.dark(st, 0.12), { so: 0.25, lw: 1 });
    }
    c.save();
    c.beginPath();
    face(c);
    const g = c.createLinearGradient(-RX, 0, RX, 0);
    g.addColorStop(0, K.mix(st, P.sh, 0.3));
    g.addColorStop(0.25, K.light(st, 0.25));
    g.addColorStop(0.6, st);
    g.addColorStop(1, K.mix(P.sh, P.deep, 0.45));
    c.fillStyle = g;
    c.fill();
    c.clip();
    c.strokeStyle = K.rgba(P.ol, 0.3);
    c.lineWidth = 1;
    // шов между поясом и парапетом
    c.beginPath();
    for (let i = 0; i <= 28; i++) { const th = (i / 28) * Math.PI; const x = RX * cos(th), y = ringY(th) - 1; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const th = ((i + 0.5) / 12) * Math.PI, x = RX * cos(th), y = ringY(th);
      c.beginPath();
      c.moveTo(x, y - 12);
      c.lineTo(x, y - 1);
      c.moveTo(RX * cos(th + 0.13), y - 1);
      c.lineTo(RX * cos(th + 0.13), y + 10);
      c.stroke();
    }
    c.restore();
    c.beginPath();
    face(c);
    c.lineWidth = K.lw;
    c.strokeStyle = P.ol;
    c.stroke();
    if (tier >= 3) {
      const trim = (dy, lw) => {
        c.beginPath();
        for (let i = 0; i <= 28; i++) { const th = (i / 28) * Math.PI; const x = RX * cos(th), y = ringY(th) + dy; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.lineWidth = lw;
        c.strokeStyle = '#b8860b';
        c.stroke();
        c.lineWidth = lw * 0.5;
        c.strokeStyle = '#ffe28a';
        c.stroke();
      };
      trim(9, 2.6);
      trim(-1, 2.2);
    }
    // зубцы переднего парапета
    for (let i = 0; i < 6; i++) {
      const th = ((i + 0.5) / 6) * Math.PI;
      const x = RX * cos(th), y = ringY(th) - 12;
      const w = 5.2 * (0.45 + 0.55 * sin(th));
      K.part(c, K.rrect(x - w, y - 8, w * 2, 9, 1.5), K.light(st, 0.08 * sin(th)), { so: 0.22, lw: 1.2 });
      if (tier >= 3 && (i === 0 || i === 5 || i === 2 || i === 3)) {
        const cx = x, cy = y - 8;
        K.part(c, K.poly([cx - 2.6, cy, cx - 2.2, cy - 6, cx, cy - 10, cx + 2.2, cy - 6, cx + 2.6, cy]), TW.crystal, { so: 0.25, gloss: 0.8, lw: 0.9 });
        K.glow(c, cx, cy - 5, 9, TW.crystal, 0.4);
      }
    }
    if (tier >= 4) {
      K.part(c, K.circ(0, YC + RY + 3, 6.4), TW.gold, { so: 0.25, gloss: 0.6, lw: 1.1 });
      K.part(c, K.star(0, YC + RY + 3, 4.6, 2, 5), '#fff4c8', { so: 0.2, lw: 0.7 });
    }
  }

  // ===========================================================================
  // Звезда-хранительница (рисуется каждый кадр поверх задней части башни)
  // ===========================================================================
  W.star = function (c, t, tier, mood) {
    tier = U.clamp(tier | 0, 1, 4);
    const R = 12 + tier * 1.6;
    const bob = sin(t * TAU * 0.5) * 2;
    c.save();
    c.translate(0, bob);
    K.glow(c, 0, 0, R * 4.2, '#ffe7a0', 0.55);
    // лучи
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.rotate(t * 0.4);
    c.fillStyle = 'rgba(255,240,190,0.22)';
    for (let i = 0; i < 8; i++) {
      c.rotate(TAU / 8);
      c.beginPath();
      c.moveTo(-R * 0.18, 0);
      c.lineTo(0, -R * (i % 2 ? 2.2 : 3.1));
      c.lineTo(R * 0.18, 0);
      c.fill();
    }
    c.restore();
    if (tier >= 4) {
      for (const [rx, ry, sp, a] of [[R * 2.4, R * 0.8, 0.8, 0.3], [R * 2.1, R * 0.7, -1.1, -0.4]]) {
        c.save();
        c.rotate(a);
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = 'rgba(120,240,255,0.55)';
        c.lineWidth = 1.4;
        c.setLineDash([4, 3]);
        c.lineDashOffset = -t * 20 * sp;
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, TAU);
        c.stroke();
        c.restore();
      }
    }
    // тело — мягкая звезда
    const pts = [];
    const sq = 1 + sin(t * TAU) * 0.03;
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? R * 0.56 : R;
      pts.push(cos(a) * r * sq, sin(a) * r / sq);
    }
    K.part(c, K.blob(pts, 0.07), '#ffd84a', { so: 0.2, ho: 0.14, hlc: '#fffbe0', gloss: 0.7, lw: 1.5, olc: '#c07a12', rim: '#ff9f2a', rima: 0.4 });
    // личико
    const blink = (t % 3.7) < 0.12;
    const happy = mood === 'happy';
    const ey = -R * 0.04, ex = R * 0.24;
    c.strokeStyle = '#6a3a10';
    c.fillStyle = '#5a2e0c';
    c.lineCap = 'round';
    if (blink || happy) {
      c.lineWidth = 1.3;
      for (const sd of [-1, 1]) { c.beginPath(); c.arc(sd * ex, ey + 1, R * 0.09, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    } else {
      for (const sd of [-1, 1]) {
        c.beginPath();
        c.ellipse(sd * ex, ey, R * 0.075, R * 0.11, 0, 0, TAU);
        c.fill();
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(sd * ex - R * 0.025, ey - R * 0.04, R * 0.032, 0, TAU);
        c.fill();
        c.fillStyle = '#5a2e0c';
      }
    }
    c.lineWidth = 1.2;
    c.beginPath();
    if (mood === 'hurt') c.arc(0, ey + R * 0.3, R * 0.1, Math.PI * 1.15, Math.PI * 1.85);
    else c.arc(0, ey + R * 0.12, R * 0.1, 0.2, Math.PI - 0.2);
    c.stroke();
    c.fillStyle = 'rgba(255,120,90,0.45)';
    for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(sd * R * 0.38, ey + R * 0.14, R * 0.1, R * 0.06, 0, 0, TAU); c.fill(); }
    // искорки вокруг
    for (let i = 0; i < 3; i++) {
      const a = t * 1.3 + (i * TAU) / 3;
      const x = cos(a) * R * 1.6, y = sin(a) * R * 0.8;
      const s = 1.6 + sin(t * 5 + i) * 0.6;
      sparkle(c, x, y, s * 1.6, '#fff6c8');
    }
    c.restore();
  };
  function sparkle(c, x, y, r, col) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - r * 2);
    c.quadraticCurveTo(x, y, x + r * 2, y);
    c.quadraticCurveTo(x, y, x, y + r * 2);
    c.quadraticCurveTo(x, y, x - r * 2, y);
    c.quadraticCurveTo(x, y, x, y - r * 2);
    c.fill();
    c.restore();
  }
  W.sparkle = sparkle;

  // ===========================================================================
  // Рунный камень барьера (менгир со светящейся руной)
  // ===========================================================================
  W.pylonBox = { w: 40, h: 64, ox: 20, oy: 58 };
  W.pylon = function (c, variant, lit) {
    const v = variant | 0;
    const stone = '#8f95ab';
    K.soft(c, 0, 1, 14, 4, '#10081c', 0.4);
    const sh = v % 2
      ? K.blob([-9, 0, -11, -16, -9, -32, -3, -40, 4, -39, 9, -31, 11, -14, 9, 0])
      : K.blob([-10, 0, -10, -20, -7, -34, 0, -38, 7, -34, 10, -20, 10, 0]);
    K.part(c, sh, stone, {
      so: 0.25, ho: 0.12, tex(cc, p) {
        K.line(cc, [-6, -6, -3, -12, -5, -18], p.ol, 0.9, { alpha: 0.4 });
        K.part(cc, K.blob([-11, 0, -10, -6, -4, -4, 3, -7, 10, -5, 11, 0]), '#6f9a45', { so: 0.2, lw: 0.9 });
      }
    });
    const rc = lit === false ? '#3d6a7a' : '#6ff2ff';
    if (lit !== false) K.glow(c, 0, -22, 16, rc, 0.5);
    K.line(c, [0, -30, 0, -14], rc, 1.8);
    K.line(c, [-4, -26, 0, -22, 4, -26], rc, 1.6);
    K.line(c, [-4, -16, 0, -19, 4, -16], rc, 1.4);
    // парящий кристаллик
    K.part(c, K.poly([0, -52, 3, -46, 0, -42, -3, -46]), '#9ff3ff', { so: 0.25, gloss: 0.8, lw: 0.9 });
    if (lit !== false) K.glow(c, 0, -47, 8, '#9ff3ff', 0.5);
  };

  // ===========================================================================
  // Портал Разлома: рамка из обломков (кэшируется) и вихрь (крутится в реальном времени)
  // ===========================================================================
  W.portalBox = { w: 180, h: 170, ox: 90, oy: 150 };
  const PR = { rx: 44, ry: 56, cy: -60 };
  W.portalOpening = PR;
  W.portalFrame = function (c) {
    const stone = '#4b4560';
    // земля под порталом, потрескавшаяся
    K.soft(c, 0, 0, 80, 14, '#12091f', 0.5);
    K.part(c, K.blob([-66, 4, -40, -6, 0, -9, 40, -6, 66, 4, 30, 10, -30, 10]), '#3a3350', { so: 0.15, ho: 0.1, lw: 1.3 });
    K.glow(c, 0, -2, 50, '#b06cff', 0.35);
    // левая и правая колонны из глыб
    for (const sd of [-1, 1]) {
      c.save();
      c.scale(sd, 1);
      const blocks = [[52, -8, 13, 10], [54, -28, 12, 11], [52, -50, 11, 11], [48, -72, 10, 10], [42, -93, 9, 9]];
      for (const [x, y, w, h] of blocks) {
        K.part(c, K.blob([x - w, y + h, x - w - 1, y - h * 0.4, x - w * 0.6, y - h, x + w * 0.7, y - h, x + w, y - h * 0.2, x + w * 0.8, y + h], 0.12), stone, {
          so: 0.22, ho: 0.12, tex(cc) { K.line(cc, [x - w * 0.4, y - h * 0.4, x + w * 0.1, y + h * 0.2], '#2a2440', 1, { alpha: 0.6 }); }
        });
        K.line(c, [x - 3, y - 2, x + 1, y + 2, x + 4, y - 3], '#c890ff', 1.4);
        K.glow(c, x, y, 9, '#c890ff', 0.35);
      }
      // сломанная верхушка
      K.part(c, K.poly([30, -104, 40, -100, 36, -112, 26, -116]), stone, { so: 0.22, lw: 1.2 });
      c.restore();
    }
    // парящие обломки над аркой
    for (const [x, y, s] of [[-14, -128, 7], [10, -134, 9], [26, -122, 5]]) {
      K.part(c, K.poly([x - s, y, x - s * 0.4, y - s * 0.8, x + s, y - s * 0.3, x + s * 0.6, y + s * 0.6]), stone, { so: 0.22, lw: 1.1 });
      K.glow(c, x, y, s * 2, '#b06cff', 0.3);
    }
  };
  // вихрь: рисуется по центру проёма; t — время
  W.portalSwirl = function (c, t, a) {
    a = a == null ? 1 : a;
    c.save();
    c.globalAlpha *= a;
    c.translate(0, PR.cy);
    c.beginPath();
    c.ellipse(0, 0, PR.rx, PR.ry, 0, 0, TAU);
    const g = c.createRadialGradient(0, 6, 2, 0, 0, PR.ry);
    g.addColorStop(0, '#f4e8ff');
    g.addColorStop(0.18, '#c58bff');
    g.addColorStop(0.5, '#6a2bc4');
    g.addColorStop(0.85, '#2a0e5a');
    g.addColorStop(1, '#140630');
    c.fillStyle = g;
    c.fill();
    c.clip();
    c.scale(1, PR.ry / PR.rx);
    c.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < 4; arm++) {
      c.beginPath();
      for (let i = 0; i <= 30; i++) {
        const k = i / 30;
        const ang = t * 1.6 + arm * (TAU / 4) + k * 4.2;
        const r = 4 + k * PR.rx * 1.05;
        const x = cos(ang) * r, y = sin(ang) * r;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.strokeStyle = arm % 2 ? 'rgba(120,230,255,0.35)' : 'rgba(230,170,255,0.4)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.35 + i / 10) % 1;
      const ang = i * 2.4 + t * 1.2;
      const r = (1 - ph) * PR.rx;
      c.fillStyle = 'rgba(255,255,255,' + (0.7 * ph).toFixed(3) + ')';
      c.beginPath();
      c.arc(cos(ang) * r, sin(ang) * r, 1.4 + ph * 1.2, 0, TAU);
      c.fill();
    }
    c.restore();
    // кайма
    c.save();
    c.globalAlpha *= a;
    c.translate(0, PR.cy);
    c.globalCompositeOperation = 'lighter';
    c.beginPath();
    c.ellipse(0, 0, PR.rx, PR.ry, 0, 0, TAU);
    c.strokeStyle = 'rgba(210,150,255,0.8)';
    c.lineWidth = 2.4;
    c.stroke();
    c.restore();
  };

  // ===========================================================================
  // Декорации фона
  // ===========================================================================
  const D = W.props = {};
  D.tree = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 22, 6, '#140a20', 0.35);
    K.part(c, K.blob([-6, 0, -9, 2, -4, -14, -4, -34, 4, -34, 4, -14, 9, 2, 6, 0]), P.trunk, { so: 0.3 });
    K.line(c, [0, -26, -8, -38], P.trunk, 3);
    const leaves = [];
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r();
      leaves.push([cos(a) * 14 * (0.6 + r() * 0.5), -50 + sin(a) * 11 * (0.6 + r() * 0.5), 13 + r() * 7]);
    }
    leaves.sort((a, b) => a[1] - b[1]);
    K.part(c, K.circ(0, -50, 22), K.dark(P.leaf, 0.15), { so: 0.25, ho: 0.1, lw: 1.4 });
    for (const [x, y, rr] of leaves) K.part(c, K.circ(x, y, rr), r() < 0.4 ? K.light(P.leaf, 0.08) : P.leaf, { so: 0.3, ho: 0.16, lw: 1.3 });
    if (P.fruit) for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 18; K.part(c, K.circ(cos(a) * d, -50 + sin(a) * d * 0.8, 2.3), P.fruit, { so: 0.3, gloss: 0.7, lw: 0.8 }); }
    if (P.snow) K.part(c, K.blob([-20, -60, -10, -70, 4, -72, 18, -64, 8, -62, -6, -63]), '#f6fbff', { so: 0.2, lw: 1 });
    c.restore();
  };
  D.pine = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 18, 5, '#140a20', 0.35);
    K.part(c, K.rrect(-3.4, -16, 6.8, 16, 2), P.trunk, { so: 0.3 });
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const y = -12 - i * 15, w = 22 - i * 4.5, h = 24 - i * 2;
      const sh = K.path((cc) => {
        cc.moveTo(0, y - h);
        cc.quadraticCurveTo(w * 0.4, y - h * 0.5, w, y);
        cc.quadraticCurveTo(w * 0.5, y - 3, 0, y + 1);
        cc.quadraticCurveTo(-w * 0.5, y - 3, -w, y);
        cc.quadraticCurveTo(-w * 0.4, y - h * 0.5, 0, y - h);
        cc.closePath();
      }, [-w, y - h, w, y + 1]);
      K.part(c, sh, i % 2 ? P.leaf : K.dark(P.leaf, 0.08), { so: 0.3, ho: 0.12, lw: 1.2 });
      if (P.snow) K.part(c, K.path((cc) => {
        cc.moveTo(0, y - h);
        cc.quadraticCurveTo(w * 0.3, y - h * 0.55, w * 0.62, y - h * 0.3);
        cc.quadraticCurveTo(w * 0.3, y - h * 0.38, 0, y - h * 0.42);
        cc.quadraticCurveTo(-w * 0.3, y - h * 0.34, -w * 0.6, y - h * 0.32);
        cc.quadraticCurveTo(-w * 0.3, y - h * 0.55, 0, y - h);
        cc.closePath();
      }, [-w * 0.6, y - h, w * 0.62, y - h * 0.3]), '#f6fbff', { so: 0.15, lw: 0.9, olc: '#8aa4c8' });
    }
    c.restore();
  };
  D.bush = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 18, 5, '#140a20', 0.3);
    for (const [x, y, rr] of [[-9, -8, 9], [9, -8, 9], [0, -13, 11]]) K.part(c, K.circ(x, y, rr), P.leaf, { so: 0.3, ho: 0.15, lw: 1.2 });
    if (P.fruit) for (let i = 0; i < 5; i++) K.part(c, K.circ(-10 + r() * 20, -16 + r() * 10, 1.8), P.fruit, { so: 0.2, gloss: 0.7, lw: 0.7 });
    c.restore();
  };
  D.rock = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 16, 5, '#140a20', 0.35);
    const w = 10 + r() * 6, h = 8 + r() * 8;
    const sh = K.blob([-w, 0, -w * 0.9, -h * 0.6, -w * 0.3, -h, w * 0.5, -h * 0.85, w, -h * 0.3, w * 0.8, 0], 0.1);
    K.part(c, sh, P.rock, { so: 0.25, ho: 0.15, lw: 1.3, tex(cc, p) { K.line(cc, [-w * 0.2, -h * 0.9, w * 0.05, -h * 0.5, -w * 0.1, -h * 0.2], p.ol, 0.9, { alpha: 0.5 }); } });
    if (P.cap) K.part(c, K.blob([-w * 0.85, -h * 0.55, -w * 0.3, -h * 1.02, w * 0.5, -h * 0.9, w * 0.85, -h * 0.4, w * 0.3, -h * 0.55, -w * 0.3, -h * 0.45]), P.cap, { so: 0.15, lw: 1, olc: K.pal(P.cap).ol });
    c.restore();
  };
  D.flowers = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const x = -8 + r() * 16, y = -r() * 4, h = 5 + r() * 5;
      K.line(c, [x, y, x + (r() - 0.5) * 2, y - h], '#4a7a30', 1);
      const col = P.flower[Math.floor(r() * P.flower.length)];
      c.fillStyle = col;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + cos(a) * 1.7, y - h + sin(a) * 1.7, 1.5, 0, TAU); c.fill(); }
      c.fillStyle = '#ffe36a';
      c.beginPath();
      c.arc(x, y - h, 1.1, 0, TAU);
      c.fill();
    }
    c.restore();
  };
  D.tuft = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    c.fillStyle = P.grass;
    for (let i = 0; i < 5; i++) {
      const x = -5 + i * 2.5, h = 5 + r() * 5, lean = (r() - 0.5) * 5;
      c.beginPath();
      c.moveTo(x - 1.3, 0);
      c.quadraticCurveTo(x + lean * 0.3, -h * 0.6, x + lean, -h);
      c.quadraticCurveTo(x + lean * 0.4, -h * 0.5, x + 1.3, 0);
      c.fill();
    }
    c.restore();
  };
  D.shrooms = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    for (const [x, h, rr] of [[-5, 7, 4.5], [4, 5, 3.4], [9, 3, 2.4]]) {
      K.part(c, K.rrect(x - 1.2, -h, 2.4, h, 1), '#f2e6cc', { so: 0.3, lw: 0.8 });
      K.part(c, K.blob([x - rr, -h, x - rr * 0.7, -h - rr * 0.8, x, -h - rr, x + rr * 0.7, -h - rr * 0.8, x + rr, -h]), P.shroom || '#d8433a', { so: 0.25, gloss: 0.5, lw: 0.9, tex(cc) { K.fill(cc, K.circ(x - rr * 0.3, -h - rr * 0.5, rr * 0.2), '#fff'); } });
    }
    c.restore();
  };
  D.reeds = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    for (let i = 0; i < 5; i++) {
      const x = -6 + i * 3 + (r() - 0.5) * 2, h = 16 + r() * 12, lean = (r() - 0.5) * 4;
      K.line(c, [x, 0, x + lean * 0.5, -h * 0.5, x + lean, -h], '#5d7a3a', 1.3, { smooth: true });
      if (i % 2 === 0) K.part(c, K.rrect(x + lean - 1.6, -h - 1, 3.2, 7, 1.6), '#7a4a2a', { so: 0.25, lw: 0.7 });
    }
    c.restore();
  };
  D.pool = function (c, s, r, P) {
    c.save();
    c.scale(s, s * 0.5);
    const rx = 26 + r() * 14;
    K.part(c, K.blob([-rx, 0, -rx * 0.6, -14, rx * 0.3, -16, rx, -4, rx * 0.7, 12, -rx * 0.4, 14]), P.water, { so: 0.05, ho: 0.2, hlc: K.light(P.water, 0.4), lw: 2.2, olc: K.dark(P.water, 0.5) });
    c.restore();
    c.save();
    c.scale(s, s);
    K.line(c, [-rx * 0.4, -2, -rx * 0.1, -2.5], 'rgba(255,255,255,0.5)', 1);
    for (let i = 0; i < 3; i++) {
      const x = (r() - 0.5) * rx, y = (r() - 0.5) * 8;
      K.part(c, K.path((cc) => { cc.moveTo(x, y); cc.ellipse(x, y, 4.4, 2.2, 0, 0.4, TAU - 0.1); cc.closePath(); }, [x - 4.4, y - 2.2, x + 4.4, y + 2.2]), '#5f9a45', { so: 0.2, lw: 0.8 });
      if (i === 0) K.part(c, K.circ(x + 1, y - 1, 1.6), '#ffb0d0', { so: 0.2, lw: 0.6 });
    }
    c.restore();
  };
  D.deadTree = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 16, 5, '#140a20', 0.35);
    const col = P.dead || '#5a4a4a';
    K.part(c, K.blob([-6, 0, -10, 2, -5, -12, -3, -30, -6, -44, 0, -48, 4, -34, 5, -14, 10, 2, 6, 0]), col, { so: 0.3 });
    const br = [[-3, -30, -16, -42, -22, -40], [0, -40, 10, -56, 16, -58], [3, -24, 14, -32, 20, -30], [-4, -40, -10, -58, -8, -64]];
    for (const [x1, y1, x2, y2, x3, y3] of br) {
      K.part(c, K.limb(x1, y1, x2, y2, 2.2, 1.4), col, { so: 0.3, lw: 1.1 });
      K.part(c, K.limb(x2, y2, x3, y3, 1.4, 0.8), col, { so: 0.3, lw: 1 });
    }
    if (P.moss) for (const [x, y] of [[-14, -40], [12, -54]]) K.part(c, K.blob([x - 3, y, x + 3, y, x + 2, y + 10, x, y + 14, x - 2, y + 9]), P.moss, { so: 0.2, lw: 0.8 });
    if (P.ember) { K.line(c, [-1, -10, 1, -20, -1, -30], '#ff7a2a', 1.4); K.glow(c, 0, -20, 12, '#ff7a2a', 0.4); }
    c.restore();
  };
  D.grave = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    c.rotate((r() - 0.5) * 0.25);
    K.soft(c, 0, 0, 14, 4, '#140a20', 0.4);
    if (r() < 0.35) {
      K.part(c, K.rrect(-2.5, -26, 5, 26, 1.5), P.rock, { so: 0.25, lw: 1.1 });
      K.part(c, K.rrect(-9, -20, 18, 5, 1.5), P.rock, { so: 0.25, lw: 1.1 });
    } else {
      const sh = K.path((cc) => { cc.moveTo(-9, 0); cc.lineTo(-9, -16); cc.arc(0, -16, 9, Math.PI, 0); cc.lineTo(9, 0); cc.closePath(); }, [-9, -25, 9, 0]);
      K.part(c, sh, P.rock, {
        so: 0.25, ho: 0.15, lw: 1.2, tex(cc, p) {
          K.line(cc, [0, -21, 0, -11], p.ol, 1.2, { alpha: 0.6 });
          K.line(cc, [-3.5, -17.5, 3.5, -17.5], p.ol, 1.2, { alpha: 0.6 });
          K.line(cc, [5, -8, 3, -4, 6, -1], p.ol, 0.8, { alpha: 0.5 });
        }
      });
    }
    K.part(c, K.blob([-11, 1, -6, -3, 0, -1, 6, -3, 11, 1]), P.grassDark || '#4a5a3a', { so: 0.2, lw: 0.8 });
    c.restore();
  };
  D.candles = function (c, s, r) {
    c.save();
    c.scale(s, s);
    for (const [x, h] of [[-4, 8], [2, 11], [6, 6]]) {
      K.part(c, K.rrect(x - 1.6, -h, 3.2, h, 1), '#efe4c8', { so: 0.25, lw: 0.7 });
      K.part(c, K.blob([x, -h - 5, x + 1.4, -h - 1.5, x, -h, x - 1.4, -h - 1.5]), '#ffcf5a', { so: 0, ho: 0, lw: 0.5, olc: '#c0701a' });
      K.glow(c, x, -h - 2, 8, '#ffb24a', 0.5);
    }
    c.restore();
  };
  D.crystal = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 14, 4, '#140a20', 0.35);
    const col = P.crystal;
    K.glow(c, 0, -12, 26, col, 0.35);
    const list = [[-7, -0.35, 14, 3.6], [6, 0.3, 12, 3.2], [0, 0, 22, 4.6]];
    for (const [x, a, h, w] of list) {
      c.save();
      c.translate(x, 0);
      c.rotate(a);
      K.part(c, K.poly([-w, 0, -w, -h * 0.75, 0, -h, w, -h * 0.75, w, 0]), col, { so: 0.3, ho: 0.18, gloss: 0.8, lw: 1, tex(cc) { K.line(cc, [0, -h, 0, 0], K.light(col, 0.5), 0.8, { alpha: 0.7 }); } });
      c.restore();
    }
    c.restore();
  };
  D.lava = function (c, s, r) {
    c.save();
    c.scale(s, s * 0.45);
    const rx = 22 + r() * 12;
    K.glow(c, 0, 0, rx * 1.8, '#ff6a1a', 0.45);
    K.part(c, K.blob([-rx, 0, -rx * 0.5, -12, rx * 0.4, -13, rx, -2, rx * 0.6, 11, -rx * 0.5, 12]), '#ff8a2a', { so: 0, ho: 0.2, hlc: '#ffe07a', lw: 3, olc: '#2a1414' });
    c.restore();
  };
  D.spike = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 12, 4, '#140a20', 0.4);
    for (const [x, h, w, a] of [[-5, 18, 4, -0.2], [4, 26, 5, 0.1], [9, 12, 3, 0.3]]) {
      c.save();
      c.translate(x, 0);
      c.rotate(a);
      K.part(c, K.poly([-w, 0, 0, -h, w, 0]), P.spike || '#2a2236', { so: 0.3, ho: 0.15, gloss: 0.4, lw: 1 });
      c.restore();
    }
    c.restore();
  };
  D.pillar = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 16, 5, '#140a20', 0.4);
    const h = 26 + r() * 20;
    K.part(c, K.rrect(-12, -6, 24, 6, 1.5), P.rock, { so: 0.25, lw: 1.1 });
    K.part(c, K.poly([-8, -6, -8, -h + 4, -4, -h, 1, -h + 6, 5, -h + 2, 8, -h + 5, 8, -6]), P.rock, {
      so: 0.25, ho: 0.12, tex(cc, p) { for (const x of [-4, 0, 4]) K.line(cc, [x, -7, x, -h + 6], p.ol, 0.8, { alpha: 0.35 }); }
    });
    if (P.moss) K.part(c, K.blob([-8, -h + 8, 0, -h + 10, 8, -h + 6, 6, -h + 14, -6, -h + 16]), P.moss, { so: 0.2, lw: 0.8 });
    c.restore();
  };
  D.fence = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    const col = P.fence || '#9a6a3a';
    K.part(c, K.rrect(-16, -11, 32, 3, 1), col, { so: 0.25, lw: 0.9 });
    K.part(c, K.rrect(-16, -5, 32, 3, 1), col, { so: 0.25, lw: 0.9 });
    for (const x of [-13, 0, 13]) K.part(c, K.poly([x - 2.4, 0, x - 2.4, -14, x, -17, x + 2.4, -14, x + 2.4, 0]), col, { so: 0.25, lw: 1 });
    c.restore();
  };
  D.bones = function (c, s, r) {
    c.save();
    c.scale(s, s);
    K.part(c, K.rrect(-8, -2, 16, 2.6, 1.2), '#e6dcc4', { so: 0.3, lw: 0.8 });
    K.part(c, K.blob([3, -3, 3, -8, 7, -10, 11, -8, 11, -3, 7, -1]), '#e6dcc4', { so: 0.25, lw: 0.9, tex(cc) { K.fill(cc, K.circ(6, -6, 1.1), '#2a2030'); K.fill(cc, K.circ(9, -6, 1.1), '#2a2030'); } });
    c.restore();
  };
  D.floatRock = function (c, s, r, P) {
    c.save();
    c.scale(s, s);
    K.soft(c, 0, 0, 12, 3, '#000', 0.35);
    c.translate(0, -26 - r() * 12);
    K.part(c, K.blob([-12, -4, -6, -8, 6, -8, 13, -3, 6, 8, 0, 14, -6, 7]), P.rock, { so: 0.25, ho: 0.12, lw: 1.2 });
    K.part(c, K.poly([-2, -7, 0, -16, 2, -7]), P.crystal, { so: 0.25, gloss: 0.8, lw: 0.8 });
    K.glow(c, 0, -9, 12, P.crystal, 0.4);
    c.restore();
  };

  // ===========================================================================
  // Края (биомы)
  // ===========================================================================
  W.biomes = {
    valley: {
      name: 'Цветущая долина', sky: ['#77c3ee', '#b8e3f6', '#ffe9c8'], sun: '#fff3c0', far: '#9cbfd6', hills: ['#7db86a', '#5f9e4f'],
      ground: ['#a7d27a', '#5f9e46'], blotch: ['#4f8a3c', '#c2e28a'], road: '#d9bc84', plaza: '#cdbfa8', haze: '#eaf7ff',
      leaf: '#5fa548', trunk: '#7a5232', fruit: '#ff7f8a', rock: '#a8a3b5', grass: '#4c8c38', flower: ['#ffffff', '#ff8fb8', '#ffd84a', '#9fd0ff'],
      side: [['tree', 4], ['bush', 2], ['rock', 1], ['fence', 0.5]], small: [['flowers', 3], ['tuft', 4], ['shrooms', 0.4]], clouds: true, fx: 'petals'
    },
    swamp: {
      name: 'Туманные топи', sky: ['#5f7a73', '#93a99b', '#c9d3b8'], sun: '#e8f0d0', far: '#6f877e', hills: ['#58745a', '#466048'],
      ground: ['#7f9a62', '#3f5a3a'], blotch: ['#2f4a32', '#8fae6a'], road: '#8a8a5a', plaza: '#a9a690', haze: '#d8e6d4',
      leaf: '#4f7a3e', trunk: '#4f3f2f', dead: '#5a4f42', moss: '#7a9a4a', rock: '#7f8a7a', grass: '#3f6a34', water: '#3f6f6a', shroom: '#b85fd0', flower: ['#d8f07a', '#ffffff'],
      side: [['deadTree', 3], ['pool', 2], ['reeds', 2], ['tree', 1.4]], small: [['reeds', 1], ['tuft', 4], ['shrooms', 1.4]], fog: true, fx: 'fireflies'
    },
    necro: {
      name: 'Некрополь', sky: ['#2c2450', '#5a4478', '#a07a9a'], sun: '#e8f0ff', moon: true, far: '#3e3460', hills: ['#463c62', '#3a3254'],
      ground: ['#6e6a7c', '#3e3a4e'], blotch: ['#2e2a3e', '#8a86a0'], road: '#8a8498', plaza: '#9a94a8', haze: '#b8a8d0',
      dead: '#4a4252', moss: '#6a8a5a', rock: '#8e8ca0', grass: '#4a5a4a', grassDark: '#3a4a3a', fence: '#3a3448', flower: ['#c8b8ff'],
      side: [['grave', 4], ['deadTree', 2], ['pillar', 1], ['candles', 1]], small: [['bones', 1], ['tuft', 2], ['candles', 0.3]], stars: true, fx: 'wisps'
    },
    winter: {
      name: 'Вечная зима', sky: ['#8fb8e6', '#c6dcf2', '#f2f6fb'], sun: '#ffffff', far: '#b5c8e2', hills: ['#dce8f6', '#c4d4ea'],
      ground: ['#f4f8fc', '#c9d8ec'], blotch: ['#aec2de', '#ffffff'], road: '#b9cbe2', plaza: '#c8d2e0', haze: '#ffffff',
      leaf: '#3f7a6a', trunk: '#5a4232', rock: '#8a96ac', cap: '#f6fbff', grass: '#9ab0c8', crystal: '#8fe6ff', snow: true, flower: ['#ffffff'],
      side: [['pine', 4], ['rock', 1.5], ['crystal', 1]], small: [['tuft', 1], ['rock', 0.3]], clouds: true, fx: 'snow'
    },
    ash: {
      name: 'Пепельный край', sky: ['#2a1418', '#6a2a22', '#c85a2a'], sun: '#ffb070', far: '#4a2420', hills: ['#3a2224', '#2e1c1e'],
      ground: ['#6a5250', '#3a2c2c'], blotch: ['#2a1e1e', '#8a6a5a'], road: '#7a6058', plaza: '#8a7a74', haze: '#d08060',
      dead: '#2a2020', rock: '#5a4a4a', grass: '#5a4a3a', spike: '#2a2030', ember: true, flower: ['#ff9a4a'],
      side: [['deadTree', 2], ['lava', 1.5], ['spike', 2], ['rock', 1.5]], small: [['rock', 0.5], ['lava', 0.25], ['tuft', 1]], embers: true, fx: 'embers'
    },
    abyss: {
      name: 'Бездна', sky: ['#0a0618', '#24124a', '#4a2a7a'], sun: '#d8c0ff', far: '#1a1238', hills: ['#22183e', '#1a1432'],
      ground: ['#3e2e5e', '#1e1636'], blotch: ['#140e26', '#5a4a8a'], road: '#4a3e6e', plaza: '#5a5078', haze: '#8a6ad0',
      rock: '#4a4266', crystal: '#d070ff', spike: '#2a1e44', grass: '#3a3060', moss: '#5a4a8a', flower: ['#9ad8ff'],
      side: [['crystal', 2.5], ['floatRock', 2], ['pillar', 1.5], ['spike', 1]], small: [['crystal', 0.25], ['tuft', 1]], stars: true, fx: 'motes'
    }
  };
  W.biomeOrder = ['valley', 'swamp', 'necro', 'winter', 'ash', 'abyss'];

  // ширина «веера» вытоптанной земли от портала к барьеру
  const fanHW = (y) => U.lerp(22, 196, U.clamp((y - L.horizon) / (370 - L.horizon), 0, 1.3));

  // Рисует фон края в мировых координатах. rect = {x0, y0, x1, y1} — видимая область мира.
  W.paintBackground = function (c, id, rect) {
    const B = W.biomes[id] || W.biomes.valley;
    const x0 = rect.x0 - 4, x1 = rect.x1 + 4, y0 = rect.y0 - 4, y1 = rect.y1 + 4;
    const hz = L.horizon;
    const rnd = U.rng(1000 + W.biomeOrder.indexOf(id) * 77);
    // --- небо
    let g = c.createLinearGradient(0, y0, 0, hz + 6);
    g.addColorStop(0, B.sky[0]);
    g.addColorStop(0.6, B.sky[1]);
    g.addColorStop(1, B.sky[2]);
    c.fillStyle = g;
    c.fillRect(x0, y0, x1 - x0, hz + 6 - y0);
    if (B.stars) {
      const r = U.rng(5);
      for (let i = 0; i < 90; i++) {
        const x = x0 + r() * (x1 - x0), y = y0 + r() * (hz - y0) * 0.9;
        c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6).toFixed(2) + ')';
        c.beginPath();
        c.arc(x, y, 0.4 + r() * 0.9, 0, TAU);
        c.fill();
      }
    }
    // светило
    const sx = 300, sy = hz - 62;
    K.glow(c, sx, sy, 70, B.sun, 0.5);
    if (B.moon) {
      K.fill(c, K.circ(sx, sy, 14), '#f4f0ff');
      K.fill(c, K.circ(sx + 6, sy - 3, 12), B.sky[0], 1);
    } else K.fill(c, K.circ(sx, sy, 13), B.sun, 0.9);
    if (id === 'abyss') {
      // туманность
      for (let i = 0; i < 6; i++) K.soft(c, 80 + i * 50 + rnd() * 30, 30 + rnd() * 50, 60, 26, i % 2 ? '#7a3ad0' : '#2a8ad0', 0.18);
    }
    // далёкие горы
    c.beginPath();
    c.moveTo(x0, hz + 2);
    for (let x = x0, i = 0; x <= x1 + 20; x += 18, i++) {
      const h = 26 + sin(x * 0.021) * 12 + sin(x * 0.057 + 1) * 8 + (i % 2 ? 6 : -2);
      c.lineTo(x, hz - h);
    }
    c.lineTo(x1, hz + 2);
    c.closePath();
    c.fillStyle = B.far;
    c.fill();
    // снежные шапки
    if (B.snow || id === 'valley') {
      c.save();
      c.clip();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (let x = x0, i = 0; x <= x1 + 20; x += 18, i++) {
        const h = 26 + sin(x * 0.021) * 12 + sin(x * 0.057 + 1) * 8 + (i % 2 ? 6 : -2);
        if (i % 2 && h > 34) { c.beginPath(); c.moveTo(x - 6, hz - h + 7); c.lineTo(x, hz - h); c.lineTo(x + 6, hz - h + 7); c.fill(); }
      }
      c.restore();
    }
    // облака
    if (B.clouds) {
      for (let i = 0; i < 5; i++) {
        const cx = x0 + rnd() * (x1 - x0), cy = y0 + 12 + rnd() * 48, w = 26 + rnd() * 30;
        c.fillStyle = 'rgba(255,255,255,0.75)';
        c.beginPath();
        c.ellipse(cx, cy, w, w * 0.28, 0, 0, TAU);
        c.ellipse(cx - w * 0.35, cy - w * 0.16, w * 0.4, w * 0.3, 0, 0, TAU);
        c.ellipse(cx + w * 0.25, cy - w * 0.2, w * 0.45, w * 0.34, 0, 0, TAU);
        c.fill();
      }
    }
    // холмы ближнего плана
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      c.moveTo(x0, hz + 6);
      for (let x = x0; x <= x1 + 30; x += 30) c.lineTo(x, hz - 10 + k * 7 - (sin(x * 0.03 + k * 2) * 7 + 6));
      c.lineTo(x1, hz + 6);
      c.closePath();
      c.fillStyle = B.hills[k];
      c.fill();
    }
    // --- земля
    g = c.createLinearGradient(0, hz - 4, 0, max(y1, L.H));
    g.addColorStop(0, B.ground[0]);
    g.addColorStop(1, B.ground[1]);
    c.fillStyle = g;
    c.fillRect(x0, hz - 4, x1 - x0, y1 - hz + 4);
    // пятна
    for (let i = 0; i < 160; i++) {
      const y = hz + 4 + Math.pow(rnd(), 0.8) * (y1 - hz);
      const x = x0 + rnd() * (x1 - x0);
      const s = L.persp(y);
      c.fillStyle = K.rgba(rnd() < 0.55 ? B.blotch[0] : B.blotch[1], 0.16 + rnd() * 0.14);
      c.beginPath();
      c.ellipse(x, y, (12 + rnd() * 30) * s, (4 + rnd() * 8) * s, 0, 0, TAU);
      c.fill();
    }
    // дымка у горизонта
    g = c.createLinearGradient(0, hz - 8, 0, hz + 60);
    g.addColorStop(0, K.rgba(B.haze, 0.55));
    g.addColorStop(1, K.rgba(B.haze, 0));
    c.fillStyle = g;
    c.fillRect(x0, hz - 8, x1 - x0, 68);
    // вытоптанный веер от портала к барьеру
    c.save();
    if ('filter' in c) c.filter = 'blur(5px)';
    c.beginPath();
    c.moveTo(L.portal.x - 18, hz + 2);
    for (let y = hz + 2; y <= L.bar.cy; y += 12) c.lineTo(L.portal.x - fanHW(y) + sin(y * 0.05) * 6, y);
    for (let y = L.bar.cy; y >= hz + 2; y -= 12) c.lineTo(L.portal.x + fanHW(y) + sin(y * 0.045 + 2) * 6, y);
    c.closePath();
    c.fillStyle = K.rgba(B.road, 0.55);
    c.fill();
    c.restore();
    // колея и камешки на дороге
    for (let i = 0; i < 70; i++) {
      const y = hz + 10 + rnd() * (360 - hz);
      const hw = fanHW(y) * 0.85;
      const x = L.portal.x + (rnd() * 2 - 1) * hw;
      const s = L.persp(y);
      K.fill(c, K.ell(x, y, (1.4 + rnd() * 2) * s, (0.8 + rnd()) * s), K.rgba(K.dark(B.road, 0.35), 0.5));
    }
    // --- площадь внутри барьера
    const bar = L.bar;
    c.save();
    c.beginPath();
    c.ellipse(bar.cx, bar.cy, bar.rx - 4, bar.ry - 4, 0, 0, TAU);
    g = c.createLinearGradient(0, bar.cy - bar.ry, 0, bar.cy + 40);
    g.addColorStop(0, K.dark(B.plaza, 0.08));
    g.addColorStop(1, K.light(B.plaza, 0.06));
    c.fillStyle = g;
    c.fill();
    c.clip();
    // плиты: концентрические кольца
    const P = K.pal(B.plaza);
    c.strokeStyle = K.rgba(P.ol, 0.28);
    c.lineWidth = 1;
    for (let k = 1; k <= 9; k++) {
      const f = k / 9;
      c.beginPath();
      c.ellipse(bar.cx, bar.cy + 30 * (1 - f), bar.rx * f, bar.ry * f, 0, 0, TAU);
      c.stroke();
      const n = 6 + k * 3;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + ((i + (k % 2) * 0.5) / n) * Math.PI;
        const fa = (k - 1) / 9;
        c.beginPath();
        c.moveTo(bar.cx + cos(a) * bar.rx * fa, bar.cy + 30 * (1 - fa) + sin(a) * bar.ry * fa);
        c.lineTo(bar.cx + cos(a) * bar.rx * f, bar.cy + 30 * (1 - f) + sin(a) * bar.ry * f);
        c.stroke();
      }
    }
    // случайные светлые/тёмные плиты
    for (let i = 0; i < 40; i++) {
      const a = Math.PI + rnd() * Math.PI, f = 0.2 + rnd() * 0.8;
      const x = bar.cx + cos(a) * bar.rx * f, y = bar.cy + sin(a) * bar.ry * f;
      K.fill(c, K.ell(x, y, 6 * L.persp(y), 2.6 * L.persp(y)), rnd() < 0.5 ? K.rgba(P.hl, 0.4) : K.rgba(P.sh, 0.3));
    }
    // волшебный круг вокруг башни
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = 'rgba(111,242,255,0.28)';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(L.tower.x, L.tower.y - 20, 132, 74, 0, 0, TAU);
    c.stroke();
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(L.tower.x, L.tower.y - 20, 122, 67, 0, 0, TAU);
    c.stroke();
    for (let i = 0; i < 18; i++) {
      const a = Math.PI + (i / 17) * Math.PI;
      const x = L.tower.x + cos(a) * 127, y = L.tower.y - 20 + sin(a) * 70.5;
      c.beginPath();
      c.moveTo(x - 2, y - 1);
      c.lineTo(x, y + 1.6);
      c.lineTo(x + 2, y - 1);
      c.stroke();
    }
    c.restore();
    // бордюр барьера
    c.save();
    c.beginPath();
    c.ellipse(bar.cx, bar.cy, bar.rx, bar.ry, 0, 0, TAU);
    c.lineWidth = 6;
    c.strokeStyle = K.dark(B.plaza, 0.35);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = K.light(B.plaza, 0.15);
    c.stroke();
    c.restore();
    // --- декорации: крупные по бокам, мелкие повсюду вне площади
    const items = [];
    const sideList = B.side, smallList = B.small;
    const tryPlace = (list, n, big) => {
      for (let i = 0; i < n; i++) {
        const y = hz + 6 + Math.pow(rnd(), big ? 0.7 : 0.9) * (y1 - hz);
        const x = x0 + rnd() * (x1 - x0);
        const dx = abs(x - L.portal.x);
        if (L.inBar(x, y + 6)) continue;
        if (big && dx < fanHW(y) * 0.72 + 10) continue;
        if (!big && dx < fanHW(y) * 0.5 && rnd() < 0.6) continue;
        if (abs(x - L.portal.x) < 70 && y < hz + 30) continue;
        items.push({ x, y, k: U.weighted(list, rnd()), s: L.persp(y) * (big ? 0.9 + rnd() * 0.5 : 0.8 + rnd() * 0.5), seed: (rnd() * 1e9) | 0 });
      }
    };
    const area = (x1 - x0) / 400;
    tryPlace(sideList, Math.round(170 * area), true);
    tryPlace(smallList, Math.round(240 * area), false);
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      c.save();
      c.translate(it.x, it.y);
      if (it.seed & 1) c.scale(-1, 1);
      D[it.k](c, it.s, U.rng(it.seed), B);
      c.restore();
    }
    // туман на болоте
    if (B.fog) {
      for (let i = 0; i < 9; i++) K.soft(c, x0 + rnd() * (x1 - x0), hz + 30 + rnd() * 300, 90, 20, '#e8f0e0', 0.22);
    }
    // виньетка
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const rr = Math.hypot(x1 - x0, y1 - y0) * 0.62;
    g = c.createRadialGradient(cx, cy, rr * 0.55, cx, cy, rr);
    g.addColorStop(0, 'rgba(10,5,25,0)');
    g.addColorStop(1, 'rgba(10,5,25,0.38)');
    c.fillStyle = g;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
})(typeof window !== 'undefined' ? window : globalThis);
