import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';
import { loadCampus } from './data/loadCampus';
import { buildWorld } from './world/buildWorld';
import { PALETTE } from './world/constants';
import { installDevTools } from './debug/devTools';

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

async function start(): Promise<void> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL 2 is required. Try a current browser with hardware acceleration enabled.');
  app.append(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.35 : 1.75));
  renderer.setSize(innerWidth, innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.FogExp2(PALETTE.horizon, 0.00031);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, 5_000);
  camera.position.set(700, 980, 960);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(20, 0, -80);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 80;
  controls.maxDistance = 2_600;
  controls.zoomToCursor = true;

  const hemisphere = new THREE.HemisphereLight(0xe8f0ef, 0x4c503a, 2.25);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffedce, 3.4);
  sun.position.set(-450, 820, 290);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -900;
  sun.shadow.camera.right = 900;
  sun.shadow.camera.top = 900;
  sun.shadow.camera.bottom = -900;
  sun.shadow.camera.near = 100;
  sun.shadow.camera.far = 1_800;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);

  const dataset = await loadCampus(setProgress);
  setProgress('Extruding real footprints and assembling 225 m chunks…', 0.64);
  const world = buildWorld(dataset);
  scene.add(world.root);
  setProgress('Preparing the development aerial camera…', 0.86);

  const devPanel = document.createElement('aside');
  devPanel.className = 'dev-panel';
  devPanel.innerHTML = `<h1>SNU base-world validation</h1>
    <p>${world.stats.buildings} OSM footprints · ${world.stats.roads} roads · ${world.stats.paths} paths · ${world.stats.buildingChunks} building batches</p>
    <div class="legend"><span>measured / level-derived</span><span>fallback height</span></div>
    <p>Terrain is intentionally flat pending a licensed elevation source. Drag to rotate, right-drag to pan, scroll to zoom.</p>`;
  document.body.append(devPanel);
  const credit = document.createElement('div');
  credit.className = 'credit';
  credit.textContent = '© OpenStreetMap contributors · unofficial SNU research visualisation';
  document.body.append(credit);

  let animationFrame = 0;
  const render = () => {
    controls.update();
    renderer.render(scene, camera);
  };
  const animate = () => {
    render();
    animationFrame = requestAnimationFrame(animate);
  };
  installDevTools(renderer, scene, camera, controls, world, render);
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
  setProgress('Base world ready.', 1);
  requestAnimationFrame(() => loading.classList.add('hidden'));
}

start().catch(fail);
