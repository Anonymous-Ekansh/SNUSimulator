import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { loadCampus } from './data/loadCampus';
import { buildWorld } from './world/buildWorld';
import { installDevTools } from './debug/devTools';
import { createLightingRig } from './environment/lighting';
import { QUALITY_PRESETS, defaultQuality, type QualityLevel } from './environment/quality';

const app = document.querySelector<HTMLElement>('#app')!;
const loading = document.querySelector<HTMLElement>('#loading')!;
const loadingStatus = document.querySelector<HTMLElement>('#loading-status')!;
const progress = document.querySelector<HTMLElement>('#progress > i')!;
const errorBox = document.querySelector<HTMLElement>('#error')!;

function setProgress(message: string, value: number): void {
  loadingStatus.textContent = message;
  progress.style.width = `${Math.round(value * 100)}%`;
}

function fail(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  loadingStatus.textContent = 'The base world could not start.';
  errorBox.style.display = 'block';
  errorBox.textContent = message;
  console.error(error);
}

function formatHour(value: number): string {
  const wrapped = ((value % 24) + 24) % 24;
  const hours = Math.floor(wrapped);
  const minutes = Math.round((wrapped - hours) * 60) % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

async function start(): Promise<void> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL 2 is required. Try a current browser with hardware acceleration enabled.');
  app.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(innerWidth, innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, 6_000);
  camera.position.set(700, 980, 960);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(20, 0, -80);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 2;
  controls.maxDistance = 2_600;
  controls.zoomToCursor = true;

  const dataset = await loadCampus(setProgress);
  setProgress('Building landmarks, landscape and environment systems…', 0.66);
  const world = buildWorld(dataset);
  scene.add(world.root);
  const lighting = createLightingRig(scene, renderer, world.materials);
  setProgress('Preparing light, sky and camera…', 0.88);

  // ---------------- Environment panel (time of day and quality) ----------------
  const panel = document.createElement('aside');
  panel.className = 'env-panel';
  panel.innerHTML = `
    <div class="env-row">
      <label for="env-time">Time</label>
      <input id="env-time" type="range" min="0" max="24" step="0.25" value="15.5" aria-label="Time of day">
      <output id="env-time-out" for="env-time">15:30</output>
    </div>
    <div class="env-row env-buttons">
      <button type="button" data-hour="12">Noon</button>
      <button type="button" data-hour="16.75">Golden</button>
      <button type="button" data-hour="21">Night</button>
    </div>
    <div class="env-row env-buttons">
      <span class="env-label">Quality</span>
      <button type="button" data-quality="low">Low</button>
      <button type="button" data-quality="medium">Medium</button>
      <button type="button" data-quality="high">High</button>
    </div>`;
  document.body.append(panel);
  const timeSlider = panel.querySelector<HTMLInputElement>('#env-time')!;
  const timeOutput = panel.querySelector<HTMLOutputElement>('#env-time-out')!;
  const qualityButtons = [...panel.querySelectorAll<HTMLButtonElement>('[data-quality]')];

  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let quality: QualityLevel = defaultQuality();

  const applyQuality = (level: QualityLevel): void => {
    quality = level;
    const preset = QUALITY_PRESETS[level];
    world.environment.setQuality(level);
    lighting.setQuality(level);
    const ratio = Math.min(devicePixelRatio || 1, coarse ? preset.maxPixelRatioCoarse : preset.maxPixelRatio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight);
    qualityButtons.forEach((button) => button.classList.toggle('active', button.dataset.quality === level));
  };

  const setTime = (hours: number): void => {
    const wrapped = ((hours % 24) + 24) % 24;
    lighting.setTimeOfDay(wrapped);
    timeSlider.value = String(wrapped);
    timeOutput.textContent = formatHour(wrapped);
  };

  timeSlider.addEventListener('input', () => setTime(Number(timeSlider.value)));
  panel.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((button) => {
    button.addEventListener('click', () => setTime(Number(button.dataset.hour)));
  });
  qualityButtons.forEach((button) => {
    button.addEventListener('click', () => applyQuality(button.dataset.quality as QualityLevel));
  });

  // ---------------- Development info panel (local validation only) ----------------
  const devPanel = document.createElement('aside');
  devPanel.className = 'dev-panel';
  devPanel.innerHTML = `<h1>SNU campus · environment review</h1>
    <p>${world.stats.buildings} OSM footprints · ${world.stats.roads} road lines · ${world.stats.paths} paths · ${world.stats.trees.toLocaleString()} trees</p>
    <p>Terrain is a flat placeholder. Drag to rotate, right-drag to pan, scroll to zoom. Use the panel at bottom-left for time of day and quality.</p>`;
  document.body.append(devPanel);
  const credit = document.createElement('div');
  credit.className = 'credit';
  credit.textContent = '© OpenStreetMap contributors · unofficial SNU research visualisation';
  document.body.append(credit);

  let animationFrame = 0;
  let lastTime = performance.now();
  const render = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    controls.update();
    lighting.update(camera, controls.target);
    world.environment.update(camera, dt);
    renderer.render(scene, camera);
  };
  const animate = (): void => {
    render();
    animationFrame = requestAnimationFrame(animate);
  };

  applyQuality(quality);
  setTime(15.5);
  installDevTools(renderer, scene, camera, controls, world, render, {
    setTimeOfDay: (hours: number) => setTime(hours),
    setQuality: (level: QualityLevel) => applyQuality(level),
    getQuality: () => quality,
    getLightingState: () => lighting.getState(),
  });
  animate();

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(animationFrame);
    fail(new Error('The graphics context was lost. Reload the page to restart in a fresh context.'));
  });

  render();
  setProgress('Campus ready.', 1);
  requestAnimationFrame(() => loading.classList.add('hidden'));
}

start().catch(fail);
