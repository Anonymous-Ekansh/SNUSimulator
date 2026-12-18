import * as THREE from 'three';
import { mobileGPU } from '../environment/quality';
import type { LocalRect } from './collision';

// A small top-down light field for each storey. Red is occlusion from
// joinery, green is window spill and blue is overhead fixture coverage.
export function createLightField(rect: LocalRect, levels: number, height: number) {
  const size = mobileGPU() ? 128 : 256;
  const sx = (size - 4) / (rect.x1 - rect.x0),
    sz = (size - 4) / (rect.z1 - rect.z0);
  const data = new Uint8Array(size * size * levels * 4);
  const texture = new THREE.DataTexture(data, size, size * levels);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const uniforms = {
    uField: { value: texture },
    uPlan: {
      value: new THREE.Vector4((2 - sx * rect.x0) / size, (2 - sz * rect.z0) / size, sx / size, sz / size),
    },
    uLevel: { value: new THREE.Vector2(height, levels) },
  };
  // Smooth, bounded penumbra around the projection of a rectangular object.
  function stamp(
    channel: number,
    x: number,
    z: number,
    w: number,
    d: number,
    level: number,
    spread: number,
    strength: number,
  ) {
    const cx = 2 + sx * (x - rect.x0),
      cz = 2 + sz * (z - rect.z0);
    const rx = (w * 0.5 + spread) * sx,
      rz = (d * 0.5 + spread) * sz;
    const endX = Math.min(size, Math.ceil(cx + rx)),
      endZ = Math.min(size, Math.ceil(cz + rz));
    for (let j = Math.max(0, Math.floor(cz - rz)); j < endZ; j++) {
      const dz = Math.max(0, Math.abs(j + 0.5 - cz) / sz - d * 0.5) / spread;
      for (let i = Math.max(0, Math.floor(cx - rx)); i < endX; i++) {
        const dx = Math.max(0, Math.abs(i + 0.5 - cx) / sx - w * 0.5) / spread;
        const t = Math.max(0, 1 - dx * dx - dz * dz);
        const k = ((level * size + j) * size + i) * 4 + channel;
        data[k] = Math.max(data[k], 255 * strength * t * t);
      }
    }
  }
  return { uniforms, texture, stamp };
}
export type LightField = ReturnType<typeof createLightField>;
