import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeColored, paintGeometry } from '../environment/materials';

/**
 * Shared geometry and material kit for the procedurally generated building
 * interiors. Every interior is merged into a handful of vertex-coloured
 * meshes (solid surfaces, glass, self-lit fixtures, sign atlas, doors), so a
 * building costs only a few draw calls while the exterior world is hidden.
 */

export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }
  next(): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length) % list.length];
  }
}

export interface AtlasCell {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

/**
 * One canvas texture per interior holds every room-number plate and wall
 * sign, so all signage in a building draws in a single call.
 */
export class SignAtlas {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly cells = new Map<string, AtlasCell>();
  private x = 4;
  private y = 4;
  private rowHeight = 0;
  private readonly size = 2048;

  constructor() {
    this.canvas = document.createElement('canvas');
    const scale = matchMedia('(pointer: coarse)').matches ? 0.5 : 1;
    this.canvas.width = this.canvas.height = this.size * scale;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available for interior signage.');
    this.ctx = ctx;
    ctx.scale(scale, scale);
    this.ctx.fillStyle = '#f2eee2';
    this.ctx.fillRect(0, 0, this.size, this.size);
  }

  add(
    text: string[],
    opts: { bg?: string; fg?: string; w?: number; h?: number; font?: number } = {},
  ): string {
    const key = text.join('|') + '|' + (opts.bg ?? '') + '|' + (opts.fg ?? '') + '|' + (opts.w ?? 0);
    const existing = this.cells.get(key);
    if (existing) return key;
    const w = opts.w ?? 128;
    const h = opts.h ?? 56;
    if (this.x + w + 4 > this.size) {
      this.x = 4;
      this.y += this.rowHeight + 4;
      this.rowHeight = 0;
    }
    if (this.y + h + 4 > this.size) {
      // Atlas full: reuse the first cell; extremely unlikely with 1024 px.
      this.x = 4;
      this.y = 4;
    }
    const x = this.x;
    const y = this.y;
    this.x += w + 4;
    this.rowHeight = Math.max(this.rowHeight, h);

    const ctx = this.ctx;
    const bg = opts.bg ?? '#f4f0e4';
    const fg = opts.fg ?? '#22303c';
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(30,40,50,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = text;
    let font = opts.font ?? Math.min(Math.floor(h * (lines.length > 1 ? 0.4 : 0.62)), 46);
    const maxWidth = w - 10;
    const setFont = (px: number) => {
      ctx.font = `700 ${px}px Arial, Helvetica, sans-serif`;
    };
    setFont(font);
    while (font > 8 && lines.some((line) => ctx.measureText(line).width > maxWidth)) {
      font -= 1;
      setFont(font);
    }
    const lineH = font * 1.12;
    lines.forEach((line, i) => {
      const ly = y + h / 2 + (i - (lines.length - 1) / 2) * lineH;
      ctx.fillText(line, x + w / 2, ly, maxWidth);
    });

    const cell: AtlasCell = {
      u0: (x + 1) / this.size,
      u1: (x + w - 1) / this.size,
      v0: 1 - (y + h - 1) / this.size,
      v1: 1 - (y + 1) / this.size,
    };
    this.cells.set(key, cell);
    return key;
  }

  cell(key: string, fallback: string[]): AtlasCell {
    if (!this.cells.has(key)) this.add(fallback);
    return this.cells.get(key)!;
  }

  texture(renderer?: THREE.WebGLRenderer): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(this.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 4;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  }
}

/** Per-interior material set. Materials are created once per loaded interior. */
export interface InteriorMaterials {
  solid: THREE.MeshStandardMaterial;
  contact: THREE.MeshBasicMaterial;
  glass: THREE.MeshStandardMaterial;
  emissive: THREE.MeshBasicMaterial;
  signs: THREE.MeshBasicMaterial;
  doors: THREE.MeshStandardMaterial;
  daylight: { value: number };
  signTexture: THREE.CanvasTexture;
  dispose(): void;
}

export function createInteriorMaterials(atlas: SignAtlas, renderer?: THREE.WebGLRenderer): InteriorMaterials {
  const signTexture = atlas.texture(renderer);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0 });
  // Pocket-local grain stays stable even far from the origin. Fade fine detail
  // with pixel footprint to avoid shimmering at shallow viewing angles.
  solid.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vSurface;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vSurface = transformed;
      #ifdef USE_INSTANCING
        vSurface = (instanceMatrix * vec4(transformed,1.)).xyz;
      #endif
      #include <project_vertex>`,
      );
    shader.fragmentShader =
      'varying vec3 vSurface;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p = vSurface;
      float wood = smoothstep(.045,.19,diffuseColor.r-diffuseColor.b);
      float fade = 1.-smoothstep(.008,.06,length(fwidth(p)));
      vec3 cell = fract(floor(p*155.) * vec3(.1031,.11369,.13787));
      cell += dot(cell,cell.yzx+19.19);
      float grain = fract((cell.x+cell.y)*cell.z)-.5;
      float fibres = sin(115.*(p.z+p.y)+2.*sin(p.x*3.+p.z*7.));
      diffuseColor.rgb *= 1. + fade*(grain*.084 + wood*fibres*.058);
    `,
      );
  };
  const contact = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    toneMapped: false,
    fog: false,
    depthWrite: false,
  });
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const emissive = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // Backlit translucent glazing uses the same batch as the ceiling fixtures.
  const daylight = { value: 1 };
  emissive.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight;
    shader.vertexShader =
      'varying float paneHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      paneHeight=uv.y;`,
      );
    shader.fragmentShader =
      'varying float paneHeight; uniform float daylight;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(diffuseColor.b > diffuseColor.r+.16 && diffuseColor.g>.7){
        vec3 sky=mix(vec3(.35,.47,.37),vec3(.89,.93,.87),smoothstep(.05,.48,paneHeight));
        sky=mix(sky,vec3(.52,.73,.84),smoothstep(.48,1.,paneHeight));
        diffuseColor.rgb=mix(vec3(.025,.048,.074),sky,daylight);
      }`,
      );
  };
  const signs = new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false, side: THREE.DoubleSide });
  const doors = new THREE.MeshStandardMaterial({ color: 0xb08a5f, roughness: 0.72 });
  return {
    solid,
    contact,
    glass,
    emissive,
    signs,
    doors,
    signTexture,
    daylight,
    dispose() {
      contact.dispose();
      solid.dispose();
      glass.dispose();
      emissive.dispose();
      signs.dispose();
      doors.dispose();
      signTexture.dispose();
    },
  };
}

export interface SignRequest {
  cell: string;
  w: number;
  h: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Collects vertex-coloured geometry and sign planes for one floor. */
export class GeometryBucket {
  solid: THREE.BufferGeometry[] = [];
  glass: THREE.BufferGeometry[] = [];
  emissive: THREE.BufferGeometry[] = [];
  signs: THREE.BufferGeometry[] = [];

  private boxes: number[][] = [[], []];
  private shadows: number[] = [];

  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    rotY = 0,
    rounded = false,
  ): void {
    this.boxes[rounded ? 1 : 0].push(w, h, d, x, y, z, hex, rotY);
  }

  contact(x: number, y: number, z: number, w: number, d: number): void {
    this.shadows.push(x, y, z, w, d);
  }

  private instances(group: THREE.Group, materials: InteriorMaterials): void {
    const transform = new THREE.Matrix4(),
      size = new THREE.Vector3(),
      tint = new THREE.Color();
    this.boxes.forEach((data, batch) => {
      if (!data.length) return;
      const geometry = batch ? new RoundedBoxGeometry(1, 1, 1, 1, 0.115) : new THREE.BoxGeometry();
      geometry.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3),
      );
      const mesh = new THREE.InstancedMesh(geometry, materials.solid, data.length / 8);
      for (let i = 0; i < data.length; i += 8) {
        size.set(Math.max(0.01, data[i]), Math.max(0.01, data[i + 1]), Math.max(0.01, data[i + 2]));
        transform
          .makeRotationY(data[i + 7])
          .scale(size)
          .setPosition(data[i + 3], data[i + 4], data[i + 5]);
        mesh.setMatrixAt(i / 8, transform);
        mesh.setColorAt(i / 8, tint.setHex(data[i + 6]));
      }
      mesh.name = group.name + (batch ? '-upholstery' : '-joinery');
      group.add(mesh);
    });
    const data = this.shadows;
    if (!data.length) return;
    const plane = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2);
    const pos = plane.attributes.position;
    const shade = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const v = 1 - 0.64 * Math.max(0, 1 - 4 * (pos.getX(i) ** 2 + pos.getZ(i) ** 2)) ** 2;
      shade.setXYZ(i, v, v, v);
    }
    plane.setAttribute('color', shade);
    const mesh = new THREE.InstancedMesh(plane, materials.contact, data.length / 5);
    for (let i = 0; i < data.length; i += 5) {
      mesh.setMatrixAt(
        i / 5,
        transform.makeScale(data[i + 3], 1, data[i + 4]).setPosition(data[i], data[i + 1], data[i + 2]),
      );
    }
    group.add(mesh);
  }

  boxGlass(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): void {
    const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d));
    g.translate(x, y, z);
    paintGeometry(g, hex);
    this.glass.push(g);
  }

  emissiveBox(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rotY = 0): void {
    const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d));
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    paintGeometry(g, hex);
    this.emissive.push(g);
  }

  cyl(
    rTop: number,
    rBottom: number,
    h: number,
    x: number,
    y: number,
    z: number,
    hex: number,
    seg = 10,
    rotZ = 0,
    rotX = 0,
  ): void {
    const g = new THREE.CylinderGeometry(rTop, rBottom, Math.max(0.01, h), seg);
    if (rotZ) g.rotateZ(rotZ);
    if (rotX) g.rotateX(rotX);
    g.translate(x, y, z);
    paintGeometry(g, hex);
    this.solid.push(g);
  }

  sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1): void {
    const g = new THREE.SphereGeometry(r, 8, 6);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    g.translate(x, y, z);
    paintGeometry(g, hex);
    this.solid.push(g);
  }

  cone(r: number, h: number, x: number, y: number, z: number, hex: number, seg = 8): void {
    const g = new THREE.ConeGeometry(r, h, seg);
    g.translate(x, y, z);
    paintGeometry(g, hex);
    this.solid.push(g);
  }

  sign(req: SignRequest, atlas: SignAtlas): void {
    const cell = atlas.cell(req.cell, [req.cell]);
    const g = new THREE.PlaneGeometry(req.w, req.h);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, cell.u0 + u * (cell.u1 - cell.u0), cell.v0 + v * (cell.v1 - cell.v0));
    }
    if (req.yaw) g.rotateY(req.yaw);
    g.translate(req.x, req.y, req.z);
    this.signs.push(g);
  }

  isEmpty(): boolean {
    return (
      !this.boxes.some((batch) => batch.length) &&
      !this.shadows.length &&
      this.solid.length + this.glass.length + this.emissive.length + this.signs.length === 0
    );
  }

  /** Build merged meshes for this bucket. */
  build(materials: InteriorMaterials, namePrefix: string): THREE.Group {
    const group = new THREE.Group();
    group.name = namePrefix;
    this.instances(group, materials);
    if (this.solid.length) {
      const mesh = new THREE.Mesh(mergeColored(this.solid), materials.solid);
      mesh.name = `${namePrefix}-solid`;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      group.add(mesh);
    }
    if (this.glass.length) {
      const mesh = new THREE.Mesh(mergeColored(this.glass), materials.glass);
      mesh.name = `${namePrefix}-glass`;
      mesh.renderOrder = 2;
      group.add(mesh);
    }
    if (this.emissive.length) {
      const mesh = new THREE.Mesh(mergeColored(this.emissive), materials.emissive);
      mesh.name = `${namePrefix}-lights`;
      group.add(mesh);
    }
    if (this.signs.length) {
      const merged = mergeGeometries(this.signs, false);
      if (merged) {
        const mesh = new THREE.Mesh(merged, materials.signs);
        mesh.name = `${namePrefix}-signs`;
        group.add(mesh);
      }
    }
    return group;
  }

  dispose(): void {
    this.shadows.length = 0;
    this.boxes.forEach((batch) => (batch.length = 0));
    for (const list of [this.solid, this.glass, this.emissive, this.signs]) {
      for (const g of list) g.dispose();
      list.length = 0;
    }
  }
}

/** Count triangles in a built group for documentation and budget checks. */
export function countTriangles(group: THREE.Object3D): number {
  let triangles = 0;
  group.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    const per = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    const inst = mesh as THREE.InstancedMesh;
    triangles += per * (inst.isInstancedMesh ? inst.count : 1);
  });
  return Math.round(triangles);
}

/** Unit door leaf geometry (1 wide x 1 tall x 0.05 deep, hinge at local x=0). */
export function unitDoorGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 0.05);
  g.translate(0.5, 0.5, 0);
  return g;
}

export function geometryListTriangleCount(list: THREE.BufferGeometry[]): number {
  let total = 0;
  for (const g of list) total += (g.index ? g.index.count : g.attributes.position.count) / 3;
  return Math.round(total);
}
