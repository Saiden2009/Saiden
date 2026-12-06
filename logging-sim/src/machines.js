import * as THREE from 'three';
import { WOODS, ITEMS, UPGRADES } from './config.js';
import { state, lvl, bonus } from './state.js';
import { makeItemMesh, stackItems } from './items.js';
import { makeSign } from './signs.js';
import { clamp, fmtMoney } from './math.js';

export const MACHINE_DEFS = [
  {
    id: 'sawmill', name: 'Пилорама', x: -17, z: 8, inKind: 'log', inCount: 1, outKind: 'board',
    out: (wood) => WOODS[wood].boards, time: 3.5, tool: 'blade', unlock: null,
    hint: 'бревно → доски',
  },
  {
    id: 'lathe', name: 'Оцилиндровка', x: -17, z: -7, inKind: 'log', inCount: 1, outKind: 'round',
    out: () => 1, time: 4.5, tool: 'lathe', unlock: 'lathe',
    hint: 'бревно → оцилиндрованное бревно',
  },
  {
    id: 'workshop', name: 'Столярный цех', x: 17, z: -7, inKind: 'board', inCount: 4, outKind: 'furniture',
    out: () => 1, time: 7, tool: 'press', unlock: 'workshop',
    hint: '4 доски → мебель',
  },
];

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const WOOD_MAT = M(0x7a5a3a);
const DARK_MAT = M(0x2d2d2d);
const METAL_MAT = M(0xbfc5c9, { metalness: 0.6, roughness: 0.35, flatShading: false });
const ROOF_MAT = M(0x8b3a2b);
const CONCRETE_MAT = M(0x9a9a92);

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

class Machine {
  constructor(def, scene, game) {
    this.def = def;
    this.game = game;
    const saved = (state.machines[def.id] ||= { queue: [], output: [], current: null, progress: 0 });
    this.saved = saved;
    this.queue = saved.queue;
    this.output = saved.output;
    this.flying = [];
    this.toolSpin = 0;

    this.root = new THREE.Group();
    this.root.position.set(def.x, 0, def.z);
    scene.add(this.root);

    this.body = new THREE.Group();
    this.root.add(this.body);
    this._build();

    this.placeholder = new THREE.Group();
    this.placeholder.add(box(10, 0.15, 3, CONCRETE_MAT, 1.4, 0.07, 0));
    const up = UPGRADES.find((u) => u.id === def.unlock);
    this.lockSign = makeSign([`🔒 ${def.name}`, up ? `${fmtMoney(up.costs[0])} — магазин [M]` : ''], { w: 4, h: 1.3, bg: '#444', fg: '#fff' });
    this.lockSign.position.set(1.4, 1.6, 1.6);
    const post = box(0.12, 1.6, 0.12, WOOD_MAT, 1.4, 0.8, 1.55);
    this.placeholder.add(this.lockSign, post);
    this.root.add(this.placeholder);

    this.currentMesh = null;
    if (saved.current) this._showCurrent();
    this._rebuildRack();
    this._rebuildPile();
  }

  get unlocked() {
    return !this.def.unlock || lvl(this.def.unlock) > 0;
  }

  get collider() {
    const { x, z } = this.def;
    return { x0: x - 5.8, x1: x + 8.6, z0: z - 1.3, z1: z + 1.3 };
  }

  speed() {
    let s = 1;
    if (this.def.id === 'sawmill' && lvl('sawmill2') > 0) s *= 2;
    s *= 1 + 0.5 * bonus('saw');
    return s;
  }

