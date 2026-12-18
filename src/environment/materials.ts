import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Shared, lightweight material library for the whole campus scene.
 * No photo textures and no PBR stacks: flat albedo plus a handful of small
 * procedural canvas tiles (brick paving, slabs, asphalt, water ripple, foliage).
 * All materials share one light/fog model, so the palette stays coherent.
 */
export interface MaterialLibrary {
  // Architecture
  creamPlaster: THREE.MeshStandardMaterial;
  creamTrim: THREE.MeshStandardMaterial;
  redBrick: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  sandstoneBase: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  roofDark: THREE.MeshStandardMaterial;
  metalShell: THREE.MeshStandardMaterial;
  tealGlass: THREE.MeshStandardMaterial;
  darkGlass: THREE.MeshStandardMaterial;
  buildingWall: THREE.MeshStandardMaterial;
  buildingWallWarm: THREE.MeshStandardMaterial;
  // Ground
  brickPaving: THREE.MeshStandardMaterial;
  paving: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  parking: THREE.MeshStandardMaterial;
  groundGrass: THREE.MeshStandardMaterial;
  lawn: THREE.MeshStandardMaterial;
  denseGreen: THREE.MeshStandardMaterial;
  wetland: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  // Vegetation and props
  hedge: THREE.MeshStandardMaterial;
  shrub: THREE.MeshStandardMaterial;
  vertexVegetation: THREE.MeshStandardMaterial;
  vertexProps: THREE.MeshStandardMaterial;
  grassBlades: THREE.MeshStandardMaterial;
  impostor: THREE.MeshLambertMaterial;
  lampGlass: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshBasicMaterial;
  // Small procedural textures (exposed so tests can inspect texture memory)
  waterTexture: THREE.CanvasTexture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileNoise(size: number, cells: number, seed: number): Float32Array {
  const rng = mulberry32(seed);
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const sy = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
    for (let x = 0; x < size; x += 1) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const sx = (fx - x0) ** 2 * (3 - 2 * (fx - x0));
      const a = grid[(y0 % cells) * cells + (x0 % cells)];
      const b = grid[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = grid[((y0 + 1) % cells) * cells + (x0 % cells)];
      const d = grid[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      const top = a + (b - a) * sx;
      const bottom = c + (d - c) * sx;
      out[y * size + x] = top + (bottom - top) * sy;
    }
  }
  return out;
}

function canvasTexture(canvas: HTMLCanvasElement, repeatMetres: number): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.repeat.set(1 / repeatMetres, 1 / repeatMetres);
  return texture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')!];
}

/** Neutral, near-white tileable ground detail. Material colour supplies the hue. */
function groundDetailTexture(seed: number, repeatMetres: number, lumaSpread = 0.26): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const coarse = tileNoise(size, 4, seed);
  const mid = tileNoise(size, 12, seed + 1);
  const fine = tileNoise(size, 48, seed + 2);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i += 1) {
    const v = 0.70 + lumaSpread * (0.5 * coarse[i] + 0.3 * mid[i] + 0.2 * fine[i]);
    const r = Math.min(255, 255 * v * (0.96 + 0.07 * mid[i]));
    const g = Math.min(255, 255 * v);
    const b = Math.min(255, 255 * v * (0.90 + 0.07 * coarse[i]));
    image.data[i * 4] = r;
    image.data[i * 4 + 1] = g;
    image.data[i * 4 + 2] = b;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas, repeatMetres);
  // Broad colour fields sampled twice per lawn fragment need only trilinear filtering.
  texture.anisotropy = 1;
  return texture;
}

