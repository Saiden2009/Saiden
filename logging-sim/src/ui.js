import { UPGRADES, AXE, CARRY, RUN, TRUCK, WOODS, ITEMS, PRESTIGE } from './config.js';
import { state, lvl, bonus, priceMult, itemValue, resetAll, startNewShift } from './state.js';
import { fmtMoney } from './math.js';
import { settings, saveSettings, RES_OPTIONS, SHADOW_OPTIONS, DIST_OPTIONS, pixelRatio } from './settings.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(game) {
    this.game = game;
    this.shopOpen = false;
    this.prestigeOpen = false;
    this.el = {
      money: $('money'), prestige: $('prestige'), inv: $('inv'), axeName: $('axeName'), axeFill: $('axeFill'),
      combo: $('combo'), crosshair: $('crosshair'), prompt: $('prompt'), promptSub: $('promptSub'),
      progress: $('progress'), vehicle: $('vehicle'), toasts: $('toasts'), popups: $('popups'),
      menu: $('menu'), shop: $('shop'), shopList: $('shopList'), shopMoney: $('shopMoney'),
      priceList: $('priceList'), prestigeBox: $('prestigeBox'), prestigeModal: $('prestigeModal'),
      bonusList: $('bonusList'), stats: $('stats'),
    };
    $('playBtn').onclick = () => {
      game.sfx.init();
      game.input.lock();
    };
    // confirm() блокируется в песочнице iframe — подтверждение повторным нажатием
    $('resetBtn').onclick = (e) => {
      const b = e.currentTarget;
      if (b.dataset.armed) return resetAll();
      b.dataset.armed = '1';
      b.textContent = 'Точно сбросить? Нажмите ещё раз';
      setTimeout(() => {
        delete b.dataset.armed;
        b.textContent = 'Сбросить прогресс';
      }, 3000);
    };
    $('fsBtn').onclick = () => this.toggleFullscreen();
    this._initSettings();
    if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) {
      $('touchNote').classList.remove('hidden');
    }
    $('shopClose').onclick = () => this.closeShop();
    $('prestigeCancel').onclick = () => {
      this.prestigeOpen = false;
      this.el.prestigeModal.classList.add('hidden');
      this.openShop();
    };
    this.el.shopList.addEventListener('click', (e) => {
      const id = e.target?.dataset?.buy;
      if (id) {
        game.buy(id);
        this.renderShop();
      }
    });
    // Клавиши, которые должны сработать прямо в обработчике (Pointer Lock требует жеста пользователя)
    game.input.onKey = (e) => {
      if (e.code === 'KeyM') {
        game.sfx.init();
        if (this.prestigeOpen) return true;
        this.shopOpen ? this.closeShop() : this.openShop();
        return true;
      }
      if (e.code === 'Escape' && this.shopOpen) {
        this.closeShop(false);
        return true;
      }
      if (e.code === 'KeyF') {
        this.toggleFullscreen();
        return true;
      }
      if (e.code === 'Tab') {
        game.input.unlock();
        return true;
      }
      return false;
    };
    this.lastLocked = null;
  }

  toggleFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      const p = el.requestFullscreen?.({ navigationUI: 'hide' });
      // после входа в полноэкранный режим снова захватываем мышь, если игра шла
      p?.then(() => this.game.ui.modalOpen() || this.game.input.lock()).catch(() => this.toast('Браузер не разрешил полноэкранный режим — нажмите F11', 'warn'));
    }
  }

  _initSettings() {
    const g = this.game;
    const fill = (sel, opts, val) => {
      sel.innerHTML = opts.map((o) => `<option value="${o.id}">${o.name}</option>`).join('');
      sel.value = val;
    };
    const res = $('optRes'), sh = $('optShadows'), dist = $('optDist'), fov = $('optFov'), sens = $('optSens'), ui = $('optUi');
    fill(res, RES_OPTIONS, settings.res);
    fill(sh, SHADOW_OPTIONS, settings.shadows);
    fill(dist, DIST_OPTIONS, settings.dist);
    fov.value = settings.fov;
    sens.value = settings.sens;
    ui.value = settings.ui;
    const info = () => {
      $('fovVal').textContent = settings.fov + '°';
      $('sensVal').textContent = '×' + (+settings.sens).toFixed(2);
      const pr = pixelRatio();
      $('gfxInfo').textContent = `Окно ${innerWidth}×${innerHeight}, рендер ${Math.round(innerWidth * pr)}×${Math.round(innerHeight * pr)}`;
    };
    const apply = () => {
      settings.res = res.value;
      settings.shadows = sh.value;
      settings.dist = dist.value;
      settings.fov = +fov.value;
      settings.sens = +sens.value;
      settings.ui = ui.value;
      saveSettings();
      g.applySettings();
      info();
    };
    [res, sh, dist, ui].forEach((el) => el.addEventListener('change', apply));
    [fov, sens].forEach((el) => el.addEventListener('input', apply));
    window.addEventListener('resize', info);
    info();
  }

  modalOpen() {
    return this.shopOpen || this.prestigeOpen;
  }

  openShop() {
    if (this.game.driving) return;
    this.shopOpen = true;
    this.game.input.unlock();
    this.renderShop();
    this.el.shop.classList.remove('hidden');
  }

  closeShop(relock = true) {
    this.shopOpen = false;
    this.el.shop.classList.add('hidden');
    if (relock) this.game.input.lock();
  }

  upgradeDesc(d, l) {
    const next = l + 1;
    const hits = (lv) => Object.values(WOODS).map((w) => Math.ceil(w.hits / (AXE.power[lv] * (1 + 0.25 * bonus('power'))) - 1e-6)).join('/');
    switch (d.id) {
      case 'axe':
        return l >= d.max
          ? `${AXE.names[l]}. Ударов (берёза/сосна/дуб): ${hits(l)}`
          : `${AXE.names[l]} → <b>${AXE.names[next]}</b><br>Ударов (берёза/сосна/дуб): ${hits(l)} → <b>${hits(next)}</b>, заточка ${AXE.durability[l]} → ${AXE.durability[next]}`;
      case 'carry':
        return l >= d.max
          ? `${CARRY.names[l]}: ${CARRY.slots[l]} мест`
          : `${CARRY.names[l]} (${CARRY.slots[l]}) → <b>${CARRY.names[next]} (${CARRY.slots[next]} мест)</b><br>Бревно = 1 место, доска = ¼`;
      case 'run':
        return l >= d.max ? `Скорость ×${RUN[l]}` : `Скорость бега и ходьбы ×${RUN[l]} → <b>×${RUN[next]}</b>`;
      case 'zonePine':
        return 'Сосновый бор на западе. Сосна: 10 ударов, 3 бревна, цена ×1.6';
      case 'zoneOak':
        return 'Дубрава на востоке. Дуб — «босс-дерево»: 20 ударов, 4 бревна, цена ×4';
      case 'truck':
        return `Чиним пикап у дороги. Кузов на ${TRUCK.slots[0]} мест, ездит по кольцевой. Продажа из кузова ×${TRUCK.sellMult}`;
      case 'truckBed':
        return `Кузов ${TRUCK.slots[0]} → <b>${TRUCK.slots[1]} мест</b>`;
      case 'sawmill2':
        return 'Второй пильный диск — пилорама работает в 2 раза быстрее';
      case 'lathe':
        return `Станок: бревно → оцилиндрованное бревно (базово ${ITEMS.round.price} ₽ против ${ITEMS.log.price} ₽)`;
      case 'workshop':
        return `Цех: 4 доски → мебель (базово ${ITEMS.furniture.price} ₽ против 4×${ITEMS.board.price} ₽)`;
      case 'hire':
        return `Помощник сам рубит деревья на открытых участках и продаёт брёвна. Нанято: ${l}/${d.max}`;
    }
    return '';
  }

  renderShop() {
    const g = this.game;
    this.el.shopMoney.textContent = fmtMoney(state.money);
    this.el.shopList.innerHTML = UPGRADES.map((d) => {
      const l = lvl(d.id);
      const maxed = l >= d.max;
      const cost = maxed ? 0 : d.costs[l];
      const reqOk = !d.requires || lvl(d.requires) > 0;
      const can = !maxed && reqOk && state.money >= cost;
      const btn = maxed
        ? '<button disabled>Куплено ✓</button>'
        : `<button data-buy="${d.id}" ${can ? '' : 'disabled'}>${reqOk ? 'Купить — ' + fmtMoney(cost) : 'Сначала: ремонт пикапа'}</button>`;
      const lv = d.max > 1 ? `<span class="lv">ур. ${l}/${d.max}</span>` : '';
      return `<div class="card ${maxed ? 'maxed' : ''}"><div class="t">${d.icon} ${d.name} ${lv}</div><div class="d">${this.upgradeDesc(d, l)}</div>${btn}</div>`;
    }).join('');

    const rows = Object.values(WOODS).map((w) => {
      const cells = Object.keys(ITEMS).map((k) => `<td>${itemValue({ kind: k, wood: w.id })} ₽</td>`).join('');
      return `<tr><td>${w.name}</td>${cells}</tr>`;
    }).join('');
    this.el.priceList.innerHTML = `<b>Цены приёмки</b> (×${priceMult().toFixed(2)} за смены; из кузова ещё ×${TRUCK.sellMult})
      <table><tr><th></th>${Object.values(ITEMS).map((i) => `<th>${i.plural}</th>`).join('')}</tr>${rows}</table>`;

    const ready = g.prestigeReady();
    this.el.prestigeBox.innerHTML = `<b>⭐ Новая смена</b> (пройдено смен: ${state.prestige.count})<br>
      ${ready ? 'Все улучшения выкуплены! Начните новую смену: цены +25% навсегда и постоянный бонус.' : 'Станет доступна, когда будут выкуплены все улучшения (кроме помощников).'}
      <div style="margin-top:8px"><button id="prestigeBtn" ${ready ? '' : 'disabled'}>Начать новую смену</button></div>`;
    const pb = document.getElementById('prestigeBtn');
    if (pb) pb.onclick = () => this.openPrestige();
  }

  openPrestige() {
    this.shopOpen = false;
    this.el.shop.classList.add('hidden');
    this.prestigeOpen = true;
    this.el.bonusList.innerHTML = PRESTIGE.bonuses
      .map((b) => `<button data-bonus="${b.id}">${b.name} — ${b.desc}${bonus(b.id) ? ` (есть ×${bonus(b.id)})` : ''}</button>`)
      .join('');
    this.el.bonusList.querySelectorAll('button').forEach((b) => (b.onclick = () => startNewShift(b.dataset.bonus)));
    this.el.prestigeModal.classList.remove('hidden');
  }

  setPrompt(t) {
    const e = this.el;
    if (!t) {
      e.prompt.textContent = '';
      e.promptSub.textContent = '';
      e.progress.classList.add('hidden');
      e.crosshair.classList.remove('active');
      return;
    }
    e.crosshair.classList.add('active');
    e.prompt.textContent = t.label;
    e.promptSub.textContent = t.sub || '';
    if (t.progress !== undefined) {
      e.progress.classList.remove('hidden');
      e.progress.firstElementChild.style.width = Math.round(t.progress * 100) + '%';
    } else e.progress.classList.add('hidden');
  }

  toast(msg, type = '') {
    const d = document.createElement('div');
    d.className = 'toast ' + type;
    d.textContent = msg;
    this.el.toasts.appendChild(d);
    while (this.el.toasts.children.length > 6) this.el.toasts.firstChild.remove();
    setTimeout(() => (d.style.opacity = '0'), 3500);
    setTimeout(() => d.remove(), 4100);
  }

  popup(text) {
    const d = document.createElement('div');
    d.className = 'popup';
    d.textContent = text;
    d.style.left = Math.round((Math.random() - 0.5) * 60) + 'px';
    this.el.popups.appendChild(d);
    setTimeout(() => d.remove(), 1400);
  }

  update() {
    const g = this.game;
    const e = this.el;
    e.money.textContent = fmtMoney(state.money);
    e.prestige.textContent = state.prestige.count ? `⭐ Смена ${state.prestige.count + 1} · цены ×${priceMult().toFixed(2)}` : '';

    const counts = {};
    for (const it of state.inventory) counts[it.kind] = (counts[it.kind] || 0) + 1;
    const rows = Object.entries(ITEMS)
      .map(([k, d]) => `<div class="row"><span>${d.icon} ${d.plural}</span><b>${counts[k] || 0}</b></div>`)
      .join('');
    const sig = rows + g.load() + g.capacity();
    if (sig !== this._invSig) {
      this._invSig = sig;
      e.inv.innerHTML = `<div class="title">Груз · ${CARRY.names[lvl('carry')]}</div>${rows}<div class="cap">Занято: ${+g.load().toFixed(2)} / ${g.capacity()} мест</div>`;
    }

    const max = AXE.durability[lvl('axe')];
    const frac = Math.max(0, state.durability / max);
    e.axeName.textContent = `🪓 ${AXE.names[lvl('axe')]} · заточка ${Math.round(state.durability)}/${max}`;
    e.axeFill.style.width = frac * 100 + '%';
    e.axeFill.classList.toggle('low', frac < 0.25);

    const c = g.combo;
    if (c.level > 0) {
      e.combo.classList.remove('hidden');
      e.combo.textContent = `🔥 Серия ${c.level} · ×${c.mult.toFixed(2)} · ${Math.ceil(c.timer)} с`;
    } else e.combo.classList.add('hidden');

    if (g.driving) {
      e.vehicle.classList.remove('hidden');
      e.vehicle.innerHTML = `🛻 <b>${Math.round(Math.abs(g.truck.speed) * 3.6)}</b> км/ч · кузов ${+g.truck.bedLoad().toFixed(2)}/${g.truck.capacity()}<br><small>W/S — газ/назад · Пробел — тормоз · E — выйти</small>`;
    } else e.vehicle.classList.add('hidden');

    const locked = g.input.locked;
    const showMenu = !locked && !this.modalOpen();
    e.menu.classList.toggle('hidden', !showMenu);
    if (showMenu && this.lastLocked !== false) {
      const s = state.stats;
      e.stats.innerHTML = `Срублено деревьев: ${s.felled} · золотых: ${s.golden} · заработано: ${fmtMoney(s.earned)}`;
      document.getElementById('playBtn').textContent = s.felled || state.money ? 'Продолжить' : 'Играть';
    }
    this.lastLocked = showMenu ? false : true;
  }
}
