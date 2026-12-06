import * as THREE from 'three';
import { HIRE, WOODS } from './config.js';
import { lvl, itemValue } from './state.js';
import { heightAt } from './terrain.js';
import { MARKET_POS } from './world.js';
import { makeItemMesh } from './items.js';

const M = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const VEST = [0xe67e22, 0x16a085, 0x8e44ad];

class Lumberjack {
  constructor(scene, game, i) {
    this.game = game;
    this.i = i;
    this.state = 'idle';
    this.t = 0;
    this.tree = null;
    this.carry = null;
    this.pos = new THREE.Vector3(-3 + i * 3, 0, 16);
    this.target = new THREE.Vector3();
    const g = (this.group = new THREE.Group());
    this.legL = box(0.18, 0.8, 0.2, M(0x2c3e50), -0.12, 0.4, 0);
    this.legR = box(0.18, 0.8, 0.2, M(0x2c3e50), 0.12, 0.4, 0);
    this.legL.geometry.translate(0, -0.4, 0);
    this.legL.position.y = 0.8;
    this.legR.geometry = this.legL.geometry;
    this.legR.position.y = 0.8;
    g.add(this.legL, this.legR);
    g.add(box(0.55, 0.7, 0.32, M(VEST[i % 3]), 0, 1.15, 0));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), M(0xf1c27d)).translateY(1.68));
    g.add(box(0.42, 0.12, 0.42, M(0xc0392b), 0, 1.86, 0));
    this.arm = new THREE.Group();
    this.arm.position.set(0.36, 1.45, 0);
    this.arm.add(box(0.12, 0.6, 0.12, M(VEST[i % 3]), 0, -0.3, 0));
    const axe = new THREE.Group();
    axe.add(box(0.04, 0.7, 0.04, M(0x6b4a2b), 0, 0.15, 0));
    axe.add(box(0.03, 0.14, 0.24, M(0xaab0b6), 0, 0.45, 0.08));
    axe.position.set(0, -0.6, 0.05);
    axe.rotation.x = Math.PI / 2;
    this.arm.add(axe);
    g.add(this.arm);
    this.carryMesh = new THREE.Group();
    this.carryMesh.position.set(-0.2, 1.55, 0);
    g.add(this.carryMesh);
    scene.add(g);
  }

  _walkTo(dt) {
    const dx = this.target.x - this.pos.x;
    const dz = this.target.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) return true;
    const step = Math.min(d, HIRE.speed * dt);
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    this.group.rotation.y = Math.atan2(dx, dz);
    this.t += dt;
    const sw = Math.sin(this.t * 9) * 0.6;
    this.legL.rotation.x = sw;
    this.legR.rotation.x = -sw;
    this.arm.rotation.x = -sw * 0.5;
    return false;
  }

  _releaseTree() {
    if (this.tree && this.tree.reservedBy === this) this.tree.reservedBy = null;
    this.tree = null;
  }

  update(dt) {
    const g = this.game;
    const trees = g.trees;
    switch (this.state) {
      case 'idle': {
        const t = trees.findTree(this.pos.x, this.pos.z, (tr) => g.zoneUnlocked(tr.zone));
        if (!t) break;
        t.reservedBy = this;
        this.tree = t;
        const dx = this.pos.x - t.x;
        const dz = this.pos.z - t.z;
        const d = Math.hypot(dx, dz) || 1;
        const off = WOODS[t.wood].radius * 1.3 * t.scale + 0.7;
        this.target.set(t.x + (dx / d) * off, 0, t.z + (dz / d) * off);
        this.state = 'walk';
        break;
      }
      case 'walk': {
        const t = this.tree;
        if (!t || (t.state !== 'alive' && !(t.state === 'active' && trees.getActive(t)?.state === 'standing'))) {
          this._releaseTree();
          this.state = 'idle';
          break;
        }
        if (this._walkTo(dt)) {
          this.state = 'chop';
          this.t = 0;
          this.group.rotation.y = Math.atan2(t.x - this.pos.x, t.z - this.pos.z);
        }
        break;
      }
      case 'chop': {
        const t = this.tree;
        const at = trees.getActive(t);
        if (t.state !== 'alive' && !(at && at.state === 'standing')) {
          if (at && (at.state === 'falling' || at.state === 'fallen')) {
            this.state = 'waitFall';
          } else {
            this._releaseTree();
            this.state = 'idle';
          }
          break;
        }
        this.t += dt;
        const ph = (this.t % HIRE.chopInterval) / HIRE.chopInterval;
        this.arm.rotation.x = ph < 0.6 ? -2.6 * (ph / 0.6) : -2.6 + 2.6 * ((ph - 0.6) / 0.4) * 1.2;
        this.legL.rotation.x = this.legR.rotation.x = 0;
        if (this.t >= HIRE.chopInterval) {
          this.t -= HIRE.chopInterval;
          const dir = new THREE.Vector3(t.x - this.pos.x, 0, t.z - this.pos.z).normalize();
          const side = new THREE.Vector3(-dir.z, 0, dir.x);
          trees.hitTree(t, HIRE.power, side, 'npc');
        }
        break;
      }
      case 'waitFall': {
        const at = trees.getActive(this.tree);
        if (!at) {
          this._releaseTree();
          this.state = 'idle';
        } else if (at.state === 'fallen') {
          this.state = 'process';
          this.t = 0;
        }
        break;
      }
      case 'process': {
        this.t += dt;
        this.arm.rotation.x = -1.5 + Math.sin(this.t * 10) * 1.0;
        if (this.t >= HIRE.processTime) {
          const t = this.tree;
          const n = trees.consumeFallen(t);
          this._releaseTree();
          if (n > 0) {
            this.carry = { n, wood: t.wood };
            const m = makeItemMesh({ kind: 'log', wood: t.wood });
            m.rotation.y = Math.PI / 2;
            m.position.y = -0.1;
            this.carryMesh.add(m);
            this.target.set(MARKET_POS.x - 1.5 + this.i, 0, MARKET_POS.z + 2);
            this.state = 'toMarket';
          } else this.state = 'idle';
        }
        break;
      }
      case 'toMarket': {
        if (this._walkTo(dt)) {
          const value = itemValue({ kind: 'log', wood: this.carry.wood }) * this.carry.n;
          g.addMoney(value, false);
          g.ui.toast(`👷 Помощник продал ${this.carry.n} бр. (${WOODS[this.carry.wood].name.toLowerCase()}): +${value} ₽`, 'info');
          g.sfx.ding();
          this.carry = null;
          while (this.carryMesh.children.length) this.carryMesh.remove(this.carryMesh.children[0]);
          this.state = 'idle';
        }
        break;
      }
    }
    this.pos.y = heightAt(this.pos.x, this.pos.z);
    this.group.position.copy(this.pos);
  }
}

export class NpcManager {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.list = [];
    this.sync();
  }

  sync() {
    while (this.list.length < lvl('hire')) this.list.push(new Lumberjack(this.scene, this.game, this.list.length));
  }

  update(dt) {
    for (const n of this.list) n.update(dt);
  }
}
