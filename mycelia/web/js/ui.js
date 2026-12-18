/* Грибница — интерфейс: панели, окна, подсказки */
(function (root) {
  'use strict';
  const M = root.MYC;
  const D = M.data, E = M.engine, F = M.fmt, I = M.i18n, A = M.audio, R = M.render;
  const NG = D.GENS.length;
  const U = M.ui = {};
  U.VERSION = '1.0.0';

  let S = null;
  let hooks = {};
  let tab = 'grow';
  let lastUpd = 0;
  let lastLog = 0;
  let lastVis = -1;
  let seenVis = [];
  let upSig = '';
  let achSig = '';
  let histSig = '';
  let boughtOpen = false;
  let lastAutoFx = 0;
  let lastBuySnd = 0;
  let lastBump = 0;
  let firstGenToast = false;
  const els = {};
  const newAch = {};
  const achQueue = [];
  const modalStack = [];
  const modalQueue = [];

  const t = (k, p) => I.t(k, p);
  const L = (o) => I.L(o);
  const $ = (id) => document.getElementById(id);
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  const ERA_ICON = ['hypha', 'tree', 'cave', 'contin', 'globe', 'star'];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function ic(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (D.ICONS[name] || '') + '</svg>';
  }
  function setText(el, s) { if (el && el._t !== s) { el._t = s; el.textContent = s; } }
  function setHTML(el, s) { if (el && el._h !== s) { el._h = s; el.innerHTML = s; } }
  function tog(el, cls, on) { if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }
  function show(el, on) { if (el && el.hidden === !!on) el.hidden = !on; }
  function frag(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
  function save() { if (hooks.save) hooks.save(); }
  function kv(k, v, cls) { return '<div class="kv"><span class="k">' + esc(k) + '</span><span class="v' + (cls ? ' ' + cls : '') + '">' + esc(v) + '</span></div>'; }

  // ---------------------------------------------------------------------------
  // Тосты
  // ---------------------------------------------------------------------------
  function toast(text, o) {
    o = o || {};
    const box = $('toasts');
    while (box.children.length >= 3) box.firstElementChild.remove();
    const el = frag('<div class="toast' + (o.cls ? ' ' + o.cls : '') + '">' + ic(o.icon || 'sparkle') +
      '<div>' + esc(text) + (o.sub ? '<span class="sub">' + esc(o.sub) + '</span>' : '') + '</div></div>');
    box.appendChild(el);
    const kill = () => { if (el._dead) return; el._dead = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); };
    setTimeout(kill, o.dur || 2800);
    el.addEventListener('click', kill);
    return el;
  }
  U.toast = toast;

  // ---------------------------------------------------------------------------
  // Модальные окна
  // ---------------------------------------------------------------------------
  function modal(html, o) {
    o = o || {};
    const wrap = frag('<div class="modal-wrap"><div class="modal' + (o.cls ? ' ' + o.cls : '') + '" role="dialog" aria-modal="true">' + html + '</div></div>');
    $('modals').appendChild(wrap);
    const m = { wrap, el: wrap.firstElementChild, o, closed: false };
    modalStack.push(m);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) {
        if (o.dismiss !== false) closeModal(m);
        return;
      }
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const name = act.dataset.act;
      A.play('click');
      if (o.on && o.on[name]) o.on[name](act, m);
      else if (name === 'close') closeModal(m);
    });
    show($('tapHint'), false);
    return m;
  }

  function closeModal(m) {
    if (!m || m.closed) return;
    m.closed = true;
    const i = modalStack.indexOf(m);
    if (i >= 0) modalStack.splice(i, 1);
    m.wrap.classList.add('out');
    setTimeout(() => m.wrap.remove(), 200);
    if (m.o.onClose) m.o.onClose();
    if (!modalStack.length && modalQueue.length) {
      setTimeout(() => { if (!modalStack.length && modalQueue.length) modalQueue.shift()(); }, 240);
    }
  }

  function closeAll() {
    modalQueue.length = 0;
    while (modalStack.length) closeModal(modalStack[modalStack.length - 1]);
  }

  function queueModal(fn) {
    if (modalStack.length) modalQueue.push(fn);
    else fn();
  }

  U.modalOpen = function () { return modalStack.length > 0; };

  // ---------------------------------------------------------------------------
  // Статика
  // ---------------------------------------------------------------------------
  function applyIcons() {
    document.querySelector('.ic-nut').innerHTML = D.ICONS.nutrient;
    $('sporeChip').querySelector('svg').innerHTML = D.ICONS.spore;
    $('btnSettings').querySelector('svg').innerHTML = D.ICONS.gear;
    $('tapHint').querySelector('svg').innerHTML = D.ICONS.tap;
    const tabIc = { grow: 'hypha', up: 'up', spores: 'spore', log: 'book' };
    document.querySelectorAll('.tab').forEach((b) => { b.querySelector('svg').innerHTML = D.ICONS[tabIc[b.dataset.tab]]; });
  }

  function applyStatic() {
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    setText($('perSec'), t('perSec'));
    $('sporeChip').setAttribute('aria-label', t('spores'));
    $('btnSettings').setAttribute('aria-label', t('settings'));
    $('tapHint').querySelector('span').textContent = t('tapHint');
    document.title = t('title');
  }

  // ---------------------------------------------------------------------------
  // Вкладки
  // ---------------------------------------------------------------------------
  function setTab(name) {
    tab = name;
    document.querySelectorAll('.tab').forEach((b) => tog(b, 'active', b.dataset.tab === name));
    ['grow', 'up', 'spores', 'log'].forEach((p) => { $('page-' + p).hidden = p !== name; });
    $('panel').scrollTop = 0;
    if (name === 'grow') U.newGen = false;
    if (name === 'up') upSig = '';
    if (name === 'log') buildLog();
    lastUpd = 0;
  }
  U.setTab = setTab;

  // ---------------------------------------------------------------------------
  // Рост
  // ---------------------------------------------------------------------------
  function buildGrow() {
    const p = $('page-grow');
    let html = '<div class="grow-head"><div class="seg" id="buyAmt">';
    [[1, '×1'], [10, '×10'], [100, '×100'], [0, t('buyMax')]].forEach(([k, lbl]) => {
      html += '<button type="button" data-k="' + k + '">' + esc(lbl) + '</button>';
    });
    html += '</div><span class="spacer"></span><button type="button" class="toggle" id="autoGenT" hidden><i></i><span>' +
      esc(t('auto')) + '</span></button></div><div id="arkBox"></div><div id="genList"></div>';
    p.innerHTML = html;
    const list = $('genList');
    els.gens = [];
    for (let i = 0; i < NG; i++) {
      const g = D.GENS[i];
      const card = frag('<div class="gen" data-i="' + i + '" style="--gc:' + g.color + '" hidden>' +
        '<button type="button" class="gen-ic" data-info="' + i + '" aria-label="' + esc(L(g.name)) + '">' + ic(g.id) + '</button>' +
        '<div class="gen-main"><div class="gen-top"><span class="gen-name">' + esc(L(g.name)) + '</span>' +
        '<span class="season-tag" hidden></span><span class="gen-owned">0</span></div>' +
        '<div class="gen-sub"></div>' +
        '<div class="gen-bar"><span class="bar"><i></i></span><span class="gen-next"></span></div></div>' +
        '<div class="gen-buy"><span class="gen-k"></span><span class="gen-cost">' + ic('nutrient') + '<span></span></span></div></div>');
      list.appendChild(card);
      els.gens.push({
        card,
        owned: card.querySelector('.gen-owned'),
        sub: card.querySelector('.gen-sub'),
        tag: card.querySelector('.season-tag'),
        bar: card.querySelector('.bar i'),
        next: card.querySelector('.gen-next'),
        k: card.querySelector('.gen-k'),
        cost: card.querySelector('.gen-cost span')
      });
      bindHold(card, i);
    }
    els.teaser = frag('<div class="gen locked" hidden><div class="gen-ic">' + ic('lock') + '</div><div class="gen-main">' +
      '<div class="gen-top"><span class="gen-name">' + esc(t('genLocked')) + '</span></div><div class="gen-sub"></div></div></div>');
    list.appendChild(els.teaser);
    els.teaserSub = els.teaser.querySelector('.gen-sub');
    $('buyAmt').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      S.settings.buyAmt = +b.dataset.k;
      A.play('click');
      refreshBuyAmt();
      lastUpd = 0;
    });
    $('autoGenT').addEventListener('click', () => {
      S.settings.autoGen = !S.settings.autoGen;
      A.play('click');
      lastUpd = 0;
    });
    els.arkSig = '';
    refreshBuyAmt();
  }

  function refreshBuyAmt() {
    document.querySelectorAll('#buyAmt button').forEach((b) => tog(b, 'on', +b.dataset.k === S.settings.buyAmt));
  }

  function bindHold(card, i) {
    let timer = 0, rep = 0, held = false, sx = 0, sy = 0, interval = 0;
    const stop = () => { clearTimeout(timer); clearTimeout(rep); timer = 0; rep = 0; };
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-info]')) return;
      if (e.button > 0) return;
      held = false;
      sx = e.clientX; sy = e.clientY;
      stop();
      timer = setTimeout(() => {
        timer = 0;
        held = true;
        interval = 170;
        const step = () => {
          if (!buyGen(i, true)) { stop(); return; }
          interval = Math.max(40, interval * 0.86);
          rep = setTimeout(step, interval);
        };
        step();
      }, 420);
    });
    card.addEventListener('pointermove', (e) => {
      if ((timer || rep) && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) stop();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => card.addEventListener(ev, stop));
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-info]')) { A.play('click'); showGenInfo(i); return; }
      if (held) { held = false; return; }
      buyGen(i, false);
    });
    card.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function buyGen(i, quiet) {
    const amt = S.settings.buyAmt || 'max';
    const k = E.buyGen(S, i, amt);
    if (k > 0) {
      E.derive(S, Date.now());
      const pn = performance.now();
      if (pn - lastBuySnd > 55) { lastBuySnd = pn; A.play('buy', { tier: i }); }
      A.vibrate(8);
      const c = els.gens[i].card;
      c.classList.remove('flash');
      void c.offsetWidth;
      c.classList.add('flash');
      if (!(S.flags.tut & 4)) S.flags.tut |= 4;
      lastUpd = 0;
      return true;
    }
    if (!quiet) A.play('deny');
    return false;
  }

  function thresholds(own) {
    let next = E.nextMilestone(own), prev = E.prevMilestone(own), isTier = false;
    for (let k = 0; k < D.GEN_TIERS.length; k++) {
      const at = D.GEN_TIERS[k].at;
      if (at <= own && at > prev) prev = at;
      if (at > own && at < next) { next = at; isTier = true; }
    }
    return { next, prev, isTier };
  }

  function updateGrow(now, d) {
    const amtSet = S.settings.buyAmt;
    const sIdx = d.season;
    let teaser = -1;
    for (let i = 0; i < NG; i++) {
      const g = els.gens[i];
      const visible = E.genVisible(S, i);
      show(g.card, visible);
      if (!visible) { if (teaser < 0) teaser = i; continue; }
      const own = S.gens[i];
      setText(g.owned, F.int(own));
      let k = amtSet === 0 ? E.maxBuy(S, i) : amtSet;
      if (k < 1) k = 1;
      const cost = E.genCost(S, i, k);
      setText(g.k, '×' + F.int(k));
      setText(g.cost, F.num(cost));
      tog(g.card, 'can', S.nutrients >= cost);
      if (own > 0) {
        setHTML(g.sub, '<b>' + esc(F.num(d.gen[i]) + t('perSec')) + '</b> · ' + esc(F.pct(d.npsBase > 0 ? d.gen[i] / d.npsBase : 0)));
      } else {
        setHTML(g.sub, esc(t('genEach', { v: F.num(d.unit[i]) })));
      }
      const boosted = D.SEASONS[sIdx].gens.indexOf(i) >= 0;
      show(g.tag, boosted);
      if (boosted) setText(g.tag, t('seasonBoost', { m: F.num(d.seasonMult) }));
      const th = thresholds(own);
      const w = Math.max(0, Math.min(1, (own - th.prev) / Math.max(1, th.next - th.prev)));
      const ws = (w * 100).toFixed(1) + '%';
      if (g.bar._w !== ws) { g.bar._w = ws; g.bar.style.width = ws; }
      setText(g.next, th.isTier ? t('genNextUp', { n: th.next }) : t('genMilestone', { n: th.next }));
      tog(g.card, 'tut', i === 0 && !(S.flags.tut & 4) && S.gens[0] < 1 && S.nutrients >= cost);
    }
    show(els.teaser, teaser >= 0);
    if (teaser >= 0) setText(els.teaserSub, t('genLockedHint', { v: F.num(D.GENS[teaser].cost * 0.4) }));
    const at = $('autoGenT');
    show(at, E.lvl(S, 'auto') > 0);
    tog(at, 'on', S.settings.autoGen);
  }

  // ковчег
  function updateArk() {
    const box = $('arkBox');
    if (!E.arkVisible(S)) {
      if (els.arkSig) { box.innerHTML = ''; els.arkSig = ''; }
      return;
    }
    const sig = S.ark + '|' + I.lang;
    const n = D.ARK.length;
    if (els.arkSig !== sig) {
      els.arkSig = sig;
      let steps = '<div class="ark-steps">';
      for (let k = 0; k < n; k++) steps += '<i' + (k < S.ark ? ' class="done"' : '') + '></i>';
      steps += '</div>';
      if (S.ark < n) {
        const st = D.ARK[S.ark];
        box.innerHTML = '<div class="ark"><div class="ark-head">' + ic('ark') + '<div><div class="ark-title">' + esc(t('arkTitle')) +
          '</div><div class="ark-stage">' + esc(t('arkStage', { n: S.ark + 1, t: n, name: L(st.name) })) + '</div></div></div>' +
          '<div class="ark-desc">' + esc(L(st.desc)) + '</div>' + steps +
          '<div class="mature"><div class="t"><span>' + esc(t('arkSaved')) + '</span><span id="arkPct"></span></div><div class="bar"><i id="arkBar"></i></div></div>' +
          '<div class="ark-foot"><span class="reward">' + esc(t('arkReward')) + '</span>' +
          '<button type="button" class="btn-cost" id="arkBuy">' + ic('nutrient') + '<span>' + esc(F.num(st.cost)) + '</span></button></div></div>';
      } else {
        box.innerHTML = '<div class="ark"><div class="ark-head">' + ic('ark') + '<div><div class="ark-title">' + esc(t('arkDone')) +
          '</div><div class="ark-stage">' + esc(t('eraTitle', { n: 6, name: L(D.ERAS[5].name) })) + '</div></div></div>' +
          '<div class="ark-desc">' + esc(t('endText')) + '</div>' + steps +
          '<div class="ark-foot"><span class="reward">' + esc(t('endNgpHint')) + '</span>' +
          '<button type="button" class="btn violet small" id="arkEnd">' + esc(t('endNgp')) + '</button></div></div>';
      }
    }
    if (S.ark < n) {
      const c = D.ARK[S.ark].cost;
      const b = $('arkBuy');
      tog(b, 'can', S.nutrients >= c);
      const f = Math.min(1, S.nutrients / c);
      setText($('arkPct'), F.pct(f));
      const ws = (f * 100).toFixed(1) + '%';
      const bar = $('arkBar');
      if (bar._w !== ws) { bar._w = ws; bar.style.width = ws; }
    }
  }

  // информация о виде роста
  function showGenInfo(i) {
    const g = D.GENS[i];
    const d = S._d || E.derive(S, Date.now());
    const own = S.gens[i];
    const se = D.SEASONS[d.season];
    const boosted = se.gens.indexOf(i) >= 0;
    let rows = kv(t('infoOwned'), F.int(own)) +
      kv(t('infoEach'), '+' + F.num(d.unit[i]) + t('perSec'), 'accent') +
      kv(t('infoTotal'), F.num(d.gen[i]) + t('perSec')) +
      kv(t('infoShare'), F.pct(d.npsBase > 0 ? d.gen[i] / d.npsBase : 0)) +
      kv(t('infoMult'), '×' + F.num(d.unit[i] / g.prod)) +
      kv(t('infoNext'), F.int(E.nextMilestone(own)) + ' → ×2');
    let season = '';
    if (boosted) season = '<p class="small" style="margin-top:10px">' + esc(L(se.name) + ': ' + t('seasonBoost', { m: F.num(d.seasonMult) })) + '</p>';
    modal('<h3 class="gc" style="--gc:' + g.color + '">' + ic(g.id) + esc(L(g.name)) + '</h3>' +
      '<p class="story" style="font-size:14px">' + esc(L(g.desc)) + '</p><div class="stats">' + rows + '</div>' + season +
      '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnClose')) + '</button></div>');
  }

  // ---------------------------------------------------------------------------
  // Улучшения
  // ---------------------------------------------------------------------------
  function upEffect(u) {
    switch (u.kind) {
      case 'gen': return t('effGen', { gen: L(D.GENS[u.gen].name), m: F.num(u.mult) });
      case 'tap': return t('effTap', { m: F.num(u.mult) });
      case 'tapNps': return t('effTapNps', { p: F.pct(u.npsFrac) });
      case 'global': return t('effGlobal', { m: F.num(u.mult) });
      case 'synergy': return t('effSyn', { target: L(D.GENS[u.target].name), p: F.pct(u.per), source: L(D.GENS[u.source].name) });
      case 'ffFreq': return t('effFfFreq', { p: F.pct(u.v) });
      case 'ffDur': return t('effFfDur', { p: F.pct(u.v) });
      case 'ffRain': return t('effFfRain', { m: F.num(u.v) });
    }
    return '';
  }

  function upColor(u) {
    if (u.kind === 'gen') return D.GENS[u.gen].color;
    if (u.kind === 'synergy') return D.GENS[u.target].color;
    if (u.kind === 'tap' || u.kind === 'tapNps') return '#ffc46b';
    if (u.kind === 'global') return '#5ef0b8';
    return '#efff8a';
  }

  function reqText(u) {
    const r = u.reqText;
    if (r.kind === 'own') return t('reqOwn', { n: r.n, gen: L(D.GENS[r.gen].name) });
    if (r.kind === 'own2') return t('reqOwn2', { n: r.n, gen: L(D.GENS[r.gen].name), n2: r.n2, gen2: L(D.GENS[r.gen2].name) });
    if (r.kind === 'run') return t('reqRun', { v: F.num(r.v) });
    if (r.kind === 'ff') {
      if (S.stats.ffTotal >= r.n) return t('reqRun', { v: F.num(u.cost * 0.1) });
      return t('reqFf', { n: r.n });
    }
    return '';
  }

  function soonList() {
    const out = [];
    for (let k = 0; k < D.UPGRADES.length; k++) {
      const u = D.UPGRADES[k];
      if (S.up[u.id] || u.req(S)) continue;
      let rel;
      if (u.kind === 'gen') rel = S.gens[u.gen] > 0;
      else if (u.kind === 'synergy') rel = S.gens[u.target] > 0 && S.gens[u.source] > 0;
      else if (u.kind.indexOf('ff') === 0) rel = S.stats.ffTotal > 0;
      else rel = true;
      if (rel) out.push(u);
    }
    out.sort((a, b) => a.cost - b.cost);
    return out.slice(0, 3);
  }

  function upRow(u, mode) {
    const tier = u.kind === 'gen' ? '<span class="tier">' + ROMAN[u.tier] + '</span>' : '';
    let sub = '', btn;
    if (mode === 'soon') sub = '<div class="up-req">' + ic('lock') + '<span>' + esc(reqText(u)) + '</span></div>';
    else if (mode !== 'done') sub = '<div class="up-fl">' + esc(L(u.flavor)) + '</div>';
    if (mode === 'done') btn = '<span class="up-check">' + ic('check') + '</span>';
    else btn = '<button type="button" class="btn-cost"' + (mode === 'soon' ? ' disabled' : '') + '>' + ic('nutrient') + '<span>' + esc(F.num(u.cost)) + '</span></button>';
    const cls = 'up' + (mode === 'done' ? ' up-done' : '') + (mode === 'soon' ? ' up-soon' : '');
    return '<div class="' + cls + '" data-id="' + u.id + '" style="--gc:' + upColor(u) + '"><div class="up-ic">' + ic(u.icon) + tier + '</div>' +
      '<div class="up-main"><div class="up-name">' + esc(L(u.name)) + '</div><div class="up-eff">' + esc(upEffect(u)) + '</div>' + sub + '</div>' + btn + '</div>';
  }

  function updateUp() {
    const list = E.availableUpgrades(S);
    const soon = soonList();
    let bought = 0;
    for (const k in S.up) if (D.UP_BY_ID[k]) bought++;
    const autoU = E.lvl(S, 'autoU') > 0;
    const sig = list.map((u) => u.id).join(',') + '|' + soon.map((u) => u.id).join(',') + '|' + bought + '|' + I.lang + '|' + boughtOpen + '|' + autoU + '|' + F.notation;
    const page = $('page-up');
    if (sig !== upSig) {
      upSig = sig;
      let html = '<div class="grow-head"><div class="section-title" style="margin:4px">' + esc(t('upAvail', { n: list.length })) + '</div><span class="spacer"></span>';
      if (autoU) html += '<button type="button" class="toggle" id="autoUpT"><i></i><span>' + esc(t('auto')) + '</span></button>';
      html += '</div>';
      if (!list.length) html += '<div class="empty-note">' + ic('up') + '<div>' + esc(t('upEmpty')) + '</div></div>';
      list.forEach((u) => { html += upRow(u, ''); });
      if (soon.length) {
        html += '<div class="section-title">' + esc(t('upSoon')) + '</div>';
        soon.forEach((u) => { html += upRow(u, 'soon'); });
      }
      if (bought) {
        html += '<button type="button" class="fold' + (boughtOpen ? ' open' : '') + '" id="foldBought">' + ic('chev') + '<span>' + esc(t('upBought', { n: bought })) + '</span></button>';
        if (boughtOpen) {
          D.UPGRADES.forEach((u) => { if (S.up[u.id]) html += upRow(u, 'done'); });
        }
      }
      page.innerHTML = html;
      els.upRows = Array.prototype.slice.call(page.querySelectorAll('.up[data-id]:not(.up-done):not(.up-soon)'));
    }
    for (const row of els.upRows) {
      const u = D.UP_BY_ID[row.dataset.id];
      tog(row, 'can', S.nutrients >= u.cost);
    }
    tog($('autoUpT'), 'on', S.settings.autoUp);
  }

  function buyUp(id) {
    if (E.buyUpgrade(S, id)) {
      E.derive(S, Date.now());
      A.play('upgrade');
      A.vibrate(12);
      upSig = '';
      updateUp();
      return true;
    }
    A.play('deny');
    return false;
  }

  // ---------------------------------------------------------------------------
  // Споры
  // ---------------------------------------------------------------------------
  function sporesUnlocked() { return S.sporesTotal > 0 || E.sporeGainFull(S) >= 1; }

  function buildSpores() {
    $('page-spores').innerHTML = '<div id="spTop"></div><div id="spMut"></div>';
    els.spSig = '';
    els.mutSig = '';
  }

  function updateSpores() {
    const unlocked = sporesUnlocked();
    const top = $('spTop');
    const sig = (unlocked ? 1 : 0) + '|' + I.lang;
    if (els.spSig !== sig) {
      els.spSig = sig;
      if (!unlocked) {
        top.innerHTML = '<div class="spore-card"><div class="locked-card">' + ic('spore') + '<div id="spLockTxt"></div></div>' +
          '<div class="mature"><div class="t"><span>' + esc(t('kvRun')) + '</span><span id="spLockV"></span></div><div class="bar"><i id="spLockBar"></i></div></div>' +
          '<p class="note">' + esc(t('sporeExplain')) + '</p></div>';
      } else {
        top.innerHTML = '<div class="spore-card"><div class="spore-big">' + ic('spore') + '<div><div class="v" id="spHave"></div><div class="l">' + esc(t('sporeUnspent')) + '</div></div></div>' +
          '<div style="margin-top:10px"><div class="kv"><span class="k">' + esc(t('kvBonus')) + '</span><span class="v violet" id="spBonus"></span></div>' +
          '<div class="kv"><span class="k">' + esc(t('kvTotal')) + '</span><span class="v" id="spTotal"></span></div>' +
          '<div class="kv"><span class="k">' + esc(t('kvRun')) + '</span><span class="v" id="spRun"></span></div>' +
          '<div class="kv"><span class="k">' + esc(t('kvNext')) + '</span><span class="v" id="spNext"></span></div></div>' +
          '<div class="mature"><div class="t"><span id="spMatL"></span><span id="spMatR"></span></div><div class="bar"><i id="spMatBar"></i></div></div>' +
          '<button type="button" class="btn violet wide" id="spBtn" style="margin-top:10px"></button>' +
          '<p class="note">' + esc(t('sporeExplain')) + '</p><p class="note">' + esc(t('sporeTip')) + '</p></div>';
      }
    }
    if (!unlocked) {
      const need = E.nextSporeAt(S);
      setText($('spLockTxt'), t('sporeLocked', { v: F.num(need) }));
      setText($('spLockV'), F.num(S.runTotal) + ' / ' + F.num(need));
      const f = Math.min(1, Math.log10(1 + S.runTotal) / Math.log10(1 + need));
      const bar = $('spLockBar');
      const ws = (f * 100).toFixed(1) + '%';
      if (bar._w !== ws) { bar._w = ws; bar.style.width = ws; }
    } else {
      const gain = E.sporeGain(S);
      const mat = E.maturity(S);
      setText($('spHave'), F.num(S.spores));
      setText($('spBonus'), '+' + F.pct(E.sporeBonusPer(S) * S.sporesTotal));
      setText($('spTotal'), F.num(S.sporesTotal));
      setText($('spRun'), F.num(S.runTotal));
      setText($('spNext'), F.num(E.nextSporeAt(S)));
      setText($('spMatL'), t('sporeMature', { p: F.pct(mat) }));
      setText($('spMatR'), mat < 1 ? t('sporeMatureHint', { t: F.time(D.C.MATURE_SEC - S.stats.run) }) : '');
      const bar = $('spMatBar');
      const ws = (mat * 100).toFixed(1) + '%';
      if (bar._w !== ws) { bar._w = ws; bar.style.width = ws; }
      const btn = $('spBtn');
      btn.disabled = gain < 1;
      setText(btn, gain >= 1 ? t('sporeBtn') + ' · +' + I.spores(gain) : t('sporeNone'));
    }
    updateMuts(unlocked);
  }

  function updateMuts(unlocked) {
    const box = $('spMut');
    const sig = (unlocked ? 1 : 0) + '|' + I.lang;
    if (els.mutSig !== sig) {
      els.mutSig = sig;
      if (!unlocked) { box.innerHTML = ''; els.mutRows = []; return; }
      let html = '<div class="section-title">' + esc(t('mutTitle')) + '</div><p class="note" style="margin-bottom:10px">' + esc(t('mutExplain')) + '</p>';
      D.MUTATIONS.forEach((m) => {
        html += '<div class="mut" data-id="' + m.id + '"><div class="up-ic">' + ic(m.icon) + '</div><div class="up-main">' +
          '<div class="up-name">' + esc(L(m.name)) + '<span class="lvl"></span></div><div class="up-eff">' + esc(L(m.desc)) + '</div></div>' +
          '<button type="button" class="btn-cost spore">' + ic('spore') + '<span></span></button></div>';
      });
      box.innerHTML = html;
      els.mutRows = Array.prototype.slice.call(box.querySelectorAll('.mut'));
      els.mutRows.forEach((r) => { r._lvl = r.querySelector('.lvl'); r._cost = r.querySelector('.btn-cost span'); });
    }
    if (!unlocked) return;
    for (const row of els.mutRows) {
      const id = row.dataset.id;
      const m = D.MUT_BY_ID[id];
      const l = E.lvl(S, id);
      const maxed = l >= m.max;
      const c = E.mutCost(S, id);
      setText(row._lvl, t('mutLvl', { l, max: m.max }));
      setText(row._cost, maxed ? t('mutMax') : F.num(c));
      tog(row, 'maxed', maxed);
      tog(row, 'can', !maxed && S.spores >= c);
    }
  }

  function buyMut(id) {
    if (E.buyMutation(S, id)) {
      E.derive(S, Date.now());
      A.play('mutation');
      A.vibrate(15);
      updateSpores();
      save();
      return;
    }
    A.play('deny');
  }

  function confirmPrestige() {
    const gain = E.sporeGain(S);
    if (gain < 1) { A.play('deny'); return; }
    const mat = E.maturity(S);
    modal('<h3>' + ic('spore') + esc(t('confirmPrestigeTitle')) + '</h3><p>' + esc(t('confirmPrestige', { n: I.spores(gain) })) + '</p>' +
      (mat < 1 ? '<p class="warn">' + esc(t('confirmPrestigeWarn', { p: F.pct(mat) })) + '</p>' : '') +
      '<p class="small">' + esc(t('sporeExplain')) + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-act="close">' + esc(t('btnCancel')) + '</button>' +
      '<button type="button" class="btn violet" data-act="go">' + esc(t('btnRelease')) + '</button></div>',
    { cls: 'violet-h', on: { go: (b, m) => { closeModal(m); doPrestige(); } } });
  }

  function doPrestige() {
    const now = Date.now();
    const gain = E.prestige(S, now);
    if (!gain) return;
    R.burst('prestige');
    A.play('prestige');
    A.vibrate(60);
    toast(t('prestigeDone', { n: I.spores(gain) }), { icon: 'spore', cls: 'violet', dur: 3600 });
    els.spSig = '';
    els.mutSig = '';
    setTab('grow');
    save();
  }

  // ---------------------------------------------------------------------------
  // Летопись
  // ---------------------------------------------------------------------------
  function achDesc(a) {
    const d = a.desc;
    switch (d.kind) {
      case 'own': return t('achOwn', { n: d.n, gen: L(D.GENS[d.gen].name) });
      case 'lifetime': return t('achLifetime', { v: F.num(d.v) });
      case 'nps': return t('achNps', { v: F.num(d.v) });
      case 'stat':
        if (d.stat === 'taps') return t('achTaps', { n: F.int(d.n) });
        if (d.stat === 'ffTotal') return t('achFf', { n: F.int(d.n) });
        if (d.stat === 'prest') return t('achPrest', { n: d.n });
        if (d.stat === 'upTotal') return t('achUp', { n: d.n });
        if (d.stat === 'play') return t('achPlay', { t: F.time(d.n) });
        return '';
      case 'spores': return t('achSpores', { n: F.num(d.n) });
      case 'mut': return t('achMut', { n: d.n });
      case 'era': return t('achEra', { era: L(D.ERAS[d.e].name) });
      case 'ark': return t(d.n >= 5 ? 'achArk5' : 'achArk1');
      case 'flag': return t('ach_' + d.flag);
    }
    return '';
  }

  function buildLog() {
    $('page-log').innerHTML = '<div class="section-title">' + esc(t('statsTitle')) + '</div><div class="stats" id="lgStats"></div>' +
      '<div class="section-title" id="lgAchT"></div><div class="ach-grid" id="lgAch"></div>' +
      '<div class="section-title">' + esc(t('historyTitle')) + '</div><div id="lgHist"></div>';
    achSig = '';
    histSig = '';
    updateLog();
  }

  function updateLog() {
    const d = S._d || E.derive(S, Date.now());
    const st = S.stats;
    let rows = kv(t('stLifetime'), F.num(S.lifetime)) +
      kv(t('stRun'), F.num(S.runTotal)) +
      kv(t('stNps'), F.num(d.nps) + t('perSec'), 'accent') +
      kv(t('stTap'), F.num(d.tap)) +
      kv(t('stMult'), '×' + F.num(d.glob)) +
      kv(t('stTaps'), F.int(st.taps)) +
      kv(t('stFf'), F.int(st.ffTotal)) +
      kv(t('stPrest'), F.int(st.prest)) +
      kv(t('stSpores'), F.num(S.sporesTotal), 'violet') +
      kv(t('stPlay'), F.time(st.play)) +
      kv(t('stRunTime'), F.time(st.run)) +
      kv(t('stBest'), F.num(Math.max(st.bestRun, S.runTotal))) +
      kv(t('stArk'), S.ark + ' / ' + D.ARK.length) +
      kv(t('stEvo'), F.pct(S.ending ? 1 : E.evolution(S)));
    const done = S.ngp + (S.ending ? 1 : 0);
    if (done > 0) rows += kv(t('stNgp'), String(done));
    setHTML($('lgStats'), rows);
    // достижения
    const cnt = E.achCount(S);
    const sig = cnt + '|' + Object.keys(newAch).join(',') + '|' + I.lang;
    if (sig !== achSig) {
      achSig = sig;
      setText($('lgAchT'), t('achTitle') + ' · ' + t('achBonus', { n: cnt, t: D.ACHIEVEMENTS.length, p: '+' + F.pct(cnt * D.C.ACH_BONUS) }));
      let html = '';
      D.ACHIEVEMENTS.forEach((a) => {
        const got = !!S.ach[a.id];
        const hidden = a.secret && !got;
        html += '<button type="button" class="ach' + (got ? ' got' : '') + (newAch[a.id] ? ' new' : '') + '" data-ach="' + a.id + '" aria-label="' +
          esc(hidden ? '???' : L(a.name)) + '">' + ic(hidden ? 'lock' : a.icon) + '</button>';
      });
      $('lgAch').innerHTML = html;
    }
    // история
    const maxEra = Math.min(4, S.flags.maxEra || 0);
    const stars = S.ending || S.ngp > 0;
    const hs = maxEra + '|' + stars + '|' + I.lang;
    if (hs !== histSig) {
      histSig = hs;
      let html = '';
      for (let e = 0; e <= maxEra; e++) {
        html += '<div class="story-item"><h4>' + esc(t('eraTitle', { n: e + 1, name: L(D.ERAS[e].name) })) + '</h4><p>' + esc(L(D.ERAS[e].story)) + '</p></div>';
      }
      if (stars) html += '<div class="story-item"><h4>' + esc(t('endTitle')) + '</h4><p>' + esc(L(D.ERAS[5].story)) + '</p></div>';
      $('lgHist').innerHTML = html;
    }
  }

  function showAch(id) {
    const a = D.ACH_BY_ID[id];
    if (!a) return;
    const got = !!S.ach[id];
    const hidden = a.secret && !got;
    if (newAch[id]) { delete newAch[id]; achSig = ''; }
    let status = '';
    if (got) {
      const date = new Date(S.ach[id] > 1 ? S.ach[id] : Date.now()).toLocaleDateString(I.lang === 'ru' ? 'ru-RU' : 'en-US');
      status = '<p class="small">' + esc(t('achUnlocked', { d: date })) + ' · ' + esc(t('achToastSub')) + '</p>';
    }
    modal('<div class="era-art">' + ic(hidden ? 'lock' : a.icon) + '</div><h3>' + esc(hidden ? '???' : L(a.name)) + '</h3>' +
      '<p>' + esc(hidden ? t('achSecret') : achDesc(a)) + '</p>' + status +
      '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnClose')) + '</button></div>',
    { cls: 'center ' + (got ? 'ach-got' : 'ach-no') });
    if (tab === 'log') updateLog();
  }

  function flushAch() {
    if (!achQueue.length) return;
    const list = achQueue.splice(0);
    list.forEach((a) => { newAch[a.id] = 1; });
    if (list.length <= 2) {
      list.forEach((a) => toast(t('achToast', { name: L(a.name) }), { icon: a.icon, cls: 'amber', sub: t('achToastSub') }));
    } else {
      toast(t('achToastMany', { n: list.length }), { icon: 'star', cls: 'amber', sub: '+' + F.pct(list.length * D.C.ACH_BONUS) });
    }
    A.play('achieve');
    achSig = '';
  }

  // ---------------------------------------------------------------------------
  // Шапка, HUD, значки
  // ---------------------------------------------------------------------------
  function bumpNut() {
    const pn = performance.now();
    if (pn - lastBump < 120) return;
    lastBump = pn;
    const el = els.nutBox;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  function updateHeader(d) {
    setText(els.nut, F.num(S.nutrients));
    setText(els.nps, F.num(d.nps));
    tog(els.rate, 'buffed', d.prodBuff > 1);
    setText(els.sporeCount, F.num(S.spores));
    tog(els.sporeChip, 'empty', S.sporesTotal <= 0 && S.spores <= 0);
  }

  function updateHud(now, d) {
    const se = D.SEASONS[d.season];
    setHTML(els.season, ic(se.icon) + '<span>' + esc(L(se.name)) + ' · ' + F.clock(E.seasonLeft(now)) + '</span>');
    const era = Math.min(5, S.flags.maxEra || 0);
    setText(els.era, t('eraChip', { n: era + 1, name: L(D.ERAS[era].name) }));
    let b = '';
    for (let k = 0; k < S.buffs.length; k++) {
      const bf = S.buffs[k];
      if (bf.until <= now) continue;
      const left = F.clock((bf.until - now) / 1000);
      if (bf.id === 'swarm') b += '<div class="chip buff">' + ic('firefly') + '<span>' + esc(t('buffSwarm', { m: F.num(bf.prod) })) + ' · ' + left + '</span></div>';
      else b += '<div class="chip buff spark">' + ic('bolt') + '<span>' + esc(t('buffSpark', { m: F.num(bf.tap) })) + ' · ' + left + '</span></div>';
    }
    setHTML(els.buffs, b);
    const planetOk = (S.flags.maxEra || 0) >= 3;
    show(els.view, planetOk);
    if (!planetOk && R.getView() === 'planet') R.setView('forest');
    if (planetOk) setHTML(els.view, R.getView() === 'planet' ? ic('tree') + '<span>' + esc(t('viewForest')) + '</span>' : ic('globe') + '<span>' + esc(t('viewPlanet')) + '</span>');
    const ev = S.ending ? 1 : E.evolution(S);
    const ws = (ev * 100).toFixed(2) + '%';
    if (els.evoFill._w !== ws) { els.evoFill._w = ws; els.evoFill.style.width = ws; }
    setText(els.evoText, t('evo', { p: F.pct(ev) }));
    show(els.tapHint, !(S.flags.tut & 2) && !(S.flags.tut & 4) && S.stats.taps < 12 && !modalStack.length && (S.flags.tut & 1));
  }

  function badge(name, val, cls) {
    const b = els.badges[name];
    if (!val) {
      if (b.className !== 'badge') { b.className = 'badge'; b.textContent = ''; b._t = ''; }
      return;
    }
    if (typeof val === 'number') {
      const c = 'badge count' + (cls ? ' ' + cls : '');
      if (b.className !== c) b.className = c;
      setText(b, val > 99 ? '99+' : String(val));
    } else {
      const c = 'badge show' + (cls ? ' ' + cls : '');
      if (b.className !== c) { b.className = c; b.textContent = ''; b._t = ''; }
    }
  }

  function updateBadges() {
    let upN = 0;
    if (tab !== 'up') {
      const list = E.availableUpgrades(S);
      for (const u of list) if (u.cost <= S.nutrients) upN++;
    }
    badge('up', upN);
    let sp = false;
    if (tab !== 'spores') {
      const gain = E.sporeGain(S);
      if (gain >= Math.max(3, S.sporesTotal) && E.maturity(S) >= 1) sp = true;
      if (!sp && S.spores > 0) {
        for (const m of D.MUTATIONS) {
          if (E.lvl(S, m.id) < m.max && E.mutCost(S, m.id) <= S.spores) { sp = true; break; }
        }
      }
    }
    badge('spores', sp, 'violet');
    badge('log', tab !== 'log' && Object.keys(newAch).length > 0);
    badge('grow', tab !== 'grow' && !!U.newGen);
  }

  function detectNewGens() {
    const first = lastVis < 0;
    let vis = 0;
    for (let i = 0; i < NG; i++) {
      if (!E.genVisible(S, i)) continue;
      vis++;
      if (!seenVis[i]) {
        seenVis[i] = true;
        if (!first && i > 0) {
          toast(t('newGen', { name: L(D.GENS[i].name) }), { icon: D.GENS[i].id });
          A.play('upgrade');
          if (tab !== 'grow') U.newGen = true;
        }
      }
    }
    lastVis = vis;
  }

  function tutorial() {
    const f = S.flags;
    if (!(f.tut & 1)) return;
    if (!(f.tut & 2) && (S.stats.taps >= 12 || (f.tut & 4))) f.tut |= 2;
    if (!(f.tut & 4) && !firstGenToast && S.gens[0] < 1 && S.nutrients >= E.genCost(S, 0, 1)) {
      firstGenToast = true;
      toast(t('hintFirstGen'), { icon: 'hypha', dur: 4500 });
    }
    if (!(f.tut & 8) && E.availableUpgrades(S).length > 0) {
      f.tut |= 8;
      toast(t('hintUpgrade'), { icon: 'up', dur: 4500 });
    }
    if (!(f.tut & 32) && E.sporeGain(S) >= 3) {
      f.tut |= 32;
      toast(t('hintPrestige'), { icon: 'spore', cls: 'violet', dur: 5500 });
    }
    if (!(f.tut & 64) && E.arkVisible(S)) {
      f.tut |= 64;
      toast(t('hintArk'), { icon: 'ark', cls: 'amber', dur: 5500 });
    }
  }

  // ---------------------------------------------------------------------------
  // Касания мира и светлячки
  // ---------------------------------------------------------------------------
  function onWorldDown(e) {
    if (e.target.closest('button')) return;
    if (modalStack.length) return;
    if (e.button > 0) return;
    e.preventDefault();
    const rect = els.cv.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const now = Date.now();
    if (S.ff.active && R.hitFirefly(x, y)) { catchFF(now); return; }
    const amt = E.tap(S, now);
    R.tapAt(x, y, amt);
    A.play('tap');
    A.vibrate(6);
    bumpNut();
  }

  function catchFF(now) {
    const pos = R.fireflyPos();
    R.catchFx();
    const r = E.catchFirefly(S, now);
    if (!r) return;
    A.play('firefly');
    A.vibrate(30);
    const name = L(r.fx.name);
    if (r.id === 'swarm') {
      toast(t('ffToastSwarm', { name, m: F.num(r.fx.prod), t: F.time(r.dur) }), { icon: 'firefly', cls: 'firefly' });
    } else if (r.id === 'spark') {
      toast(t('ffToastSpark', { name, m: F.num(r.fx.tap), t: F.time(r.dur) }), { icon: 'bolt', cls: 'firefly' });
    } else {
      toast(t('ffToastRain', { name, v: F.num(r.amount) }), { icon: 'rain', cls: 'firefly' });
      if (pos) R.floatText(pos.x, pos.y - 12, '+' + F.num(r.amount), '#efff8a', 19);
    }
    lastUpd = 0;
  }

  // ---------------------------------------------------------------------------
  // Окна: история, офлайн, финал, настройки
  // ---------------------------------------------------------------------------
  U.showIntro = function () {
    queueModal(() => {
      modal('<div class="era-art">' + ic('hypha') + '</div><h3>' + esc(t('title')) + '</h3>' +
        '<p class="small">' + esc(t('eraTitle', { n: 1, name: L(D.ERAS[0].name) })) + '</p>' +
        '<p class="story">' + esc(L(D.ERAS[0].story)) + '</p>' +
        '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnStart')) + '</button></div>',
      { cls: 'center', dismiss: false, onClose: () => { S.flags.tut |= 1; A.unlock(); save(); } });
    });
  };

  U.showOffline = function (r) {
    queueModal(() => {
      modal('<h3>' + ic('moon') + esc(t('offlineTitle')) + '</h3><p>' + esc(t('offlineAway', { t: F.time(r.elapsed) })) + '</p>' +
        '<p class="small" style="text-align:center;margin:0">' + esc(t('offlineGain')) + '</p>' +
        '<div class="big">' + ic('nutrient') + '<span>+' + esc(F.num(r.gain)) + '</span></div>' +
        (r.capped ? '<p class="warn">' + esc(t('offlineCapped')) + '</p>' : '') +
        '<p class="small">' + esc(t('offlineNote', { p: F.pct(r.eff), t: F.time(r.cap) })) + '</p>' +
        '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnCollect')) + '</button></div>',
      { onClose: () => { A.play('buy', { tier: 4 }); R.burst('collect'); } });
    });
  };

  function showEra(e) {
    if (e >= 5) return; // финал показывается отдельно
    A.play('era');
    queueModal(() => {
      modal('<div class="era-art">' + ic(ERA_ICON[e]) + '</div><h3>' + esc(t('eraTitle', { n: e + 1, name: L(D.ERAS[e].name) })) + '</h3>' +
        '<p class="story">' + esc(L(D.ERAS[e].story)) + '</p>' +
        (e === 3 ? '<p class="small">' + esc(t('eraPlanetHint')) + '</p>' : '') +
        '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnContinue')) + '</button></div>',
      { cls: 'center' });
    });
  }

  function showEnding() {
    queueModal(() => {
      modal('<div class="era-art">' + ic('star') + '</div><h3>' + esc(t('endTitle')) + '</h3>' +
        '<p class="story">' + esc(L(D.ERAS[5].story)) + '</p><p>' + esc(t('endText')) + '</p>' +
        '<p class="small">' + esc(t('endStats', { t: F.time(S.stats.play), n: S.stats.prest })) + '</p>' +
        '<div class="modal-actions col"><button type="button" class="btn violet" data-act="ngp">' + ic('spore') + esc(t('endNgp')) + '</button>' +
        '<p class="small" style="margin:0">' + esc(t('endNgpHint')) + '</p>' +
        '<button type="button" class="btn ghost" data-act="close">' + esc(t('endContinue')) + '</button></div>',
      { cls: 'end', on: { ngp: (b, m) => { closeModal(m); startNgp(); } } });
    });
  }

  function startNgp() {
    const ns = E.newGamePlus(S, Date.now());
    hooks.replaceState(ns);
    R.burst('prestige');
    A.play('prestige');
    toast(t('ngpStarted', { m: F.num(Math.pow(D.C.NGP_MULT, ns.ngp)) }), { icon: 'spore', cls: 'violet', dur: 4500 });
  }

  function settingsHTML() {
    const st = S.settings;
    const seg = (id, opts, cur) => '<div class="seg" data-seg="' + id + '">' + opts.map(([v, l]) =>
      '<button type="button" data-v="' + v + '"' + (String(cur) === String(v) ? ' class="on"' : '') + '>' + esc(l) + '</button>').join('') + '</div>';
    const tg = (id, on) => '<button type="button" class="toggle' + (on ? ' on' : '') + '" data-tg="' + id + '"><i></i><span>' + esc(t(on ? 'on' : 'off')) + '</span></button>';
    const row = (k, ctl) => '<div class="set-row"><span>' + esc(t(k)) + '</span>' + ctl + '</div>';
    return '<h3>' + ic('gear') + esc(t('settings')) + '</h3>' +
      row('setLang', seg('lang', [['ru', 'Русский'], ['en', 'English']], I.lang)) +
      row('setSound', tg('sound', st.sound)) +
      row('setMusic', tg('music', st.music)) +
      row('setVibro', tg('vibro', st.vibro)) +
      row('setNotation', seg('notation', [['short', t('notShort')], ['sci', t('notSci')]], st.notation)) +
      row('setFx', seg('fx', [['high', t('fxHigh')], ['low', t('fxLow')]], st.fx)) +
      '<div class="set-btns"><button type="button" class="btn ghost" data-act="export">' + esc(t('setExport')) + '</button>' +
      '<button type="button" class="btn ghost" data-act="import">' + esc(t('setImport')) + '</button>' +
      '<button type="button" class="btn ghost" data-act="about">' + esc(t('setAbout')) + '</button>' +
      '<button type="button" class="btn danger" data-act="reset">' + esc(t('setReset')) + '</button></div>' +
      '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnClose')) + '</button></div>' +
      '<div class="ver">' + esc(t('title') + ' · ' + t('version', { v: U.VERSION })) + '</div>';
  }

  function showSettings() {
    const m = modal(settingsHTML(), { on: { export: showExport, import: showImport, about: showAbout, reset: confirmReset } });
    m.el.addEventListener('click', (e) => {
      const sb = e.target.closest('[data-seg] button');
      if (sb) {
        const key = sb.parentNode.dataset.seg;
        applySetting(key, sb.dataset.v);
        A.play('click');
        if (key === 'lang') m.el.innerHTML = settingsHTML();
        else sb.parentNode.querySelectorAll('button').forEach((b) => tog(b, 'on', b === sb));
        return;
      }
      const tb = e.target.closest('[data-tg]');
      if (tb) {
        const key = tb.dataset.tg;
        const v = !S.settings[key];
        applySetting(key, v);
        tog(tb, 'on', v);
        tb.querySelector('span').textContent = t(v ? 'on' : 'off');
        A.play('click');
      }
    });
  }

  function applySetting(key, v) {
    const st = S.settings;
    if (key === 'lang') { st.lang = v; I.set(v); relang(); }
    else if (key === 'sound') { st.sound = v; A.setSound(v); }
    else if (key === 'music') { st.music = v; A.unlock(); A.setMusic(v); }
    else if (key === 'vibro') { st.vibro = v; A.vibroOn = v; if (v) A.vibrate(25); }
    else if (key === 'notation') { st.notation = v; F.notation = v; refreshPages(); }
    else if (key === 'fx') { st.fx = v; R.setFx(v === 'low'); }
    save();
  }

  function refreshPages() {
    els.arkSig = '';
    els.spSig = '';
    els.mutSig = '';
    upSig = '';
    achSig = '';
    histSig = '';
    document.querySelectorAll('[data-i] .gen-owned, .gen-sub, .gen-cost span, .gen-k, .gen-next, .season-tag').forEach((el) => { el._t = null; el._h = null; });
    if (tab === 'log') buildLog();
    lastUpd = 0;
  }

  function relang() {
    applyStatic();
    buildGrow();
    buildSpores();
    refreshPages();
  }

  function copyText(str, ta) {
    const fallback = () => {
      if (!ta) return;
      ta.focus();
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* нет буфера */ }
    };
    try {
      if (root.MyceliaNative && root.MyceliaNative.copy) { root.MyceliaNative.copy(str); return; }
    } catch (e) { /* мост недоступен */ }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(str).catch(fallback);
    else fallback();
  }

  function showExport() {
    const code = E.exportSave(S);
    modal('<h3>' + ic('book') + esc(t('exportTitle')) + '</h3><p class="small">' + esc(t('exportText')) + '</p>' +
      '<textarea readonly>' + esc(code) + '</textarea>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-act="close">' + esc(t('btnClose')) + '</button>' +
      '<button type="button" class="btn" data-act="copy">' + esc(t('copy')) + '</button></div>',
    { on: { copy: (b, m) => { copyText(code, m.el.querySelector('textarea')); toast(t('copied'), { icon: 'check' }); } } });
  }

  function showImport() {
    modal('<h3>' + ic('book') + esc(t('importTitle')) + '</h3><p class="small">' + esc(t('importText')) + '</p>' +
      '<textarea placeholder="MYC1:…"></textarea>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-act="close">' + esc(t('btnCancel')) + '</button>' +
      '<button type="button" class="btn" data-act="load">' + esc(t('importBtn')) + '</button></div>',
    { on: { load: (b, m) => {
      const str = m.el.querySelector('textarea').value;
      let ns = null;
      try { ns = E.importSave(str, Date.now()); } catch (e) { ns = null; }
      if (!ns) { toast(t('importBad'), { icon: 'close', cls: 'danger' }); A.play('deny'); return; }
      ns.last = Date.now();
      closeAll();
      hooks.replaceState(ns);
      toast(t('importOk'), { icon: 'check' });
    } } });
  }

  function confirmReset() {
    modal('<h3>' + ic('close') + esc(t('resetTitle')) + '</h3><p>' + esc(t('resetText')) + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-act="close">' + esc(t('btnCancel')) + '</button>' +
      '<button type="button" class="btn danger" data-act="reset">' + esc(t('resetBtn')) + '</button></div>',
    { cls: 'danger-h', on: { reset: () => { closeAll(); hooks.reset(); } } });
  }

  function showAbout() {
    modal('<div class="era-art">' + ic('spore') + '</div><h3>' + esc(t('title')) + '</h3><p>' + esc(t('aboutText')) + '</p>' +
      '<p class="small">' + esc(t('version', { v: U.VERSION })) + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn wide" data-act="close">' + esc(t('btnOk')) + '</button></div>',
    { cls: 'center' });
  }

  // ---------------------------------------------------------------------------
  // События движка
  // ---------------------------------------------------------------------------
  U.onEvent = function (ev) {
    switch (ev.type) {
      case 'ach':
        achQueue.push(ev.data);
        break;
      case 'era':
        showEra(ev.data);
        break;
      case 'ffspawn':
        A.play('ffappear');
        if (!(S.flags.tut & 16)) {
          S.flags.tut |= 16;
          toast(t('hintFirefly'), { icon: 'firefly', cls: 'firefly', dur: 4500 });
        }
        break;
      case 'autotap': {
        const pn = performance.now();
        if (pn - lastAutoFx > 260) {
          lastAutoFx = pn;
          const sz = R.size();
          const x = sz.W * (0.12 + Math.random() * 0.76);
          const y = sz.groundY + (sz.H - sz.groundY) * (0.2 + Math.random() * 0.55);
          R.tapAt(x, y, ev.data.amount, { size: 12, tcolor: '#bff7e0', pcolor: '#8fffd2', color: '#8fffd2' });
        }
        break;
      }
      case 'ark':
        A.play('ark');
        A.vibrate(80);
        R.burst('ark');
        toast(t('arkBuilt'), { icon: 'ark', cls: 'amber', dur: 4500 });
        els.arkSig = '';
        save();
        break;
      case 'ending':
        A.play('ark');
        A.vibrate(120);
        R.burst('ark');
        els.arkSig = '';
        showEnding();
        save();
        break;
    }
  };

  // ---------------------------------------------------------------------------
  // Назад (кнопка Android / Esc)
  // ---------------------------------------------------------------------------
  U.handleBack = function () {
    const top = modalStack[modalStack.length - 1];
    if (top) {
      if (top.o.dismiss !== false) closeModal(top);
      return true;
    }
    if (tab !== 'grow') { setTab('grow'); return true; }
    return false;
  };

  // ---------------------------------------------------------------------------
  // Запуск и обновление
  // ---------------------------------------------------------------------------
  U.init = function (state, h) {
    S = state;
    hooks = h || {};
    els.nut = $('nutrients');
    els.nutBox = els.nut.parentNode;
    els.nps = $('nps');
    els.rate = els.nps.parentNode;
    els.sporeChip = $('sporeChip');
    els.sporeCount = $('sporeCount');
    els.season = $('seasonChip');
    els.era = $('eraChip');
    els.buffs = $('buffs');
    els.view = $('viewToggle');
    els.tapHint = $('tapHint');
    els.evoFill = $('evoFill');
    els.evoText = $('evoText');
    els.cv = $('cv');
    els.badges = {};
    document.querySelectorAll('.tab').forEach((b) => {
      els.badges[b.dataset.tab] = b.querySelector('.badge');
      b.addEventListener('click', () => { A.play('click'); setTab(b.dataset.tab); });
    });
    applyIcons();
    applyStatic();
    buildGrow();
    buildSpores();
    els.sporeChip.addEventListener('click', () => { A.play('click'); setTab('spores'); });
    $('btnSettings').addEventListener('click', () => { A.play('click'); showSettings(); });
    $('world').addEventListener('pointerdown', onWorldDown);
    els.view.addEventListener('click', () => {
      const v = R.getView() === 'planet' ? 'forest' : 'planet';
      R.setView(v);
      S.settings.view = v;
      A.play('click');
      lastUpd = 0;
    });
    $('page-grow').addEventListener('click', (e) => {
      if (e.target.closest('#arkBuy')) {
        if (E.buildArk(S)) E.derive(S, Date.now());
        else A.play('deny');
        return;
      }
      if (e.target.closest('#arkEnd')) { A.play('click'); showEnding(); }
    });
    $('page-up').addEventListener('click', (e) => {
      if (e.target.closest('#foldBought')) { boughtOpen = !boughtOpen; upSig = ''; A.play('click'); updateUp(); return; }
      if (e.target.closest('#autoUpT')) { S.settings.autoUp = !S.settings.autoUp; A.play('click'); updateUp(); return; }
      const row = e.target.closest('.up[data-id]');
      if (!row || row.classList.contains('up-done') || row.classList.contains('up-soon')) return;
      buyUp(row.dataset.id);
    });
    $('page-spores').addEventListener('click', (e) => {
      if (e.target.closest('#spBtn')) { A.play('click'); confirmPrestige(); return; }
      const row = e.target.closest('.mut[data-id]');
      if (row) buyMut(row.dataset.id);
    });
    $('page-log').addEventListener('click', (e) => {
      const a = e.target.closest('[data-ach]');
      if (a) { A.play('click'); showAch(a.dataset.ach); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') U.handleBack();
    });
    U.setState(state);
  };

  U.setState = function (state) {
    S = state;
    lastVis = -1;
    seenVis = [];
    upSig = '';
    achSig = '';
    histSig = '';
    els.arkSig = '';
    els.spSig = '';
    els.mutSig = '';
    firstGenToast = false;
    if (R.getView() === 'planet' && (S.flags.maxEra || 0) < 3) R.setView('forest');
    refreshBuyAmt();
    setTab(tab === 'log' ? 'log' : 'grow');
    lastUpd = 0;
  };

  U.update = function (now) {
    if (!S) return;
    const pn = performance.now();
    if (pn - lastUpd < 100) return;
    lastUpd = pn;
    const d = S._d || E.derive(S, now);
    updateHeader(d);
    updateHud(now, d);
    tutorial();
    flushAch();
    detectNewGens();
    if (tab === 'grow') { updateGrow(now, d); updateArk(); }
    else if (tab === 'up') updateUp();
    else if (tab === 'spores') updateSpores();
    else if (tab === 'log' && pn - lastLog > 1000) { lastLog = pn; updateLog(); }
    updateBadges();
  };
})(typeof window !== 'undefined' ? window : globalThis);
