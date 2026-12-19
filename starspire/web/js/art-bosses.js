/* Звёздный шпиль — боссы (каждая десятая волна). Тот же формат, что у мобов, но крупнее. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit;
  const U = SS.util;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
  SS.art = SS.art || {};
  const B = SS.art.bosses = {};
  const foot = SS.art.mobs._footFront;

  // ===========================================================================
  // Король гоблинов Грызлак
  // ===========================================================================
  const GK = { skin: '#79b84a', inner: '#c98a7a', robe: '#6c2a8e', ermine: '#fbf6ee', gold: '#ffc93d', ruby: '#e8304a', sapph: '#3a7bff', mouth: '#4a1420', belt: '#4a2a1a' };
  B.goblinKing = {
    box: { w: 168, h: 156, ox: 84, oy: 150 },
    anims: { walk: 8, atk: 6 },
    shadow: 34,
    draw(c, anim, t) {
      const C = GK;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.45, 0.62);
      const roll = walk ? -s * 0.07 : A * 0.04;
      const bob = walk ? -abs(s) * 2.6 : A > 0 ? A * 3 : 0;
      // мантия сзади
      c.save();
      c.translate(0, bob * 0.5);
      c.rotate(roll * 0.5);
      K.part(c, K.blob([-26, -86, -36, -60, -42 - s * 2, -20, -44 - s * 3, -2, -20, 0.6, 0, -1, 20, 0.6, 44 - s * 2, -2, 42, -20, 36, -60, 26, -86]), C.robe, {
        so: 0.15, tex(cc) { K.line(cc, [-44, -2, -20, 0.6, 0, -1, 20, 0.6, 44, -2], C.gold, 2.4, { smooth: true }); }
      });
      c.restore();
      // ноги
      foot(c, -13, walk ? max(0, s) : 0, C.skin, { hip: -26, thigh: 7, shin: 6, footW: 10, footH: 5, liftH: 5, toes: true });
      foot(c, 13, walk ? max(0, -s) : 0, C.skin, { hip: -26, thigh: 7, shin: 6, footW: 10, footH: 5, liftH: 5, toes: true });
      c.save();
      c.translate(0, bob);
      c.rotate(roll);
      // левая рука с мешком золота
      c.save();
      c.translate(-27, -70);
      c.rotate(0.5 + (walk ? s * 0.15 : 0));
      K.part(c, K.limb(0, 0, -4, 24, 6, 5), C.skin, { so: 0.3 });
      c.translate(-4, 30);
      K.part(c, K.blob([-3, -6, -11, -2, -12, 9, -6, 15, 4, 15, 10, 9, 9, -2, 3, -6]), '#c49a62', { so: 0.25 });
      K.part(c, K.ell(-3, -7, 4, 2.4, -0.3), C.gold, { so: 0.3, gloss: 0.7, lw: 1 });
      K.part(c, K.ell(3, -7.4, 4, 2.4, 0.3), C.gold, { so: 0.3, gloss: 0.7, lw: 1 });
      K.part(c, K.ell(0, -3, 6.4, 4.4), C.skin, { so: 0.3 });
      c.restore();
      // живот
      K.part(c, K.blob([-24, -88, -32, -66, -31, -40, -20, -24, 0, -20, 20, -24, 31, -40, 32, -66, 24, -88, 0, -93]), C.skin, {
        so: 0.2, tex(cc) {
          K.line(cc, [-3, -45, 0, -43.4, 3, -45], K.pal(C.skin).ol, 1.1, { smooth: true, alpha: 0.6 });
          K.line(cc, [14, -82, 22, -64], K.light(C.skin, 0.35), 1.4, { alpha: 0.5 });
        }
      });
      // жилет
      K.part(c, K.blob([-24, -88, -30, -64, -27, -36, -14, -30, -12, -70, -8, -90]), '#8e2a3a', { so: 0.2 });
      K.part(c, K.blob([24, -88, 30, -64, 27, -36, 14, -30, 12, -70, 8, -90]), '#8e2a3a', { so: 0.2 });
      K.part(c, K.rrect(-30, -36, 60, 7, 3), C.belt, { so: 0.3 });
      K.part(c, K.rrect(-7, -38, 14, 11, 3), C.gold, { so: 0.3, gloss: 0.6, lw: 1.4 });
      K.part(c, K.ell(0, -32.6, 3, 3), C.ruby, { so: 0.25, gloss: 0.8, lw: 1 });
      // золотые цепи с медальоном
      K.line(c, [-14, -86, -6, -66, 0, -62, 6, -66, 14, -86], '#c99a2a', 2.6, { smooth: true });
      K.line(c, [-14, -86, -6, -66, 0, -62, 6, -66, 14, -86], C.gold, 1.4, { smooth: true });
      K.part(c, K.circ(0, -60, 6), C.gold, { so: 0.3, gloss: 0.6, lw: 1.3 });
      K.part(c, K.star(0, -60, 3.6, 1.6, 5), C.ruby, { so: 0.2, lw: 0.8 });
      // горностаевый воротник
      K.part(c, K.blob([-34, -90, -36, -80, -26, -76, -14, -82, 0, -80, 14, -82, 26, -76, 36, -80, 34, -90, 20, -96, 0, -98, -20, -96]), C.ermine, {
        so: 0.2, tex(cc) {
          for (const [x, y] of [[-28, -84], [-16, -88], [-4, -86], [8, -88], [20, -86], [30, -83]]) K.fill(cc, K.poly([x, y - 2.4, x + 1.2, y, x, y + 2.6, x - 1.2, y]), '#1a1420');
        }
      });
      // голова
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.6) * 1 : A * 2);
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 19, -110);
        c.rotate(sd * (walk ? sin(t * TAU - 1) * 0.08 : 0.05));
        c.scale(-sd, 1);
        K.part(c, K.blob([1, -6, -10, -10, -22, -14, -34, -19, -24, -8, -14, 1, 0, 6]), C.skin, { so: 0.25 });
        K.part(c, K.blob([-2, -3, -10, -7, -24, -13, -16, -4, -6, 1, -1, 3]), K.mix(C.skin, C.inner, 0.55), { so: 0.25, ol: false });
        for (const x of [-12, -18]) { c.beginPath(); c.arc(x, -2 + (x + 12) * 0.2, 2.6, 0, TAU); c.lineWidth = 1.4; c.strokeStyle = '#9a6a10'; c.stroke(); c.beginPath(); c.arc(x, -2 + (x + 12) * 0.2, 2.6, 3.6, 5.2); c.lineWidth = 0.9; c.strokeStyle = '#ffe89a'; c.stroke(); }
        c.restore();
      }
      const head = K.blob([-21, -108, -20, -120, -11, -129, 0, -131, 11, -129, 20, -120, 21, -108, 19, -97, 9, -90, 0, -89, -9, -90, -19, -97]);
      K.part(c, head, C.skin, { so: 0.16, tex(cc) { K.speckle(cc, U.rng(12), [-17, -106, -10, -97], 6, K.dark(C.skin, 0.35), 0.5, 0.9); K.speckle(cc, U.rng(13), [10, -106, 17, -97], 6, K.dark(C.skin, 0.35), 0.5, 0.9); } });
      K.eye(c, -8.5, -112, 5.6, 5.4, { iris: '#e0531f', white: '#fff1ad', irisR: 0.52, look: [0.1, 0.3], lid: 0.3, lidc: K.dark(C.skin, 0.12), olc: '#22300f' });
      K.eye(c, 8.5, -112, 5.6, 5.4, { iris: '#e0531f', white: '#fff1ad', irisR: 0.52, look: [-0.1, 0.3], lid: 0.3, lidc: K.dark(C.skin, 0.12), olc: '#22300f' });
      K.part(c, K.limb(-16, -120, -3.6, -117, 2.2, 1.4), '#3d5a22', { so: 0.2, lw: 0.8 });
      K.part(c, K.limb(16, -120, 3.6, -117, 2.2, 1.4), '#3d5a22', { so: 0.2, lw: 0.8 });
      K.part(c, K.blob([-2, -114, 2, -114, 6, -106, 4.6, -101, 0.6, -99, -4, -101, -5.6, -106]), K.dark(C.skin, 0.06), { so: 0.3, ho: 0.14 });
      const mo = A > 0 ? A * 3 : 0;
      const mouth = K.path((cc) => {
        cc.moveTo(-13, -98);
        cc.quadraticCurveTo(0, -94.6, 13, -98);
        cc.quadraticCurveTo(0, -88 - mo, -13, -98);
        cc.closePath();
      }, [-13, -98, 13, -88]);
      K.part(c, mouth, C.mouth, { so: 0, ho: 0, lw: 1.2, olc: '#1e2a0e' });
      K.inside(c, mouth, (cc) => {
        for (let i = -11; i <= 9; i += 3.4) {
          cc.fillStyle = i > 2 && i < 6 ? C.gold : '#fff8e4';
          cc.beginPath();
          cc.moveTo(i, -98.6);
          cc.lineTo(i + 3.4, -98.6);
          cc.lineTo(i + 1.7, -95.4);
          cc.fill();
        }
      });
      // двойной подбородок
      K.line(c, [-8, -88.4, 0, -86.6, 8, -88.4], K.pal(C.skin).ol, 1, { smooth: true, alpha: 0.6 });
      // корона (сползла набок)
      c.save();
      c.translate(2, -127);
      c.rotate(0.12 + (walk ? s * 0.05 : 0));
      const crown = K.poly([-15, 4, -17, -10, -10, -4, -6, -16, 0, -6, 6, -16, 10, -4, 17, -10, 15, 4]);
      K.part(c, crown, C.gold, { so: 0.25, gloss: 0.5, lw: 1.4 });
      K.part(c, K.rrect(-15.6, -0.6, 31.2, 5.4, 2), K.dark(C.gold, 0.1), { so: 0.3, lw: 1.1 });
      for (const [x, col] of [[-9, C.sapph], [0, C.ruby], [9, C.sapph]]) K.part(c, K.ell(x, 2.1, 2.4, 2), col, { so: 0.2, gloss: 0.8, lw: 0.8 });
      for (const [x, y] of [[-17, -10], [-6, -16], [6, -16], [17, -10]]) K.part(c, K.circ(x, y, 1.8), '#fff0b0', { so: 0.25, lw: 0.7 });
      c.restore();
      c.restore();
      // правая рука со скипетром: угол руки и угол скипетра задаются отдельно
      const armA = walk ? -0.3 + s * 0.1 : A < 0 ? U.lerp(-0.3, -2.4, -A) : U.lerp(-0.3, 1.0, A);
      const scA = walk ? -1.5 + s * 0.05 : A < 0 ? U.lerp(-1.5, -1.9, -A) : U.lerp(-1.5, 1.7, A);
      c.save();
      c.translate(27, -72);
      c.rotate(armA);
      K.part(c, K.limb(0, 0, 6, 22, 6, 5), C.skin, { so: 0.3 });
      c.translate(6, 26);
      c.save();
      c.rotate(scA - armA);
      K.part(c, K.rrect(-12, -2, 46, 4, 2), C.gold, { so: 0.3, gloss: 0.6 });
      for (const x of [2, 14, 26]) K.part(c, K.rrect(x, -3, 2.4, 6, 1), K.dark(C.gold, 0.2), { so: 0.3, lw: 0.8 });
      K.part(c, K.poly([33, -5, 37, 0, 33, 5, 31, 0]), C.gold, { so: 0.3, lw: 1 });
      K.part(c, K.circ(40, 0, 6.6), C.ruby, { so: 0.25, gloss: 0.9, lw: 1.3 });
      K.glow(c, 40, 0, 14, '#ff5a6a', 0.4);
      c.restore();
      K.part(c, K.ell(0, 0, 6.4, 5.4), C.skin, { so: 0.3 });
      c.restore();
      c.restore();
    }
  };

  // ===========================================================================
  // Праматерь слизи
  // ===========================================================================
  B.slimeQueen = {
    box: { w: 168, h: 150, ox: 84, oy: 142 },
    anims: { walk: 8, atk: 6 },
    shadow: 44,
    draw(c, anim, t) {
      const col = '#d24bb3';
      const walk = anim === 'walk';
      const A = walk ? 0 : K.atk(t, 0.4, 0.6);
      const sy = walk ? 1 - 0.09 * cos(t * TAU) : 1 + (A < 0 ? A * 0.12 : A * -0.1);
      const sx = 1 / Math.sqrt(sy) * (A > 0 ? 1 + A * 0.08 : 1);
      const hop = walk ? max(0, sin(t * TAU - 0.3)) * 5 : 0;
      c.save();
      c.translate(0, -hop);
      c.scale(sx, sy);
      // внутренности
      c.save();
      c.translate(-18, -34);
      c.rotate(0.9);
      K.part(c, K.rrect(-2, -1.6, 34, 3.2, 1.4), '#c9d1d9', { so: 0.3, lw: 1 });
      K.part(c, K.rrect(-6, -5, 4, 10, 1.4), '#b08a3a', { so: 0.3, lw: 1 });
      c.restore();
      for (const [x, y, r] of [[16, -40, 7], [-4, -22, 6]]) {
        K.part(c, K.blob([x - r, y, x - r * 0.9, y - r * 1.1, x, y - r * 1.4, x + r * 0.9, y - r * 1.1, x + r, y, x + r * 0.5, y + r * 0.8, x - r * 0.5, y + r * 0.8]), '#efe6d0', { so: 0.25, lw: 1 });
        K.fill(c, K.circ(x - r * 0.4, y - r * 0.4, r * 0.28), '#3a2a3a');
        K.fill(c, K.circ(x + r * 0.4, y - r * 0.4, r * 0.28), '#3a2a3a');
      }
      for (const [x, y] of [[24, -18], [6, -12], [-26, -16]]) K.part(c, K.ell(x, y, 4, 3.6, 0.3), '#ffcc3d', { so: 0.3, gloss: 0.6, lw: 1 });
      // тело
      const body = K.blob([-48, -2, -52, -24, -44, -58, -26, -80, 0, -88, 26, -80, 44, -58, 52, -24, 48, -2, 24, 1.6, 0, 0, -24, 1.6]);
      K.part(c, body, col, { alpha: 0.82, so: 0.2, ho: 0.08, gloss: 0.55, rim: '#ffd6f4', rima: 0.5, lw: 2.4 });
      K.inside(c, body, (cc) => {
        const r = U.rng(21);
        for (let i = 0; i < 14; i++) {
          const x = -40 + r() * 80, y = -76 + r() * 70, rr = 1.2 + r() * 2.6;
          cc.beginPath();
          cc.arc(x, y - (walk ? t * 8 : 0), rr, 0, TAU);
          cc.strokeStyle = 'rgba(255,255,255,0.5)';
          cc.lineWidth = 0.8;
          cc.stroke();
        }
      });
      K.line(c, [-36, -40, -32, -60, -20, -74], '#ffffff', 4, { smooth: true, alpha: 0.65 });
      // капли
      for (const [x, y] of [[-40, -8], [30, -6], [44, -14]]) K.part(c, K.blob([x - 3, y, x, y - 3, x + 3, y, x + 2, y + 6, x, y + 9, x - 2, y + 6]), col, { alpha: 0.85, so: 0.2, lw: 1.4 });
      // корона из костей
      for (const [x, a, h] of [[-16, -0.35, 14], [-6, -0.1, 18], [5, 0.12, 20], [15, 0.35, 15]]) {
        c.save();
        c.translate(x, -84);
        c.rotate(a);
        K.part(c, K.limb(0, 0, 0, -h, 2.6, 2), '#efe6d0', { so: 0.3, lw: 1.2 });
        K.part(c, K.circ(-1.6, -h, 2.4), '#efe6d0', { so: 0.3, lw: 1.1 });
        K.part(c, K.circ(1.6, -h, 2.4), '#efe6d0', { so: 0.3, lw: 1.1 });
        c.restore();
      }
      K.part(c, K.blob([-22, -80, 0, -86, 22, -80, 20, -76, 0, -81, -20, -76]), '#efe6d0', { so: 0.3, lw: 1.2 });
      K.part(c, K.ell(0, -82.6, 3.2, 2.8), '#7affd6', { so: 0.2, gloss: 0.8, lw: 1 });
      // три глаза
      K.eye(c, 0, -60, 9, 10, { iris: '#ffdb3a', irisR: 0.6, slit: true, look: [0, 0.3], olc: '#5a1050', lw: 1.6 });
      K.eye(c, -20, -52, 6, 6.6, { iris: '#ffdb3a', irisR: 0.6, slit: true, look: [0.2, 0.3], olc: '#5a1050', lw: 1.2 });
      K.eye(c, 20, -52, 6, 6.6, { iris: '#ffdb3a', irisR: 0.6, slit: true, look: [-0.2, 0.3], olc: '#5a1050', lw: 1.2 });
      // пасть
      const mo = A > 0 ? A * 8 : 1 + sin(t * TAU) * 1;
      const mouth = K.path((cc) => {
        cc.moveTo(-22, -34);
        cc.quadraticCurveTo(0, -28, 22, -34);
        cc.quadraticCurveTo(0, -18 - mo, -22, -34);
        cc.closePath();
      }, [-22, -34, 22, -18]);
      K.part(c, mouth, '#3a0a32', { so: 0, ho: 0, lw: 1.6 });
      K.inside(c, mouth, (cc) => {
        cc.fillStyle = '#fff4ec';
        for (let i = -20; i < 20; i += 4) { cc.beginPath(); cc.moveTo(i, -34); cc.lineTo(i + 4, -34); cc.lineTo(i + 2, -29.6); cc.fill(); }
      });
      c.restore();
    }
  };

  // ===========================================================================
  // Рыцарь смерти Морвен
  // ===========================================================================
  const DK = { iron: '#3d4352', ironL: '#5c6478', trim: '#8f7d58', cape: '#2a2236', bone: '#e6dcc4', soul: '#6dff9a', blade: '#55606e' };
  B.deathKnight = {
    box: { w: 168, h: 178, ox: 84, oy: 172 },
    anims: { walk: 8, atk: 6 },
    shadow: 30,
    draw(c, anim, t) {
      const C = DK;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.45, 0.62);
      const bob = walk ? -abs(s) * 2.4 : A > 0 ? A * 3 : 0;
      // призрачный дым у ног
      for (let i = 0; i < 6; i++) {
        const ph = (t + i / 6) % 1;
        K.part(c, K.circ(-26 + i * 10, -4 - ph * 10, 5 + ph * 4), C.soul, { alpha: 0.22 * (1 - ph), so: 0, ho: 0, ol: false });
      }
      // плащ
      K.part(c, K.blob([-24, -118, -36, -80, -40 - s * 2, -30, -42 - s * 3, -4, -30, -10, -24, -2, -16, -9, -6, -1, 4, -8, 14, -1, 24, -8, 36, -2, 40 - s, -30, 34, -80, 24, -118]), C.cape, { so: 0.15 });
      // ноги
      for (const [x, l] of [[-12, walk ? max(0, s) : 0], [12, walk ? max(0, -s) : 0]]) {
        K.part(c, K.limb(x * 0.8, -60, x, -22 - l * 3, 7, 6), C.iron, { so: 0.3 });
        K.part(c, K.ell(x, -34 - l * 3, 6.4, 5.4), C.ironL, { so: 0.3, gloss: 0.3 });
        K.part(c, K.blob([x - 8, -20 - l * 5, x + 8, -20 - l * 5, x + 10, -6 - l * 5, x + 12, 0 - l * 5, x - 12, 0 - l * 5, x - 10, -6 - l * 5]), C.iron, { so: 0.3, gloss: 0.3 });
      }
      c.save();
      c.translate(0, bob);
      // торс
      K.part(c, K.blob([-24, -118, -28, -100, -22, -68, -12, -58, 0, -56, 12, -58, 22, -68, 28, -100, 24, -118, 0, -122]), C.iron, {
        so: 0.2, gloss: 0.25, tex(cc) {
          K.line(cc, [0, -120, 0, -60], C.trim, 1.6);
          K.line(cc, [-20, -96, 0, -88, 20, -96], C.trim, 1.6, { smooth: true });
          K.line(cc, [-18, -78, 0, -72, 18, -78], C.trim, 1.4, { smooth: true });
        }
      });
      K.glow(c, 0, -100, 10, C.soul, 0.4);
      K.part(c, K.poly([0, -108, 5, -100, 0, -92, -5, -100]), C.soul, { so: 0.2, gloss: 0.6, lw: 1 });
      K.part(c, K.blob([-22, -66, 22, -66, 26, -48, 14, -42, 0, -46, -14, -42, -26, -48]), C.iron, { so: 0.25, tex(cc) { K.line(cc, [-24, -50, -14, -44, 0, -48, 14, -44, 24, -50], C.trim, 1.4); } });
      // наплечники-черепа
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 28, -114);
        K.part(c, K.ell(0, 0, 13, 9.4, sd * 0.2), C.iron, { so: 0.25, gloss: 0.3 });
        for (const a of [-2.6, -1.9, -1.2]) {
          const aa = sd > 0 ? -Math.PI - a : a;
          K.part(c, K.poly([cos(aa) * 8 - 2, sin(aa) * 8, cos(aa) * 18, sin(aa) * 18, cos(aa) * 8 + 2, sin(aa) * 8]), C.ironL, { so: 0.3, lw: 1.1 });
        }
        K.part(c, K.blob([-5.6, -1, -5, -7.6, 0, -10, 5, -7.6, 5.6, -1, 3, 3, -3, 3]), C.bone, { so: 0.25, lw: 1.1 });
        K.fill(c, K.circ(-2.2, -4, 1.4), '#1a1424');
        K.fill(c, K.circ(2.2, -4, 1.4), '#1a1424');
        c.restore();
      }
      // голова в рогатом шлеме
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.6) * 0.8 : A * 2);
      for (const sd of [-1, 1]) {
        K.part(c, K.path((cc) => {
          cc.moveTo(sd * 10, -140);
          cc.quadraticCurveTo(sd * 26, -146, sd * 30, -166);
          cc.quadraticCurveTo(sd * 20, -152, sd * 12, -148);
          cc.closePath();
        }, [-30, -166, 30, -140]), C.bone, { so: 0.25, ho: 0.15, lw: 1.3 });
      }
      const helm = K.blob([-14, -122, -16, -140, -9, -153, 0, -156, 9, -153, 16, -140, 14, -122, 0, -118]);
      K.part(c, helm, C.iron, { so: 0.2, gloss: 0.35, tex(cc) { K.line(cc, [0, -156, 0, -142], C.trim, 1.6); } });
      K.part(c, K.poly([-11, -138, 11, -138, 11, -134, 2.4, -134, 2.4, -124, -2.4, -124, -2.4, -134, -11, -134]), '#0c0f14', { so: 0, ho: 0, lw: 1 });
      K.glow(c, 0, -136, 14, C.soul, 0.6);
      K.fill(c, K.rrect(-9, -137.2, 18, 2, 1), C.soul);
      c.restore();
      // двуручный меч: точка хвата и угол клинка; руки тянутся к хвату от неподвижных плеч
      let gx, gy, r;
      if (walk) { gx = 15; gy = -84 + s * 1.2; r = -2.45 + s * 0.04; }
      else if (A < 0) { gx = U.lerp(15, 20, -A); gy = U.lerp(-84, -114, -A); r = U.lerp(-2.45, -3.0, -A); }
      else { gx = U.lerp(15, -6, A); gy = U.lerp(-84, -66, A); r = U.lerp(-2.45, 0.9, A); }
      const sr = sin(r), cr = cos(r);
      const h1 = [gx + sr * 6, gy - cr * 6], h2 = [gx - sr * 3, gy + cr * 3];
      const e1 = K.ik(-22, -108, h1[0], h1[1], 24, 24, -1);
      const e2 = K.ik(22, -108, h2[0], h2[1], 24, 24, 1);
      for (const [sx, e, h] of [[-22, e1, h1], [22, e2, h2]]) {
        K.part(c, K.limb(e[0], e[1], h[0], h[1], 5.4, 4.6), C.iron, { so: 0.3 });
        K.part(c, K.limb(sx, -108, e[0], e[1], 6.4, 5.4), C.iron, { so: 0.3 });
        K.part(c, K.circ(e[0], e[1], 5), C.ironL, { so: 0.3, gloss: 0.3, lw: 1.2 });
      }
      c.save();
      c.translate(gx, gy);
      c.rotate(r);
      K.part(c, K.rrect(-3, -10, 6, 20, 2), '#2a1e1a', { so: 0.3 });
      K.part(c, K.rrect(-14, 8, 28, 5, 2.4), C.trim, { so: 0.3, gloss: 0.4 });
      K.part(c, K.ell(0, -11, 4, 4), C.soul, { so: 0.2, gloss: 0.7, lw: 1 });
      K.glow(c, 0, 40, 34, C.soul, 0.3);
      K.part(c, K.poly([-6, 13, 6, 13, 7, 62, 0, 74, -7, 62]), C.blade, {
        so: 0.3, ho: 0.12, tex(cc) {
          K.line(cc, [0, 14, 0, 68], '#2a2e36', 1.2);
          K.line(cc, [-5, 20, -6, 60], C.soul, 1.4, { alpha: 0.8 });
          K.line(cc, [5, 20, 6, 60], C.soul, 1.4, { alpha: 0.8 });
        }
      });
      for (let i = 0; i < 5; i++) {
        const ph = (t * 2 + i / 5) % 1;
        K.part(c, K.ell((i % 2 ? 6 : -6) * (1 - ph), 20 + i * 10, 2.2 * (1 - ph) + 0.6, 4 * (1 - ph) + 1), C.soul, { alpha: 0.6 * (1 - ph), so: 0, ho: 0, ol: false });
      }
      c.restore();
      if (!walk && A > 0.2) K.swoosh(c, gx, gy, 62, -0.9, U.lerp(-0.9, 2.4, A), 10, C.soul, 0.5 * A);
      // латные перчатки поверх рукояти
      K.part(c, K.ell(h1[0], h1[1], 5.4, 4.8), C.ironL, { so: 0.3, gloss: 0.3 });
      K.part(c, K.ell(h2[0], h2[1], 5.4, 4.8), C.ironL, { so: 0.3, gloss: 0.3 });
      c.restore();
    }
  };

  // ===========================================================================
  // Древний тролль
  // ===========================================================================
  const TR = { skin: '#5f8f8a', skinD: '#4a7470', moss: '#5f8c3a', hair: '#3e5a32', tusk: '#f0e6cc', leaf: '#7aa84a', wood: '#6e4a2c', cap: '#d8433a' };
  B.troll = {
    box: { w: 184, h: 184, ox: 92, oy: 178 },
    anims: { walk: 8, atk: 6 },
    shadow: 38,
    draw(c, anim, t) {
      const C = TR;
      const walk = anim === 'walk';
      const s = sin(t * TAU);
      const A = walk ? 0 : K.atk(t, 0.5, 0.66);
      const bob = walk ? -abs(s) * 3.4 : A > 0 ? A * 4 : -A * 1.5;
      const roll = walk ? -s * 0.05 : 0;
      foot(c, -16, walk ? max(0, s) : 0, C.skin, { hip: -40, thigh: 9, shin: 7.6, footW: 13, footH: 6, liftH: 7, toes: true });
      foot(c, 16, walk ? max(0, -s) : 0, C.skin, { hip: -40, thigh: 9, shin: 7.6, footW: 13, footH: 6, liftH: 7, toes: true });
      c.save();
      c.translate(0, bob);
      c.rotate(roll);
      // спина с мхом и грибами (сзади)
      K.part(c, K.blob([-30, -122, -40, -112, -36, -100, -18, -110, 0, -114, 18, -110, 36, -100, 40, -112, 30, -122, 0, -130]), C.moss, { so: 0.25 });
      for (const [x, y, r] of [[-30, -122, 6], [-22, -128, 4.4], [26, -124, 5]]) {
        K.part(c, K.rrect(x - 1.4, y - 1, 2.8, 6, 1.2), '#f3e3c3', { so: 0.3, lw: 0.9 });
        K.part(c, K.blob([x - r, y, x - r * 0.8, y - r * 0.7, x, y - r, x + r * 0.8, y - r * 0.7, x + r, y]), C.cap, { so: 0.25, gloss: 0.4, lw: 1, tex(cc) { K.fill(cc, K.circ(x - r * 0.3, y - r * 0.5, r * 0.18), '#fff'); K.fill(cc, K.circ(x + r * 0.35, y - r * 0.35, r * 0.15), '#fff'); } });
      }
      // левая длинная рука
      c.save();
      c.translate(-34, -104);
      c.rotate(0.25 + (walk ? s * 0.2 : -A * 0.2));
      K.part(c, K.limb(0, 0, -6, 34, 9, 7.6), C.skin, { so: 0.3 });
      K.part(c, K.limb(-6, 34, -4, 64, 7.6, 7), C.skin, { so: 0.3 });
      K.part(c, K.ell(-4, 70, 9, 8), C.skin, { so: 0.3 });
      for (let i = -1; i <= 1; i++) K.part(c, K.ell(-4 + i * 5, 77, 2.8, 3.6), C.tusk, { so: 0.3, lw: 0.9 });
      c.restore();
      // повязка из листьев
      K.part(c, K.blob([-30, -54, -28, -34, -16, -26, 0, -32, 16, -26, 28, -34, 30, -54]), '#7a5a34', { so: 0.2 });
      for (let i = 0; i < 7; i++) {
        const x = -26 + i * 8.6;
        K.part(c, K.blob([x - 4, -40, x, -46, x + 4, -40, x + 2, -28 + (i % 2) * 3, x, -24 + (i % 2) * 3, x - 2, -28 + (i % 2) * 3]), C.leaf, { so: 0.25, lw: 1 });
      }
      // торс
      K.part(c, K.blob([-30, -118, -40, -94, -36, -62, -22, -48, 0, -45, 22, -48, 36, -62, 40, -94, 30, -118, 0, -124]), C.skin, {
        so: 0.2, tex(cc) {
          K.line(cc, [-10, -96, 0, -92, 10, -96], C.skinD, 1.4, { smooth: true });
          K.line(cc, [-14, -72, 0, -66, 14, -72], C.skinD, 1.4, { smooth: true });
          K.speckle(cc, U.rng(31), [-30, -116, 30, -56], 18, C.skinD, 0.6, 1.6, 0.7);
        }
      });
      // голова
      c.save();
      c.translate(0, walk ? sin(t * TAU * 2 - 0.6) * 1 : A * 2);
      K.part(c, K.blob([-18, -128, -20, -146, -10, -160, 4, -162, 16, -152, 20, -134, 16, -120, 0, -116, -14, -120]), C.skin, { so: 0.18 });
      K.part(c, K.blob([-20, -146, -12, -164, 2, -170, 14, -164, 20, -150, 10, -156, 0, -152, -10, -154]), C.hair, { so: 0.25, tex(cc) { K.line(cc, [-6, -166, -8, -156], K.light(C.hair, 0.3), 1); } });
      // уши
      K.part(c, K.poly([-18, -140, -30, -148, -19, -132]), C.skin, { so: 0.25 });
      K.part(c, K.poly([18, -140, 30, -148, 19, -132]), C.skin, { so: 0.25 });
      // брови-валики и маленькие глаза
      K.part(c, K.blob([-16, -146, -2, -144, -2, -140, -16, -141]), C.skinD, { so: 0.2, lw: 1.2 });
      K.part(c, K.blob([16, -146, 2, -144, 2, -140, 16, -141]), C.skinD, { so: 0.2, lw: 1.2 });
      K.eye(c, -8, -137, 3, 3, { iris: '#ffcf3a', irisR: 0.7, look: [0, 0.3], olc: '#1e2e2a', lash: false, lw: 1 });
      K.eye(c, 8, -137, 3, 3, { iris: '#ffcf3a', irisR: 0.7, look: [0, 0.3], olc: '#1e2e2a', lash: false, lw: 1 });
      // длинный нос
      K.part(c, K.blob([-3.6, -138, 3.6, -138, 6, -126, 4, -118, 0, -116.6, -4, -118, -6, -126]), C.skinD, { so: 0.25, ho: 0.12 });
      // челюсть с бивнями
      const jaw = A > 0 ? A * 4 : 0;
      K.part(c, K.blob([-13, -122, 13, -122, 12, -116 + jaw, 0, -114 + jaw, -12, -116 + jaw]), '#2a1a1e', { so: 0, ho: 0, lw: 1.2 });
      for (const sd of [-1, 1]) K.part(c, K.poly([sd * 8, -116 + jaw, sd * 13, -116 + jaw, sd * 11.6, -128]), C.tusk, { so: 0.2, ho: 0.15, lw: 1 });
      c.restore();
      // правая рука с бревном
      const ra = A < 0 ? U.lerp(-0.5, -2.5, -A) : U.lerp(-0.5, 1.2, A);
      c.save();
      c.translate(34, -104);
      c.rotate(walk ? -0.5 + s * 0.05 : ra);
      K.part(c, K.limb(0, 0, 10, 30, 9, 7.6), C.skin, { so: 0.3 });
      c.translate(10, 30);
      c.rotate(-1);
      K.part(c, K.limb(0, 0, 0, 24, 7.6, 7), C.skin, { so: 0.3 });
      c.translate(0, 26);
      c.save();
      c.rotate(-2.4);
      K.part(c, K.blob([-6, 4, -6, -4, 30, -7, 58, -11, 66, -6, 66, 6, 58, 11, 30, 7]), C.wood, {
        so: 0.25, tex(cc) {
          for (const y of [-3, 2]) K.line(cc, [4, y, 60, y * 1.6], K.dark(C.wood, 0.3), 1);
          K.part(cc, K.ell(40, -4, 3, 2), K.dark(C.wood, 0.3), { so: 0, ho: 0, lw: 0.8 });
        }
      });
      K.part(c, K.blob([48, -11, 52, -18, 58, -16, 54, -10]), C.leaf, { so: 0.25, lw: 1 });
      K.part(c, K.blob([60, 9, 64, 16, 70, 14, 64, 8]), C.leaf, { so: 0.25, lw: 1 });
      c.restore();
      K.part(c, K.ell(0, 0, 9, 8), C.skin, { so: 0.3 });
      c.restore();
      c.restore();
      if (!walk && A > 0.55) for (let i = 0; i < 8; i++) K.part(c, K.circ(-34 + i * 11 + 40, -4 - (i % 2) * 5, 5 + (i % 3)), '#b9b1a4', { alpha: 0.55 * A, so: 0.2, ol: false });
    }
  };

  // ===========================================================================
  // Пепельный дракон Игнар (летит)
  // ===========================================================================
  const DR = { scale: '#5a3a42', scaleL: '#7c5560', muzzle: '#8a6068', belly: '#dc8c46', lava: '#ff7a2a', wing: '#9a1f2a', bone: '#2a1416', horn: '#e8dcc4', eye: '#ffd23a' };
  B.dragon = {
    box: { w: 232, h: 236, ox: 116, oy: 228 },
    anims: { walk: 8, atk: 6 },
    fly: 40,
    shadow: 46,
    draw(c, anim, t) {
      const C = DR;
      const walk = anim === 'walk';
      const fl = walk ? sin(t * TAU) : -0.3;
      const A = walk ? 0 : t < 0.5 ? -U.smooth(t / 0.5) : t < 0.62 ? -1 + 2 * U.smooth((t - 0.5) / 0.12) : 1 - U.smooth((t - 0.62) / 0.38);
      const bob = -40 + (walk ? -fl * 4 : A * 3);
      c.save();
      c.translate(0, bob);
      // крылья
      for (const sd of [-1, 1]) {
        c.save();
        c.translate(sd * 16, -96);
        c.scale(sd, 1);
        c.rotate(-fl * 0.45 - 0.1);
        c.scale(1, 0.8 + abs(fl) * 0.2);
        const wing = K.path((cc) => {
          cc.moveTo(0, 0);
          cc.lineTo(26, -30);
          cc.lineTo(62, -40);
          cc.lineTo(96, -24);
          cc.quadraticCurveTo(84, -16, 86, -4);
          cc.quadraticCurveTo(72, -10, 66, 4);
          cc.quadraticCurveTo(54, -4, 46, 12);
          cc.quadraticCurveTo(34, 2, 26, 18);
          cc.quadraticCurveTo(14, 10, 0, 16);
          cc.closePath();
        }, [0, -40, 96, 18]);
        K.part(c, wing, C.wing, { so: 0.16, rim: '#ff9a5a', rima: 0.35, lw: 2 });
        K.line(c, [0, 0, 26, -30, 62, -40, 96, -24], C.bone, 3);
        for (const [x, y] of [[86, -4], [66, 4], [46, 12], [26, 18]]) K.line(c, [62, -40, x, y], C.bone, 1.6);
        K.line(c, [26, -30, 26, 18], C.bone, 1.6);
        K.part(c, K.poly([62, -40, 64, -48, 67, -40]), C.horn, { so: 0.2, lw: 1 });
        c.restore();
      }
      // хвост свисает за телом и закручивается вбок
      c.save();
      c.translate(0, -62);
      const tw = sin(t * TAU + 1) * 0.12;
      c.rotate(tw);
      K.part(c, K.blob([-7, 0, -6, 14, 2, 26, 14, 32, 26, 30, 32, 24, 26, 26, 14, 24, 7, 14, 7, 0]), C.scale, { so: 0.25, tex(cc) { K.line(cc, [-2, 4, 2, 18, 12, 27, 24, 27], K.dark(C.belly, 0.1), 1.6, { smooth: true, alpha: 0.8 }); } });
      K.part(c, K.poly([28, 20, 42, 14, 36, 26, 40, 34, 28, 28]), C.scaleL, { so: 0.25, lw: 1.2 });
      c.restore();
      // задние лапы
      for (const sd of [-1, 1]) {
        K.part(c, K.limb(sd * 12, -66, sd * 16, -44, 7, 5), C.scale, { so: 0.3 });
        for (let i = -1; i <= 1; i++) K.part(c, K.poly([sd * 16 + i * 3 - 1.4, -42, sd * 16 + i * 3.6, -35, sd * 16 + i * 3 + 1.4, -42]), C.horn, { so: 0.2, lw: 0.8 });
      }
      // тело
      K.part(c, K.blob([-20, -110, -26, -90, -22, -68, -10, -58, 0, -56, 10, -58, 22, -68, 26, -90, 20, -110, 0, -114]), C.scale, { so: 0.2 });
      K.part(c, K.blob([-11, -104, -13, -84, -9, -64, 0, -60, 9, -64, 13, -84, 11, -104, 0, -106]), C.belly, {
        so: 0.2, tex(cc) {
          for (let i = 0; i < 6; i++) K.line(cc, [-11 + i * 0.4, -100 + i * 7, 11 - i * 0.4, -100 + i * 7], K.dark(C.belly, 0.3), 1);
          K.line(cc, [-4, -98, -6, -86, -3, -74], C.lava, 1.4, { alpha: 0.9 });
          K.line(cc, [4, -92, 6, -78], C.lava, 1.4, { alpha: 0.9 });
        }
      });
      K.glow(c, 0, -84, 16, C.lava, 0.3);
      // передние лапки
      for (const sd of [-1, 1]) {
        K.part(c, K.limb(sd * 18, -100, sd * 22, -84, 4.4, 3.4), C.scaleL, { so: 0.3 });
        K.part(c, K.ell(sd * 22, -82, 3.6, 3), C.scaleL, { so: 0.3 });
      }
      // шея и голова
      const hx = 0, hy = -128 + (A < 0 ? -A * 6 : -A * 2);
      K.part(c, K.limb(0, -108, hx, hy + 10, 10, 8), C.scale, { so: 0.25, tex(cc) { for (let i = 0; i < 4; i++) K.line(cc, [-5, -110 + i * -4.5, 5, -110 + i * -4.5], K.dark(C.belly, 0.2), 1); } });
      c.save();
      c.translate(hx, hy);
      c.scale(1.3 + max(0, A) * 0.1, 1.3 + max(0, A) * 0.1);
      // рога
      for (const sd of [-1, 1]) {
        K.part(c, K.path((cc) => {
          cc.moveTo(sd * 7, -10);
          cc.quadraticCurveTo(sd * 18, -18, sd * 22, -34);
          cc.quadraticCurveTo(sd * 14, -22, sd * 4, -16);
          cc.closePath();
        }, [-22, -34, 22, -10]), C.horn, { so: 0.25, ho: 0.15, lw: 1.3 });
        K.part(c, K.poly([sd * 12, -6, sd * 22, -8, sd * 13, -1]), C.scaleL, { so: 0.25, lw: 1.1 });
      }
      K.part(c, K.blob([-13, -6, -12, -14, -6, -19, 6, -19, 12, -14, 13, -6, 10, 4, 6, 12, 0, 14, -6, 12, -10, 4]), C.scale, { so: 0.18 });
      K.part(c, K.blob([-8, 1, -6, -3, 0, -4, 6, -3, 8, 1, 7, 9, 0, 12, -7, 9]), C.muzzle, { so: 0.25, ho: 0.15, lw: 1 });
      K.part(c, K.blob([-12, -10, -4, -7, -4, -5, -12, -7]), C.scaleL, { so: 0, ho: 0, lw: 0.9 });
      K.part(c, K.blob([12, -10, 4, -7, 4, -5, 12, -7]), C.scaleL, { so: 0, ho: 0, lw: 0.9 });
      K.glowEye(c, -7, -6, 2.6, C.eye, '#fff8d0');
      K.glowEye(c, 7, -6, 2.6, C.eye, '#fff8d0');
      // пасть с огнём
      const mo = A > 0 ? A * 6 : 2;
      K.part(c, K.blob([-7, 4, 7, 4, 6, 9 + mo, 0, 12 + mo, -6, 9 + mo]), '#2a0a0a', { so: 0, ho: 0, lw: 1.1 });
      K.glow(c, 0, 8 + mo * 0.6, 10 + mo * 2.6, '#ff9a3a', 0.6 + max(0, A) * 0.4);
      K.fill(c, K.ell(0, 8 + mo * 0.6, 3 + mo * 0.4, 1.8 + mo * 0.4), '#ffd27a');
      for (const sd of [-1, 1]) {
        K.part(c, K.poly([sd * 5.4, 4, sd * 3.8, 4, sd * 4.6, 8]), C.horn, { so: 0.1, ho: 0, lw: 0.6 });
      }
      K.part(c, K.circ(-2.6, 0, 0.9), '#1a0a0a', { so: 0, ho: 0, ol: false });
      K.part(c, K.circ(2.6, 0, 0.9), '#1a0a0a', { so: 0, ho: 0, ol: false });
      c.restore();
      c.restore();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