/** Running-bond brick paving tile (2.4 m square, 0.30 x 0.15 m bricks). */
function brickPavingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const image = ctx.createImageData(size, size);
  const rng = mulberry32(771);
  const brickTone = new Float32Array(256);
  for (let i = 0; i < brickTone.length; i += 1) brickTone[i] = 0.94 + rng() * 0.07;
  const cols = 8;
  const rows = 16;
  const bw = size / cols;
  const bh = size / rows;
  for (let y = 0; y < size; y += 1) {
    const row = Math.floor(y / bh);
    const ly = y - row * bh;
    for (let x = 0; x < size; x += 1) {
      const shifted = x + (row % 2) * (bw / 2);
      const col = Math.floor(shifted / bw) % cols;
      const lx = shifted - Math.floor(shifted / bw) * bw;
      const joint = ly < 1 || lx < 1;
      const tone = joint ? 0.78 : brickTone[(row * 13 + col * 7) % 256];
      const grain = 0.93 + rng() * 0.12;
      const i = (y * size + x) * 4;
      const v = Math.min(255, 236 * tone * grain);
      image.data[i] = v;
      image.data[i + 1] = v * 0.97;
      image.data[i + 2] = v * 0.93;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvasTexture(canvas, 2.4);
}

/** Large pale stone slab paving (4 m tile, 1 m slabs with thin joints). */
function slabPavingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  const image = ctx.createImageData(size, size);
  const rng = mulberry32(4421);
  const slabTone: number[] = [];
  for (let i = 0; i < 16; i += 1) slabTone.push(0.93 + rng() * 0.07);
  const slab = size / 4;
  const aggregate = tileNoise(size, 38, 131);
  for (let y = 0; y < size; y += 1) {
    const sy = Math.floor(y / slab);
    const ly = y - sy * slab;
    for (let x = 0; x < size; x += 1) {
      const sx = Math.floor(x / slab);
      const lx = x - sx * slab;
      const joint = ly < 1.1 || lx < 1.1;
      const tone = joint ? 0.81 : slabTone[(sy * 4 + sx) % 16];
      const grain = 0.9 + 0.09 * rng() + 0.09 * aggregate[y*size+x];
      const v = Math.min(255, 244 * tone * grain);
      const i = (y * size + x) * 4;
      image.data[i] = v;
      image.data[i + 1] = v * 0.99;
      image.data[i + 2] = v * 0.96;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvasTexture(canvas, 4.0);
}

function asphaltTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const coarse = tileNoise(size, 6, 91);
  const fine = tileNoise(size, 48, 92);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i += 1) {
    const v = 0.76 + 0.14 * coarse[i] + 0.14 * fine[i];
    const i4 = i * 4;
    image.data[i4] = Math.min(255, 236 * v);
    image.data[i4 + 1] = Math.min(255, 238 * v);
    image.data[i4 + 2] = Math.min(255, 240 * v);
    image.data[i4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvasTexture(canvas, 4.5);
}

function waterTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size);
  const a = tileNoise(size, 4, 311);
  const b = tileNoise(size, 10, 312);
  const c = tileNoise(size, 26, 313);
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const wave = Math.sin((x / size) * Math.PI * 2 * 3 + a[i] * 5) * 0.5 + 0.5;
      const v = 0.72 + 0.14 * wave + 0.12 * b[i] + 0.06 * c[i];
      const i4 = i * 4;
      image.data[i4] = Math.min(255, 244 * v);
      image.data[i4 + 1] = Math.min(255, 248 * v);
      image.data[i4 + 2] = Math.min(255, 252 * v);
      image.data[i4 + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvasTexture(canvas, 34);
}

/** Soft radial pool drawn under each lantern at night (additive, opacity keyed by time of day). */
function lampGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size);
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 214, 150, 0.95)');
  gradient.addColorStop(0.35, 'rgba(255, 196, 120, 0.5)');
  gradient.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Two original, seeded views in one atlas. The right tile fills the crown
