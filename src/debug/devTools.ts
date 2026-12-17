import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { WorldResult } from '../world/buildWorld';
import type { QualityLevel } from '../environment/quality';
import type { LightingState } from '../environment/lighting';
import { localToMinimap, localToWgs84, minimapToLocal, wgs84ToLocal } from '../geo/coordinates';

export interface BenchResult { ms: number; calls: number; triangles: number; glError: number }

export interface DevEnvironmentControls {
  setTimeOfDay(hours: number): void;
  setQuality(quality: QualityLevel): void;
  getQuality(): QualityLevel;
  getLightingState(): LightingState;
}

declare global {
  interface Window {
    __SNU_DEV__?: ReturnType<typeof installDevTools>;
  }
}

export function installDevTools(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  world: WorldResult,
  renderFrame: () => void,
  env?: DevEnvironmentControls,
) {
  const gl = renderer.getContext();
  const tools = {
    stats: world.stats,
    scene,
    camera,
    controls,
    collision: world.collision,
    environment: world.environment,
    geo: {
      wgs84ToLocal,
      localToWgs84,
      localToMinimap: (x: number, z: number) => localToMinimap(x, z, world.bounds),
      minimapToLocal: (u: number, v: number) => minimapToLocal(u, v, world.bounds),
    },
    showUncertain(show = true) {
      world.uncertainLayer.visible = show;
      renderFrame();
    },
    frame(count = 1) {
      for (let index = 0; index < count; index += 1) renderFrame();
      return renderer.info.render;
    },
    setView(position: [number, number, number], target: [number, number, number], fov = 42) {
      camera.fov = fov;
      camera.position.set(position[0], position[1], position[2]);
      camera.updateProjectionMatrix();
      controls.target.set(target[0], target[1], target[2]);
      controls.update();
      renderFrame();
      return renderer.info.render;
    },
    setAerial() {
      camera.position.set(700, 980, 960);
      controls.target.set(20, 0, -80);
      controls.update();
      renderFrame();
    },
    setTimeOfDay(hours: number) {
      env?.setTimeOfDay(hours);
      renderFrame();
    },
    setQuality(quality: QualityLevel) {
      env?.setQuality(quality);
      renderFrame();
    },
    getQuality(): QualityLevel {
      return env?.getQuality() ?? 'high';
    },
    lightingState(): LightingState | null {
      return env?.getLightingState() ?? null;
    },
    async bench(frameCount = 120): Promise<BenchResult> {
      const pixel = new Uint8Array(4);
      renderFrame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const start = performance.now();
      for (let index = 0; index < frameCount; index += 1) renderFrame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return {
        ms: Number(((performance.now() - start) / frameCount).toFixed(2)),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        glError: gl.getError(),
      };
    },
  };
  window.__SNU_DEV__ = tools;
  return tools;
}
