/* Грибница — игровой движок (чистая логика, без DOM) */
(function (root) {
  'use strict';
  const M = root.MYC = root.MYC || {};
  const D = M.data;
  const C = D.C;
  const N = D.GENS.length;

  const E = M.engine = {};
  E.VERSION = 1;
  E.events = [];
  E.emit = function (type, data) { E.events.push({ type, data }); };

  // Предрасчёт списков улучшений по типам
  const UP_GEN = D.UPGRADES.filter((u) => u.kind === 'gen');
  const UP_TAP = D.UPGRADES.filter((u) => u.kind === 'tap' || u.kind === 'tapNps');
  const UP_GLOBAL = D.UPGRADES.filter((u) => u.kind === 'global');
  const UP_SYN = D.UPGRADES.filter((u) => u.kind === 'synergy');
  const UP_FF = D.UPGRADES.filter((u) => u.kind.indexOf('ff') === 0);
  const SEASON_SET = D.SEASONS.map((se) => {
    const a = new Array(N).fill(false);
    se.gens.forEach((g) => { a[g] = true; });
    return a;
  });

  // ---------------------------------------------------------------------------
  // Состояние
  // ---------------------------------------------------------------------------
  E.newState = function (now) {
    now = now || Date.now();
    return {
      v: E.VERSION,
      nutrients: 0, runTotal: 0, lifetime: 0,
      gens: new Array(N).fill(0),
      maxGen: new Array(N).fill(0),
      up: {}, mut: {}, ach: {},
      spores: 0, sporesTotal: 0,
      ark: 0, ending: false, ngp: 0,
      buffs: [],
      ff: { next: now + C.FIRST_FF * 1000, active: null },
      stats: {
        taps: 0, ffTotal: 0, prest: 0, play: 0, run: 0, maxNps: 0, bestRun: 0,
        start: now, runStart: now, bought: 0, upTotal: 0
      },
      flags: { maxEra: 0, seasonsSeen: 0, tut: 0, eraSeen: 1 },
      settings: {
        lang: null, sound: true, music: true, vibro: true, notation: 'short',
        fx: 'high', autoGen: true, autoUp: true, buyAmt: 1, view: 'forest'
      },
      seed: (Math.random() * 1e9) | 0,
      last: now
    };
  };

  const lvl = E.lvl = function (s, id) { return s.mut[id] || 0; };

  function add(s, x) {
    if (!(x > 0) || !isFinite(x)) return;
    s.nutrients += x;
    s.runTotal += x;
    s.lifetime += x;
  }
  E.add = add;

  // ---------------------------------------------------------------------------
  // Множители
  // ---------------------------------------------------------------------------
  E.milestoneCount = function (n) {
    let c = 0;
    for (let i = 0; i < D.MILESTONES.length; i++) if (n >= D.MILESTONES[i]) c++;
    if (n > 1000) c += Math.floor((n - 1000) / 100);
    return c;
  };

  E.nextMilestone = function (n) {
    for (let i = 0; i < D.MILESTONES.length; i++) if (n < D.MILESTONES[i]) return D.MILESTONES[i];
    return 1000 + (Math.floor((n - 1000) / 100) + 1) * 100;
  };

  E.prevMilestone = function (n) {
    let p = 0;
    for (let i = 0; i < D.MILESTONES.length; i++) if (n >= D.MILESTONES[i]) p = D.MILESTONES[i];
    if (n > 1000) p = 1000 + Math.floor((n - 1000) / 100) * 100;
    return p;
  };

  function genMults(s) {
    const m = new Array(N).fill(1);
    for (let k = 0; k < UP_GEN.length; k++) {
      const u = UP_GEN[k];
      if (s.up[u.id]) m[u.gen] *= u.mult;
    }
    for (let i = 0; i < N; i++) m[i] *= Math.pow(D.MILESTONE_MULT, E.milestoneCount(s.gens[i]));
    for (let k = 0; k < UP_SYN.length; k++) {
      const u = UP_SYN[k];
      if (s.up[u.id]) m[u.target] *= 1 + u.per * s.gens[u.source];
    }
    return m;
  }
  E.genMults = genMults;

  E.achCount = function (s) {
    let c = 0;
    for (const k in s.ach) if (D.ACH_BY_ID[k]) c++;
    return c;
  };

  E.sporeBonusPer = function (s) {
    return C.SPORE_BONUS + C.SPORE_POWER_STEP * lvl(s, 'power');
  };

  // Разбивка глобального множителя (для статистики)
  E.globalParts = function (s) {
    let up = 1;
    for (let k = 0; k < UP_GLOBAL.length; k++) if (s.up[UP_GLOBAL[k].id]) up *= UP_GLOBAL[k].mult;
    return {
      up,
      spores: 1 + E.sporeBonusPer(s) * s.sporesTotal,
      ach: 1 + C.ACH_BONUS * E.achCount(s),
      fert: 1 + lvl(s, 'fert'),
      ark: Math.pow(C.ARK_MULT, s.ark),
      ngp: Math.pow(C.NGP_MULT, s.ngp)
    };
  };

  function globalMult(s) {
    const p = E.globalParts(s);
    return p.up * p.spores * p.ach * p.fert * p.ark * p.ngp;
  }
  E.globalMult = globalMult;

  E.seasonMult = function (s) {
    return C.SEASON_BASE + C.SEASON_STEP * lvl(s, 'season');
  };

  function npsFor(s, season, gm, glob, sm) {
    let total = 0;
    for (let i = 0; i < N; i++) {
      if (!s.gens[i]) continue;
      let u = D.GENS[i].prod * gm[i] * glob;
      if (season >= 0 && SEASON_SET[season][i]) u *= sm;
      total += u * s.gens[i];
    }
    return total;
  }

  function tapParts(s) {
    let mult = 1, frac = 0;
    for (let k = 0; k < UP_TAP.length; k++) {
      const u = UP_TAP[k];
      if (s.up[u.id]) { mult *= u.mult; frac += u.npsFrac; }
    }
    mult *= Math.pow(3, lvl(s, 'touch'));
    return { mult, frac };
  }

  E.seasonIdx = function (now) {
    return Math.floor(now / 1000 / C.SEASON_SEC) % 4;
  };
  E.seasonLeft = function (now) {
    const t = now / 1000;
    return C.SEASON_SEC - (t % C.SEASON_SEC);
  };

  // Полный пересчёт производных величин. Результат кешируется в s._d
  E.derive = function (s, now) {
    const d = s._d || (s._d = { unit: new Array(N).fill(0), gen: new Array(N).fill(0) });
    const season = E.seasonIdx(now);
    const gm = genMults(s);
    const glob = globalMult(s);
    const sm = E.seasonMult(s);
    let total = 0;
    for (let i = 0; i < N; i++) {
      let u = D.GENS[i].prod * gm[i] * glob;
      if (SEASON_SET[season][i]) u *= sm;
      d.unit[i] = u;
      d.gen[i] = u * s.gens[i];
      total += d.gen[i];
    }
    let pb = 1, tb = 1;
    for (let k = 0; k < s.buffs.length; k++) {
      const b = s.buffs[k];
      if (b.until > now) { if (b.prod) pb *= b.prod; if (b.tap) tb *= b.tap; }
    }
    const tp = tapParts(s);
    d.season = season;
    d.seasonMult = sm;
    d.glob = glob;
    d.npsBase = total;
    d.prodBuff = pb;
    d.tapBuff = tb;
    d.nps = total * pb;
    d.tapFlat = tp.mult;
    d.tapFrac = tp.frac;
    d.tap = (tp.mult + tp.frac * d.nps) * D.SEASONS[season].tap * tb;
    d.pulse = lvl(s, 'pulse');
    return d;
  };

  // ---------------------------------------------------------------------------
  // Покупки
  // ---------------------------------------------------------------------------
  E.costMult = function (s) { return Math.pow(0.96, lvl(s, 'thrift')); };

  E.genCost = function (s, i, k) {
    const r = C.COST_GROWTH;
    const c0 = D.GENS[i].cost * E.costMult(s) * Math.pow(r, s.gens[i]);
    if (k === 1) return c0;
    return c0 * (Math.pow(r, k) - 1) / (r - 1);
  };

  E.maxBuy = function (s, i) {
    const r = C.COST_GROWTH;
    const c0 = D.GENS[i].cost * E.costMult(s) * Math.pow(r, s.gens[i]);
    if (s.nutrients < c0) return 0;
    let k = Math.floor(Math.log(s.nutrients * (r - 1) / c0 + 1) / Math.log(r));
    if (k < 1) k = 1;
    while (k > 0 && E.genCost(s, i, k) > s.nutrients) k--;
    while (E.genCost(s, i, k + 1) <= s.nutrients) k++;
    return k;
  };

  E.genVisible = function (s, i) {
    if (i === 0) return true;
    return s.gens[i] > 0 || s.maxGen[i] > 0 ||
      Math.max(s.runTotal, s.nutrients) >= D.GENS[i].cost * 0.4;
  };

  E.buyGen = function (s, i, amt) {
    const k = amt === 'max' ? E.maxBuy(s, i) : amt;
    if (!(k > 0)) return 0;
    const cost = E.genCost(s, i, k);
    if (cost > s.nutrients) return 0;
    s.nutrients = Math.max(0, s.nutrients - cost);
    s.gens[i] += k;
    if (s.gens[i] > s.maxGen[i]) s.maxGen[i] = s.gens[i];
    s.stats.bought += k;
    if (k >= 100) s.flags.bulk = 1;
    return k;
  };

  E.upAvailable = function (s, u) { return !s.up[u.id] && u.req(s); };

  E.availableUpgrades = function (s) {
    const out = [];
    for (let k = 0; k < D.UPGRADES.length; k++) {
      const u = D.UPGRADES[k];
      if (!s.up[u.id] && u.req(s)) out.push(u);
    }
    out.sort((a, b) => a.cost - b.cost);
    return out;
  };

  E.buyUpgrade = function (s, id) {
    const u = D.UP_BY_ID[id];
    if (!u || s.up[id] || !u.req(s) || s.nutrients < u.cost) return false;
    s.nutrients = Math.max(0, s.nutrients - u.cost);
    s.up[id] = 1;
    s.stats.upTotal = (s.stats.upTotal || 0) + 1;
    return true;
  };

  E.mutCost = function (s, id) {
    const m = D.MUT_BY_ID[id];
    return Math.ceil(m.base * Math.pow(m.growth, lvl(s, id)));
  };

  E.buyMutation = function (s, id) {
    const m = D.MUT_BY_ID[id];
    if (!m) return false;
    const l = lvl(s, id);
    if (l >= m.max) return false;
    const c = E.mutCost(s, id);
    if (s.spores < c) return false;
    s.spores -= c;
    s.mut[id] = l + 1;
    return true;
  };

  // ---------------------------------------------------------------------------
  // Касание
  // ---------------------------------------------------------------------------
  E.tap = function (s, now) {
    const d = s._d || E.derive(s, now);
    const amt = d.tap;
    add(s, amt);
    s.stats.taps++;
    // «Ураган»: 20 касаний за 3 секунды
    const tt = s._tapTimes || (s._tapTimes = []);
    tt.push(now);
    while (tt.length && now - tt[0] > 3000) tt.shift();
    if (tt.length >= 20) s.flags.storm = 1;
    s._lastTap = now;
    return amt;
  };

  // ---------------------------------------------------------------------------
  // Светлячки
  // ---------------------------------------------------------------------------
  E.ffFreq = function (s) {
    let f = 1;
    for (let k = 0; k < UP_FF.length; k++) {
      const u = UP_FF[k];
      if (u.kind === 'ffFreq' && s.up[u.id]) f += u.v;
    }
    return f * (1 + 0.1 * lvl(s, 'lure'));
  };
  E.ffDur = function (s) {
    let f = 1;
    for (let k = 0; k < UP_FF.length; k++) {
      const u = UP_FF[k];
      if (u.kind === 'ffDur' && s.up[u.id]) f += u.v;
    }
    return f;
  };
  E.ffRain = function (s) {
    let f = 1;
    for (let k = 0; k < UP_FF.length; k++) {
      const u = UP_FF[k];
      if (u.kind === 'ffRain' && s.up[u.id]) f *= u.v;
    }
    return f;
  };

  function ffInterval(s, rnd) {
    const r = rnd != null ? rnd : Math.random();
    return (C.FF_MIN + r * (C.FF_MAX - C.FF_MIN)) * 1000 / E.ffFreq(s);
  }
  E.ffInterval = ffInterval;

  function fireflyTick(s, now) {
    const f = s.ff;
    if (f.active) {
      if (now > f.active.until) {
        f.active = null;
        f.next = now + ffInterval(s);
        E.emit('ffgone');
      }
    } else if (now >= f.next) {
      f.active = { born: now, until: now + C.FF_STAY * 1000, seed: (Math.random() * 1e9) | 0 };
      E.emit('ffspawn');
    }
  }

  function addBuff(s, b) {
    let ex = null;
    for (let k = 0; k < s.buffs.length; k++) if (s.buffs[k].id === b.id) ex = s.buffs[k];
    if (ex) ex.until = Math.max(ex.until, b.until);
    else s.buffs.push(b);
    if (s.buffs.length >= 2) s.flags.double = 1;
  }

  E.catchFirefly = function (s, now, rnd) {
    if (!s.ff.active) return null;
    s.ff.active = null;
    s.ff.next = now + ffInterval(s);
    s.stats.ffTotal++;
    let total = 0;
    for (const fx of D.FIREFLY) total += fx.w;
    let r = (rnd != null ? rnd : Math.random()) * total;
    let fx = D.FIREFLY[0];
    for (const f of D.FIREFLY) { if (r < f.w) { fx = f; break; } r -= f.w; }
    const dur = E.ffDur(s);
    const res = { id: fx.id, fx, amount: 0, dur: 0 };
    if (fx.id === 'swarm') {
      res.dur = fx.dur * dur;
      addBuff(s, { id: 'swarm', prod: fx.prod, until: now + res.dur * 1000 });
    } else if (fx.id === 'spark') {
      res.dur = fx.dur * dur;
      addBuff(s, { id: 'spark', tap: fx.tap, until: now + res.dur * 1000 });
    } else {
      const d = E.derive(s, now);
      res.amount = (Math.min(s.nutrients * 0.15, d.npsBase * 900) + 25) * E.ffRain(s);
      add(s, res.amount);
    }
    E.derive(s, now);
    return res;
  };

  // ---------------------------------------------------------------------------
  // Споры и спороношение
  // ---------------------------------------------------------------------------
  E.sporeMult = function (s) { return 1 + 0.25 * lvl(s, 'spore'); };

  // Зрелость спор: полный урожай после MATURE_SEC секунд цикла
  E.maturity = function (s) {
    return Math.min(1, Math.max(0, s.stats.run) / C.MATURE_SEC);
  };

  E.sporeGainFull = function (s) {
    if (s.runTotal <= 0) return 0;
    const base = Math.pow(s.runTotal / C.SPORE_DIV, C.SPORE_EXP);
    return Math.floor(base * E.sporeMult(s) + 1e-9);
  };

  E.sporeGain = function (s) {
    return Math.floor(E.sporeGainFull(s) * E.maturity(s) + 1e-9);
  };

  // сколько нужно добыть за цикл для следующей споры (при полной зрелости)
  E.nextSporeAt = function (s) {
    const g = E.sporeGainFull(s);
    return C.SPORE_DIV * Math.pow((g + 1) / E.sporeMult(s), 1 / C.SPORE_EXP);
  };

  E.headStart = function (s) {
    const l = lvl(s, 'head');
    return l > 0 ? 100 * Math.pow(10, l) : 0;
  };

  function resetRun(s, now) {
    const mem = lvl(s, 'memory') * 10;
    s.gens = D.GENS.map((g, i) => (i < 3 ? mem : 0));
    if (s.gens[0] < 1) s.gens[0] = 1; // спора прорастает новой гифой
    for (let i = 0; i < N; i++) if (s.gens[i] > s.maxGen[i]) s.maxGen[i] = s.gens[i];
    s.nutrients = E.headStart(s);
    s.runTotal = 0;
    s.up = {};
    s.buffs = [];
    s.ff = { next: now + 30000, active: null };
    s.stats.run = 0;
    s.stats.runStart = now;
    s.seed = (Math.random() * 1e9) | 0;
    delete s._d;
  }

  E.prestige = function (s, now) {
    const gain = E.sporeGain(s);
    if (gain < 1) return 0;
    s.spores += gain;
    s.sporesTotal += gain;
    s.stats.prest++;
    if (s.runTotal > s.stats.bestRun) s.stats.bestRun = s.runTotal;
    resetRun(s, now);
    E.derive(s, now);
    return gain;
  };

  // Новая игра+ после финала: всё заново, но ×5 навсегда
  E.newGamePlus = function (s, now) {
    const keep = {
      ach: s.ach, settings: s.settings, ngp: s.ngp + 1,
      stats: s.stats, flags: s.flags
    };
    const n = E.newState(now);
    n.ach = keep.ach;
    n.settings = keep.settings;
    n.ngp = keep.ngp;
    n.stats = keep.stats;
    n.stats.run = 0; n.stats.runStart = now;
    n.flags = keep.flags;
    n.flags.ending = 0;
    n.flags.ngpStarted = 1;
    return n;
  };

  // ---------------------------------------------------------------------------
  // Ковчег, эры, эволюция
  // ---------------------------------------------------------------------------
  E.arkVisible = function (s) { return s.ark > 0 || s.gens[N - 1] > 0 || s.maxGen[N - 1] > 0; };
  E.arkCost = function (s) { return s.ark < D.ARK.length ? D.ARK[s.ark].cost : Infinity; };

  E.buildArk = function (s) {
    if (s.ark >= D.ARK.length) return false;
    const c = E.arkCost(s);
    if (s.nutrients < c) return false;
    s.nutrients = Math.max(0, s.nutrients - c);
    s.ark++;
    if (s.ark >= D.ARK.length) {
      s.ending = true;
      E.emit('ending');
    } else {
      E.emit('ark', s.ark);
    }
    return true;
  };

  E.era = function (s) {
    if (s.ark >= D.ARK.length && s.gens[N - 1] > 0) return 5;
    for (let e = 4; e >= 1; e--) if (s.gens[D.ERAS[e].gen] > 0) return e;
    return 0;
  };

  // Эволюция 0–100%: половина — путь к первому этапу ковчега, 10% — эры, 40% — ковчег
  E.evolution = function (s) {
    const goal = Math.log10(D.ARK[0].cost);
    const p = Math.min(1, Math.log10(1 + s.lifetime) / goal);
    const eras = Math.min(4, s.flags.maxEra || 0) / 4;
    return Math.min(1, Math.pow(p, 1.5) * 0.5 + eras * 0.1 + (s.ark / D.ARK.length) * 0.4);
  };

  // ---------------------------------------------------------------------------
  // Офлайн
  // ---------------------------------------------------------------------------
  E.offlineCap = function (s) { return (C.OFFLINE_CAP_H + 4 * lvl(s, 'sleep')) * 3600; };
  E.offlineEff = function (s) { return Math.min(1, C.OFFLINE_EFF + 0.1 * lvl(s, 'dream')); };

  E.avgNps = function (s) {
    const gm = genMults(s), glob = globalMult(s), sm = E.seasonMult(s);
    let avg = 0;
    for (let k = 0; k < 4; k++) avg += npsFor(s, k, gm, glob, sm);
    return avg / 4;
  };

  E.offlineCalc = function (s, now, fromTime) {
    const t0 = fromTime != null ? fromTime : s.last;
    const elapsed = Math.max(0, (now - t0) / 1000);
    const cap = E.offlineCap(s);
    const eff = E.offlineEff(s);
    const secs = Math.min(elapsed, cap);
    const avg = E.avgNps(s);
    const tp = tapParts(s);
    const tapVal = (tp.mult + tp.frac * avg) * 1.25; // зимой касания ×2 → в среднем ×1.25
    const rate = avg + lvl(s, 'pulse') * tapVal;
    return { elapsed, secs, eff, cap, gain: rate * secs * eff, capped: elapsed > cap };
  };

  E.applyOffline = function (s, now, fromTime) {
    const r = E.offlineCalc(s, now, fromTime);
    add(s, r.gain);
    s.stats.run += r.elapsed;
    if (r.elapsed >= 12 * 3600) s.flags.away = 1;
    s.buffs = s.buffs.filter((b) => b.until > now);
    if (s.ff.active && now > s.ff.active.until) s.ff.active = null;
    if (!s.ff.active && s.ff.next < now) s.ff.next = now + ffInterval(s) * 0.5;
    s.last = now;
    E.derive(s, now);
    return r;
  };

  // ---------------------------------------------------------------------------
  // Достижения и авто-покупка
  // ---------------------------------------------------------------------------
  E.checkAchievements = function (s, d) {
    const out = [];
    for (let k = 0; k < D.ACHIEVEMENTS.length; k++) {
      const a = D.ACHIEVEMENTS[k];
      if (!s.ach[a.id] && a.test(s, d)) {
        s.ach[a.id] = Date.now();
        out.push(a);
        E.emit('ach', a);
      }
    }
    return out;
  };

  // Резерв авто-покупки: не тратить деньги, отложенные на ближайшее улучшение
  E.autoReserve = function (s) {
    let cheapest = Infinity;
    for (let k = 0; k < D.UPGRADES.length; k++) {
      const u = D.UPGRADES[k];
      if (!s.up[u.id] && u.cost < cheapest && u.req(s)) cheapest = u.cost;
    }
    return cheapest <= s.nutrients * 20 ? cheapest : 0;
  };

  E.autoBuy = function (s, now) {
    let bought = false;
    if (s.settings.autoUp && lvl(s, 'autoU')) {
      const list = E.availableUpgrades(s);
      for (const u of list) {
        if (u.cost <= s.nutrients && E.buyUpgrade(s, u.id)) bought = true;
      }
    }
    if (s.settings.autoGen && lvl(s, 'auto')) {
      const d = E.derive(s, now);
      const reserve = E.autoReserve(s);
      // выбираем вид с наименьшим «временем окупаемости + ожидания» и ждём его,
      // а не тратим всё на дешёвое
      const nps = Math.max(d.npsBase, 1e-9);
      for (let n = 0; n < 60; n++) {
        let best = -1, bestScore = Infinity, bestCost = 0;
        const budget = s.nutrients - reserve;
        for (let i = 0; i < N; i++) {
          if (!E.genVisible(s, i)) continue;
          const c = E.genCost(s, i, 1);
          const u = d.unit[i] || D.GENS[i].prod;
          const own = s.gens[i];
          const gain = (own + 1 === E.nextMilestone(own)) ? u * (own + 2) : u;
          const score = c / gain + Math.max(0, c - budget) / nps;
          if (score < bestScore) { bestScore = score; best = i; bestCost = c; }
        }
        if (best < 0 || bestCost > budget) break;
        E.buyGen(s, best, 1);
        bought = true;
      }
    }
    if (bought) E.derive(s, now);
    return bought;
  };

  function slowTick(s, now, d) {
    // эры
    const era = E.era(s);
    if (era > (s.flags.maxEra || 0)) {
      s.flags.maxEra = era;
      E.emit('era', era);
    }
    // сезоны, увиденные в игре
    s.flags.seasonsSeen = (s.flags.seasonsSeen || 0) | (1 << d.season);
    if (s.flags.seasonsSeen === 15) s.flags.seasons = 1;
    // ночь
    const h = new Date(now).getHours();
    if (h >= 0 && h < 4) s.flags.night = 1;
    // созерцатель: 10 минут без касаний при работающей грибнице
    if (s._lastTap == null) s._lastTap = now;
    if (d.npsBase > 0 && now - s._lastTap > 600000) s.flags.calm = 1;
    // полная экосистема
    let all = true;
    for (let i = 0; i < N; i++) if (!s.gens[i]) { all = false; break; }
    if (all) s.flags.allgens = 1;
    // авто-покупка
    E.autoBuy(s, now);
    // достижения
    E.checkAchievements(s, s._d || d);
  }

  // ---------------------------------------------------------------------------
  // Главный тик
  // ---------------------------------------------------------------------------
  E.tick = function (s, dt, now) {
    let d = E.derive(s, now);
    add(s, d.nps * dt);
    if (d.pulse > 0) {
      s._pulseAcc = (s._pulseAcc || 0) + dt * d.pulse;
      if (s._pulseAcc >= 1) {
        const n = Math.floor(s._pulseAcc);
        s._pulseAcc -= n;
        const amt = d.tap * n;
        add(s, amt);
        E.emit('autotap', { amount: amt, n });
      }
    }
    s.stats.play += dt;
    s.stats.run += dt;
    if (d.npsBase > s.stats.maxNps) s.stats.maxNps = d.npsBase;
    if (s.buffs.length) {
      let expired = false;
      for (let k = 0; k < s.buffs.length; k++) if (s.buffs[k].until <= now) expired = true;
      if (expired) s.buffs = s.buffs.filter((b) => b.until > now);
    }
    fireflyTick(s, now);
    s._acc1 = (s._acc1 || 0) + dt;
    if (s._acc1 >= 1) {
      s._acc1 = 0;
      slowTick(s, now, d);
      d = s._d;
    }
    s.last = now;
    return d;
  };

  // ---------------------------------------------------------------------------
  // Сохранение
  // ---------------------------------------------------------------------------
  E.serialize = function (s) {
    const o = {};
    for (const k in s) if (k[0] !== '_') o[k] = s[k];
    return JSON.stringify(o);
  };

  function num(v, def) { return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : def; }

  E.deserialize = function (str, now) {
    const o = typeof str === 'string' ? JSON.parse(str) : str;
    if (!o || typeof o !== 'object' || !Array.isArray(o.gens)) throw new Error('bad save');
    const s = E.newState(now);
    ['nutrients', 'runTotal', 'lifetime', 'spores', 'sporesTotal', 'ark', 'ngp', 'seed', 'last']
      .forEach((k) => { s[k] = num(o[k], s[k]); });
    s.ark = Math.min(D.ARK.length, Math.floor(s.ark));
    s.ending = !!o.ending;
    for (let i = 0; i < N; i++) {
      s.gens[i] = Math.floor(num(o.gens[i], 0));
      s.maxGen[i] = Math.max(s.gens[i], Math.floor(num(o.maxGen && o.maxGen[i], 0)));
    }
    if (o.up) for (const k in o.up) if (D.UP_BY_ID[k]) s.up[k] = 1;
    if (o.mut) for (const k in o.mut) if (D.MUT_BY_ID[k]) s.mut[k] = Math.min(D.MUT_BY_ID[k].max, Math.floor(num(o.mut[k], 0)));
    if (o.ach) for (const k in o.ach) if (D.ACH_BY_ID[k]) s.ach[k] = num(o.ach[k], 1) || 1;
    if (o.stats) for (const k in s.stats) s.stats[k] = num(o.stats[k], s.stats[k]);
    if (o.flags && typeof o.flags === 'object') for (const k in o.flags) {
      const v = o.flags[k];
      if (typeof v === 'number' || typeof v === 'boolean') s.flags[k] = v;
    }
    if (o.settings && typeof o.settings === 'object') for (const k in s.settings) {
      const v = o.settings[k];
      if (v !== undefined && (typeof v === typeof s.settings[k] || s.settings[k] === null)) s.settings[k] = v;
    }
    if (Array.isArray(o.buffs)) {
      s.buffs = o.buffs.filter((b) => b && typeof b.id === 'string' && isFinite(b.until))
        .map((b) => ({ id: b.id, prod: num(b.prod, 0) || undefined, tap: num(b.tap, 0) || undefined, until: b.until }));
    }
    if (o.ff && typeof o.ff === 'object') {
      s.ff.next = num(o.ff.next, s.ff.next);
      if (o.ff.active && isFinite(o.ff.active.until)) {
        s.ff.active = { born: num(o.ff.active.born, now), until: o.ff.active.until, seed: num(o.ff.active.seed, 1) };
      }
    }
    return s;
  };

  function b64encode(str) {
    if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(str)));
    return Buffer.from(str, 'utf8').toString('base64');
  }
  function b64decode(str) {
    if (typeof atob === 'function') return decodeURIComponent(escape(atob(str)));
    return Buffer.from(str, 'base64').toString('utf8');
  }

  E.exportSave = function (s) {
    return 'MYC1:' + b64encode(E.serialize(s));
  };

  E.importSave = function (str, now) {
    str = String(str || '').replace(/\s+/g, '');
    if (str.indexOf('MYC1:') !== 0) throw new Error('prefix');
    return E.deserialize(b64decode(str.slice(5)), now);
  };
})(typeof window !== 'undefined' ? window : globalThis);
