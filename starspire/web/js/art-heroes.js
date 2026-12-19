/* Звёздный шпиль — герои. Нарисованы в три четверти, лицом вправо (к центру поля);
   герои с правой стороны поля отражаются зеркально. anims: idle (дыхание, моргание), atk (атака). */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit;
  const U = SS.util;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
  SS.art = SS.art || {};
  const H = SS.art.heroes = {};

  // двухзвенная рука/нога: где локоть, если плечо в (sx,sy), кисть в (hx,hy)
  // рука из двух сегментов с рукавом
  function arm(c, sx, sy, hx, hy, l1, l2, bend, o) {
    const e = K.ik(sx, sy, hx, hy, l1, l2, bend);
    K.part(c, K.limb(e[0], e[1], hx, hy, o.r2 || 2.1, o.r3 || 1.9), o.fore || o.skin, { so: 0.3 });
    if (o.bracer) {
      const bx = e[0] + (hx - e[0]) * 0.55, by = e[1] + (hy - e[1]) * 0.55;
      K.part(c, K.limb(e[0] + (hx - e[0]) * 0.25, e[1] + (hy - e[1]) * 0.25, bx, by, 2.5, 2.3), o.bracer, { so: 0.3 });
    }
    K.part(c, K.limb(sx, sy, e[0], e[1], o.r1 || 2.6, o.r2 || 2.2), o.upper || o.skin, { so: 0.3 });
    if (o.hand !== false) K.part(c, K.circ(hx, hy, o.hr || 2.3), o.skin, { so: 0.3 });
    return e;
  }
  H._arm = arm;
  const blinkAt = (t, a) => (t >= a && t < a + 0.085 ? 1 : 0);

  // ===========================================================================
  // Ария, звёздная лучница
  // ===========================================================================
  const AR = {
    teal: '#1b8a87', tealD: '#13615f', gold: '#f2c04e', leather: '#7a4628', leatherD: '#5a3019',
    cream: '#f6ecd6', skin: '#ffd5b8', hair: '#d3dbff', eye: '#7b4dff', bow: '#f7e6b0', string: '#c9f0ff',
    tights: '#3d3656', blush: '#ff8f9a'
  };
  H.aria = {
    box: { w: 104, h: 104, ox: 46, oy: 98 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = AR;
      const idle = anim !== 'atk';
      const br = idle ? sin(t * TAU) : sin(t * TAU) * 0.3;
      const sway = sin(t * TAU + 0.6);
      // атака: подъём лука, натяжение, выстрел
      let aim = 0, draw = 0, nock = 0;
      if (!idle) {
        aim = t < 0.25 ? U.smooth(t / 0.25) : t < 0.75 ? 1 : 1 - U.smooth((t - 0.75) / 0.25);
        draw = t < 0.18 ? 0 : t < 0.55 ? U.smooth((t - 0.18) / 0.37) : 0;
        nock = t > 0.12 && t < 0.56 ? 1 : 0;
      }
      const blink = idle ? blinkAt(t, 0.83) : 0;

      // --- плащ сзади
      const fl = sway * 1.6;
      K.part(c, K.blob([-6, -44, -12, -36, -16 - fl * 0.3, -24, -19 - fl, -11, -15 - fl, -8.5, -11.5 - fl, -10.5, -8 - fl * 0.6, -7.5, -4, -10, -2, -20, 2, -40]), C.tealD, { so: 0.18 });

      // --- волосы сзади (длинные, до пояса)
      c.save();
      c.translate(0, br * 0.3);
      const hs = sway * 1.2;
      K.part(c, K.blob([-3, -66, -11, -62, -14, -52, -15 - hs * 0.4, -40, -17 - hs, -30, -12.5 - hs, -27, -9.5 - hs * 0.8, -31, -7 - hs * 0.5, -27.5, -4, -34, 0, -44, 8, -50, 12, -60, 6, -67.5]), C.hair, { so: 0.2 });
      K.line(c, [-10, -50, -13 - hs, -36], K.pal(C.hair).sh, 0.7, { smooth: true, alpha: 0.7 });
      K.line(c, [-6, -48, -9 - hs, -33], K.pal(C.hair).sh, 0.7, { smooth: true, alpha: 0.6 });
      c.restore();

      // --- колчан за спиной
      c.save();
      c.translate(-9, -40 + br * 0.2);
      c.rotate(-0.42);
      for (let i = 0; i < 3; i++) {
        const x = -2.2 + i * 2.2;
        K.line(c, [x, -2, x - 0.3, -9], '#a8794a', 0.9);
        K.part(c, K.poly([x - 0.3, -9.5, x - 2.1, -12.8, x - 0.4, -14.8, x + 1.3, -12.6]), i === 1 ? '#ffffff' : '#7fe3da', { so: 0.25, lw: 0.6 });
      }
      K.part(c, K.rrect(-4.5, -3, 9, 20, 3.5), C.leather, {
        so: 0.25, tex(cc) {
          K.line(cc, [-4.5, 1.5, 4.5, 1.5], C.gold, 1.1);
          K.line(cc, [-4.5, 14, 4.5, 14], C.gold, 1.1);
          cc.fillStyle = C.gold;
          K.fill(cc, K.star(0, 7.5, 2.3, 1.0, 4), C.gold);
        }
      });
      c.restore();

      // --- ноги
      const legC = C.tights;
      // дальняя нога
      K.part(c, K.limb(4.5, -24, 8, -9, 3.2, 2.5), legC, { so: 0.3 });
      K.part(c, K.blob([5.4, -13, 10.6, -13, 10.4, -4, 14.8, -2.6, 15, 0.2, 5.6, 0.2, 5.2, -6]), C.leather, { so: 0.25 });
      K.part(c, K.rrect(4.8, -14.5, 6.6, 2.6, 1.2), C.gold, { so: 0.3, lw: 0.8 });
      // ближняя нога
      K.part(c, K.limb(-3, -24, -6, -9, 3.4, 2.6), legC, { so: 0.3 });
      K.part(c, K.blob([-9.2, -13, -3.4, -13, -3.2, -4, 1.4, -2.4, 1.8, 0.4, -9.6, 0.4, -9.8, -6]), C.leather, { so: 0.25 });
      K.part(c, K.rrect(-9.8, -14.5, 7.2, 2.6, 1.2), C.gold, { so: 0.3, lw: 0.8 });

      // --- торс (дышит)
      c.save();
      c.translate(0, -24);
      c.scale(1, 1 + br * 0.012);
      c.translate(0, 24);
      // юбка: подъюбник и бирюзовая юбка с золотой каймой
      K.part(c, K.blob([-9.5, -26, -11.5, -18.5, -12, -13.4, -4, -12.2, 4, -12.4, 12.5, -13.6, 11.5, -19, 8.5, -26]), C.cream, { so: 0.25 });
      K.part(c, K.blob([-8.8, -27, -11.5, -20, -12.2, -15.6, -6, -14.4, 0, -15.4, 6, -14.2, 12.6, -15.8, 11.6, -21, 8.2, -27]), C.teal, {
        so: 0.22, tex(cc) {
          K.line(cc, [-12, -16.2, -6, -15, 0, -16, 6, -14.8, 12.5, -16.4], C.gold, 1.2, { smooth: true });
          K.line(cc, [-3, -26, -4.5, -16.5], K.pal(C.teal).sh, 0.7);
          K.line(cc, [4, -26, 5, -16.5], K.pal(C.teal).sh, 0.7);
        }
      });
      // блуза (видна у ворота) и бирюзовый лиф
      K.part(c, K.blob([-7.2, -42.5, -9, -36, -8.6, -27.5, 0, -26.5, 8.2, -27.5, 9.2, -36, 7.6, -42.5, 0, -44]), C.cream, { so: 0.22 });
      K.part(c, K.blob([-7.8, -39.5, -8.8, -33, -8.4, -27, 0, -25.6, 8.2, -27, 9, -33, 8.2, -39.5, 3.4, -41, 0, -37.4, -3.4, -41]), C.teal, {
        so: 0.22, tex(cc) {
          K.line(cc, [-3.4, -41, 0, -37.4, 3.4, -41], C.gold, 1.0);
          K.line(cc, [0, -37.4, 0, -27], K.pal(C.teal).sh, 0.8);
          K.line(cc, [-5.5, -33, -6, -28], K.light(C.teal, 0.3), 0.7, { alpha: 0.7 });
        }
      });
      // пояс с сумочкой
      K.part(c, K.rrect(-9, -28.4, 18, 2.6, 1.2), C.leatherD, { so: 0.3 });
      K.part(c, K.rrect(-1.6, -28.9, 3.2, 3.4, 0.8), C.gold, { so: 0.3, lw: 0.7 });
      K.part(c, K.rrect(4.5, -27.6, 5, 5.2, 1.6), C.leather, { so: 0.3 });
      c.restore();

      // --- дальняя рука с луком
      const shF = [6.5, -39.5 + br * 0.25];
      const aimA = -0.64;
      const bh = [U.lerp(15, shF[0] + cos(aimA) * 16.5, aim), U.lerp(-29 + br * 0.2, shF[1] + sin(aimA) * 16.5, aim)];
      // лук рисуем в своей системе координат
      const bowAng = U.lerp(-0.1, aimA, aim);
      const pullX = -4.6 - draw * 11.5;
      c.save();
      c.translate(bh[0], bh[1]);
      c.rotate(bowAng);
      // тетива
      c.beginPath();
      c.moveTo(-4.8, -17.5);
      c.lineTo(nock || draw > 0 ? pullX : -4.8, 0);
      c.lineTo(-4.8, 17.5);
      c.lineWidth = 0.9;
      c.strokeStyle = C.string;
      c.stroke();
      K.glow(c, nock ? pullX : -4.8, 0, 4, '#9fe8ff', 0.25);
      // плечи лука — полумесяц
      const bow = K.path((cc) => {
        cc.moveTo(-5.2, -18.2);
        cc.quadraticCurveTo(5.2, -10, 2.2, 0);
        cc.quadraticCurveTo(5.2, 10, -5.2, 18.2);
        cc.quadraticCurveTo(0.4, 9, -0.6, 0);
        cc.quadraticCurveTo(0.4, -9, -5.2, -18.2);
        cc.closePath();
      }, [-5.2, -18.2, 5.2, 18.2]);
      K.part(c, bow, C.bow, { so: 0.3, ho: 0.12, gloss: 0.4, lw: 1.2 });
      K.part(c, K.ell(-5.2, -18.2, 1.3, 1.3), C.gold, { so: 0.3, lw: 0.6 });
      K.part(c, K.ell(-5.2, 18.2, 1.3, 1.3), C.gold, { so: 0.3, lw: 0.6 });
      K.part(c, K.star(1.5, 0, 3.4, 1.4, 4), '#bdf4ff', { so: 0.2, gloss: 0.6, lw: 0.7 });
      K.glow(c, 1.5, 0, 6.5, '#7fe3ff', 0.45);
      // стрела на тетиве
      if (nock) {
        K.line(c, [pullX, 0, pullX + 21, 0], '#b7854f', 1.1);
        K.part(c, K.poly([pullX - 0.5, 0, pullX + 3.6, -2.4, pullX + 5, 0, pullX + 3.6, 2.4]), '#7fe3da', { so: 0.25, lw: 0.6 });
        K.part(c, K.star(pullX + 22.5, 0, 3, 1.1, 4, 0), '#ffffff', { so: 0.1, lw: 0.5, olc: '#5fb7d8' });
        K.glow(c, pullX + 22.5, 0, 6, '#8fe6ff', 0.7);
      }
      c.restore();
      arm(c, shF[0], shF[1], bh[0], bh[1], 7.2, 7.2, -1, { skin: C.skin, upper: C.cream, bracer: C.leather, r1: 2.7 });

      // --- голова
      c.save();
      c.translate(0, br * 0.45);
      c.rotate(idle ? sway * 0.02 : -0.04 * aim);
      K.soft(c, 2, -42.5, 7, 2.2, '#170d2b', 0.35);
      K.part(c, K.limb(1.5, -44.5, 2.5, -41.5, 2.6, 2.6), C.skin, { so: 0.35 }); // шея
      // эльфийское ухо (сзади слева)
      K.part(c, K.blob([-6.2, -54, -14, -62.5, -9.6, -55.5, -6.4, -49.5]), C.skin, { so: 0.25 });
      K.fill(c, K.blob([-7.2, -54, -12.2, -60.4, -8.6, -54.6, -7.2, -51]), K.mix(C.skin, C.blush, 0.4));
      const face = K.blob([-8, -56, -7, -63.5, -1, -68, 6.5, -68.4, 12.8, -64, 15, -57, 14.4, -50.5, 11.5, -45.6, 7.2, -42.8, 2.5, -43.2, -3.5, -46.5, -7, -50]);
      K.part(c, face, C.skin, { so: 0.12, ho: 0.07 });
      K.soft(c, 3, -47.6, 2.8, 1.5, C.blush, 0.6);
      K.soft(c, 12.6, -47.8, 1.9, 1.3, C.blush, 0.55);
      // глаза
      const look = idle ? [0.35, -0.05] : [0.6, -0.35];
      K.eye(c, 4.4, -51.8, 3.3, 4.4, { iris: C.eye, look, lid: blink, irisR: 0.78, anime: true, wing: -1, olc: '#3b2340' });
      K.eye(c, 11.8, -51.8, 2.5, 4.2, { iris: C.eye, look, lid: blink, irisR: 0.78, anime: true, wing: 1, olc: '#3b2340' });
      // нос и рот
      K.line(c, [14.6, -51.6, 15.6, -49.4, 14.4, -49], '#d49a86', 0.7);
      if (!idle && t > 0.5 && t < 0.7) K.fill(c, K.ell(10.6, -46.6, 1.5, 1.0), '#b0434f');
      else K.line(c, [9, -46.2, 10.6, -45.5, 12.1, -46.2], '#b0434f', 0.8, { smooth: true });
      // чёлка и пряди
      K.soft(c, 6, -60.5, 9, 2.4, '#5a3a6a', 0.35);
      K.part(c, K.blob([-8, -59, -6, -66.5, 1, -70.6, 9, -70.2, 15, -65.5, 16.4, -59, 14, -62.4, 12.6, -58.6, 10, -62.6, 7.6, -59.4, 5.4, -63.2, 2.4, -59.8, 0.8, -63.4, -2.6, -59.5, -4.2, -55.5]), C.hair, { so: 0.18, ho: 0.08 });
      K.line(c, [3, -69, 6, -64], '#ffffff', 0.8, { alpha: 0.6 });
      K.line(c, [8, -69.5, 11, -65], '#ffffff', 0.7, { alpha: 0.5 });
      // заколка-полумесяц со звездой
      c.save();
      c.translate(11.5, -66.5);
      c.rotate(0.5);
      const moon = K.path((cc) => {
        cc.moveTo(0, -3.6);
        cc.arc(0, 0, 3.6, -Math.PI / 2, Math.PI / 2);
        cc.arc(-1.2, 0, 3.1, Math.PI / 2, -Math.PI / 2, true);
        cc.closePath();
      }, [-3.6, -3.6, 3.6, 3.6]);
      K.part(c, moon, C.gold, { so: 0.3, gloss: 0.5, lw: 0.6 });
      c.restore();
      K.part(c, K.star(15.2, -64.2, 2.1, 0.9, 4), '#ffffff', { so: 0.1, lw: 0.5, olc: '#7f9fd0' });
      // прядь у лица
      K.part(c, K.blob([-6.5, -60, -3.2, -58, -2.6, -50, -4, -43.5, -6.2, -41.5 + sway * 0.4, -8.2, -47, -8.4, -55]), C.hair, { so: 0.25, ho: 0.1 });
      c.restore();
      c.restore();

      // --- звёздная застёжка у ворота
      K.part(c, K.star(0.2, -40.6 + br * 0.25, 2.5, 1.05, 5), C.gold, { so: 0.25, gloss: 0.6, lw: 0.6 });

      // --- ближняя рука (тянет тетиву)
      const shN = [-7, -39 + br * 0.25];
      let hn;
      if (nock || draw > 0) {
        const px = bh[0] + cos(bowAng) * pullX, py = bh[1] + sin(bowAng) * pullX;
        hn = [px, py];
      } else if (!idle && t >= 0.55 && t < 0.75) {
        hn = [shN[0] - 3, shN[1] + 2];
      } else hn = [-11 + sway * 0.3, -25];
      arm(c, shN[0], shN[1], hn[0], hn[1], 7.4, 7.2, 1, { skin: C.skin, upper: C.cream, r1: 2.8 });
      if (!idle && t >= 0.55 && t < 0.68) K.glow(c, bh[0] + 14, bh[1] - 10, 10, '#bff4ff', 0.6);
    }
  };

  // ===========================================================================
  // Бром, гном-канонир
  // ===========================================================================
  const BR = {
    shirt: '#c43d2e', apron: '#8a5a35', pants: '#4b4f6b', boot: '#5a3a24', belt: '#3b2416', gold: '#f0b94a',
    helm: '#c9a34a', iron: '#7d8691', beard: '#e07a2e', skin: '#f2b38a', nose: '#e8776a', brass: '#d9a640',
    band: '#4b4f5a', wood: '#7a4a28', lens: '#6fe0e0'
  };
  H.brom = {
    box: { w: 112, h: 100, ox: 46, oy: 94 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = BR;
      const idle = anim !== 'atk';
      const br = sin(t * TAU) * (idle ? 1 : 0.3);
      const rec = idle ? 0 : t < 0.22 ? -U.smooth(t / 0.22) * 0.3 : t < 0.32 ? 1 : 1 - U.smooth((t - 0.32) / 0.6);
      const kick = max(0, rec);
      const blink = idle ? blinkAt(t, 0.8) : 0;

      // ноги и сапоги
      for (const x of [-7, 7]) {
        K.part(c, K.limb(x * 0.7, -16, x, -6, 4.2, 3.8), C.pants, { so: 0.3 });
        K.part(c, K.blob([x - 5.5, -8, x + 4.5, -8, x + 5, -3.5, x + 9.5, -2.6, x + 9.6, 0.4, x - 6, 0.4, x - 6.4, -4]), C.boot, { so: 0.3 });
        K.part(c, K.ell(x + 7.2, -1.6, 2.6, 1.9), C.iron, { so: 0.3, gloss: 0.5, lw: 0.8 });
        K.part(c, K.rrect(x - 6, -9.4, 11, 2.6, 1.1), K.dark(C.boot, 0.15), { so: 0.3 });
      }

      c.save();
      c.translate(0, -kick * 1.2);
      c.translate(0, -14);
      c.scale(1, 1 + br * 0.015);
      c.translate(0, 14);
      // бомбы на поясе (сзади)
      K.part(c, K.circ(-12.5, -17, 3.6), '#2e2f3e', { so: 0.3, gloss: 0.55 });
      K.line(c, [-12.5, -20.5, -11.5, -23.2, -10, -23.8], '#d8c39a', 0.8, { smooth: true });
      K.glow(c, -10, -23.8, 2.5, '#ffb347', 0.8);
      // торс-бочонок
      K.part(c, K.blob([-12, -33, -14, -24, -12.5, -13, 0, -11, 12.5, -13, 14, -24, 12, -33, 0, -36]), C.shirt, { so: 0.22 });
      K.part(c, K.blob([-8.5, -27, -9.5, -12.4, 0, -10.6, 9.5, -12.4, 8.5, -27, 0, -28.5]), C.apron, {
        so: 0.22, tex(cc) { K.line(cc, [-6, -24, -6.5, -14], K.pal(C.apron).sh, 0.7); K.line(cc, [5, -24, 5.5, -14], K.pal(C.apron).sh, 0.7); }
      });
      K.part(c, K.rrect(-13.5, -16.6, 27, 4, 1.6), C.belt, { so: 0.3 });
      K.part(c, K.rrect(-3.5, -17.6, 7, 6, 1.4), C.gold, { so: 0.3, gloss: 0.6, lw: 1 });
      K.fill(c, K.rrect(-1.8, -16, 3.6, 2.8, 0.6), K.dark(C.gold, 0.45));
      K.part(c, K.circ(9.5, -11.5, 3.2), '#2e2f3e', { so: 0.3, gloss: 0.55 });
      c.restore();

      // голова
      c.save();
      c.translate(-kick * 0.8, br * 0.5 - kick * 1.5);
      c.rotate(-kick * 0.05);
      const face = K.blob([-8, -44, -7, -51, 0, -54, 8, -52, 12, -46, 12.5, -40, 9, -35, 2, -34, -6, -37]);
      K.part(c, face, C.skin, { so: 0.15 });
      // глаза-бусинки и брови
      if (blink || (!idle && t > 0.22 && t < 0.36)) {
        K.line(c, [2, -44.5, 4.6, -44, 6, -44.6], '#2b1a12', 1.1, { smooth: true });
        K.line(c, [8.8, -44.5, 10.6, -44, 11.6, -44.6], '#2b1a12', 1.1, { smooth: true });
      } else {
        K.part(c, K.ell(4.2, -44.4, 1.6, 2.0), '#2b1a12', { so: 0, ho: 0, ol: false });
        K.part(c, K.ell(10.4, -44.4, 1.3, 1.9), '#2b1a12', { so: 0, ho: 0, ol: false });
        K.fill(c, K.circ(3.6, -45.2, 0.6), '#ffffff');
        K.fill(c, K.circ(9.9, -45.2, 0.5), '#ffffff');
      }
      K.part(c, K.blob([-0.5, -47.4, 3, -49.6, 7.2, -48.4, 6.5, -46.6, 2.6, -47, 0, -45.8]), K.light(C.beard, 0.1), { so: 0.25, lw: 0.9 });
      K.part(c, K.blob([8.4, -48.2, 11.2, -49.4, 13.4, -47.4, 12.6, -46.2, 10.4, -46.8, 8.6, -46.4]), K.light(C.beard, 0.1), { so: 0.25, lw: 0.9 });
      // борода с косами
      const bs = idle ? sin(t * TAU + 0.8) * 0.8 : -kick;
      K.part(c, K.blob([-6.5, -40, -8, -32, -6, -24, -1, -18.5 + bs * 0.3, 4, -21, 8, -18 + bs * 0.4, 12, -25, 13.4, -33, 12.6, -40, 9, -38.4, 6, -37.4, 2, -38, -2, -39.6]), C.beard, {
        so: 0.2, tex(cc) {
          K.line(cc, [0, -34, 0.5, -24], K.pal(C.beard).sh, 0.8, { smooth: true });
          K.line(cc, [5, -33, 5.6, -22], K.pal(C.beard).sh, 0.8);
          K.line(cc, [9.5, -33, 10, -25], K.pal(C.beard).sh, 0.8);
          K.line(cc, [2.5, -31, 3, -26], K.light(C.beard, 0.35), 0.7);
        }
      });
      for (const [bx, by] of [[0.5, -19], [7.8, -18.2]]) {
        for (let i = 0; i < 3; i++) K.part(c, K.ell(bx + bs * 0.2 * i, by + i * 2.6, 1.9 - i * 0.15, 1.6), C.beard, { so: 0.25, lw: 0.9 });
        K.part(c, K.rrect(bx - 2 + bs * 0.4, by + 6.8, 4, 2, 0.8), C.gold, { so: 0.3, lw: 0.7 });
      }
      // усы и нос
      K.part(c, K.blob([2, -38.8, 6, -40.6, 10, -40.4, 14, -38.2, 15.8, -36, 13.2, -36.8, 10, -38, 6.4, -37.8, 3, -36.2]), K.light(C.beard, 0.08), { so: 0.25, lw: 1 });
      K.part(c, K.circ(10.8, -40.6, 2.9), C.nose, { so: 0.25, gloss: 0.6, lw: 1 });
      // шлем с очками
      K.part(c, K.blob([-9, -48, -8.6, -54, -3, -58.6, 5, -59, 11, -56, 13.6, -50, 12.6, -47.6, 2, -49.4, -6, -48.2]), C.helm, {
        so: 0.22, gloss: 0.4, tex(cc) {
          K.line(cc, [2, -59, 3, -49.5], K.dark(C.helm, 0.3), 1);
          for (const [rx, ry] of [[-5, -52], [8, -54.5], [11, -51]]) K.fill(cc, K.circ(rx, ry, 0.7), K.light(C.helm, 0.5));
        }
      });
      K.part(c, K.rrect(-9.6, -49.8, 23.6, 3, 1.4), C.iron, { so: 0.3 });
      K.part(c, K.circ(3.2, -53.4, 3.2), C.brass, { so: 0.3, lw: 1 });
      K.part(c, K.circ(3.2, -53.4, 2.0), C.lens, { so: 0.2, gloss: 0.8, lw: 0.7 });
      K.part(c, K.circ(9.6, -53.8, 2.8), C.brass, { so: 0.3, lw: 1 });
      K.part(c, K.circ(9.6, -53.8, 1.7), C.lens, { so: 0.2, gloss: 0.8, lw: 0.7 });
      c.restore();

      // пушка на плече
      const ca = -0.5 - kick * 0.12;
      c.save();
      c.translate(6 - kick * 3.2, -24 - kick * 0.8 + br * 0.4);
      c.rotate(ca);
      K.part(c, K.blob([-15, -2.2, -6, -3.4, -6, 3.6, -15, 4.6, -17.5, 1.2]), C.wood, { so: 0.28 });
      K.part(c, K.rrect(-7, -4.6, 24, 9.2, 4), C.brass, {
        so: 0.3, gloss: 0.45, tex(cc) {
          for (const x of [-3, 6, 13]) K.part(cc, K.rrect(x, -5, 2.4, 10, 1), C.band, { so: 0.3, lw: 0.7 });
        }
      });
      K.part(c, K.blob([16, -5.6, 22.5, -7, 23.5, 0, 22.5, 7, 16, 5.6]), C.brass, { so: 0.3, gloss: 0.4 });
      K.part(c, K.ell(23, 0, 1.8, 5.2), '#2a2220', { so: 0, ho: 0, lw: 1 });
      K.part(c, K.circ(5, -6.6, 1.6), C.band, { so: 0.3, lw: 0.6 }); // фитиль
      if (!idle && t > 0.2 && t < 0.42) {
        const f = 1 - abs(t - 0.28) * 5;
        K.glow(c, 27, 0, 18 * f + 6, '#ffb347', 0.9);
        K.part(c, K.star(28, 0, 10 * f + 4, 4 * f + 2, 7, t * 9), '#fff3a0', { so: 0, ho: 0, lw: 0.8, olc: '#ff8a2a' });
      }
      if (!idle && t >= 0.38) {
        const p = (t - 0.38) / 0.62;
        for (let i = 0; i < 3; i++) {
          K.part(c, K.circ(26 + p * (8 + i * 5), -p * (4 + i * 3), 3 + p * 4 + i), '#d9d3cc', { so: 0.25, ho: 0.12, alpha: 0.75 * (1 - p), lw: 0.8 });
        }
      }
      c.restore();
      // руки на пушке
      const gx = 6 - kick * 3.2, gy = -24 - kick * 0.8 + br * 0.4;
      const hp1 = [gx + cos(ca) * 3 - sin(ca) * 5, gy + sin(ca) * 3 + cos(ca) * 5];
      const hp2 = [gx + cos(ca) * 12 - sin(ca) * 5, gy + sin(ca) * 12 + cos(ca) * 5];
      arm(c, -9, -30, hp1[0], hp1[1], 7, 7, 1, { skin: C.skin, upper: C.shirt, fore: C.shirt, r1: 3.4, r2: 3, r3: 2.8, hr: 3 });
      arm(c, 10, -30, hp2[0], hp2[1], 6.5, 6.5, -1, { skin: C.skin, upper: C.shirt, fore: C.shirt, r1: 3.4, r2: 3, r3: 2.8, hr: 3 });
    }
  };

  // ===========================================================================
  // Мирэль, ледяная чародейка
  // ===========================================================================
  const MI = {
    gownT: '#eef7ff', gownB: '#8fc2ff', trim: '#3e6fd8', bodice: '#3a64c9', silver: '#dfe8f2', skin: '#ffe6dc',
    hair: '#f2f7ff', eye: '#38bdf8', ice: '#bff0ff', blush: '#ff9fb4'
  };
  H.mirel = {
    box: { w: 100, h: 112, ox: 44, oy: 104 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = MI;
      const idle = anim !== 'atk';
      const br = sin(t * TAU);
      const sway = sin(t * TAU + 0.7);
      const cast = idle ? 0 : t < 0.35 ? U.smooth(t / 0.35) : t < 0.6 ? 1 : 1 - U.smooth((t - 0.6) / 0.4);
      const blink = idle ? blinkAt(t, 0.75) : 0;

      // волосы сзади
      K.part(c, K.blob([-1, -66, -10, -60, -12.5, -46, -13.5 - sway, -32, -11 - sway, -26, -7, -29, -3, -26.5, 0, -40, 9, -50, 9, -64]), C.hair, { so: 0.22 });
      // платье-колокол
      const hem = sway * 1.4;
      K.part(c, K.blob([-7, -34, -11, -22, -15 - hem * 0.3, -8, -17 - hem, -1, -10, 0.6, -2, -0.6, 6, 0.6, 15 - hem * 0.6, -0.8, 14.5 - hem * 0.2, -8, 11, -22, 7.5, -34]), C.gownT, {
        grad: [C.gownT, C.gownB], so: 0.2, tex(cc) {
          K.line(cc, [-17 - hem, -1.6, -10, 0, -2, -1.2, 6, 0, 15 - hem * 0.6, -1.4], C.trim, 2.2, { smooth: true });
          for (let i = 0; i < 5; i++) {
            const x = -12 + i * 6 - hem * (1 - i / 5), y = -5;
            K.line(cc, [x - 1.6, y, x + 1.6, y], '#ffffff', 0.6);
            K.line(cc, [x - 0.8, y - 1.4, x + 0.8, y + 1.4], '#ffffff', 0.6);
            K.line(cc, [x + 0.8, y - 1.4, x - 0.8, y + 1.4], '#ffffff', 0.6);
          }
          K.line(cc, [-4, -30, -7, -6], K.pal(C.gownB).sh, 0.7, { alpha: 0.5 });
          K.line(cc, [4, -30, 6, -6], K.pal(C.gownB).sh, 0.7, { alpha: 0.5 });
        }
      });
      // лиф
      c.save();
      c.translate(0, br * 0.3);
      K.part(c, K.blob([-6.6, -45, -7.8, -38, -7, -31, 0, -29.5, 7, -31, 8, -38, 7, -45, 0, -46.5]), C.bodice, {
        so: 0.22, tex(cc) {
          K.line(cc, [-7, -32, 0, -30.4, 7, -32], C.silver, 1.2, { smooth: true });
          K.fill(cc, K.poly([0, -39, 1.6, -36, 0, -33, -1.6, -36]), C.ice);
        }
      });
      // воротник из инея
      K.part(c, K.poly([-8, -45, -10.5, -51, -6.2, -47.4, -4.8, -52.6, -2.6, -47.8, 0, -52.8, 2.6, -47.8, 4.8, -52.6, 6.2, -47.4, 10.5, -51, 8, -45, 0, -43.4]), C.ice, { so: 0.25, ho: 0.15, alpha: 0.95, lw: 1 });
      c.restore();

      // ближняя рука: жест колдовства
      const hn = [U.lerp(-9, 1, cast), U.lerp(-27, -40, cast)];
      const sleeve = (sx, sy, ex, ey) => K.part(c, K.blob([sx - 3, sy - 1, ex - 4.6, ey + 1, ex - 1, ey + 4.4, ex + 3.4, ey + 2.6, sx + 3, sy + 2]), C.gownT, { grad: [C.gownT, C.gownB], so: 0.25, alpha: 0.95 });
      const en = K.ik(-6.5, -43, hn[0], hn[1], 7, 7, 1);
      sleeve(-6.5, -43, en[0], en[1]);
      K.part(c, K.limb(en[0], en[1], hn[0], hn[1], 1.8, 1.6), C.skin, { so: 0.3 });
      K.part(c, K.circ(hn[0], hn[1], 2.1), C.skin, { so: 0.3 });
      if (cast > 0.3) K.glow(c, hn[0] + 3, hn[1] - 1, 9 * cast, '#9be7ff', 0.7);

      // голова
      c.save();
      c.translate(0, br * 0.4);
      K.soft(c, 2, -45.2, 6.5, 2, '#170d2b', 0.3);
      K.part(c, K.limb(1.5, -47, 2.2, -44, 2.4, 2.4), C.skin, { so: 0.35 });
      const face = K.blob([-7.5, -57, -6.5, -64, -0.5, -68.4, 6.5, -68.6, 12.4, -64.4, 14.4, -57.6, 13.8, -51.5, 11, -46.8, 6.8, -44.2, 2.2, -44.6, -3.4, -47.6, -6.6, -51.4]);
      K.part(c, face, C.skin, { so: 0.12, ho: 0.07 });
      K.soft(c, 3, -48.8, 2.6, 1.4, C.blush, 0.45);
      K.soft(c, 12, -49, 1.8, 1.2, C.blush, 0.4);
      const look = idle ? [0.3, 0] : [0.7, -0.2];
      K.eye(c, 4.2, -53.4, 3.1, 4.1, { iris: C.eye, look, lid: blink ? 1 : 0.18, lidc: C.skin, irisR: 0.78, anime: true, wing: -1, olc: '#2c3a63' });
      K.eye(c, 11.4, -53.4, 2.3, 3.9, { iris: C.eye, look, lid: blink ? 1 : 0.18, lidc: C.skin, irisR: 0.78, anime: true, wing: 1, olc: '#2c3a63' });
      K.line(c, [14, -51.8, 14.9, -49.8, 13.9, -49.4], '#d9a7a0', 0.7);
      K.line(c, [8.8, -47.2, 10.4, -46.8, 11.8, -47.4], '#c0596e', 0.8, { smooth: true });
      // волосы спереди: ровная чёлка и прядь
      K.soft(c, 5, -60.5, 9, 2.2, '#3a4a8a', 0.3);
      K.part(c, K.blob([-7.6, -59, -5.6, -66.8, 1, -70.8, 9, -70.6, 14.6, -66, 15.6, -58.6, 13.2, -60.4, 9, -60.6, 5, -59.8, 1, -60.6, -3.4, -58.4, -5, -53.5]), C.hair, { so: 0.18, ho: 0.08 });
      K.part(c, K.blob([-6.2, -60, -3.2, -58.6, -2.8, -50, -3.8, -40, -6.2, -38 + sway * 0.4, -8, -46, -8.4, -55]), C.hair, { so: 0.25, ho: 0.1 });
      // ледяная корона
      const spikes = [[-3, -68.6, 0.2, 6.5], [1.8, -70.4, 0.05, 9.5], [7, -70.6, -0.05, 12], [11.6, -69, -0.2, 8.5], [14.6, -66.4, -0.45, 5.5]];
      for (const [x, y, r, h] of spikes) {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        K.part(c, K.poly([0, -h, 1.9, -h * 0.35, 0, 0.6, -1.9, -h * 0.35]), C.ice, { so: 0.3, ho: 0.2, hlc: '#ffffff', alpha: 0.95, lw: 0.9, olc: '#3c78b8' });
        c.restore();
      }
      K.glow(c, 7, -76, 10, '#bff0ff', 0.35);
      c.restore();

      // посох в дальней руке
      const sa = U.lerp(-0.08, 0.38, cast);
      const hx = 15, hy = -30 + br * 0.3;
      c.save();
      c.translate(hx, hy);
      c.rotate(sa);
      K.part(c, K.rrect(-1.3, -40, 2.6, 66, 1.3), C.silver, {
        so: 0.3, tex(cc) {
          for (const y of [-6, 4, -30]) K.part(cc, K.rrect(-1.6, y, 3.2, 3, 1), C.trim, { so: 0.3, lw: 0.6 });
        }
      });
      // навершие-полумесяц
      const crest = K.path((cc) => {
        cc.moveTo(-1.2, -39);
        cc.quadraticCurveTo(-9, -44, -6, -54);
        cc.quadraticCurveTo(-5.4, -47, 0, -44.5);
        cc.quadraticCurveTo(5.4, -47, 6, -54);
        cc.quadraticCurveTo(9, -44, 1.2, -39);
        cc.closePath();
      }, [-9, -54, 9, -39]);
      K.part(c, crest, C.silver, { so: 0.3, gloss: 0.5, lw: 1.1 });
      const fy = -52 + sin(t * TAU * (idle ? 1 : 2)) * 1.2;
      K.glow(c, 0, fy, 13 + cast * 8, '#7fdcff', 0.55 + cast * 0.3);
      c.save();
      c.translate(0, fy);
      c.rotate(t * TAU * (idle ? 0.25 : 0.5));
      K.part(c, K.poly([0, -7.5, 4.2, 0, 0, 7.5, -4.2, 0]), C.ice, { so: 0.35, ho: 0.18, hlc: '#ffffff', gloss: 0.7, lw: 1, olc: '#3c78b8' });
      c.restore();
      c.restore();
      arm(c, 6.5, -43 + br * 0.3, hx + sin(sa) * 1, hy - 1, 7, 7, -1, { skin: C.skin, upper: C.gownT, fore: C.skin, r1: 3, r2: 1.9 });
      // снежинки вокруг
      for (let i = 0; i < 4; i++) {
        const a = t * TAU + i * 1.6;
        const x = 6 + cos(a) * (18 + i * 3), y = -40 + sin(a * 1.3) * 16 - i * 4;
        K.glow(c, x, y, 2.6, '#dff8ff', 0.7);
      }
    }
  };

  // ===========================================================================
  // Сэр Кайден, паладин рассвета
  // ===========================================================================
  const KA = {
    steel: '#c9d3df', steelD: '#9aa6b6', gold: '#e8b84a', tabard: '#2f5fb3', cape: '#b8323a', plume: '#e2433f',
    skin: '#f3c3a0', hair: '#f2c75a', eye: '#2f7be0', shield: '#eef1f6', leather: '#6a4428'
  };
  function sun(c, x, y, r, col) {
    K.part(c, K.star(x, y, r, r * 0.55, 8, 0.2), col, { so: 0.25, gloss: 0.4, lw: 0.8 });
    K.part(c, K.circ(x, y, r * 0.45), K.light(col, 0.2), { so: 0.25, lw: 0.7 });
  }
  H.kaiden = {
    box: { w: 112, h: 112, ox: 48, oy: 104 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = KA;
      const idle = anim !== 'atk';
      const br = sin(t * TAU);
      const sway = sin(t * TAU + 0.5);
      const A = idle ? 0 : K.atk(t, 0.4, 0.62); // −1 замах, 1 удар
      const blink = idle ? blinkAt(t, 0.7) : 0;

      // плащ сзади
      K.part(c, K.blob([-8, -44, -14, -30, -17 - sway, -12, -19 - sway * 1.4, -2, -12, -4, -6, -1.5, -2, -10, 4, -38]), C.cape, { so: 0.18 });
      // ноги в латах
      for (const [x, d] of [[5, 1], [-5, -1]]) {
        K.part(c, K.limb(x * 0.6, -24, x + d * 1.4, -8, 3.6, 3.2), C.steelD, { so: 0.3 });
        K.part(c, K.ell(x + d * 1.2, -12.5, 3.2, 2.6), C.steel, { so: 0.3, gloss: 0.4 });
        K.part(c, K.blob([x - 4, -8.4, x + 3.4, -8.4, x + 4, -3.4, x + 8.4, -2.2, x + 8.6, 0.4, x - 4.4, 0.4, x - 4.8, -4.2]), C.steel, { so: 0.3, gloss: 0.4 });
      }
      c.save();
      c.translate(0, br * 0.3 + (A > 0 ? A * 1.2 : 0));
      // табард и латы
      K.part(c, K.blob([-9.5, -45, -11, -36, -10, -24, 0, -22.5, 10, -24, 11, -36, 9.5, -45, 0, -47]), C.steel, { so: 0.22, gloss: 0.35 });
      K.part(c, K.blob([-6.5, -42, -7, -28, -8.5, -13, -1, -11.5 + sway * 0.4, 0, -14, 1, -11.5, 8.5, -13, 7, -28, 6.5, -42, 0, -43.5]), C.tabard, {
        so: 0.22, tex(cc) {
          K.line(cc, [-8.5, -13.4, -1, -12, 0, -14.4, 1, -12, 8.5, -13.4], C.gold, 1.1);
          sun(cc, 0, -31.5, 4.6, C.gold);
        }
      });
      K.part(c, K.rrect(-10.4, -25.6, 20.8, 3.2, 1.4), C.leather, { so: 0.3 });
      K.part(c, K.rrect(-2.2, -26.4, 4.4, 4.8, 1), C.gold, { so: 0.3, gloss: 0.5, lw: 0.8 });
      c.restore();

      // голова в открытом шлеме
      c.save();
      c.translate(0, br * 0.45 + (A > 0 ? A * 1.5 : A * -0.5));
      c.rotate(A * 0.04);
      K.soft(c, 2, -46, 7, 2, '#170d2b', 0.35);
      const face = K.blob([-6.5, -55, -5.8, -61, 0, -64.6, 7, -64.4, 12, -60, 13.6, -54.5, 12.8, -49.4, 10, -45.6, 6, -44, 1.6, -44.6, -3, -47.6, -5.8, -51]);
      K.part(c, face, C.skin, { so: 0.13, ho: 0.07 });
      const look = idle ? [0.3, 0] : [0.6, -0.2];
      K.eye(c, 4, -53, 2.8, 3.6, { iris: C.eye, look, lid: blink ? 1 : 0.1, lidc: C.skin, irisR: 0.74, anime: true, wing: -1, olc: '#2c2033' });
      K.eye(c, 10.8, -53, 2.1, 3.4, { iris: C.eye, look, lid: blink ? 1 : 0.1, lidc: C.skin, irisR: 0.74, anime: true, wing: 1, olc: '#2c2033' });
      K.line(c, [1.4, -58.2, 4, -58.8, 6.6, -58], '#8a5a2a', 1.1, { smooth: true });
      K.line(c, [9.2, -58, 11, -58.6, 12.6, -58], '#8a5a2a', 1.1, { smooth: true });
      K.line(c, [13.2, -51.6, 14.2, -49.4, 13.2, -49], '#c48a70', 0.7);
      if (A > 0.3) K.fill(c, K.ell(10.2, -46.8, 1.8, 1.2), '#8c2b35');
      else K.line(c, [8.6, -47, 10.2, -46.4, 11.8, -47.2], '#8c2b35', 0.8, { smooth: true });
      // светлая чёлка из-под шлема
      K.part(c, K.blob([-1, -60, 3, -61.8, 7, -60.4, 10.4, -61.8, 13, -59.6, 12.8, -62.6, 6, -65, -1, -63.6]), C.hair, { so: 0.2, lw: 1.1 });
      // шлем
      const helm = K.path((cc) => {
        cc.moveTo(-8, -50);
        cc.quadraticCurveTo(-9.5, -62, -2, -67.5);
        cc.quadraticCurveTo(6, -71.5, 12.5, -66.4);
        cc.quadraticCurveTo(16, -62.4, 15.2, -60.2);
        cc.lineTo(13, -60.8);
        cc.quadraticCurveTo(6, -63.4, -1.4, -61);
        cc.quadraticCurveTo(-3.4, -55, -3, -47.4);
        cc.quadraticCurveTo(-6, -47.2, -8, -50);
        cc.closePath();
      }, [-9.5, -71.5, 16, -47.2]);
      K.part(c, helm, C.steel, { so: 0.22, gloss: 0.45, tex(cc) { K.line(cc, [-1.6, -61, 6, -63.6, 13, -61], C.gold, 1.2, { smooth: true }); K.line(cc, [2, -69.6, 2.8, -63.4], C.gold, 1.2); } });
      // плюмаж
      const pl = sway * 1.4 - A * 1.5;
      K.part(c, K.blob([2, -69.6, -4, -75, -12 - pl, -76, -19 - pl, -71.5, -14 - pl, -70.6, -9, -68.6, -3.6, -66.4]), C.plume, { so: 0.22, lw: 1.2 });
      c.restore();

      // меч в дальней руке
      const swA = idle ? -1.25 + sway * 0.03 : A < 0 ? U.lerp(-1.25, -2.5, -A) : U.lerp(-1.25, 0.55, A);
      const sh = [8.5, -42.5 + br * 0.3];
      const hp = [sh[0] + 4 + cos(swA + 1.2) * 4, sh[1] + 9 + sin(swA + 1.2) * 3 - (A < 0 ? -A * 6 : 0)];
      c.save();
      c.translate(hp[0], hp[1]);
      c.rotate(swA);
      K.part(c, K.rrect(-3.6, -1.6, 4.4, 3.2, 1.4), C.leather, { so: 0.3 });
      K.part(c, K.circ(-4.4, 0, 1.9), C.gold, { so: 0.3, gloss: 0.5, lw: 0.8 });
      K.part(c, K.rrect(0.8, -5, 2.6, 10, 1.2), C.gold, { so: 0.3, gloss: 0.5 });
      const blade = K.poly([3.4, -2.3, 26, -1.8, 30, 0, 26, 1.8, 3.4, 2.3]);
      K.part(c, blade, C.steel, { so: 0.3, ho: 0.16, hlc: '#ffffff', gloss: 0.4, tex(cc) { K.line(cc, [4, 0, 27, 0], '#8e9aad', 0.6); } });
      if (!idle && A > -0.2) K.glow(c, 18, 0, 16, '#ffe08a', 0.45 * (1 - abs(A - 0.6)));
      c.restore();
      arm(c, sh[0], sh[1], hp[0], hp[1], 7, 7, -1, { skin: C.steelD, upper: C.steel, fore: C.steel, r1: 3.6, r2: 3, r3: 2.8, hr: 2.8 });
      if (!idle && A > 0.15 && t < 0.8) K.swoosh(c, sh[0] + 3, sh[1] + 8, 24, -2.3, 0.6, 4, '#ffe28a', 0.9 * (1 - (t - 0.4) * 2));

      // щит на ближней руке
      c.save();
      c.translate(-6 + (A > 0 ? A * 2 : 0), -31 + br * 0.3);
      c.rotate(-0.06 + A * 0.05);
      const shield = K.path((cc) => {
        cc.moveTo(-9, -12);
        cc.quadraticCurveTo(0, -15.5, 9, -12);
        cc.quadraticCurveTo(9.6, 4, 0, 15);
        cc.quadraticCurveTo(-9.6, 4, -9, -12);
        cc.closePath();
      }, [-9.6, -15.5, 9.6, 15]);
      K.part(c, shield, C.gold, { so: 0.25, gloss: 0.35, lw: 1.5 });
      const inner = K.path((cc) => {
        cc.moveTo(-6.8, -10.2);
        cc.quadraticCurveTo(0, -13, 6.8, -10.2);
        cc.quadraticCurveTo(7.2, 2.6, 0, 11.6);
        cc.quadraticCurveTo(-7.2, 2.6, -6.8, -10.2);
        cc.closePath();
      }, [-7.2, -13, 7.2, 11.6]);
      K.part(c, inner, C.shield, { so: 0.25, gloss: 0.4, lw: 0.9 });
      sun(c, 0, -1.5, 5.2, C.gold);
      c.restore();
    }
  };

  // ===========================================================================
  // Зефира, заклинательница бурь
  // ===========================================================================
  const ZE = {
    skin: '#8d5a3b', hair: '#9b6bff', streak: '#efe6ff', robe: '#34338a', robeD: '#26246a', gold: '#f3c552',
    eye: '#ffd23f', bolt: '#fff7a8', sash: '#e9488f'
  };
  function bolt(c, x1, y1, x2, y2, seed, w, col) {
    const r = U.rng(seed);
    const pts = [x1, y1];
    const n = 6;
    for (let i = 1; i < n; i++) {
      const f = i / n;
      pts.push(x1 + (x2 - x1) * f + (r() - 0.5) * 6, y1 + (y2 - y1) * f + (r() - 0.5) * 6);
    }
    pts.push(x2, y2);
    K.line(c, pts, K.rgba(col || '#9fd8ff', 0.5), w * 2.6);
    K.line(c, pts, '#ffffff', w);
  }
  SS.art.bolt = bolt;
  H.zephyra = {
    box: { w: 108, h: 116, ox: 46, oy: 104 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = ZE;
      const idle = anim !== 'atk';
      const hov = -6 + sin(t * TAU) * 1.8;
      const wave = sin(t * TAU + 0.4);
      const cast = idle ? 0 : t < 0.3 ? U.smooth(t / 0.3) : t < 0.6 ? 1 : 1 - U.smooth((t - 0.6) / 0.4);
      const blink = idle ? blinkAt(t, 0.66) : 0;
      c.save();
      c.translate(0, hov);
      // волосы-облако сзади (развеваются вверх)
      K.part(c, K.blob([-4, -64, -14, -68 - wave, -19, -60, -18 - wave, -50, -14, -42, -8, -44, -4, -38, 2, -46, 10, -56, 12, -66, 6, -74 + wave, -2, -73]), C.hair, {
        so: 0.2, tex(cc) {
          K.line(cc, [-12, -64, -15, -54, -12, -46], C.streak, 1.2, { smooth: true, alpha: 0.8 });
          K.line(cc, [-6, -70, -10, -62], K.pal(C.hair).sh, 0.8, { alpha: 0.7 });
        }
      });
      // юбка с рваным краем
      K.part(c, K.blob([-7, -32, -11, -22, -15 - wave, -10, -13 - wave, -4, -9, -7, -6, -1, -2, -6, 2, 0, 6, -5, 10, -1.6, 12 - wave * 0.6, -8, 12, -20, 8, -32]), C.robe, {
        so: 0.2, tex(cc) {
          for (const [x, y, s2] of [[-6, -17, 1], [5, -13, 0.85], [-1, -9, 0.7]]) {
            K.fill(cc, K.poly([x + 1.2 * s2, y - 3 * s2, x - 1.4 * s2, y + 0.4 * s2, x + 0.2 * s2, y + 0.4 * s2, x - 1 * s2, y + 3.4 * s2, x + 1.8 * s2, y - 0.6 * s2, x + 0.2 * s2, y - 0.6 * s2]), C.gold);
          }
          K.line(cc, [-13, -6, -9, -8, -6, -3, -2, -7, 2, -2, 6, -6, 10, -3], K.light(C.robe, 0.25), 0.8, { alpha: 0.7 });
        }
      });
      // ступни
      K.part(c, K.ell(-3, 0.6, 2.4, 1.4), C.skin, { so: 0.3, lw: 1 });
      K.part(c, K.ell(4.4, -0.2, 2.4, 1.4), C.skin, { so: 0.3, lw: 1 });
      // торс
      K.part(c, K.blob([-6.4, -45, -7.6, -38, -7, -31, 0, -29.6, 7, -31, 7.8, -38, 6.6, -45, 0, -46.4]), C.robe, {
        so: 0.22, tex(cc) {
          K.line(cc, [-5.6, -45, 0, -38, 5.6, -45], C.gold, 1.1);
          K.line(cc, [-7, -32.8, 7, -32.8], C.sash, 2.2);
        }
      });
      // высокий воротник-накидка
      K.part(c, K.blob([-9, -44, -12, -50, -7, -47.6, -2, -46, 2, -46, 7, -47.6, 12, -50, 9, -44, 0, -42.4]), C.robeD, { so: 0.25, lw: 1.2, tex(cc) { K.line(cc, [-12, -50, -7, -47.6, -2, -46, 2, -46, 7, -47.6, 12, -50], C.gold, 0.9); } });
      // ближняя рука внизу с искрами
      const hn = [-10, -28 + sin(t * TAU) * 0.8];
      arm(c, -6, -42, hn[0], hn[1], 7, 7, 1, { skin: C.skin, upper: C.skin, r1: 2.4, r2: 2.1, r3: 1.8 });
      K.part(c, K.rrect(hn[0] - 2.5, hn[1] - 5.5, 5, 2, 0.8), C.gold, { so: 0.3, lw: 0.7 });
      bolt(c, hn[0], hn[1] + 1, hn[0] - 3, hn[1] + 9, Math.floor(t * 12) + 3, 0.6);

      // голова
      c.save();
      c.translate(0, sin(t * TAU) * 0.3);
      K.soft(c, 2, -45, 6.5, 2, '#170d2b', 0.35);
      K.part(c, K.limb(1.5, -47, 2.2, -44, 2.3, 2.3), C.skin, { so: 0.35 });
      const face = K.blob([-7, -56, -6, -63, 0, -67.4, 7, -67.4, 12.4, -63, 14.2, -56.6, 13.4, -50.6, 10.6, -46.2, 6.4, -43.8, 2, -44.4, -3.4, -47.4, -6.2, -51]);
      K.part(c, face, C.skin, { so: 0.13, ho: 0.08 });
      const look = idle ? [0.35, -0.1] : [0.7, -0.3];
      K.eye(c, 4, -52.6, 3.1, 4.1, { iris: C.eye, look, lid: blink ? 1 : 0.06, lidc: C.skin, irisR: 0.76, anime: true, wing: -1, olc: '#1e1230', glow: cast > 0.5 ? '#ffe36b' : null });
      K.eye(c, 11.2, -52.6, 2.3, 3.9, { iris: C.eye, look, lid: blink ? 1 : 0.06, lidc: C.skin, irisR: 0.76, anime: true, wing: 1, olc: '#1e1230' });
      K.line(c, [13.6, -51, 14.6, -48.8, 13.6, -48.4], '#5e3722', 0.7);
      K.line(c, [8.6, -46.6, 10.4, -45.6, 12, -46.4], '#4a1f2e', 0.9, { smooth: true });
      // чёлка и золотой обруч
      K.part(c, K.blob([-7.4, -58, -5, -66, 2, -70.4, 10, -69.8, 15, -64.6, 15.2, -58.4, 12.4, -61.6, 9.6, -59.4, 7, -62.4, 3.6, -59.8, 0.6, -62.6, -3, -59.4, -4.6, -54]), C.hair, { so: 0.2, ho: 0.08 });
      K.part(c, K.blob([-6, -63.4, 2, -67, 10, -66.6, 15, -62.8, 14.6, -61.2, 10, -64.6, 2, -65, -5.6, -61.6]), C.gold, { so: 0.3, gloss: 0.5, lw: 0.8 });
      K.part(c, K.poly([7, -68.6, 8.6, -66, 7, -63.4, 5.4, -66]), '#ffe36b', { so: 0.2, gloss: 0.6, lw: 0.6 });
      c.restore();

      // дальняя рука с шаром молний
      const hf = [U.lerp(20, 24, cast), U.lerp(-38, -47, cast) + sin(t * TAU + 1) * 0.8];
      arm(c, 6.4, -42, hf[0] - 2, hf[1] + 3.5, 8, 8, 1, { skin: C.skin, upper: C.skin, r1: 2.4, r2: 2.1, r3: 1.8 });
      K.part(c, K.rrect(hf[0] - 3.5, hf[1] + 0.5, 5, 2, 0.8), C.gold, { so: 0.3, lw: 0.7 });
      const orbR = 5 + cast * 2 + sin(t * TAU * 3) * 0.4;
      K.glow(c, hf[0] + 1, hf[1] - 4, orbR * 3.4, '#8fd0ff', 0.6 + cast * 0.3);
      K.part(c, K.circ(hf[0] + 1, hf[1] - 4, orbR), '#e9f7ff', { so: 0.15, ho: 0, gloss: 0.8, lw: 1, olc: '#6aa8e8', alpha: 0.9 });
      const seed = Math.floor(t * 16) + 11;
      const rr = U.rng(seed);
      for (let i = 0; i < 3; i++) {
        const a = rr() * TAU;
        bolt(c, hf[0] + 1, hf[1] - 4, hf[0] + 1 + cos(a) * orbR * 2, hf[1] - 4 + sin(a) * orbR * 2, seed + i, 0.55);
      }
      if (cast > 0.6) bolt(c, hf[0] + 3, hf[1] - 6, hf[0] + 26, hf[1] - 24, seed + 7, 1.2, '#ffe36b');
      c.restore();
    }
  };

  // ===========================================================================
  // Мурлин, кот-волшебник
  // ===========================================================================
  const MU = {
    fur: '#f29a3e', stripe: '#c9661c', cream: '#fff0d8', pink: '#ffb2b4', eye: '#58d26b', robe: '#2f4fb5', robeD: '#23388a',
    hat: '#2b3f9e', gold: '#f3c552', wand: '#7a4a28', star: '#fff3a0', fur2: '#ffffff'
  };
  H.murlin = {
    box: { w: 104, h: 120, ox: 46, oy: 112 },
    anims: { idle: 12, atk: 8 },
    draw(c, anim, t) {
      const C = MU;
      const idle = anim !== 'atk';
      const br = sin(t * TAU);
      const sw = sin(t * TAU + 0.5);
      const cast = idle ? 0 : t < 0.3 ? U.smooth(t / 0.3) : t < 0.55 ? 1 : 1 - U.smooth((t - 0.55) / 0.45);
      const blink = idle ? blinkAt(t, 0.58) : 0;
      const twitch = idle && t > 0.3 && t < 0.4 ? 0.25 : 0;

      // хвост
      c.save();
      c.translate(-7, -12);
      c.rotate(-0.2 + sw * 0.18);
      K.part(c, K.blob([0, 2, -7, 1, -13, -4, -16, -12, -14, -20, -10, -22, -9, -18, -11, -12, -8, -6, -2, -3]), C.fur, {
        so: 0.22, tex(cc) {
          K.line(cc, [-12, -9, -9.2, -10], C.stripe, 1.3);
          K.line(cc, [-9, -4, -7, -6], C.stripe, 1.3);
          K.fill(cc, K.ell(-12, -20, 3.6, 3), C.fur2);
        }
      });
      c.restore();
      // лапки-ступни
      K.part(c, K.ell(-4.5, -1.6, 4.2, 2.6), C.fur, { so: 0.3 });
      K.part(c, K.ell(5.5, -1.8, 4.2, 2.6), C.fur, { so: 0.3 });
      // мантия
      c.save();
      c.translate(0, -16);
      c.scale(1, 1 + br * 0.015);
      c.translate(0, 16);
      K.part(c, K.blob([-6.5, -31, -9.5, -20, -11.5 - sw * 0.6, -5, -6, -3.6, 0, -4.6, 6, -3.4, 11.5 - sw * 0.3, -5, 9.5, -20, 6.5, -31, 0, -32.5]), C.robe, {
        so: 0.2, tex(cc) {
          K.line(cc, [-11.5 - sw * 0.6, -5.4, -6, -4, 0, -5, 6, -3.8, 11.5, -5.4], C.fur2, 2.4, { smooth: true });
          for (const [x, y, r] of [[-5, -22, 1.6], [4, -14, 1.3], [-2, -10, 1.1], [6, -25, 1.0]]) K.fill(cc, K.star(x, y, r, r * 0.45, 5), C.gold);
          const m = K.path((q) => { q.moveTo(-6.2, -14); q.arc(-6.2, -14, 2, -1.2, 1.9); q.arc(-5.4, -14.4, 1.6, 1.9, -1.2, true); q.closePath(); }, [-8, -16, -4, -12]);
          K.fill(cc, m, C.gold);
        }
      });
      K.part(c, K.blob([-4.5, -31.6, -5, -23, 0, -20, 5, -23, 4.5, -31.6, 0, -33]), C.cream, { so: 0.2, lw: 1.2 }); // грудка
      K.part(c, K.rrect(-8.2, -18.8, 16.4, 2.6, 1.2), C.gold, { so: 0.3, lw: 0.8 });
      c.restore();
      // ближняя лапа
      arm(c, -6, -29, -9.2, -19, 5, 5, 1, { skin: C.fur, upper: C.robe, fore: C.robe, r1: 2.8, r2: 2.6, r3: 2.4, hr: 2.6 });

      // голова
      c.save();
      c.translate(0, br * 0.5);
      c.rotate(idle ? sw * 0.02 : -cast * 0.05);
      // уши
      const ear = (x, y, rot, s) => {
        c.save();
        c.translate(x, y);
        c.rotate(rot);
        c.scale(s, s);
        K.part(c, K.blob([-5, 1, -3.6, -6, -0.6, -11, 2.4, -6.4, 4.6, 1]), C.fur, { so: 0.25 });
        K.fill(c, K.blob([-2.8, 0, -1.8, -5.4, -0.4, -8.4, 1.4, -5, 2.6, 0]), C.pink);
        c.restore();
      };
      ear(-5, -51, -0.45 - twitch, 1);
      ear(9, -52, 0.35, 0.85);
      const head = K.blob([-10, -43, -9.6, -50.4, -4, -55, 4, -55.6, 11, -52.6, 14, -46, 13.2, -39.4, 8, -35.4, 1, -34.8, -6, -36.6]);
      K.part(c, head, C.fur, {
        so: 0.15, tex(cc) {
          K.line(cc, [0, -55.4, 0.6, -51], C.stripe, 1.4);
          K.line(cc, [3.4, -55.4, 3.6, -51.6], C.stripe, 1.3);
          K.line(cc, [-3.4, -54.6, -2.6, -51.2], C.stripe, 1.3);
          K.line(cc, [-9.8, -45, -7, -44.4], C.stripe, 1.3);
          K.line(cc, [-9.4, -41.5, -6.8, -41.6], C.stripe, 1.3);
        }
      });
      // мордочка
      K.part(c, K.blob([2, -43, 5, -45.4, 9.5, -45.4, 13.4, -42.6, 13, -38.4, 8.4, -36, 3.6, -37, 1.4, -40]), C.cream, { so: 0.18, lw: 1.1 });
      const look = idle ? [0.3, 0] : [0.6, -0.3];
      if (blink) {
        K.line(c, [1.4, -47, 3.6, -46.2, 5.8, -47], '#2a1a12', 1.2, { smooth: true });
        K.line(c, [9, -47.2, 10.6, -46.4, 12.2, -47.2], '#2a1a12', 1.2, { smooth: true });
      } else {
        K.eye(c, 3.6, -47.6, 3.2, 3.8, { iris: C.eye, look, slit: true, irisR: 0.86, anime: true, wing: -1, olc: '#2a1a12' });
        K.eye(c, 10.8, -47.8, 2.4, 3.6, { iris: C.eye, look, slit: true, irisR: 0.86, anime: true, wing: 1, olc: '#2a1a12' });
      }
      K.part(c, K.poly([8.6, -42.6, 11, -42.6, 9.8, -41]), C.pink, { so: 0.2, lw: 0.6, olc: '#a8565a' });
      const mo = !idle && t > 0.25 && t < 0.6;
      if (mo) K.fill(c, K.ell(9.8, -38.6, 1.6, 1.4), '#a8404d');
      K.line(c, [7.4, -39.6, 8.6, -38.8, 9.8, -39.6, 11, -38.8, 12.2, -39.6], '#7a3a2a', 0.8, { smooth: true });
      for (const [y, d] of [[-40.5, -0.1], [-39, 0.08]]) {
        K.line(c, [13.6, y, 19, y + d * 20], '#fff8ee', 0.5, { alpha: 0.9 });
        K.line(c, [5, y, 0, y + d * 18 - 1], '#fff8ee', 0.5, { alpha: 0.8 });
      }
      // огромная шляпа
      const hs = sw * 0.08 - cast * 0.05;
      c.save();
      c.translate(2, -52);
      K.part(c, K.ell(0, 0, 16, 4.6, -0.04), C.hat, { so: 0.22, lw: 1.3 });
      c.rotate(hs * 0.3);
      const hat = K.path((cc) => {
        cc.moveTo(-10, -1);
        cc.quadraticCurveTo(-6, -14, -1, -24);
        cc.quadraticCurveTo(4, -32, 11 + hs * 30, -30 + hs * 10);
        cc.quadraticCurveTo(14 + hs * 30, -28 + hs * 10, 16 + hs * 30, -23 + hs * 10);
        cc.quadraticCurveTo(9, -26, 5, -20);
        cc.quadraticCurveTo(8, -10, 10, -1);
        cc.quadraticCurveTo(0, 1.8, -10, -1);
        cc.closePath();
      }, [-10, -32, 16, 1.8]);
      K.part(c, hat, C.hat, {
        so: 0.2, tex(cc) {
          K.fill(cc, K.star(-1.6, -14, 1.8, 0.8, 5), C.gold);
          K.fill(cc, K.star(4.6, -9, 1.3, 0.6, 5), C.gold);
          K.fill(cc, K.star(1.4, -22, 1.1, 0.5, 5), C.gold);
        }
      });
      K.part(c, K.blob([-10.4, -2.4, 0, -0.4, 10.4, -2.6, 10.2, -5.6, 0, -3.8, -9.8, -5.6]), C.gold, { so: 0.3, lw: 0.9 });
      const mn = K.path((cc) => { cc.moveTo(1.6, -7.6); cc.arc(1.6, -4.6, 3, -Math.PI / 2, Math.PI / 2); cc.arc(0.6, -4.6, 2.5, Math.PI / 2, -Math.PI / 2, true); cc.closePath(); }, [-2, -7.6, 4.6, -1.6]);
      K.part(c, mn, '#fff3c4', { so: 0.25, gloss: 0.5, lw: 0.7 });
      K.part(c, K.star(16 + hs * 30, -22 + hs * 10, 2.4, 1, 5), C.star, { so: 0.2, lw: 0.7 });
      c.restore();
      c.restore();

      // дальняя лапа с палочкой
      const wa = U.lerp(-0.9, -1.6, cast) + (idle ? sw * 0.05 : 0);
      const hp = [U.lerp(13, 15, cast), U.lerp(-21, -30, cast)];
      c.save();
      c.translate(hp[0], hp[1]);
      c.rotate(wa);
      K.part(c, K.rrect(-1, -1.2, 15, 2.4, 1.1), C.wand, { so: 0.3 });
      K.part(c, K.star(16, 0, 3.4 + cast * 1.5, 1.5 + cast * 0.6, 5, t * 4), C.star, { so: 0.2, gloss: 0.6, lw: 0.8, olc: '#c48a1c' });
      K.glow(c, 16, 0, 8 + cast * 10, '#ffe78a', 0.5 + cast * 0.4);
      c.restore();
      arm(c, 6, -29, hp[0], hp[1], 5.5, 5.5, -1, { skin: C.fur, upper: C.robe, fore: C.robe, r1: 2.8, r2: 2.6, r3: 2.4, hr: 2.6 });
      if (cast > 0.5) {
        const r = U.rng(Math.floor(t * 20));
        for (let i = 0; i < 5; i++) K.glow(c, hp[0] + 10 + r() * 22, hp[1] - 14 - r() * 18, 2 + r() * 2, i % 2 ? '#ff9bf0' : '#fff2a0', 0.9);
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
