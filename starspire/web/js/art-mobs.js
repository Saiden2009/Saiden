/* Звёздный шпиль — монстры Пустоты. Каждый моб: box (рамка спрайта в единицах, origin — точка у ног),
   anims (число кадров на анимацию), draw(ctx, anim, t) — t от 0 до 1 по циклу анимации.
   Мобы идут к зрителю (к башне), поэтому нарисованы анфас. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit;
  const U = SS.util;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
  SS.art = SS.art || {};
  const M = SS.art.mobs = {};

  // общий помощник: нога анфас — бедро, голень и ступня
  function footFront(c, x, lift, skin, o) {
    o = o || {};
    const y0 = o.hip == null ? -14 : o.hip;
    const fy = -2.6 - lift * (o.liftH || 4.5);
    const fx = x + (x < 0 ? -0.6 : 0.6);
    K.part(c, K.limb(x, y0, fx, fy - 1, o.thigh || 3.2, o.shin || 2.4), skin, { so: 0.3 });
    const fs = 1 + lift * 0.12;
    K.part(c, K.ell(fx + (x < 0 ? -0.8 : 0.8), fy, (o.footW || 4.8) * fs, (o.footH || 2.7) * fs), o.foot || skin, { so: 0.35 });
    if (o.toes) {
      const tc = K.pal(o.foot || skin).ol;
      for (let i = -1; i <= 1; i++) {
        K.line(c, [fx + (x < 0 ? -0.8 : 0.8) + i * 1.6, fy + 0.4, fx + (x < 0 ? -0.8 : 0.8) + i * 1.8, fy + 2.4 * fs], tc, 0.7);
      }
    }
  }
  M._footFront = footFront;

  // ===========================================================================
  // 1. Гоблин-воришка
  // ===========================================================================
  const GOB = {
    skin: '#7cc04f', inner: '#c98a7a', vest: '#8a5532', cloak: '#5e4a3d', rope: '#d4ad6f',
    blade: '#cfd9e0', handle: '#4b2d1e', gold: '#ffcc3d', sack: '#c49a62', cloth: '#6b4a33', mouth: '#4a1420'
  };
  M.goblin = {
    box: { w: 84, h: 82, ox: 42, oy: 76 },
    anims: { walk: 8, atk: 6 },
    draw(c, anim, t) {
      const C = GOB;
      const walk = anim === 'walk', atk = anim === 'atk';
      const s = sin(t * TAU);
      const lL = walk ? max(0, s) : 0, lR = walk ? max(0, -s) : 0;
      const A = atk ? K.atk(t, 0.42, 0.62) : 0;
      const bob = walk ? -abs(s) * 1.8 : A > 0 ? A * 1.6 : -A * 0.6;
      const roll = walk ? -s * 0.05 : A * 0.05;
      const flap = walk ? sin(t * TAU - 0.9) * 0.09 : A * 0.12;

      // плащ (сзади)
      c.save();
      c.translate(0, bob);
      c.rotate(roll);
      const sw = walk ? s * 1.6 : A * 1.2;
      K.part(c, K.blob([-9.5, -32, -14, -22, -15.5 - sw * 0.4, -9, -13 - sw, -4.5, -9.5 - sw, -7.5, -6 - sw, -3.5, -2 - sw, -6.5, 2 - sw, -3.8, 6 - sw, -7, 9.5 - sw, -4, 13 - sw * 0.6, -7.5, 15.5, -10, 14, -22, 9.5, -32]),
        C.cloak, { so: 0.12 });
      c.restore();

      // ноги
      footFront(c, -5, lL, C.skin, { hip: -14, toes: true });
      footFront(c, 5, lR, C.skin, { hip: -14, toes: true });

      c.save();
      c.translate(0, bob);
      c.rotate(roll);

      // левая рука (экранная) с мешком
      const armL = walk ? s * 0.28 : A * -0.15;
      c.save();
      c.translate(-8.3, -28.5);
      c.rotate(0.35 + armL);
      K.part(c, K.limb(0, 0, -1.5, 11, 2.4, 2.0), C.skin, { so: 0.3 });
      // мешок с монетами
      c.save();
      c.translate(-1.5, 14.5);
      c.rotate(-0.35 - armL * 0.6);
      K.part(c, K.blob([-1.6, -3.5, -5.5, -1, -6.3, 4.5, -3.5, 8.2, 0, 8.8, 3.5, 8.2, 6.3, 4.5, 5.5, -1, 1.6, -3.5]), C.sack, { so: 0.25 });
      K.line(c, [-3.5, 2.5, -1.5, 4, 1, 2.6], K.pal(C.sack).ol, 0.6, { alpha: 0.6 });
      K.part(c, K.ell(-1.6, -4.5, 2.2, 1.4, -0.3), C.gold, { so: 0.3, gloss: 0.7 });
      K.part(c, K.ell(1.4, -4.8, 2.2, 1.4, 0.4), C.gold, { so: 0.3, gloss: 0.7 });
      K.part(c, K.rrect(-2.8, -3.4, 5.6, 1.8, 0.9), C.rope, { so: 0.3 });
      c.restore();
      K.part(c, K.ell(-1.5, 11.8, 2.9, 2.7), C.skin, { so: 0.3 }); // кулак
      c.restore();

      // набедренная повязка
      K.part(c, K.blob([-9, -19, -9.5, -13.5, -6.5, -10.8, -3, -12.5, 0, -10.2, 3, -12.3, 6.5, -10.6, 9.5, -13.5, 9, -19]), C.cloth, { so: 0.2 });
      // тело
      const body = K.blob([-8, -31.5, -9.6, -24, -8.6, -16, 0, -14.4, 8.6, -16, 9.6, -24, 8, -31.5, 0, -33]);
      K.part(c, body, C.skin, { so: 0.22 });
      // жилет
      K.part(c, K.blob([-8.3, -31.5, -3.2, -32.4, -1.6, -24, -3.4, -17, -8.6, -16.8, -9.9, -24]), C.vest, { so: 0.2 });
      K.part(c, K.blob([8.3, -31.5, 3.2, -32.4, 1.6, -24, 3.4, -17, 8.6, -16.8, 9.9, -24]), C.vest, { so: 0.2 });
      K.line(c, [-6.5, -29, -6.8, -20], K.pal(C.vest).ol, 0.5, { alpha: 0.6 });
      K.line(c, [-5.2, -26, -4.2, -25.6], '#e8c27a', 0.7);
      K.line(c, [5.2, -26, 4.2, -25.6], '#e8c27a', 0.7);
      // пупок и складка живота
      K.line(c, [-1.4, -21.5, 0, -20.8, 1.4, -21.5], K.pal(C.skin).ol, 0.6, { alpha: 0.5, smooth: true });
      // верёвочный пояс
      K.part(c, K.rrect(-9.8, -18.6, 19.6, 2.8, 1.4), C.rope, {
        so: 0.3, tex(cc) { for (let i = -9; i < 10; i += 2.2) K.line(cc, [i, -18.6, i + 1.6, -15.8], K.pal(C.rope).sh, 0.6); }
      });
      K.part(c, K.ell(-6, -16.2, 1.8, 2.2), C.rope, { so: 0.3 }); // узел
      K.part(c, K.blob([5, -16.5, 4.2, -11.5, 6.8, -10, 9.4, -11.5, 8.6, -16.5]), '#6d4027', { so: 0.25 }); // кошель
      // плечи плаща с завязкой
      K.part(c, K.blob([-11, -33, -9.5, -27.5, -4.5, -30.2, 0, -31, 4.5, -30.2, 9.5, -27.5, 11, -33, 6, -35.5, 0, -35.8, -6, -35.5]), C.cloak, { so: 0.25 });
      K.part(c, K.circ(0, -31.6, 1.7), C.rope, { so: 0.3 });

      // голова
      c.save();
      const hb = walk ? sin(t * TAU * 2 - 0.6) * 0.5 : A * 0.8;
      c.translate(0, hb);
      c.rotate(walk ? -s * 0.03 : A * 0.04);
      K.soft(c, 0, -31, 9, 2.6, '#170d2b', 0.35);
      // уши
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * 11, -42);
        c.rotate(side * flap);
        c.scale(-side, 1);
        const ear = K.blob([0.5, -4, -6, -6.5, -13, -9.2, -19.5, -12.4, -14, -5.5, -8, 0.6, 0.2, 4.2]);
        K.part(c, ear, C.skin, { so: 0.25 });
        K.part(c, K.blob([-1.5, -2.2, -6.5, -4.6, -14, -9.2, -9.5, -3.4, -4, 0.4, -1, 1.8]), K.mix(C.skin, C.inner, 0.55), { so: 0.25, ol: false });
        if (side < 0) {
          K.fill(c, K.poly([-9.5, -8.2, -8, -5.9, -11.2, -6.8]), K.pal(C.skin).ol);
        } else {
          c.beginPath();
          c.arc(-10.2, -1.2, 2.3, 0, TAU);
          c.lineWidth = 1.1;
          c.strokeStyle = '#8a5a12';
          c.stroke();
          c.beginPath();
          c.arc(-10.2, -1.2, 2.3, 3.6, 5.2);
          c.lineWidth = 0.7;
          c.strokeStyle = '#ffe89a';
          c.stroke();
        }
        c.restore();
      }
      const head = K.blob([-12.5, -41, -12, -48, -7, -53.6, 0, -55, 7, -53.6, 12, -48, 12.5, -41, 9.6, -33.8, 4, -30.6, 0, -30.1, -4, -30.6, -9.6, -33.8]);
      K.part(c, head, C.skin, {
        so: 0.16,
        tex(cc) {
          const r = SS.util.rng(7);
          K.speckle(cc, r, [-10, -40, -6, -35], 4, K.dark(C.skin, 0.35), 0.4, 0.7);
          K.speckle(cc, r, [6, -40, 10, -35], 4, K.dark(C.skin, 0.35), 0.4, 0.7);
        }
      });
      // бородавка и волоски
      K.part(c, K.circ(7.4, -50.2, 1.2), K.dark(C.skin, 0.1), { so: 0.3, lw: 0.6 });
      K.line(c, [-1, -54.6, -2.5, -58.5, -4.6, -59.5], '#2b3a1c', 0.7, { smooth: true });
      K.line(c, [0.6, -54.8, 1, -59, 3, -60.4], '#2b3a1c', 0.7, { smooth: true });
      // глаза
      const blink = 0;
      K.eye(c, -5.3, -43.4, 4.3, 4.7, { iris: '#e0531f', white: '#fff1ad', irisR: 0.56, look: [0.1, 0.25], lid: 0.12 + blink, lidc: K.dark(C.skin, 0.12), olc: '#22300f' });
      K.eye(c, 5.3, -43.4, 4.3, 4.7, { iris: '#e0531f', white: '#fff1ad', irisR: 0.56, look: [-0.1, 0.25], lid: 0.12 + blink, lidc: K.dark(C.skin, 0.12), olc: '#22300f' });
      // брови — хитро сведены
      K.part(c, K.limb(-9.8, -49.6, -2.6, -47.4, 1.5, 1.0), '#3d5a22', { so: 0.2, lw: 0.6 });
      K.part(c, K.limb(9.8, -49.6, 2.6, -47.4, 1.5, 1.0), '#3d5a22', { so: 0.2, lw: 0.6 });
      // нос
      K.part(c, K.blob([-1.1, -45.5, 1.1, -45.5, 3.1, -40.2, 2.4, -37, 0.4, -35.4, -1.9, -36.7, -3.1, -39.6]), K.dark(C.skin, 0.06), { so: 0.3, ho: 0.14 });
      K.fill(c, K.ell(-1.3, -37.2, 0.7, 0.45), '#2a3a14');
      K.fill(c, K.ell(1.5, -37.2, 0.7, 0.45), '#2a3a14');
      // ухмылка с зубами
      const mo = atk && A > 0 ? A * 1.2 : 0;
      const mouth = K.path((cc) => {
        cc.moveTo(-7.4, -34.6);
        cc.quadraticCurveTo(0, -32.6 + mo * 0.3, 7.4, -34.6);
        cc.quadraticCurveTo(0, -30.4 + mo, -7.4, -34.6);
        cc.closePath();
      }, [-7.4, -34.6, 7.4, -30.4]);
      K.part(c, mouth, C.mouth, { so: 0, ho: 0, lw: 0.9, olc: '#1e2a0e' });
      K.inside(c, mouth, (cc) => {
        cc.fillStyle = '#fff8e4';
        for (let i = -6; i <= 5; i += 2.2) {
          cc.beginPath();
          cc.moveTo(i, -35);
          cc.lineTo(i + 2.2, -35);
          cc.lineTo(i + 1.1, -33.1);
          cc.fill();
        }
      });
      K.part(c, K.poly([3.4, -31.6, 5.4, -31.9, 4.6, -34.4]), '#fff8e4', { so: 0.2, ho: 0, lw: 0.5, olc: '#5a4a3a' });
      c.restore();

      // правая рука с кинжалом
      c.save();
      c.translate(8.4, -28.5);
      const up = atk ? (A < 0 ? -2.3 * -A : A * 0.4) : walk ? -s * 0.25 : 0;
      c.rotate(-0.25 + up);
      K.part(c, K.limb(0, 0, 1.6, 8, 2.4, 2.1), C.skin, { so: 0.3 });
      c.translate(1.6, 8);
      c.rotate(atk ? (A < 0 ? 0.6 * -A : -A * 0.2) : -0.5);
      K.part(c, K.limb(0, 0, 0.6, 6.5, 2.1, 1.9), C.skin, { so: 0.3 });
      c.translate(0.6, 7.6);
      // кинжал
      c.save();
      c.rotate(-1.25);
      K.part(c, K.rrect(-1.1, -1.6, 7, 3.2, 1.2), C.handle, { so: 0.3 });
      K.part(c, K.rrect(5.5, -3.2, 1.8, 6.4, 0.8), '#9a8a7a', { so: 0.3 });
      const blade = K.blob([7.3, -1.8, 13, -2.6, 18, -2.2, 21.5, 0.6, 17, 1.2, 12, 1.4, 7.3, 1.6]);
      K.part(c, blade, C.blade, {
        so: 0.35, ho: 0.18, hla: 1, gloss: 0.5,
        tex(cc) {
          K.speckle(cc, SS.util.rng(3), [9, -2, 15, 1.4], 5, '#9b5b3a', 0.3, 0.8, 0.8);
          K.line(cc, [8, -0.3, 19, -0.6], '#ffffff', 0.6, { alpha: 0.7 });
        }
      });
      c.restore();
      K.part(c, K.ell(0, 0, 2.9, 2.6), C.skin, { so: 0.3 });
      c.restore();
      if (atk && t > 0.44 && t < 0.72) K.swoosh(c, 6, -30, 18, -1.9, 0.9, 3, '#e8f6ff', 0.8 * (1 - abs(t - 0.56) * 4));

      c.restore();
    }
  };

  // ===========================================================================
  // 2. Студень (слизень): прыгает, внутри проглоченные кость и монета
  // ===========================================================================
  M.slime = {
    box: { w: 72, h: 66, ox: 36, oy: 60 },
    anims: { walk: 8, atk: 6 },
    shadow: 15,
    draw(c, anim, t, o) {
      const col = (o && o.color) || '#3fd1b4';
      const walk = anim === 'walk';
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const hop = walk ? max(0, sin(t * Math.PI * 2 - 0.2)) : 0;
      let sy = walk ? 1 - 0.16 * cos(t * TAU) : 1 + (A < 0 ? A * 0.15 : A * -0.12);
      const sx = 1 / Math.sqrt(sy) * (A > 0 ? 1 + A * 0.12 : 1);
      c.save();
      c.translate(0, -hop * 7);
      c.scale(sx, sy);
      // внутренности: кость и монета
      c.save();
      c.translate(-5, -12);
      c.rotate(0.6 + (walk ? sin(t * TAU) * 0.1 : 0));
      K.part(c, K.limb(-6, 0, 6, 0, 1.4, 1.4), '#f3ecd8', { so: 0.3, lw: 1 });
      for (const x of [-6.5, 6.5]) { K.part(c, K.circ(x, -1.4, 1.7), '#f3ecd8', { so: 0.3, lw: 1 }); K.part(c, K.circ(x, 1.4, 1.7), '#f3ecd8', { so: 0.3, lw: 1 }); }
      c.restore();
      K.part(c, K.ell(7, -7, 3.4, 3.2, 0.3), '#ffcc3d', { so: 0.3, gloss: 0.6, lw: 1 });
      // тело
      const body = K.blob([-17, -1, -18.5, -10, -15, -24, -7, -32, 3, -33.6, 11.5, -29, 16.5, -20, 18.5, -8, 17, -1, 8, 0.6, 0, 0, -8, 0.6]);
      K.part(c, body, col, { alpha: 0.82, so: 0.22, ho: 0.1, gloss: 0.7, rim: '#d6fff6', rima: 0.5, lw: 1.8 });
      K.inside(c, body, (cc) => {
        const r = SS.util.rng(5);
        for (let i = 0; i < 6; i++) {
          const x = -12 + r() * 24, y = -28 + r() * 22, rr = 0.8 + r() * 1.6;
          cc.beginPath();
          cc.arc(x, y - (walk ? t * 4 : 0), rr, 0, TAU);
          cc.strokeStyle = 'rgba(255,255,255,0.55)';
          cc.lineWidth = 0.6;
          cc.stroke();
        }
      });
      // большой блик
      K.line(c, [-12, -18, -10, -25, -5, -29.5], '#ffffff', 2.2, { smooth: true, alpha: 0.75 });
      K.fill(c, K.circ(-13, -14, 1.2), 'rgba(255,255,255,0.7)');
      // капли
      K.part(c, K.blob([12, -6, 14.5, -4, 14, 1.8, 12.4, 3.6, 11, 1.8]), col, { alpha: 0.85, so: 0.2, lw: 1.2 });
      // глаза и рот
      const ey = -20;
      K.eye(c, -5.5, ey, 4.2, 4.8, { iris: '#1d3b52', irisR: 0.62, look: [0.1, 0.3], olc: K.pal(col).ol, lw: 1 });
      K.eye(c, 6, ey - 0.6, 4.4, 5, { iris: '#1d3b52', irisR: 0.62, look: [-0.1, 0.3], olc: K.pal(col).ol, lw: 1 });
      K.part(c, K.limb(-9, -26.5, -2.2, -25, 0.9, 0.7), K.pal(col).ol, { so: 0, ho: 0, ol: false });
      K.part(c, K.limb(10, -27.5, 3, -25.4, 0.9, 0.7), K.pal(col).ol, { so: 0, ho: 0, ol: false });
      const mo = A > 0 ? A * 4 : 0;
      const mouth = K.path((cc) => {
        cc.moveTo(-4, -12);
        cc.quadraticCurveTo(0.5, -10.2, 5, -12.4);
        cc.quadraticCurveTo(0.5, -7.6 - mo, -4, -12);
        cc.closePath();
      }, [-4, -12.4, 5, -7.6]);
      K.part(c, mouth, '#1b3a3a', { so: 0, ho: 0, lw: 0.9 });
      K.fill(c, K.poly([-2.6, -11.6, -1.4, -11.4, -2, -10]), '#ffffff');
      K.fill(c, K.poly([2.4, -11.8, 3.6, -11.9, 3, -10.2]), '#ffffff');
      c.restore();
    }
  };

  // ===========================================================================
  // 3. Мухоморыш
  // ===========================================================================
  M.mushroom = {
    box: { w: 80, h: 80, ox: 40, oy: 74 },
    anims: { walk: 8, atk: 6 },
    shadow: 14,
    draw(c, anim, t) {
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.45, 0.62);
      const roll = walk ? s * 0.08 : 0;
      const bob = walk ? -abs(s) * 1.6 : 0;
      const lean = A > 0 ? A : 0;
      // ножки
      footFront(c, -4.5, walk ? max(0, s) : 0, '#e9d6b0', { hip: -9, thigh: 3, shin: 2.6, footW: 4.4, footH: 2.6, foot: '#b98a5a', liftH: 3 });
      footFront(c, 4.5, walk ? max(0, -s) : 0, '#e9d6b0', { hip: -9, thigh: 3, shin: 2.6, footW: 4.4, footH: 2.6, foot: '#b98a5a', liftH: 3 });
      c.save();
      c.translate(0, bob + lean * 2.5);
      c.rotate(roll);
      // ручки
      const ar = walk ? -s * 0.4 : A * 0.6;
      c.save();
      c.translate(-9, -21);
      c.rotate(0.5 + ar);
      K.part(c, K.limb(0, 0, -1, 7, 2, 1.8), '#f3e3c3', { so: 0.3 });
      c.restore();
      c.save();
      c.translate(9, -21);
      c.rotate(-0.4 - ar);
      K.part(c, K.limb(0, 0, 1, 7, 2, 1.8), '#f3e3c3', { so: 0.3 });
      // веточка с листиком
      c.translate(1, 7);
      c.rotate(-0.9);
      K.line(c, [0, 0, 9, -1, 13, -3], '#7a4a28', 1.6, { smooth: true });
      K.part(c, K.blob([9, -1.5, 11, -5.6, 14, -6.4, 12.4, -2.4]), '#6cc04a', { so: 0.25, lw: 0.8 });
      c.restore();
      // туловище-ножка гриба с лицом
      const stem = K.blob([-9.5, -30, -11, -20, -10, -11, 0, -8.5, 10, -11, 11, -20, 9.5, -30, 0, -31.5]);
      K.part(c, stem, '#f3e3c3', { so: 0.2, tex(cc) { K.speckle(cc, SS.util.rng(9), [-9, -28, 9, -10], 10, '#d8c29a', 0.4, 1, 0.7); } });
      // юбочка-колечко
      K.part(c, K.blob([-10.5, -17, -12, -13.6, -9, -12.6, -6, -14.2, -3, -12.4, 0, -14, 3, -12.4, 6, -14.2, 9, -12.6, 12, -13.6, 10.5, -17, 0, -18.4]), '#fffaf0', { so: 0.25, lw: 1.2 });
      // лицо
      K.eye(c, -4.4, -24, 2.4, 3, { iris: '#2a1810', irisR: 0.9, look: [0, 0.3], lash: false, olc: '#4a2a1a', lw: 0.9 });
      K.eye(c, 4.4, -24, 2.4, 3, { iris: '#2a1810', irisR: 0.9, look: [0, 0.3], lash: false, olc: '#4a2a1a', lw: 0.9 });
      K.part(c, K.limb(-7.2, -28.6, -2, -27, 0.9, 0.6), '#7a4a2a', { so: 0, ho: 0, ol: false });
      K.part(c, K.limb(7.2, -28.6, 2, -27, 0.9, 0.6), '#7a4a2a', { so: 0, ho: 0, ol: false });
      K.soft(c, -7, -21, 2.2, 1.3, '#ff7a7a', 0.6);
      K.soft(c, 7, -21, 2.2, 1.3, '#ff7a7a', 0.6);
      K.line(c, [-2.6, -19.4, 0, -20.6, 2.6, -19.4], '#6a2a20', 1, { smooth: true });
      K.fill(c, K.poly([-0.6, -20.4, 0.8, -20.4, 0.1, -19]), '#ffffff');
      c.restore();
      // шляпка (отстаёт при ходьбе)
      c.save();
      c.translate(0, bob * 1.3 + lean * 4 - 34);
      c.rotate(roll * 1.4 + (walk ? sin(t * TAU - 0.8) * 0.04 : -lean * 0.12));
      c.scale(1 + lean * 0.08, 1 + lean * 0.04);
      K.part(c, K.blob([-21, 2, -20, -6, -14, -14, -5, -18.6, 5, -18.6, 14, -14, 20, -6, 21, 2, 12, 4.4, 0, 5, -12, 4.4]), '#e2403b', {
        so: 0.2, gloss: 0.45, tex(cc) {
          for (const [x, y, r] of [[-12, -7, 3], [-3, -13, 2.6], [8, -10, 3.2], [15, -3, 2.2], [-17, -1, 1.8], [2, -4, 2.4], [-7, -1, 1.6]]) {
            K.part(cc, K.ell(x, y, r, r * 0.8), '#fff8ec', { so: 0.3, lw: 0.8 });
          }
        }
      });
      K.part(c, K.blob([-18, 2.6, -9, 4.6, 0, 5.4, 9, 4.6, 18, 2.6, 9, 6.4, 0, 7, -9, 6.4]), '#e8c9a0', { so: 0.2, lw: 1 });
      // росток
      K.line(c, [3, -18.2, 4, -22.5], '#5aa83a', 1.2);
      K.part(c, K.blob([4, -22, 0.4, -25.6, -2.6, -24.6, 0.8, -21.8]), '#6cc04a', { so: 0.25, lw: 0.8 });
      K.part(c, K.blob([4, -22, 7.6, -26, 10, -24.4, 6.8, -21.6]), '#6cc04a', { so: 0.25, lw: 0.8 });
      c.restore();
      if (!walk && A > 0.4) {
        for (let i = 0; i < 6; i++) K.glow(c, -14 + i * 5.6, -46 - (i % 2) * 6 - A * 4, 2.4, '#ffe9a0', 0.8);
      }
    }
  };

  // ===========================================================================
  // 4. Волк тьмы (бежит на зрителя)
  // ===========================================================================
  const WO = { fur: '#3e3874', furL: '#6c62b8', mane: '#2b2658', eye: '#5ff6ff', fang: '#fff8ea', tongue: '#e0566c', smoke: '#7b5cff' };
  M.wolf = {
    box: { w: 96, h: 72, ox: 48, oy: 66 },
    anims: { walk: 8, atk: 6 },
    shadow: 21,
    draw(c, anim, t) {
      const C = WO;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const bob = walk ? -abs(cos(t * TAU)) * 2.4 : A > 0 ? A * 3 : 0;
      // теневой дым над спиной
      for (let i = 0; i < 4; i++) {
        const ph = (t + i * 0.25) % 1;
        K.part(c, K.circ(-9 + i * 6 + sin(ph * TAU) * 2, -40 - ph * 16, 5 - ph * 3), C.smoke, { alpha: 0.35 * (1 - ph), so: 0, ho: 0, ol: false });
      }
      // хвост над спиной
      c.save();
      c.translate(4, -34 + bob);
      c.rotate(-0.5 + (walk ? s * 0.3 : 0.2));
      K.part(c, K.blob([0, 2, 5, -5, 8, -13, 6, -19, 2, -14, -2, -7, -3, 0]), C.fur, { so: 0.25 });
      c.restore();
      // спина и задние лапы (дальше от зрителя)
      K.part(c, K.ell(0, -32 + bob, 13, 7.5), K.dark(C.fur, 0.12), { so: 0.3 });
      for (const [x, ph] of [[-12, 0.5], [12, 0]]) {
        const l = walk ? max(0, sin((t + ph) * TAU)) : 0;
        K.part(c, K.ell(x * 0.95, -26 + bob, 5, 6), K.dark(C.fur, 0.15), { so: 0.3 });
        K.part(c, K.limb(x, -22 + bob, x * 1.08, -9 - l * 3, 2.8, 2.1), K.dark(C.fur, 0.18), { so: 0.3 });
        K.part(c, K.ell(x * 1.1, -8 - l * 3, 3, 1.8), K.dark(C.fur, 0.18), { so: 0.3 });
      }
      // передние лапы
      for (const [x, ph] of [[-7, 0], [7, 0.5]]) {
        const l = walk ? max(0, sin((t + ph) * TAU)) : A > 0 ? A * 0.5 : 0;
        const fy = -2.4 - l * 5;
        K.part(c, K.limb(x, -16 + bob, x + (x < 0 ? -1 : 1), fy - 1.5, 3.8, 2.9), C.fur, { so: 0.3 });
        K.part(c, K.ell(x + (x < 0 ? -1.3 : 1.3), fy, 4.2 * (1 + l * 0.15), 2.7 * (1 + l * 0.15)), C.fur, { so: 0.3 });
        for (let i = -1; i <= 1; i++) K.line(c, [x + (x < 0 ? -1.3 : 1.3) + i * 1.5, fy + 1, x + (x < 0 ? -1.3 : 1.3) + i * 1.7, fy + 3.2], C.fang, 0.8);
      }
      c.save();
      c.translate(0, bob);
      // грудь и грива
      K.part(c, K.blob([-12, -28, -13.5, -21, -9.5, -13, 0, -11, 9.5, -13, 13.5, -21, 12, -28, 0, -30]), C.fur, {
        so: 0.2, tex(cc) { for (let i = -2; i <= 2; i++) K.line(cc, [i * 4, -24, i * 4.4, -15], C.furL, 0.9, { alpha: 0.6 }); }
      });
      K.part(c, K.poly([-16, -32, -19, -25, -14.5, -25.5, -16, -19, -11, -21.5, -8, -16, -4, -20, 0, -15.5, 4, -20, 8, -16, 11, -21.5, 16, -19, 14.5, -25.5, 19, -25, 16, -32, 0, -35]), C.mane, { so: 0.22, lw: 1.4 });
      // голова (вытянута вперёд, к зрителю)
      c.save();
      c.translate(0, 8 + (A > 0 ? A * 3 : walk ? sin(t * TAU * 2) * 0.5 : 0));
      c.scale(1 + max(0, A) * 0.1, 1 + max(0, A) * 0.1);
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 8, -50);
        c.rotate(sd * (0.4 + (walk ? sin(t * TAU) * 0.05 : 0)));
        K.part(c, K.poly([-4, 2, 0, -9, 4, 2]), C.fur, { so: 0.25 });
        K.fill(c, K.poly([-2, 1.2, 0, -5.6, 2, 1.2]), '#1d1840');
        c.restore();
      }
      const head = K.blob([-12, -44, -10, -51, -4, -54, 4, -54, 10, -51, 12, -44, 11, -37, 6, -32, 0, -31, -6, -32, -11, -37]);
      K.part(c, head, C.fur, { so: 0.18, tex(cc) { K.line(cc, [0, -54, 0, -47], C.furL, 1, { alpha: 0.7 }); } });
      K.part(c, K.poly([-11, -42, -16, -38, -11.5, -37, -13.5, -33, -9, -35]), C.fur, { so: 0.25, lw: 1.2 });
      K.part(c, K.poly([11, -42, 16, -38, 11.5, -37, 13.5, -33, 9, -35]), C.fur, { so: 0.25, lw: 1.2 });
      for (const sd of [-1, 1]) {
        K.glow(c, sd * 5, -44.5, 7, C.eye, 0.55);
        K.part(c, K.poly([sd * 2.4, -45.6, sd * 8, -46.6, sd * 7, -43.4, sd * 3, -43.6]), C.eye, { so: 0, ho: 0, lw: 0.9, olc: '#10102a' });
        K.fill(c, K.ell(sd * 5, -44.8, 0.9, 1.3), '#ffffff');
      }
      K.part(c, K.limb(-8.6, -49.4, -2.4, -47, 1.1, 0.8), '#1d1840', { so: 0, ho: 0, ol: false });
      K.part(c, K.limb(8.6, -49.4, 2.4, -47, 1.1, 0.8), '#1d1840', { so: 0, ho: 0, ol: false });
      const jaw = A > 0 ? A * 4 : walk ? 1 + sin(t * TAU * 2) * 0.6 : 1;
      K.part(c, K.blob([-5, -36.4, -4.4, -31 + jaw * 0.6, 0, -28.6 + jaw, 4.4, -31 + jaw * 0.6, 5, -36.4]), '#2a0f22', { so: 0, ho: 0, lw: 1.2 });
      K.fill(c, K.ell(0, -30.6 + jaw * 0.7, 2.4, 1.3), C.tongue);
      K.part(c, K.blob([-6, -42, -5.4, -36.4, -2.6, -34.6, 0, -35.2, 2.6, -34.6, 5.4, -36.4, 6, -42, 0, -43]), C.furL, { so: 0.25, lw: 1.2 });
      K.part(c, K.ell(0, -40.6, 2.8, 1.9), '#141026', { so: 0, ho: 0.2, gloss: 0.6, lw: 0.8 });
      for (const sd of [-1, 1]) {
        K.part(c, K.poly([sd * 4.2, -35.2, sd * 2.8, -35, sd * 3.6, -31.6 + jaw * 0.2]), C.fang, { so: 0.1, ho: 0, lw: 0.6, olc: '#5a4a5a' });
        K.part(c, K.poly([sd * 3.6, -29.6 + jaw * 0.8, sd * 2.4, -29.6 + jaw * 0.8, sd * 3.1, -32 + jaw * 0.6]), C.fang, { so: 0.1, ho: 0, lw: 0.6, olc: '#5a4a5a' });
      }
      c.restore();
      c.restore();
    }
  };

  // ===========================================================================
  // 5. Нетопырь (летает)
  // ===========================================================================
  const BA = { fur: '#5a3a7a', belly: '#8d6aa6', wing: '#3a2350', bone: '#2a1838', eye: '#ff3b4a', ear: '#ff9ab0' };
  M.bat = {
    box: { w: 104, h: 80, ox: 52, oy: 74 },
    anims: { walk: 8, atk: 6 },
    fly: 22,
    shadow: 12,
    draw(c, anim, t) {
      const C = BA;
      const walk = anim === 'walk';
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const fl = walk ? sin(t * TAU) : -0.4 + A * 0.7; // взмах: 1 вверх, −1 вниз
      const bob = -22 + (walk ? -fl * 2.4 : A * 4);
      c.save();
      c.translate(0, bob);
      // крылья
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 7, -12);
        c.scale(sd, 1);
        c.rotate(-fl * 0.55);
        c.scale(1, 0.75 + abs(fl) * 0.25);
        const wing = K.path((cc) => {
          cc.moveTo(0, -3);
          cc.lineTo(12, -11);
          cc.lineTo(26, -10);
          cc.lineTo(34, -2);
          cc.quadraticCurveTo(28, -1, 27, 4);
          cc.quadraticCurveTo(22, 1, 19, 7);
          cc.quadraticCurveTo(14, 3, 10, 8);
          cc.quadraticCurveTo(6, 3, 0, 5);
          cc.closePath();
        }, [0, -11, 34, 8]);
        K.part(c, wing, C.wing, { so: 0.18, alpha: 0.95 });
        K.line(c, [0, -3, 12, -11, 26, -10, 34, -2], C.bone, 1.4);
        K.line(c, [12, -11, 19, 7], C.bone, 0.8);
        K.line(c, [12, -11, 27, 4], C.bone, 0.8);
        K.line(c, [12, -11, 10, 8], C.bone, 0.8);
        K.part(c, K.poly([12, -11, 13.5, -14.5, 14.2, -10]), '#e8d8ea', { so: 0.2, lw: 0.5 });
        c.restore();
      }
      // лапки
      K.part(c, K.limb(-3, -4, -3.4, 2, 1.1, 0.9), C.fur, { so: 0.3, lw: 1 });
      K.part(c, K.limb(3, -4, 3.4, 2, 1.1, 0.9), C.fur, { so: 0.3, lw: 1 });
      // тело
      K.part(c, K.blob([-8, -16, -9, -8, -5, -2, 0, -1, 5, -2, 9, -8, 8, -16, 0, -19]), C.fur, { so: 0.2 });
      K.part(c, K.ell(0, -8.5, 4.6, 5.6), C.belly, { so: 0.25, lw: 1 });
      // уши
      for (const sd of [-1, 1]) {
        K.part(c, K.poly([sd * 3, -23, sd * 9.5, -35, sd * 10.5, -21]), C.fur, { so: 0.25 });
        K.fill(c, K.poly([sd * 4.8, -23.6, sd * 9, -31.2, sd * 9.4, -22.8]), C.ear);
      }
      // голова
      K.part(c, K.blob([-9, -21, -8.4, -27, -3, -30, 3, -30, 8.4, -27, 9, -21, 5, -16.6, 0, -15.6, -5, -16.6]), C.fur, { so: 0.18 });
      K.glowEye(c, -3.8, -23.4, 2.6, C.eye, '#ffe0e0');
      K.glowEye(c, 3.8, -23.4, 2.6, C.eye, '#ffe0e0');
      K.part(c, K.blob([-1.6, -21.6, 1.6, -21.6, 2.2, -19.4, 0, -18.4, -2.2, -19.4]), K.light(C.fur, 0.2), { so: 0.25, lw: 0.7 });
      const mo = A > 0 ? A * 2.5 : 0.6;
      K.part(c, K.ell(0, -17.4 + mo * 0.3, 2.8, 0.8 + mo * 0.5), '#2a0a18', { so: 0, ho: 0, lw: 0.6 });
      K.fill(c, K.poly([-2, -17.8, -1, -17.8, -1.5, -15.4]), '#ffffff');
      K.fill(c, K.poly([1, -17.8, 2, -17.8, 1.5, -15.4]), '#ffffff');
      c.restore();
    }
  };

  // ===========================================================================
  // 6. Паучиха
  // ===========================================================================
  const SP = { body: '#2b2238', bodyL: '#4a3a5e', mark: '#8cff5a', eye: '#b6ff6a', fang: '#e8e0d0', hair: '#1a1424' };
  M.spider = {
    box: { w: 100, h: 72, ox: 50, oy: 66 },
    anims: { walk: 8, atk: 6 },
    shadow: 22,
    draw(c, anim, t, o) {
      const C = SP;
      const sc = (o && o.small) ? 1 : 1;
      const walk = anim === 'walk';
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const bob = walk ? -abs(sin(t * TAU * 2)) * 1.2 : 0;
      c.save();
      c.scale(sc, sc);
      // брюшко
      K.part(c, K.ell(0, -30 + bob, 15, 12.5), C.body, {
        so: 0.22, gloss: 0.35, tex(cc) {
          K.fill(cc, K.poly([0, -40, 4, -33, 0, -27, -4, -33]), C.mark);
          K.fill(cc, K.circ(-7, -34, 1.6), C.mark);
          K.fill(cc, K.circ(7, -34, 1.6), C.mark);
          K.speckle(cc, SS.util.rng(4), [-14, -40, 14, -20], 14, C.hair, 0.5, 1, 0.8);
        }
      });
      K.glow(c, 0, -33, 9, C.mark, 0.25);
      // лапы: 4 с каждой стороны
      const legs = [[-0.5, 27, 0], [-0.12, 29, 0.5], [0.25, 27, 0], [0.6, 22, 0.5]];
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const [ang, len, ph] = legs[i];
          const lift = walk ? max(0, sin((t + ph + (sd > 0 ? 0.5 : 0)) * TAU)) : A > 0 && i < 2 ? A : 0;
          const bx = sd * 6, by = -16 + bob;
          const kx = bx + sd * cos(ang) * len * 0.62, ky = by - 9 - lift * 3 + sin(ang) * 6;
          const fx = bx + sd * cos(ang) * len, fy = -1 - i * 0.6 - lift * 4 + (i > 2 ? -2 : 0);
          K.part(c, K.limb(bx, by, kx, ky, 2.1, 1.8), C.bodyL, { so: 0.3, lw: 1.3 });
          K.part(c, K.limb(kx, ky, fx, fy, 1.8, 0.9), C.body, { so: 0.3, lw: 1.3 });
          K.line(c, [kx + sd * 1, ky - 1.5, kx + sd * 2.4, ky - 3.2], C.hair, 0.6);
        }
      }
      // головогрудь
      c.save();
      c.translate(0, bob + (A > 0 ? A * 2 : 0));
      K.part(c, K.blob([-9, -19, -8, -13, -4, -9, 0, -8.4, 4, -9, 8, -13, 9, -19, 5, -23, 0, -24, -5, -23]), C.bodyL, { so: 0.2 });
      // глаза
      K.glowEye(c, -3, -17.5, 2.4, C.eye, '#f6ffe0');
      K.glowEye(c, 3, -17.5, 2.4, C.eye, '#f6ffe0');
      for (const [x, y] of [[-6, -20.2], [6, -20.2], [-1.6, -21.4], [1.6, -21.4]]) K.glowEye(c, x, y, 1.2, C.eye, '#ffffff');
      // хелицеры
      const op = A > 0 ? A * 0.5 : walk ? sin(t * TAU * 2) * 0.08 : 0;
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 2.6, -11);
        c.rotate(sd * (0.25 + op));
        K.part(c, K.blob([0, 0, sd * 2.6, 0.4, sd * 2.2, 5, sd * 0.2, 7.4, -sd * 0.6, 4]), C.fang, { so: 0.3, lw: 0.9, olc: '#4a4038' });
        c.restore();
      }
      if (A > 0.3) K.glow(c, 0, -3, 4, C.mark, 0.7);
      c.restore();
      c.restore();
    }
  };

  // ===========================================================================
  // 7. Орк-громила
  // ===========================================================================
  const OR = { skin: '#7d9147', tusk: '#f3ead2', iron: '#6d7480', rust: '#9b5b3a', leather: '#6b4128', cloth: '#5a3a24', club: '#7a4a28', hair: '#1f1a14', eye: '#ff4a2a', fur: '#8a7a64' };
  M.orc = {
    box: { w: 112, h: 112, ox: 54, oy: 106 },
    anims: { walk: 8, atk: 6 },
    shadow: 22,
    draw(c, anim, t) {
      const C = OR;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.45, 0.62);
      const bob = walk ? -abs(s) * 2.4 : A > 0 ? A * 3 : -A;
      const roll = walk ? -s * 0.05 : 0;
      footFront(c, -9, walk ? max(0, s) : 0, C.skin, { hip: -26, thigh: 5.6, shin: 4.6, footW: 7.6, footH: 4, foot: C.fur, liftH: 6 });
      footFront(c, 9, walk ? max(0, -s) : 0, C.skin, { hip: -26, thigh: 5.6, shin: 4.6, footW: 7.6, footH: 4, foot: C.fur, liftH: 6 });
      c.save();
      c.translate(0, bob);
      c.rotate(roll);
      // левая рука (свисает)
      c.save();
      c.translate(-17, -55);
      c.rotate(0.3 + (walk ? s * 0.25 : A * -0.2));
      K.part(c, K.limb(0, 0, -2, 15, 5, 4.4), C.skin, { so: 0.3 });
      K.part(c, K.limb(-2, 15, -1, 27, 4.4, 4), C.skin, { so: 0.3 });
      K.part(c, K.rrect(-6.4, 16, 9.6, 6, 2), C.leather, { so: 0.3 });
      K.part(c, K.circ(-1, 29.5, 5), C.skin, { so: 0.3 });
      c.restore();
      // набедренная повязка
      K.part(c, K.blob([-16, -32, -15, -19, -6, -15, 0, -19, 6, -15, 15, -19, 16, -32]), C.cloth, { so: 0.2 });
      // туловище с животом
      K.part(c, K.blob([-15, -63, -19, -50, -18, -36, -9, -28, 0, -27, 9, -28, 18, -36, 19, -50, 15, -63, 0, -66]), C.skin, {
        so: 0.2, tex(cc) {
          K.line(cc, [-6, -48, -2, -46, 2, -46, 6, -48], K.pal(C.skin).sh, 1, { smooth: true });
          K.line(cc, [-8, -38, 0, -34, 8, -38], K.pal(C.skin).sh, 1, { smooth: true });
          K.line(cc, [8, -60, 13, -50], K.light(C.skin, 0.3), 1, { alpha: 0.5 });
        }
      });
      // ремни крест-накрест
      K.part(c, K.poly([-15, -62, -11, -63, 16, -34, 12, -32]), C.leather, { so: 0.3 });
      K.part(c, K.rrect(-18.5, -35, 37, 6, 2), C.leather, { so: 0.3 });
      // пряжка-череп
      K.part(c, K.blob([-4, -35.4, -4.4, -31, -2, -28.6, 2, -28.6, 4.4, -31, 4, -35.4, 0, -36.6]), '#e8e0cc', { so: 0.3, lw: 1 });
      K.fill(c, K.ell(-1.6, -32.6, 1, 1.2), '#2a1a14');
      K.fill(c, K.ell(1.6, -32.6, 1, 1.2), '#2a1a14');
      // наплечник с шипами
      c.save();
      c.translate(-15, -61);
      for (const a of [-2.2, -1.6, -1.0]) {
        K.part(c, K.poly([cos(a) * 6 - 1.6, sin(a) * 6, cos(a) * 14, sin(a) * 14, cos(a) * 6 + 1.6, sin(a) * 6]), '#d8d8d0', { so: 0.3, lw: 1 });
      }
      K.part(c, K.ell(0, 0, 10, 7.5, -0.2), C.iron, { so: 0.25, gloss: 0.35, tex(cc) { K.speckle(cc, SS.util.rng(2), [-9, -6, 9, 6], 8, C.rust, 0.6, 1.4, 0.8); } });
      K.part(c, K.circ(0, 0, 1.8), '#b8bcc4', { so: 0.3, lw: 0.8 });
      c.restore();
      // голова
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.5) * 0.6 : A * 1.5);
      K.soft(c, 0, -63, 12, 3, '#170d2b', 0.35);
      // уши
      for (const sd of [-1, 1]) {
        K.part(c, K.poly([sd * 10, -76, sd * 19, -82, sd * 11, -71]), C.skin, { so: 0.25 });
      }
      K.part(c, K.circ(17.4, -77.6, 1.8), '#e0b24a', { so: 0.3, lw: 0.7 });
      const head = K.blob([-11, -72, -10, -82, -4, -86, 4, -86, 10, -82, 11, -72, 12, -66, 7, -61, 0, -60, -7, -61, -12, -66]);
      K.part(c, head, C.skin, { so: 0.16 });
      // пучок волос
      K.part(c, K.blob([-3.4, -85, -2.6, -91, 0, -93, 2.6, -91, 3.4, -85]), C.hair, { so: 0.25, lw: 1 });
      K.part(c, K.ell(0, -84.6, 4.2, 1.6), '#b8862a', { so: 0.3, lw: 0.8 });
      // брови, глаза
      K.part(c, K.poly([-10, -78.6, -2, -76, -2.6, -74, -10.2, -75.6]), K.dark(C.skin, 0.4), { so: 0, ho: 0, lw: 0.8 });
      K.part(c, K.poly([10, -78.6, 2, -76, 2.6, -74, 10.2, -75.6]), K.dark(C.skin, 0.4), { so: 0, ho: 0, lw: 0.8 });
      K.glowEye(c, -5.6, -73.2, 1.8, C.eye, '#fff0c0');
      K.glowEye(c, 5.6, -73.2, 1.8, C.eye, '#fff0c0');
      // шрам
      K.line(c, [4, -82, 9, -70], '#c48a7a', 1, { alpha: 0.9 });
      K.line(c, [5, -79, 7.4, -79.6], '#c48a7a', 0.7);
      K.line(c, [6, -75, 8.4, -75.6], '#c48a7a', 0.7);
      // нос и челюсть с клыками
      K.part(c, K.blob([-3, -72, 3, -72, 4, -68, 0, -66.6, -4, -68]), K.dark(C.skin, 0.08), { so: 0.3 });
      K.fill(c, K.ell(-1.6, -67.8, 0.8, 0.6), '#2a2a14');
      K.fill(c, K.ell(1.6, -67.8, 0.8, 0.6), '#2a2a14');
      K.part(c, K.blob([-7, -64.6, 0, -63.6, 7, -64.6, 5, -61.4, 0, -60.8, -5, -61.4]), '#3a1418', { so: 0, ho: 0, lw: 1 });
      for (const sd of [-1, 1]) K.part(c, K.poly([sd * 3, -62, sd * 6, -62.4, sd * 5.4, -68]), C.tusk, { so: 0.2, ho: 0.15, lw: 0.8 });
      c.restore();
      // правая рука с дубиной
      const ra = A < 0 ? U.lerp(-0.6, -2.6, -A) : U.lerp(-0.6, 0.9, A);
      c.save();
      c.translate(16, -57);
      c.rotate(walk ? -0.6 + s * 0.06 : ra);
      K.part(c, K.limb(0, 0, 6, 12, 5, 4.4), C.skin, { so: 0.3 });
      c.translate(6, 12);
      c.rotate(-1.1);
      K.part(c, K.limb(0, 0, 0, 12, 4.4, 4), C.skin, { so: 0.3 });
      c.translate(0, 13);
      // дубина
      c.save();
      c.rotate(-2.2);
      K.part(c, K.blob([-3, 2.4, -3, -2.4, 10, -3.4, 24, -6.8, 32, -6, 34, 0, 32, 6, 24, 6.8, 10, 3.4]), C.club, {
        so: 0.28, tex(cc) {
          K.line(cc, [4, 0, 30, 0], K.pal(C.club).sh, 0.8);
          K.line(cc, [12, -2, 22, -3.6], K.light(C.club, 0.3), 0.8, { alpha: 0.6 });
        }
      });
      for (const [x, y, a] of [[20, -6.4, -1.6], [27, -6.4, -1.4], [31, 0, 0], [27, 6.4, 1.4], [20, 6.4, 1.6], [24, -1, -0.6]]) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        K.part(c, K.poly([-1.8, 0, 0, -5, 1.8, 0]), '#c9cdd4', { so: 0.3, lw: 0.8 });
        c.restore();
      }
      c.restore();
      K.part(c, K.circ(0, 0, 5), C.skin, { so: 0.3 });
      c.restore();
      c.restore();
      if (!walk && A > 0.5) {
        for (let i = 0; i < 5; i++) K.part(c, K.circ(-14 + i * 7 + 30, -4 - (i % 2) * 3, 3 + (i % 3)), '#cbb79a', { alpha: 0.6 * A, so: 0.2, ol: false });
      }
    }
  };

  // ===========================================================================
  // 8. Культист Бездны
  // ===========================================================================
  const CU = { robe: '#8a1f3a', robeD: '#5c1428', gold: '#e3b450', mask: '#efe6d6', eye: '#c06bff', staff: '#3a2a3a', orb: '#d9b3ff', hand: '#d6c4cc' };
  M.cultist = {
    box: { w: 88, h: 100, ox: 42, oy: 94 },
    anims: { walk: 8, atk: 6 },
    shadow: 15,
    draw(c, anim, t) {
      const C = CU;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const cast = walk ? 0 : t < 0.4 ? U.smooth(t / 0.4) : t < 0.7 ? 1 : 1 - U.smooth((t - 0.7) / 0.3);
      const bob = walk ? sin(t * TAU * 2) * 0.8 : -cast * 1.5;
      c.save();
      c.translate(0, bob);
      // посох (сзади справа)
      c.save();
      c.translate(15, -32);
      c.rotate(0.08 - cast * 0.25 + (walk ? s * 0.03 : 0));
      K.part(c, K.path((cc) => {
        cc.moveTo(-1.4, 30);
        cc.bezierCurveTo(-2.6, 10, 1.6, -10, -0.6, -38);
        cc.lineTo(1.6, -38);
        cc.bezierCurveTo(3.6, -10, -0.2, 10, 1.4, 30);
        cc.closePath();
      }, [-2.6, -38, 3.6, 30]), C.staff, { so: 0.3 });
      // когти-держатель и глаз-сфера
      for (const a of [-2.4, -1.57, -0.74]) K.part(c, K.limb(0.4, -38, 0.4 + cos(a) * 6.5, -38 + sin(a) * 6.5 - 2, 1.1, 0.5), C.staff, { so: 0.3, lw: 1 });
      const oy = -46 + sin(t * TAU) * 1.2;
      K.glow(c, 0.4, oy, 11 + cast * 8, C.eye, 0.5 + cast * 0.4);
      K.part(c, K.circ(0.4, oy, 5.2), C.orb, { so: 0.2, gloss: 0.7, lw: 1.1 });
      K.part(c, K.ell(0.4, oy + 0.4, 2.4, 3.2), '#7a2ad8', { so: 0, ho: 0, lw: 0.6 });
      K.fill(c, K.ell(0.4, oy + 0.4, 0.7, 2.4), '#14061e');
      c.restore();
      // роба
      const hem = walk ? s * 1.6 : 0;
      K.part(c, K.blob([-11, -50, -14, -30, -17 - hem * 0.4, -4, -15, 0, -8, -1.6, 0, 0, 8, -1.6, 15, 0, 17 - hem * 0.2, -4, 14, -30, 11, -50, 0, -53]), C.robe, {
        so: 0.2, tex(cc) {
          K.line(cc, [-17 - hem * 0.4, -3.4, -8, -2, 0, -0.6, 8, -2, 17, -3.4], C.gold, 1.6, { smooth: true });
          K.line(cc, [0, -46, 0, -2], C.gold, 1.4);
          for (const y of [-34, -22, -10]) {
            K.line(cc, [-2.4, y, 0, y - 2.4, 2.4, y, 0, y + 2.4, -2.4, y], C.gold, 0.8);
          }
          K.line(cc, [-7, -44, -10, -6], K.pal(C.robe).sh, 0.8, { alpha: 0.6 });
          K.line(cc, [7, -44, 10, -6], K.pal(C.robe).sh, 0.8, { alpha: 0.6 });
        }
      });
      // пояс с подвеской
      K.part(c, K.rrect(-11.5, -33, 23, 3, 1.4), '#3a1420', { so: 0.3 });
      K.line(c, [-6, -30, -6.4, -24], C.gold, 0.8);
      K.part(c, K.circ(-6.4, -22.6, 2), C.gold, { so: 0.3, lw: 0.7 });
      K.fill(c, K.circ(-6.4, -22.6, 0.8), C.eye);
      // руки
      c.save();
      c.translate(-11, -45);
      c.rotate(0.35 - cast * 1.4 + (walk ? s * 0.08 : 0));
      K.part(c, K.blob([-3.4, 0, 3.4, 0, 4.6, 12, 0, 14, -4.6, 12]), C.robe, { so: 0.25 });
      K.part(c, K.ell(0, 15, 2.6, 2.8), C.hand, { so: 0.3 });
      for (let i = -1; i <= 1; i++) K.line(c, [i * 1.2, 16.4, i * 1.4, 19], C.hand, 1);
      if (cast > 0.2) {
        K.glow(c, 0, 18, 9 * cast, C.eye, 0.8);
        K.part(c, K.blob([0, 13, 2.6, 17, 1.4, 21, 0, 25 * cast + 2, -1.4, 21, -2.6, 17]), '#e2b8ff', { so: 0.2, alpha: 0.8 * cast, lw: 0.8, olc: '#8a3ad8' });
      }
      c.restore();
      c.save();
      c.translate(11, -45);
      c.rotate(-0.3 - cast * 0.3);
      K.part(c, K.blob([-3.4, 0, 3.4, 0, 4.6, 12, 0, 14, -4.6, 12]), C.robe, { so: 0.25 });
      K.part(c, K.ell(1.6, 13.6, 2.6, 2.8), C.hand, { so: 0.3 });
      c.restore();
      // капюшон и маска
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.5) * 0.4 : -cast);
      K.part(c, K.blob([-12, -50, -13, -62, -8, -72, 0, -76, 8, -72, 13, -62, 12, -50, 6, -47, 0, -48.6, -6, -47]), C.robe, { so: 0.2, tex(cc) { K.line(cc, [-11.4, -51, -6, -47.6, 0, -49, 6, -47.6, 11.4, -51], C.gold, 1.2, { smooth: true }); } });
      K.part(c, K.blob([-8, -52, -8.6, -62, -4, -68.6, 4, -68.6, 8.6, -62, 8, -52, 0, -50]), '#14060e', { so: 0, ho: 0, lw: 1 });
      const mask = K.blob([-6, -55, -6.6, -62.6, -3, -66.6, 3, -66.6, 6.6, -62.6, 6, -55, 2.6, -51.4, 0, -50.6, -2.6, -51.4]);
      K.part(c, mask, C.mask, {
        so: 0.22, ho: 0.1, tex(cc) {
          K.line(cc, [0, -66.6, 0, -63], '#9a8a7a', 0.7);
          K.line(cc, [-3, -54, 3, -54], '#9a8a7a', 0.7);
          K.line(cc, [-1.6, -55.4, -1.6, -52.6], '#9a8a7a', 0.6);
          K.line(cc, [1.6, -55.4, 1.6, -52.6], '#9a8a7a', 0.6);
        }
      });
      K.fill(c, K.poly([-5, -61, -1.2, -60, -1.6, -57.4, -4.6, -58.2]), '#14060e');
      K.fill(c, K.poly([5, -61, 1.2, -60, 1.6, -57.4, 4.6, -58.2]), '#14060e');
      K.glowEye(c, -3, -59, 1.5 + cast * 0.6, C.eye, '#ffffff');
      K.glowEye(c, 3, -59, 1.5 + cast * 0.6, C.eye, '#ffffff');
      c.restore();
      c.restore();
      if (cast > 0.6) {
        c.save();
        c.globalAlpha = (cast - 0.6) * 2.4;
        c.beginPath();
        c.ellipse(0, -2, 24 * cast, 7 * cast, 0, 0, TAU);
        c.lineWidth = 1.6;
        c.strokeStyle = '#d9a2ff';
        c.stroke();
        c.restore();
      }
    }
  };

  // ===========================================================================
  // 9. Скелет-щитоносец
  // ===========================================================================
  const SK = { bone: '#ece4d0', boneD: '#bfb39a', rust: '#8a6a52', iron: '#7c8088', shield: '#8a5a35', sash: '#a8323a', eye: '#5fd0ff', blade: '#b8bec6' };
  function bone(c, x1, y1, x2, y2, r) {
    K.part(c, K.limb(x1, y1, x2, y2, r, r * 0.85), SK.bone, { so: 0.3, lw: 1.2 });
    K.part(c, K.circ(x2, y2, r * 1.25), SK.bone, { so: 0.3, lw: 1.1 });
  }
  M.skeleton = {
    box: { w: 92, h: 96, ox: 46, oy: 90 },
    anims: { walk: 8, atk: 6 },
    shadow: 15,
    draw(c, anim, t) {
      const C = SK;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.42, 0.62);
      const bob = walk ? -abs(s) * 1.6 : A > 0 ? A * 1.5 : 0;
      // ноги-кости
      for (const [x, l] of [[-5, walk ? max(0, s) : 0], [5, walk ? max(0, -s) : 0]]) {
        const ky = -14 - l * 2, fy = -2.2 - l * 4;
        bone(c, x * 0.8, -26, x, ky, 1.6);
        bone(c, x, ky, x * 1.1, fy - 1, 1.4);
        K.part(c, K.blob([x * 1.1 - 3.6, fy - 1, x * 1.1 + 3.6, fy - 1, x * 1.1 + 4.2, fy + 2, x * 1.1 - 4.2, fy + 2]), C.bone, { so: 0.3, lw: 1.1 });
      }
      c.save();
      c.translate(0, bob);
      c.rotate(walk ? -s * 0.04 : 0);
      // таз и позвоночник
      K.part(c, K.blob([-7, -30, -8, -25.5, -3, -23, 0, -25, 3, -23, 8, -25.5, 7, -30, 0, -31.6]), C.bone, { so: 0.25, lw: 1.2 });
      for (let i = 0; i < 3; i++) K.part(c, K.rrect(-1.6, -36 - i * 3.6, 3.2, 3, 1.2), C.bone, { so: 0.3, lw: 1 });
      // рваный кушак
      K.part(c, K.poly([-8, -32, 8, -32, 9, -28.5, 5, -27, 6, -20 + (walk ? s : 0), 3, -24, 0, -27.5, -8.6, -28.6]), C.sash, { so: 0.22, lw: 1.1 });
      // грудная клетка
      const cage = K.blob([-9, -48, -10, -41, -7, -35.6, 0, -34.8, 7, -35.6, 10, -41, 9, -48, 0, -50.4]);
      K.part(c, cage, '#2a2232', { so: 0, ho: 0, lw: 1.2 });
      for (let i = 0; i < 4; i++) {
        const y = -47 + i * 3.2;
        K.line(c, [-1.6, y, -6 + i * 0.4, y - 0.6, -9 + i * 0.6, y + 1.8], C.bone, 1.7, { smooth: true });
        K.line(c, [1.6, y, 6 - i * 0.4, y - 0.6, 9 - i * 0.6, y + 1.8], C.bone, 1.7, { smooth: true });
      }
      K.part(c, K.rrect(-1.6, -50, 3.2, 14, 1.4), C.bone, { so: 0.3, lw: 1 });
      // рука с мечом (правая, за щитом не видна)
      const ra = A < 0 ? U.lerp(0.2, -2.4, -A) : U.lerp(0.2, 1.1, A);
      c.save();
      c.translate(9, -47);
      c.rotate(walk ? 0.2 - s * 0.2 : ra);
      bone(c, 0, 0, 2, 9, 1.4);
      c.translate(2, 9);
      c.rotate(walk ? -0.6 : -0.9 - (A < 0 ? -A * 0.4 : 0));
      bone(c, 0, 0, 0.6, 8, 1.3);
      c.translate(0.6, 9);
      c.save();
      c.rotate(-1.35);
      K.part(c, K.rrect(-1.2, -1.5, 5, 3, 1), '#5a3a24', { so: 0.3 });
      K.part(c, K.rrect(3.6, -4, 1.8, 8, 0.8), C.iron, { so: 0.3 });
      K.part(c, K.poly([5.4, -1.8, 19, -2.2, 21, 0, 19, 2, 5.4, 1.8]), C.blade, {
        so: 0.3, ho: 0.15, tex(cc) {
          K.fill(cc, K.poly([11, -2.4, 12.4, -0.8, 13.6, -2.4]), '#2a2232');
          K.speckle(cc, SS.util.rng(8), [6, -2, 19, 2], 5, C.rust, 0.3, 0.8, 0.9);
        }
      });
      c.restore();
      K.part(c, K.circ(0, 0, 1.9), C.bone, { so: 0.3, lw: 1 });
      c.restore();
      if (!walk && t > 0.45 && t < 0.75) K.swoosh(c, 8, -44, 18, -2.2, 0.9, 3, '#dff3ff', 0.7);

      // череп в шлеме
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2) * 0.6 : 0);
      c.rotate(walk ? s * 0.05 : A * 0.05);
      const skull = K.blob([-8, -58, -8.4, -65, -4, -69.6, 4, -69.6, 8.4, -65, 8, -58, 5.4, -54.6, 0, -53.6, -5.4, -54.6]);
      K.part(c, skull, C.bone, { so: 0.18, tex(cc) { K.line(cc, [5, -66, 3, -62, 4.6, -60], C.boneD, 0.7); } });
      K.fill(c, K.ell(-3.4, -60.6, 2.4, 2.8), '#1a1424');
      K.fill(c, K.ell(3.4, -60.6, 2.4, 2.8), '#1a1424');
      K.glowEye(c, -3.4, -60.4, 1.4, C.eye, '#ffffff');
      K.glowEye(c, 3.4, -60.4, 1.4, C.eye, '#ffffff');
      K.fill(c, K.poly([0, -58.4, 1.2, -56, -1.2, -56]), '#1a1424');
      // челюсть (клацает)
      const jaw = walk ? abs(sin(t * TAU * 2)) * 1.2 : A > 0 ? A * 2 : 0;
      K.part(c, K.blob([-5, -54.4, 5, -54.4, 4.4, -50.6 + jaw * 0.5, 0, -49.6 + jaw, -4.4, -50.6 + jaw * 0.5]), C.bone, { so: 0.25, lw: 1.1 });
      for (let i = -2; i <= 2; i++) K.line(c, [i * 1.7, -55.2, i * 1.7, -53.2], '#7a6e5e', 0.6);
      // шлем
      K.part(c, K.blob([-9.4, -62.4, -9, -68.6, -4, -73, 4, -73, 9, -68.6, 9.4, -62.4, 0, -64.6]), C.iron, {
        so: 0.22, gloss: 0.3, tex(cc) {
          K.speckle(cc, SS.util.rng(6), [-9, -73, 9, -62], 9, C.rust, 0.6, 1.4, 0.85);
          K.line(cc, [0, -73, 0, -64.6], '#9aa0aa', 0.8);
        }
      });
      K.part(c, K.blob([-10.6, -63.4, 0, -65.4, 10.6, -63.4, 10, -61.4, 0, -63, -10, -61.4]), K.dark(C.iron, 0.1), { so: 0.3, lw: 1 });
      c.restore();

      // круглый щит (левая рука)
      c.save();
      c.translate(-8, -36 + (walk ? -s * 0.6 : 0));
      c.rotate(-0.08 + (A > 0 ? -A * 0.1 : 0));
      K.part(c, K.circ(0, 0, 11.5), C.iron, { so: 0.2, gloss: 0.3 });
      K.part(c, K.circ(0, 0, 9.6), C.shield, {
        so: 0.2, tex(cc) {
          for (const x of [-5, 0, 5]) K.line(cc, [x, -10, x, 10], K.pal(C.shield).sh, 0.9);
          // выцветший знак-череп
          cc.globalAlpha = 0.6;
          K.fill(cc, K.circ(0, -1.4, 3.6), '#c9b79a');
          K.fill(cc, K.rrect(-2.4, 1, 4.8, 3, 1), '#c9b79a');
          K.fill(cc, K.circ(-1.3, -1.6, 1), C.shield);
          K.fill(cc, K.circ(1.3, -1.6, 1), C.shield);
          cc.globalAlpha = 1;
        }
      });
      K.part(c, K.circ(0, 0, 2.6), K.light(C.iron, 0.2), { so: 0.3, gloss: 0.6, lw: 1 });
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; K.fill(c, K.circ(cos(a) * 10.5, sin(a) * 10.5, 0.7), '#c0c4ca'); }
      c.restore();
      c.restore();
    }
  };

  // ===========================================================================
  // 10. Призрак
  // ===========================================================================
  const WR = { shroud: '#cfe9ff', shroudD: '#7fa6d6', void: '#141c36', eye: '#7ff8ff', chain: '#8a92a6', lamp: '#59ffb8' };
  M.wraith = {
    box: { w: 92, h: 100, ox: 46, oy: 94 },
    anims: { walk: 8, atk: 6 },
    fly: 8,
    shadow: 13,
    draw(c, anim, t, o) {
      const C = WR;
      const walk = anim === 'walk';
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const fl = sin(t * TAU);
      const bob = -8 + fl * 2;
      const ph = o && o.phase ? 0.45 : 1;
      c.save();
      c.globalAlpha *= ph;
      c.translate(0, bob);
      // шлейф
      const w = (i) => sin(t * TAU + i) * 2.4;
      const sh = K.blob([-12, -50, -15, -34, -14, -18, -11 + w(0), -6, -8 + w(1), 2, -5 + w(2), -6, -2 + w(3), 4, 1 + w(4), -6, 4 + w(5), 3, 7 + w(6), -7, 11 + w(1), 0, 14, -16, 15, -34, 12, -50, 0, -56]);
      K.part(c, sh, C.shroud, { grad: ['#e8f6ff', 'rgba(127,166,214,0.25)'], alpha: 0.88, so: 0.18, ho: 0.08, olc: '#5a7ab0', lw: 1.4 });
      K.inside(c, sh, (cc) => {
        K.line(cc, [-6, -40, -8, -10], C.shroudD, 1, { alpha: 0.5 });
        K.line(cc, [6, -40, 8, -12], C.shroudD, 1, { alpha: 0.5 });
      });
      // цепи
      K.line(c, [-12, -30, -4, -26, 6, -28, 13, -24], C.chain, 2.2, { smooth: true, alpha: 0.9 });
      for (let i = 0; i < 6; i++) K.part(c, K.ell(-11 + i * 4.6, -28.4 + sin(i * 1.3) * 1.6, 1.6, 1.1, 0.4), C.chain, { so: 0.3, lw: 0.7 });
      // руки-рукава
      const reach = A > 0 ? A : 0;
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 11, -44);
        c.rotate(sd * (0.5 - reach * 1.2) + (walk ? sin(t * TAU + sd) * 0.12 : 0));
        K.part(c, K.blob([-3.4, 0, 3.4, 0, 5, 13, 0, 16 + w(sd), -5, 13]), C.shroud, { alpha: 0.9, so: 0.22, olc: '#5a7ab0' });
        K.part(c, K.blob([-1.8, 15, 1.8, 15, 2.6, 18, 1.4, 21.6, 0, 19, -1.4, 21.6, -2.6, 18]), '#dfe8f0', { so: 0.25, lw: 0.9, olc: '#5a7ab0' });
        if (sd > 0) {
          // фонарь
          K.line(c, [0, 18, 0, 24], C.chain, 1);
          K.glow(c, 0, 28, 11, C.lamp, 0.6);
          K.part(c, K.rrect(-3.2, 24, 6.4, 7.6, 1.6), '#4a4e5e', { so: 0.25, lw: 1 });
          K.part(c, K.rrect(-2.2, 25.2, 4.4, 5.2, 1), C.lamp, { so: 0, ho: 0.2, gloss: 0.7, lw: 0.6 });
        }
        c.restore();
      }
      // капюшон и лицо-пустота
      K.part(c, K.blob([-11, -50, -12, -60, -7, -69, 0, -72, 7, -69, 12, -60, 11, -50, 0, -47]), C.shroud, { alpha: 0.95, so: 0.2, olc: '#5a7ab0' });
      K.part(c, K.blob([-7.6, -51, -8, -59, -4.6, -65, 0, -66.4, 4.6, -65, 8, -59, 7.6, -51, 0, -49]), C.void, { so: 0, ho: 0, lw: 1, olc: '#3a4a7a' });
      K.glowEye(c, -3.4, -58, 2 + reach, C.eye, '#ffffff');
      K.glowEye(c, 3.4, -58, 2 + reach, C.eye, '#ffffff');
      const mo = A > 0 ? A * 3 : 0.8 + fl * 0.3;
      K.fill(c, K.ell(0, -53, 1.6 + mo * 0.3, mo), '#5fe0ff');
      K.fill(c, K.ell(0, -53, 1 + mo * 0.2, mo * 0.7), '#0a1024');
      c.restore();
    }
  };

  // ===========================================================================
  // 11. Бес-поджигатель (бросает огонь издалека)
  // ===========================================================================
  const IM = { skin: '#e2512f', belly: '#f39a62', wing: '#7a1f2a', horn: '#2a1a1a', eye: '#ffe14a', fire: '#ffb347' };
  function fireball(c, x, y, r, t) {
    K.glow(c, x, y, r * 3, '#ff8a2a', 0.7);
    const fl = K.blob([x, y - r * 2.1 - sin(t * 20) * r * 0.3, x + r * 0.7, y - r * 1.1, x + r * 1.05, y, x + r * 0.7, y + r * 0.8, x, y + r, x - r * 0.7, y + r * 0.8, x - r * 1.05, y, x - r * 0.6, y - r * 1.2]);
    K.part(c, fl, '#ff8a2a', { so: 0.2, ho: 0.25, hlc: '#fff3a0', hla: 1, lw: 0.9, olc: '#b8301a' });
    K.fill(c, K.circ(x, y + r * 0.15, r * 0.5), '#fff6c8');
  }
  SS.art.fireball = fireball;
  M.imp = {
    box: { w: 92, h: 84, ox: 46, oy: 78 },
    anims: { walk: 8, atk: 6 },
    fly: 14,
    shadow: 12,
    draw(c, anim, t) {
      const C = IM;
      const walk = anim === 'walk';
      const fl = sin(t * TAU * (walk ? 1 : 1));
      const thr = walk ? 0 : t < 0.45 ? -U.smooth(t / 0.45) : t < 0.6 ? -1 + 2 * U.smooth((t - 0.45) / 0.15) : 1 - U.smooth((t - 0.6) / 0.4);
      const bob = -14 + fl * 2;
      c.save();
      c.translate(0, bob);
      // крылья
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 6, -30);
        c.scale(sd, 1);
        c.rotate(-0.2 - fl * 0.4);
        const wing = K.path((cc) => {
          cc.moveTo(0, 0);
          cc.lineTo(8, -12);
          cc.lineTo(20, -14);
          cc.quadraticCurveTo(17, -8, 19, -4);
          cc.quadraticCurveTo(14, -5, 13, 0);
          cc.quadraticCurveTo(9, -2, 7, 3);
          cc.closePath();
        }, [0, -14, 20, 3]);
        K.part(c, wing, C.wing, { so: 0.2, lw: 1.3 });
        K.line(c, [0, 0, 8, -12, 20, -14], '#3a0a12', 1.1);
        K.line(c, [8, -12, 13, 0], '#3a0a12', 0.7);
        c.restore();
      }
      // хвост
      c.save();
      c.translate(4, -12);
      c.rotate(sin(t * TAU + 1) * 0.25);
      K.line(c, [0, 0, 8, 4, 12, -2, 16, -6], C.skin, 2.2, { smooth: true });
      K.part(c, K.poly([15, -5, 18, -12, 21, -5, 18, -6]), C.skin, { so: 0.25, lw: 0.9 });
      c.restore();
      // ноги (поджаты)
      K.part(c, K.limb(-4, -14, -5.4, -6, 2.2, 1.8), C.skin, { so: 0.3 });
      K.part(c, K.limb(4, -14, 5.6, -7, 2.2, 1.8), C.skin, { so: 0.3 });
      K.part(c, K.ell(-6, -5, 2.8, 1.6, -0.3), C.horn, { so: 0.2, lw: 0.8 });
      K.part(c, K.ell(6.4, -6, 2.8, 1.6, 0.3), C.horn, { so: 0.2, lw: 0.8 });
      // тело
      K.part(c, K.blob([-7, -30, -8.5, -22, -6, -13, 0, -11.6, 6, -13, 8.5, -22, 7, -30, 0, -32]), C.skin, { so: 0.2 });
      K.part(c, K.ell(0, -20, 4.4, 6), C.belly, { so: 0.25, lw: 1 });
      // левая рука
      K.part(c, K.limb(-7, -28, -11, -20, 2.2, 1.8), C.skin, { so: 0.3 });
      // голова
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2) * 0.4 : thr * -1);
      K.part(c, K.poly([-7, -46, -12, -58, -4.4, -49]), C.horn, { so: 0.25, ho: 0.2, lw: 1 });
      K.part(c, K.poly([7, -46, 12, -58, 4.4, -49]), C.horn, { so: 0.25, ho: 0.2, lw: 1 });
      K.part(c, K.poly([-9, -41, -17, -45, -9.6, -37]), C.skin, { so: 0.25 });
      K.part(c, K.poly([9, -41, 17, -45, 9.6, -37]), C.skin, { so: 0.25 });
      K.part(c, K.blob([-10, -40, -9, -47, -4, -50.6, 4, -50.6, 9, -47, 10, -40, 7, -34, 0, -32, -7, -34]), C.skin, { so: 0.16 });
      K.eye(c, -4, -42, 3, 3.6, { iris: C.eye, irisR: 0.8, slit: true, look: [0, 0.2], lid: 0.15, lidc: K.dark(C.skin, 0.1), olc: '#3a0a0a' });
      K.eye(c, 4, -42, 3, 3.6, { iris: C.eye, irisR: 0.8, slit: true, look: [0, 0.2], lid: 0.15, lidc: K.dark(C.skin, 0.1), olc: '#3a0a0a' });
      K.part(c, K.limb(-7.4, -46.6, -1.6, -44.4, 0.9, 0.6), '#3a0a0a', { so: 0, ho: 0, ol: false });
      K.part(c, K.limb(7.4, -46.6, 1.6, -44.4, 0.9, 0.6), '#3a0a0a', { so: 0, ho: 0, ol: false });
      const grin = K.path((cc) => {
        cc.moveTo(-5.6, -37.4);
        cc.quadraticCurveTo(0, -35.4, 5.6, -37.4);
        cc.quadraticCurveTo(0, -32.4, -5.6, -37.4);
        cc.closePath();
      }, [-5.6, -37.4, 5.6, -32.4]);
      K.part(c, grin, '#3a0a12', { so: 0, ho: 0, lw: 0.8 });
      K.fill(c, K.poly([-4, -37, -2.8, -37, -3.4, -35.2]), '#ffffff');
      K.fill(c, K.poly([2.8, -37, 4, -37, 3.4, -35.2]), '#ffffff');
      K.part(c, K.poly([-1.4, -33.2, 1.4, -33.2, 0, -30]), K.dark(C.skin, 0.3), { so: 0, ho: 0, lw: 0.6 });
      c.restore();
      // правая рука с огнём
      const ra = thr < 0 ? U.lerp(-0.25, -2.4, -thr) : U.lerp(-0.25, 0.4, thr);
      c.save();
      c.translate(7, -28);
      c.rotate(ra);
      K.part(c, K.limb(0, 0, 9, 0, 2.2, 1.8), C.skin, { so: 0.3 });
      K.part(c, K.circ(10, 0, 2.3), C.skin, { so: 0.3 });
      if (walk || t < 0.52) fireball(c, 12.5, -4, 3.6, t);
      c.restore();
      c.restore();
    }
  };

  // ===========================================================================
  // 12. Каменный голем
  // ===========================================================================
  const GO = { stone: '#7d8796', stoneD: '#5e6676', moss: '#6a9a4a', rune: '#ffae42', crystal: '#7fe3ff' };
  function rock(c, b, col, seed, runes) {
    K.part(c, b, col, {
      so: 0.22, ho: 0.08, tex(cc) {
        const r = SS.util.rng(seed);
        const bx = b.b;
        for (let i = 0; i < 3; i++) {
          const x = bx[0] + r() * (bx[2] - bx[0]), y = bx[1] + r() * (bx[3] - bx[1]);
          K.line(cc, [x, y, x + (r() - 0.5) * 6, y + r() * 5, x + (r() - 0.5) * 8, y + 4 + r() * 4], K.dark(col, 0.35), 0.7);
        }
        if (runes) {
          const x = (bx[0] + bx[2]) / 2, y = (bx[1] + bx[3]) / 2;
          K.line(cc, [x - 3, y - 3, x, y + 2, x + 3, y - 3], GO.rune, 1.1);
          K.line(cc, [x, y + 2, x, y + 5], GO.rune, 1.1);
        }
      }
    });
  }
  M.golem = {
    box: { w: 124, h: 124, ox: 62, oy: 118 },
    anims: { walk: 8, atk: 6 },
    shadow: 26,
    draw(c, anim, t) {
      const C = GO;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.5, 0.66);
      const bob = walk ? -abs(s) * 3 : A > 0 ? A * 4 : A * -1.5;
      const roll = walk ? -s * 0.04 : 0;
      // ноги-столбы
      for (const [x, l] of [[-11, walk ? max(0, s) : 0], [11, walk ? max(0, -s) : 0]]) {
        rock(c, K.blob([x - 7, -26 - l * 4, x + 7, -26 - l * 4, x + 8, -10 - l * 4, x + 9.6, -1 - l * 5, x - 9.6, -1 - l * 5, x - 8, -10 - l * 4]), C.stoneD, 11 + x, false);
      }
      c.save();
      c.translate(0, bob);
      c.rotate(roll);
      // руки
      const up = A < 0 ? -A : 0, smash = A > 0 ? A : 0;
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 22, -66);
        c.rotate(sd * (0.25 - up * 2.2 + smash * 0.4) + (walk ? s * sd * 0.12 : 0));
        rock(c, K.blob([-6.5, -6, 6.5, -6, 8, 8, 6, 17, -6, 17, -8, 8]), C.stone, 21 + sd, false);
        rock(c, K.blob([-8.5, 16, 8.5, 16, 10.5, 27, 7, 35, -7, 35, -10.5, 27]), C.stone, 31 + sd, sd > 0);
        c.restore();
      }
      // торс-валун
      rock(c, K.blob([-20, -76, -26, -60, -24, -40, -14, -28, 0, -25, 14, -28, 24, -40, 26, -60, 20, -76, 0, -81]), C.stone, 5, false);
      // светящаяся трещина-руна в груди
      K.glow(c, 0, -54, 16, C.rune, 0.45);
      K.line(c, [-6, -64, -2, -56, -7, -50, 0, -42, 5, -50, 2, -57, 6, -64], C.rune, 2.4);
      K.line(c, [-6, -64, -2, -56, -7, -50, 0, -42, 5, -50, 2, -57, 6, -64], '#fff3c4', 0.9);
      // мох на плечах
      K.part(c, K.blob([-24, -70, -20, -78, -10, -81, -6, -76, -12, -73, -18, -70]), C.moss, { so: 0.25, lw: 1.1 });
      K.part(c, K.blob([24, -70, 20, -78, 12, -80.6, 8, -77, 14, -73, 19, -70]), C.moss, { so: 0.25, lw: 1.1 });
      // кристаллы
      for (const [x, y, a, h] of [[-19, -78, -0.4, 12], [-14, -80, -0.1, 9], [17, -79, 0.35, 11]]) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        K.part(c, K.poly([0, -h, 2.6, -h * 0.4, 2, 0, -2, 0, -2.6, -h * 0.4]), C.crystal, { so: 0.3, ho: 0.2, hlc: '#ffffff', gloss: 0.5, lw: 1 });
        c.restore();
      }
      K.glow(c, -16, -86, 8, C.crystal, 0.4);
      // голова
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.6) * 0.6 : smash * 2);
      rock(c, K.blob([-9, -80, -10, -88, -5, -93, 5, -93, 10, -88, 9, -80, 0, -77]), C.stoneD, 3, false);
      K.part(c, K.poly([-10, -88, 10, -88, 8, -85, -8, -85]), K.dark(C.stoneD, 0.2), { so: 0, ho: 0, lw: 1 });
      K.glowEye(c, -4, -84, 1.9, C.rune, '#fff6d0');
      K.glowEye(c, 4, -84, 1.9, C.rune, '#fff6d0');
      c.restore();
      c.restore();
      if (!walk && A > 0.55) {
        for (let i = 0; i < 7; i++) K.part(c, K.circ(-30 + i * 10, -3 - (i % 2) * 4, 4 + (i % 3)), '#b9b1a4', { alpha: 0.55 * A, so: 0.2, ol: false });
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
