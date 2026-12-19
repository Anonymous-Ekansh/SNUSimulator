import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';

export interface CharacterColors {
  skin: number;
  hair: number;
  shirt: number;
  trousers: number;
  shoes: number;
  bike: number;
}

export type CharacterColorKey = keyof CharacterColors;

export interface ColorOption {
  name: string;
  hex: number;
}

export const CHARACTER_OPTIONS: Record<CharacterColorKey, { label: string; options: ColorOption[] }> = {
  shirt: {
    label: 'Shirt',
    options: [
      { name: 'Teal', hex: 0x2f6570 },
      { name: 'Coral', hex: 0xbc5a48 },
      { name: 'Mustard', hex: 0xcf9a3f },
      { name: 'Navy', hex: 0x2d3e5c },
      { name: 'Forest', hex: 0x3f6b50 },
      { name: 'Cream', hex: 0xe6dcc8 },
    ],
  },
  trousers: {
    label: 'Trousers',
    options: [
      { name: 'Charcoal', hex: 0x30363f },
      { name: 'Navy', hex: 0x2b3a52 },
      { name: 'Khaki', hex: 0x9c8660 },
      { name: 'Slate', hex: 0x56626c },
    ],
  },
  skin: {
    label: 'Skin',
    options: [
      { name: 'Light', hex: 0xdfb18e },
      { name: 'Tan', hex: 0xc48e6a },
      { name: 'Brown', hex: 0x9e6a48 },
      { name: 'Deep', hex: 0x7a4c34 },
    ],
  },
  hair: {
    label: 'Hair',
    options: [
      { name: 'Black', hex: 0x211c1a },
      { name: 'Brown', hex: 0x4b3425 },
      { name: 'Auburn', hex: 0x6f3d2b },
      { name: 'Grey', hex: 0x8a8a86 },
    ],
  },
  shoes: {
    label: 'Shoes',
    options: [
      { name: 'White', hex: 0xe9e5dc },
      { name: 'Black', hex: 0x2a2a2c },
      { name: 'Red', hex: 0x9d3b32 },
      { name: 'Sand', hex: 0x8b6b4c },
    ],
  },
  bike: {
    label: 'Bicycle',
    options: [
      { name: 'Brick', hex: 0xb5533c },
      { name: 'Teal', hex: 0x2f6570 },
      { name: 'Mustard', hex: 0xc7913a },
      { name: 'Graphite', hex: 0x3a4240 },
      { name: 'Cream', hex: 0xd8ceb8 },
    ],
  },
};

export const DEFAULT_CHARACTER_COLORS: CharacterColors = {
  skin: 0xc48e6a,
  hair: 0x211c1a,
  shirt: 0x2f6570,
  trousers: 0x30363f,
  shoes: 0xe9e5dc,
  bike: 0xb5533c,
};

export type HairStyle = 'short' | 'long' | 'bun' | 'cap';
export type OutfitStyle = 'tee' | 'hoodie' | 'jacket';
export interface CharacterStyle {
  trail?: boolean;
  hairStyle: HairStyle;
  outfit: OutfitStyle;
  backpack: boolean;
}
export const HAIR_STYLES: { id: HairStyle; name: string }[] = [
  { id: 'short', name: 'Short' },
  { id: 'long', name: 'Long' },
  { id: 'bun', name: 'Bun' },
  { id: 'cap', name: 'Cap' },
];
export const OUTFIT_STYLES: { id: OutfitStyle; name: string }[] = [
  { id: 'tee', name: 'T-shirt' },
  { id: 'hoodie', name: 'Hoodie' },
  { id: 'jacket', name: 'Jacket' },
];
export const DEFAULT_CHARACTER_STYLE: CharacterStyle = { hairStyle: 'short', outfit: 'tee', backpack: true };

