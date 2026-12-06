import * as THREE from 'three';
import { clamp, smoothstep } from './math.js';

// Кольцевая дорога-прямоугольник вокруг березняка (по ней ездит пикап)
export const ROAD = { x0: -65, x1: 65, z0: -160, z1: 22 };
export const BASE = { x0: -34, x1: 34, z0: -22, z1: 34 };
export const BOUNDS = { x0: -160, x1: 160, z0: -168, z1: 60 };

export const ZONES = [
  { id: 'birch', name: 'Березняк', wood: 'birch', x0: -56, x1: 56, z0: -152, z1: -32, unlock: null, spacing: 7.5 },
  { id: 'pine', name: 'Сосновый бор', wood: 'pine', x0: -152, x1: -73, z0: -158, z1: 16, unlock: 'zonePine', spacing: 7 },
  { id: 'oak', name: 'Дубрава', wood: 'oak', x0: 73, x1: 152, z0: -158, z1: 16, unlock: 'zoneOak', spacing: 10 },
];

export function zoneAt(x, z) {
  for (const Z of ZONES) if (x >= Z.x0 && x <= Z.x1 && z >= Z.z0 && z <= Z.z1) return Z;
  return null;
}

export function rectDist(x, z, R) {
  const dx = Math.max(R.x0 - x, 0, x - R.x1);
  const dz = Math.max(R.z0 - z, 0, z - R.z1);
  return Math.hypot(dx, dz);
}

export function roadDist(x, z) {
  const R = ROAD;
  const inside = x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1;
  if (inside) return Math.min(x - R.x0, R.x1 - x, z - R.z0, R.z1 - z);
  const cx = clamp(x, R.x0, R.x1);
  const cz = clamp(z, R.z0, R.z1);
  return Math.hypot(x - cx, z - cz);
}

export function heightAt(x, z) {
  const n =
    Math.sin(x * 0.045) * Math.cos(z * 0.038) * 1.3 +
    Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.09 + 0.7) * 0.45 +
    Math.sin((x + z) * 0.017) * 1.6 +
    Math.cos(x * 0.023 - z * 0.031) * 0.9;
  const m = smoothstep(5, 15, roadDist(x, z)) * smoothstep(0, 14, rectDist(x, z, BASE));
  return n * m;
}

export function buildTerrain(scene) {
  const size = 460;
  const seg = 184;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -50);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const tmp = new THREE.Color();
  const grass = { birch: 0x78b450, pine: 0x4e8746, oak: 0x84a040, none: 0x6eab4c };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    const Z = zoneAt(x, z);
    c.setHex(grass[Z ? Z.id : 'none']);
    const v = Math.sin(x * 0.3) * Math.cos(z * 0.27) * 0.5 + Math.sin(x * 0.07 + z * 0.05) * 0.5;
    c.offsetHSL(0, 0, v * 0.035);
    if (rectDist(x, z, BASE) < 1) c.lerp(tmp.setHex(0xa39a68), 0.45);
    const rd = roadDist(x, z);
    if (rd < 3.2) c.setHex(0x8f7d5c);
    else if (rd < 4.6) c.lerp(tmp.setHex(0x8f7d5c), 0.5);
    if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) c.multiplyScalar(0.85);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
