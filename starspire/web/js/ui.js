/* Звёздный шпиль — интерфейс: верхняя полоса, полосы прочности, панель улучшений, герои, кузня,
   бестиарий, окна (дары, конец забега, награда без игры, настройки), баннеры и подсказки. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const U = SS.util, D = SS.data, E = SS.engine, F = SS.art.fx, W = SS.art.world;
  const UI = SS.ui = {};
  const $ = (id) => document.getElementById(id);
  const G = () => SS.game;
  const snd = (n) => { if (SS.audio) SS.audio.play(n); };
  const num2 = (v) => v.toFixed(2).replace('.', ',');

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---------------------------------------------------------------------------
  // Значки: рисуются холстом один раз и ставятся фоном
  // ---------------------------------------------------------------------------
  const icoCache = {};
  function icoURL(name) {
    let u = icoCache[name];
    if (!u) u = icoCache[name] = F.iconCanvas(name, 48, 2).toDataURL();
    return u;
  }
  function fillIcons(box) {
    for (const i of box.querySelectorAll('i.ico[data-i]')) {
      if (i._f === i.dataset.i) continue;
      i.style.backgroundImage = 'url(' + icoURL(i.dataset.i) + ')';
      i._f = i.dataset.i;
    }
  }
  const ico = (n) => '<i class="ico" data-i="' + n + '"></i>';
  UI.icoURL = icoURL;

  // портреты (кэш)
  const portraits = {};
  function heroPic(id, size) {
    const key = 'h' + id + size;
    if (!portraits[key]) portraits[key] = SS.render.heroPortrait(id, size);
    return copyCanvas(portraits[key]);
  }
  function heroFace(id, size) {
    const key = 'f' + id + size;
    if (!portraits[key]) portraits[key] = SS.render.heroFace(id, size);
    return copyCanvas(portraits[key]);
  }
  function mobPic(kind, size, dark) {
    const key = 'm' + kind + size + (dark ? 'd' : '');
    if (!portraits[key]) portraits[key] = SS.render.mobPortrait(kind, size, dark);
    return copyCanvas(portraits[key]);
  }
  function copyCanvas(src) {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }
  UI.heroPic = heroPic;
  UI.mobPic = mobPic;

  function vibrate(ms) { if (SS.game && SS.game.vibrate) SS.game.vibrate(ms); }

  // ---------------------------------------------------------------------------
  // Инициализация
  // ---------------------------------------------------------------------------
  let H = {};
  let tab = 'tower', sub = 'atk', mult = 1;
  UI.init = function () {
    H = {
      wave: $('wave'), biome: $('biome'), gold: $('gold'), shards: $('shards'),
      hpbar: $('hpbar'), hpfill: $('hpbar').querySelector('.fill'), shield: $('hpbar').querySelector('.shield'), hptext: $('hptext'),
      bossbar: $('bossbar'), bossfill: $('bossbar').querySelector('.fill'), bossname: $('bossname'),
      speed: $('b-speed'), menu: $('b-menu'), meteor: $('b-meteor'), metcount: $('metcount'), metcv: $('b-meteor').querySelector('canvas'),
      hstrip: $('hstrip'), banner: $('banner'), toasts: $('toasts'), panel: $('panel'), hud: $('hud'),
      goldPill: $('h-gold'), shardPill: $('h-shards'), modal: $('modal'), mcard: $('mcard'), cv: $('cv'),
      mult: $('b-mult'), auto: $('b-auto'), dotHeroes: $('dot-heroes'), dotForge: $('dot-forge')
    };
    fillIcons(document);
    const meta = G().meta;

    // вкладки панели
    for (const b of document.querySelectorAll('#tabs [data-tab]')) {
      b.addEventListener('click', () => { openTab(b.dataset.tab, true); snd('tab'); });
    }
    $('b-collapse').addEventListener('click', () => { setPanel(H.panel.classList.contains('collapsed')); snd('tab'); });
    setPanel(meta.settings.panel !== false, true);

    for (const b of document.querySelectorAll('.subtabs [data-sub]')) {
      b.addEventListener('click', () => {
        sub = b.dataset.sub;
        for (const o of document.querySelectorAll('.subtabs [data-sub]')) o.classList.toggle('on', o === b);
        buildUpgrades();
        snd('tab');
      });
    }
    H.mult.addEventListener('click', () => {
      mult = mult === 1 ? 10 : mult === 10 ? 'max' : 1;
      H.mult.textContent = mult === 'max' ? 'МАКС' : '×' + mult;
      updateUpgrades(true);
      snd('tab');
    });
    H.auto.addEventListener('click', () => {
      const s = G().meta.settings;
      s.autoBuy = !s.autoBuy;
      H.auto.classList.toggle('on', s.autoBuy);
      snd('tab');
      G().dirty = true;
    });
    H.speed.addEventListener('click', () => {
      const m = G().meta, s = m.settings;
      const top = E.metaMods(m).speed3 ? 3 : 2;
      s.speed = s.speed >= top ? 1 : s.speed + 1;
      updateSpeed();
      snd('tab');
      G().dirty = true;
    });
    H.menu.addEventListener('click', () => { showSettings(); snd('tab'); });
    H.meteor.addEventListener('click', () => {
      if (!G().castMeteor()) { snd('deny'); hintMeteor(); }
    });
    H.modal.addEventListener('click', (e) => {
      if (e.target === H.modal && modal.closable) closeModal();
    });
    H.again = el('button', 'again hidden', ico('play') + 'Новый забег');
    H.hud.appendChild(H.again);
    fillIcons(H.again);
    H.again.addEventListener('click', () => { snd('tab'); G().newRun(); });
    UI.layout();
    UI.refreshAll();
  };

  function setPanel(open, silent) {
    H.panel.classList.toggle('collapsed', !open);
    $('b-collapse').setAttribute('aria-label', open ? 'Свернуть' : 'Развернуть');
    const m = G().meta;
    if (m.settings.panel !== open) { m.settings.panel = open; G().dirty = true; }
    if (!silent && G().onLayout) G().onLayout();
  }
  function openTab(t, expand) {
    tab = t;
    for (const b of document.querySelectorAll('#tabs [data-tab]')) b.classList.toggle('on', b.dataset.tab === t);
    for (const id of ['tower', 'heroes', 'forge', 'book']) $('p-' + id).classList.toggle('hidden', id !== t);
    if (expand && H.panel.classList.contains('collapsed')) setPanel(true);
    if (t === 'tower') buildUpgrades();
    else if (t === 'heroes') buildHeroes();
    else if (t === 'forge') buildForge();
    else if (t === 'book') buildBook();
  }
  UI.openTab = openTab;

  UI.refreshAll = function () {
    updateSpeed();
    const m = G().meta;
    H.auto.classList.toggle('hidden', !E.metaMods(m).auto);
    H.auto.classList.toggle('on', !!m.settings.autoBuy);
    buildHeroStrip(true);
    openTab(tab, false);
    updateDots();
    last = {};
  };

  function updateSpeed() {
    const m = G().meta, s = m.settings;
    const top = E.metaMods(m).speed3 ? 3 : 2;
    if (!(s.speed >= 1)) s.speed = 1;
    if (s.speed > top) s.speed = top;
    H.speed.textContent = '×' + s.speed;
    H.speed.classList.toggle('fast', s.speed > 1);
  }

  // координаты счётчика золота на холсте (для летящих монет)
  let goldAt = [40, 20], cvR = null;
  UI.layout = function () {
    if (!H.cv) return;
    cvR = H.cv.getBoundingClientRect();
    const r = H.goldPill.getBoundingClientRect();
    goldAt = [r.left + 18 - cvR.left, r.top + r.height / 2 - cvR.top];
  };
  UI.goldPos = () => goldAt;
  let bumpT = 0;
  UI.bumpGold = function () {
    const now = performance.now();
    if (now - bumpT < 120) return;
    bumpT = now;
    H.goldPill.classList.remove('bump');
    void H.goldPill.offsetWidth;
    H.goldPill.classList.add('bump');
    snd('coin');
  };
  function bumpShards() {
    H.shardPill.classList.remove('bump');
    void H.shardPill.offsetWidth;
    H.shardPill.classList.add('bump');
  }

  // ---------------------------------------------------------------------------
  // Улучшения за золото
  // ---------------------------------------------------------------------------
  let upRows = [];
  function buildUpgrades() {
    const list = $('l-up');
    list.innerHTML = '';
    upRows = [];
    for (const u of D.upgrades[sub]) {
      const row = el('div', 'up');
      row.innerHTML = '<div class="ic">' + ico(u.icon) + '</div><div class="tx"><div class="nm">' + u.name + ' <span class="lv"></span></div><div class="ds">' + u.desc + '</div><div class="vl"></div></div><button class="buy"></button>';
      list.appendChild(row);
      const r = { u, lv: row.querySelector('.lv'), vl: row.querySelector('.vl'), btn: row.querySelector('.buy'), key: '' };
      holdButton(r.btn, () => buyUp(u.id));
      upRows.push(r);
    }
    fillIcons(list);
    updateUpgrades(true);
  }
  function bulk(run, u) {
    const lv = run.lv[u.id] | 0;
    const cap = u.max ? u.max - lv : Infinity;
    if (cap <= 0) return { n: 0, cost: Infinity, max: true };
    const want = mult === 'max' ? Infinity : mult;
    let n = 0, cost = 0;
    while (n < cap && n < want && n < 500) {
      const c = Math.ceil(u.base * Math.pow(u.growth, lv + n));
      if (mult === 'max' && cost + c > run.gold) break;
      cost += c;
      n++;
    }
    if (n === 0) { n = 1; cost = Math.ceil(u.base * Math.pow(u.growth, lv)); }
    return { n, cost, max: false };
  }
  function buyUp(id) {
    const g = G(), run = g.run, meta = g.meta;
    if (!run || run.over) return false;
    const u = D.upgradeIndex[id];
    const b = bulk(run, u);
    if (b.max || b.cost > run.gold) return false;
    let k = 0;
    for (let i = 0; i < b.n; i++) { if (!E.buy(run, meta, id)) break; k++; }
    if (k) { snd('buy'); vibrate(6); updateUpgrades(true); g.dirty = true; }
    return k > 0;
  }
  function fmtVal(id, v) {
    switch (id) {
      case 'spd': return num2(v) + '/с';
      case 'critC': case 'multi': case 'armor': case 'interest': case 'thorns': return U.pct(v);
      case 'critD': case 'goldKill': case 'dust': return '×' + num2(v);
      case 'regen': return U.fmt(v) + '/с';
    }
    return U.fmt(v);
  }
  let upTick = 0;
  function updateUpgrades(force) {
    const g = G(), run = g.run, meta = g.meta;
    if (!run || tab !== 'tower') return;
    for (const r of upRows) {
      const u = r.u, lv = run.lv[u.id] | 0;
      const b = bulk(run, u);
      const ok = !run.over && b.cost <= run.gold;
      const key = lv + '|' + b.n + '|' + b.cost + '|' + ok;
      if (!force && key === r.key) continue;
      r.key = key;
      r.lv.textContent = 'ур. ' + lv + (u.max ? ' из ' + u.max : '');
      if (b.max) {
        r.btn.className = 'buy max';
        r.btn.disabled = true;
        r.btn.textContent = 'МАКС';
      } else {
        r.btn.className = 'buy';
        r.btn.disabled = !ok;
        r.btn.innerHTML = '<span class="cost">' + ico('coin') + U.fmt(b.cost) + '</span>' + (b.n > 1 ? '<small>×' + b.n + '</small>' : '');
        fillIcons(r.btn);
      }
      const v = E.upValue(run, meta, u.id);
      r.vl.innerHTML = fmtVal(u.id, v[0]) + (b.max ? '' : ' → <em>' + fmtVal(u.id, v[1]) + '</em>');
    }
  }

  // зажатая кнопка покупает раз за разом
  function holdButton(btn, fn) {
    let t = null, n = 0, held = false;
    const stop = () => { if (t) clearTimeout(t); t = null; };
    btn.addEventListener('pointerdown', () => {
      held = false;
      n = 0;
      stop();
      t = setTimeout(function rep() {
        held = true;
        n++;
        if (!fn()) { stop(); return; }
        t = setTimeout(rep, Math.max(45, 170 - n * 12));
      }, 420);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
    btn.addEventListener('click', () => {
      if (held) { held = false; return; }
      if (!fn()) snd('deny');
    });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------------------------------------------------------------------------
  // Герои
  // ---------------------------------------------------------------------------
  let heroRows = [];
  function buildHeroes() {
    const list = $('l-heroes');
    list.innerHTML = '';
    heroRows = [];
    for (const id of D.heroOrder) {
      const h = D.heroes[id];
      const row = el('div', 'hero');
      row.innerHTML = '<div class="pt"></div><div class="tx"><div class="nm">' + h.name + '</div><div class="tt">' + h.title + '</div><div class="ds">' + h.desc + '</div>' +
        '<div class="sk">' + h.skill.name + ' <span>· раз в ' + h.skill.cd + ' с: ' + h.skill.desc + '</span></div>' +
        '<div class="row"><span class="lv"></span><div class="grow"></div><button class="buy shard"></button></div></div>';
      row.querySelector('.pt').appendChild(heroPic(id, 140));
      list.appendChild(row);
      const r = { id, row, lv: row.querySelector('.lv'), btn: row.querySelector('.buy'), key: '' };
      r.btn.addEventListener('click', () => buyHero(id));
      heroRows.push(r);
    }
    updateHeroes(true);
  }
  function buyHero(id) {
    const g = G(), meta = g.meta, run = g.run;
    const was = E.heroLevel(meta, id);
    if (!E.heroBuy(meta, id)) { snd('deny'); return; }
    if (run && !run.over) E.syncHeroes(run, meta);
    snd(was ? 'buy' : 'unlock');
    vibrate(was ? 8 : 30);
    if (!was) toast(heroPic(id, 84), D.heroes[id].name + ' с тобой!', D.heroes[id].title + ' встаёт на защиту звезды');
    updateHeroes(true);
    buildHeroStrip(true);
    updateDots();
    g.save();
  }
  function updateHeroes(force) {
    if (tab !== 'heroes') return;
    const meta = G().meta;
    for (const r of heroRows) {
      const lv = E.heroLevel(meta, r.id), c = E.heroCost(meta, r.id), H0 = D.heroes[r.id];
      const ok = c <= meta.shards;
      const key = lv + '|' + c + '|' + ok;
      if (!force && key === r.key) continue;
      r.key = key;
      r.row.classList.toggle('locked', !lv);
      if (lv) {
        const now = H0.pct * E.heroMult(lv), next = H0.pct * E.heroMult(lv + 1);
        r.lv.innerHTML = '<b>ур. ' + lv + '</b> · удар ' + U.pct(now) + ' → <em class="nx">' + U.pct(next) + '</em>';
      } else r.lv.innerHTML = '<span class="muted">Удар: ' + U.pct(H0.pct) + ' силы башни</span>';
      r.btn.disabled = !ok;
      r.btn.innerHTML = '<span class="cost">' + ico('shard') + U.fmt(c) + '</span><small>' + (lv ? 'улучшить' : 'открыть') + '</small>';
      fillIcons(r.btn);
    }
  }

  // полоса героев на поле
  let stripKey = '', chips = [];
  function buildHeroStrip(force) {
    const run = G().run;
    if (!run) return;
    const key = run.heroes.map((h) => h.id).join(',');
    if (!force && key === stripKey) return;
    stripKey = key;
    H.hstrip.innerHTML = '';
    chips = [];
    for (const h of run.heroes) {
      const c = el('div', 'hchip');
      c.appendChild(heroFace(h.id, 84));
      const cd = el('div', 'cd');
      c.appendChild(cd);
      H.hstrip.appendChild(c);
      chips.push({ h, c, cd, deg: -1, ready: null });
    }
  }
  function updateHeroStrip() {
    const run = G().run;
    buildHeroStrip(false);
    for (const ch of chips) {
      const h = run.heroes.find((x) => x.id === ch.h.id) || ch.h;
      const full = D.heroes[h.id].skill.cd * Math.max(0.35, run.mod.cd);
      const f = U.clamp(h.cdT / full, 0, 1);
      const deg = Math.round(f * 72) * 5;
      if (deg !== ch.deg) {
        ch.deg = deg;
        ch.cd.style.background = deg > 0 ? 'conic-gradient(rgba(8,18,18,.62) ' + deg + 'deg, rgba(0,0,0,0) 0)' : 'none';
      }
      const ready = f < 0.05;
      if (ready !== ch.ready) { ch.ready = ready; ch.c.classList.toggle('ready', ready); }
      if (h.cast > 0.9 && !ch.flash) { ch.flash = true; ch.c.classList.remove('cast'); void ch.c.offsetWidth; ch.c.classList.add('cast'); }
      else if (h.cast <= 0.9) ch.flash = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Кузня
  // ---------------------------------------------------------------------------
  function forgeEffect(f, lv) {
    switch (f.id) {
      case 'power': return '+' + U.pct(Math.pow(1.08, lv) - 1) + ' урона';
      case 'walls': return '+' + U.pct(Math.pow(1.1, lv) - 1) + ' прочности';
      case 'gold': return '+' + U.pct(0.12 * lv) + ' золота';
      case 'start': return U.fmt(lv ? Math.round(25 * (Math.pow(1.55, lv) - 1)) : 0) + ' золота';
      case 'shards': return '+' + U.pct(0.1 * lv) + ' осколков';
      case 'meteor': return '+' + U.pct(0.25 * lv) + ' урона';
      case 'heroes': return '+' + U.pct(Math.pow(1.1, lv) - 1) + ' героям';
      case 'reroll': return lv + ' ' + U.plural(lv, ['замена', 'замены', 'замен']);
      case 'luck': return 'удача ' + lv;
      case 'skip': return lv ? 'до ' + (1 + 5 * lv) + ' волны' : 'с 1 волны';
      case 'offline': return (8 + 2 * lv) + ' ч';
      case 'auto': case 'speed3': return lv ? 'открыто' : 'закрыто';
    }
    return '';
  }
  let forgeRows = [];
  function buildForge() {
    const list = $('l-forge');
    list.innerHTML = '';
    forgeRows = [];
    for (const f of D.forge) {
      const row = el('div', 'up');
      row.innerHTML = '<div class="ic">' + ico(f.icon) + '</div><div class="tx"><div class="nm">' + f.name + ' <span class="lv"></span></div><div class="ds">' + f.desc + '</div><div class="vl"></div></div><button class="buy shard"></button>';
      list.appendChild(row);
      const r = { f, lv: row.querySelector('.lv'), vl: row.querySelector('.vl'), btn: row.querySelector('.buy'), key: '' };
      r.btn.addEventListener('click', () => buyForge(f.id));
      forgeRows.push(r);
    }
    fillIcons(list);
    updateForge(true);
  }
  function buyForge(id) {
    const g = G(), meta = g.meta, run = g.run;
    if (!E.forgeBuy(meta, id)) { snd('deny'); return; }
    if (run && !run.over) {
      E.recalc(run, meta);
      if (id === 'reroll') run.rerolls++;
    }
    snd('forge');
    vibrate(12);
    if (id === 'auto') { H.auto.classList.remove('hidden'); toast(ico('auto'), 'Автоулучшение открыто', 'Кнопка «Авто» во вкладке «Башня»'); }
    if (id === 'speed3') toast(ico('hourglass'), 'Скорость ×3 открыта', 'Нажимай на кнопку скорости вверху');
    updateForge(true);
    updateDots();
    g.save();
  }
  let forgeHeadKey = '';
  function updateForge(force) {
    if (tab !== 'forge') return;
    const g = G(), meta = g.meta, run = g.run;
    const hk = Math.floor(meta.shards) + '|' + (run && run.over);
    if (force || hk !== forgeHeadKey) {
      forgeHeadKey = hk;
      const head = $('forge-head');
      head.innerHTML = ico('shard') + '<b>' + U.fmt(meta.shards) + '</b><span class="grow">осколков · кузня усиливает навсегда</span>' +
        (run && run.over ? '<button class="chip on" id="f-new">' + ico('play') + 'Новый забег</button>' : '');
      fillIcons(head);
      const nb = $('f-new');
      if (nb) nb.addEventListener('click', () => { g.newRun(); openTab('tower', true); });
    }
    for (const r of forgeRows) {
      const lv = E.forgeLevel(meta, r.f.id), c = E.forgeCost(meta, r.f.id);
      const mx = !isFinite(c);
      const ok = !mx && c <= meta.shards;
      const key = lv + '|' + c + '|' + ok;
      if (!force && key === r.key) continue;
      r.key = key;
      r.lv.textContent = 'ур. ' + lv + (r.f.max ? ' из ' + r.f.max : '');
      r.vl.innerHTML = forgeEffect(r.f, lv) + (mx ? '' : ' → <em>' + forgeEffect(r.f, lv + 1) + '</em>');
      if (mx) { r.btn.className = 'buy max'; r.btn.disabled = true; r.btn.textContent = 'МАКС'; }
      else {
        r.btn.className = 'buy shard';
        r.btn.disabled = !ok;
        r.btn.innerHTML = '<span class="cost">' + ico('shard') + U.fmt(c) + '</span>';
        fillIcons(r.btn);
      }
    }
  }

  function updateDots() {
    const meta = G().meta;
    let h = false, f = false;
    for (const id of D.heroOrder) if (E.heroCost(meta, id) <= meta.shards) { h = true; break; }
    for (const x of D.forge) { const c = E.forgeCost(meta, x.id); if (isFinite(c) && c <= meta.shards) { f = true; break; } }
    H.dotHeroes.classList.toggle('hidden', !h || tab === 'heroes');
    H.dotForge.classList.toggle('hidden', !f || tab === 'forge');
  }

  // ---------------------------------------------------------------------------
  // Бестиарий
  // ---------------------------------------------------------------------------
  let bookKey = '';
  function buildBook(force) {
    const meta = G().meta;
    const key = JSON.stringify(meta.kills) + Object.keys(meta.seen).length;
    if (!force && key === bookKey && $('l-book').children.length) return;
    bookKey = key;
    const box = $('l-book');
    box.innerHTML = '';
    const add = (title, kinds, boss) => {
      const known = kinds.filter((k) => meta.seen[k] || meta.kills[k]).length;
      box.appendChild(el('h3', null, title + ' · ' + known + ' из ' + kinds.length));
      for (const kd of kinds) {
        const seen = !!(meta.seen[kd] || meta.kills[kd]);
        const def = boss ? D.bosses[kd] : D.enemies[kd];
        const c = el('button', 'beast' + (boss ? ' boss' : '') + (seen ? '' : ' unknown'));
        c.appendChild(mobPic(kd, 144, !seen));
        c.insertAdjacentHTML('beforeend', '<b>' + (seen ? def.name : '???') + '</b><small>' + (seen ? 'побеждено: ' + U.fmt(meta.kills[kd] | 0) : 'ещё не встречен') + '</small>');
        c.addEventListener('click', () => { if (seen) showBeast(kd, boss); else snd('deny'); });
        box.appendChild(c);
      }
    };
    add('Чудища Разлома', Object.keys(D.enemies), false);
    add('Боссы', Object.keys(D.bosses), true);
  }
  function traits(def) {
    const t = [];
    if (def.fly) t.push('летает');
    if (def.armor) t.push('броня ' + U.pct(def.armor));
    if (def.dodge) t.push('уклоняется от ' + U.pct(def.dodge) + ' выстрелов');
    if (def.ranged) t.push('бьёт издалека');
    if (def.heal) t.push('лечит соседей');
    if (def.split) t.push('делится надвое');
    if (def.summon) t.push('зовёт подмогу: ' + D.enemies[def.summon.kind].name.toLowerCase());
    if (def.regen) t.push('быстро лечится');
    if (def.splitAt) t.push('рожает слизней');
    return t;
  }
  function showBeast(kd, boss) {
    const meta = G().meta;
    const def = boss ? D.bosses[kd] : D.enemies[kd];
    const tr = traits(def);
    let html = '<div class="beast-big"></div><h2>' + def.name + '</h2><div class="sub">' + (boss ? 'Босс Разлома' : 'Чудище Разлома') + '</div>' +
      '<p class="lore">' + def.desc + '</p>' + (tr.length ? '<div class="traits">' + tr.map((x) => '<span>' + x + '</span>').join('') + '</div>' : '') +
      '<div class="stats">' + stat('Прочность', U.fmt(def.hp * (boss ? 9 : 1)) + '<small> × волна</small>') + stat('Удар', U.fmt(def.dmg) + '<small> × волна</small>') +
      stat('Скорость', speedWord(def.spd)) + stat('Побеждено', U.fmt(meta.kills[kd] | 0)) + '</div>' +
      '<div class="btns"><button class="btn alt" data-close>Закрыть</button></div>';
    openModal('beast', html, { closable: true, pause: true });
    H.mcard.querySelector('.beast-big').appendChild(mobPic(kd, 280, false));
  }
  function speedWord(s) { return s >= 34 ? 'очень быстрый' : s >= 24 ? 'быстрый' : s >= 15 ? 'средний' : 'медленный'; }
  const stat = (label, v) => '<div class="stat"><small>' + label + '</small><b>' + v + '</b></div>';

  // ---------------------------------------------------------------------------
  // Окна
  // ---------------------------------------------------------------------------
  const modal = { kind: null, closable: false, pause: false, onClose: null };
  function openModal(kind, html, o) {
    o = o || {};
    H.mcard.innerHTML = html;
    H.mcard.className = 'mcard ' + (o.cls || '');
    fillIcons(H.mcard);
    H.modal.classList.remove('hidden');
    modal.kind = kind;
    modal.closable = !!o.closable;
    modal.pause = !!o.pause;
    modal.onClose = o.onClose || null;
    for (const b of H.mcard.querySelectorAll('[data-close]')) b.addEventListener('click', () => { snd('tab'); closeModal(); });
  }
  function closeModal() {
    if (!modal.kind) return;
    const cb = modal.onClose;
    H.modal.classList.add('hidden');
    H.mcard.innerHTML = '';
    modal.kind = null;
    modal.closable = false;
    modal.pause = false;
    modal.onClose = null;
    overT = 0;
    if (cb) cb();
  }
  UI.closeModal = closeModal;
  UI.modalKind = () => modal.kind;
  UI.paused = () => !!(modal.kind && modal.pause);

  // дары звезды
  function showPerks() {
    const g = G(), run = g.run, meta = g.meta;
    if (!run || run.phase !== 'perk' || !run.offer) return;
    let html = '<h2>Дар звезды</h2><div class="sub">Волна ' + run.wave + ' пройдена. Выбери один дар до конца забега</div><div class="perks">';
    run.offer.forEach((id, i) => {
      const p = D.perkIndex[id], r = D.rarity[p.r];
      const have = run.perks[id] | 0;
      html += '<button class="perk r' + p.r + '" data-k="' + i + '" style="--rc:' + r.color + '"><div class="ic">' + ico(p.icon) + '</div><div><small>' + r.name + (have ? ' · уже есть: ' + have : '') + '</small><b>' + p.name + '</b><span>' + p.desc + '</span></div></button>';
    });
    html += '</div><div class="rer">' +
      '<button class="chip" id="m-reroll"' + (run.rerolls > 0 ? '' : ' disabled') + '>' + ico('rewind') + 'Заменить · ' + run.rerolls + '</button>' +
      '<button class="chip' + (meta.settings.autoPerk ? ' on' : '') + '" id="m-autoperk">' + ico('auto') + 'Выбирать самому звезде</button></div>';
    openModal('perk', html, { cls: 'perk-card' });
    for (const b of H.mcard.querySelectorAll('.perk')) {
      b.addEventListener('click', () => {
        if (E.pickPerk(run, meta, +b.dataset.k)) { closeModal(); g.dirty = true; }
      });
    }
    $('m-reroll').addEventListener('click', () => {
      if (E.reroll(run, meta)) { snd('reroll'); showPerks(); } else snd('deny');
    });
    $('m-autoperk').addEventListener('click', (e) => {
      meta.settings.autoPerk = !meta.settings.autoPerk;
      e.currentTarget.classList.toggle('on', meta.settings.autoPerk);
      snd('tab');
      if (meta.settings.autoPerk) { const i = E.autoPerk(run); if (E.pickPerk(run, meta, i)) closeModal(); }
      g.dirty = true;
    });
  }
  UI.showPerks = showPerks;

  // конец забега
  let overT = 0;
  function showOver(res) {
    const g = G(), meta = g.meta;
    let html = '<h2>Барьер рухнул</h2><div class="sub">' + (res.best ? '<b class="rec">Новый рекорд!</b> ' : '') + 'Звезда успела укрыться, а свет её осколков остался с тобой</div>' +
      '<div class="reward">' + ico('shard') + '+' + U.fmt(res.shards) + '</div>' +
      '<div class="stats">' + stat('Волна', res.wave) + stat('Рекорд', meta.best) + stat('Побеждено', U.fmt(res.kills)) + stat('Боссов', res.bosses) + stat('Золота собрано', U.fmt(res.gold)) + stat('Время', U.time(res.time)) + '</div>' +
      '<div class="tip">' + overTip(meta) + '</div>' +
      '<div class="btns"><button class="btn alt" id="m-forge">' + ico('anvil') + 'Кузня</button><button class="btn" id="m-again">' + ico('play') + 'В бой!</button></div>' +
      '<div class="note" id="m-count"></div>';
    openModal('over', html, { cls: 'over-card' });
    overShown = true;
    $('m-again').addEventListener('click', () => { closeModal(); g.newRun(); });
    $('m-forge').addEventListener('click', () => { closeModal(); openTab('forge', true); });
    overT = meta.settings.autoRestart && meta.runs > 1 ? 9.99 : 0;
    const cn = $('m-count');
    if (overT) cn.innerHTML = '';
  }
  function overTip(meta) {
    const canHero = D.heroOrder.find((id) => !E.heroLevel(meta, id) && E.heroCost(meta, id) <= meta.shards);
    if (canHero) return 'Хватает осколков, чтобы позвать героя: ' + D.heroes[canHero].name + '. Загляни во вкладку «Герои».';
    if (D.forge.some((f) => isFinite(E.forgeCost(meta, f.id)) && E.forgeCost(meta, f.id) <= meta.shards)) return 'Потрать осколки в кузне: улучшения там остаются навсегда.';
    return 'С каждым забегом башня и герои становятся сильнее.';
  }

  // награда за время без игры
  UI.showOffline = function (off, onTake) {
    const html = '<h2>С возвращением!</h2><div class="sub">Тебя не было ' + U.time(off.hours * 3600) + '. Всё это время звезда копила свет</div>' +
      '<div class="reward">' + ico('shard') + '+' + U.fmt(off.shards) + '</div>' +
      (off.capped ? '<div class="note">Копилка полна: больше ' + off.cap + ' ч не копится. «Звёздный сон» в кузне делает её больше.</div>' : '<div class="note">Копилка растёт от лучшего забега: чем дальше заходишь, тем больше света.</div>') +
      '<div class="btns"><button class="btn" id="m-take">' + ico('gift') + 'Забрать</button></div>';
    openModal('offline', html, { pause: true });
    $('m-take').addEventListener('click', () => {
      onTake();
      snd('shards');
      bumpShards();
      closeModal();
    });
  };

  // настройки
  function showSettings() {
    const g = G(), meta = g.meta, s = meta.settings, run = g.run;
    const row = (key, icon, label) => '<div class="setrow">' + ico(icon) + '<span>' + label + '</span><button class="sw' + (s[key] ? ' on' : '') + '" data-k="' + key + '" aria-label="' + label + '"></button></div>';
    const html = '<h2>Меню</h2>' +
      row('sound', 'sound', 'Звуки') + row('music', 'music', 'Музыка') + row('vibro', 'vibro', 'Вибрация') + row('numbers', 'eye', 'Числа урона') +
      row('autoPerk', 'auto', 'Дары выбирает звезда') + row('autoRestart', 'rewind', 'Новый забег сам') +
      '<div class="stats">' + stat('Рекорд', meta.best + ' ' + U.plural(meta.best, ['волна', 'волны', 'волн'])) + stat('Забегов', meta.runs) +
      stat('Побеждено', U.fmt(meta.stats.kills)) + stat('Боссов', U.fmt(meta.stats.bosses)) + stat('Осколков всего', U.fmt(meta.totalShards)) + stat('В бою', U.time(meta.stats.time + (run ? run.t : 0))) + '</div>' +
      '<div class="btns"><button class="btn alt" id="m-help">' + ico('book') + 'Как играть</button><button class="btn alt" id="m-surr"' + (run && !run.over ? '' : ' disabled') + '>' + ico('skull') + 'Сдаться</button></div>' +
      '<div class="btns"><button class="btn alt danger" id="m-reset">Сбросить всё</button><button class="btn" data-close>Играть</button></div>' +
      '<div class="note">Игра сохраняется сама. Звёздный шпиль, версия 1.0</div>';
    openModal('settings', html, { closable: true, pause: true });
    for (const b of H.mcard.querySelectorAll('.sw')) {
      b.addEventListener('click', () => {
        const k = b.dataset.k;
        s[k] = !s[k];
        b.classList.toggle('on', s[k]);
        if (SS.audio) SS.audio.apply(s);
        if (k === 'vibro' && s[k]) vibrate(25);
        snd('tab');
        g.dirty = true;
      });
    }
    $('m-help').addEventListener('click', showHelp);
    $('m-surr').addEventListener('click', () => confirmBox('Сдаться?', 'Забег закончится сейчас. Осколки за пройденные волны ты получишь.', 'Сдаться', () => { closeModal(); E.surrender(g.run, meta); }));
    $('m-reset').addEventListener('click', () => confirmBox('Сбросить всё?', 'Осколки, кузня, герои, бестиарий и рекорды пропадут навсегда.', 'Сбросить', () => {
      confirmBox('Точно сбросить?', 'Это нельзя отменить.', 'Да, начать заново', () => { closeModal(); g.reset(); });
    }));
  }
  function confirmBox(title, text, yes, fn) {
    const html = '<h2>' + title + '</h2><div class="sub">' + text + '</div><div class="btns"><button class="btn alt" data-close>Отмена</button><button class="btn danger-btn" id="m-yes">' + yes + '</button></div>';
    openModal('confirm', html, { closable: true, pause: true });
    $('m-yes').addEventListener('click', fn);
  }
  function showHelp() {
    const li = (i, t) => '<li>' + ico(i) + '<span>' + t + '</span></li>';
    const html = '<h2>Как играть</h2><ul class="help">' +
      li('portal', 'Звезда упала на шпиль, и твари Разлома идут за ней. Башня и герои бьют их сами.') +
      li('coin', 'За каждого врага капает золото. Трать его во вкладке «Башня»: эти улучшения действуют до конца забега.') +
      li('gift', 'Каждые 5 волн звезда предлагает дар: выбери один из трёх. Редкие дары сильнее.') +
      li('crown', 'Каждую 10-ю волну приходит босс, а за ним начинается новый край.') +
      li('meteor', 'Нажми на поле, и туда упадёт метеор. Заряды копятся сами.') +
      li('shard', 'Когда барьер рухнет, забег кончится, а ты получишь звёздные осколки. Зови на них героев и улучшай кузню: это навсегда.') +
      li('hourglass', 'Пока тебя нет, звезда копит осколки. Чем лучше рекорд, тем больше копилка.') +
      '</ul><div class="btns"><button class="btn" data-close>Понятно</button></div>';
    openModal('help', html, { closable: true, pause: true });
  }
  UI.showHelp = showHelp;

  // ---------------------------------------------------------------------------
  // Баннеры, всплывашки, подсказки
  // ---------------------------------------------------------------------------
  let bannerT = null;
  function banner(title, subText, cls, ms) {
    H.banner.className = 'banner ' + (cls || '');
    H.banner.innerHTML = '<h2>' + title + '</h2>' + (subText ? '<p>' + subText + '</p>' : '');
    void H.banner.offsetWidth;
    H.banner.classList.add('show');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => H.banner.classList.remove('show'), ms || 1600);
  }
  function toast(pic, title, text, ms) {
    const t = el('div', 'toast');
    if (typeof pic === 'string') t.insertAdjacentHTML('beforeend', pic);
    else if (pic) t.appendChild(pic);
    t.insertAdjacentHTML('beforeend', '<div><b>' + title + '</b>' + (text ? '<small>' + text + '</small>' : '') + '</div>');
    fillIcons(t);
    H.toasts.appendChild(t);
    while (H.toasts.children.length > 2) H.toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms || 2800);
  }
  UI.toast = toast;
  let metHintT = 0;
  function hintMeteor() {
    const now = performance.now();
    if (now - metHintT < 2500) return;
    metHintT = now;
    const run = G().run;
    if (run.over) return;
    if (run.meteor.charges >= 1) toast(ico('meteor'), 'Метеор ждёт врагов', 'Бросай его, когда на поле есть твари Разлома');
    else toast(ico('meteor'), 'Метеор заряжается', 'Новый заряд через ' + Math.ceil((25 - run.meteor.t) / run.st.metRate) + ' с');
  }
  UI.hintMeteor = hintMeteor;
  function goldFloat(v) {
    const r = H.goldPill.getBoundingClientRect(), hr = H.hud.getBoundingClientRect();
    const f = el('div', 'gfloat', '+' + U.fmt(v));
    f.style.left = (r.left - hr.left + 8) + 'px';
    f.style.top = (r.bottom - hr.top + 2) + 'px';
    H.hud.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }

  const TIPS = [
    ['meteor', 'Нажми на поле', 'Туда упадёт метеор и раскидает врагов'],
    ['dmg', 'Сила луча прежде всего', 'Урон башни — самое важное улучшение'],
    ['gift', 'Дары звезды', 'Каждые 5 волн выбирай один из трёх даров'],
    ['shard', 'Осколки не пропадают', 'После забега трать их на героев и кузню'],
    ['interest', 'Проценты', 'Копи золото: после волны капает прибавка'],
    ['crown', 'Боссы', 'Каждая 10-я волна — босс. Береги метеоры для него'],
    ['book', 'Бестиарий', 'Первая победа над чудищем даёт осколки'],
    ['hourglass', 'Звезда копит свет', 'Даже без тебя: загляни через пару часов']
  ];
  UI.onRunStart = function () {
    const meta = G().meta;
    overShown = false;
    stripKey = '';
    buildHeroStrip(true);
    UI.refreshAll();
    if (meta.runs < 12) {
      const tp = TIPS[meta.tip % TIPS.length];
      meta.tip++;
      setTimeout(() => toast(ico(tp[0]), tp[1], tp[2], 4200), 1800);
    }
  };

  // ---------------------------------------------------------------------------
  // События движка
  // ---------------------------------------------------------------------------
  function biomeName(w) { const b = W.biomes[E.biomeId(Math.max(1, w))]; return b ? b.name : ''; }
  UI.onEvent = function (ev) {
    const g = G(), run = g.run, meta = g.meta;
    switch (ev.t) {
      case 'wave':
        if (ev.boss) {
          const bk = D.biomes[E.biomeIndex(ev.wave)].boss || D.bossCycle[(ev.wave / 10 - 1) % D.bossCycle.length];
          banner('Волна ' + ev.wave, 'Идёт босс: ' + D.bosses[bk].name, 'boss', 2400);
        } else if (ev.newBiome) banner(biomeName(ev.wave), 'Волна ' + ev.wave, 'biome', 2200);
        else banner('Волна ' + ev.wave, '', 'small', 1100);
        break;
      case 'waveEnd':
        goldFloat(ev.gold);
        break;
      case 'offer':
        if (!meta.settings.autoPerk) setTimeout(() => { if (g.run === run && run.phase === 'perk' && !modal.kind) showPerks(); }, 500);
        break;
      case 'perk': {
        const p = D.perkIndex[ev.id];
        if (modal.kind === 'perk') closeModal();
        toast(ico(p.icon), 'Дар: ' + p.name, p.desc);
        break;
      }
      case 'newEnemy': {
        const d = D.enemies[ev.kind] || D.bosses[ev.kind];
        if (d) toast(mobPic(ev.kind, 80, false), 'Новый враг: ' + d.name, d.desc.split('. ')[0].replace(/\.$/, ''), 3600);
        if (tab === 'book') buildBook();
        break;
      }
      case 'firstKill': {
        const d = D.enemies[ev.kind] || D.bosses[ev.kind];
        if (d) toast(mobPic(ev.kind, 80, false), 'Первая победа: ' + d.name, '+' + ev.shards + ' ' + U.plural(ev.shards, ['осколок', 'осколка', 'осколков']) + ' в копилку');
        bumpShards();
        updateDots();
        break;
      }
      case 'tier':
        banner('Башня растёт!', D.tierNames[ev.tier - 1] + ' башня', 'tier', 2000);
        break;
      case 'heroJoin':
        buildHeroStrip(true);
        break;
      case 'revive':
        banner('Перо феникса!', 'Башня возродилась', 'tier', 2000);
        break;
      case 'boss':
        break;
      case 'over':
        setTimeout(() => { if (g.run === run) showOver(ev.res); }, 1300);
        break;
    }
  };

  // ---------------------------------------------------------------------------
  // Каждый кадр
  // ---------------------------------------------------------------------------
  let last = {};
  function setText(node, key, v) { if (last[key] !== v) { last[key] = v; node.textContent = v; } }
  let slow = 0, slow2 = 0, metKey = '', perkWait = 0, overShown = false;
  UI.tick = function (dt) {
    const g = G(), run = g.run, meta = g.meta;
    if (!run) return;
    const w = Math.max(1, run.wave || run.startWave);
    setText(H.wave, 'w', 'Волна ' + w);
    setText(H.biome, 'b', E.isBossWave(w) && run.phase === 'fight' ? 'битва с боссом' : biomeName(w));
    setText(H.gold, 'g', U.fmt(run.gold));
    setText(H.shards, 's', U.fmt(meta.shards));
    const p = U.clamp(run.hp / run.maxHp, 0, 1);
    const pw = (p * 100).toFixed(1) + '%';
    if (last.hp !== pw) {
      last.hp = pw;
      H.hpfill.style.width = pw;
      H.hpbar.classList.toggle('mid', p < 0.5 && p >= 0.25);
      H.hpbar.classList.toggle('low', p < 0.25);
    }
    const sw = (U.clamp(run.shield / run.maxHp, 0, 1) * 100).toFixed(1) + '%';
    if (last.sh !== sw) { last.sh = sw; H.shield.style.width = sw; }
    setText(H.hptext, 'ht', U.fmt(Math.max(0, run.hp)) + ' / ' + U.fmt(run.maxHp));
    // босс
    const b = run.bossAlive && !run.bossAlive.dead ? run.bossAlive : null;
    if (!!b !== last.boss) { last.boss = !!b; H.bossbar.classList.toggle('hidden', !b); }
    if (b) {
      setText(H.bossname, 'bn', D.bosses[b.kind].name + ' · ' + U.fmt(b.hp));
      const bw = (U.clamp(b.hp / b.maxHp, 0, 1) * 100).toFixed(1) + '%';
      if (last.bw !== bw) { last.bw = bw; H.bossfill.style.width = bw; }
    }
    // метеор
    const ch = run.meteor.charges, mx = run.st.metMax;
    const prog = ch >= mx ? 1 : run.meteor.t / 25;
    const mk = ch + '|' + Math.round(prog * 60);
    if (mk !== metKey) {
      metKey = mk;
      H.metcount.textContent = ch;
      H.meteor.classList.toggle('empty', ch < 1);
      drawMeteorRing(prog, ch >= mx);
    }
    updateHeroStrip();
    // забег окончен, окно закрыто: кнопка нового забега на поле
    const showAgain = run.over && !modal.kind && run.result && (run.t > 0) && overShown;
    if (showAgain !== last.again) { last.again = showAgain; H.again.classList.toggle('hidden', !showAgain); }
    // дар ждёт выбора, а окно не открыто (например, закрылось другое окно)
    if (run.phase === 'perk' && run.offer && !modal.kind && !meta.settings.autoPerk) {
      perkWait += dt;
      if (perkWait > 0.8) { perkWait = 0; showPerks(); }
    } else perkWait = 0;
    // окно конца забега: обратный отсчёт
    if (modal.kind === 'over' && overT > 0) {
      overT -= dt;
      const cn = $('m-count');
      if (cn) {
        const sec = Math.max(0, Math.ceil(overT));
        if (cn._s !== sec) { cn._s = sec; cn.innerHTML = 'Новый забег через ' + sec + ' с · <a href="#" id="m-stop">остаться</a>'; const a = $('m-stop'); if (a) a.addEventListener('click', (e) => { e.preventDefault(); overT = 0; cn.textContent = ''; }); }
      }
      if (overT <= 0) { closeModal(); g.newRun(); }
    }
    // списки обновляются реже
    slow += dt;
    if (slow > 0.2) {
      slow = 0;
      slow2++;
      const force = slow2 % 5 === 0;
      if (tab === 'tower') updateUpgrades(force);
      else if (tab === 'heroes') updateHeroes(force);
      else if (tab === 'forge') updateForge(force);
      if (slow2 % 3 === 0) updateDots();
      if (slow2 % 10 === 0) UI.layout();
    }
  };
  function drawMeteorRing(p, full) {
    const c = H.metcv, g = c.getContext('2d');
    const s = c.width;
    g.clearRect(0, 0, s, s);
    g.lineWidth = s * 0.07;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = full ? '#ffcf5a' : '#ff9a4a';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * U.clamp(p, 0, 1));
    g.stroke();
  }

  // «Назад» на Android: закрыть окно или свернуть панель
  UI.handleBack = function () {
    if (modal.kind) {
      if (modal.closable) closeModal();
      return true;
    }
    if (!H.panel.classList.contains('collapsed') && window.matchMedia('(max-aspect-ratio: 11/10)').matches) { setPanel(false); return true; }
    return false;
  };
})(typeof window !== 'undefined' ? window : globalThis);