// ---------------------------------------------------------------------------
// Geometry helpers (all vertex-coloured; one shared material per character).
// ---------------------------------------------------------------------------

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hex: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function sphere(
  r: number,
  x: number,
  y: number,
  z: number,
  hex: number,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  // Smooth organic forms hold up in close third-person views without materially
  // changing the character's small contribution to the scene triangle budget.
  const g = new THREE.SphereGeometry(r, 18, 12);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function tube(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
  hex: number,
  radial = 6,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, radial, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return paintGeometry(g, hex);
}

// Smooth elliptical cross sections. Offsetting each ring in depth lets the
// same mesh describe a jawline, shoe last or tapered sleeve without seams.
function contour(hex: number, rings: [number, number, number, number?][], sides = 18) {
  const points: number[] = [],
    indices: number[] = [];
  rings.forEach(([y, w, d, z = 0], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * Math.PI) / sides;
      points.push(w * Math.sin(a), y, z + d * Math.cos(a));
      if (!i) continue;
      const l = (i - 1) * sides + j,
        r = (i - 1) * sides + ((j + 1) % sides);
      indices.push(l, r, l + sides, r, r + sides, l + sides);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return paintGeometry(g, hex);
}

// Single continuous skin surface from chin to brow. The crowd uses a
// coarser sampling of the same profile without a separate facial draw.
function sculptFace(skin: number, portrait: boolean) {
  const rings = [
    [.657,0,0,.068],[.663,.033,.043,.062],[.676,.056,.067,.044],
    [.701,.079,.09,.022],[.742,.093,.103,.009],[.768,.102,.111,.003],
    [.787,.103,.109,0],[.812,.104,.116,0],[.857,.099,.106,0],
    [.905,.068,.075,0],[.92,0,0,0],
  ];
  const profile: [number,number,number,number][] = [];
  for(let j=1;j<rings.length;j++){
    const steps=portrait && j<9 ? 6 : 1;
    for(let k=0;k<steps;k++){
      const lerp=(i:number)=>THREE.MathUtils.lerp(rings[j-1][i],rings[j][i],k/steps);
      profile.push([lerp(0),lerp(1),lerp(2),lerp(3)]);
    }
  }
  profile.push([.92,0,0,0]);
  const head=contour(skin,profile,portrait?80:24);
  const {position,color}=head.attributes;
  for(let i=0;i<position.count;i++){
    const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i);
    if(z<.043) continue;
    const falloff=(cx:number,cy:number,w:number,h:number)=>Math.exp(-(((x-cx)/w)**2+((y-cy)/h)**2));
    const socket=falloff(.041,.787,.023,.014);
    const cheek=falloff(.052,.761,.03,.022);
    const tip=falloff(0,.751,.013,.011);
    const lip=falloff(0,.715,.023,.006);
    const wing=falloff(.012,.748,.007,.006);
    const bridge=falloff(0,.772,.011,.029);
    position.setZ(i,z+.007*cheek-.003*socket+.018*tip+.013*bridge+.009*wing+.003*lip);
    const tone=1-.31*socket-.38*falloff(.009,.743,.006,.003)-.18*falloff(0,.698,.019,.006);
    color.setXYZ(i,color.getX(i)*tone*(1+.08*cheek),color.getY(i)*tone*(1-.42*lip-.1*cheek),color.getZ(i)*tone*(1-.3*lip));
  }
  head.computeVertexNormals();
  return head;
}

export function buildBodyGeometry(c: CharacterColors, style: CharacterStyle = DEFAULT_CHARACTER_STYLE, portrait = true) {
  const trim = new THREE.Color(c.shirt).multiplyScalar(0.66).getHex();
  const parts = [
    contour(c.trousers, [
      [-0.065, 0, 0],
      [-0.04, 0.158, 0.098],
      [0.045, 0.178, 0.126],
      [0.15, 0.158, 0.114],
    ]),
    contour(c.shirt, [
      [0.032, 0.152, 0.108],
      [0.037, 0.188, 0.136],
      [0.065, 0.188, 0.136],
      [0.098, 0.175, 0.126],
      [0.124, 0.178, 0.129],
      [0.15, 0.167, 0.121],
      [0.25, 0.16, 0.113],
      [0.44, 0.175, 0.127, 0.006],
      [0.505, 0.198, 0.117],
      [0.552, 0.185, 0.097, 0.004],
      [0.608, 0.079, 0.07],
    ]),
    contour(trim, [
      [0.59, 0.106, 0.084],
      [0.612, 0.084, 0.074],
      [0.613, 0.063, 0.059],
    ]),
    contour(c.skin, [
      [0.555, 0.075, 0.07],
      [0.641, 0.061, 0.064],
      [0.72, 0.058, 0.066],
    ]),
  ];
  // Head pieces are built in the original adult proportions, then scaled down
  // about the neck so the figure reads closer to seven heads tall.
  const head: THREE.BufferGeometry[] = [sculptFace(c.skin, portrait)];
  // Shorter tapered back and sides with a fuller, swept crown.
  const hair = contour(
    c.hair,
    [
      [0.7, 0.022, 0.02, -0.061],
      [0.736, 0.08, 0.06, -0.058],
      [0.786, 0.104, 0.086, -0.036],
      [0.836, 0.112, 0.108, -0.008],
      [0.862, 0.114, 0.117, 0.004],
      [0.886, 0.112, 0.118, 0.014],
      [0.913, 0.098, 0.106, 0.022],
      [0.936, 0.071, 0.081, 0.027],
      [0.949, 0.035, 0.047, 0.029],
      [0.952, 0, 0, 0.03],
    ],
    42,
  );
  const { position, color } = hair.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const crest = THREE.MathUtils.smoothstep(y, 0.808, 0.93);
    const sweep = x + 0.45 * (y - 0.85) - 0.32 * z;
    const ridge = Math.cos(sweep * 224) * 0.5 + 0.5;
    const hairline = Math.max(0, z) * Math.exp(-(((y - 0.842) / 0.024) ** 2));
    position.setXYZ(
      i,
      x - 0.02 * crest,
      y + crest * (0.006 * ridge - 0.06 * x) + hairline * (0.026 * Math.sin(43 * x + 0.6) - 0.022),
      z + 0.004 * ridge * crest,
    );
    const shade = 0.86 + crest * (0.12 + 0.55 * ridge);
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
  }
  hair.computeVertexNormals();
  head.push(hair);
  // Layered swept fringe, temple wisps and sideburns break the helmet outline.
  const hairLight = new THREE.Color(c.hair).lerp(new THREE.Color(0xffffff), 0.035).getHex();
  const hairMid = new THREE.Color(c.hair).lerp(new THREE.Color(0xffffff), 0.015).getHex();
  const hairDark = new THREE.Color(c.hair).multiplyScalar(0.88).getHex();
  const fringe: [number, number, number, number, number, number][] = [
    [-0.084, 0.856, 0.079, 0.023, 0.66, hairDark],
    [-0.06, 0.87, 0.095, 0.027, 0.58, hairMid],
    [-0.03, 0.878, 0.104, 0.029, 0.55, hairLight],
    [0.004, 0.875, 0.108, 0.027, 0.58, hairMid],
    [0.036, 0.864, 0.1, 0.024, 0.64, hairLight],
    [0.094, 0.824, 0.042, 0.021, 0.82, hairMid],
    [-0.097, 0.824, 0.044, 0.021, 0.82, hairDark],
  ];
  for (const [x, y, z, r, sy, hex] of fringe) {
    head.push(sphere(r, x, y, z, hex, 1.22, sy, 0.92));
  }
  for (const side of [-1, 1]) {
    head.push(
      sphere(0.017, 0.099 * side, 0.773, -0.004, c.skin, 0.6, 1.42, 0.8),
      sphere(0.0115, 0, 0, 0, 0xd4bfa8, 1.36, 0.48, 0.5)
        .rotateY(0.43 * side)
        .translate(0.042 * side, 0.785, 0.1),
      sphere(0.0058, 0.042 * side, 0.785, 0.105, 0x41301f, 1, 0.96, 0.5),
      sphere(0.0014, 0.042 * side - 0.0018, 0.7865, 0.108, 0xe6cfb6),
      tube(0.028 * side, 0.7935, 0.105, 0.056 * side, 0.795, 0.098, 0.0024, c.skin),
      tube(0.025 * side, 0.784, 0.109, 0.042 * side, 0.792, 0.105, 0.0018, c.hair),
      tube(0.042 * side, 0.792, 0.105, 0.061 * side, 0.786, 0.092, 0.0017, c.hair),
      tube(0.023 * side, 0.806, 0.114, 0.049 * side, 0.81, 0.104, 0.0026, c.hair),
      tube(0.049 * side, 0.81, 0.104, 0.061 * side, 0.808, 0.097, 0.0022, c.hair),
      tube(0.061 * side, 0.808, 0.097, 0.074 * side, 0.802, 0.085, 0.0023, c.hair),
      tube(0.092 * side, 0.814, 0.03, 0.09 * side, 0.768, 0.045, 0.011, hairDark),
      tube(0, 0.714, 0.114, 0.017 * side, 0.715, 0.113, 0.0014, 0x733e38),
      tube(0.017 * side, 0.715, 0.113, 0.025 * side, 0.717, 0.109, 0.0011, 0x693733),
    );
    if (style.backpack)
      parts.push(
        tube(0.13 * side, 0.537, -0.16, 0.13 * side, 0.59, 0.059, 0.023, 0x222f38),
        tube(0.13 * side, 0.59, 0.059, 0.142 * side, 0.47, 0.112, 0.022, 0x293744),
        tube(0.142 * side, 0.47, 0.112, 0.158 * side, 0.225, 0.05, 0.021, 0x293744),
        tube(0.158 * side, 0.225, 0.05, 0.13 * side, 0.189, -0.15, 0.016, 0x222f38),
      );
  }
  if (style.backpack)
    parts.push(
      contour(0x263540, [
        [0.099, 0, 0, -0.19],
        [0.11, 0.144, 0.081, -0.19],
        [0.149, 0.168, 0.092, -0.19],
        [0.444, 0.161, 0.099, -0.183],
        [0.505, 0.142, 0.086, -0.181],
        [0.558, 0.081, 0.061, -0.166],
        [0.56, 0, 0, -0.164],
      ]),
      contour(0x394d57, [
        [0.132, 0, 0, -0.254],
        [0.146, 0.124, 0.047, -0.254],
        [0.267, 0.133, 0.05, -0.257],
        [0.296, 0.107, 0.04, -0.255],
        [0.301, 0, 0, -0.253],
      ]),
      box(0.17, 0.009, 0.011, 0, 0.266, -0.299, 0x1e292f),
      box(0.024, 0.033, 0.009, 0.068, 0.252, -0.304, 0xa07653),
      box(0.062, 0.036, 0.011, 0, 0.406, -0.282, 0xae7952),
      tube(-0.04, 0.542, -0.181, -0.037, 0.591, -0.181, 0.009, 0x243139),
      tube(0.04, 0.542, -0.181, 0.037, 0.591, -0.181, 0.009, 0x243139),
      tube(-0.037, 0.591, -0.181, 0.037, 0.591, -0.181, 0.009, 0x243139),
    );
  if (style.outfit === 'hoodie')
    parts.push(
      sphere(0.129, 0, 0.583, -0.106, c.shirt, 1.4, 0.75, 0.9),
      sphere(0.113, 0, 0.205, 0.111, trim, 1.18, 0.64, 0.21),
      ...[-1, 1].map((s) => tube(s * 0.052, 0.6, 0.076, s * 0.044, 0.417, 0.154, 0.005, 0xe6dbc7)),
    );
  if (style.outfit === 'jacket')
    parts.push(
      tube(0, 0.047, 0.144, 0, 0.462, 0.15, 0.007, trim),
      tube(0, 0.462, 0.15, 0, 0.613, 0.079, 0.007, trim),
      contour(trim, [
        [0.56, 0.145, 0.113],
        [0.645, 0.097, 0.088],
        [0.645, 0.073, 0.07],
      ]),
    );
  if (style.hairStyle === 'long')
    head.push(
      contour(c.hair, [
        [0.405, 0, 0, -0.133],
        [0.46, 0.098, 0.061, -0.124],
        [0.584, 0.148, 0.074, -0.104],
        [0.752, 0.128, 0.097, -0.051],
        [0.835, 0.112, 0.094, -0.043],
      ]),
    );
  if (style.hairStyle === 'bun') head.push(sphere(0.072, 0, 0.903, -0.1, c.hair));
  if (style.hairStyle === 'cap')
    head.push(
      contour(c.shirt, [
        [0.83, 0.122, 0.132],
        [0.858, 0.124, 0.136],
        [0.92, 0.098, 0.117],
        [0.954, 0.049, 0.063],
        [0.96, 0, 0],
      ]),
      sphere(0.108, 0, 0.837, 0.122, c.shirt, 1, 0.064, 0.74),
    );
  const HEAD_PIVOT = 0.655;
  for (const g of head) {
    g.translate(0, -HEAD_PIVOT, 0);
    g.scale(0.87, 0.87, 0.87);
    g.translate(0, HEAD_PIVOT + 0.007, 0);
    parts.push(g);
  }
  return mergeColored(parts);
}

