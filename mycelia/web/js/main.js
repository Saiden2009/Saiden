/* Грибница — запуск, игровой цикл, сохранения */
(function (root) {
  'use strict';
  const M = root.MYC;
  const D = M.data, E = M.engine, F = M.fmt, I = M.i18n, A = M.audio, R = M.render, U = M.ui;
  const KEY = D.C.SAVE_KEY;
  const AUTOSAVE_MS = 15000;
  const GAP_SEC = 5;

  let S = null;
  let lastTs = 0;
  let lastSave = 0;
  let booted = false;
  let hotSave = null; // снимок, который площадка артефактов возвращает после перезагрузки страницы

  const nat = () => root.MyceliaNative || null;
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // Сохранение
  // ---------------------------------------------------------------------------
  function readSaves() {
    const out = [];
    if (hotSave) out.push(hotSave);
    try { const a = root.localStorage.getItem(KEY); if (a) out.push(a); } catch (e) { /* хранилище недоступно */ }
    const n = nat();
    if (n && n.loadBackup) {
      try { const b = n.loadBackup(); if (b) out.push(b); } catch (e) { /* мост недоступен */ }
    }
    return out;
  }

  function loadState(now) {
    let best = null;
    for (const raw of readSaves()) {
      try {
        const s = E.deserialize(raw, now);
        if (!best || (s.last || 0) > (best.last || 0)) best = s;
      } catch (e) {
        console.warn('save damaged', e);
      }
    }
    return best;
  }

  function save() {
    if (!S) return;
    let str;
    try { str = E.serialize(S); } catch (e) { console.warn(e); return; }
    try { root.localStorage.setItem(KEY, str); } catch (e) { /* хранилище недоступно */ }
    const n = nat();
    if (n && n.saveBackup) { try { n.saveBackup(str); } catch (e) { /* мост недоступен */ } }
    lastSave = performance.now();
  }

  // ---------------------------------------------------------------------------
  // Состояние
  // ---------------------------------------------------------------------------
  function applySettings() {
    const st = S.settings;
    if (!st.lang) st.lang = I.detect();
    I.set(st.lang);
    F.notation = st.notation === 'sci' ? 'sci' : 'short';
    A.soundOn = !!st.sound;
    A.musicOn = !!st.music;
    A.vibroOn = !!st.vibro;
    if (A.ctx) { A.setSound(A.soundOn); A.setMusic(A.musicOn); }
    R.setFx(st.fx === 'low');
  }

  function attach(now) {
    E.events.length = 0;
    E.derive(S, now);
    R.setState(S);
    R.growAll();
    R.setView(S.settings.view === 'planet' && (S.flags.maxEra || 0) >= 3 ? 'planet' : 'forest');
  }

  const hooks = {
    save,
    replaceState(ns) {
      const now = Date.now();
      S = ns;
      S.last = now;
      applySettings();
      attach(now);
      U.setState(S);
      save();
    },
    reset() {
      const now = Date.now();
      const keep = Object.assign({}, S.settings);
      try { root.localStorage.removeItem(KEY); } catch (e) { /* хранилище недоступно */ }
      const ns = E.newState(now);
      ns.settings = keep;
      ns.settings.buyAmt = 1;
      ns.settings.view = 'forest';
      hooks.replaceState(ns);
      U.showIntro();
    }
  };

  // ---------------------------------------------------------------------------
  // Цикл
  // ---------------------------------------------------------------------------
  function drainEvents() {
    let guard = 0;
    while (E.events.length && guard++ < 200) U.onEvent(E.events.shift());
  }

  function catchUp(now) {
    // приложение было в фоне — считаем как офлайн
    const r = E.applyOffline(S, now, S.last);
    if (r.elapsed > 60 && r.gain > 0) U.showOffline(r);
    save();
  }

  function frame(ts) {
    root.requestAnimationFrame(frame);
    const now = Date.now();
    let dt = lastTs ? (ts - lastTs) / 1000 : 0;
    lastTs = ts;
    const wall = (now - S.last) / 1000;
    if (wall > GAP_SEC || dt > GAP_SEC) {
      catchUp(now);
      dt = 0;
    }
    dt = Math.max(0, Math.min(dt, GAP_SEC));
    E.tick(S, dt, now);
    drainEvents();
    R.frame(now, Math.min(dt, 0.1));
    U.update(now);
    if (performance.now() - lastSave > AUTOSAVE_MS) save();
  }

  // ---------------------------------------------------------------------------
  // Связь с Android
  // ---------------------------------------------------------------------------
  M.saveNow = save;
  M.handleBack = function () { return booted ? U.handleBack() : false; };
  M.pause = function () { save(); A.suspend(); };
  M.resume = function () { A.resume(); };
  M.state = function () { return S; };
  M.setInsets = function (top, right, bottom, left) {
    const st = document.documentElement.style;
    st.setProperty('--sat', (+top || 0) + 'px');
    st.setProperty('--sar', (+right || 0) + 'px');
    st.setProperty('--sab', (+bottom || 0) + 'px');
    st.setProperty('--sal', (+left || 0) + 'px');
    if (booted) setTimeout(R.resize, 30);
  };

  // ---------------------------------------------------------------------------
  // Старт
  // ---------------------------------------------------------------------------
  const hot = () => (root.claude && root.claude.hot) || null;

  function boot(data) {
    if (booted) return;
    if (data && typeof data.save === 'string') hotSave = data.save;
    const now = Date.now();
    S = loadState(now);
    const fresh = !S;
    if (fresh) S = E.newState(now);
    R.init($('cv'), S);
    applySettings();
    let offline = null;
    if (!fresh) offline = E.applyOffline(S, now, S.last);
    attach(now);
    U.init(S, hooks);
    $('app').classList.remove('booting');
    R.resize();
    booted = true;
    if (fresh || !(S.flags.tut & 1)) U.showIntro();
    if (offline && offline.elapsed > 60 && offline.gain > 0) U.showOffline(offline);
    save();
    const h = hot();
    if (h && h.snapshot) {
      try { h.snapshot(() => ({ save: E.serialize(S) })); } catch (e) { /* площадка недоступна */ }
    }
    root.requestAnimationFrame(frame);

    // звук можно включить только после жеста пользователя
    const unlock = () => {
      A.unlock();
      A.setSound(A.soundOn);
      A.setMusic(A.musicOn);
      root.removeEventListener('pointerdown', unlock, true);
    };
    root.addEventListener('pointerdown', unlock, true);

    let rz = 0;
    root.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(R.resize, 120); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { save(); A.suspend(); }
      else A.resume();
    });
    root.addEventListener('pagehide', save);
    root.addEventListener('beforeunload', save);
  }

  function start() {
    const h = hot();
    if (h && h.ready) {
      try { h.ready(boot); } catch (e) { boot({}); }
      setTimeout(() => boot({}), 2000); // на случай, если площадка так и не ответит
    } else {
      boot((h && h.data) || {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(typeof window !== 'undefined' ? window : globalThis);
