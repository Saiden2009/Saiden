import * as THREE from 'three';
import './style.css';
import { WOODS, ITEMS, AXE, CARRY, TRUCK, TREE, COMBO, SHARPEN_COST, REACH, UPGRADES } from './config.js';
import { state, save, lvl, bonus, priceMult, itemValue } from './state.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { buildTerrain, ZONES } from './terrain.js';
import { Particles } from './particles.js';
import { ItemSystem } from './items.js';
import { TreeSystem } from './trees.js';
import { World } from './world.js';
import { Machines } from './machines.js';
import { Truck } from './truck.js';
import { Player } from './player.js';
import { ViewModel } from './viewmodel.js';
import { NpcManager } from './npc.js';
import { UI } from './ui.js';
import { settings, pixelRatio, uiScale, SHADOW_OPTIONS, DIST_OPTIONS } from './settings.js';
import { segSegDist2, clamp, fmtMoney } from './math.js';

class Game {
  constructor() {
    this.state = state;
    const canvas = document.getElementById('game');
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.autoClear = false;

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0xa9d6f5);
    scene.fog = new THREE.Fog(0xbfe0f5, 70, 280);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 700);
    this.camera.rotation.order = 'YXZ';

    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5d7a3a, 1.15));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff0d0, 2.6));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -45;
    sc.right = sc.top = 45;
    sc.near = 1;
    sc.far = 220;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    this.sunOffset = new THREE.Vector3(40, 80, 25);

    this.sfx = new Sfx();
    this.input = new Input(canvas);
    buildTerrain(scene);
    this.particles = new Particles(scene);
    this.items = new ItemSystem(scene, this);
    this.trees = new TreeSystem(scene, this);
    this.world = new World(scene, this);
    this.machines = new Machines(scene, this);
    this.truck = new Truck(scene, this);
    this.player = new Player(this);
    this.view = new ViewModel(this);
    this.npcs = new NpcManager(scene, this);
    this.ui = new UI(this);

    this.driving = false;
    this.combo = { level: 0, mult: 1, timer: 0 };
    this.shakeAmt = 0;
    this.saveTimer = 0;
    this.target = null;
    this.timer = new THREE.Timer();
    this.timer.connect?.(document);
    this._ray = { o: new THREE.Vector3(), q: new THREE.Vector3(), d: new THREE.Vector3() };

    this.statics = [];
    this.refreshColliders();

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('beforeunload', () => save());
    document.addEventListener('visibilitychange', () => document.hidden && save());
    this.applySettings();
    if (!state.stats.felled && !state.money) {
      setTimeout(() => this.ui.toast('Подойдите к берёзе (на север) и зажмите ЛКМ, чтобы рубить', 'info'), 800);
    }
    renderer.setAnimationLoop(() => this.frame());
  }

  /** Применить настройки графики (вызывается при старте, ресайзе и смене опций). */
  applySettings() {
    const sh = SHADOW_OPTIONS.find((o) => o.id === settings.shadows) || SHADOW_OPTIONS[2];
    const on = sh.size > 0;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    if (on && this.sun.shadow.mapSize.x !== sh.size) {
      this.sun.shadow.mapSize.set(sh.size, sh.size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    const half = sh.size >= 4096 ? 65 : 45;
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -half;
    sc.right = sc.top = half;
    sc.updateProjectionMatrix();
    this.scene.traverse((o) => o.material && (o.material.needsUpdate = true));
    const d = DIST_OPTIONS.find((o) => o.id === settings.dist) || DIST_OPTIONS[1];
    this.scene.fog.near = d.fog * 0.25;
    this.scene.fog.far = d.fog;
    this.camera.far = d.fog + 40;
    this.camera.fov = +settings.fov;
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.setSize(w, h, false);
    document.documentElement.style.setProperty('--ui', uiScale().toFixed(3));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.view.resize(w / h);
  }

  refreshColliders() {
    this.statics = [...this.world.colliders(), ...this.machines.colliders()];
  }

  // ---------- инвентарь ----------
  slotsOf(list) {
    return list.reduce((s, it) => s + ITEMS[it.kind].slots, 0);
  }
  load() {
    return this.slotsOf(state.inventory);
  }
  capacity() {
    return CARRY.slots[lvl('carry')] + 2 * bonus('carry');
  }
  canCarry(item) {
    return this.load() + ITEMS[item.kind].slots <= this.capacity() + 1e-6;
  }
  valueOf(list) {
    return list.reduce((s, it) => s + itemValue(it), 0);
  }
  inventoryValue() {
    return this.valueOf(state.inventory);
  }
  takeFromInventory(pred) {
    const out = [];
    for (let i = state.inventory.length - 1; i >= 0; i--) {
      if (pred(state.inventory[i])) out.push(...state.inventory.splice(i, 1));
    }
    return out.reverse();
  }

  pickupGround(rec) {
    if (!this.canCarry(rec.item)) {
      this.sfx.error();
      this.ui.toast(`Нет места (${+this.load().toFixed(2)}/${this.capacity()}). Улучшите переноску в магазине [M]`, 'warn');
      return;
    }
    state.inventory.push(rec.item);
    this.items.remove(rec);
    this.sfx.thunk(1);
  }

  dropItem() {
    const it = state.inventory.pop();
    if (!it) return;
    const f = this.player.forward();
    const p = this.player.pos;
    this.items.spawn(it, p.x + f.x * 1.4, p.y + 1.2, p.z + f.z * 1.4, this.player.yaw + Math.PI / 2);
    this.sfx.thunk(0.6);
  }

  addMoney(n, popup = true) {
    state.money += n;
    state.stats.earned += n;
    if (popup) this.ui.popup(`+${fmtMoney(n)}`);
  }

  sellInventory() {
    if (!state.inventory.length) {
      this.sfx.error();
      this.ui.toast('Нечего продавать — принесите брёвна или доски', 'warn');
      return;
    }
    const v = this.inventoryValue();
    const n = state.inventory.length;
    state.inventory.length = 0;
    this.addMoney(v);
    this.sfx.ding();
    this.ui.toast(`Продано ${n} шт. за ${fmtMoney(v)}`);
  }

  sharpen() {
    const max = AXE.durability[lvl('axe')];
    if (state.durability >= max) {
      this.ui.toast('Топор и так острый', 'info');
      return;
    }
    if (state.money < SHARPEN_COST) {
      this.sfx.error();
      this.ui.toast(`Нужно ${SHARPEN_COST} ₽`, 'warn');
      return;
    }
    state.money -= SHARPEN_COST;
    state.durability = max;
    this.world.grindSpin = 1.2;
    this.sfx.grind();
    this.ui.toast('Топор наточен!');
  }

  // ---------- пикап ----------
  loadTruck() {
    const t = this.truck;
    let n = 0;
    while (state.inventory.length) {
      const it = state.inventory[state.inventory.length - 1];
      if (t.bedLoad() + ITEMS[it.kind].slots > t.capacity() + 1e-6) break;
      t.bed.push(state.inventory.pop());
      n++;
    }
    if (!n) {
      this.sfx.error();
      this.ui.toast('Кузов полон', 'warn');
      return;
    }
    t.rebuildBed();
    this.sfx.thunk(1);
  }

  takeFromTruck() {
    const t = this.truck;
    let n = 0;
    while (t.bed.length && this.canCarry(t.bed[t.bed.length - 1])) {
      state.inventory.push(t.bed.pop());
      n++;
    }
    if (!n) {
      this.sfx.error();
      this.ui.toast('Нет места в руках', 'warn');
      return;
    }
    t.rebuildBed();
    this.sfx.thunk(1);
  }

  sellTruck() {
    const t = this.truck;
    const v = Math.round(this.valueOf(t.bed) * TRUCK.sellMult);
    const n = t.bed.length;
    t.bed.length = 0;
    t.rebuildBed();
    this.addMoney(v);
    this.sfx.ding();
    this.ui.toast(`Кузов продан (${n} шт., ×${TRUCK.sellMult}): ${fmtMoney(v)}`, 'gold');
  }

  unloadTruckToSawmill() {
    const t = this.truck;
    const logs = t.bed.filter((i) => i.kind === 'log');
    for (let i = t.bed.length - 1; i >= 0; i--) if (t.bed[i].kind === 'log') t.bed.splice(i, 1);
    const saw = this.machines.get('sawmill');
    saw.queue.push(...logs);
    saw._rebuildRack();
    t.rebuildBed();
    this.sfx.thunk(1);
    this.ui.toast(`На пилораму выгружено брёвен: ${logs.length}`);
  }

  enterTruck() {
    this.driving = true;
    this.truck.lookYaw = 0;
    this.truck.lookPitch = -0.05;
    this.ui.setPrompt(null);
    this.ui.toast('За рулём: W — газ, S — назад, E — выйти', 'info');
  }

  exitTruck() {
    if (Math.abs(this.truck.speed) > 2) {
      this.ui.toast('Сначала остановитесь', 'warn');
      return;
    }
    this.truck.speed = 0;
    this.driving = false;
    const p = this.truck.exitPoint();
    this.player.pos.set(p.x, p.y, p.z);
    this.player.vel.set(0, 0, 0);
    const f = this.truck.fwd;
    this.player.yaw = Math.atan2(-f.x, -f.z);
  }

  // ---------- рубка ----------
  zoneUnlocked(zoneId) {
    const Z = ZONES.find((z) => z.id === zoneId);
    return !!Z && (!Z.unlock || lvl(Z.unlock) > 0);
  }

  axePower() {
    let p = AXE.power[lvl('axe')] * (1 + 0.25 * bonus('power')) * this.combo.mult;
    if (state.durability <= 0) p *= AXE.dullFactor;
    return p;
  }

  playerRight() {
    return this.player.right();
  }

  onTreeFelled(tree, by) {
    const w = WOODS[tree.wood];
    state.stats.felled++;
    if (by === 'player') {
      const c = this.combo;
      c.level = c.timer > 0 ? c.level + 1 : 1;
      c.mult = Math.min(COMBO.max, 1 + COMBO.step * (c.level - 1));
      c.timer = COMBO.window;
      if (c.level > 1) {
        const b = Math.round(COMBO.bonus * w.mult * c.mult * priceMult());
        this.addMoney(b);
        this.ui.toast(`🔥 Серия ${c.level}! Сила удара ×${c.mult.toFixed(2)}, бонус +${b} ₽`, 'gold');
      }
    }
    if (tree.golden) {
      const b = Math.round(TREE.goldenBonus * w.mult * priceMult());
      state.stats.golden++;
      this.addMoney(b);
      this.sfx.ding();
      this.ui.toast(`✨ Золотое дерево! +${fmtMoney(b)}`, 'gold');
      this.particles.spawn(new THREE.Vector3(tree.x, tree.y + 3, tree.z), 40, [0xffd23f, 0xfff3a0], { speed: 4, up: 6, life: 2, size: 0.1, gravity: 3, spread: 1.5 });
    }
    if (by === 'player') this.ui.toast(`🌲 ${w.name} падает! Обрубите ветки и распилите`, 'info');
  }

  onSwingImpact() {
    const t = this.findTarget();
    if (t && t.hold && t.onHit) {
      t.onHit(this.axePower());
      if (state.durability > 0) {
        state.durability = Math.max(0, state.durability - 1);
        if (state.durability === 0) this.ui.toast('Топор затупился! Наточите у точила (база)', 'warn');
      }
    } else {
      this.sfx.swish();
    }
  }

  // ---------- взаимодействие ----------
  collectTargets() {
    const out = [];
    const { x, z } = this.player.pos;
    this.trees.collectTargets(x, z, out);
    this.items.collectTargets(x, z, out);
    this.machines.collectTargets(x, z, out);
    this.world.collectTargets(x, z, out);
    this.truck.collectTargets(x, z, out);
    return out;
  }

  findTarget() {
    const { o, q, d } = this._ray;
    this.camera.getWorldPosition(o);
    this.camera.getWorldDirection(d);
    const MAXR = 4.5;
    q.copy(o).addScaledVector(d, MAXR);
    let best = null;
    let bestS = Infinity;
    for (const t of this.collectTargets()) {
      const { d2, s } = segSegDist2(o, q, t.a, t.b);
      if (d2 > t.r * t.r) continue;
      if (s * MAXR > (t.reach || REACH)) continue;
      // предпочитаем то, что ближе к центру прицела, затем ближе к игроку
      const score = s + Math.sqrt(d2) * 0.05;
      if (score < bestS) {
        bestS = score;
        best = t;
      }
    }
    return best;
  }

  // ---------- физика игрока ----------
  collide(p, r) {
    const push = (cx, cz, cr) => {
      const dx = p.x - cx;
      const dz = p.z - cz;
      const min = cr + r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * min;
        p.z = cz + (dz / d) * min;
      }
    };
    this.trees.forEachCollider(p.x, p.z, 4, push);
    this.truck.forEachCollider(push);
    for (const b of this.statics) {
      const cx = clamp(p.x, b.x0, b.x1);
      const cz = clamp(p.z, b.z0, b.z1);
      const dx = p.x - cx;
      const dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = cx + (dx / d) * r;
        p.z = cz + (dz / d) * r;
      } else {
        // внутри коробки — выталкиваем по кратчайшей оси
        const opts = [[b.x0 - r - p.x, 0], [b.x1 + r - p.x, 0], [0, b.z0 - r - p.z], [0, b.z1 + r - p.z]];
        opts.sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
        p.x += opts[0][0];
        p.z += opts[0][1];
      }
    }
  }

  // ---------- утилиты ----------
  distTo(v) {
    return this.camera.position.distanceTo(v);
  }
  volAt(v, range = 45) {
    return clamp(1 - this.distTo(v) / range, 0, 1);
  }
  shake(a) {
    this.shakeAmt = Math.max(this.shakeAmt, a);
  }

  prestigeReady() {
    return UPGRADES.filter((d) => !d.noPrestige).every((d) => lvl(d.id) >= d.max);
  }

  buy(id) {
    const d = UPGRADES.find((u) => u.id === id);
    const l = lvl(id);
    if (!d || l >= d.max) return;
    if (d.requires && !lvl(d.requires)) return;
    const cost = d.costs[l];
    if (state.money < cost) {
      this.sfx.error();
      return;
    }
    state.money -= cost;
    state.upgrades[id] = l + 1;
    this.sfx.ding();
    switch (id) {
      case 'axe':
        state.durability = AXE.durability[l + 1];
        break;
      case 'truck':
        this.truck.refresh();
        break;
      case 'zonePine':
      case 'zoneOak':
        this.world.refreshFences();
        this.refreshColliders();
        break;
      case 'hire':
        this.npcs.sync();
        break;
    }
    this.ui.toast(`Куплено: ${d.name}${d.max > 1 ? ` (ур. ${l + 1})` : ''}`, 'gold');
    save();
  }

  // ---------- кадр ----------
  frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const input = this.input;
    const active = input.locked && !this.ui.modalOpen();
    state.stats.playTime += dt;

    if (this.driving) {
      this.truck.update(dt, active ? input : null, true);
      this.truck.group.updateMatrixWorld();
      this.truck.applyCamera(this.camera);
      if (active && input.wasPressed('KeyE')) this.exitTruck();
      this.target = null;
      this.ui.setPrompt(null);
    } else {
      this.player.update(dt, active ? input : null);
      this.truck.update(dt, null, false);
      this.player.applyCamera(this.camera, this.shakeAmt);
      this.camera.updateMatrixWorld();
      this.target = active ? this.findTarget() : null;
      this.ui.setPrompt(this.target);
      if (active) {
        const t = this.target;
        if (input.mouseDown(0) || (input.down('KeyE') && t && t.hold)) this.view.trySwing();
        if (input.wasPressed('KeyE') && t && !t.hold && t.onUse) t.onUse();
        if (input.wasPressed('KeyQ')) this.dropItem();
      }
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.5);

    this.view.root.visible = !this.driving;
    this.view.syncCarry(state.inventory);
    const impact = this.view.update(dt, this.player.moving, this.player.running, this.player.bob, active ? input.dx : 0, active ? input.dy : 0);
    if (impact && !this.driving) this.onSwingImpact();

    this.trees.update(dt);
    this.items.update(dt);
    this.machines.update(dt);
    this.world.update(dt);
    this.npcs.update(dt);
    this.particles.update(dt);

    const c = this.combo;
    if (c.timer > 0) {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.level = 0;
        c.mult = 1;
      }
    }

    const focus = this.driving ? this.truck.pos : this.player.pos;
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).add(this.sunOffset);

    this.ui.update();
    input.endFrame();

    this.saveTimer += dt;
    if (this.saveTimer > 10) {
      this.saveTimer = 0;
      save();
    }

    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.view.scene, this.view.cam);
  }
}

window.game = new Game();