export function buildArmGeometry(c: CharacterColors) {
  return mergeColored([
    contour(
      c.shirt,
      [
        [-0.246, 0.072, 0.077],
        [-0.227, 0.075, 0.079],
        [-0.091, 0.078, 0.084],
        [0.011, 0.074, 0.082],
        [0.054, 0.045, 0.061],
        [0.061, 0, 0],
      ],
      14,
    ),
    contour(
      c.skin,
      [
        [-0.684, 0, 0, 0.066],
        [-0.665, 0.023, 0.037, 0.061],
        [-0.606, 0.026, 0.047, 0.045],
        [-0.568, 0.032, 0.032, 0.032],
        [-0.38, 0.051, 0.054],
        [-0.313, 0.046, 0.048, -0.009],
        [-0.213, 0.062, 0.064],
      ],
      10,
    ),
    tube(0, -0.594, 0.072, 0, -0.632, 0.111, 0.013, c.skin),
  ]);
}

function thigh(c: CharacterColors) {
  return contour(c.trousers, [
    [-0.477, 0, 0],
    [-0.435, 0.069, 0.077],
    [-0.39, 0.076, 0.081],
    [-0.337, 0.074, 0.081],
    [-0.099, 0.095, 0.119],
    [0.032, 0.097, 0.122],
    [0.079, 0.071, 0.09],
  ]);
}

