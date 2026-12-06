import * as THREE from 'three';
import { TRUCK } from './config.js';
import { state, lvl } from './state.js';
import { heightAt } from './terrain.js';
import { stackItems, itemLabel } from './items.js';
import { MARKET_POS } from './world.js';
import { clamp, fmtMoney } from './math.js';
import { settings } from './settings.js';

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, ...extra });

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Сплайн кольцевой дороги
const ROAD_PTS = [
  [0, 22], [-50, 22], [-63, 18], [-65, 5], [-65, -145], [-61, -157], [-50, -160],
  [50, -160], [61, -157], [65, -145], [65, 5], [63, 18], [50, 22],
];

export class Truck {
  constructor(scene, game) {
    this.game = game;
    this.curve = new THREE.CatmullRomCurve3(ROAD_PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    this.length = this.curve.getLength();
    this.u = state.truck.u || 0;
    this.speed = 0;
    this.bed = state.truck.bed;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.pos = new THREE.Vector3();
    this.fwd = new THREE.Vector3(0, 0, 1);

    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.paint = M(0x7a5a3a);
    const g = this.group;
    g.add(box(2.0, 0.35, 4.8, M(0x222222), 0, 0.7, 0));
    g.add(box(2.0, 0.7, 1.3, this.paint, 0, 1.15, 1.75)); // капот
    g.add(box(2.0, 1.2, 1.5, this.paint, 0, 1.5, 0.4)); // кабина
    g.add(box(1.85, 0.55, 0.06, M(0x223344, { roughness: 0.1, metalness: 0.4 }), 0, 1.75, 1.16));
    for (const x of [-1.0, 1.0]) g.add(box(0.06, 0.5, 1.0, M(0x223344, { roughness: 0.1 }), x, 1.75, 0.4));
    g.add(box(2.0, 0.12, 2.6, M(0x5a4a3a), 0, 0.92, -1.35)); // пол кузова
    for (const x of [-0.97, 0.97]) g.add(box(0.08, 0.55, 2.6, this.paint, x, 1.25, -1.35));
    g.add(box(2.0, 0.55, 0.08, this.paint, 0, 1.25, -2.65));
    this.headlights = [];
    for (const x of [-0.7, 0.7]) {
      const h = box(0.35, 0.2, 0.05, M(0xfff6c0, { emissive: 0x555533 }), x, 1.2, 2.42);
      g.add(h);
    }
    this.wheels = [];
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [x, z] of [[-1.0, 1.6], [1.0, 1.6], [-1.0, -1.5], [1.0, -1.5]]) {
      const w = new THREE.Mesh(wheelGeo, M(0x1a1a1a));
      w.position.set(x, 0.42, z);
      w.castShadow = true;
      g.add(w);
      this.wheels.push(w);
    }
    this.bedGroup = new THREE.Group();
    this.bedGroup.position.set(0, 0.98, -1.35);
    g.add(this.bedGroup);
    scene.add(g);
    this.refresh();
    this.rebuildBed();
    this._place(0);
  }

  get repaired() {
    return lvl('truck') > 0;
  }

  capacity() {
    return TRUCK.slots[lvl('truckBed')];
  }

  bedLoad() {
    return this.game.slotsOf(this.bed);
  }

  refresh() {
    this.paint.color.setHex(this.repaired ? 0xc0392b : 0x7a5a3a);
    // сломанный пикап: спущенное колесо
    this.wheels[3].scale.set(1, this.repaired ? 1 : 0.55, this.repaired ? 1 : 0.55);
    this.wheels[3].position.y = this.repaired ? 0.42 : 0.23;
  }

  rebuildBed() {
    stackItems(this.bedGroup, this.bed, { maxVisible: 40, perLayer: 3, alongZ: true });
  }

  _place(dt) {
    this.u = ((this.u + (this.speed * dt) / this.length) % 1 + 1) % 1;
    const p = this.curve.getPointAt(this.u);
    const t = this.curve.getTangentAt(this.u);
    this.fwd.set(t.x, 0, t.z).normalize();
    const hf = heightAt(p.x + this.fwd.x * 1.6, p.z + this.fwd.z * 1.6);
    const hb = heightAt(p.x - this.fwd.x * 1.6, p.z - this.fwd.z * 1.6);
    this.pos.set(p.x, (hf + hb) / 2, p.z);
    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.atan2(this.fwd.x, this.fwd.z);
    this.group.rotation.x = -Math.atan2(hf - hb, 3.2);
    for (const w of this.wheels) w.rotation.x += (this.speed * dt) / 0.42;
    state.truck.u = this.u;
  }

