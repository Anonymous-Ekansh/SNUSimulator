import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import { mobileGPU, QUALITY_PRESETS, type QualityLevel } from './quality';

export interface LightingState {
  hour: number;
  night: number;
  sunElevation: number;
  sunAzimuth: number;
  sunIntensity: number;
  moonIntensity: number;
  exposure: number;
}

export interface LightingHandle {
  sky: THREE.Mesh;
  sun: THREE.DirectionalLight;
  setTimeOfDay(hours: number): void;
  setQuality(quality: QualityLevel): void;
  /** Switches between outdoor daylight and a warm indoor lighting model. */
  setInterior(active: boolean): void;
  isInterior(): boolean;
  update(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void;
  getTimeOfDay(): number;
  getState(): LightingState;
}

interface SkyKey {
  hour: number;
  sunMul: number;
  moonMul: number;
  hemi: number;
  sunColor: number;
  moonColor: number;
  hemiSky: number;
  hemiGround: number;
  skyTop: number;
  skyMid: number;
  horizon: number;
  glow: number;
  fogDensity: number;
  exposure: number;
  night: number;
  emissive: number;
}

const NIGHT: SkyKey = {
  hour: 0,
  sunMul: 0,
  moonMul: 0.95,
  // Keep campus elevations legible after the direct sun has gone below the horizon.
  hemi: 1.48,
  sunColor: 0xfff0d8,
  moonColor: 0xa8c0ea,
  hemiSky: 0x7384a5,
  hemiGround: 0x51515b,
  skyTop: 0x0a1836,
  skyMid: 0x1a315f,
  horizon: 0x2c4675,
  glow: 0x3a4e7e,
  fogDensity: 0.0003,
  exposure: 1.24,
  night: 1,
  emissive: 1,
};

/**
 * Art-directed time-of-day keyframes. The sun direction itself comes from a
 * simple solar-position formula (lat 28.525 N, day 280) so shadows turn the
 * right way. Timings roughly match early October: sunrise ~06:15, sunset ~17:45.
 */
const KEYFRAMES: SkyKey[] = [
  NIGHT,
  {
    ...NIGHT, hour: 5.0, moonMul: 0.82, hemi: 0.66,
    skyTop: 0x0c1a39, skyMid: 0x1b2c58, horizon: 0x2f3f6c, glow: 0x615c86,
    night: 0.95, emissive: 0.95,
  },
  {
    ...NIGHT, hour: 6.25, sunMul: 1.7, moonMul: 0.12, hemi: 0.62,
    sunColor: 0xffbe78, moonColor: 0xa8c0ea,
    hemiSky: 0x9aa9c8, hemiGround: 0x4d4138,
    skyTop: 0x33558f, skyMid: 0xd08d72, horizon: 0xf0b98c, glow: 0xffa257,
    fogDensity: 0.0004, exposure: 1.06, night: 0.3, emissive: 0.4,
  },
  {
    ...NIGHT, hour: 7.75, sunMul: 2.9, moonMul: 0, hemi: 0.78,
    sunColor: 0xffe2ba, moonColor: 0xa8c0ea,
    hemiSky: 0xbcd3e8, hemiGround: 0x6a6753,
    skyTop: 0x3574bd, skyMid: 0x8cbbe2, horizon: 0xdfe8ea, glow: 0xffe7c4,
    fogDensity: 0.00028, exposure: 1.03, night: 0, emissive: 0,
  },
  {
    ...NIGHT, hour: 12, sunMul: 3.35, moonMul: 0, hemi: 0.82,
    sunColor: 0xfff3e0, moonColor: 0xa8c0ea,
    hemiSky: 0xc4daf0, hemiGround: 0x998b75,
    skyTop: 0x2c6dbd, skyMid: 0x7eb3e3, horizon: 0xd5e6f2, glow: 0xf5f2e6,
    fogDensity: 0.00023, exposure: 1.01, night: 0, emissive: 0,
  },
  {
    ...NIGHT, hour: 15.5, sunMul: 3.3, moonMul: 0, hemi: 0.8,
    sunColor: 0xffeed2, moonColor: 0xa8c0ea,
    hemiSky: 0xc0d7ee, hemiGround: 0x99856a,
    skyTop: 0x2f6fb8, skyMid: 0x82b3df, horizon: 0xdbe7ee, glow: 0xf7ecd8,
    fogDensity: 0.00024, exposure: 1.02, night: 0, emissive: 0,
  },
  {
    ...NIGHT, hour: 16.75, sunMul: 3.0, moonMul: 0, hemi: 0.84,
    sunColor: 0xffc487, moonColor: 0xa8c0ea,
    hemiSky: 0xd8c9b6, hemiGround: 0x6e6252,
    skyTop: 0x3f6ca4, skyMid: 0xb6a7a2, horizon: 0xf0d1ae, glow: 0xffb066,
    fogDensity: 0.00024, exposure: 1.1, night: 0.06, emissive: 0.14,
  },
  {
    ...NIGHT, hour: 17.9, sunMul: 1.7, moonMul: 0.14, hemi: 0.64,
    sunColor: 0xff8a4d, moonColor: 0xa8c0ea,
    hemiSky: 0xc79184, hemiGround: 0x51423a,
    skyTop: 0x2c467c, skyMid: 0xb8736e, horizon: 0xee9a6a, glow: 0xff7d3d,
    fogDensity: 0.00032, exposure: 1.07, night: 0.35, emissive: 0.55,
  },
  {
    ...NIGHT, hour: 19.0, sunMul: 0, moonMul: 0.5, hemi: 1.42,
    moonColor: 0xa8c0ea,
    hemiSky: 0x7887a5, hemiGround: 0x50515b,
    skyTop: 0x172b58, skyMid: 0x3a4f86, horizon: 0x7d6f8b, glow: 0xa87a7a,
    fogDensity: 0.00032, exposure: 1.16, night: 0.82, emissive: 0.9,
  },
  {
    ...NIGHT, hour: 20.5,
  },
  {
    ...NIGHT, hour: 24,
  },
];

const LATITUDE = (28.524987548 * Math.PI) / 180;
const DECLINATION = (-23.44 * Math.cos(((2 * Math.PI) / 365) * (280 + 10)) * Math.PI) / 180;
const MOON_DIR = new THREE.Vector3(0.42, 0.72, 0.55).normalize();

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)); }
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Unit vector toward the sun for a clock hour. +x east, +y up, +z south. */
function sunDirection(hour: number, target: THREE.Vector3): THREE.Vector3 {
  const h = ((hour - 12) * 15 * Math.PI) / 180;
  const east = -Math.cos(DECLINATION) * Math.sin(h);
  const north = Math.cos(LATITUDE) * Math.sin(DECLINATION) - Math.sin(LATITUDE) * Math.cos(DECLINATION) * Math.cos(h);
  const up = Math.sin(LATITUDE) * Math.sin(DECLINATION) + Math.cos(LATITUDE) * Math.cos(DECLINATION) * Math.cos(h);
  return target.set(east, up, -north).normalize();
}

