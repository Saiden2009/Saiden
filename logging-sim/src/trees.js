import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WOODS, TREE } from './config.js';
import { ZONES, BOUNDS, heightAt, roadDist } from './terrain.js';
import { mulberry32, rand, easeInCubic, clamp } from './math.js';

const UP = new THREE.Vector3(0, 1, 0);
const GOLD_TRUNK = 0xc9971c;
const GOLD_CROWN = 0xffd23f;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _v = new THREE.Vector3();

function buildGeos(w) {
  const h = w.height;
  const trunk = new THREE.CylinderGeometry(w.radius * 0.5, w.radius * 1.3, h, 7);
  trunk.translate(0, h / 2, 0);
  const parts = [];
  if (w.id === 'birch') {
    const a = new THREE.IcosahedronGeometry(1.5, 0);
    a.scale(1, 1.5, 1);
    a.translate(0, h * 0.68, 0);
    const b = new THREE.IcosahedronGeometry(1.1, 0);
    b.scale(1, 1.4, 1);
    b.translate(0.3, h * 0.92, 0.2);
    parts.push(a, b);
  } else if (w.id === 'pine') {
    const cones = [
      [2.4, 3.6, 0.42],
      [1.9, 3.2, 0.6],
      [1.4, 2.8, 0.77],
      [0.8, 2.2, 0.93],
    ];
    for (const [r, ch, y] of cones) {
      const c = new THREE.ConeGeometry(r, ch, 7);
      c.translate(0, h * y, 0);
      parts.push(c);
    }
  } else {
    const blobs = [
      [3.4, 0, 0.72, 0],
      [2.6, 2.2, 0.62, 0.8],
      [2.5, -1.9, 0.66, -1.2],
      [2.3, 0.4, 0.88, -0.3],
    ];
    for (const [r, x, y, z] of blobs) {
      const d = new THREE.DodecahedronGeometry(r, 0);
      d.translate(x, h * y, z);
      parts.push(d);
    }
  }
  const crown = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  return { trunk, crown };
}

