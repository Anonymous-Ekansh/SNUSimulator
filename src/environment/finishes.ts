import * as THREE from 'three';
import type { MaterialLibrary } from './materials';
import type { LandscapeIndex, PolyShape } from './spatial';
import { mobileGPU } from './quality';

// One packed, linear tile for aggregate, mineral veining, timber and fabric.
// At 256² with mipmaps the same texture serves every loaded interior too.
let stock: THREE.DataTexture | undefined;
export function grainTile() {
  if (stock) return stock;
  const n = 256,
    data = new Uint8Array(n * n * 4);
  let seed = 726;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const lattice = Float32Array.from({ length: n * n }, random);
  function sample(x: number, y: number, step: number) {
    const u = (x % step) / step,
      v = (y % step) / step;
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    const i = x - (x % step),
      j = y - (y % step);
    const read = (s: number, t: number) => lattice[(s % 256) + (t % 256) * n];
    return (
      (1 - b) * ((1 - a) * read(i, j) + a * read(i + step, j)) +
      b * ((1 - a) * read(i, j + step) + a * read(i + step, j + step))
    );
  }
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n);
    const fine = sample(x, y, 4),
      medium = sample(x, y, 16),
      wide = sample(x, y, 64);
    data[i * 4] = 255 * (wide * 0.46 + medium * 0.32 + fine * 0.22);
    data[i * 4 + 1] = 255 * lattice[i];
    data[i * 4 + 2] = 128 + 68 * Math.sin((y * Math.PI) / 4 + wide * 15 + medium * 2) + 45 * (fine - 0.5);
    data[i * 4 + 3] = 255 * medium;
  }
  stock = new THREE.DataTexture(data, n, n);
  stock.wrapS = stock.wrapT = THREE.RepeatWrapping;
  stock.generateMipmaps = true;
  stock.minFilter = THREE.LinearMipmapLinearFilter;
  stock.magFilter = THREE.LinearFilter;
  stock.needsUpdate = true;
  return stock;
}

