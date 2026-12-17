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

export interface ColorOption { name: string; hex: number; }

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

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, 12, 9);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function capsule(r: number, len: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  const g = new THREE.CapsuleGeometry(r, len, 4, 10);
  g.translate(x, y, z);
  return paintGeometry(g, hex);
}

function tube(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  r: number, hex: number, radial = 6,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, radial, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyQuaternion(q);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return paintGeometry(g, hex);
}

/** Torso, head, hair and face, in coordinates local to the hip pivot (y = 0). */
export function buildBodyGeometry(
  c: CharacterColors,
  style: CharacterStyle = DEFAULT_CHARACTER_STYLE,
): THREE.BufferGeometry {
  const torso = new THREE.CylinderGeometry(0.185, 0.16, 0.54, 12, 1);
  torso.scale(1.24, 1, 0.72);
  torso.translate(0, 0.34, 0);
  paintGeometry(torso, c.shirt);
  const parts: THREE.BufferGeometry[] = [
    capsule(0.17, 0.14, 0, 0.1, 0, c.trousers),
    torso,
    sphere(.214,0,.50,0,c.shirt,1.11,.56,.65),
  ];
  // Outfit layers: a plain tee, a hoodie with hood and pocket, or a zipped jacket.
  if (style.outfit === 'hoodie') {
    const dark = new THREE.Color(c.shirt).multiplyScalar(0.84).getHex();
    parts.push(
      sphere(.145, 0, .585, -.105, c.shirt, 1.45, .78, .9),
      sphere(.118, 0, .225, .152, dark, 1.2, .62, .22),
      capsule(.011, .09, -.05, .45, .152, 0xe8e2d4),
      capsule(.011, .09, .05, .45, .152, 0xe8e2d4),
    );
  } else if (style.outfit === 'jacket') {
    const dark = new THREE.Color(c.shirt).multiplyScalar(0.72).getHex();
    parts.push(
      box(.03, .5, .02, 0, .35, .146, dark),
      box(.17, .07, .06, 0, .59, .105, dark),
      box(.095, .05, .05, -.085, .575, .12, dark),
      box(.095, .05, .05, .085, .575, .12, dark),
      capsule(.172, .03, 0, .095, 0, dark),
    );
  }
  if (style.backpack) {
    parts.push(
      // Soft backpack, zipped pouch and shoulder straps.
      sphere(.17,0,.325,-.151,0x273a49,1,1.35,.59),
      sphere(.13,0,.243,-.218,0x42576a,1,.74,.34),
      box(.056,.033,.012,0,.272,-.261,0xdaab66),
      ...[-1,1].flatMap(s => [
        tube(.13*s,.56,-.14,.13*s,.58,.10,.024,0x273a49),
        tube(.13*s,.58,.10,.15*s,.24,.09,.023,0x273a49),
      ]),
    );
  }
  parts.push(
    capsule(0.055, 0.05, 0, 0.63, 0, c.skin),
    sphere(0.135, 0, 0.78, 0.005, c.skin, 0.95, 1.07, 0.98),
    // Ears
    sphere(0.028, -0.128, 0.78, 0.0, c.skin),
    sphere(0.028, 0.128, 0.78, 0.0, c.skin),
    // Follow the curved front of the head, with a small highlight in each eye.
    ...[-1, 1].flatMap(side => [
      sphere(.023, side * .05, .791, .126, 0xfff5e4, 1.12, .91, .46),
      sphere(.016, side * .048, .791, .134, 0x302324, .92, 1.12, .48),
      sphere(.0048, side * .048 - .004, .798, .141, 0xffffff),
      tube(side * .029, .825, .13, side * .069, .826, .112, .0055, 0x452b23, 6),
      tube(side * .069, .826, .112, side * .08, .821, .103, .004, 0x452b23, 6),
    ]),
    sphere(.016, 0, .759, .135, c.skin, .85, 1.06, .95),
    ...[-1, 1].flatMap(side => [
      tube(0, .718, .127, side * .023, .72, .125, .0046, 0x602d2b, 6),
      tube(side * .023, .72, .125, side * .039, .729, .122, .004, 0x602d2b, 6),
    ]),
  );
  // Hair styles. Each keeps the same head silhouette from every side.
  if (style.hairStyle === 'long') {
    parts.push(
      sphere(0.147, 0, 0.825, -0.049, c.hair, 1.02, 1.0, 1.06),
      sphere(.15, 0, .70, -.065, c.hair, 1.0, 1.15, .72),
      sphere(.062, 0, .48, -.1, c.hair, 1.05, 2.15, .7),
      sphere(.052, -.134, .70, -.01, c.hair, .62, 1.9, .95),
      sphere(.052, .134, .70, -.01, c.hair, .62, 1.9, .95),
    );
  } else if (style.hairStyle === 'bun') {
    parts.push(
      sphere(0.147, 0, 0.825, -0.049, c.hair, .99, 1.0, 1.04),
      sphere(.075, 0, .945, -.035, c.hair),
      box(.05, .02, .03, 0, .895, -.08, new THREE.Color(c.hair).multiplyScalar(1.3).getHex()),
    );
  } else if (style.hairStyle === 'cap') {
    parts.push(
      sphere(.148, 0, .871, -.012, c.shirt, 1.02, .62, 1.06),
      box(.22, .018, .14, 0, .858, .15, c.shirt),
      box(.04, .026, .04, 0, .959, -.012, new THREE.Color(c.shirt).multiplyScalar(.8).getHex()),
      sphere(.13, 0, .74, -.03, c.hair, 1.0, .75, .85),
    );
  } else {
    parts.push(
      sphere(0.147, 0, 0.825, -0.049, c.hair, .99, 1.0, 1.04),
      ...Array.from({length:12},(_,i)=>sphere(.05,Math.sin(i*.524)*.103,
        .906+.021*Math.cos(i*.524),Math.cos(i*.524)*.109,c.hair,1,1.24,1)),
      sphere(.045,0,.784,-.103,c.hair,2.55,1.53,1),
    );
  }
  return mergeColored(parts);
}

