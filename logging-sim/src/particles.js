import * as THREE from 'three';
import { heightAt } from './terrain.js';
import { rand } from './math.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Щепки, листья, пыль, искры — один InstancedMesh на всё. */
export class Particles {
  constructor(scene, max = 500) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.max = max;
    this.p = [];
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) {
      this.p.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, size: 0, g: 9 });
      this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, _c.setHex(0xffffff));
    }
    this.next = 0;
    scene.add(this.mesh);
  }

  spawn(pos, n, color, { speed = 3, up = 3, life = 1, size = 0.08, gravity = 9, spread = 0.2 } = {}) {
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      const p = this.p[i];
      p.alive = true;
      p.pos.set(pos.x + rand(-spread, spread), pos.y + rand(-spread, spread), pos.z + rand(-spread, spread));
      p.vel.set(rand(-1, 1) * speed, rand(0.3, 1) * up, rand(-1, 1) * speed);
      p.rot.set(rand(0, 6), rand(0, 6), rand(0, 6));
      p.spin.set(rand(-10, 10), rand(-10, 10), rand(-10, 10));
      p.life = life * rand(0.7, 1.2);
      p.size = size * rand(0.6, 1.4);
      p.g = gravity;
      this.mesh.setColorAt(i, _c.setHex(Array.isArray(color) ? color[k % color.length] : color));
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (!p.alive) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        _m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, _m);
        continue;
      }
      p.vel.y -= p.g * dt;
      p.vel.multiplyScalar(1 - 0.8 * dt);
      p.pos.addScaledVector(p.vel, dt);
      const h = heightAt(p.pos.x, p.pos.z) + 0.02;
      if (p.pos.y < h) {
        p.pos.y = h;
        p.vel.multiplyScalar(0.3);
        p.spin.multiplyScalar(0.5);
      }
      p.rot.addScaledVector(p.spin, dt);
      _q.setFromEuler(_e.set(p.rot.x, p.rot.y, p.rot.z));
      _s.setScalar(p.size * Math.min(1, p.life * 3));
      _m.compose(p.pos, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
