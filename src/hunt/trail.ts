import { BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, type Scene } from 'three';
import type { PlayerController } from '../player/controller';

// Fixed-size history, populated only during unlocked flight.
export function trail(scene: Scene, p: PlayerController) {
  const g = new BufferGeometry(),
    points = new Float32BufferAttribute(new Float32Array(54), 3);
  g.setAttribute('position', points);
  const dust = new Points(
    g,
    new PointsMaterial({ size: 0.115, color: 0xffd16a, depthWrite: false, transparent: true, opacity: 0.8 }),
  );
  dust.frustumCulled = false;
  dust.visible = false;
  scene.add(dust);
  let last = 0;
  return (now: number, on: boolean) => {
    if (!on || !p.flying) {
      dust.visible = false;
      return;
    }
    if (now - last < 36) return;
    last = now;
    if (!dust.visible) for (let i = 0; i < points.count; i++) points.setXYZ(i, p.x, p.y, p.z);
    points.array.copyWithin(3, 0, -3);
    points.setXYZ(0, p.x, p.y + 0.55, p.z);
    points.needsUpdate = true;
    dust.visible = true;
  };
}