export class TreeSystem {
  constructor(scene, game) {
    this.scene = scene;
    this.game = game;
    this.trees = [];
    this.active = new Map();
    this.sparkles = new Map();
    this.geos = {};
    this.meshes = {};
    this.dirty = new Set();
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    this.crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
    this.notchMat = new THREE.MeshStandardMaterial({ color: 0xf0d6a0, roughness: 1 });
    this.ringMat = new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 1 });
    this.sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    this.sparkleGeo = new THREE.OctahedronGeometry(0.35, 0);
    this.activeMats = new Map();

    this._generate();

    for (const id of Object.keys(WOODS)) {
      const list = this.trees.filter((t) => t.wood === id);
      list.forEach((t, i) => (t.idx = i));
      this.geos[id] = buildGeos(WOODS[id]);
      const trunk = new THREE.InstancedMesh(this.geos[id].trunk, this.trunkMat, list.length);
      const crown = new THREE.InstancedMesh(this.geos[id].crown, this.crownMat, list.length);
      trunk.castShadow = crown.castShadow = true;
      trunk.receiveShadow = crown.receiveShadow = true;
      this.meshes[id] = { trunk, crown };
      scene.add(trunk, crown);
    }
    const stumpGeo = new THREE.CylinderGeometry(1, 1.15, 1, 7);
    stumpGeo.translate(0, 0.5, 0);
    this.stumps = new THREE.InstancedMesh(stumpGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), this.trees.length);
    this.stumps.castShadow = true;
    scene.add(this.stumps);

    for (const t of this.trees) {
      this._applyColors(t);
      this._applyMatrix(t);
      this._syncSparkle(t);
    }
    this._flush();
  }

  _generate() {
    const rnd = mulberry32(1337);
    let id = 0;
    const placed = [];
    const ok = (x, z, sp) => {
      for (const p of placed) {
        const s = Math.min(sp, p.sp);
        if ((p.x - x) ** 2 + (p.z - z) ** 2 < s * s) return false;
      }
      return true;
    };
    const add = (wood, x, z, choppable, zone, sp) => {
      placed.push({ x, z, sp });
      this.trees.push({
        id: id++, wood, x, z, y: heightAt(x, z), rotY: rnd() * Math.PI * 2,
        scale: choppable ? 0.88 + rnd() * 0.25 : 0.9 + rnd() * 0.5,
        state: 'alive', grow: 1, timer: 0, golden: false, choppable, zone,
        reservedBy: null, idx: 0, stump: false, tint: rnd(),
      });
    };
    for (const Z of ZONES) {
      const area = (Z.x1 - Z.x0) * (Z.z1 - Z.z0);
      const tries = Math.round((area / (Z.spacing * Z.spacing)) * 2.2);
      for (let i = 0; i < tries; i++) {
        const x = Z.x0 + 2 + rnd() * (Z.x1 - Z.x0 - 4);
        const z = Z.z0 + 2 + rnd() * (Z.z1 - Z.z0 - 4);
        if (roadDist(x, z) < 6) continue;
        if (!ok(x, z, Z.spacing)) continue;
        add(Z.wood, x, z, true, Z.id, Z.spacing);
      }
    }
    // Декоративный лес за границей карты
    for (let i = 0; i < 1400; i++) {
      const x = -215 + rnd() * 430;
      const z = -230 + rnd() * 370;
      const out = x < BOUNDS.x0 - 3 || x > BOUNDS.x1 + 3 || z < BOUNDS.z0 - 3 || z > BOUNDS.z1 + 3;
      if (!out || !ok(x, z, 8)) continue;
      const wood = x < -60 ? 'pine' : x > 60 ? (rnd() < 0.6 ? 'oak' : 'pine') : rnd() < 0.5 ? 'birch' : 'pine';
      add(wood, x, z, false, null, 8);
    }
    for (const t of this.trees) if (t.choppable && rnd() < TREE.goldenChance) t.golden = true;
  }

  _applyColors(t) {
    const m = this.meshes[t.wood];
    const w = WOODS[t.wood];
    m.trunk.setColorAt(t.idx, _c.setHex(t.golden ? GOLD_TRUNK : w.trunk));
    _c.setHex(t.golden ? GOLD_CROWN : w.crown);
    if (!t.golden) _c.offsetHSL((t.tint - 0.5) * 0.04, 0, (t.tint - 0.5) * 0.08);
    m.crown.setColorAt(t.idx, _c);
    this.stumps.setColorAt(t.id, _c.setHex(t.golden ? GOLD_TRUNK : w.trunk));
    this.dirty.add(t.wood);
    this.dirty.add('colors');
  }

  _applyMatrix(t) {
    const m = this.meshes[t.wood];
    let s = 0;
    if (t.state === 'alive') s = t.scale;
    else if (t.state === 'growing') s = t.scale * t.grow;
    _q.setFromAxisAngle(UP, t.rotY);
    _p.set(t.x, t.y, t.z);
    _s.setScalar(s);
    _m.compose(_p, _q, _s);
    m.trunk.setMatrixAt(t.idx, _m);
    m.crown.setMatrixAt(t.idx, _m);
    const w = WOODS[t.wood];
    const sr = t.stump ? w.radius * 1.3 * t.scale : 0;
    _s.set(sr, t.stump ? 0.45 : 0, sr);
    _m.compose(_p, _q, _s);
    this.stumps.setMatrixAt(t.id, _m);
    this.dirty.add(t.wood);
    this.dirty.add('stumps');
  }

  _flush() {
    for (const d of this.dirty) {
      if (d === 'stumps') this.stumps.instanceMatrix.needsUpdate = true;
      else if (d === 'colors') {
        this.stumps.instanceColor.needsUpdate = true;
        for (const id in this.meshes) {
          this.meshes[id].trunk.instanceColor.needsUpdate = true;
          this.meshes[id].crown.instanceColor.needsUpdate = true;
        }
      } else {
        this.meshes[d].trunk.instanceMatrix.needsUpdate = true;
        this.meshes[d].crown.instanceMatrix.needsUpdate = true;
      }
    }
    this.dirty.clear();
  }

  _syncSparkle(t) {
    const want = t.golden && t.state === 'alive';
    const has = this.sparkles.get(t.id);
    if (want && !has) {
      const m = new THREE.Mesh(this.sparkleGeo, this.sparkleMat);
      m.position.set(t.x, t.y + WOODS[t.wood].height * t.scale + 1.5, t.z);
      this.scene.add(m);
      this.sparkles.set(t.id, m);
    } else if (!want && has) {
      this.scene.remove(has);
      this.sparkles.delete(t.id);
    }
  }

  _mat(kind, color) {
    const key = kind + color;
    if (!this.activeMats.has(key)) {
      this.activeMats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }));
    }
    return this.activeMats.get(key);
  }

  /** Превращает дерево из инстанса в отдельный объект, который можно наклонять. */
  _activate(t, dir) {
    const w = WOODS[t.wood];
    t.state = 'active';
    this._applyMatrix(t);
    this._syncSparkle(t);
    const g = new THREE.Group();
    g.position.set(t.x, t.y, t.z);
    const inner = new THREE.Group();
    inner.rotation.y = t.rotY;
    inner.scale.setScalar(t.scale);
    const trunkCol = t.golden ? GOLD_TRUNK : w.trunk;
    const crownCol = t.golden ? GOLD_CROWN : w.crown;
    const trunk = new THREE.Mesh(this.geos[t.wood].trunk, this._mat('t', trunkCol));
    const crown = new THREE.Mesh(this.geos[t.wood].crown, this._mat('c', crownCol));
    trunk.castShadow = crown.castShadow = true;
    inner.add(trunk, crown);
    g.add(inner);
    // Зарубка — светлый клин на стороне падения
    const notch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.notchMat);
    const r = w.radius * 1.2 * t.scale;
    notch.rotation.y = Math.atan2(dir.x, dir.z);
    notch.userData.r = r;
    notch.scale.set(r * 1.4, 0.28, 0.001);
    notch.position.set(dir.x * r, 0.7, dir.z * r);
    g.add(notch);
    this.scene.add(g);
    const axis = new THREE.Vector3().crossVectors(UP, dir).normalize();
    const at = {
      tree: t, group: g, inner, trunk, crown, notch, dir: dir.clone(), axis,
      lean: 0, wobble: 0, hp: w.hits, dmg: 0, state: 'standing', fallT: 0, angle: 0, target: Math.PI / 2,
      delimb: 0, delimbHP: w.hits * TREE.delimbFactor,
      cut: 0, cutHP: w.hits * TREE.cutFactor, cutsDone: 0, cutsReq: Math.max(1, w.logs - 1),
    };
    this.active.set(t.id, at);
    return at;
  }

  /** Удар по стоящему дереву. by: 'player' | 'npc'. */
  hitTree(t, power, dir, by) {
    let at = this.active.get(t.id);
    if (!at) {
      if (t.state !== 'alive') return null;
      at = this._activate(t, dir);
    }
    if (at.state !== 'standing') return at;
    const g = this.game;
    at.dmg += power;
    at.lean = Math.min(
      at.lean + THREE.MathUtils.degToRad(rand(TREE.leanMinDeg, TREE.leanMaxDeg)),
      THREE.MathUtils.degToRad(TREE.maxLeanDeg)
    );
    at.wobble = 0.05;
    const frac = clamp(at.dmg / at.hp, 0, 1);
    const n = at.notch;
    const depth = n.userData.r * 1.3 * frac;
    n.scale.z = Math.max(0.001, depth);
    n.position.set(at.dir.x * (n.userData.r - depth / 2 + 0.02), 0.7, at.dir.z * (n.userData.r - depth / 2 + 0.02));
    const vol = g.volAt(_v.set(t.x, t.y + 1, t.z));
    g.sfx.chop(vol, by === 'npc' ? 0.9 : 1);
    _v.set(t.x + at.dir.x * 0.4, t.y + 0.9, t.z + at.dir.z * 0.4);
    g.particles.spawn(_v, 6, [0xf0d6a0, 0xd8b47c, WOODS[t.wood].trunk], { speed: 2.5, up: 3, life: 0.9, size: 0.07 });
    if (at.dmg >= at.hp) {
      at.state = 'falling';
      at.fallT = 0;
      t.stump = true;
      this._applyMatrix(t);
      // угол лёжа с учётом рельефа
      const w = WOODS[t.wood];
      const L = w.height * t.scale * 0.7;
      const tipH = heightAt(t.x + at.dir.x * L, t.z + at.dir.z * L);
      at.target = Math.PI / 2 - Math.atan2(tipH - t.y + w.radius * 0.6, L);
      g.sfx.crack(vol);
      g.onTreeFelled(t, by);
    }
    return at;
  }

  update(dt) {
    for (const t of this.trees) {
      if (t.state === 'stump') {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = 'growing';
          t.stump = false;
          t.grow = 0.05;
          t.golden = Math.random() < TREE.goldenChance;
          this._applyColors(t);
          this._applyMatrix(t);
        }
      } else if (t.state === 'growing') {
        t.grow = Math.min(1, t.grow + dt / TREE.growTime);
        if (t.grow >= 1) {
          t.state = 'alive';
          this._syncSparkle(t);
        }
        this._applyMatrix(t);
      }
    }

    for (const at of this.active.values()) this._updateActive(at, dt);

    const time = performance.now() / 1000;
    for (const [id, m] of this.sparkles) {
      m.rotation.y = time * 2;
      m.rotation.x = time;
      const t = this.trees[id];
      m.position.y = t.y + WOODS[t.wood].height * t.scale + 1.5 + Math.sin(time * 2 + id) * 0.3;
    }
    this._flush();
  }

  _updateActive(at, dt) {
    const g = this.game;
    const t = at.tree;
    if (at.state === 'standing') {
      at.wobble *= Math.exp(-6 * dt);
      at.angle = at.lean + Math.sin(performance.now() / 40) * at.wobble * 0.3;
    } else if (at.state === 'falling') {
      at.fallT += dt;
      const ft = TREE.fallTime;
      if (at.fallT < ft) {
        at.angle = at.lean + (at.target - at.lean) * easeInCubic(at.fallT / ft);
      } else {
        const bt = (at.fallT - ft) / 0.4;
        at.angle = at.target - Math.sin(Math.min(bt, 1) * Math.PI) * 0.06 * (1 - Math.min(bt, 1));
        if (!at.landed) {
          at.landed = true;
          const w = WOODS[t.wood];
          const L = w.height * t.scale;
          _v.set(t.x + at.dir.x * L * 0.7, t.y + 0.5, t.z + at.dir.z * L * 0.7);
          const vol = g.volAt(_v);
          g.sfx.fall(vol);
          g.sfx.leaves(vol);
          g.particles.spawn(_v, 30, [0x9b8f6a, 0x7f7556, WOODS[t.wood].crown], { speed: 4, up: 2.5, life: 1.4, size: 0.12, gravity: 3, spread: 2 });
          g.shake(clamp(1 - g.distTo(_v) / 25, 0, 1) * 0.35);
        }
        if (bt >= 1) {
          at.state = 'fallen';
          at.angle = at.target;
        }
      }
    }
    at.group.quaternion.setFromAxisAngle(at.axis, at.angle);
  }

  /** Ось лежащего ствола в мировых координатах (длина = высоте дерева). */
  _trunkAxis(at, out) {
    const t = at.tree;
    return out.copy(UP).applyQuaternion(at.group.quaternion).multiplyScalar(WOODS[t.wood].height * t.scale);
  }

  collectTargets(px, pz, out) {
    for (const t of this.trees) {
      if (!t.choppable || t.state !== 'alive') continue;
      const dx = t.x - px;
      const dz = t.z - pz;
      if (dx * dx + dz * dz > 36) continue;
      out.push(this._standingTarget(t));
    }
    for (const at of this.active.values()) {
      const t = at.tree;
      const dx = t.x - px;
      const dz = t.z - pz;
      const L = WOODS[t.wood].height * t.scale + 6;
      if (dx * dx + dz * dz > L * L) continue;
      if (at.state === 'standing') out.push(this._standingTarget(t));
      else if (at.state === 'fallen') out.push(this._fallenTarget(at));
    }
  }

  _standingTarget(t) {
    const g = this.game;
    const w = WOODS[t.wood];
    const at = this.active.get(t.id);
    const a = new THREE.Vector3(t.x, t.y, t.z);
    const b = new THREE.Vector3(t.x, t.y + 3, t.z);
    const r = w.radius * 1.3 * t.scale + 0.25;
    if (!g.zoneUnlocked(t.zone)) {
      return {
        a, b, r,
        label: `🔒 ${w.name}: участок не куплен`,
        sub: 'Купите участок в магазине [M]',
        onUse: () => g.sfx.error(),
      };
    }
    const power = g.axePower();
    const remaining = at ? at.hp - at.dmg : w.hits;
    return {
      a, b, r, hold: true,
      label: `[ЛКМ] Рубить: ${w.name}${t.golden ? ' ✨ золотая!' : ''}`,
      sub: `осталось ~${Math.max(1, Math.ceil(remaining / power - 1e-6))} уд.`,
      progress: at ? at.dmg / at.hp : 0,
      onHit: (p) => this.hitTree(t, p, g.playerRight(), 'player'),
    };
  }

  _fallenTarget(at) {
    const t = at.tree;
    const w = WOODS[t.wood];
    const axis = this._trunkAxis(at, new THREE.Vector3());
    const base = at.group.position;
    const a = base.clone().addScaledVector(axis, 0.04);
    const b = base.clone().addScaledVector(axis, 0.95);
    if (at.delimb < at.delimbHP) {
      return {
        a, b, r: 1.3, hold: true,
        label: `[ЛКМ] Обрубить ветки: ${w.name}`,
        sub: 'потом — распил на брёвна',
        progress: at.delimb / at.delimbHP,
        onHit: (p) => this._hitDelimb(at, p),
      };
    }
    return {
      a, b, r: Math.max(0.6, w.radius * 1.3 * t.scale + 0.35), hold: true,
      label: `[ЛКМ] Распилить на брёвна: рез ${at.cutsDone + 1}/${at.cutsReq}`,
      sub: `${w.logs} бревна с дерева`,
      progress: (at.cutsDone + at.cut / at.cutHP) / at.cutsReq,
      onHit: (p) => this._hitCut(at, p),
    };
  }

  _hitDelimb(at, power) {
    const g = this.game;
    const t = at.tree;
    at.delimb += power;
    const frac = clamp(at.delimb / at.delimbHP, 0, 1);
    at.crown.scale.setScalar(1 - 0.75 * frac);
    const axis = this._trunkAxis(at, new THREE.Vector3());
    _v.copy(at.group.position).addScaledVector(axis, rand(0.5, 0.9));
    _v.y += 0.6;
    const vol = g.volAt(_v);
    g.sfx.chop(vol * 0.7, 1.3);
    g.sfx.leaves(vol);
    g.particles.spawn(_v, 14, [WOODS[t.wood].crown, 0x6b8f3a, WOODS[t.wood].trunk], { speed: 3, up: 3, life: 1.5, size: 0.1, gravity: 4, spread: 1.2 });
    if (frac >= 1) {
      at.crown.visible = false;
      g.particles.spawn(_v, 25, [WOODS[t.wood].crown, 0x6b8f3a], { speed: 4, up: 4, life: 1.6, size: 0.12, gravity: 4, spread: 2 });
    }
  }

  _hitCut(at, power) {
    const g = this.game;
    const t = at.tree;
    const w = WOODS[t.wood];
    at.cut += power;
    const axis = this._trunkAxis(at, new THREE.Vector3());
    const usable = 0.85;
    const segFrac = usable / w.logs;
    const cutPos = (at.cutsDone + 1) * segFrac + 0.04;
    _v.copy(at.group.position).addScaledVector(axis, cutPos);
    _v.y += 0.3;
    g.sfx.chop(g.volAt(_v), 1.15);
    g.particles.spawn(_v, 8, [0xf0d6a0, 0xd8b47c], { speed: 2, up: 2.5, life: 0.8, size: 0.06 });
    if (at.cut >= at.cutHP) {
      at.cut = 0;
      at.cutsDone++;
      // тёмное кольцо — след реза
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(w.radius * 1.15, w.radius * 1.15, 0.06, 8), this.ringMat);
      ring.position.set(0, w.height * cutPos, 0);
      at.inner.add(ring);
      if (at.cutsDone >= at.cutsReq) this._finishBuck(at);
    }
  }

  _finishBuck(at) {
    const g = this.game;
    const t = at.tree;
    const w = WOODS[t.wood];
    const axis = this._trunkAxis(at, new THREE.Vector3());
    const rotY = Math.atan2(-at.dir.z, at.dir.x);
    const segFrac = 0.85 / w.logs;
    for (let i = 0; i < w.logs; i++) {
      _v.copy(at.group.position).addScaledVector(axis, 0.04 + segFrac * (i + 0.5));
      g.items.spawn({ kind: 'log', wood: t.wood }, _v.x, _v.y + 0.3, _v.z, rotY);
    }
    g.sfx.thunk(g.volAt(_v));
    this._removeActive(at);
  }

  _removeActive(at) {
    const t = at.tree;
    this.scene.remove(at.group);
    at.notch.geometry.dispose();
    at.inner.children.forEach((c) => c.geometry !== this.geos[t.wood].trunk && c.geometry !== this.geos[t.wood].crown && c.geometry.dispose());
    this.active.delete(t.id);
    t.state = 'stump';
    t.stump = true;
    t.timer = rand(TREE.regrowMin, TREE.regrowMax);
    t.reservedBy = null;
    this._applyMatrix(t);
  }

  /** Для помощника: забрать лежащее дерево целиком. Возвращает число брёвен. */
  consumeFallen(t) {
    const at = this.active.get(t.id);
    if (!at || at.state !== 'fallen') return 0;
    this._removeActive(at);
    return WOODS[t.wood].logs;
  }

  getActive(t) {
    return this.active.get(t.id);
  }

  findTree(x, z, canUse) {
    let best = null;
    let bd = Infinity;
    for (const t of this.trees) {
      if (t.state !== 'alive' || !t.choppable || t.reservedBy) continue;
      if (!canUse(t)) continue;
      const d = (t.x - x) ** 2 + (t.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    return best;
  }

  /** Круглые коллайдеры стволов и пней рядом с точкой. */
  forEachCollider(x, z, range, cb) {
    for (const t of this.trees) {
      const dx = t.x - x;
      const dz = t.z - z;
      if (dx * dx + dz * dz > range * range) continue;
      const w = WOODS[t.wood];
      let s = 0;
      if (t.state === 'alive' || t.state === 'active') s = t.scale;
      else if (t.state === 'growing' && t.grow > 0.4) s = t.scale * t.grow;
      else if (t.stump) s = t.scale;
      if (s > 0) cb(t.x, t.z, w.radius * 1.3 * s);
    }
  }
}
