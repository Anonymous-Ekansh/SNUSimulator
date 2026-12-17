import * as THREE from 'three';
import { mulberry32 } from './spatial';

// A single seeded cutout atlas tile shared by every nearby crown. Draw secondary
// twigs first so that foliage covers their junctions but leaves gaps at the tips.
export function leafMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(742);
  ctx.translate(128, 242);
  for (let i = 0; i < 24; i++) {
    ctx.save();
    const angle = (rng() - 0.5) * 1.95;
    const length = (202 - 92 * Math.abs(angle)) * (0.65 + 0.35 * rng());
    ctx.rotate(angle);
    ctx.strokeStyle = '#765946';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8, -length * 0.6, 0, -length);
    ctx.stroke();
    for (let j = 0; j < 10; j++) {
      const x = (rng() - 0.5) * 40;
      const y = -length * (0.24 + 0.76 * rng());
      for (let n = 0; n < 8; n++) {
        const v = Math.floor(115 + 90 * rng() - y * 0.24);
        ctx.fillStyle = `rgb(${v},${v},${Math.round(v * 0.87)})`;
        ctx.beginPath();
        ctx.ellipse(
          x + (rng() - 0.5) * 38,
          y + (rng() - 0.5) * 42,
          4 + rng() * 6,
          2 + rng() * 2,
          rng() * Math.PI,
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }
  const material = new THREE.MeshLambertMaterial({
    map: new THREE.CanvasTexture(canvas),
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: 0.35,
  });
  // The two sides of a leafy volume share a curved outward normal. Allow
  // transmitted sunlight through backlit sprays without changing campus lighting.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;',
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * irradiance * 0.065;',
      );
  };
  return material;
}

export type BranchTip = [number, number, number];

// Three crossing, bowed fans around each branch tip, oriented in tree space.
export function sprays(tips: BranchTip[], material: THREE.Material, capacity: number, tall: boolean) {
  const rng = mulberry32(335);
  const points: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  for (const [x, y, z] of tips) {
    const phase = rng() * Math.PI;
    for (let j = 0; j < 3; j++) {
      const a = phase + (j * Math.PI) / 3,
        c = Math.cos(a),
        s = Math.sin(a);
      const width = (tall ? 0.135 : 0.22) * (0.8 + rng() * 0.32);
      const rise = 0.125 + rng() * 0.045,
        tilt = (rng() - 0.5) * 1.6;
      const base = points.length / 3;
      const tint = new THREE.Color().setHSL(
        0.211 + rng() * 0.05,
        0.31 + rng() * 0.14,
        0.324 + 0.21 * (y - 0.45) + rng() * 0.07,
        THREE.SRGBColorSpace,
      );
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          const bend = (v * tilt + 0.46 * (1 - u * u)) * rise;
          const px = x + width * u * c - bend * s,
            pz = z + width * u * s + bend * c;
          const py = y + rise * (v - 0.22 * u * u);
          points.push(px, py, pz);
          uv.push((u + 1) / 2, (v + 1) / 2);
          const light = 0.9 + 0.24 * v;
          colors.push(tint.r * light, tint.g * light, tint.b * light);
          const n = new THREE.Vector3(px + x * 0.3, py - 0.58, pz + z * 0.3).normalize();
          normals.push(n.x, n.y, n.z);
          if (u < 1 && v < 1) {
            const k = base + (v + 1) * 3 + u + 1;
            indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
          }
        }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  return mesh;
}
