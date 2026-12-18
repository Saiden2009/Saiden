#!/usr/bin/env node
/* Симуляция баланса «Грибницы»: жадный бот играет несколько дней игрового времени.
   Запуск: node mycelia/tools/simulate.cjs [дней] [режим]
   режим: active (касается первые минуты цикла, ловит светлячков) | idle (только покупки) */
'use strict';
const path = require('path');
const WEB = path.join(__dirname, '..', 'web', 'js');
require(path.join(WEB, 'format.js'));
require(path.join(WEB, 'data.js'));
require(path.join(WEB, 'engine.js'));
const M = globalThis.MYC;
const D = M.data, E = M.engine, F = M.fmt;
F.setLang('en');
// переопределения для экспериментов: KEY=value node simulate.cjs
const OV = {};
for (const k of ['SPORE_EXP', 'SPORE_DIV', 'SPORE_BONUS', 'ARK_MULT', 'COST_GROWTH']) if (process.env[k]) { D.C[k] = Number(process.env[k]); OV[k] = D.C[k]; }
if (process.env.FERT_G) { D.MUT_BY_ID.fert.growth = Number(process.env.FERT_G); OV.FERT_G = D.MUT_BY_ID.fert.growth; }
if (process.env.ARK0) { const a0 = Number(process.env.ARK0), st = Number(process.env.ARKSTEP || 1e3); D.ARK.forEach((a, i) => { a.cost = a0 * Math.pow(st, i); }); OV.ARK = a0 + 'x' + st; }
if (process.env.ARKLIST) { process.env.ARKLIST.split(',').forEach((v, i) => { D.ARK[i].cost = Number(v); }); OV.ARK = process.env.ARKLIST; }
if (Object.keys(OV).length) console.log('overrides', JSON.stringify(OV));

const DAYS = Number(process.argv[2] || 5);
const MODE = process.argv[3] || 'active';
const AUTO = process.argv.includes('auto');
const QUIET = process.argv.includes('quiet');
const NOPRESTIGE = process.argv.includes('noprestige');
const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);

let rngState = 12345;
function rnd() { rngState = (rngState * 1103515245 + 12345) & 0x7fffffff; return rngState / 0x7fffffff; }
Math.random = rnd;

const s = E.newState(T0);
s.settings.autoGen = AUTO;
s.settings.autoUp = AUTO;
let now = T0;
const log = [];
function fmtT(ms) { return F.time((ms - T0) / 1000); }
function note(msg) { log.push('[' + fmtT(now) + '] ' + msg); if (!QUIET) console.log('[' + fmtT(now) + '] ' + msg); }

function tapRate() {
  if (MODE !== 'active') return (s.stats.run < (s.stats.prest === 0 ? 90 : 20)) ? 3 : 0;
  // первые 8 минут первого цикла — 4 касания/с, затем 1 мин активной игры в начале каждого цикла
  if (s.stats.prest === 0 && s.stats.run < 480) return 4;
  if (s.stats.run < 60) return 3;
  return 0;
}

function value(state) {
  // ценность состояния: средняя добыча + касания
  const avg = E.avgNps(state);
  const d = state._d;
  const tr = tapRate();
  let tapv = 0;
  if (tr > 0) {
    E.derive(state, now);
    tapv = tr * state._d.tap;
  }
  return avg + tapv;
}

function candidates() {
  const out = [];
  const base = value(s);
  const autoGens = AUTO && E.lvl(s, 'auto') > 0;
  for (let i = 0; i < D.GENS.length; i++) {
    if (autoGens || !E.genVisible(s, i)) continue;
    const cost = E.genCost(s, i, 1);
    s.gens[i]++;
    const v = value(s);
    s.gens[i]--;
    out.push({ kind: 'gen', i, cost, delta: v - base });
  }
  for (const u of E.availableUpgrades(s)) {
    s.up[u.id] = 1;
    const v = value(s);
    delete s.up[u.id];
    out.push({ kind: 'up', id: u.id, cost: u.cost, delta: Math.max(v - base, base * 1e-6) });
  }
  E.derive(s, now);
  return { out, base };
}