  update(dt, input, driving) {
    if (driving && input) {
      const fwd = input.down('KeyW') || input.down('ArrowUp');
      const back = input.down('KeyS') || input.down('ArrowDown');
      const brake = input.down('Space');
      if (fwd) this.speed += TRUCK.accel * dt;
      else if (back) this.speed -= (this.speed > 0 ? TRUCK.accel * 1.8 : TRUCK.accel * 0.6) * dt;
      else this.speed *= Math.exp(-0.6 * dt);
      if (brake) this.speed *= Math.exp(-4 * dt);
      this.speed = clamp(this.speed, -TRUCK.reverse, TRUCK.maxSpeed);
      const k = 0.0022 * settings.sens;
      this.lookYaw = clamp(this.lookYaw - input.dx * k, -2.2, 2.2);
      this.lookPitch = clamp(this.lookPitch - input.dy * k, -1.1, 0.8);
    } else {
      this.speed *= Math.exp(-5 * dt);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
    }
    if (this.speed !== 0) this._place(dt);
    this.game.sfx.setEngine(driving ? 1 : 0, this.speed);
  }

  /** Камера «из-за плеча» пикапа; мышь вращает её вокруг машины. */
  applyCamera(camera) {
    const yaw = this.group.rotation.y + this.lookYaw;
    const sx = Math.sin(yaw);
    const cz = Math.cos(yaw);
    const dist = 9;
    const p = this.pos;
    const camY = Math.max(heightAt(p.x - sx * dist, p.z - cz * dist) + 1.2, p.y + clamp(3.4 - this.lookPitch * 5, 1.4, 9));
    camera.position.set(p.x - sx * dist, camY, p.z - cz * dist);
    camera.lookAt(p.x + sx * 4, p.y + 1.6, p.z + cz * 4);
  }

  exitPoint() {
    // дверь водителя — левый борт (+X в локальных координатах)
    const side = new THREE.Vector3(2.4, 0, 0.4).applyQuaternion(this.group.quaternion);
    return this.pos.clone().add(side);
  }

  near(p, d = TRUCK.nearDist) {
    return (this.pos.x - p.x) ** 2 + (this.pos.z - p.z) ** 2 < d * d;
  }

  forEachCollider(cb) {
    for (const k of [-1.3, 1.3]) cb(this.pos.x + this.fwd.x * k, this.pos.z + this.fwd.z * k, 1.25);
  }

  collectTargets(px, pz, out) {
    const g = this.game;
    if ((this.pos.x - px) ** 2 + (this.pos.z - pz) ** 2 > 100) return;
    this.group.updateMatrixWorld();
    const W = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld);
    out.push({
      a: W(1.0, 1.2, 0.0), b: W(1.0, 1.8, 0.9), r: 0.7, reach: 4,
      label: this.repaired ? '[E] Сесть за руль' : '🔧 Пикап сломан',
      sub: this.repaired ? 'W/S — газ/тормоз, едет по дороге' : 'Почините в магазине [M]',
      onUse: () => (this.repaired ? g.enterTruck() : (g.sfx.error(), g.ui.toast('Пикап сломан — ремонт в магазине [M]', 'warn'))),
    });
    if (!this.repaired) return;
    const carrying = g.state.inventory.length > 0;
    const atMarket = this.near(MARKET_POS);
    const saw = g.machines.get('sawmill');
    const atSaw = this.near(saw.root.position);
    const bedLogs = this.bed.filter((i) => i.kind === 'log').length;
    let label, sub, act;
    const load = `${+this.bedLoad().toFixed(2)}/${this.capacity()}`;
    if (carrying) {
      label = '[E] Загрузить в кузов';
      sub = `кузов: ${load}`;
      act = () => g.loadTruck();
    } else if (this.bed.length && atMarket) {
      label = `[E] Продать кузов ×${TRUCK.sellMult}: ${fmtMoney(g.valueOf(this.bed) * TRUCK.sellMult)}`;
      sub = `кузов: ${load}`;
      act = () => g.sellTruck();
    } else if (bedLogs && atSaw) {
      label = `[E] Разгрузить брёвна на пилораму (${bedLogs})`;
      sub = `кузов: ${load}`;
      act = () => g.unloadTruckToSawmill();
    } else if (this.bed.length) {
      label = `[E] Взять из кузова: ${itemLabel(this.bed[this.bed.length - 1])}`;
      sub = `кузов: ${load} · продажа у приёмки ×${TRUCK.sellMult}`;
      act = () => g.takeFromTruck();
    } else {
      label = 'Кузов пуст';
      sub = `вместимость ${this.capacity()} мест`;
      act = () => g.sfx.error();
    }
    out.push({ a: W(0, 1.2, -2.5), b: W(0, 1.2, -0.3), r: 1.2, reach: 4, label, sub, onUse: act });
  }
}
