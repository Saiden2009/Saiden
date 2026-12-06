import * as THREE from 'three';
import { RUN } from './config.js';
import { lvl, bonus } from './state.js';
import { heightAt, BOUNDS } from './terrain.js';
import { clamp } from './math.js';
import { settings } from './settings.js';

const RADIUS = 0.35;

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(0, 0, 15);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.05;
    this.onGround = true;
    this.eye = 1.7;
    this.bobT = 0;
    this.bob = 0;
    this.moving = false;
    this.running = false;
    this.stepAcc = 0;
  }

  forward(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  right(out = new THREE.Vector3()) {
    return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  }

  update(dt, input) {
    let mx = 0;
    let mz = 0;
    let run = false;
    let crouch = false;
    if (input) {
      const k = 0.0022 * settings.sens;
      this.yaw -= input.dx * k;
      this.pitch = clamp(this.pitch - input.dy * k, -1.5, 1.5);
      if (input.down('KeyW') || input.down('ArrowUp')) mz += 1;
      if (input.down('KeyS') || input.down('ArrowDown')) mz -= 1;
      if (input.down('KeyD') || input.down('ArrowRight')) mx += 1;
      if (input.down('KeyA') || input.down('ArrowLeft')) mx -= 1;
      run = input.down('ShiftLeft') || input.down('ShiftRight');
      crouch = input.down('KeyC') || input.down('ControlLeft');
      if (input.wasPressed('Space') && this.onGround) {
        this.vel.y = 5.6;
        this.onGround = false;
      }
    }
    const f = this.forward();
    const r = this.right();
    const wish = new THREE.Vector3().addScaledVector(f, mz).addScaledVector(r, mx);
    if (wish.lengthSq() > 0) wish.normalize();
    let speed = crouch ? 2.2 : run ? 7.2 : 4.3;
    speed *= RUN[lvl('run')] * (1 + 0.15 * bonus('speed'));
    const accel = this.onGround ? 14 : 3;
    const k = 1 - Math.exp(-accel * dt);
    this.vel.x += (wish.x * speed - this.vel.x) * k;
    this.vel.z += (wish.z * speed - this.vel.z) * k;
    this.vel.y -= 18 * dt;
    this.pos.addScaledVector(this.vel, dt);

    this.game.collide(this.pos, RADIUS);
    this.pos.x = clamp(this.pos.x, BOUNDS.x0, BOUNDS.x1);
    this.pos.z = clamp(this.pos.z, BOUNDS.z0, BOUNDS.z1);

    const h = heightAt(this.pos.x, this.pos.z);
    if (this.pos.y <= h) {
      this.pos.y = h;
      if (this.vel.y < -6) this.game.sfx.step(1.5);
      this.vel.y = 0;
      this.onGround = true;
    } else if (this.pos.y > h + 0.05) {
      this.onGround = false;
    }

    this.eye += ((crouch ? 1.05 : 1.7) - this.eye) * Math.min(1, dt * 12);
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.moving = hs > 0.5 && this.onGround;
    this.running = run && this.moving;
    if (this.moving) {
      this.bobT += dt * hs * 1.6;
      this.stepAcc += dt * hs;
      if (this.stepAcc > 1.9) {
        this.stepAcc = 0;
        this.game.sfx.step(run ? 1.2 : 0.8);
      }
    }
    this.bob += ((this.moving ? Math.sin(this.bobT) * 0.05 : 0) - this.bob) * Math.min(1, dt * 10);
  }

  applyCamera(camera, shake) {
    camera.position.set(this.pos.x, this.pos.y + this.eye + this.bob, this.pos.z);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.3;
      camera.position.y += (Math.random() - 0.5) * shake * 0.3;
    }
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