const cA = new THREE.Color();
const cB = new THREE.Color();

function lerpHex(a: number, b: number, t: number, out: THREE.Color): THREE.Color {
  cA.setHex(a);
  cB.setHex(b);
  return out.copy(cA).lerp(cB, t);
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww;
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunVisible;
uniform float uNight;
varying vec3 vDir;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec2 dxz = normalize(d.xz + vec2(1e-4));
  vec2 sxz = normalize(uSunDir.xz + vec2(1e-4));
  float toSun = pow(max(dot(dxz, sxz), 0.0), 3.0);
  vec3 hor = mix(uHorizon, uGlow, toSun * 0.48);
  vec3 sky = h < 0.16
    ? mix(hor, uSkyMid, smoothstep(-0.02, 0.16, h))
    : mix(uSkyMid, uSkyTop, smoothstep(0.16, 0.82, h));
  sky = mix(sky, hor, 1.0 - smoothstep(-0.08, 0.0, h));
  float away = 0.5 - 0.5 * dot(dxz, sxz);
  sky *= 1.0 - 0.10 * away * smoothstep(0.0, 0.5, h) * (1.0 - uNight);
  float c = max(dot(d, uSunDir), 0.0);
  sky += uSunColor * (0.16 * pow(c, 8.0) + 0.32 * pow(c, 64.0) + .8*pow(c,720.)) * uSunVisible;
  sky += uSunColor * smoothstep(0.99989, 0.99996, c) * 5.0 * uSunVisible;
  if (h > 0.0) {
    vec2 uv = d.xz / (h + .12) * vec2(.025, .041);
    float n = 0.0;
    float weight = .50;
    for (int i = 0; i < 5; ++i) {
      n += texture2D(uNoise, uv).r * weight;
      uv = mat2(1.7,1.2,-1.2,1.7) * uv + .17;
      weight *= .52;
    }
    float cover = smoothstep(.52,.80,n) * smoothstep(.01,.23,h);
    vec3 cloud = mix(hor, vec3(1.22,1.23,1.26), .62 * (1.0-uNight));
    cloud *= 1.12 - .55 * smoothstep(.6,.88,n);
    cloud = mix(cloud, uSunColor*1.45, uSunVisible*pow(c,6.)*(1.-cover));
    sky = mix(sky,cloud, cover * (.91 - .64*uNight));
  }
  float stars = smoothstep(0.35, 0.75, uNight);
  if (stars > 0.01 && d.y > 0.03) {
    vec2 sp = d.xz / (d.y + 0.4) * 170.0;
    vec2 cell = floor(sp);
    // Sparse, restrained points read as distant stars instead of pixel noise.
    float star = step(0.9992, hash21(cell));
    float twinkle = 0.72 + 0.18 * hash21(cell + 7.3);
    sky += vec3(0.72, 0.8, 1.0) * star * twinkle * stars * smoothstep(0.03, 0.3, d.y) * 0.48;
  }
  gl_FragColor = vec4(sky, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createLightingRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  materials: MaterialLibrary,
): LightingHandle {
  const bytes = new Uint8Array(128 * 128);
  let seed = 37;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const noise = new THREE.DataTexture(bytes, 128, 128, THREE.RedFormat);
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipMapLinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  const skyGeometry = new THREE.SphereGeometry(3600, 32, 16);
  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    uniforms: {
      uNoise: { value: noise },
      uSkyTop: { value: new THREE.Color(0x2f6fb8) },
      uSkyMid: { value: new THREE.Color(0x82b3df) },
      uHorizon: { value: new THREE.Color(0xdbe7ee) },
      uGlow: { value: new THREE.Color(0xf7ecd8) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(0xfff3e0) },
      uSunVisible: { value: 1 },
      uNight: { value: 0 },
    },
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.name = 'sky-dome';
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  sky.matrixAutoUpdate = true;
  scene.add(sky);

  const hemisphere = new THREE.HemisphereLight(0xc0d7ee, 0x99856a, 0.98);
  hemisphere.name = 'sky-hemisphere';
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffeed2, 3.25);
  sun.name = 'sun-key-light';
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00009;
  sun.shadow.normalBias = 0.028;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 1400;
  scene.add(sun);
  scene.add(sun.target);

  scene.fog = new THREE.FogExp2(0xffffff, 0.00026);

  const sunDir = new THREE.Vector3(0, 1, 0);
  const activeDir = new THREE.Vector3(0, 1, 0);
  const fogColour = new THREE.Color();
  const tmpColour = new THREE.Color();

  let hour = 15.5;
  let keyA: SkyKey = KEYFRAMES[4];
  let keyB: SkyKey = KEYFRAMES[5];
  let blend = 0;
  let sunElevationSin = 1;
  let sunIntensity = 3.25;
  let moonIntensity = 0;
  let night = 0;
  let exposure = 0.98;
  let airDensity=0;
  let shadowRadius = QUALITY_PRESETS.high.shadowRadius;
  let interior = false;

  const uniform = (name: string) => skyMaterial.uniforms[name] as { value: number | THREE.Color | THREE.Vector3 };

  function applyHour(value: number): void {
    hour = ((value % 24) + 24) % 24;
    for (let i = 0; i < KEYFRAMES.length - 1; i += 1) {
      if (hour >= KEYFRAMES[i].hour && hour <= KEYFRAMES[i + 1].hour) {
        keyA = KEYFRAMES[i];
        keyB = KEYFRAMES[i + 1];
        blend = (hour - keyA.hour) / Math.max(0.0001, keyB.hour - keyA.hour);
        break;
      }
    }
    const a = keyA;
    const b = keyB;
    sunDirection(hour, sunDir);
    sunElevationSin = sunDir.y;
    const dayFactor = smoothstep(-0.03, 0.11, sunElevationSin);
    sunIntensity = (a.sunMul + (b.sunMul - a.sunMul) * blend) * dayFactor;
    moonIntensity = (a.moonMul + (b.moonMul - a.moonMul) * blend) * (1 - smoothstep(-0.08, 0.02, sunElevationSin));
    night = a.night + (b.night - a.night) * blend;
    exposure = a.exposure + (b.exposure - a.exposure) * blend;

    const useSun = sunIntensity >= moonIntensity;
    if (useSun) {
      activeDir.copy(sunDir);
      lerpHex(a.sunColor, b.sunColor, blend, sun.color);
      sun.intensity = sunIntensity * 1.06;
    } else {
      activeDir.copy(MOON_DIR);
      lerpHex(a.moonColor, b.moonColor, blend, sun.color);
      sun.intensity = moonIntensity;
    }
    hemisphere.intensity = (a.hemi + (b.hemi - a.hemi) * blend) * (1 + .12 * dayFactor);
    lerpHex(a.hemiSky, b.hemiSky, blend, hemisphere.color);
    lerpHex(a.hemiGround, b.hemiGround, blend, hemisphere.groundColor);

    lerpHex(a.skyTop, b.skyTop, blend, uniform('uSkyTop').value as THREE.Color);
    lerpHex(a.skyMid, b.skyMid, blend, uniform('uSkyMid').value as THREE.Color);
    lerpHex(a.horizon, b.horizon, blend, uniform('uHorizon').value as THREE.Color);
    lerpHex(a.glow, b.glow, blend, uniform('uGlow').value as THREE.Color);
    lerpHex(a.horizon, b.horizon, blend, fogColour).lerp(lerpHex(a.glow, b.glow, blend, tmpColour), 0.12);
    fogColour.lerp(lerpHex(a.skyMid, b.skyMid, blend, tmpColour), 0.24);
    (uniform('uSunDir').value as THREE.Vector3).copy(useSun ? sunDir : MOON_DIR);
    uniform('uSunVisible').value = useSun ? smoothstep(-0.02, 0.06, sunElevationSin) : 0;
    uniform('uNight').value = night;
    if (useSun) {
      lerpHex(a.sunColor, b.sunColor, blend, uniform('uSunColor').value as THREE.Color);
    } else {
      (uniform('uSunColor').value as THREE.Color).setHex(0x9cb6e6);
    }

    const fog = scene.fog as THREE.FogExp2;
    fog.color.copy(fogColour);
    airDensity = (a.fogDensity + (b.fogDensity - a.fogDensity) * blend) * (2.15 + 1.5 * dayFactor);
    fog.density=airDensity;
    renderer.toneMappingExposure = exposure;
    renderer.setClearColor(fogColour, 1);
    scene.background = fogColour.clone();

    const emissive = a.emissive + (b.emissive - a.emissive) * blend;
    const env=materials.reflections;
    env.horizon.copy(fogColour);
    env.zenith.copy(uniform('uSkyTop').value as THREE.Color);
    env.direction.copy(activeDir);
    env.day.value=1-night;
    env.lamps.value=emissive;
    // Window glow reads as occupied campus interiors without adding per-window lights.
    materials.darkGlass.emissiveIntensity = 0.21 * emissive;
    materials.tealGlass.emissiveIntensity = 0.14 * emissive;
    materials.lampGlass.emissiveIntensity = 2.6 * emissive;
    materials.lampGlow.opacity = 0.5 * emissive;
    sky.visible = !interior;
    if (interior) {
      // Cooler daylight from the windows gives way to warmer electric light.
      hemisphere.intensity = .86+.28*dayFactor;
      hemisphere.color.setHex(0xffdfbe).lerp(tmpColour.setHex(0xecf4ff),dayFactor);
      hemisphere.groundColor.setHex(0xab9b89);
      sun.intensity *= 0.05;
      renderer.toneMappingExposure = 1.0;
      (scene.fog as THREE.FogExp2).density = 0.00001;
    }
  }

  function setQuality(quality: QualityLevel): void {
    const preset = QUALITY_PRESETS[quality];
    const mobile=mobileGPU();
    const size=mobile ? 1024 : preset.shadowMapSize;
    shadowRadius = mobile ? 60 : Math.min(preset.shadowRadius,quality==='high'?105:86);
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size,size);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    const camera = sun.shadow.camera;
    camera.left = -shadowRadius;
    camera.right = shadowRadius;
    camera.top = shadowRadius;
    camera.bottom = -shadowRadius;
    camera.updateProjectionMatrix();
  }

  const focus = new THREE.Vector3();
  function update(camera: THREE.PerspectiveCamera, target: THREE.Vector3): void {
    sky.position.copy(camera.position);
    if (interior) return;
    // Shorter atmospheric path through the haze layer at aerial altitudes.
    (scene.fog as THREE.FogExp2).density=airDensity/(1+.0035*Math.max(0,camera.position.y-24));
    // Spend texels on the area around the walker. Expand the same map in
    // flight so distant buildings retain their form from above.
    const radius = Math.max(shadowRadius,Math.min(320,Math.floor(camera.position.y/12)*24));
    const ortho=sun.shadow.camera;
    if(ortho.right!==radius){
      ortho.left=ortho.bottom=-radius;
      ortho.right=ortho.top=radius;
      ortho.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    const texel = 2 * radius / sun.shadow.mapSize.x;
    focus.copy(target).divideScalar(texel).round().multiplyScalar(texel);
    sun.position.copy(focus).addScaledVector(activeDir, 520);
    sun.target.position.copy(focus);
    sun.target.updateMatrixWorld();
  }

  applyHour(hour);

  return {
    sky,
    sun,
    setTimeOfDay: applyHour,
    setQuality,
    setInterior(active: boolean) {
      if (interior === active) return;
      interior = active;
      applyHour(hour);
    },
    isInterior: () => interior,
    update,
    getTimeOfDay: () => hour,
    getState: () => ({
      hour,
      night,
      sunElevation: Math.asin(Math.max(-1, Math.min(1, sunElevationSin))) * (180 / Math.PI),
      sunAzimuth: (Math.atan2(sunDir.x, -sunDir.z) * 180) / Math.PI,
      sunIntensity,
      moonIntensity,
      exposure,
    }),
  };
}

export { KEYFRAMES as TIME_KEYFRAMES };
