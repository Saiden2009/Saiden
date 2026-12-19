/* Звёздный шпиль — запуск: сохранение и загрузка, главный цикл, ввод, оболочка Android, облачное сохранение. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const E = SS.engine, R = SS.render, UI = SS.ui, AU = SS.audio, D = SS.data, L = SS.L;
  const KEY = 'starspire.save.v1';
  const NATIVE = root.StarspireNative || null;
  const G = SS.game = { meta: null, run: null, dirty: false };
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // Сохранение: localStorage + копия в Android + облако (если страница его даёт)
  // ---------------------------------------------------------------------------
  function parse(s) { try { const o = s ? JSON.parse(s) : null; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function readLocal() { try { return parse(root.localStorage.getItem(KEY)); } catch (e) { return null; } }
  function readNative() { try { return NATIVE && NATIVE.loadBackup ? parse(NATIVE.loadBackup()) : null; } catch (e) { return null; } }
  function newer(a, b) { if (!a) return b; if (!b) return a; return (b.saved || 0) > (a.saved || 0) ? b : a; }

  function serialize() {
    const m = G.meta;
    m.run = G.run && !G.run.over ? E.packRun(G.run) : null;
    const now = Date.now();
    m.saved = now;
    m.lastSeen = now;
    return JSON.stringify(m);
  }
  G.save = function () {
    if (!G.meta || resetting) return;
    const s = serialize();
    try { root.localStorage.setItem(KEY, s); } catch (e) { /* хранилище может быть закрыто */ }
    try { if (NATIVE && NATIVE.saveBackup) NATIVE.saveBackup(s); } catch (e) { /* */ }
    cloud.push(s, G.meta.saved);
    G.dirty = false;
  };
  G.vibrate = function (ms) {
    if (!G.meta || !G.meta.settings.vibro) return;
    try {
      if (NATIVE && NATIVE.vibrate) NATIVE.vibrate(ms);
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* */ }
  };

  let resetting = false;
  G.reset = function () {
    resetting = true;
    try { root.localStorage.removeItem(KEY); } catch (e) { /* */ }
    G.meta = E.newMeta();
    resetting = false;
    G.run = E.newRun(G.meta);
    R.clearFx();
    R.setBiome(E.biomeId(G.run.startWave), true);
    UI.onRunStart();
    G.save();
  };
  G.newRun = function () {
    G.run = E.newRun(G.meta);
    R.clearFx();
    R.setBiome(E.biomeId(G.run.startWave), true);
    warmBiome(G.run.startWave);
    UI.onRunStart();
    G.save();
  };

  // метеор с кнопки: в самую густую толпу (или в того, кто ближе к барьеру)
  G.castMeteor = function () {
    const run = G.run;
    let best = null, bn = -1;
    for (const e of run.enemies) {
      if (e.dead || e.spawnT < 0.3) continue;
      let n = 0;
      for (const o of run.enemies) if (!o.dead && Math.abs(o.x - e.x) < 55 && Math.abs(o.y - e.y) < 35) n += o.boss ? 4 : o.elite ? 2 : 1;
      n += (e.y - L.horizon) / 400; // при равенстве — тот, кто ближе
      if (n > bn) { bn = n; best = e; }
    }
    if (!best) return false;
    const ok = E.meteor(run, G.meta, best.x, best.y);
    if (ok) G.vibrate(25);
    return ok;
  };

  // ---------------------------------------------------------------------------
  // Облачное сохранение для страницы Claude (db + user). Без них игра живёт в localStorage.
  // Пишем только после того, как прочитали облако: так не затрём сохранение с другого устройства.
  // ---------------------------------------------------------------------------
  const cloud = {
    ready: false, ref: null, lastPush: 0, pending: null, busy: false,
    async init() {
      const C = root.claude;
      if (!C || typeof C.use !== 'function') return;
      let db = null, user = null;
      try {
        [db, user] = await Promise.all([C.use('db'), C.use('user')]);
      } catch (e) { return; }
      if (!db || !user) return;
      let id = null;
      try { id = await user.id(); } catch (e) { return; }
      if (!id) return;
      const ref = db.doc('data/users/' + id + '/save');
      let snap = null;
      const timeout = new Promise((res) => setTimeout(() => res('timeout'), 10000));
      try { snap = await Promise.race([ref.get(), timeout]); } catch (e) { return; }
      if (!snap || snap === 'timeout') return;
      if (snap.metadata && snap.metadata.fromCache && !snap.exists) return; // кэш ничего не доказывает
      this.ref = ref;
      const data = snap.exists ? snap.data() : null;
      const remote = data && typeof data.json === 'string' ? parse(data.json) : null;
      if (remote && (remote.saved || 0) > (G.meta.saved || 0) + 3000) {
        adoptMeta(remote);
        UI.toast('<i class="ico" data-i="shard"></i>', 'Сохранение загружено', 'Продолжаем с того места, где ты остановился');
      }
      this.ready = true;
      G.save();
    },
    push(json, saved) {
      if (!this.ready || !this.ref) return;
      this.pending = { json, saved };
      const now = Date.now();
      if (now - this.lastPush < 20000 && !this.force) return;
      this.flush();
    },
    async flush() {
      if (!this.pending || this.busy || !this.ref) return;
      const p = this.pending;
      this.pending = null;
      this.busy = true;
      this.lastPush = Date.now();
      try { await this.ref.set({ json: p.json, saved: p.saved }); } catch (e) { /* попробуем позже */ }
      this.busy = false;
      this.force = false;
    }
  };

  function adoptMeta(m) {
    G.meta = E.fixMeta(m);
    let run = null;
    if (G.meta.run) { try { run = E.unpackRun(G.meta, G.meta.run); } catch (e) { run = null; } }
    G.run = run || E.newRun(G.meta);
    R.clearFx();
    R.setBiome(E.biomeId(Math.max(1, G.run.wave || G.run.startWave)), true);
    AU.apply(G.meta.settings);
    UI.closeModal();
    UI.refreshAll();
    if (G.run.phase === 'perk' && !G.meta.settings.autoPerk) UI.showPerks();
  }

  // ---------------------------------------------------------------------------
  // Главный цикл
  // ---------------------------------------------------------------------------
  let lastT = 0, saveT = 0, running = false;
  function loop(ts) {
    if (!running) return;
    requestAnimationFrame(loop);
    let dt = lastT ? (ts - lastT) / 1000 : 1 / 60;
    lastT = ts;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.1);
    const run = G.run, meta = G.meta;
    const paused = UI.paused();
    const speed = meta.settings.speed || 1;
    let sim = paused ? 0 : dt * speed;
    let guard = 0;
    while (sim > 1e-6 && guard++ < 12) {
      const s = Math.min(sim, 1 / 30);
      E.step(run, meta, s);
      sim -= s;
      dispatch(run);
      if (run.over) break;
    }
    if (run.over) dispatch(run);
    R.frame(run, meta, paused ? 0 : dt * Math.min(speed, 2));
    UI.tick(dt);
    saveT += dt;
    if (saveT > 10) { saveT = 0; G.save(); }
  }
  function dispatch(run) {
    if (!run.ev.length) return;
    const evs = run.ev;
    run.ev = [];
    for (const ev of evs) {
      try { R.onEvent(ev, run, G.meta); } catch (e) { report(e); }
      try { UI.onEvent(ev); } catch (e) { report(e); }
      try { AU.onEvent(ev); } catch (e) { /* */ }
      if (ev.t === 'wave') warmBiome(ev.wave + 1);
      if (ev.t === 'over' || ev.t === 'perk' || ev.t === 'firstKill') G.save();
    }
  }
  let reported = 0;
  function report(e) { if (reported++ < 5 && root.console) console.error(e); }

  // спрайты врагов следующего края греются заранее
  const warmed = {};
  function warmBiome(w) {
    const b = D.biomes[E.biomeIndex(Math.max(1, w))];
    if (!b || warmed[b.id]) return;
    warmed[b.id] = true;
    R.warmAll(b.mobs.map((m) => m[0]).concat(b.boss ? [b.boss] : []));
  }

  // ---------------------------------------------------------------------------
  // Размеры
  // ---------------------------------------------------------------------------
  let rsT = null, lastSize = '';
  function resize() {
    const f = $('field');
    const w = f.clientWidth, h = f.clientHeight;
    const key = w + 'x' + h + '@' + (root.devicePixelRatio || 1);
    if (key === lastSize) { UI.layout(); return; }
    lastSize = key;
    R.resize(w, h, root.devicePixelRatio || 1);
    UI.layout();
    for (const k of Object.keys(warmed)) delete warmed[k];
    if (G.run) warmBiome(Math.max(1, G.run.wave || G.run.startWave));
  }
  function queueResize() { clearTimeout(rsT); rsT = setTimeout(resize, 120); }
  G.onLayout = queueResize;

  // ---------------------------------------------------------------------------
  // Ввод
  // ---------------------------------------------------------------------------
  function bindInput() {
    const cv = $('cv');
    cv.addEventListener('pointerdown', (e) => {
      AU.unlock();
      const r = cv.getBoundingClientRect();
      const [x, y] = R.screenToWorld(e.clientX - r.left, e.clientY - r.top);
      const run = G.run;
      if (run.over) return;
      if (y < L.horizon - 10 || y > L.bar.cy - 10) return;
      if (E.meteor(run, G.meta, x, y)) G.vibrate(25);
      else UI.hintMeteor();
    });
    const unlock = () => AU.unlock();
    root.addEventListener('pointerdown', unlock, { passive: true });
    root.addEventListener('keydown', unlock);
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') UI.handleBack();
      else if (e.key === ' ' && !UI.modalKind()) { e.preventDefault(); G.castMeteor() || UI.hintMeteor(); }
    });
    document.addEventListener('contextmenu', (e) => { if (e.target.tagName === 'CANVAS') e.preventDefault(); });
  }

  // ---------------------------------------------------------------------------
  // Пауза, возврат, награда за время без игры
  // ---------------------------------------------------------------------------
  let hiddenAt = 0;
  function onHide() {
    if (hiddenAt) return;
    hiddenAt = Date.now();
    G.save();
    cloud.force = true;
    cloud.flush();
    AU.pause();
  }
  function onShow() {
    if (!hiddenAt) return;
    const away = (Date.now() - hiddenAt) / 1000;
    hiddenAt = 0;
    lastT = 0;
    AU.resume();
    offerOffline(away);
  }
  function offerOffline(sec) {
    const off = E.offline(G.meta, sec);
    if (off.shards > 0 && UI.modalKind() !== 'offline') {
      UI.showOffline(off, () => {
        G.meta.shards += off.shards;
        G.meta.totalShards += off.shards;
        G.save();
      });
    }
  }

  // оболочка Android зовёт эти функции
  root.SSN = {
    setInsets(t, r, b, l) {
      const st = document.documentElement.style;
      st.setProperty('--inset-top', (t | 0) + 'px');
      st.setProperty('--inset-bottom', (b | 0) + 'px');
      st.setProperty('--inset-left', (l | 0) + 'px');
      st.setProperty('--inset-right', (r | 0) + 'px');
      queueResize();
    },
    handleBack() { try { return UI.handleBack(); } catch (e) { return false; } },
    pause: onHide,
    resume: onShow
  };

  // ---------------------------------------------------------------------------
  // Старт
  // ---------------------------------------------------------------------------
  function boot() {
    const saved = newer(readLocal(), readNative());
    G.meta = E.fixMeta(saved);
    const away = saved ? (Date.now() - (G.meta.lastSeen || Date.now())) / 1000 : 0;
    let run = null;
    if (G.meta.run) { try { run = E.unpackRun(G.meta, G.meta.run); } catch (e) { run = null; } }
    G.run = run || E.newRun(G.meta);

    R.init($('cv'));
    UI.init();
    resize();
    R.setBiome(E.biomeId(Math.max(1, G.run.wave || G.run.startWave)), false);
    warmBiome(Math.max(1, G.run.wave || G.run.startWave));
    AU.init(G.meta.settings);
    bindInput();
    if (root.ResizeObserver) new ResizeObserver(queueResize).observe($('field'));
    root.addEventListener('resize', queueResize);
    document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); else onShow(); });
    root.addEventListener('pagehide', () => G.save());

    running = true;
    requestAnimationFrame(loop);
    const bootEl = $('boot');
    setTimeout(() => { bootEl.classList.add('gone'); setTimeout(() => bootEl.remove(), 600); }, 250);

    if (!saved) {
      UI.onRunStart();
      setTimeout(() => UI.showHelp(), 900);
    } else {
      offerOffline(away);
      if (G.run.phase === 'perk' && !G.meta.settings.autoPerk && !UI.modalKind()) UI.showPerks();
    }
    G.save();
    setTimeout(() => cloud.init(), 50);
  }

  function start() {
    // шрифты нужны холсту для чисел урона; ждём их недолго
    const go = () => { try { boot(); } catch (e) { showFatal(e); } };
    if (document.fonts && document.fonts.load) {
      Promise.race([
        Promise.all([document.fonts.load('700 16px Rubik'), document.fonts.load('700 16px Philosopher')]),
        new Promise((r) => setTimeout(r, 1200))
      ]).then(go, go);
    } else go();
  }
  function showFatal(e) {
    const b = $('boot');
    if (b) b.querySelector('.boot-sub').textContent = 'Не получилось запустить игру: ' + (e && e.message ? e.message : e);
    if (root.console) console.error(e);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof window !== 'undefined' ? window : globalThis);