/** One arm, local to the shoulder pivot at the top. */
export function buildArmGeometry(c: CharacterColors): THREE.BufferGeometry {
  return mergeColored([
    capsule(0.062, 0.2, 0, -0.16, 0, c.shirt),
    capsule(0.05, 0.22, 0, -0.47, 0, c.skin),
    sphere(0.057, 0, -0.65, 0.01, c.skin),
  ]);
}

/** One leg with shoe, local to the hip pivot at the top. */
export function buildLegGeometry(c: CharacterColors): THREE.BufferGeometry {
  return mergeColored([
    capsule(0.078, 0.62, 0, -0.39, 0, c.trousers),
    box(0.155, 0.095, 0.27, 0, -0.872, 0.05, c.shoes),
  ]);
}

function buildWheelGeometry(): THREE.BufferGeometry {
  const tyre = new THREE.TorusGeometry(0.3, 0.036, 6, 20);
  tyre.rotateY(Math.PI / 2);
  paintGeometry(tyre, 0x23272a);
  const hub = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8);
  hub.rotateZ(Math.PI / 2);
  paintGeometry(hub, 0x9aa2a4);
  const parts: THREE.BufferGeometry[] = [tyre, hub];
  for (let i = 0; i < 4; i += 1) {
    const spoke = new THREE.BoxGeometry(0.02, 0.58, 0.022);
    spoke.rotateX((i / 4) * Math.PI);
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
  material.name = 'character-vertex-colour';

  const bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  bodyMesh.position.set(0, 0.92, 0);
  bodyMesh.castShadow = true;
  human.add(bodyMesh);

  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.222, 0.5, 0);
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
    swap(legLMesh, buildLegGeometry(colors));
    swap(legRMesh, buildLegGeometry(colors));
    swap(seatedLegs, mergeColored([-0.105, 0.105].flatMap(x => [
      capsule(0.079, 0.32, 0, 0, 0, colors.trousers).rotateX(Math.PI / 2).translate(x, 0, 0.185),
      capsule(0.073, 0.36, x, -0.21, 0.38, colors.trousers),
      box(0.155, 0.095, 0.27, x, -0.474, 0.44, colors.shoes),
    ])));
    swap(frameMesh, buildBikeFrameGeometry(colors));
  }
  applyColors();

  function update(dt: number, pose: CharacterPose): void {
    const step = Math.min(0.05, Math.max(0.001, dt));
    elapsed += step;
    const k = 1 - Math.exp(-15 * step);
    let bodyX = 0.015 + Math.sin(elapsed * 1.6) * 0.012;
    let bodyZ = 0;
    let bodyBob = 0;
    let armLX = 0.04;
    let armRX = 0.04;
    let armLZ = 0.075;
    let armRZ = -0.075;
    let legLX = 0;
    let legRX = 0;
    let humanY = 0;
    let humanZ = 0;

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
      bodyX = pose.flying ? .36 : -.18;
      armLX = armRX = pose.swinging ? -2.85 : -.55;
      armLZ = pose.flying ? 1.28 : .16;
      armRZ = -armLZ;
      legLX = .27 + .12*Math.sin(elapsed*3);
      legRX = .05;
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
      legLX = s * amp;
      legRX = -s * amp;
      armLX = -s * amp * 0.72;
      armRX = s * amp * 0.72;
      armLZ = 0.085;
      armRZ = -0.085;
      bodyX = 0.03 + 0.14 * run;
      bodyBob = Math.abs(Math.cos(pose.phase)) * 0.045 * Math.min(1, pose.speed / 3.4);
    }

    bodyMesh.rotation.x += (bodyX - bodyMesh.rotation.x) * k;
    bodyMesh.rotation.z += (bodyZ - bodyMesh.rotation.z) * k;
    bodyMesh.position.y += (0.92 + bodyBob - bodyMesh.position.y) * k;
    armL.rotation.x += (armLX - armL.rotation.x) * k;
    armR.rotation.x += (armRX - armR.rotation.x) * k;
    armL.rotation.z += (armLZ - armL.rotation.z) * k;
    armR.rotation.z += (armRZ - armR.rotation.z) * k;
    legL.rotation.x += (legLX - legL.rotation.x) * k;
    legR.rotation.x += (legRX - legR.rotation.x) * k;
    human.position.y += (humanY - human.position.y) * k;
    human.position.z += (humanZ - human.position.z) * k;
  }

  return {
    root,
    human,
    faceTarget: out => bodyMesh.localToWorld(out.set(0, 0.735, 0.08)),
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