function shin(c: CharacterColors) {
  return mergeColored([
    contour(c.trousers, [
      [-0.827, 0.064, 0.071],
      [-0.79, 0.071, 0.08],
      [-0.772, 0.062, 0.067],
      [-0.746, 0.069, 0.073],
      [-0.67, 0.063, 0.069, -0.009],
      [-0.54, 0.078, 0.085, -0.008],
      [-0.45, 0.069, 0.077],
      [-0.399, 0.065, 0.069],
    ]),
    contour(0x928d82, [
      [-0.92, 0, 0, 0.05],
      [-0.919, 0.08, 0.142, 0.05],
      [-0.892, 0.081, 0.142, 0.05],
    ]),
    contour(c.shoes, [
      [-0.894, 0.081, 0.143, 0.05],
      [-0.86, 0.078, 0.136, 0.05],
      [-0.848, 0.076, 0.129, 0.047],
      [-0.817, 0.071, 0.092, 0.012],
      [-0.797, 0.064, 0.077],
    ]),
    ...[0, 1, 2].map((i) =>
      tube(
        -0.037,
        -0.818 - i * 0.011,
        0.096 + i * 0.014,
        0.037,
        -0.818 - i * 0.011,
        0.096 + i * 0.014,
        0.004,
        0xbdb6aa,
      ),
    ),
  ]);
}