  _build() {
    const b = this.body;
    const def = this.def;
    // станина
    b.add(box(6.4, 0.9, 1.5, WOOD_MAT, 0, 0.45, 0));
    b.add(box(6.4, 0.05, 1.2, METAL_MAT, 0, 0.92, 0));
    // стеллаж для входа
    for (const zz of [-0.6, 0.6]) b.add(box(2.6, 0.25, 0.15, WOOD_MAT, -4.6, 0.12, zz));
    this.rack = new THREE.Group();
    this.rack.position.set(-4.6, 0.25, 0);
    b.add(this.rack);
    // инструмент
    this.tool = new THREE.Group();
    if (def.tool === 'blade') {
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 28), METAL_MAT);
      blade.rotation.x = Math.PI / 2;
      blade.castShadow = true;
      this.spinner = blade;
      this.spinAxis = 'y';
      this.tool.add(blade);
      this.tool.position.set(0, 1.1, 0);
      b.add(box(1.7, 0.5, 0.3, M(0xd35400), 0, 2.0, 0));
      b.add(box(0.15, 1.3, 0.15, DARK_MAT, 0, 1.6, -0.5));
      if (def.id === 'sawmill') {
        // второй станок — виден после покупки
        this.blade2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 24), METAL_MAT);
        this.blade2.rotation.x = Math.PI / 2;
        this.blade2.position.set(1.3, 1.05, 0);
        b.add(this.blade2);
      }
    } else if (def.tool === 'lathe') {
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), METAL_MAT);
      spindle.rotation.z = Math.PI / 2;
      this.spinner = spindle;
      this.spinAxis = 'y';
      this.tool.add(spindle);
      this.tool.position.set(0, 1.35, 0);
      b.add(box(0.5, 0.9, 0.9, M(0x2e86c1), -2.1, 1.35, 0));
      b.add(box(0.5, 0.9, 0.9, M(0x2e86c1), 2.1, 1.35, 0));
      b.add(box(0.4, 0.4, 0.4, M(0xd35400), 0, 1.9, -0.4));
    } else {
      // пресс
      for (const xx of [-1, 1]) b.add(box(0.2, 2.6, 0.2, DARK_MAT, xx, 1.3, -0.5));
      b.add(box(2.4, 0.3, 0.4, DARK_MAT, 0, 2.6, -0.5));
      const head = box(1.8, 0.35, 1.1, M(0x27ae60), 0, 2.0, 0);
      this.pressHead = head;
      this.tool.add(head);
      this.tool.position.set(0, 0, 0);
    }
    b.add(this.tool);
    // конвейер
    b.add(box(3.2, 0.12, 0.9, DARK_MAT, 4.8, 0.95, 0));
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), METAL_MAT);
      r.rotation.x = Math.PI / 2;
      r.position.set(3.4 + i * 0.7, 1.02, 0);
      b.add(r);
    }
    for (const xx of [3.4, 6.2]) b.add(box(0.12, 0.9, 0.7, DARK_MAT, xx, 0.45, 0));
    // куча выхода
    this.pile = new THREE.Group();
    this.pile.position.set(7.4, 0, 0);
    b.add(this.pile);
    b.add(box(0.1, 0.4, 2.2, WOOD_MAT, 8.5, 0.2, 0));
    // навес
    for (const xx of [-3.5, 3.5]) for (const zz of [-1.3, 1.3]) b.add(box(0.15, 3.2, 0.15, WOOD_MAT, xx, 1.6, zz));
    const roof = box(8.2, 0.15, 3.6, ROOF_MAT, 0, 3.3, 0);
    roof.rotation.x = 0.08;
    b.add(roof);
    const sign = makeSign([def.name, def.hint], { w: 3.6, h: 1 });
    sign.position.set(0, 3.95, 1.0);
    b.add(sign);
  }

  _showCurrent() {
    const c = this.saved.current;
    if (this.currentMesh) this.body.remove(this.currentMesh);
    const item = c.items[0];
    this.currentMesh = makeItemMesh(item);
    this.currentMesh.position.set(-3, 0.95, 0);
    this.body.add(this.currentMesh);
  }

  _rebuildRack() {
    stackItems(this.rack, this.queue, { maxVisible: 15, perLayer: 3 });
  }

  _rebuildPile() {
    stackItems(this.pile, this.output, { maxVisible: 45, perLayer: 3, alongZ: true });
  }

  update(dt) {
    const unlocked = this.unlocked;
    this.body.visible = unlocked;
    this.placeholder.visible = !unlocked;
    if (!unlocked) return;
    if (this.blade2) this.blade2.visible = lvl('sawmill2') > 0;

    const s = this.saved;
    if (!s.current) {
      const need = this.def.inCount;
      if (this.queue.length >= need) {
        const items = this.queue.splice(0, need);
        s.current = { items, wood: items[0].wood };
        s.progress = 0;
        this._showCurrent();
        this._rebuildRack();
      }
    }
    let working = false;
    if (s.current) {
      working = true;
      s.progress += (dt * this.speed()) / this.def.time;
      const p = clamp(s.progress, 0, 1);
      if (this.currentMesh) {
        if (this.def.tool === 'press') {
          this.currentMesh.position.set(-0.8, 0.95, 0);
          this.currentMesh.scale.y = 1 - 0.3 * Math.abs(Math.sin(p * Math.PI * 3));
        } else {
          this.currentMesh.position.x = -3.6 + p * 3.6;
        }
      }
      if (s.progress >= 1) {
        const n = this.def.out(s.current.wood);
        for (let i = 0; i < n; i++) {
          const item = { kind: this.def.outKind, wood: s.current.wood };
          const mesh = makeItemMesh(item);
          mesh.position.set(1, 1.0, 0);
          this.body.add(mesh);
          this.flying.push({ item, mesh, t: -i * 0.3 });
        }
        if (this.currentMesh) this.body.remove(this.currentMesh);
        this.currentMesh = null;
        s.current = null;
        s.progress = 0;
      }
    }
    this.working = working;

    // анимация инструмента
    const target = working ? 30 : 0;
    this.toolSpin += (target - this.toolSpin) * Math.min(1, dt * 2);
    if (this.spinner) {
      this.spinner.rotation[this.spinAxis] += this.toolSpin * dt;
    }
    if (this.blade2 && this.blade2.visible) this.blade2.rotation.y += this.toolSpin * dt * 1.2;
    if (this.pressHead) {
      const ph = working ? (Math.sin(performance.now() / 180) * 0.5 + 0.5) : 1;
      this.pressHead.position.y = 1.35 + ph * 0.65;
    }

    // вылет продукции по конвейеру
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const t = clamp(f.t, 0, 1);
      f.mesh.visible = f.t >= 0;
      f.mesh.rotation.y = Math.PI / 2;
      f.mesh.position.set(1 + t * 5.6, 1.0 + Math.sin(t * Math.PI) * 0.15 - (t > 0.9 ? (t - 0.9) * 6 : 0), 0);
      if (f.t >= 1) {
        this.body.remove(f.mesh);
        this.output.push(f.item);
        this.flying.splice(i, 1);
        this._rebuildPile();
        this.game.sfx.thunk(this.game.volAt(this.pile.getWorldPosition(new THREE.Vector3())) * 0.5);
      }
    }
  }

  deposit() {
    const g = this.game;
    const taken = g.takeFromInventory((it) => it.kind === this.def.inKind);
    if (!taken.length) {
      g.sfx.error();
      g.ui.toast(`Нужно: ${ITEMS[this.def.inKind].plural.toLowerCase()}`, 'warn');
      return;
    }
    this.queue.push(...taken);
    this._rebuildRack();
    g.sfx.thunk(1);
  }

  collect() {
    const g = this.game;
    let n = 0;
    while (this.output.length && g.canCarry(this.output[this.output.length - 1])) {
      g.state.inventory.push(this.output.pop());
      n++;
    }
    if (!n) {
      g.sfx.error();
      g.ui.toast('Нет места — разгрузитесь или улучшите переноску [M]', 'warn');
      return;
    }
    this._rebuildPile();
    g.sfx.thunk(1);
  }

  collectTargets(px, pz, out) {
    const { x, z } = this.def;
    if ((x - px) ** 2 + (z - pz) ** 2 > 18 * 18) return;
    if (!this.unlocked) return;
    const inName = ITEMS[this.def.inKind].plural.toLowerCase();
    const outName = ITEMS[this.def.outKind].plural.toLowerCase();
    const qLen = this.queue.length + (this.saved.current ? this.def.inCount : 0);
    out.push({
      a: new THREE.Vector3(x - 5.6, 0.4, z),
      b: new THREE.Vector3(x - 3.6, 0.4, z),
      r: 1.3, reach: 4.2,
      label: `[E] ${this.def.name}: загрузить ${inName}`,
      sub: `в очереди: ${qLen}${this.def.inCount > 1 ? ` (по ${this.def.inCount} шт.)` : ''}`,
      onUse: () => this.deposit(),
    });
    out.push({
      a: new THREE.Vector3(x + 6.4, 0.3, z - 1),
      b: new THREE.Vector3(x + 8.4, 0.3, z + 1),
      r: 1.4, reach: 4.2,
      label: this.output.length ? `[E] Забрать ${outName} (${this.output.length})` : `Здесь появятся ${outName}`,
      onUse: () => (this.output.length ? this.collect() : this.game.sfx.error()),
    });
  }
}

export class Machines {
  constructor(scene, game) {
    this.list = MACHINE_DEFS.map((d) => new Machine(d, scene, game));
    this.game = game;
  }

  get(id) {
    return this.list.find((m) => m.def.id === id);
  }

  update(dt) {
    let saw = 0;
    for (const m of this.list) {
      m.update(dt);
      if (m.working) saw = Math.max(saw, this.game.volAt(m.root.position, 35));
    }
    this.game.sfx.setSaw(saw);
  }

  colliders() {
    return this.list.map((m) => m.collider);
  }

  collectTargets(px, pz, out) {
    for (const m of this.list) m.collectTargets(px, pz, out);
  }
}