function decide() {
  const { out, base } = candidates();
  let best = null, bestScore = Infinity;
  const nps = Math.max(base, 1e-9);
  for (const c of out) {
    if (c.delta <= 0) continue;
    const wait = Math.max(0, (c.cost - s.nutrients) / nps);
    const score = c.cost / c.delta + wait;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  return best;
}

const MUT_W = { fert: 10, auto: 8, autoU: 6, memory: 4, head: 3, power: 5, spore: 4, season: 2, thrift: 3, pulse: 1, sleep: 0.5, dream: 0.5, lure: 1, touch: 0.5 };
function buyMutations() {
  for (let n = 0; n < 200; n++) {
    let best = null, bestScore = Infinity;
    for (const m of D.MUTATIONS) {
      if (E.lvl(s, m.id) >= m.max) continue;
      const c = E.mutCost(s, m.id);
      if (c > s.spores) continue;
      const sc = c / (MUT_W[m.id] || 0.1);
      if (sc < bestScore) { bestScore = sc; best = m; }
    }
    if (!best) break;
    E.buyMutation(s, best.id);
  }
}

const firstGen = {};
const runLog = [];
let target = null;
let lastDecide = 0;
let arkSaving = false;
const END = T0 + DAYS * 86400e3;
let nextReport = T0 + 300e3;
const dt = 1;

while (now < END) {
  now += dt * 1000;
  // касания
  const tr = tapRate();
  for (let k = 0; k < tr; k++) E.tap(s, now);
  E.tick(s, dt, now);
  // светлячки
  if (s.ff.active && now - s.ff.active.born > 2500) {
    const p = MODE === 'active' ? (s.stats.run < 900 ? 0.9 : 0.5) : 0;
    if (rnd() < p) E.catchFirefly(s, now); else s.ff.active.born = Infinity;
  }
  E.events.length = 0;

  // ковчег
  if (E.arkVisible(s) && s.ark < D.ARK.length) {
    const c = E.arkCost(s);
    if (s.nutrients >= c) { E.buildArk(s); if (QUIET) console.log('ARK ' + s.ark + ' @' + fmtT(now)); note('ARK stage ' + s.ark + ' built (cost ' + F.num(c) + ')'); arkSaving = false; }
    else arkSaving = s._d.nps * 1800 >= c;
    if (s.ending && !QUIET) { note('ENDING reached'); }
    if (s.ending) break;
  }

  // покупки
  if (!arkSaving) {
    if (!target || now - lastDecide > 20000) { target = decide(); lastDecide = now; }
    let guard = 0;
    while (target && target.cost <= s.nutrients && guard++ < 200) {
      if (target.kind === 'gen') {
        E.buyGen(s, target.i, 1);
        if (!firstGen[target.i + ':' + s.stats.prest] && s.gens[target.i] === 1) {
          firstGen[target.i + ':' + s.stats.prest] = now;
          if (s.stats.prest === 0 || target.i >= 8) note('run ' + (s.stats.prest + 1) + ': first ' + D.GENS[target.i].id);
        }
      } else {
        E.buyUpgrade(s, target.id);
      }
      E.derive(s, now);
      target = decide();
      lastDecide = now;
    }
  }

  // спороношение
  const gain = E.sporeGain(s);
  const runH = s.stats.run / 3600;
  const shouldPrestige = gain >= 1 && (
    (gain >= Math.max(3, s.sporesTotal * 1.0)) ||
    (runH > 3 && gain >= s.sporesTotal * 0.4) ||
    (runH > 8 && gain >= s.sporesTotal * 0.15));
  if (shouldPrestige && !arkSaving && !NOPRESTIGE) {
    runLog.push({ n: s.stats.prest + 1, t: s.stats.run, total: s.runTotal, gain, nps: s._d.npsBase, gens: s.gens.slice() });
    if (QUIET) console.log('#' + (s.stats.prest + 1) + ' @' + fmtT(now) + ' run ' + F.time(s.stats.run) + ' +' + F.num(gain) + ' (tot ' + F.num(s.sporesTotal + gain) + ') runTotal ' + F.num(s.runTotal) + ' top=' + s.gens.reduce((a, v, i) => (v > 0 ? i : a), -1) + ' gens ' + s.gens.join('/'));
    note('PRESTIGE #' + (s.stats.prest + 1) + ' after ' + F.time(s.stats.run) + ': +' + F.num(gain) + ' spores (total ' + F.num(s.sporesTotal + gain) + '), run total ' + F.num(s.runTotal) + ', nps ' + F.num(s._d.npsBase) + ', gens ' + s.gens.join('/'));
    E.prestige(s, now);
    buyMutations();
    note('   mutations: ' + Object.entries(s.mut).map(([k, v]) => k + v).join(' ') + ' | spores left ' + F.num(s.spores));
    target = null;
  }

  if (now >= nextReport) {
    if (NOPRESTIGE) console.log('  ' + fmtT(now) + ' nps ' + F.num(s._d.npsBase) + ' run ' + F.num(s.runTotal) + ' gens ' + s.gens.join('/') + ' ups ' + Object.keys(s.up).length);
    nextReport += (now - T0 < 3600e3 ? 300e3 : now - T0 < 86400e3 ? 3600e3 : 6 * 3600e3);
    if (!QUIET) note('  status: nps ' + F.num(s._d.npsBase) + ' bank ' + F.num(s.nutrients) + ' run ' + F.num(s.runTotal) + ' gens ' + s.gens.join('/') + ' ups ' + Object.keys(s.up).length + ' ach ' + E.achCount(s) + ' evo ' + (E.evolution(s) * 100).toFixed(1) + '%');
  }
}

console.log('\n=== SUMMARY (' + MODE + (AUTO ? ', auto' : '') + ') ===');
console.log('time simulated:', fmtT(now));
console.log('prestiges:', s.stats.prest, 'spores total:', F.num(s.sporesTotal), 'ark:', s.ark, 'ending:', s.ending);
console.log('lifetime:', F.num(s.lifetime), 'evolution:', (E.evolution(s) * 100).toFixed(1) + '%', 'achievements:', E.achCount(s) + '/' + D.ACHIEVEMENTS.length);
console.log('upgrades bought (run):', Object.keys(s.up).length, '/', D.UPGRADES.length);
const firsts = Object.entries(firstGen).filter(([k]) => k.endsWith(':0')).map(([k, v]) => D.GENS[+k.split(':')[0]].id + '@' + F.time((v - T0) / 1000));
console.log('first run unlocks:', firsts.join(', '));
