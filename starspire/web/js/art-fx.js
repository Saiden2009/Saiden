/* Звёздный шпиль — снаряды, частицы и значки интерфейса (тот же мультяшный стиль, без эмодзи). */
(function (root) {
  'use strict';
  const SS = root.SS;
  const K = SS.kit;
  const U = SS.util;
  const TAU = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos;
  SS.art = SS.art || {};
  const F = SS.art.fx = {};

  function spark4(c, x, y, r, col, thin) {
    const k = thin || 0.22;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * k, y - r * k, x + r, y);
    c.quadraticCurveTo(x + r * k, y + r * k, x, y + r);
    c.quadraticCurveTo(x - r * k, y + r * k, x - r, y);
    c.quadraticCurveTo(x - r * k, y - r * k, x, y - r);
    c.fillStyle = col;
    c.fill();
  }
  F.spark4 = spark4;

  // ---------------------------------------------------------------------------
  // Снаряды (кэшируемые спрайты, начало координат — центр, «вперёд» — вправо)
  // ---------------------------------------------------------------------------
  F.bolt = {
    box: { w: 34, h: 34, ox: 17, oy: 17 },
    draw(c) {
      K.glow(c, 0, 0, 16, '#ffd970', 0.9);
      spark4(c, 0, 0, 11, '#fff2b0', 0.2);
      spark4(c, 0, 0, 6, '#ffffff', 0.25);
    }
  };
  F.arrow = {
    box: { w: 44, h: 16, ox: 34, oy: 8 },
    draw(c) {
      K.glow(c, 0, 0, 10, '#9ff3ff', 0.7);
      K.line(c, [-30, 0, 2, 0], '#d8f8ff', 2.2);
      K.part(c, K.poly([8, 0, 0, -3.6, 1.6, 0, 0, 3.6]), '#e8fbff', { so: 0.2, lw: 1, olc: '#3a8aa8' });
      K.part(c, K.poly([-30, 0, -24, -4, -20, -4, -25, 0, -20, 4, -24, 4]), '#7b4dff', { so: 0.2, lw: 0.9 });
    }
  };
  F.ball = {
    box: { w: 22, h: 22, ox: 11, oy: 11 },
    draw(c) {
      K.part(c, K.circ(0, 0, 6.5), '#3d3a4a', { so: 0.25, ho: 0.15, gloss: 0.6, lw: 1.4 });
      K.glow(c, -4, -5, 6, '#ffb24a', 0.7);
    }
  };
  F.shard = {
    box: { w: 34, h: 18, ox: 20, oy: 9 },
    draw(c) {
      K.glow(c, 0, 0, 12, '#9fe8ff', 0.6);
      K.part(c, K.poly([12, 0, 2, -4.4, -12, -2, -14, 0, -12, 2, 2, 4.4]), '#c8f2ff', { so: 0.25, ho: 0.2, gloss: 0.8, lw: 1.1, olc: '#3a7aa8' });
      K.line(c, [-10, 0, 10, 0], '#ffffff', 0.9, { alpha: 0.8 });
    }
  };
  F.arcane = {
    box: { w: 26, h: 26, ox: 13, oy: 13 },
    draw(c) {
      K.glow(c, 0, 0, 12, '#ff7ae0', 0.8);
      const p = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.6 : 6; p.push(cos(a) * r, sin(a) * r); }
      K.part(c, K.poly(p), '#ffd2f6', { so: 0.15, ho: 0.1, lw: 1, olc: '#a03a9a' });
    }
  };
  F.holy = {
    box: { w: 40, h: 56, ox: 16, oy: 28 },
    draw(c) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(-8 - i * 4, 0, 22, -1.05, 1.05);
        c.lineWidth = 7 - i * 2;
        c.strokeStyle = i === 0 ? 'rgba(255,248,200,0.95)' : 'rgba(255,210,90,' + (0.5 - i * 0.15) + ')';
        c.lineCap = 'round';
        c.stroke();
      }
      c.restore();
    }
  };
  F.fireball = {
    box: { w: 30, h: 30, ox: 15, oy: 15 },
    draw(c) { SS.art.fireball(c, 0, 0, 7, 0.3); }
  };
  F.darkOrb = {
    box: { w: 26, h: 26, ox: 13, oy: 13 },
    draw(c) {
      K.glow(c, 0, 0, 12, '#9aff6a', 0.6);
      K.part(c, K.circ(0, 0, 5.4), '#3a1a4a', { so: 0.2, ho: 0.15, rim: '#9aff6a', rima: 0.8, lw: 1.2 });
      K.fill(c, K.circ(-1.4, -1.6, 1.4), '#d8ffb0');
    }
  };
  F.meteor = {
    box: { w: 60, h: 60, ox: 30, oy: 30 },
    draw(c) {
      K.glow(c, 0, 0, 28, '#ff8a2a', 0.8);
      K.part(c, K.blob([-11, -4, -6, -11, 5, -11, 12, -3, 9, 8, 0, 12, -9, 8]), '#5a3a34', {
        so: 0.25, ho: 0.15, rim: '#ffb24a', rima: 0.8, lw: 1.6, tex(cc) {
          K.line(cc, [-5, -2, 0, 2, 5, -1], '#ff9a3a', 1.6);
          K.line(cc, [-2, 6, 2, 4], '#ff9a3a', 1.2);
        }
      });
    }
  };
  // монета: 6 кадров вращения
  F.coin = {
    box: { w: 22, h: 22, ox: 11, oy: 11 },
    frames: 6,
    draw(c, f) {
      const sx = Math.max(0.18, Math.abs(cos(((f || 0) / 6) * Math.PI)));
      c.scale(sx, 1);
      K.part(c, K.circ(0, 0, 7.5), '#ffc93d', { so: 0.22, ho: 0.15, gloss: 0.6, lw: 1.4, olc: '#8a5a10' });
      if (sx > 0.5) {
        c.beginPath();
        c.arc(0, 0, 4.6, 0, TAU);
        c.strokeStyle = '#d9971a';
        c.lineWidth = 1.2;
        c.stroke();
        spark4(c, 0, 0, 3, '#fff3b8', 0.3);
      }
    }
  };
  // звёздный осколок (мета-валюта)
  F.gem = {
    box: { w: 26, h: 26, ox: 13, oy: 13 },
    draw(c) {
      K.glow(c, 0, 0, 12, '#8fe6ff', 0.5);
      K.part(c, K.poly([0, -9, 6, -2, 3.6, 8, -3.6, 8, -6, -2]), '#7fd8ff', { so: 0.25, ho: 0.2, gloss: 0.9, lw: 1.3, olc: '#1e4a8a', tex(cc) { K.line(cc, [-6, -2, 6, -2], '#e8fbff', 0.9, { alpha: 0.7 }); K.line(cc, [0, -9, 0, 8], '#e8fbff', 0.8, { alpha: 0.5 }); } });
    }
  };
  // клубы дыма/огня/льда и т. п.
  const PUFFS = { smoke: '#b9b1a4', fire: '#ff9a3a', ice: '#bfefff', poison: '#9aff6a', void: '#c890ff', holy: '#fff0b0', dust: '#d8c8a8', blood: '#e84a5a' };
  F.puff = {};
  for (const [k, col] of Object.entries(PUFFS)) {
    F.puff[k] = {
      box: { w: 40, h: 40, ox: 20, oy: 20 },
      draw(c) {
        K.part(c, K.blob([-14, 2, -12, -8, -4, -13, 6, -12, 13, -5, 14, 4, 8, 12, -4, 13, -12, 9]), col, { so: 0.3, ho: 0.18, lw: 1.4, olc: K.dark(col, 0.45) });
      }
    };
  }
  const SPARKS = { gold: '#ffe07a', cyan: '#9ff3ff', white: '#ffffff', violet: '#e0a0ff', red: '#ff7a6a', green: '#b8ff8a', blue: '#8ab8ff' };
  F.spark = {};
  for (const [k, col] of Object.entries(SPARKS)) {
    F.spark[k] = { box: { w: 24, h: 24, ox: 12, oy: 12 }, draw(c) { K.glow(c, 0, 0, 11, col, 0.6); spark4(c, 0, 0, 8, col, 0.18); spark4(c, 0, 0, 4, '#ffffff', 0.25); } };
  }
  // частицы окружения
  F.ambient = {
    petal: { box: { w: 12, h: 12, ox: 6, oy: 6 }, draw(c) { K.part(c, K.ell(0, 0, 4, 2.2, 0.4), '#ffb8d0', { so: 0.25, lw: 0.8, olc: '#c0607a' }); } },
    firefly: { box: { w: 16, h: 16, ox: 8, oy: 8 }, draw(c) { K.glow(c, 0, 0, 7, '#e8ff7a', 0.9); K.fill(c, K.circ(0, 0, 1.4), '#ffffe0'); } },
    wisp: { box: { w: 20, h: 20, ox: 10, oy: 10 }, draw(c) { K.glow(c, 0, 0, 9, '#7affb0', 0.8); K.fill(c, K.circ(0, 0, 2), '#e8fff0'); } },
    snow: { box: { w: 12, h: 12, ox: 6, oy: 6 }, draw(c) { K.fill(c, K.circ(0, 0, 2.2), 'rgba(255,255,255,0.95)'); K.fill(c, K.circ(0, 0, 3.4), 'rgba(255,255,255,0.25)'); } },
    ember: { box: { w: 14, h: 14, ox: 7, oy: 7 }, draw(c) { K.glow(c, 0, 0, 6, '#ff8a2a', 0.9); K.fill(c, K.circ(0, 0, 1.2), '#ffe0a0'); } },
    mote: { box: { w: 16, h: 16, ox: 8, oy: 8 }, draw(c) { K.glow(c, 0, 0, 7, '#c890ff', 0.8); spark4(c, 0, 0, 3.4, '#f0e0ff', 0.3); } }
  };

  // ---------------------------------------------------------------------------
  // Значки интерфейса 64×64 (центр 32,32)
  // ---------------------------------------------------------------------------
  const I = F.icons = {};
  const OL = '#2a1a2e';
  const P = (c, sh, col, o) => K.part(c, sh, col, Object.assign({ lw: 2.6, olc: OL, so: 0.22, ho: 0.12 }, o || {}));
  I.dmg = (c) => { // меч
    c.translate(32, 32);
    c.rotate(-0.78);
    P(c, K.poly([-3.6, -6, 3.6, -6, 4.2, 14, 0, 22, -4.2, 14].map((v, i) => (i % 2 ? -v : v))), '#dfe6f2', { gloss: 0.5 });
    P(c, K.rrect(-12, 4, 24, 5, 2.4), '#f2c04e');
    P(c, K.rrect(-2.6, 9, 5.2, 11, 2), '#7a4628');
    P(c, K.circ(0, 22, 3.6), '#f2c04e');
  };
  I.spd = (c) => { // молния
    c.translate(32, 32);
    P(c, K.poly([4, -24, -12, 4, -1, 4, -6, 24, 12, -6, 1, -6, 8, -24]), '#ffd84a', { gloss: 0.5 });
  };
  I.critC = (c) => { // мишень
    c.translate(32, 32);
    P(c, K.circ(0, 0, 20), '#f6f0e6');
    P(c, K.circ(0, 0, 13.5), '#e8434a', { lw: 2 });
    P(c, K.circ(0, 0, 7), '#f6f0e6', { lw: 2 });
    P(c, K.circ(0, 0, 2.6), '#e8434a', { lw: 1.6 });
  };
  I.critD = (c) => { // взрыв-звезда
    c.translate(32, 32);
    P(c, K.star(0, 0, 24, 11, 8, -Math.PI / 8), '#ff8a3a');
    P(c, K.star(0, 0, 14, 7, 8), '#ffe07a', { lw: 2 });
  };
  I.multi = (c) => { // три стрелы
    c.translate(32, 34);
    for (const a of [-0.45, 0, 0.45]) {
      c.save();
      c.rotate(a);
      K.line(c, [0, 18, 0, -12], OL, 5.2);
      K.line(c, [0, 18, 0, -12], '#c9a66a', 2.6);
      P(c, K.poly([0, -24, 6, -12, -6, -12]), '#dfe6f2', { lw: 2.2 });
      P(c, K.poly([0, 12, 4, 18, 4, 23, 0, 19, -4, 23, -4, 18]), '#7b4dff', { lw: 1.8 });
      c.restore();
    }
  };
  I.hp = (c) => { // каменное сердце-кладка
    c.translate(32, 33);
    const heart = K.path((cc) => { cc.moveTo(0, 20); cc.bezierCurveTo(-30, 0, -18, -26, 0, -12); cc.bezierCurveTo(18, -26, 30, 0, 0, 20); cc.closePath(); }, [-22, -22, 22, 20]);
    P(c, heart, '#ff5a6a', { gloss: 0.6 });
  };
  I.regen = (c) => {
    c.translate(30, 33);
    const heart = K.path((cc) => { cc.moveTo(0, 18); cc.bezierCurveTo(-27, 0, -16, -23, 0, -10); cc.bezierCurveTo(16, -23, 27, 0, 0, 18); cc.closePath(); }, [-20, -20, 20, 18]);
    P(c, heart, '#ff7a9a', { gloss: 0.5 });
    P(c, K.poly([12, 2, 17, 2, 17, -3, 22, -3, 22, 2, 27, 2, 27, 7, 22, 7, 22, 12, 17, 12, 17, 7, 12, 7]), '#7fe07a', { lw: 2 });
  };
  I.armor = (c) => { // щит
    c.translate(32, 32);
    const sh = K.path((cc) => { cc.moveTo(0, -22); cc.quadraticCurveTo(12, -16, 20, -17); cc.quadraticCurveTo(22, 8, 0, 24); cc.quadraticCurveTo(-22, 8, -20, -17); cc.quadraticCurveTo(-12, -16, 0, -22); cc.closePath(); }, [-21, -22, 21, 24]);
    P(c, sh, '#4a7ad8', { gloss: 0.4 });
    P(c, K.path((cc) => { cc.moveTo(0, -14); cc.quadraticCurveTo(7, -10, 12, -11); cc.quadraticCurveTo(13, 4, 0, 14); cc.closePath(); }, [0, -14, 13, 14]), '#8ab0ff', { lw: 1.6, so: 0 });
  };
  I.thorns = (c) => { // шипастый шар
    c.translate(32, 32);
    const p = [];
    for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10, r = i % 2 ? 13 : 23; p.push(cos(a) * r, sin(a) * r); }
    P(c, K.poly(p), '#a8b0c4');
    P(c, K.circ(0, 0, 11), '#6a7088', { lw: 2 });
  };
  I.coin = (c) => {
    c.translate(32, 32);
    P(c, K.circ(0, 0, 21), '#ffc93d', { gloss: 0.6, olc: '#6a4008' });
    c.beginPath();
    c.arc(0, 0, 14, 0, TAU);
    c.strokeStyle = '#d9971a';
    c.lineWidth = 2.4;
    c.stroke();
    spark4(c, 0, 0, 9, '#fff3b8', 0.3);
  };
  I.chest = (c) => {
    c.translate(32, 36);
    P(c, K.rrect(-22, -6, 44, 22, 4), '#a8642e');
    P(c, K.path((cc) => { cc.moveTo(-22, -4); cc.quadraticCurveTo(-22, -22, 0, -22); cc.quadraticCurveTo(22, -22, 22, -4); cc.closePath(); }, [-22, -22, 22, -4]), '#c27a3a');
    P(c, K.rrect(-24, -7, 48, 5, 2), '#f2c04e', { lw: 2 });
    P(c, K.rrect(-5, -10, 10, 12, 2), '#f2c04e', { lw: 2 });
    K.glow(c, 0, -10, 18, '#ffe07a', 0.5);
  };
  I.interest = (c) => { // стопка монет со стрелкой
    c.translate(28, 40);
    for (let i = 0; i < 4; i++) P(c, K.ell(0, -i * 7, 16, 6), '#ffc93d', { lw: 2, olc: '#6a4008', so: 0.3 });
    P(c, K.poly([22, -2, 22, -18, 16, -18, 26, -30, 36, -18, 30, -18, 30, -2]), '#7fe07a', { lw: 2 });
  };
  I.shard = (c) => {
    c.translate(32, 32);
    K.glow(c, 0, 0, 30, '#8fe6ff', 0.4);
    P(c, K.poly([0, -24, 16, -6, 10, 22, -10, 22, -16, -6]), '#7fd8ff', { gloss: 0.9, olc: '#14305a' });
    K.line(c, [-16, -6, 16, -6], '#e8fbff', 1.6, { alpha: 0.8 });
    K.line(c, [0, -24, -5, -6, 0, 22, 5, -6, 0, -24], '#e8fbff', 1.2, { alpha: 0.5 });
  };
  I.meteor = (c) => {
    c.translate(36, 28);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-4, 4 - i * 6); c.lineTo(-28, 26 - i * 4); c.lineWidth = 6 - i; c.strokeStyle = i ? 'rgba(255,150,60,0.6)' : 'rgba(255,220,120,0.8)'; c.lineCap = 'round'; c.stroke(); }
    c.restore();
    P(c, K.blob([-10, -4, -6, -12, 6, -12, 12, -2, 8, 9, -2, 12, -10, 6]), '#6a4038', { rim: '#ffb24a', rima: 0.9 });
  };
  I.skull = (c) => {
    c.translate(32, 32);
    P(c, K.blob([-18, -2, -16, -16, 0, -22, 16, -16, 18, -2, 12, 8, 10, 18, -10, 18, -12, 8]), '#efe6d0');
    K.fill(c, K.ell(-7, -2, 5, 6), OL);
    K.fill(c, K.ell(7, -2, 5, 6), OL);
    K.fill(c, K.poly([0, 4, 3, 10, -3, 10]), OL);
    for (const x of [-5, 0, 5]) K.line(c, [x, 13, x, 18], OL, 1.6);
  };
  I.crown = (c) => {
    c.translate(32, 34);
    P(c, K.poly([-22, 12, -24, -14, -11, -2, 0, -20, 11, -2, 24, -14, 22, 12]), '#ffc93d', { gloss: 0.5, olc: '#6a4008' });
    for (const [x, col] of [[-12, '#3a7bff'], [0, '#e8304a'], [12, '#3a7bff']]) P(c, K.circ(x, 6, 3.4), col, { lw: 1.4 });
  };
  I.snow = (c) => {
    c.translate(32, 32);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3);
      K.line(c, [0, 0, 0, -22], OL, 6.4);
      K.line(c, [-6, -16, 0, -11, 6, -16], OL, 5.4);
      c.restore();
    }
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3);
      K.line(c, [0, 0, 0, -22], '#bfefff', 3);
      K.line(c, [-6, -16, 0, -11, 6, -16], '#bfefff', 2.4);
      c.restore();
    }
  };
  I.chain = (c) => { // цепная молния
    c.translate(32, 32);
    SS.art.bolt(c, -22, -20, 2, 2, 3, 4.4, '#9fd8ff');
    SS.art.bolt(c, 2, 2, 22, -6, 7, 3.6, '#9fd8ff');
    SS.art.bolt(c, 2, 2, 12, 22, 11, 3.6, '#9fd8ff');
    for (const [x, y] of [[-22, -20], [22, -6], [12, 22]]) P(c, K.circ(x, y, 4.4), '#e8f6ff', { lw: 1.8 });
  };
  I.bomb = (c) => {
    c.translate(30, 36);
    P(c, K.circ(0, 0, 17), '#3d3a4a', { gloss: 0.6 });
    P(c, K.rrect(-5, -21, 10, 6, 2), '#6a6878', { lw: 2 });
    K.line(c, [0, -21, 6, -28, 12, -26], '#c9a66a', 2.4, { smooth: true });
    K.glow(c, 13, -27, 9, '#ffb24a', 0.9);
    spark4(c, 13, -27, 6, '#fff3b8', 0.25);
  };
  I.blade = (c) => { // казнь: топор
    c.translate(32, 32);
    c.rotate(-0.6);
    P(c, K.rrect(-2.6, -18, 5.2, 42, 2), '#7a4628');
    P(c, K.path((cc) => { cc.moveTo(2, -20); cc.quadraticCurveTo(22, -22, 22, -4); cc.quadraticCurveTo(14, -8, 2, -4); cc.closePath(); }, [2, -22, 22, -4]), '#dfe6f2', { gloss: 0.5 });
    P(c, K.path((cc) => { cc.moveTo(-2, -20); cc.quadraticCurveTo(-14, -18, -16, -8); cc.quadraticCurveTo(-8, -10, -2, -6); cc.closePath(); }, [-16, -20, -2, -6]), '#c4ccda');
  };
  I.feather = (c) => { // второе дыхание: перо феникса
    c.translate(32, 32);
    c.rotate(0.6);
    K.glow(c, 0, 0, 28, '#ffb24a', 0.4);
    P(c, K.path((cc) => { cc.moveTo(0, 24); cc.quadraticCurveTo(-16, 4, -4, -24); cc.quadraticCurveTo(14, -6, 0, 24); cc.closePath(); }, [-12, -24, 10, 24]), '#ff7a3a', { gloss: 0.4 });
    K.line(c, [0, 26, -2, 0, -4, -20], OL, 1.6, { smooth: true });
    P(c, K.path((cc) => { cc.moveTo(-2, 10); cc.quadraticCurveTo(-8, -2, -3, -14); cc.quadraticCurveTo(4, -2, -2, 10); cc.closePath(); }, [-8, -14, 4, 10]), '#ffd84a', { lw: 1.4, so: 0 });
  };
  I.helmet = (c) => { // герои
    c.translate(32, 34);
    P(c, K.path((cc) => { cc.moveTo(-20, 12); cc.lineTo(-20, -4); cc.quadraticCurveTo(-20, -24, 0, -24); cc.quadraticCurveTo(20, -24, 20, -4); cc.lineTo(20, 12); cc.lineTo(8, 14); cc.lineTo(8, 0); cc.lineTo(-8, 0); cc.lineTo(-8, 14); cc.closePath(); }, [-20, -24, 20, 14]), '#c4ccda', { gloss: 0.5 });
    P(c, K.path((cc) => { cc.moveTo(0, -24); cc.quadraticCurveTo(14, -34, 22, -24); cc.quadraticCurveTo(10, -26, 2, -20); cc.closePath(); }, [0, -34, 22, -20]), '#e8434a', { lw: 2 });
    K.line(c, [0, -22, 0, 0], OL, 2);
  };
  I.hourglass = (c) => {
    c.translate(32, 32);
    P(c, K.rrect(-17, -24, 34, 6, 2.4), '#a8642e');
    P(c, K.rrect(-17, 18, 34, 6, 2.4), '#a8642e');
    P(c, K.path((cc) => { cc.moveTo(-13, -18); cc.lineTo(13, -18); cc.quadraticCurveTo(13, -6, 2, 0); cc.quadraticCurveTo(13, 6, 13, 18); cc.lineTo(-13, 18); cc.quadraticCurveTo(-13, 6, -2, 0); cc.quadraticCurveTo(-13, -6, -13, -18); cc.closePath(); }, [-13, -18, 13, 18]), '#dff4ff', { so: 0.1, ho: 0.2, alpha: 0.95 });
    K.fill(c, K.poly([-8, -12, 8, -12, 0, -2]), '#ffd27a');
    K.fill(c, K.poly([-10, 17, 10, 17, 0, 9]), '#ffd27a');
  };
  I.clover = (c) => {
    c.translate(32, 30);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.rotate((i * Math.PI) / 2 + Math.PI / 4);
      P(c, K.path((cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(-14, -6, -10, -22, 0, -15); cc.bezierCurveTo(10, -22, 14, -6, 0, 0); cc.closePath(); }, [-12, -20, 12, 0]), '#5fbf4a', { lw: 2.2 });
      c.restore();
    }
    K.line(c, [0, 2, 4, 16, 10, 24], OL, 5, { smooth: true });
    K.line(c, [0, 2, 4, 16, 10, 24], '#4a9a3a', 2.6, { smooth: true });
  };
  I.bag = (c) => {
    c.translate(32, 36);
    P(c, K.blob([-6, -16, -18, -6, -20, 8, -12, 18, 12, 18, 20, 8, 18, -6, 6, -16]), '#c49a62');
    P(c, K.rrect(-8, -20, 16, 6, 2.4), '#8a6a3a', { lw: 2 });
    P(c, K.circ(0, 4, 7), '#ffc93d', { lw: 1.8, olc: '#6a4008' });
  };
  I.cracked = (c) => { // стеклянная пушка: треснувший кристалл
    c.translate(32, 32);
    P(c, K.poly([0, -24, 16, -4, 0, 24, -16, -4]), '#ff6a8a', { gloss: 0.8 });
    K.line(c, [-6, -10, 2, -2, -4, 6, 4, 14], OL, 1.8);
  };
  I.sun = (c) => {
    c.translate(32, 32);
    P(c, K.star(0, 0, 25, 15, 12), '#ffb84a', { lw: 2 });
    P(c, K.circ(0, 0, 13), '#ffe07a', { gloss: 0.6 });
  };
  I.potion = (c) => {
    c.translate(32, 34);
    P(c, K.rrect(-5, -24, 10, 9, 2), '#a8642e', { lw: 2 });
    P(c, K.path((cc) => { cc.moveTo(-6, -16); cc.lineTo(6, -16); cc.lineTo(6, -8); cc.quadraticCurveTo(18, -2, 18, 8); cc.quadraticCurveTo(18, 22, 0, 22); cc.quadraticCurveTo(-18, 22, -18, 8); cc.quadraticCurveTo(-18, -2, -6, -8); cc.closePath(); }, [-18, -16, 18, 22]), '#7fe0ff', { gloss: 0.7, alpha: 0.95 });
  };
  I.wave = (c) => { // флажок волны
    c.translate(24, 32);
    P(c, K.rrect(-3, -24, 5, 50, 2), '#7a4628', { lw: 2 });
    P(c, K.path((cc) => { cc.moveTo(2, -22); cc.quadraticCurveTo(14, -28, 28, -20); cc.lineTo(28, 0); cc.quadraticCurveTo(14, -8, 2, -2); cc.closePath(); }, [2, -28, 28, 0]), '#1d8f8a');
    spark4(c, 15, -12, 5, '#f2c04e', 0.35);
  };
  I.anvil = (c) => {
    c.translate(32, 36);
    P(c, K.path((cc) => { cc.moveTo(-26, -14); cc.lineTo(20, -14); cc.quadraticCurveTo(28, -14, 28, -8); cc.lineTo(14, -6); cc.lineTo(10, 4); cc.lineTo(16, 14); cc.lineTo(-16, 14); cc.lineTo(-10, 4); cc.lineTo(-14, -6); cc.quadraticCurveTo(-26, -8, -26, -14); cc.closePath(); }, [-26, -14, 28, 14]), '#6a7088', { gloss: 0.4 });
    K.glow(c, 0, -18, 16, '#ff9a3a', 0.6);
    spark4(c, -4, -22, 6, '#ffe07a', 0.25);
  };
  I.book = (c) => {
    c.translate(32, 32);
    P(c, K.rrect(-20, -22, 40, 44, 4), '#7a3a5a');
    P(c, K.rrect(-14, -22, 32, 40, 3), '#f6ecd6', { lw: 2 });
    P(c, K.rrect(-20, -22, 9, 44, 3), '#5a2a42', { lw: 2 });
    P(c, K.circ(3, -2, 7), '#f2c04e', { lw: 1.8 });
  };
  I.gear = (c) => {
    c.translate(32, 32);
    const p = [];
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, r = (i % 4) < 2 ? 22 : 16; p.push(cos(a) * r, sin(a) * r); }
    P(c, K.poly(p), '#a8b0c4');
    P(c, K.circ(0, 0, 7), '#5a6078', { lw: 2 });
  };
  I.auto = (c) => {
    c.translate(32, 32);
    for (const sd of [0, 1]) {
      c.save();
      c.rotate(sd * Math.PI);
      c.beginPath();
      c.arc(0, 0, 17, Math.PI * 1.1, Math.PI * 1.85);
      c.lineWidth = 9;
      c.strokeStyle = OL;
      c.lineCap = 'round';
      c.stroke();
      c.lineWidth = 5;
      c.strokeStyle = '#7fe07a';
      c.stroke();
      P(c, K.poly([10, -22, 22, -12, 8, -8]), '#7fe07a', { lw: 2, so: 0 });
      c.restore();
    }
  };
  I.star = (c) => {
    c.translate(32, 33);
    K.glow(c, 0, 0, 30, '#ffe07a', 0.5);
    const p = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 11 : 23; p.push(cos(a) * r, sin(a) * r); }
    P(c, K.blob(p, 0.06), '#ffd84a', { gloss: 0.7, olc: '#7a4a08' });
  };
  I.portal = (c) => {
    c.translate(32, 32);
    P(c, K.ell(0, 0, 18, 24), '#6a2bc4', { gloss: 0.3 });
    c.save();
    c.beginPath();
    c.ellipse(0, 0, 16, 22, 0, 0, TAU);
    c.clip();
    for (let k = 0; k < 3; k++) { c.beginPath(); for (let i = 0; i <= 20; i++) { const a = k * 2.1 + i * 0.25, r = i; c.lineTo(cos(a) * r * 0.8, sin(a) * r); } c.strokeStyle = 'rgba(230,180,255,0.8)'; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
  };
  I.sound = (c) => {
    c.translate(30, 32);
    P(c, K.poly([-18, -8, -8, -8, 4, -20, 4, 20, -8, 8, -18, 8]), '#dfe6f2', { lw: 2.4 });
    for (const r of [10, 17]) { c.beginPath(); c.arc(6, 0, r, -0.8, 0.8); c.lineWidth = 3.4; c.strokeStyle = OL; c.lineCap = 'round'; c.stroke(); }
  };
  I.music = (c) => {
    c.translate(32, 32);
    P(c, K.ell(-10, 14, 8, 6, -0.3), '#ffd84a', { lw: 2.2 });
    P(c, K.ell(12, 8, 8, 6, -0.3), '#ffd84a', { lw: 2.2 });
    K.line(c, [-3, 13, -3, -18, 19, -24, 19, 7], OL, 6);
    K.line(c, [-3, 13, -3, -18, 19, -24, 19, 7], '#ffd84a', 2.6);
  };
  I.vibro = (c) => {
    c.translate(32, 32);
    P(c, K.rrect(-11, -20, 22, 40, 5), '#5a6078');
    P(c, K.rrect(-7, -15, 14, 26, 2), '#9fe8ff', { lw: 1.6, so: 0 });
    for (const sd of [-1, 1]) { K.line(c, [sd * 16, -10, sd * 20, -4, sd * 16, 2, sd * 20, 8], OL, 2.4); }
  };
  I.play = (c) => { c.translate(32, 32); P(c, K.poly([-12, -18, 18, 0, -12, 18]), '#7fe07a'); };
  I.pause = (c) => { c.translate(32, 32); P(c, K.rrect(-14, -16, 10, 32, 3), '#dfe6f2'); P(c, K.rrect(4, -16, 10, 32, 3), '#dfe6f2'); };
  I.lock = (c) => {
    c.translate(32, 34);
    c.beginPath();
    c.arc(0, -8, 10, Math.PI, 0);
    c.lineWidth = 8;
    c.strokeStyle = OL;
    c.stroke();
    c.lineWidth = 4.4;
    c.strokeStyle = '#a8b0c4';
    c.stroke();
    P(c, K.rrect(-15, -8, 30, 24, 4), '#f2c04e');
    K.fill(c, K.circ(0, 2, 3.4), OL);
  };
  I.gift = (c) => {
    c.translate(32, 34);
    P(c, K.rrect(-20, -8, 40, 26, 3), '#e8434a');
    P(c, K.rrect(-22, -16, 44, 10, 3), '#ff6a6a', { lw: 2.2 });
    P(c, K.rrect(-4, -16, 8, 34, 1), '#ffd84a', { lw: 1.8, so: 0 });
    P(c, K.ell(-8, -20, 8, 5, 0.4), '#ffd84a', { lw: 1.8 });
    P(c, K.ell(8, -20, 8, 5, -0.4), '#ffd84a', { lw: 1.8 });
  };
  I.rewind = (c) => {
    c.translate(32, 32);
    c.beginPath();
    c.arc(0, 0, 17, -2.6, 2.2);
    c.lineWidth = 9;
    c.strokeStyle = OL;
    c.lineCap = 'round';
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = '#ffd84a';
    c.stroke();
    P(c, K.poly([-22, -18, -6, -16, -18, -4]), '#ffd84a', { lw: 2, so: 0 });
  };
  I.eye = (c) => {
    c.translate(32, 32);
    P(c, K.path((cc) => { cc.moveTo(-24, 0); cc.quadraticCurveTo(0, -24, 24, 0); cc.quadraticCurveTo(0, 24, -24, 0); cc.closePath(); }, [-24, -12, 24, 12]), '#f6f0e6', { so: 0.1 });
    P(c, K.circ(0, 0, 9), '#3a9a8a', { lw: 2 });
    K.fill(c, K.circ(0, 0, 4), OL);
    K.fill(c, K.circ(-3, -3, 2), '#fff');
  };

  // Нарисовать значок в canvas нужного размера (для интерфейса)
  F.iconCanvas = function (name, size, dpr) {
    const d = dpr || 1;
    const cv = K.canvas(size * d, size * d);
    const c = cv.getContext('2d');
    c.scale((size * d) / 64, (size * d) / 64);
    try { (I[name] || I.star)(c); } catch (e) { /* значок не должен ронять интерфейс */ }
    return cv;
  };
})(typeof window !== 'undefined' ? window : globalThis);
