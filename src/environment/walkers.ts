import * as THREE from 'three';
import {
  buildArmGeometry,
  buildBodyGeometry,
  buildLegGeometry,
  DEFAULT_CHARACTER_COLORS,
} from '../player/character';
import type { CollisionWorld } from '../player/collisionWorld';
import { mulberry32, type LandscapeIndex } from './spatial';

// Simulated activity only. Sample clear stretches of mapped pedestrian ways.
// One batch each for bodies, arms and legs, regardless of crowd size.
export function walkers(scene: THREE.Scene, index: LandscapeIndex, collision: CollisionWorld) {
  const random = mulberry32(645);
  const routes = index.pathSegments
    .flatMap((s) => {
      const dx = s.bx - s.ax,
        dz = s.bz - s.az,
        len = Math.hypot(dx, dz);
      if (len < 19) return [];
      for (let d = 1; d < len; d += 0.75) {
        if (!collision.isFree(s.ax + (dx * d) / len, s.az + (dz * d) / len, 0.43)) return [];
      }
      return [
        {
          ...s,
          len,
          dx: dx / len,
          dz: dz / len,
          offset: random() * len,
          speed: 1.1 + random() * 0.53,
          hue: new THREE.Color().setHSL(random(), 0.28, 0.42, THREE.SRGBColorSpace),
          order: random(),
        },
      ];
    })
    .sort((a, b) => a.order - b.order)
    .slice(0, 80);
  const colors = { ...DEFAULT_CHARACTER_COLORS, shirt: 0xf6f6f4 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Only the near-white fabric receives the instance dye.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        if(color.g<.82) vColor.rgb=color.rgb;
      #endif`,
    );
  };
  function batch(geometry: THREE.BufferGeometry, n: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const body = batch(buildBodyGeometry(colors, undefined, false), 80),
    arms = batch(buildArmGeometry(colors), 160),
    legs = batch(buildLegGeometry(colors), 160);
  const pose = new THREE.Object3D(),
    joint = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  let time = 0;
  return (dt: number, camera: THREE.Camera, density: number) => {
    time += dt;
    body.count = arms.count = legs.count = 0;
    for (let i = 0; i < Math.round(routes.length * density); i++) {
      const r = routes[i],
        run = r.len - 3;
      const phase = (r.offset + time * r.speed) % (2 * run);
      const dist = 1.5 + Math.min(phase, 2 * run - phase);
      const x = r.ax + dist * r.dx,
        z = r.az + dist * r.dz;
      if ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > 140 ** 2) continue;
      pose.position.set(x, 0.215, z);
      pose.rotation.y = Math.atan2(r.dx, r.dz) + (phase > run ? Math.PI : 0);
      pose.scale.setScalar(0.9 + 0.1 * r.speed - 0.075);
      pose.updateMatrix();
      const step = Math.sin(phase * 4.3);
      function part(mesh: THREE.InstancedMesh, offset: number, height: number, angle: number) {
        joint.position.set(offset, height, 0);
        joint.rotation.set(angle, mesh === body ? .078*step : 0, mesh === body ? .022*Math.cos(phase*4.3) : 0);
        joint.updateMatrix();
        mesh.setMatrixAt(mesh.count++, matrix.multiplyMatrices(pose.matrix, joint.matrix));
        if (mesh !== legs) mesh.setColorAt(mesh.count - 1, r.hue);
      }
      part(body, 0, 0.924 - 0.023 * step * step, 0.035);
      for (const side of [-1, 1]) {
        part(arms, 0.224 * side, 1.43, side * step * 0.28);
        part(legs, 0.097 * side, 0.92, -side * step * 0.42);
      }
    }
    for (const mesh of [body, arms, legs]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