export function buildLegGeometry(c: CharacterColors) {
  return mergeColored([thigh(c), shin(c)]);
}

function buildWheelGeometry(): THREE.BufferGeometry {
  const tyre = new THREE.TorusGeometry(0.3, 0.029, 8, 40);
  tyre.rotateY(Math.PI / 2);
  paintGeometry(tyre, 0x23272a);
  const hub = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8);
  hub.rotateZ(Math.PI / 2);
  paintGeometry(hub, 0x9aa2a4);
  const parts: THREE.BufferGeometry[] = [tyre, hub];
  for (let i = 0; i < 12; i += 1) {
    const spoke = new THREE.BoxGeometry(0.005, 0.58, 0.005);
    spoke.rotateX((i / 12) * Math.PI);
    paintGeometry(spoke, i % 2 === 0 ? 0x9aa2a4 : 0x6d7476);
    parts.push(spoke);
  }
  return mergeColored(parts);
}

/** Bicycle frame, saddle and handlebar, in bike-local coordinates (ground at y = 0). */
function buildBikeFrameGeometry(c: CharacterColors): THREE.BufferGeometry {
  const metal = 0x8d9598;
  const dark = 0x24282b;
  const R = { x: 0, y: 0.335, z: -0.52 };
  const BB = { x: 0, y: 0.3, z: -0.08 };
  const S = { x: 0, y: 0.9, z: -0.26 };
  const H = { x: 0, y: 0.93, z: 0.35 };
  const H2 = { x: 0, y: 0.77, z: 0.4 };
  const F = { x: 0, y: 0.335, z: 0.56 };
  const P = { x: 0, y: 1.03, z: 0.38 };
  return mergeColored([
    tube(S.x, S.y, S.z, BB.x, BB.y, BB.z, 0.026, c.bike),
    tube(S.x, S.y, S.z, H.x, H.y, H.z, 0.024, c.bike),
    tube(H2.x, H2.y, H2.z, BB.x, BB.y, BB.z, 0.026, c.bike),
    tube(H.x, H.y, H.z, H2.x, H2.y, H2.z, 0.028, c.bike),
    tube(BB.x, BB.y, BB.z, R.x, R.y, R.z, 0.018, c.bike),
    tube(S.x, S.y - 0.06, S.z, R.x, R.y, R.z, 0.018, c.bike),
    tube(H2.x, H2.y, H2.z, F.x, F.y, F.z, 0.02, metal),
    tube(H.x, H.y, H.z, P.x, P.y, P.z, 0.018, metal),
    tube(-0.27, 1.04, 0.38, 0.27, 1.04, 0.38, 0.018, metal),
    tube(-0.27, 1.04, 0.38, -0.31, 1.04, 0.38, 0.028, dark),
    tube(0.27, 1.04, 0.38, 0.31, 1.04, 0.38, 0.028, dark),
    box(0.16, 0.055, 0.27, 0, 0.955, -0.31, dark),
    // Crank arms and pedals (static; legs pedal above them).
    tube(-0.09, 0.3, -0.08, -0.09, 0.15, 0.03, 0.012, metal),
    tube(0.09, 0.3, -0.08, 0.09, 0.45, -0.19, 0.012, metal),
    box(0.1, 0.025, 0.07, -0.14, 0.14, 0.03, dark),
    box(0.1, 0.025, 0.07, 0.14, 0.44, -0.19, dark),
  ]);
}

