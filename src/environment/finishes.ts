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
  float nearFade=1.-smoothstep(36.,115.,length(vViewPosition));
  float patina=1.-smoothstep(.08,1.55,vCampus.y+.45*mineral);
  diffuseColor.rgb*=1.+.30*mineral+.20*aggregate+.11*(grit.r-.5);
  diffuseColor.rgb*=vec3(1.018,1.004,.978);
  diffuseColor.rgb*=1.+skin*nearFade*(.26*courseTint-.62*max(joints.x,joints.y));
  diffuseColor.rgb*=1.-patina*(.32+.20*bed.a)*(1.-wallN.y);
  diffuseColor.rgb+=warm*skin*mineral*vec3(.04,.021,.007);
  float streak=texture2D(uGrain,plane*vec2(.19,.012)).r-.5;
  diffuseColor.rgb*=1.+skin*(.25*streak+.18*mineral);
  normal=normalize(normal+.065*skin*vec3(dFdx(mineral),dFdy(mineral),0.));
  roughnessFactor=clamp(roughnessFactor+.16*mineral+.07*aggregate,.23,1.);
`;

const reflection = `
  vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  // Project the reflected direction onto the surrounding footprint mask.
  vec2 along=normalize(ray.xz+vec2(.0001));
  vec2 origin=(vCampus.xz-uExtent.xy)*uExtent.zw;
  float nearby=texture2D(uSite,origin+along*24.*uExtent.zw,1.).r;
  float distant=texture2D(uSite,origin+along*68.*uExtent.zw,1.5).r;
  vec2 horizonUV=along*vec2(1.37,1.62)+vCampus.xz*.009;
  vec4 skyline=texture2D(uGrain,horizonUV);
  float ridge=.085*(skyline.a-.45)+.13*(skyline.r-.5)+.02*(skyline.g-.5);
  float roof=max(.22*nearby,.092*distant);
  ridge+=.046;
  float over=smoothstep(ridge-.014,ridge+.032,ray.y);
  vec3 haze=mix(uHorizon,uZenith,smoothstep(.0,.67,ray.y));
  vec3 reflectedSky=mix(vec3(.045,.063,.034)*(.55+skyline.r),haze,over);
  reflectedSky=mix(reflectedSky,vec3(.37,.335,.28)*(.74+.41*skyline.r),
    (1.-smoothstep(roof-.01,roof+.012,ray.y))*smoothstep(-.055,.01,ray.y)*smoothstep(.02,.08,roof));
  float angle=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  float rim=angle*angle*angle*angle;
`;
const glazing = `
  vec2 panel=vec2(vCampus.x+vCampus.z,vCampus.y);
  vec2 room=floor(panel/vec2(3.8,3.65));
  float shade=texture2D(uGrain,(room+.5)/256.).g;
  float blind=step(.54,shade)*smoothstep(.72,.73,fract(panel.y/3.65));
  float warmth=step(.53,shade)*uLamps;
  float facingSky=smoothstep(-.36,.24,ray.y);
  float highLight=pow(max(dot(ray,uDirection),0.),180.);
  vec3 pane=outgoingLight*.30 + reflectedSky*(.36+.46*rim)*(.72+.36*shade)*(.14+.86*uDay);
  pane+=uDay*(vec3(.022,.052,.064)*facingSky+highLight*vec3(1.3,1.12,.88));
  pane*=.78+.24*smoothstep(.02,.42,1.-fract(panel.y/3.65));
  pane+=vec3(.72,.45,.23)*warmth*(.32+.3*shade)+blind*vec3(.048,.044,.036);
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
          vec4 grit=texture2D(uGrain,vCampus.xz*.685);
          float asphalt=1.-smoothstep(.09,.23,diffuseColor.r);
          float weather=texture2D(uGrain,vCampus.xz*.021).r-.5;
          diffuseColor.rgb*=(1.-.62*occlusion)*(.86+.27*wear.r+.24*(grit.g-.5)+weather*(.24+.52*asphalt));
          diffuseColor.rgb+=vec3(.024,.017,.011)*smoothstep(.59,.86,grit.a)*asphalt;
          roughnessFactor=clamp(roughnessFactor-.19*wear.r,.59,1.);
          normal=normalize(normal+.045*vec3(dFdx(wear.g),dFdy(wear.g),0.));
        `;
      }
      if (kind === 'water') {
        surface = `
          vec2 flow=vec2(uFlow,-uFlow*.42);
          vec2 lake=vCampus.xz;
          vec4 a=texture2D(uGrain,lake*vec2(.041,.092)+flow);
          vec4 b=texture2D(uGrain,lake.yx*vec2(.071,.029)-flow*.72);
          float depth=smoothstep(.44,.985,texture2D(uSite,(lake-uExtent.xy)*uExtent.zw,1.6).g);
          vec2 slope=(a.ra+b.ar-1.)*vec2(.032,.056);
          normal=normalize(normal+vec3(slope.x,0.,slope.y));
          diffuseColor.rgb=mix(vec3(.112,.126,.078),vec3(.017,.068,.068),depth)*(.9+.16*a.r+.08*b.r);
          roughnessFactor=.14+.16*(1.-depth);
        `;
        lightPass = `
          vec3 V=normalize(vViewPosition);
          float fres=pow(1.-clamp(dot(normal,V),0.,1.),4.0);
          vec3 lightDirV=normalize((viewMatrix*vec4(uDirection,0.)).xyz);
          vec3 reflSky=mix(uHorizon,uZenith,.5);
          outgoingLight=mix(outgoingLight,reflSky*(.48+.18*fres),clamp(.05+.42*fres,0.,.48));
          float spec=pow(max(dot(reflect(-V,normal),lightDirV),0.),180.);
          outgoingLight+=vec3(1.3,1.14,.86)*spec*.85*uDay;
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
