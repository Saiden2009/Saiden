import * as THREE from 'three';
import { ZONES, heightAt, roadDist, BASE, rectDist } from './terrain.js';
import { UPGRADES, SHARPEN_COST, AXE } from './config.js';
import { lvl, state } from './state.js';
import { makeSign, makePostSign } from './signs.js';
import { mulberry32, fmtMoney } from './math.js';

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export const MARKET_POS = new THREE.Vector3(17, 0, 10);
export const GRIND_POS = new THREE.Vector3(3, 0, 3);
export const SHOP_POS = new THREE.Vector3(-4, 0, 3);

export class World {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.staticColliders = [];
    this.fences = {};
    this.grindSpin = 0;
    this._market();
    this._grindstone();
    this._shopSign();
    this._cabin();
    this._fences();
    this._rocks();
  }

  _market() {
    const g = new THREE.Group();
    g.position.copy(MARKET_POS);
    const wood = M(0x9c6b3f);
    g.add(box(4, 1.1, 1.2, wood, 0, 0.55, 0));
    g.add(box(4.2, 0.08, 1.4, M(0xc49a6c), 0, 1.12, 0));
    for (const x of [-1.9, 1.9]) for (const z of [-0.5, 1.2]) g.add(box(0.12, 2.8, 0.12, wood, x, 1.4, z));
    const roof = box(4.6, 0.12, 2.4, M(0x2e86c1), 0, 2.85, 0.35);
    roof.rotation.x = -0.15;
    g.add(roof);
    // касса и весы
    g.add(box(0.5, 0.35, 0.4, M(0x333333), 1.2, 1.3, 0));
    g.add(box(0.8, 0.06, 0.6, M(0xbfc5c9, { metalness: 0.5 }), -1, 1.18, 0));
    const sign = makeSign(['ПРИЁМКА', 'продажа древесины'], { w: 3.4, h: 0.9, bg: '#1f5f8b' });
    sign.position.set(0, 3.4, 0.6);
    g.add(sign);
    // за стойкой — штабель для красоты
    g.add(box(1.6, 0.5, 2.4, M(0xdcae72), 0, 0.25, -2.2));
    this.scene.add(g);
    this.staticColliders.push({ x0: MARKET_POS.x - 2.1, x1: MARKET_POS.x + 2.1, z0: MARKET_POS.z - 3.4, z1: MARKET_POS.z + 0.6 });
  }

  _grindstone() {
    const g = new THREE.Group();
    g.position.copy(GRIND_POS);
    g.add(box(0.9, 0.7, 0.5, M(0x6b4e2e), 0, 0.35, 0));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 16), M(0x9a9a92));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 1.0, 0);
    wheel.castShadow = true;
    g.add(wheel);
    this.wheel = wheel;
    const s = makePostSign(['Точило', `${SHARPEN_COST} ₽`], { w: 1.4, h: 0.6, postH: 0.8 });
    s.position.set(0.9, 0, 0);
    g.add(s);
    this.scene.add(g);
    this.staticColliders.push({ x0: GRIND_POS.x - 0.5, x1: GRIND_POS.x + 0.5, z0: GRIND_POS.z - 0.3, z1: GRIND_POS.z + 0.3 });
  }

  _shopSign() {
    const s = makePostSign(['МАГАЗИН', 'клавиша M'], { w: 2.2, h: 1, postH: 1.2, bg: '#2d6a2d' });
    s.position.copy(SHOP_POS);
    this.scene.add(s);
  }

  _cabin() {
    const g = new THREE.Group();
    g.position.set(0, 0, -15);
    const logMat = M(0x8a5a3c);
    for (let i = 0; i < 7; i++) {
      g.add(box(6, 0.4, 0.4, logMat, 0, 0.2 + i * 0.4, 2));
      g.add(box(6, 0.4, 0.4, logMat, 0, 0.2 + i * 0.4, -2));
      g.add(box(0.4, 0.4, 4.4, logMat, -2.9, 0.2 + i * 0.4, 0));
      g.add(box(0.4, 0.4, 4.4, logMat, 2.9, 0.2 + i * 0.4, 0));
    }
    g.add(box(1, 1.8, 0.1, M(0x4a2f1a), 0, 0.9, 2.22));
    g.add(box(0.9, 0.7, 0.1, M(0x9fd3ff, { roughness: 0.2 }), 1.8, 1.6, 2.22));
    const roofMat = M(0x5d4037);
    const r1 = box(6.8, 0.15, 3, roofMat, 0, 3.4, 1.1);
    r1.rotation.x = 0.55;
    const r2 = box(6.8, 0.15, 3, roofMat, 0, 3.4, -1.1);
    r2.rotation.x = -0.55;
    g.add(r1, r2);
    g.add(box(0.5, 1.2, 0.5, M(0x777777), 2, 4, -0.8));
    this.scene.add(g);
    this.staticColliders.push({ x0: -3.2, x1: 3.2, z0: -17.3, z1: -12.7 });
  }

  _fences() {
    const postMat = M(0x6b4a2b);
    const railMat = M(0x8b6a44);
    for (const Z of ZONES) {
      if (!Z.unlock) continue;
      const g = new THREE.Group();
      const cols = [];
      const sides = [
        [Z.x0, Z.z0, Z.x1, Z.z0],
        [Z.x1, Z.z0, Z.x1, Z.z1],
        [Z.x1, Z.z1, Z.x0, Z.z1],
        [Z.x0, Z.z1, Z.x0, Z.z0],
      ];
      const postGeo = new THREE.BoxGeometry(0.18, 1.4, 0.18);
      const posts = [];
      for (const [ax, az, bx, bz] of sides) {
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.ceil(len / 4);
        for (let i = 0; i < n; i++) {
          const t = i / n;
          posts.push([ax + (bx - ax) * t, az + (bz - az) * t]);
        }
        const midx = (ax + bx) / 2;
        const midz = (az + bz) / 2;
        for (const y of [0.5, 1.0]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx - ax) + 0.1, 0.1, Math.abs(bz - az) + 0.1), railMat);
          rail.position.set(midx, y + 0.3, midz);
          g.add(rail);
        }
        cols.push({ x0: Math.min(ax, bx) - 0.2, x1: Math.max(ax, bx) + 0.2, z0: Math.min(az, bz) - 0.2, z1: Math.max(az, bz) + 0.2 });
      }
      const inst = new THREE.InstancedMesh(postGeo, postMat, posts.length);
      const m = new THREE.Matrix4();
      posts.forEach(([x, z], i) => inst.setMatrixAt(i, m.makeTranslation(x, heightAt(x, z) + 0.7, z)));
      inst.castShadow = true;
      g.add(inst);
      // таблички со стороны дороги
      const up = UPGRADES.find((u) => u.id === Z.unlock);
      const signX = Z.x0 < 0 ? Z.x1 + 0.3 : Z.x0 - 0.3;
      for (const sz of [10, -60, -130]) {
        const s = makePostSign([`🔒 ${Z.name}`, `${fmtMoney(up.costs[0])} — магазин [M]`], { w: 3, h: 1.1, postH: 1.1, bg: '#7a2e1f' });
        s.position.set(signX, heightAt(signX, sz), sz);
        s.rotation.y = Z.x0 < 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(s);
      }
      this.scene.add(g);
      this.fences[Z.id] = { group: g, colliders: cols, unlock: Z.unlock };
    }
    this.refreshFences();
  }

  refreshFences() {
    for (const f of Object.values(this.fences)) f.group.visible = lvl(f.unlock) === 0;
  }

  _rocks() {
    const rnd = mulberry32(99);
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const mat = M(0x8d8d86);
    const list = [];
    for (let i = 0; i < 400 && list.length < 70; i++) {
      const x = -150 + rnd() * 300;
      const z = -160 + rnd() * 215;
      if (roadDist(x, z) < 5 || rectDist(x, z, BASE) < 3) continue;
      list.push([x, z, 0.3 + rnd() * 0.8, rnd()]);
    }
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    list.forEach(([x, z, s, r], i) => {
      q.setFromEuler(e.set(r * 3, r * 7, r * 5));
      m.compose(new THREE.Vector3(x, heightAt(x, z) + s * 0.2, z), q, new THREE.Vector3(s * 1.3, s * 0.8, s));
      inst.setMatrixAt(i, m);
    });
    inst.castShadow = inst.receiveShadow = true;
    this.scene.add(inst);
  }

  colliders() {
    const out = this.staticColliders.slice();
    for (const f of Object.values(this.fences)) if (f.group.visible) out.push(...f.colliders);
    return out;
  }

  update(dt) {
    this.grindSpin = Math.max(0, this.grindSpin - dt);
    this.wheel.rotation.x += dt * this.grindSpin * 25;
  }

  collectTargets(px, pz, out) {
    const g = this.game;
    const near = (p) => (p.x - px) ** 2 + (p.z - pz) ** 2 < 100;
    if (near(MARKET_POS)) {
      const total = g.inventoryValue();
      out.push({
        a: new THREE.Vector3(MARKET_POS.x - 2, 1, MARKET_POS.z + 0.2),
        b: new THREE.Vector3(MARKET_POS.x + 2, 1, MARKET_POS.z + 0.2),
        r: 0.9, reach: 4,
        label: total ? `[E] Продать груз: ${fmtMoney(total)}` : 'Приёмка: принесите древесину',
        sub: 'доски дороже брёвен · из кузова ×1.5',
        onUse: () => g.sellInventory(),
      });
    }
    if (near(GRIND_POS)) {
      const max = AXE.durability[lvl('axe')];
      out.push({
        a: new THREE.Vector3(GRIND_POS.x, 0.5, GRIND_POS.z),
        b: new THREE.Vector3(GRIND_POS.x, 1.3, GRIND_POS.z),
        r: 0.7,
        label: `[E] Наточить топор — ${SHARPEN_COST} ₽`,
        sub: `заточка ${Math.round(state.durability)}/${max}`,
        onUse: () => g.sharpen(),
      });
    }
    if (near(SHOP_POS)) {
      out.push({
        a: new THREE.Vector3(SHOP_POS.x, 1.5, SHOP_POS.z),
        b: new THREE.Vector3(SHOP_POS.x, 2.5, SHOP_POS.z),
        r: 0.9,
        label: '[E] Открыть магазин',
        onUse: () => g.ui.openShop(),
      });
    }
  }
}
