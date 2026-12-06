import * as THREE from 'three';
import { WOODS, ITEMS } from './config.js';
import { heightAt } from './terrain.js';

export const LOG_LEN = 2.4;

const geoCache = new Map();
const matCache = new Map();

function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}

function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// Габариты для укладки в штабели: w — ширина поперёк, h — высота слоя
export const STACK = {
  log: { w: 0.5, h: 0.42 },
  round: { w: 0.44, h: 0.4 },
  board: { w: 0.32, h: 0.055 },
  furniture: { w: 0.6, h: 0.82 },
};

/** Меш предмета. Длинная ось — X. Нижняя грань — на y = 0. */
export function makeItemMesh(item) {
  const w = WOODS[item.wood];
  let mesh;
  switch (item.kind) {
    case 'log': {
      const r = Math.min(0.21, w.radius * 0.75);
      const g = geo('log' + item.wood, () => {
        const c = new THREE.CylinderGeometry(r, r * 1.08, LOG_LEN, 8);
        c.rotateZ(Math.PI / 2);
        c.translate(0, r, 0);
        return c;
      });
      mesh = new THREE.Mesh(g, [mat(w.trunk), mat(0xd8b47c), mat(0xd8b47c)]);
      break;
    }
    case 'board': {
      const g = geo('board', () => {
        const b = new THREE.BoxGeometry(LOG_LEN, 0.05, 0.28);
        b.translate(0, 0.025, 0);
        return b;
      });
      mesh = new THREE.Mesh(g, mat(w.plank));
      break;
    }
    case 'round': {
      const g = geo('round', () => {
        const c = new THREE.CylinderGeometry(0.19, 0.19, LOG_LEN, 14);
        c.rotateZ(Math.PI / 2);
        c.translate(0, 0.19, 0);
        return c;
      });
      const col = new THREE.Color(w.plank).offsetHSL(0, 0.05, 0.05).getHex();
      mesh = new THREE.Mesh(g, [mat(col, { flatShading: false, roughness: 0.6 }), mat(0xe8c890), mat(0xe8c890)]);
      break;
    }
    case 'furniture': {
      // Комод: корпус + ящики
      const g = new THREE.Group();
      const body = new THREE.Mesh(geo('furnBody', () => new THREE.BoxGeometry(0.9, 0.8, 0.5).translate(0, 0.4, 0)), mat(new THREE.Color(w.plank).multiplyScalar(0.8).getHex()));
      const drawerGeo = geo('furnDrawer', () => new THREE.BoxGeometry(0.8, 0.2, 0.04));
      g.add(body);
      for (let i = 0; i < 3; i++) {
        const d = new THREE.Mesh(drawerGeo, mat(w.plank));
        d.position.set(0, 0.17 + i * 0.24, 0.26);
        const knob = new THREE.Mesh(geo('knob', () => new THREE.BoxGeometry(0.08, 0.04, 0.04)), mat(0x333333));
        knob.position.set(0, 0.17 + i * 0.24, 0.29);
        g.add(d, knob);
      }
      g.traverse((o) => (o.castShadow = true));
      return g;
    }
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Уложить предметы штабелем в group (локально, центр в 0). */
export function stackItems(group, items, { maxVisible = 40, perLayer = 3, alongZ = false } = {}) {
  while (group.children.length) group.remove(group.children[0]);
  const n = Math.min(items.length, maxVisible);
  let y = 0;
  let i = 0;
  while (i < n) {
    const kind = items[i].kind;
    const S = STACK[kind];
    const per = kind === 'board' ? perLayer + 1 : perLayer;
    for (let k = 0; k < per && i < n && items[i].kind === kind; k++, i++) {
      const m = makeItemMesh(items[i]);
      const off = (k - (per - 1) / 2) * S.w;
      if (alongZ) {
        m.rotation.y = Math.PI / 2;
        m.position.set(off, y, 0);
      } else {
        m.position.set(0, y, off);
      }
      group.add(m);
    }
    y += S.h;
  }
}

export function itemLabel(item) {
  return `${ITEMS[item.kind].name} (${WOODS[item.wood].name.toLowerCase()})`;
}

/** Предметы, лежащие на земле. */
export class ItemSystem {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.ground = [];
  }

  spawn(item, x, y, z, rotY = 0) {
    const mesh = makeItemMesh(item);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.scene.add(mesh);
    const rec = { item, mesh, vy: 0, resting: false };
    this.ground.push(rec);
    return rec;
  }

  remove(rec) {
    const i = this.ground.indexOf(rec);
    if (i >= 0) this.ground.splice(i, 1);
    this.scene.remove(rec.mesh);
  }

  update(dt) {
    for (const r of this.ground) {
      if (r.resting) continue;
      const p = r.mesh.position;
      const h = heightAt(p.x, p.z);
      r.vy -= 18 * dt;
      p.y += r.vy * dt;
      if (p.y <= h) {
        p.y = h;
        if (Math.abs(r.vy) > 3) {
          r.vy = -r.vy * 0.25;
          this.game.sfx.thunk(this.game.volAt(p) * 0.6);
        } else {
          r.vy = 0;
          r.resting = true;
        }
      }
    }
  }

  collectTargets(px, pz, out) {
    for (const r of this.ground) {
      const p = r.mesh.position;
      const dx = p.x - px;
      const dz = p.z - pz;
      if (dx * dx + dz * dz > 49) continue;
      const half = r.item.kind === 'furniture' ? 0.3 : LOG_LEN / 2;
      const ax = Math.cos(r.mesh.rotation.y) * half;
      const az = -Math.sin(r.mesh.rotation.y) * half;
      const y = p.y + 0.2;
      out.push({
        a: new THREE.Vector3(p.x - ax, y, p.z - az),
        b: new THREE.Vector3(p.x + ax, y, p.z + az),
        r: 0.5,
        label: `[E] Поднять: ${itemLabel(r.item)}`,
        onUse: () => this.game.pickupGround(r),
      });
    }
  }
}
