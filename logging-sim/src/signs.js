import * as THREE from 'three';

/** Табличка с текстом на CanvasTexture. lines: массив строк, первая крупнее. */
export function makeSign(lines, { w = 3, h = 1, bg = '#6b4423', fg = '#fff3d6', border = '#3d2410' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(64, Math.round((512 * h) / w));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = (ls) => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = border;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = bg;
    ctx.fillRect(10, 10, canvas.width - 20, canvas.height - 20);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const n = ls.length;
    const lineH = (canvas.height - 30) / n;
    ls.forEach((t, i) => {
      const size = Math.min(lineH * (i === 0 ? 0.72 : 0.55), i === 0 ? 64 : 44);
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      ctx.fillText(t, canvas.width / 2, 15 + lineH * (i + 0.5), canvas.width - 40);
    });
    tex.needsUpdate = true;
  };
  draw(lines);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  mesh.userData.redraw = draw;
  return mesh;
}

/** Табличка на столбике. */
export function makePostSign(lines, opts = {}) {
  const g = new THREE.Group();
  const w = opts.w || 3;
  const h = opts.h || 1;
  const postH = opts.postH || 1.6;
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, postH + h, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 1 })
  );
  post.position.y = (postH + h) / 2;
  post.castShadow = true;
  const sign = makeSign(lines, opts);
  sign.position.set(0, postH + h / 2, 0.09);
  g.add(post, sign);
  g.userData.sign = sign;
  return g;
}
