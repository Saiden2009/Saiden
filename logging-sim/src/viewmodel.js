import * as THREE from 'three';
import { AXE } from './config.js';
import { lvl } from './state.js';
import { makeItemMesh } from './items.js';
import { lerp, easeOutCubic } from './math.js';

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...extra });

/** Топор и груз в руках — рисуются отдельной сценой поверх мира (не клипаются в стволы). */
export class ViewModel {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.01, 20);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x556633, 1.6));
    const d = new THREE.DirectionalLight(0xfff2d6, 2.2);
    d.position.set(1, 2, 1);
    this.scene.add(d);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // топор: pivot — в кисти
    this.axe = new THREE.Group();
    this.axe.position.set(0.42, -0.45, -0.72);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.8, 0.045), M(0x7b5530));
    handle.position.y = 0.22;
    this.axe.add(handle);
    this.headMat = M(AXE.head[0], { metalness: 0.5, roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.2), this.headMat);
    head.position.set(0, 0.56, -0.09);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.05), M(0xe8eef2, { metalness: 0.7, roughness: 0.25 }));
    edge.position.set(0, 0.56, -0.2);
    this.axe.add(head, edge);
    this.rest = new THREE.Euler(-0.25, 0.25, -0.25);
    this.axe.rotation.copy(this.rest);
    this.root.add(this.axe);

    // груз
    this.carry = new THREE.Group();
    this.carry.position.set(-0.3, -0.5, -0.95);
    this.carry.rotation.set(0.15, 0.5, 0);
    this.barrow = new THREE.Group();
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.7), M(0x2e7d32));
    const wall1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.05), M(0x2e7d32));
    wall1.position.set(0, 0.12, 0.33);
    const wall2 = wall1.clone();
    wall2.position.z = -0.33;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), M(0x222222));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.55, -0.15, 0);
    this.barrow.add(tray, wall1, wall2, wheel);
    this.barrow.position.y = -0.05;
    this.carry.add(this.barrow);
    this.carryItems = new THREE.Group();
    this.carry.add(this.carryItems);
    this.carry.scale.setScalar(0.2);
    this.root.add(this.carry);

    this.swingT = -1;
    this.sway = new THREE.Vector2();
    this.lastSig = '';
    this.axeLevel = -1;
  }

  resize(aspect) {
    this.cam.aspect = aspect;
    this.cam.updateProjectionMatrix();
  }

  get swinging() {
    return this.swingT >= 0;
  }

  trySwing() {
    if (this.swingT >= 0) return;
    this.swingT = 0;
    this.impactDone = false;
  }

  syncCarry(inventory) {
    const sig = inventory.map((i) => i.kind[0] + i.wood[0]).join('') + lvl('carry');
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    const g = this.carryItems;
    while (g.children.length) g.remove(g.children[0]);
    this.carry.visible = inventory.length > 0;
    this.barrow.visible = lvl('carry') >= 2;
    let y = 0.05;
    inventory.slice(0, 8).forEach((item, i) => {
      const m = makeItemMesh(item);
      m.position.set(0, y, ((i % 2) - 0.5) * 0.3);
      if (item.kind !== 'board' || i % 4 === 3) y += item.kind === 'board' ? 0.06 : 0.3;
      g.add(m);
    });
  }

  update(dt, moving, running, bob, mouseDx, mouseDy) {
    if (this.axeLevel !== lvl('axe')) {
      this.axeLevel = lvl('axe');
      this.headMat.color.setHex(AXE.head[this.axeLevel]);
      this.headMat.emissive.setHex(this.axeLevel === 5 ? 0x553300 : 0x000000);
    }
    let impact = false;
    const r = this.axe.rotation;
    const pos = this.axe.position;
    if (this.swingT >= 0) {
      this.swingT += dt / AXE.swingTime;
      const p = this.swingT;
      if (p < 0.4) {
        const k = easeOutCubic(p / 0.4);
        r.x = lerp(this.rest.x, this.rest.x + 1.0, k);
        r.z = lerp(this.rest.z, this.rest.z - 0.2, k);
        pos.y = lerp(-0.45, -0.32, k);
      } else if (p < 0.6) {
        const k = (p - 0.4) / 0.2;
        r.x = lerp(this.rest.x + 1.0, this.rest.x - 1.35, k * k);
        r.z = lerp(this.rest.z - 0.2, this.rest.z + 0.3, k);
        pos.y = lerp(-0.32, -0.55, k);
      } else {
        const k = easeOutCubic((p - 0.6) / 0.4);
        r.x = lerp(this.rest.x - 1.35, this.rest.x, k);
        r.z = lerp(this.rest.z + 0.3, this.rest.z, k);
        pos.y = lerp(-0.55, -0.45, k);
      }
      if (!this.impactDone && p >= 0.56) {
        this.impactDone = true;
        impact = true;
      }
      if (p >= 1) {
        this.swingT = -1;
        r.copy(this.rest);
        pos.y = -0.45;
      }
    }
    // покачивание при ходьбе и инерция мыши
    this.sway.x += (-mouseDx * 0.0006 - this.sway.x) * Math.min(1, dt * 8);
    this.sway.y += (mouseDy * 0.0006 - this.sway.y) * Math.min(1, dt * 8);
    const t = performance.now() / 1000;
    const amp = moving ? (running ? 0.03 : 0.018) : 0.004;
    this.root.position.set(this.sway.x + Math.cos(t * (running ? 11 : 7)) * amp, bob * 0.4 + this.sway.y + Math.sin(t * (running ? 22 : 14)) * amp * 0.5, 0);
    this.carry.position.y = -0.5 + (moving ? Math.sin(t * 14) * 0.01 : 0);
    return impact;
  }
}