export interface CharacterPose {
  seated?: boolean;
  flying?: boolean;
  swinging?: boolean;
  speed: number;
  phase: number;
  grounded: boolean;
  bike: boolean;
}

export interface CharacterHandle {
  root: THREE.Group;
  human: THREE.Group;
  faceTarget(out: THREE.Vector3): THREE.Vector3;
  bike: THREE.Group;
  setColors(colors: CharacterColors): void;
  getColors(): CharacterColors;
  setStyle(style: CharacterStyle): void;
  getStyle(): CharacterStyle;
  setBike(riding: boolean): void;
  setHidden(hidden: boolean): void;
  update(dt: number, pose: CharacterPose): void;
}

const CHAR_SCALE = 0.96;

export function createCharacter(
  initial: CharacterColors,
  initialStyle: CharacterStyle = DEFAULT_CHARACTER_STYLE,
): CharacterHandle {
  const root = new THREE.Group();
  root.name = 'player-character';
  const human = new THREE.Group();
  human.name = 'player-human';
  human.scale.setScalar(CHAR_SCALE);
  const bike = new THREE.Group();
  bike.name = 'player-bike';
  bike.visible = false;
  root.add(human, bike);

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.0 });
  material.onBeforeCompile = shader => {
    shader.vertexShader='varying vec3 vTailor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTailor=position;');
    shader.fragmentShader='varying vec3 vTailor;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 seam=vec2(vTailor.x+vTailor.z,vTailor.y);
      float cloth=1.-smoothstep(.006,.022,fwidth(seam.y));
      float fold=sin(138.*seam.y+sin(seam.x*28.)*2.2);
      float weave=sin(970.*seam.x)*cos(1230.*seam.y);
      float fabric=1.-smoothstep(.04,.13,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb*=1.+fabric*cloth*(.065*fold+.09*weave*(1.-smoothstep(.001,.003,fwidth(seam.x))));
      float skin=step(.12,diffuseColor.r-diffuseColor.b)*step(.3,diffuseColor.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.015,.985,.972),skin);
      roughnessFactor=mix(mix(.6,.93,fabric),.8,skin);`);
  };
  material.name = 'character-vertex-colour';

  // A soft foot shadow also works in interiors with no live shadow map.
  const footprint = new THREE.PlaneGeometry(1.14, 0.85, 10, 8).rotateX(-Math.PI / 2);
  const rgba: number[] = [];
  const uv = footprint.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const r = 2 * Math.hypot(uv.getX(i) - 0.5, uv.getY(i) - 0.5);
    rgba.push(0.03, 0.019, 0.013, 0.42 * (1 - Math.min(1, r * r)) ** 3);
  }
  footprint.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  const contact = new THREE.Mesh(
    footprint,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.position.set(0, 0.026, 0.05);
  human.add(contact);

  const bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  bodyMesh.position.set(0, 0.92, 0);
  bodyMesh.castShadow = true;
  human.add(bodyMesh);

  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.197, 0.5, 0);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.castShadow = true;
    pivot.add(mesh);
    bodyMesh.add(pivot);
    return pivot;
  };
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.105, 0.92, 0);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.castShadow = true;
    pivot.add(mesh);
    const knee = new THREE.Mesh(new THREE.BufferGeometry(), material);
    knee.position.y = -0.425;
    knee.castShadow = true;
    pivot.add(knee);
    human.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  const seatedLegs = new THREE.Mesh(new THREE.BufferGeometry(), material);
  seatedLegs.position.y = 0.92;
  seatedLegs.castShadow = true;
  seatedLegs.visible = false;
  human.add(seatedLegs);
  const legL = makeLeg(-1);
  const legR = makeLeg(1);
  const armLMesh = armL.children[0] as THREE.Mesh;
  const armRMesh = armR.children[0] as THREE.Mesh;
  const legLMesh = legL.children[0] as THREE.Mesh;
  const legRMesh = legR.children[0] as THREE.Mesh;

  const kneeL = legL.children[1] as THREE.Mesh;
  const kneeR = legR.children[1] as THREE.Mesh;
  const wheelGeometry = buildWheelGeometry();
  const wheelRear = new THREE.Mesh(wheelGeometry, material);
  wheelRear.position.set(0, 0.335, -0.52);
  wheelRear.castShadow = true;
  const wheelFront = new THREE.Mesh(wheelGeometry.clone(), material);
  wheelFront.position.set(0, 0.335, 0.56);
  wheelFront.castShadow = true;
  const frameMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  frameMesh.castShadow = true;
  bike.add(frameMesh, wheelRear, wheelFront);

  let colors: CharacterColors = { ...initial };
  let style: CharacterStyle = { ...initialStyle };
  let elapsed = 0;

  function applyColors(): void {
    const swap = (mesh: THREE.Mesh, geometry: THREE.BufferGeometry): void => {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    };
    swap(bodyMesh, buildBodyGeometry(colors, style));
    swap(armLMesh, buildArmGeometry(colors));
    swap(armRMesh, buildArmGeometry(colors));
    swap(legLMesh, thigh(colors));
    swap(legRMesh, thigh(colors));
    swap(kneeL, shin(colors).translate(0, 0.425, 0));
    swap(kneeR, shin(colors).translate(0, 0.425, 0));
    swap(
      seatedLegs,
      mergeColored(
        [-0.105, 0.105].flatMap((x) => [
          thigh(colors)
            .rotateX(-Math.PI / 2)
            .translate(x, 0, 0),
          shin(colors).translate(x, 0.425, 0.425),
        ]),
      ),
    );
    swap(frameMesh, buildBikeFrameGeometry(colors));
  }
  applyColors();

  function update(dt: number, pose: CharacterPose): void {
    const step = Math.min(0.05, Math.max(0.001, dt));
    elapsed += step;
    const k = 1 - Math.exp(-15 * step);
    let bodyX = 0.015 + Math.sin(elapsed * 1.6) * 0.012;
    let bodyZ = 0;
    let twist = 0;
    let bodyBob = 0;
    let armLX = 0.04;
    let armRX = 0.04;
    let armLZ = 0.075;
    let armRZ = -0.075;
    let legLX = 0;
    let legRX = 0;
    let humanY = 0;
    let humanZ = 0;

    contact.visible = pose.grounded && !pose.bike && !pose.seated && !pose.flying && !pose.swinging;
    let bendL = 0,
      bendR = 0;
    seatedLegs.visible = !!pose.seated;
    legL.visible = legR.visible = !pose.seated;
    if (pose.seated) {
      humanY = 0.54 + 0.079 - 0.92 * CHAR_SCALE;
      bodyX = 0.08;
      armLX = armRX = -0.54;
    } else if (pose.bike) {
      bodyX = 0.34 + Math.sin(pose.phase * 2) * 0.018;
      armLX = armRX = -0.98;
      armLZ = 0.05;
      armRZ = -0.05;
      const pedal = Math.sin(pose.phase);
      legLX = -0.6 + 0.42 * pedal;
      legRX = -0.6 - 0.42 * pedal;
      humanY = 0.1;
      humanZ = -0.04;
      const spin = (pose.speed * step) / 0.33;
      wheelRear.rotation.x -= spin;
      wheelFront.rotation.x -= spin;
    } else if (pose.flying || pose.swinging) {
      bodyX = pose.flying ? 0.36 : -0.18;
      armLX = armRX = pose.swinging ? -2.85 : -0.55;
      armLZ = pose.flying ? 1.28 : 0.16;
      armRZ = -armLZ;
      legLX = 0.27 + 0.12 * Math.sin(elapsed * 3);
      legRX = 0.05;
    } else if (!pose.grounded) {
      legLX = 0.42;
      legRX = -0.32;
      armLX = -1.65;
      armRX = -1.65;
      armLZ = 0.28;
      armRZ = -0.28;
      bodyX = -0.04;
      humanY = 0.02;
    } else if (pose.speed > 0.18) {
      const run = Math.min(1, pose.speed / 6.2);
      const amp = 0.22 + 0.48 * run;
      const s = Math.sin(pose.phase);
      bendL = Math.max(0, -Math.cos(pose.phase)) * run * 0.97;
      bendR = Math.max(0, Math.cos(pose.phase)) * run * 0.97;
      legLX = s * amp - bendL * 0.45;
      legRX = -s * amp - bendR * 0.45;
      armLX = -s * amp * 0.72;
      armRX = s * amp * 0.72;
      armLZ = 0.085;
      armRZ = -0.085;
      bodyX = 0.03 + 0.14 * run;
      twist = s * (.052 + .093 * run);
      bodyZ = -.034 * Math.cos(pose.phase) * (1 - .4 * run);
      armLX -= .14 * run;
      armRX -= .14 * run;
      bodyBob = Math.abs(Math.cos(pose.phase)) * 0.045 * Math.min(1, pose.speed / 3.4);
    }

    bodyMesh.rotation.y += (twist - bodyMesh.rotation.y) * k;
    bodyMesh.rotation.x += (bodyX - bodyMesh.rotation.x) * k;
    bodyMesh.rotation.z += (bodyZ - bodyMesh.rotation.z) * k;
    bodyMesh.position.y += (0.92 + bodyBob - bodyMesh.position.y) * k;
    armL.rotation.x += (armLX - armL.rotation.x) * k;
    armR.rotation.x += (armRX - armR.rotation.x) * k;
    armL.rotation.z += (-armLZ - armL.rotation.z) * k;
    armR.rotation.z += (-armRZ - armR.rotation.z) * k;
    kneeL.rotation.x += (bendL - kneeL.rotation.x) * k;
    kneeR.rotation.x += (bendR - kneeR.rotation.x) * k;
    legL.rotation.x += (legLX - legL.rotation.x) * k;
    legR.rotation.x += (legRX - legR.rotation.x) * k;
    human.position.y += (humanY - human.position.y) * k;
    human.position.z += (humanZ - human.position.z) * k;
  }

  return {
    root,
    human,
    faceTarget: (out) => bodyMesh.localToWorld(out.set(0, 0.735, 0.08)),
    bike,
    setColors(next) {
      colors = { ...next };
      applyColors();
    },
    getColors: () => ({ ...colors }),
    setStyle(next) {
      style = { ...next };
      applyColors();
    },
    getStyle: () => ({ ...style }),
    setBike(riding) {
      bike.visible = riding;
    },
    setHidden(hidden) {
      human.visible = !hidden;
    },
    update,
  };
}