// Red stores building proximity. Green stores distance into water. Projecting
// both from the actual polygons keeps shadows aligned with rotated buildings.
function siteMask(index: LandscapeIndex) {
  const size = mobileGPU() ? 512 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [x, z, e, s] = index.bounds;
  const area = new THREE.Vector4(x, z, 1 / (e - x), 1 / (s - z));
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, size, size);
  function paint(polys: PolyShape[], color: string) {
    ctx.fillStyle = color;
    for (const poly of polys) {
      ctx.beginPath();
      for (const ring of poly.rings) {
        ring.forEach(([u, v], i) => {
          const px = (u - x) * area.z * size,
            py = (v - z) * area.w * size;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
  }
  paint(index.buildings, 'red');
  paint(index.water, 'lime');
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return { area, texture };
}

const worldVertex = `
  #include <project_vertex>
  vec4 placed=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    placed=instanceMatrix*placed;
  #endif
  vCampus=(modelMatrix*placed).xyz;
`;

const stone = `
  vec3 wallN=abs(inverseTransformDirection(normal,viewMatrix));
  vec2 plane=wallN.y>.7 ? vCampus.xz : vec2(wallN.x>wallN.z?vCampus.z:vCampus.x,vCampus.y);
  vec4 bed=texture2D(uGrain,plane*vec2(.119,.215));
  vec4 grit=texture2D(uGrain,plane*.66);
  float mineral=bed.r-.5;
  float aggregate=grit.g-.5;
  float warm=smoothstep(.012,.105,diffuseColor.r-diffuseColor.b);
  float skin=smoothstep(.15,.62,diffuseColor.r)*(1.-wallN.y);
  vec2 course=plane*vec2(.74,1.96);
  course.x+=.5*mod(floor(course.y),2.);
  vec2 seam=abs(fract(course+.5)-.5);
  vec2 aa=max(fwidth(plane)*vec2(.74,1.96),vec2(.001));
  vec2 joints=(1.-smoothstep(vec2(0.),aa+.007,seam))*min(vec2(1.),.012/aa);
  float courseTint=texture2D(uGrain,(floor(course)+.5)/256.).g-.5;
  float nearFade=1.-smoothstep(22.,75.,length(vViewPosition));
  float patina=1.-smoothstep(.08,1.55,vCampus.y+.45*mineral);
  diffuseColor.rgb*=1.+.22*mineral+.145*aggregate+.08*(grit.r-.5);
  diffuseColor.rgb*=1.+skin*nearFade*(.09*courseTint-.31*max(joints.x,joints.y));
  diffuseColor.rgb*=1.-patina*(.26+.17*bed.a)*(1.-wallN.y);
  diffuseColor.rgb+=warm*skin*mineral*vec3(.035,.018,.006);
  roughnessFactor=clamp(roughnessFactor+.16*mineral+.07*aggregate,.23,1.);
`;

const reflection = `
  vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  vec2 horizonUV=ray.xz*vec2(.94,1.36)+vCampus.xz*.002;
  vec4 skyline=texture2D(uGrain,horizonUV);
  float ridge=.085*(skyline.a-.45)+.13*(skyline.r-.5)+.02*(skyline.g-.5);
  float over=smoothstep(ridge-.014,ridge+.032,ray.y);
  vec3 haze=mix(uHorizon,uZenith,smoothstep(.0,.67,ray.y));
  vec3 reflectedSky=mix(vec3(.045,.063,.034)*(.55+skyline.r),haze,over);
  float angle=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float rim=angle*angle*angle*angle;
`;
const glazing = `
  vec2 panel=vec2(vCampus.x+vCampus.z,vCampus.y);
  vec2 room=floor(panel/vec2(3.8,3.65));
  float shade=texture2D(uGrain,(room+.5)/256.).g;
  float blind=step(.54,shade)*smoothstep(.72,.73,fract(panel.y/3.65));
  float warmth=step(.53,shade)*uLamps;
  vec3 pane=outgoingLight*.47 + reflectedSky*(.18+.53*rim)*(.65+.45*shade)*uDay;
  pane+=vec3(.83,.53,.28)*warmth*(.56+.44*shade)+blind*vec3(.052,.048,.038);
  outgoingLight=mix(outgoingLight,pane,glassAmount);
`;

export function applyFinishes(materials: MaterialLibrary, index: LandscapeIndex) {
  const site = siteMask(index);
  const light = materials.reflections;
  const uniforms = {
    uGrain: { value: grainTile() },
    uSite: { value: site.texture },
    uExtent: { value: site.area },
    uHorizon: { value: light.horizon },
    uZenith: { value: light.zenith },
    uDirection: { value: light.direction },
    uLamps: light.lamps,
    uDay: light.day,
    uFlow: light.flow,
  };
  function finish(mat: THREE.MeshStandardMaterial, kind: 'stone' | 'mixed' | 'glass' | 'water' | 'ground') {
    mat.customProgramCacheKey = () => 'campus-' + kind;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        'varying vec3 vCampus;\n' + shader.vertexShader.replace('#include <project_vertex>', worldVertex);
      shader.fragmentShader =
        `
        varying vec3 vCampus;
        uniform sampler2D uGrain,uSite;
        uniform vec4 uExtent;
        uniform vec3 uHorizon,uZenith,uDirection;
        uniform float uDay,uLamps,uFlow;
      ` + shader.fragmentShader;
      let surface = '',
        lightPass = '';
      if (kind === 'stone' || kind === 'mixed') surface = stone;
      if (kind === 'glass' || kind === 'mixed') {
        const mask =
          kind === 'glass'
            ? '1.'
            : 'smoothstep(.024,.066,diffuseColor.b-diffuseColor.r)*(1.-smoothstep(.14,.26,diffuseColor.r))*(1.-wallN.y)';
        lightPass = `float glassAmount=${mask}; if(glassAmount>.01){${reflection}${glazing}}`;
      }
      if (kind === 'ground') {
        surface = `
          float occlusion=texture2D(uSite,(vCampus.xz-uExtent.xy)*uExtent.zw,1.).r;
          vec4 wear=texture2D(uGrain,vCampus.xz*.16);
          diffuseColor.rgb*=(1.-.62*occlusion)*(.87+.23*wear.r+.09*(wear.g-.5));
          roughnessFactor=clamp(roughnessFactor-.19*wear.r,.59,1.);
          normal=normalize(normal+.045*vec3(dFdx(wear.g),dFdy(wear.g),0.));
        `;
      }
      if (kind === 'water') {
        surface = `
          vec2 flow=vec2(uFlow,-uFlow*.42);
          vec2 lake=vCampus.xz;
          vec4 a=texture2D(uGrain,lake*vec2(.056,.143)+flow);
          vec4 b=texture2D(uGrain,lake.yx*vec2(.082,.034)-flow*.76);
          float depth=smoothstep(.43,.985,texture2D(uSite,(lake-uExtent.xy)*uExtent.zw,1.7).g);
          vec2 slope=(a.ra+b.ar-1.)*vec2(.115,.19);
          normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));
          diffuseColor.rgb=mix(vec3(.098,.12,.065),vec3(.017,.079,.077),depth)*(.85+.28*a.r);
          roughnessFactor=.32-.135*depth;
        `;
        lightPass =
          reflection +
          `
          float glitter=pow(max(0.,dot(ray,uDirection)),380.);
          float fresnel=.13+.66*rim;
          outgoingLight=mix(outgoingLight,reflectedSky*(.18+.7*uDay),fresnel)
              +glitter*vec3(1.5,1.32,.94)*uDay;
        `;
      }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + surface)
        .replace('#include <opaque_fragment>', lightPass + '\n#include <opaque_fragment>');
    };
  }
  for (const m of [
    materials.buildingWall,
    materials.buildingWallWarm,
    materials.creamPlaster,
    materials.concrete,
    materials.sandstone,
    materials.sandstoneBase,
    materials.redBrick,
    materials.creamTrim,
    materials.roofDark,
  ])
    finish(m, 'stone');
  finish(materials.vertexProps, 'mixed');
  for (const m of [materials.darkGlass, materials.tealGlass]) finish(m, 'glass');
  for (const m of [materials.brickPaving, materials.paving, materials.parking, materials.asphalt])
    finish(m, 'ground');
  finish(materials.water, 'water');
  return site;
}
