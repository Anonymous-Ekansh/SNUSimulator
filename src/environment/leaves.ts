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
  ctx.scale(0.91, 1);
  for (let i = 0; i < 17; i++) {
    ctx.save();
    const angle = (rng() - 0.5) * 1.95;
    const length = (185 - 68 * angle ** 2) * (0.65 + 0.35 * rng());
    ctx.rotate(angle);
    ctx.strokeStyle = '#5d5444';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(8, -length * 0.6, 0, -length);
    ctx.stroke();
    // Smaller opposing leaflets follow secondary stems. The split midrib
    // highlight stays in the shared mask and disappears into the mip chain.
    for (let j = 0; j < 15; j++) {
      const side = j % 2 ? -1 : 1;
      const y = -length * (0.17 + 0.057 * j);
      const reach = side * (13 + rng() * 21);
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.moveTo(2, y);
      ctx.lineTo(reach, y - 19);
      ctx.stroke();
      for (let n = 0; n < 10; n++) {
        const t = (n + rng()) / 10;
        const v = Math.floor(94 + 66 * rng() - y * 0.2);
        ctx.save();
        ctx.translate(reach * t, y - 19 * t);
        ctx.rotate(-Math.PI / 2 + side * (n % 2 ? 1.25 : -0.25) + rng() * 0.55);
        const blade = 6 + rng() * 8,
          w = 2.1 + rng() * 2.2;
        ctx.fillStyle = `rgb(${v},${v},${v * 0.91})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(blade * 0.48, w, blade, 0);
        ctx.quadraticCurveTo(blade * 0.42, -w, 0, 0);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,249,215,.20)';
        ctx.fillRect(0, 0, blade * 0.78, 0.72);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  const material = new THREE.MeshLambertMaterial({
    map: new THREE.CanvasTexture(canvas),
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: 0.29,
  });
  // The two sides of a leafy volume share a curved outward normal. Allow
  // transmitted sunlight through backlit sprays without changing campus lighting.
  material.onBeforeCompile = (shader) => {
    // A single depth comparison on overlapping leaf cutouts keeps foliage
    // shadows affordable. The ground still uses the scene's full soft filter.
    shader.fragmentShader =
      '#undef SHADOWMAP_TYPE_PCF_SOFT\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n normal *= faceDirection;',
        )
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * irradiance * vec3(.093,.079,.041);',
        );
  };
  return material;
}

export type BranchTip = [number, number, number];

// Two crossing, bowed fans around each branch tip, oriented in tree space.
export function sprays(tips: BranchTip[], material: THREE.Material, capacity: number, tall: boolean) {
  const rng = mulberry32(335);
  const points: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  for (const [x, y, z] of tips) {
    const phase = rng() * Math.PI;
    for (let j = 0; j < 2; j++) {
      const a = phase + (j * Math.PI) / 2,
        c = Math.cos(a),
        s = Math.sin(a);
      const width = (tall ? 0.105 : 0.155) * (0.8 + rng() * 0.32);
      const rise = 0.114 + rng() * 0.047,
        tilt = (rng() - 0.5) * 1.1;
      const base = points.length / 3;
      const tint = new THREE.Color().setHSL(
        0.208 + rng() * 0.064,
        0.17 + rng() * 0.095,
        0.282 + 0.20 * (y - 0.45) + rng() * 0.09,
        THREE.SRGBColorSpace,
      );
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) {
          const bend = (v * tilt + 0.46 * (1 - u * u)) * rise;
          const px = x + width * u * c - bend * s,
            pz = z + width * u * s + bend * c;
          const py = y + rise * (v - 0.18 * u * u + u * tilt * 0.27);
          points.push(px, py, pz);
          uv.push((u + 1) / 2, (v + 1) / 2);
          const light = 0.8 + 0.23 * v + 0.24 * Math.min(1, Math.hypot(px,pz)/width/2);
          colors.push(tint.r * light, tint.g * light, tint.b * light);
          const n = new THREE.Vector3(px + x * 0.3, py - 0.57 + 0.062 * u * tilt, pz + z * 0.3).normalize();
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
  mesh.name = tall ? 'canopy-tall' : 'canopy-broadleaf';
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.count = 0;
  return mesh;
}
