import { grainTile } from '../environment/finishes';
import type { LightField } from './lightField';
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

export function createInteriorMaterials(
  atlas: SignAtlas,
  field: LightField,
  renderer?: THREE.WebGLRenderer,
): InteriorMaterials {
  const signTexture = atlas.texture(renderer);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0 });
  // Pocket-local grain stays stable even far from the origin. Fade fine detail
  // with pixel footprint to avoid shimmering at shallow viewing angles.
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, field.uniforms, { uWeave: { value: grainTile() }, daylight });
    shader.vertexShader =
      'varying vec3 vSurface; varying vec2 vPlanAxis;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vPlanAxis=modelMatrix[0].xz;
      vSurface = transformed;
      #ifdef USE_INSTANCING
        vSurface = (instanceMatrix * vec4(transformed,1.)).xyz;
      #endif
      #include <project_vertex>`,
      );
    shader.fragmentShader =
      `varying vec3 vSurface; varying vec2 vPlanAxis;
       uniform sampler2D uWeave,uField;
       uniform vec4 uPlan;
       uniform vec2 uLevel;
       uniform float daylight;
      ` +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 p=vSurface;
      float level=clamp(floor((p.y+.045)/uLevel.x),0.,uLevel.y-1.);
      float h=p.y-level*uLevel.x;
      vec2 lookup=clamp(p.xz*uPlan.zw+uPlan.xy,.002,.998);
      lookup.y=(lookup.y+level)/uLevel.y;
      vec4 field=texture2D(uField,lookup);
      // The alpha field encodes the footprint of raised work surfaces.
      float underDesk=field.a*(1.-smoothstep(.02,.52,h));
      float floorShade=(1.-smoothstep(.04,.98,h))*field.r;
      float edge=1.-smoothstep(.0,.42,min(h,uLevel.x-.25-h));
      vec3 N=abs(inverseTransformDirection(normal,viewMatrix));
      vec2 st=N.y>.7?p.xz:vec2(p.x+p.z,p.y);
      vec4 detail=texture2D(uWeave,st*vec2(.58,1.35));
      float wood=smoothstep(.085,.22,diffuseColor.r-diffuseColor.b);
      float cloth=1.-smoothstep(.05,.27,diffuseColor.g);
      float relief=(detail.r-.5)*.21+(detail.g-.5)*(.15+cloth*.37)+(detail.b-.5)*wood*.24;
      float broad=.5+.5*sin(p.x*.33+sin(p.z*.27)*1.7)*sin(p.z*.29+p.y*.73);
      diffuseColor.rgb*=(1.+relief+.045*(broad-.5))*(1.-.17*edge*(1.-N.y))*((1.-.73*floorShade)*(1.-.48*underDesk));
      diffuseColor.rgb*=vec3(.78,.78,.79)+field.b*vec3(.37,.304,.225)+field.g*daylight*vec3(.49,.64,.78);
      roughnessFactor=clamp(.79+cloth*.15-.23*wood-.28*N.y*(1.-cloth)+.15*(detail.r-.5),.32,1.);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        // A soft image of the fixture footprint in polished flooring.
        vec3 bounce=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 localBounce=vec2(dot(vPlanAxis,bounce.xz),dot(vec2(-vPlanAxis.y,vPlanAxis.x),bounce.xz));
        vec2 reflected=lookup+vec2(1.,1./uLevel.y)*uPlan.zw*localBounce*uLevel.x/max(.22,bounce.y);
        reflected=clamp(reflected,vec2(.002,(level+.002)/uLevel.y),vec2(.998,(level+.998)/uLevel.y));
        vec4 reflectedField=texture2D(uField,reflected);
        float polish=N.y*(1.-smoothstep(.04,.15,abs(h)))*(1.-floorShade);
        outgoingLight+=polish*(.03+.16*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.))*
          (daylight*vec3(.68,.84,1.)*reflectedField.g+vec3(.9,.76,.58)*reflectedField.b);
        float sheen=pow(field.b,5.)*(1.-smoothstep(.01,.1,abs(h)))*N.y;
        outgoingLight+=vec3(.062,.051,.042)*sheen*(1.-field.r);
        #include <opaque_fragment>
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
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const emissive = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // Backlit translucent glazing uses the same batch as the ceiling fixtures.
  const daylight = { value: 1 };
  emissive.onBeforeCompile = (shader) => {
    shader.uniforms.daylight = daylight;
    shader.uniforms.uWeave = { value: grainTile() };
    shader.vertexShader =
      'varying vec3 panePos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       panePos=position;`,
      );
    shader.fragmentShader =
      'varying vec3 panePos; uniform float daylight; uniform sampler2D uWeave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(diffuseColor.r<.001 && diffuseColor.b>.99){
        float h=diffuseColor.g;
        vec4 trees=texture2D(uWeave,vec2(panePos.x+panePos.z,panePos.y)*.19);
        vec4 clouds=texture2D(uWeave,vec2(panePos.x+panePos.z,panePos.y)*vec2(.06,.11)+.27);
        float horizon=smoothstep(.27,.5,h+.32*(trees.r-.5));
        vec3 sky=mix(vec3(.8,.9,.92),vec3(.29,.55,.75),h);
        sky=mix(sky,vec3(.96,.95,.91),smoothstep(.52,.72,clouds.r)*smoothstep(.35,.75,h)*.55);
        sky+=vec3(1.,.83,.62)*.22*pow(max(0.,1.-abs(h-.3)*2.4),4.);
        vec3 garden=mix(vec3(.04,.08,.032),vec3(.49,.55,.27),trees.r);
        vec3 scene=mix(garden,sky,horizon);
        diffuseColor.rgb=mix(vec3(.012,.026,.06),scene,daylight)*(.8+.24*h);
      }`,
      );
  };
  const signs = new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false, side: THREE.DoubleSide });
  const doors = new THREE.MeshStandardMaterial({ color: 0xb08a5f, roughness: 0.72 });
  doors.onBeforeCompile = (shader) => {
    shader.uniforms.uWeave = { value: grainTile() };
    shader.vertexShader =
      'varying vec2 vDoor;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vDoor=position.xy;`,
      );
    shader.fragmentShader =
      'varying vec2 vDoor; uniform sampler2D uWeave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec4 grain=texture2D(uWeave,vDoor.yx*vec2(1.2,2.5));
      float bevel=smoothstep(.0,.065,min(min(vDoor.x,vDoor.y),min(1.-vDoor.x,1.-vDoor.y)));
      diffuseColor.rgb*= (.54+.36*grain.r+.28*grain.b)*(.74+.26*bevel);
    `,
      );
  };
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
      field.texture.dispose();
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

  // Folded lanceolate leaves, merged with the rest of the floor.
  foliage(x: number, y: number, z: number, scale: number) {
    const vertices: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4,
        c = Math.cos(angle),
        s = Math.sin(angle);
      const green = new THREE.Color([0x405936, 0x597447, 0x6d8349, 0x3c583d][i % 4]);
      for (let j = 0; j <= 5; j++) {
        const t = j / 5,
          reach = (0.46 - 0.017 * i) * t,
          curve = Math.sin(Math.PI * t);
        for (const side of [-1, 0, 1]) {
          const k = vertices.length / 3,
            w = side * curve * 0.075;
          const h = 0.54 + i * 0.038 + curve * 0.135 + t * (0.02 * i - 0.09) + Math.abs(w) * 0.35;
          vertices.push(x + scale * (reach * c - w * s), y + h * scale, z + scale * (reach * s + w * c));
          const light = 0.63 + 0.47 * t + 0.14 * side;
          colors.push(green.r * light, green.g * light, green.b * light);
          if (j && side !== -1) indices.push(k - 4, k - 3, k, k - 4, k, k - 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const underside = g.clone();
    underside.setIndex([...indices].reverse());
    underside.computeVertexNormals();
    this.solid.push(g, underside);
  }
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

  private sources: number[] = [];
  bake(field: LightField, level: number, base: number, height: number) {
    for (const data of this.boxes) {
      for (let i = 0; i < data.length; i += 8) {
        const w = data[i],
          h = data[i + 1],
          d = data[i + 2],
          x = data[i + 3],
          y = data[i + 4] - base,
          z = data[i + 5];
        if (y > .3 && y < 1.15 && w > .28 && d > .28 && h < .15) {
          field.stamp(3, x, z, w, d, level, .3 + y*.48, .86);
        }
        if (h < 0.12 || y - h / 2 > 0.14 || y < 0.02 || (w > 4 && d > 4)) continue;
        const structural = h > height * 0.66;
        const cos = Math.abs(Math.cos(data[i + 7])),
          sin = Math.abs(Math.sin(data[i + 7]));
        field.stamp(
          0,
          x,
          z,
          w * cos + d * sin,
          d * cos + w * sin,
          level,
          structural ? 0.86 : 0.35,
          structural ? 0.86 : 0.71,
        );
      }
    }
    for (let i = 0; i < this.sources.length; i += 6) {
      const [x, y, z, w, d, pane] = this.sources.slice(i, i + 6);
      if (pane) field.stamp(1, x, z, w, d, level, 4, 0.98);
      else if (y - base > height * 0.6) field.stamp(2, x, z, w, d, level, 2.35, 0.94);
    }
  }

  emissiveBox(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rotY = 0): void {
    const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d));
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    paintGeometry(g, hex);
    // Preserve per-pane height through the colour-only merge. Use the
    // unused green component of the glazing sentinel for the gradient.
    const pane = hex === 0xcfe6f1;
    if (pane) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) g.attributes.color.setXYZ(i, 0, (pos.getY(i) - y) / h + 0.5, 1);
    }
    this.sources.push(x, y, z, w, d, pane ? 1 : 0);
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
    this.sources.length = 0;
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
