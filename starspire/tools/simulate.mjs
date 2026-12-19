// Звёздный шпиль — симулятор баланса: прогоняет забеги тем же движком, что и игра.
// node tools/simulate.mjs [забегов=30] [шаг=0.05] [--quiet]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'js');
const ctx = { console, Math, Date, Object, Array, Set, Map, JSON, Number, String, isFinite, Infinity };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['core.js', 'data.js', 'engine.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { engine: E, data: D } = ctx.SS;

const runs = +(process.argv[2] || 30);
const dt = +(process.argv[3] || 0.05);
const meta = E.newMeta();
meta.forge.auto = 1;
meta.settings.autoBuy = true;
meta.settings.autoPerk = true;

function spend(meta) {
  // простой игрок: открывает героев, когда хватает, иначе берёт самое дешёвое полезное
  for (let guard = 0; guard < 500; guard++) {
    const opts = [];
    for (const id of D.heroOrder) {
      const c = E.heroCost(meta, id);
      const lv = E.heroLevel(meta, id);
      opts.push({ k: 'h', id, c: lv ? c * 1.6 : c * 0.7, real: c });
    }
    for (const f of D.forge) {
      if (['luck', 'reroll', 'offline', 'speed3'].includes(f.id)) continue;
      const c = E.forgeCost(meta, f.id);
      if (!isFinite(c)) continue;
      const w = { power: 0.8, walls: 0.9, gold: 1, start: 1.4, shards: 1.1, meteor: 2, heroes: 1.2, skip: 1.5, auto: 0.1 }[f.id] || 1;
      opts.push({ k: 'f', id: f.id, c: c * w, real: c });
    }
    opts.sort((a, b) => a.c - b.c);
    const o = opts[0];
    if (!o || o.real > meta.shards) break;
    if (o.k === 'h') E.heroBuy(meta, o.id); else E.forgeBuy(meta, o.id);
  }
}

let totalTime = 0;
console.log('забег | волна | время, мин | осколки | мощь/стены/казна | герои');
for (let r = 1; r <= runs; r++) {
  const run = E.newRun(meta);
  let steps = 0;
  while (!run.over && run.t < 1.5 * 3600) {
    E.step(run, meta, dt);
    run.ev.length = 0;
    steps++;
  }
  totalTime += run.t;
  const res = run.result || E.runResult(run, meta);
  const heroes = D.heroOrder.map((id) => E.heroLevel(meta, id)).join(',');
  console.log(String(r).padStart(5), '|', String(run.wave).padStart(5), '|', (run.t / 60).toFixed(1).padStart(10), '|', String(res.shards).padStart(7), '|',
    [meta.forge.power | 0, meta.forge.walls | 0, meta.forge.gold | 0].join('/').padStart(16), '|', heroes, ' lv:', JSON.stringify(run.lv).replace(/"/g, ''));
  spend(meta);
}
console.log('всего игрового времени, ч:', (totalTime / 3600).toFixed(1), ' рекорд:', meta.best);