// from above when flying, so the crossing side views never form a star.
function treeImpostorTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  canvas.width = 512;
  const rng = mulberry32(5581);
  ctx.strokeStyle = '#715843';
  ctx.lineCap = 'round';
  const branch = (x: number, y: number, endX: number, endY: number, width: number) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (endX - x) * 0.32, (y + endY) / 2, endX, endY);
    ctx.stroke();
  };
  branch(128, 255, 126, 155, 11);
  branch(126, 160, 137, 69, 6);
  const palette = ['#344426', '#465934', '#526936', '#667d3b', '#819549', '#99aa5a'];
  for (let tile = 0; tile < 2; tile++) {
    const clusters = Array.from({ length: 52 }, (_, i) => {
      const angle = i * 2.4;
      const r = Math.sqrt(rng()) * (0.78 + 0.22 * rng());
      const x = 128 + 95 * r * Math.cos(angle);
      const y = (tile ? 128 : 84) + (tile ? 95 : 64) * r * Math.sin(angle);
      if (!tile) branch(127, 156 + rng() * 27, x, y, 1.5 + 2 * rng());
      return { x, y, r };
    });
    clusters.sort((a, b) => b.y - a.y);
    for (const { x, y, r } of clusters) {
      const shade = tile ? 1 - r * 0.65 : 1 - y / 174;
      for (let j = 0; j < 110; j++) {
        const a = rng() * Math.PI * 2,
          radius = Math.sqrt(rng()) * 29;
        const dy = Math.sin(a) * radius * 0.8;
        const tone = Math.floor(3.5 * shade + rng() * 2.4 - dy * 0.066);
        ctx.fillStyle = palette[Math.max(0, Math.min(5, tone))];
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * radius, y + dy, 2 + rng() * 4, 1 + rng() * 3, a, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    ctx.translate(256, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

export function createMaterialLibrary(): MaterialLibrary {
  const std = (color: number, roughness = 0.95, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  // A single mipmapped leaf pattern shared by all clipped and rounded shrubs.
  const [bush, brush] = makeCanvas(256);
  const random = mulberry32(331);
  brush.fillStyle = '#86867c';
  brush.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3900; ++i) {
    const value = Math.floor(112 + 143 * random());
    brush.fillStyle = `rgb(${value},${value},${value - 10})`;
    brush.beginPath();
    brush.ellipse(
      random() * 256,
      random() * 256,
      3 + random() * 5,
      1 + random() * 2,
      random() * Math.PI,
      0,
      2 * Math.PI,
    );
    brush.fill();
  }
  const hedgeTile = canvasTexture(bush, 0.85);
  const bushMaterial = () =>
    new THREE.MeshStandardMaterial({
      map: hedgeTile,
      vertexColors: true,
      roughness: 0.93,
    });
  const grassTile = groundDetailTexture(11, 11, 0.24);
  const lawnTile = groundDetailTexture(23, 6.5, 0.2);
  const denseTile = groundDetailTexture(37, 14, 0.24);
  const brickTile = brickPavingTexture();
  const slabTile = slabPavingTexture();
  const roadTile = asphaltTexture();
  const waterTile = waterTexture();
  // Reuse the animated ripple tile for relief. Sample the sky at a grazing
  // angle without allocating a mirror camera or a reflection framebuffer.
  const water = new THREE.MeshStandardMaterial({
    color:0x406863,map:waterTile,bumpMap:waterTile,bumpScale:.09,roughness:.31,metalness:.03,
  });
  water.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.58,1.74,2.1),rim*.68);
      #include <opaque_fragment>
    `);
  };
  const impostorTile = treeImpostorTexture();

  const tealGlass = new THREE.MeshStandardMaterial({
    color: 0x2f6570,
    roughness: 0.26,
    metalness: 0.1,
    emissive: 0xffb668,
    emissiveIntensity: 0,
  });
  const darkGlass = new THREE.MeshStandardMaterial({
    color: 0x242b29,
    roughness: 0.3,
    metalness: 0.08,
    emissive: 0xffc27a,
    emissiveIntensity: 0,
  });
  // Sky and ground reflection gradient, attenuated by the same daylight
  // that controls the warm night windows. Shared by all landmark panes.
  for (const glass of [tealGlass, darkGlass]) {
    glass.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float above = smoothstep(-.08,.15,reflected.y);
        vec3 tint = mix(vec3(.048,.061,.044),vec3(.19,.33,.42),above);
        float rim = pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.0,1.0),3.0);
        outgoingLight += tint * (.23 + .54*rim) * max(0.0, 1.0 - emissive.r*3.0);
        #include <opaque_fragment>
      `,
      );
    };
  }
  const lampGlass = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    roughness: 0.4,
    metalness: 0,
    emissive: 0xffbd6a,
    emissiveIntensity: 0,
  });
  const lampGlow = new THREE.MeshBasicMaterial({
    map: lampGlowTexture(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });

  return {
    creamPlaster: std(0xf0e5d0, 0.95),
    creamTrim: std(0xfaf4e8, 0.92),
    redBrick: std(0xb2513a, 0.93),
    sandstone: std(0xdcba9c, 0.9),
    sandstoneBase: std(0xb2533c, 0.9),
    concrete: std(0xefebe2, 0.88),
    roofDark: std(0x70706a, 0.92),
    metalShell: std(0xdcdfdc, 0.72, 0.12),
    tealGlass,
    darkGlass,
    buildingWall: std(0xe8dec8, 0.95),
    buildingWallWarm: std(0xe2d5bd, 0.95),

    brickPaving: new THREE.MeshStandardMaterial({ color: 0xc9bdac, map: brickTile, roughness: 0.93 }),
    paving: new THREE.MeshStandardMaterial({ color: 0xc8c2b6, map: slabTile, roughness: 0.92 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x686c69, map: roadTile, roughness: 0.95 }),
    parking: new THREE.MeshStandardMaterial({ color: 0x8a8f8f, map: roadTile, roughness: 0.96 }),
    groundGrass: new THREE.MeshStandardMaterial({ color: 0x989e71, map: grassTile, roughness: 1 }),
    lawn: new THREE.MeshStandardMaterial({ color: 0x899958, map: lawnTile, roughness: 1 }),
    denseGreen: new THREE.MeshStandardMaterial({ color: 0x65774c, map: denseTile, roughness: 1 }),
    wetland: new THREE.MeshStandardMaterial({ color: 0x797a52, map: denseTile, roughness: 1 }),
    water,
    hedge: bushMaterial(),
    shrub: bushMaterial(),
    vertexVegetation: bushMaterial(),
    vertexProps: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.86 }),
    grassBlades: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
    }),
    impostor: new THREE.MeshLambertMaterial({
      map: impostorTile,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
    }),
    lampGlass,
    lampGlow,
    waterTexture: waterTile,
  };
}

/** Add one flat vertex colour to a geometry (linear working colour space). */
export function paintGeometry(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colours[i * 3] = c.r;
    colours[i * 3 + 1] = c.g;
    colours[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

/** Merge geometries into one vertex-coloured draw call. */
export function mergeColored(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = parts.map((part) => {
    const g = part.index ? part.toNonIndexed() : part.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.color) paintGeometry(g, 0xffffff);
    return g;
  });
  return mergeGeometries(prepared, false) ?? prepared[0];
}

/** Merge textures/UV geometry (ground layers) into one draw call. */
export function mergeWithUv(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = parts.map((part) => {
    const g = part.index ? part.toNonIndexed() : part.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });
  return mergeGeometries(prepared, false) ?? prepared[0];
}
