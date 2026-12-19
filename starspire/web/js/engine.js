/* Звёздный шпиль — игровой движок без DOM: волны, враги, башня, герои, снаряды, золото, дары, кузня.
   Один и тот же код крутится в игре и в симуляторе баланса (node tools/simulate.mjs). */
(function (root) {
  'use strict';
  const SS = root.SS;
  const U = SS.util, D = SS.data, L = SS.L;
  const E = SS.engine = {};
  const PI = Math.PI;
  const min = Math.min, max = Math.max, floor = Math.floor, pow = Math.pow;
  E.VERSION = 1;

  // ---------------------------------------------------------------------------
  // Кривые роста по номеру волны
  // ---------------------------------------------------------------------------
  E.hpM = (w) => pow(1.15, w - 1) * (1 + (w - 1) * 0.04);
  E.dmgM = (w) => pow(1.1, w - 1) * (1 + (w - 1) * 0.02);
  E.goldM = (w) => pow(1.075, w - 1) * (1 + (w - 1) * 0.02);
  E.biomeIndex = (w) => floor((w - 1) / 10) % D.biomes.length;
  E.biomeId = (w) => D.biomes[E.biomeIndex(w)].id;
  E.isBossWave = (w) => w % 10 === 0;

  // ---------------------------------------------------------------------------
  // Мета-прогресс (сохраняется навсегда)
  // ---------------------------------------------------------------------------
  E.newMeta = function () {
    const now = Date.now();
    return {
      v: E.VERSION, shards: 0, totalShards: 0, forge: {}, heroes: { aria: 1 },
      best: 0, bestShards: 0, runs: 0, seen: {}, kills: {}, firstKill: {},
      settings: { sound: true, music: true, vibro: true, autoBuy: false, autoPerk: false, autoRestart: true, speed: 1, numbers: true, panel: true },
      stats: { kills: 0, bosses: 0, gold: 0, time: 0, meteors: 0, perks: 0 },
      lastSeen: now, created: now, saved: now, tip: 0, run: null
    };
  };
  E.fixMeta = function (m) {
    const d = E.newMeta();
    if (!m || typeof m !== 'object') return d;
    for (const k of Object.keys(d)) if (m[k] == null || typeof m[k] !== typeof d[k]) m[k] = d[k];
    for (const k of Object.keys(d.settings)) if (m.settings[k] == null) m.settings[k] = d.settings[k];
    for (const k of Object.keys(d.stats)) if (typeof m.stats[k] !== 'number') m.stats[k] = 0;
    if (!m.heroes.aria) m.heroes.aria = 1;
    m.v = E.VERSION;
    return m;
  };

  const fl = (meta, id) => meta.forge[id] | 0;
  E.metaMods = function (meta) {
    return {
      power: pow(1.08, fl(meta, 'power')),
      walls: pow(1.1, fl(meta, 'walls')),
      gold: 1 + 0.12 * fl(meta, 'gold'),
      start: fl(meta, 'start') ? Math.round(25 * (pow(1.55, fl(meta, 'start')) - 1)) : 0,
      shards: 1 + 0.1 * fl(meta, 'shards'),
      meteor: 1 + 0.25 * fl(meta, 'meteor'),
      meteorRate: 1 + 0.08 * fl(meta, 'meteor'),
      heroes: pow(1.1, fl(meta, 'heroes')),
      rerolls: fl(meta, 'reroll'),
      luck: fl(meta, 'luck'),
      skip: fl(meta, 'skip'),
      offlineH: 8 + 2 * fl(meta, 'offline'),
      offlineEff: 1 + 0.15 * fl(meta, 'offline'),
      auto: fl(meta, 'auto') > 0,
      speed3: fl(meta, 'speed3') > 0
    };
  };
  E.forgeLevel = fl;
  E.forgeCost = function (meta, id) {
    const f = D.forgeIndex[id];
    const lv = fl(meta, id);
    if (f.max && lv >= f.max) return Infinity;
    return Math.ceil(f.base * pow(f.growth, lv));
  };
  E.forgeBuy = function (meta, id) {
    const c = E.forgeCost(meta, id);
    if (!(c <= meta.shards)) return false;
    meta.shards -= c;
    meta.forge[id] = fl(meta, id) + 1;
    return true;
  };
  E.startWaveFor = function (meta) {
    const s = fl(meta, 'skip');
    if (!s) return 1;
    return max(1, min(1 + 5 * s, floor(meta.best / 2)));
  };

  // герои
  E.heroLevel = (meta, id) => meta.heroes[id] | 0;
  E.heroMult = (lv) => pow(1.2, max(0, lv - 1)) * (1 + 0.05 * max(0, lv - 1));
  E.heroCost = function (meta, id) {
    const lv = E.heroLevel(meta, id);
    if (!lv) return D.heroes[id].cost;
    const k = 1 + D.heroOrder.indexOf(id) * 0.15;
    return Math.ceil(4 * pow(1.42, lv - 1) * k);
  };
  E.heroBuy = function (meta, id) {
    const c = E.heroCost(meta, id);
    if (c > meta.shards) return false;
    meta.shards -= c;
    meta.heroes[id] = E.heroLevel(meta, id) + 1;
    return true;
  };

  // ---------------------------------------------------------------------------
  // Забег
  // ---------------------------------------------------------------------------
  function baseMod() {
    return {
      dmg: 1, spd: 1, hp: 1, gold: 1, boss: 1, hero: 1, cd: 1, metRate: 1, bossGold: 1, shards: 1,
      crit: 0, critD: 0, regenPct: 0, chain: 0, splash: 0, slow: 0, exec: 0, revive: 0, metCharges: 0,
      dbl: 0, waveShield: 0, thorns: 0, multi: 0, interest: 0, starfall: 0
    };
  }
  E.newRun = function (meta, opts) {
    opts = opts || {};
    const mm = E.metaMods(meta);
    const sw = opts.wave || E.startWaveFor(meta);
    const run = {
      wave: sw - 1, startWave: sw, phase: 'rest', phaseT: 1.2, t: 0, wt: 0,
      gold: mm.start + (sw > 1 ? floor(E.goldM(sw) * 40 * (sw - 1) * 0.35) : 0), goldEarned: 0,
      kills: 0, bossKills: 0, lv: {}, perks: {}, perkList: [], mod: baseMod(),
      hp: 1, maxHp: 1, shield: 0, enemies: [], shots: [], ev: [], spawnQ: [],
      heroes: [], meteor: { charges: 1, t: 0 }, offer: null, rerolls: mm.rerolls,
      revived: 0, nextId: 1, over: false, starT: 8, autoT: 0, buyT: 0, regenAcc: 0,
      tier: 1, dmgDealt: 0, waveKills: 0, waveGold: 0, bossAlive: null, heroDmg: {}
    };
    for (const k of Object.keys(D.upgradeIndex)) run.lv[k] = 0;
    let slot = 0;
    for (const id of D.heroOrder) {
      const lv = E.heroLevel(meta, id);
      if (!lv) continue;
      run.heroes.push({ id, lv, slot: slot++, atkT: 0.5 + Math.random(), cdT: D.heroes[id].skill.cd * 0.6, anim: 'idle', animT: Math.random() * 2, cast: 0 });
    }
    E.recalc(run, meta);
    run.hp = run.maxHp;
    run.meteor.charges = run.st.metMax;
    return run;
  };

  // Восстановить забег из краткой записи (после перезапуска игры волна начинается заново)
  E.packRun = function (run) {
    if (!run || run.over) return null;
    return {
      wave: run.phase === 'fight' ? run.wave - 1 : run.wave, startWave: run.startWave, gold: run.gold, goldEarned: run.goldEarned,
      kills: run.kills, bossKills: run.bossKills, lv: run.lv, perks: run.perks, perkList: run.perkList,
      hpPct: run.hp / run.maxHp, rerolls: run.rerolls, revived: run.revived, t: run.t, offer: run.offer, dmgDealt: run.dmgDealt
    };
  };
  E.unpackRun = function (meta, p) {
    const run = E.newRun(meta, { wave: 1 });
    run.wave = max(0, p.wave | 0);
    run.startWave = p.startWave || 1;
    run.gold = +p.gold || 0;
    run.goldEarned = +p.goldEarned || 0;
    run.kills = p.kills | 0;
    run.bossKills = p.bossKills | 0;
    for (const k of Object.keys(run.lv)) run.lv[k] = (p.lv && p.lv[k]) | 0;
    run.perks = {};
    run.perkList = [];
    for (const id of p.perkList || []) if (D.perkIndex[id]) applyPerk(run, id, true);
    run.rerolls = p.rerolls | 0;
    run.revived = p.revived | 0;
    run.t = +p.t || 0;
    run.dmgDealt = +p.dmgDealt || 0;
    E.recalc(run, meta);
    run.hp = run.maxHp * U.clamp(+p.hpPct || 1, 0.05, 1);
    if (p.offer && p.offer.length) { run.offer = p.offer.filter((id) => D.perkIndex[id]); if (run.offer.length) run.phase = 'perk'; }
    return run;
  };

  // Пересчёт характеристик башни и героев
  E.recalc = function (run, meta) {
    const lv = run.lv, m = run.mod, mm = E.metaMods(meta);
    const oldMax = run.maxHp;
    const st = run.st = {};
    st.dmg = 5 * pow(1.08, lv.dmg) * (1 + 0.1 * lv.dmg) * max(0.3, m.dmg) * mm.power;
    st.rate = (1 + 0.05 * lv.spd) * m.spd;
    st.crit = min(0.9, 0.03 + 0.012 * lv.critC + m.crit);
    st.critD = 1.6 + 0.1 * lv.critD + m.critD;
    st.multi = 0.035 * lv.multi + m.multi;
    st.maxHp = 60 * pow(1.04, lv.hp) * (1 + 0.1 * lv.hp) * max(0.3, m.hp) * mm.walls;
    st.regen = st.maxHp * (0.001 * lv.regen + m.regenPct);
    st.armor = 1 - pow(0.975, lv.armor);
    st.thorns = 0.1 * lv.thorns + m.thorns;
    st.goldK = (1 + 0.04 * lv.goldKill) * m.gold * mm.gold;
    st.goldW = 1 + 0.15 * lv.goldWave;
    st.interest = 0.01 * lv.interest + m.interest;
    st.dust = 1 + 0.03 * lv.dust;
    st.hero = m.hero * mm.heroes;
    st.metDmg = 25 * mm.meteor;
    st.metRate = m.metRate * mm.meteorRate;
    st.metMax = 2 + m.metCharges;
    st.goldHero = run.heroes.some((h) => h.id === 'murlin') ? 1 + D.heroes.murlin.gold : 1;
    run.maxHp = st.maxHp;
    if (oldMax > 1 && run.maxHp > oldMax) run.hp += run.maxHp - oldMax; // прибавка прочности сразу заполняется
    run.hp = min(run.hp, run.maxHp);
    let total = 0;
    for (const k of Object.keys(lv)) total += lv[k];
    run.tier = total < 15 ? 1 : total < 45 ? 2 : total < 100 ? 3 : 4;
    return st;
  };

  // улучшения забега
  E.upCost = function (run, id) {
    const u = D.upgradeIndex[id];
    const lv = run.lv[id] | 0;
    if (u.max && lv >= u.max) return Infinity;
    return Math.ceil(u.base * pow(u.growth, lv));
  };
  E.buy = function (run, meta, id) {
    if (run.over) return false;
    const c = E.upCost(run, id);
    if (!(c <= run.gold)) return false;
    run.gold -= c;
    run.lv[id] = (run.lv[id] | 0) + 1;
    const oldTier = run.tier;
    E.recalc(run, meta);
    if (run.tier > oldTier) run.ev.push({ t: 'tier', tier: run.tier });
    return true;
  };
  // значение характеристики для подписи в интерфейсе: [сейчас, после покупки]
  E.upValue = function (run, meta, id) {
    const st = run.st;
    const get = () => {
      switch (id) {
        case 'dmg': return run.st.dmg;
        case 'spd': return run.st.rate;
        case 'critC': return run.st.crit;
        case 'critD': return run.st.critD;
        case 'multi': return run.st.multi;
        case 'hp': return run.st.maxHp;
        case 'regen': return run.st.regen;
        case 'armor': return run.st.armor;
        case 'thorns': return run.st.thorns;
        case 'goldKill': return run.st.goldK;
        case 'goldWave': return run.st.goldW * waveBonusBase(run.wave + 1);
        case 'interest': return run.st.interest;
        case 'dust': return run.st.dust;
      }
      return 0;
    };
    const now = get();
    run.lv[id]++;
    E.recalc(run, meta);
    const next = get();
    run.lv[id]--;
    const keepHp = run.hp;
    E.recalc(run, meta);
    run.hp = keepHp;
    void st;
    return [now, next];
  };
  const waveBonusBase = (w) => (5 + w * 0.4) * E.goldM(w);

  // автоулучшение: самое выгодное доступное
  const AUTO_W = { dmg: 1.5, hp: 1.15, spd: 1.1, critC: 1, critD: 0.9, multi: 0.95, regen: 0.7, armor: 0.85, thorns: 0.5, goldKill: 1.05, goldWave: 0.8, interest: 0.75, dust: 0.35 };
  E.autoPick = function (run) {
    let best = null, bv = Infinity;
    for (const id of Object.keys(AUTO_W)) {
      const c = E.upCost(run, id);
      if (!isFinite(c)) continue;
      const v = c / AUTO_W[id];
      if (v < bv) { bv = v; best = id; }
    }
    return best && E.upCost(run, best) <= run.gold ? best : null;
  };

  // герой открыт или улучшен посреди забега
  E.syncHeroes = function (run, meta) {
    let slot = 0;
    for (const id of D.heroOrder) {
      const lv = E.heroLevel(meta, id);
      if (!lv) continue;
      let h = run.heroes.find((x) => x.id === id);
      if (!h) { h = { id, lv, slot, atkT: 1, cdT: D.heroes[id].skill.cd * 0.5, anim: 'idle', animT: 0, cast: 0 }; run.heroes.push(h); run.ev.push({ t: 'heroJoin', id }); }
      h.lv = lv;
      h.slot = slot++;
    }
    run.heroes.sort((a, b) => a.slot - b.slot);
    E.recalc(run, meta);
  };

  // ---------------------------------------------------------------------------
  // Волны
  // ---------------------------------------------------------------------------
  function planWave(run) {
    const w = run.wave;
    const bi = E.biomeIndex(w);
    const B = D.biomes[bi];
    const inBiome = ((w - 1) % 10) + 1;
    const roster = B.mobs.filter((m) => inBiome >= m[2] || w > 60).map((m) => [m[0], m[1]]);
    const boss = E.isBossWave(w);
    let n = min(8 + floor(w * 1.4), 64);
    if (boss) n = floor(n * 0.5);
    const dur = 11 + min(w, 40) * 0.35;
    const q = [];
    for (let i = 0; i < n; i++) {
      const elite = w >= 12 && Math.random() < min(0.03 + w * 0.001, 0.12);
      q.push({ at: (i / n) * dur + Math.random() * 1.2, kind: U.weighted(roster), elite });
    }
    if (boss) {
      const bk = B.boss || D.bossCycle[(w / 10 - 1) % D.bossCycle.length];
      q.push({ at: dur * 0.3, kind: bk, boss: true });
    }
    q.sort((a, b) => a.at - b.at);
    run.spawnQ = q;
    run.wt = 0;
    run.waveKills = 0;
    run.waveGold = 0;
  }

  function startWave(run, meta) {
    run.wave++;
    run.phase = 'fight';
    planWave(run);
    if (run.mod.waveShield) run.shield = max(run.shield, run.maxHp * run.mod.waveShield);
    run.ev.push({ t: 'wave', wave: run.wave, boss: E.isBossWave(run.wave), biome: E.biomeId(run.wave), newBiome: run.wave === run.startWave || (run.wave - 1) % 10 === 0 });
    void meta;
  }

  function endWave(run, meta) {
    const w = run.wave;
    let bonus = waveBonusBase(w) * run.st.goldW * run.st.goldK;
    const intr = min(run.gold * run.st.interest, waveBonusBase(w) * 6);
    bonus += intr;
    run.gold += bonus;
    run.goldEarned += bonus;
    meta.stats.gold += bonus;
    if (w > meta.best) meta.best = w;
    run.ev.push({ t: 'waveEnd', wave: w, gold: bonus });
    if (w % 5 === 0) {
      run.offer = rollPerks(run, meta);
      run.phase = 'perk';
      run.phaseT = 0;
      run.ev.push({ t: 'offer' });
    } else {
      run.phase = 'rest';
      run.phaseT = 2.2;
    }
  }

  // ---------------------------------------------------------------------------
  // Дары звезды
  // ---------------------------------------------------------------------------
  function rollPerks(run, meta) {
    const luck = fl(meta, 'luck');
    const wts = [D.rarity[0].w, D.rarity[1].w + luck * 1.6, D.rarity[2].w + luck * 0.9, D.rarity[3].w + luck * 0.3];
    const out = [];
    let guard = 0;
    while (out.length < 3 && guard++ < 200) {
      const r = U.weighted(wts.map((w, i) => [i, w]));
      const pool = D.perks.filter((p) => p.r === r && !out.includes(p.id) && !(p.max && (run.perks[p.id] | 0) >= p.max) && !(p.id === 'phoenix' && run.revived));
      if (!pool.length) continue;
      out.push(U.pick(pool).id);
    }
    return out;
  }
  function applyPerk(run, id, silent) {
    const p = D.perkIndex[id];
    run.perks[id] = (run.perks[id] | 0) + 1;
    run.perkList.push(id);
    if (p.mod) for (const k of Object.keys(p.mod)) run.mod[k] += p.mod[k]; // прибавки складываются, а не перемножаются
    if (p.add) for (const k of Object.keys(p.add)) run.mod[k] += p.add[k];
    if (!silent && p.heal) run.hp = 1e300; // после пересчёта обрежется до максимума
  }
  E.pickPerk = function (run, meta, i) {
    if (run.phase !== 'perk' || !run.offer) return false;
    const id = run.offer[i];
    if (!id) return false;
    applyPerk(run, id);
    const mx = run.st.metMax;
    E.recalc(run, meta);
    if (run.st.metMax > mx) run.meteor.charges += run.st.metMax - mx;
    run.offer = null;
    run.phase = 'rest';
    run.phaseT = 1.2;
    meta.stats.perks++;
    run.ev.push({ t: 'perk', id });
    return true;
  };
  E.reroll = function (run, meta) {
    if (run.phase !== 'perk' || run.rerolls <= 0) return false;
    run.rerolls--;
    run.offer = rollPerks(run, meta);
    return true;
  };
  E.autoPerk = function (run) {
    let bi = 0;
    for (let i = 1; i < run.offer.length; i++) if (D.perkIndex[run.offer[i]].r > D.perkIndex[run.offer[bi]].r) bi = i;
    return bi;
  };

  // ---------------------------------------------------------------------------
  // Враги
  // ---------------------------------------------------------------------------
  function spawn(run, kind, o) {
    o = o || {};
    const boss = !!D.bosses[kind];
    const base = boss ? D.bosses[kind] : D.enemies[kind];
    const w = run.wave;
    const cyc = 1 + floor((w - 1) / 60) * 0.5;
    let hp = base.hp * E.hpM(w) * cyc;
    if (boss) hp *= 9;
    if (o.elite) hp *= 3.5;
    if (o.small) hp *= 0.35;
    const a = o.a != null ? o.a : U.rand(-PI + 0.3, -0.3);
    const tx = L.bar.cx + (L.bar.rx + 7) * Math.cos(a), ty = L.bar.cy + (L.bar.ry + 7) * Math.sin(a);
    const x = o.x != null ? o.x : L.portal.x + U.rand(-9, 9);
    const y = o.y != null ? o.y : L.portal.y + U.rand(0, 5);
    let sx = tx, sy = ty;
    if (base.ranged) {
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
      const r = base.ranged * (0.85 + Math.random() * 0.3);
      sx = tx - (dx / d) * r;
      sy = ty - (dy / d) * r;
    }
    const e = {
      id: run.nextId++, kind, boss, elite: !!o.elite, small: !!o.small, x, y, tx, ty, sx, sy,
      hp, maxHp: hp, inc: 0, spd: base.spd * (o.small ? 1.25 : 1) * (0.92 + Math.random() * 0.16),
      dmg: base.dmg * E.dmgM(w) * (o.elite ? 2 : 1) * (boss ? 1.3 : 1) * (o.small ? 0.5 : 1),
      rate: base.rate, gold: base.gold * E.goldM(w) * (o.elite ? 4 : 1) * (o.small ? 0.3 : 1),
      armor: base.armor || 0, dodge: base.dodge || 0, fly: !!base.fly, ranged: base.ranged || 0,
      state: 'walk', atkT: 0, struck: false, slowT: 0, slowK: 0, freezeT: 0, stunT: 0, hitT: 0, t: Math.random() * 10,
      sumT: base.summon ? base.summon.every * 0.6 : 0, healT: base.heal ? 3 + Math.random() * 2 : 0, lastHit: 0,
      splitIdx: 0, wob: Math.random() * 10, sc: base.sc * (o.small ? 0.62 : 1) * (o.elite ? 1.15 : 1), spawnT: 0, dead: false
    };
    run.enemies.push(e);
    if (boss) { run.bossAlive = e; run.ev.push({ t: 'boss', kind, e }); }
    return e;
  }
  E.spawn = spawn;

  function enemySpeed(e) {
    return e.spd * (0.45 + 0.55 * L.persp(e.y));
  }

  function hurt(run, meta, e, dmg, o) {
    if (e.dead) return 0;
    o = o || {};
    if (e.dodge && o.proj && Math.random() < e.dodge) { run.ev.push({ t: 'miss', x: e.x, y: e.y }); return 0; }
    let d = dmg * (1 - e.armor);
    if (e.boss) d *= run.mod.boss;
    e.hp -= d;
    e.hitT = 0.14;
    e.lastHit = run.t;
    run.dmgDealt += d;
    if (o.src) run.heroDmg[o.src] = (run.heroDmg[o.src] || 0) + d;
    if (o.slow) { e.slowK = max(e.slowT > 0 ? e.slowK : 0, o.slow); e.slowT = max(e.slowT, o.slowT || 2); }
    if (o.stun && !e.boss) e.stunT = max(e.stunT, o.stun);
    if (o.num !== false) run.ev.push({ t: 'dmg', x: e.x, y: e.y, v: d, crit: !!o.crit, e });
    if (!e.boss && run.mod.exec && e.hp > 0 && e.hp < e.maxHp * run.mod.exec) { e.hp = 0; run.ev.push({ t: 'exec', x: e.x, y: e.y }); }
    // Праматерь слизи рожает слизней
    if (e.kind === 'slimeQueen' && e.hp > 0) {
      const th = D.bosses.slimeQueen.splitAt;
      while (e.splitIdx < th.length && e.hp < e.maxHp * th[e.splitIdx]) {
        e.splitIdx++;
        for (let i = 0; i < 4; i++) spawn(run, 'slime', { x: e.x + U.rand(-20, 20), y: e.y + U.rand(-6, 6), a: U.rand(-PI + 0.3, -0.3) });
        run.ev.push({ t: 'split', x: e.x, y: e.y });
      }
    }
    if (e.hp <= 0) kill(run, meta, e);
    return d;
  }
  E.hurt = hurt;

  function kill(run, meta, e) {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    let g = e.gold * run.st.goldK * run.st.goldHero;
    if (e.boss) g *= run.mod.bossGold;
    if (run.mod.dbl && Math.random() < run.mod.dbl) g *= 2;
    run.gold += g;
    run.goldEarned += g;
    run.waveGold += g;
    run.kills++;
    run.waveKills++;
    meta.stats.kills++;
    meta.stats.gold += g;
    meta.kills[e.kind] = (meta.kills[e.kind] | 0) + 1;
    if (!meta.firstKill[e.kind]) {
      meta.firstKill[e.kind] = 1;
      const bonus = e.boss ? 8 : 2;
      meta.shards += bonus;
      meta.totalShards += bonus;
      run.ev.push({ t: 'firstKill', kind: e.kind, shards: bonus });
    }
    if (e.boss) { run.bossKills++; meta.stats.bosses++; if (run.bossAlive === e) run.bossAlive = null; }
    run.ev.push({ t: 'kill', x: e.x, y: e.y, kind: e.kind, gold: g, boss: e.boss, elite: e.elite, fly: e.fly, sc: e.sc, e });
    if (e.kind === 'slime' && !e.small) {
      for (let i = 0; i < D.enemies.slime.split; i++) {
        spawn(run, 'slime', { small: true, x: e.x + (i ? 8 : -8), y: e.y + U.rand(-3, 3), a: Math.atan2(e.ty - L.bar.cy, (e.tx - L.bar.cx) * (L.bar.ry / L.bar.rx)) + (i ? 0.08 : -0.08) });
      }
    }
  }

  // урон по башне
  function towerHit(run, meta, amount, src) {
    if (run.over) return;
    let d = amount * (1 - run.st.armor);
    if (run.shield > 0) {
      const a = min(run.shield, d);
      run.shield -= a;
      d -= a;
    }
    run.hp -= d;
    run.ev.push({ t: 'hit', x: src ? src.tx : L.bar.cx, y: src ? src.ty : L.bar.cy - L.bar.ry, v: d, boss: src && src.boss });
    if (src && !src.dead && run.st.thorns > 0 && !src.ranged) hurt(run, meta, src, run.st.dmg * run.st.thorns, { num: false });
    if (run.hp <= 0) {
      if (run.mod.revive > run.revived) {
        run.revived++;
        run.hp = run.maxHp * 0.6;
        run.ev.push({ t: 'revive' });
        for (const e of run.enemies) if (!e.dead && !e.boss) { e.stunT = 2; }
      } else gameOver(run, meta);
    }
  }

  function gameOver(run, meta) {
    run.hp = 0;
    run.over = true;
    run.phase = 'over';
    const res = E.runResult(run, meta);
    run.result = res;
    meta.shards += res.shards;
    meta.totalShards += res.shards;
    meta.runs++;
    if (run.wave > meta.best) meta.best = run.wave;
    if (res.shards > meta.bestShards) meta.bestShards = res.shards;
    meta.stats.time += run.t;
    meta.run = null;
    run.ev.push({ t: 'over', res });
  }
  E.runResult = function (run, meta) {
    const mm = E.metaMods(meta);
    const w = max(0, run.wave - 1);
    const base = pow(w, 1.3) * 0.85 + run.kills / 60 + run.bossKills * 5;
    const shards = floor(base * mm.shards * run.st.dust * run.mod.shards);
    return { wave: run.wave, kills: run.kills, bosses: run.bossKills, gold: run.goldEarned, shards, time: run.t, best: run.wave > meta.best };
  };
  // сдаться и забрать награду
  E.surrender = function (run, meta) { if (!run.over) gameOver(run, meta); };

  // ---------------------------------------------------------------------------
  // Выбор целей
  // ---------------------------------------------------------------------------
  function remaining(e) { return Math.hypot(e.sx - e.x, e.sy - e.y) - (e.state === 'atk' ? 50 : 0); }
  function targets(run, n, filter) {
    const list = [];
    for (const e of run.enemies) {
      if (e.dead || e.spawnT < 0.4) continue;
      if (filter && !filter(e)) continue;
      if (e.inc >= e.hp) continue;
      list.push(e);
    }
    if (list.length <= n) return list.sort((a, b) => remaining(a) - remaining(b));
    list.sort((a, b) => remaining(a) - remaining(b));
    return list.slice(0, n);
  }
  function anyTarget(run) {
    let best = null, bd = Infinity;
    for (const e of run.enemies) {
      if (e.dead || e.spawnT < 0.4) continue;
      const r = remaining(e);
      if (r < bd) { bd = r; best = e; }
    }
    return best;
  }
  function densest(run, rad) {
    let best = null, bn = -1;
    for (const e of run.enemies) {
      if (e.dead || e.spawnT < 0.4) continue;
      let n = 0;
      for (const o of run.enemies) if (!o.dead && Math.abs(o.x - e.x) < rad && Math.abs(o.y - e.y) < rad * 0.6) n += o.boss ? 3 : 1;
      if (n > bn) { bn = n; best = e; }
    }
    return best;
  }
  function inRadius(run, x, y, r, fn) {
    for (const e of run.enemies) {
      if (e.dead) continue;
      const s = L.persp(e.y);
      const dx = (e.x - x) / s, dy = (e.y - y) / (s * 0.6);
      if (dx * dx + dy * dy < r * r) fn(e);
    }
  }

  function rollCrit(run) { return Math.random() < run.st.crit; }

  // ---------------------------------------------------------------------------
  // Снаряды
  // ---------------------------------------------------------------------------
  function shoot(run, k, from, e, dmg, o) {
    const s = Object.assign({ k, x: from[0], y: from[1], sx: from[0], sy: from[1], tgt: e, tx: e.x, ty: e.y - 14 * e.sc * L.persp(e.y), dmg, t: 0, v: 430, dead: false }, o || {});
    if (s.arc) {
      const d = Math.hypot(s.tx - s.x, s.ty - s.y);
      s.dur = 0.45 + d / 520;
      // упреждение
      const ve = enemySpeed(e) * (e.state === 'walk' ? 1 : 0);
      const dx = e.sx - e.x, dy = e.sy - e.y, dl = Math.hypot(dx, dy) || 1;
      const lead = min(dl, ve * s.dur * 0.9);
      s.tx = e.x + (dx / dl) * lead;
      s.ty = e.y + (dy / dl) * lead;
    }
    if (e && !s.arc) e.inc += dmg;
    run.shots.push(s);
    return s;
  }

  function towerFire(run, meta) {
    const st = run.st;
    let n = 1;
    const m = st.multi;
    n += floor(m) + (Math.random() < m % 1 ? 1 : 0);
    const list = targets(run, n);
    if (!list.length) { const e = anyTarget(run); if (e) list.push(e); }
    const from = [L.star.x, L.star.y];
    for (const e of list) {
      const crit = rollCrit(run);
      const dmg = st.dmg * (crit ? st.critD : 1);
      shoot(run, 'bolt', from, e, dmg, { crit, src: 'tower', v: 470 });
    }
    if (list.length) run.ev.push({ t: 'fire', src: 'tower' });
    void meta;
  }

  function heroFrom(h) {
    const sl = L.slots[h.slot] || L.slots[0];
    const dir = sl.flip ? -1 : 1;
    return [sl.x + 14 * dir * sl.s, sl.y - 58 * sl.s];
  }
  function heroDmg(run, h) { return run.st.dmg * D.heroes[h.id].pct * E.heroMult(h.lv) * run.st.hero; }

  function heroAttack(run, meta, h) {
    const H = D.heroes[h.id];
    const from = heroFrom(h);
    const base = heroDmg(run, h);
    const crit = rollCrit(run);
    const dmg = base * (crit ? run.st.critD : 1);
    switch (h.id) {
      case 'aria': {
        const e = targets(run, 1)[0] || anyTarget(run);
        if (!e) return false;
        shoot(run, 'arrow', from, e, dmg, { crit, src: h.id, v: 560 });
        return true;
      }
      case 'brom': {
        const e = densest(run, 50);
        if (!e) return false;
        shoot(run, 'ball', from, e, dmg, { crit, src: h.id, arc: 70, splash: H.splash, v: 0 });
        return true;
      }
      case 'mirel': {
        const e = targets(run, 1, (x) => !(x.slowT > 0.5))[0] || targets(run, 1)[0] || anyTarget(run);
        if (!e) return false;
        shoot(run, 'shard', from, e, dmg, { crit, src: h.id, v: 420, slow: H.slow, slowT: 2.5 });
        return true;
      }
      case 'kaiden': {
        const hit = [];
        for (const e of run.enemies) {
          if (e.dead) continue;
          if (e.state === 'atk' && !e.ranged) hit.push(e);
          else if (Math.hypot(e.tx - e.x, e.ty - e.y) < 60) hit.push(e);
        }
        if (!hit.length) return false;
        for (const e of hit) hurt(run, meta, e, dmg, { crit, src: h.id });
        run.ev.push({ t: 'holy', n: hit.length });
        return true;
      }
      case 'zephyra': {
        const e = targets(run, 1)[0] || anyTarget(run);
        if (!e) return false;
        const pts = [from];
        let cur = e, d = dmg;
        const used = new Set();
        for (let j = 0; j <= H.chain && cur; j++) {
          used.add(cur);
          pts.push([cur.x, cur.y - 14 * cur.sc * L.persp(cur.y)]);
          hurt(run, meta, cur, d, { crit, src: h.id });
          d *= 0.85;
          let nb = null, nd = 95;
          for (const o of run.enemies) {
            if (o.dead || used.has(o)) continue;
            const dd = Math.hypot(o.x - cur.x, o.y - cur.y);
            if (dd < nd) { nd = dd; nb = o; }
          }
          cur = nb;
        }
        run.ev.push({ t: 'chain', pts });
        return true;
      }
      case 'murlin': {
        const list = targets(run, H.missiles);
        if (!list.length) { const e = anyTarget(run); if (e) list.push(e); }
        if (!list.length) return false;
        for (let i = 0; i < H.missiles; i++) {
          const e = list[i % list.length];
          const c2 = rollCrit(run);
          shoot(run, 'arcane', from, e, base * (c2 ? run.st.critD : 1), { crit: c2, src: h.id, v: 300, wob: (i - 1) * 1.2 });
        }
        return true;
      }
    }
    return false;
  }

  function heroSkill(run, meta, h) {
    const base = heroDmg(run, h);
    switch (h.id) {
      case 'aria': {
        const list = run.enemies.filter((e) => !e.dead);
        if (list.length < 2 && !run.bossAlive) return false;
        for (let i = 0; i < 10; i++) {
          const e = list[i % list.length];
          const s = shoot(run, 'arrow', [e.x + U.rand(-30, 30), -40 - i * 18], e, base * 1.6, { src: h.id, v: 640, rain: true });
          s.delay = i * 0.07;
        }
        break;
      }
      case 'brom': {
        const e = densest(run, 70);
        if (!e) return false;
        const s = shoot(run, 'ball', heroFrom(h), e, base * 6, { src: h.id, arc: 110, splash: 75, stun: 1.6, big: true, v: 0 });
        s.dur *= 1.15;
        break;
      }
      case 'mirel': {
        let n = 0;
        for (const e of run.enemies) {
          if (e.dead) continue;
          e.freezeT = max(e.freezeT, e.boss ? 1 : 2.5);
          hurt(run, meta, e, base * 2, { src: h.id, num: false });
          n++;
        }
        if (!n) return false;
        run.ev.push({ t: 'blizzard' });
        break;
      }
      case 'kaiden': {
        if (run.hp > run.maxHp * 0.92 && run.shield > run.maxHp * 0.05) return false;
        run.hp = min(run.maxHp, run.hp + run.maxHp * 0.2);
        run.shield = max(run.shield, run.maxHp * 0.15);
        run.ev.push({ t: 'heal', v: run.maxHp * 0.2 });
        break;
      }
      case 'zephyra': {
        const list = run.enemies.filter((e) => !e.dead);
        if (!list.length) return false;
        const strikes = [];
        for (let i = 0; i < 8; i++) {
          const e = list[floor(Math.random() * list.length)];
          if (e.dead) continue;
          strikes.push([e.x, e.y]);
          hurt(run, meta, e, base * 3, { src: h.id });
        }
        run.ev.push({ t: 'storm', strikes });
        break;
      }
      case 'murlin': {
        const g = waveBonusBase(max(1, run.wave)) * 1.2 * run.st.goldK;
        run.gold += g;
        run.goldEarned += g;
        meta.stats.gold += g;
        run.ev.push({ t: 'coinRain', gold: g });
        break;
      }
    }
    run.ev.push({ t: 'skill', hero: h.id, slot: h.slot });
    return true;
  }

  // метеор по нажатию
  E.meteor = function (run, meta, x, y) {
    if (run.over || run.meteor.charges < 1 || run.phase !== 'fight') return false;
    y = U.clamp(y, L.horizon + 30, L.bar.cy - 20);
    run.meteor.charges--;
    meta.stats.meteors++;
    const s = { k: 'meteor', x: x + 160, y: -80, sx: x + 160, sy: -80, tx: x, ty: y, t: 0, dur: 0.6, dmg: run.st.dmg * run.st.metDmg, dead: false, splash: 72, stun: 1.2, src: 'meteor' };
    run.shots.push(s);
    run.ev.push({ t: 'meteorCast', x, y });
    return true;
  };

  function impact(run, meta, s) {
    if (s.splash) {
      inRadius(run, s.tx, s.ty, s.splash, (e) => {
        const main = e === s.tgt;
        hurt(run, meta, e, s.dmg * (main || s.k === 'meteor' || s.big ? 1 : 0.6), { crit: s.crit && main, src: s.src, stun: s.stun, num: main || s.k === 'meteor' || s.big });
      });
      run.ev.push({ t: 'boom', x: s.tx, y: s.ty, r: s.splash, k: s.k, big: !!s.big || s.k === 'meteor' });
      return;
    }
    const e = s.tgt;
    if (!e || e.dead) return;
    e.inc = max(0, e.inc - s.dmg);
    const d = hurt(run, meta, e, s.dmg, { crit: s.crit, src: s.src, proj: true, slow: s.slow || (s.src === 'tower' ? run.mod.slow : 0), slowT: s.slowT || 2 });
    run.ev.push({ t: 'impact', x: e.x, y: e.y - 14 * e.sc * L.persp(e.y), k: s.k });
    if (s.src === 'tower' && d > 0) {
      if (run.mod.splash) inRadius(run, e.x, e.y, 40, (o) => { if (o !== e) hurt(run, meta, o, s.dmg * run.mod.splash, { num: false }); });
      if (run.mod.chain && !s.chained) {
        let cur = e;
        const pts = [[e.x, e.y - 14 * e.sc * L.persp(e.y)]];
        const used = new Set([e]);
        for (let j = 0; j < run.mod.chain; j++) {
          let nb = null, nd = 110;
          for (const o of run.enemies) {
            if (o.dead || used.has(o)) continue;
            const dd = Math.hypot(o.x - cur.x, o.y - cur.y);
            if (dd < nd) { nd = dd; nb = o; }
          }
          if (!nb) break;
          used.add(nb);
          hurt(run, meta, nb, s.dmg * 0.6, { src: 'tower' });
          pts.push([nb.x, nb.y - 14 * nb.sc * L.persp(nb.y)]);
          cur = nb;
        }
        if (pts.length > 1) run.ev.push({ t: 'chain', pts, gold: true });
      }
    }
  }

  function enemyShot(run, e) {
    const k = e.kind === 'imp' ? 'fire' : e.kind === 'dragon' ? 'breath' : 'orb';
    const top = e.y - (e.fly ? 30 : 16) * e.sc * L.persp(e.y);
    run.shots.push({ k, x: e.x, y: top, sx: e.x, sy: top, tx: e.tx, ty: e.ty - 10, t: 0, dur: 0.55 + Math.hypot(e.tx - e.x, e.ty - e.y) / 400, foe: e, dmg: e.dmg, dead: false, enemy: true });
  }

  // ---------------------------------------------------------------------------
  // Шаг симуляции
  // ---------------------------------------------------------------------------
  E.step = function (run, meta, dt) {
    if (run.over) return;
    run.t += dt;
    const st = run.st;
    // фазы
    if (run.phase === 'rest') {
      run.phaseT -= dt;
      if (run.phaseT <= 0) startWave(run, meta);
    } else if (run.phase === 'perk') {
      run.phaseT += dt;
      if (meta.settings.autoPerk && run.phaseT > 1.4 && run.offer) E.pickPerk(run, meta, E.autoPerk(run));
    }
    if (run.phase === 'fight') {
      run.wt += dt;
      while (run.spawnQ.length && run.spawnQ[0].at <= run.wt) {
        const q = run.spawnQ.shift();
        const e = spawn(run, q.kind, { elite: q.elite });
        if (!meta.seen[q.kind]) { meta.seen[q.kind] = 1; run.ev.push({ t: 'newEnemy', kind: q.kind }); }
        void e;
      }
    }
    // восстановление
    if (st.regen > 0 && run.hp < run.maxHp) run.hp = min(run.maxHp, run.hp + st.regen * dt);
    // метеор
    if (run.meteor.charges < st.metMax) {
      run.meteor.t += dt * st.metRate;
      if (run.meteor.t >= 25) { run.meteor.t = 0; run.meteor.charges++; }
    } else run.meteor.t = 0;

    // враги
    const en = run.enemies;
    for (let i = 0; i < en.length; i++) {
      const e = en[i];
      if (e.dead) continue;
      e.spawnT += dt;
      if (e.hitT > 0) e.hitT -= dt;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowK = 0; }
      if (e.freezeT > 0) { e.freezeT -= dt; continue; }
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      const k = 1 - e.slowK;
      e.t += dt * k;
      const base = e.boss ? D.bosses[e.kind] : D.enemies[e.kind];
      if (e.state === 'walk') {
        const dx = e.sx - e.x, dy = e.sy - e.y, d = Math.hypot(dx, dy);
        const step = enemySpeed(e) * k * dt;
        if (d <= step) { e.x = e.sx; e.y = e.sy; e.state = 'atk'; e.atkT = 0; e.struck = false; }
        else { e.x += (dx / d) * step; e.y += (dy / d) * step; }
      } else {
        e.atkT += dt * k;
        const per = 1 / e.rate;
        if (!e.struck && e.atkT >= per * 0.55) {
          e.struck = true;
          if (e.ranged) enemyShot(run, e);
          else towerHit(run, meta, e.dmg, e);
          if (run.over) return;
        }
        if (e.atkT >= per) { e.atkT -= per; e.struck = false; }
      }
      // способности
      if (base.summon) {
        e.sumT -= dt;
        if (e.sumT <= 0) {
          e.sumT = base.summon.every;
          for (let j = 0; j < base.summon.n; j++) spawn(run, base.summon.kind, { x: e.x + U.rand(-26, 26), y: e.y + U.rand(-8, 8) });
          run.ev.push({ t: 'summon', x: e.x, y: e.y, kind: e.kind });
        }
      }
      if (base.regen && run.t - e.lastHit > 2 && e.hp < e.maxHp) e.hp = min(e.maxHp, e.hp + e.maxHp * base.regen * dt);
      if (base.heal) {
        e.healT -= dt;
        if (e.healT <= 0) {
          e.healT = 4.5;
          let healed = 0;
          for (const o of en) if (!o.dead && o !== e && o.hp < o.maxHp && Math.abs(o.x - e.x) < 70 && Math.abs(o.y - e.y) < 45) { o.hp = min(o.maxHp, o.hp + o.maxHp * base.heal); healed++; }
          if (healed) run.ev.push({ t: 'enemyHeal', x: e.x, y: e.y });
        }
      }
    }

    // башня
    if (run.phase === 'fight') {
      run.fireT = (run.fireT || 0) - dt;
      if (run.fireT <= 0) {
        if (anyTarget(run)) { towerFire(run, meta); run.fireT = 1 / st.rate; }
        else run.fireT = 0.1;
      }
      // герои
      for (const h of run.heroes) {
        h.animT += dt;
        h.atkT -= dt;
        h.cdT -= dt;
        if (h.atkT <= 0) {
          if (heroAttack(run, meta, h)) { h.atkT = 1 / D.heroes[h.id].rate; h.anim = 'atk'; h.animT = 0; }
          else h.atkT = 0.2;
        }
        if (h.cdT <= 0) {
          if (heroSkill(run, meta, h)) { h.cdT = D.heroes[h.id].skill.cd * max(0.35, run.mod.cd); h.cast = 1; h.anim = 'atk'; h.animT = 0; }
          else h.cdT = 1;
        }
        if (h.cast > 0) h.cast -= dt;
      }
      // падающая звезда
      if (run.mod.starfall) {
        run.starT -= dt;
        if (run.starT <= 0) {
          run.starT = 8 / run.mod.starfall;
          let best = null;
          for (const e of en) if (!e.dead && (!best || e.hp > best.hp)) best = e;
          if (best) {
            hurt(run, meta, best, st.dmg * 6, { src: 'tower', crit: true });
            run.ev.push({ t: 'starfall', x: best.x, y: best.y });
          }
        }
      }
    } else {
      for (const h of run.heroes) { h.animT += dt; if (h.cast > 0) h.cast -= dt; }
    }
    for (const h of run.heroes) if (h.anim === 'atk' && h.animT > 0.6) { h.anim = 'idle'; h.animT = 0; }

    // снаряды
    const sh = run.shots;
    for (let i = 0; i < sh.length; i++) {
      const s = sh[i];
      if (s.dead) continue;
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.t += dt;
      if (s.dur) {
        // по дуге или по времени
        const f = min(1, s.t / s.dur);
        s.px = s.x; s.py = s.y;
        s.x = U.lerp(s.sx, s.tx, f);
        s.y = U.lerp(s.sy, s.ty, s.k === 'meteor' ? f * f : f) - (s.arc ? Math.sin(f * PI) * s.arc : 0);
        if (f >= 1) {
          s.dead = true;
          if (s.enemy) { towerHit(run, meta, s.dmg, s.foe); if (run.over) return; }
          else impact(run, meta, s);
        }
        continue;
      }
      const e = s.tgt;
      if (e && !e.dead) { s.tx = e.x; s.ty = e.y - 14 * e.sc * L.persp(e.y); }
      else if (e && e.dead && !s.lost) {
        // цель погибла: ищем новую рядом
        s.lost = true;
        let nb = null, nd = 70;
        for (const o of en) { if (o.dead) continue; const dd = Math.hypot(o.x - s.tx, o.y - s.ty); if (dd < nd) { nd = dd; nb = o; } }
        if (nb) { s.tgt = nb; s.lost = false; nb.inc += s.dmg; }
      }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      const stp = s.v * dt;
      s.px = s.x; s.py = s.y;
      if (s.wob) { s.wob *= 0.9; }
      if (d <= stp + 2) {
        s.dead = true;
        s.x = s.tx; s.y = s.ty;
        if (s.tgt && !s.tgt.dead) impact(run, meta, s);
      } else {
        const nx = dx / d, ny = dy / d;
        s.x += nx * stp + (s.wob ? -ny * s.wob * stp * 0.6 : 0);
        s.y += ny * stp + (s.wob ? nx * s.wob * stp * 0.6 : 0);
        s.ang = Math.atan2(ny, nx);
      }
    }
    // уборка
    if (en.length > 0) {
      let j = 0;
      for (let i = 0; i < en.length; i++) if (!en[i].dead) en[j++] = en[i];
      en.length = j;
    }
    if (sh.length > 0) {
      let j = 0;
      for (let i = 0; i < sh.length; i++) if (!sh[i].dead) sh[j++] = sh[i];
      sh.length = j;
    }
    // конец волны
    if (run.phase === 'fight' && !run.spawnQ.length && !en.length) endWave(run, meta);
    // автоулучшение
    if (meta.settings.autoBuy && E.metaMods(meta).auto) {
      run.buyT -= dt;
      if (run.buyT <= 0) {
        run.buyT = 0.25;
        for (let n = 0; n < 4; n++) { const id = E.autoPick(run); if (!id || !E.buy(run, meta, id)) break; }
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Награда за время без игры (копится от лучшего забега)
  // ---------------------------------------------------------------------------
  E.offline = function (meta, sec) {
    if (!(sec > 120) || meta.bestShards <= 0) return { shards: 0, hours: 0 };
    const mm = E.metaMods(meta);
    const hours = min(sec / 3600, mm.offlineH);
    const shards = floor(meta.bestShards * 0.09 * hours * mm.offlineEff);
    return { shards, hours, capped: sec / 3600 > mm.offlineH, cap: mm.offlineH };
  };
})(typeof window !== 'undefined' ? window : globalThis);
