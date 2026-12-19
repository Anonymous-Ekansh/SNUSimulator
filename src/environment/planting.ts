import { mobileGPU } from './quality';
import * as THREE from 'three';
import { mulberry32, type BBox } from './spatial';
import type { TreeDescriptor } from './trees';
import type { MaterialLibrary } from './materials';

// One small repeating field of fibres. Mips average the individual blades
// away at distance. Larger moisture and colour variations use independent UVs.
function fibreTexture() {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const random = mulberry32(18273);
  ctx.fillStyle = '#757575';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18000; i++) {
    const x = random() * size,
      y = random() * size;
    const a = random() * Math.PI;
    const tone = Math.floor(65 + random() * 135);
    ctx.strokeStyle = `rgb(${tone},${tone},${tone})`;
    ctx.lineWidth = 0.48 + random() * 0.97;
    ctx.beginPath();
    // Cross the tile seam with the same stroke, including at corners.
    for (let j = 0; j < 3; j++) {
      const angle = a + j * 0.39,
        len = 2 + random() * 5;
      const dx = Math.sin(angle) * len,
        dy = Math.cos(angle) * len;
      const wrapX = x + dx < 0 ? size : x + dx >= size ? -size : 0;
      const wrapY = y + dy < 0 ? size : y + dy >= size ? -size : 0;
      const stroke = (u: number, v: number) => {
        ctx.moveTo(u, v);
        ctx.lineTo(u + dx, v + dy);
      };
      stroke(x, y);
      if (wrapX) stroke(x + wrapX, y);
      if (wrapY) stroke(x, y + wrapY);
      if (wrapX && wrapY) stroke(x + wrapX, y + wrapY);
    }
    ctx.stroke();
  }
  const tile = new THREE.CanvasTexture(canvas);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.anisotropy = 2;
  return tile;
}

// Soft root shade is baked only when the active tree inventory changes.
// The single-channel mask affects planted ground only, never paving or buildings.
export function prepareLawns(materials: MaterialLibrary, bounds: BBox, site:THREE.Texture) {
  const [west, north, east, south] = bounds;
  const size = mobileGPU() ? 1024 : 2048;
  const data = new Uint8Array(size * size);
  const mask = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearMipmapLinearFilter;
  mask.generateMipmaps = true;
  const fibres = fibreTexture();
  const region = new THREE.Vector4(west, north, 1 / (east - west), 1 / (south - north));
  for (const surface of [materials.groundGrass, materials.lawn, materials.denseGreen, materials.wetland]) {
    surface.onBeforeCompile = (shader) => {
      shader.uniforms.siteMask={value:site};
      shader.uniforms.fibres = { value: fibres };
      shader.uniforms.rootShade = { value: mask };
      shader.uniforms.extent = { value: region };
      shader.vertexShader =
        'varying vec2 turfPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n turfPosition = position.xz;',
        );
      shader.fragmentShader =
        `
        varying vec2 turfPosition;
        uniform sampler2D fibres, rootShade,siteMask;
        uniform vec4 extent;
      ` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        vec2 p=turfPosition;
        float grain=texture2D(fibres,p*.39).r-.49;
        vec2 field=mat2(.83,.56,-.56,.83)*p;
        float moisture=texture2D(map,field*.0123).g-.60;
        vec3 turfPatch=texture2D(map,p*.062+moisture*.13).rgb;
        float broad=texture2D(map,field*.0044+moisture*.05).r-.5;
        turfPatch*=vec3(1.+.26*broad,1.+.11*broad,1.-.03*broad);
        vec2 uvSite=(p-extent.xy)*extent.zw;
        float shade=texture2D(rootShade,uvSite).r;
        vec2 edges=texture2D(siteMask,uvSite,1.25).rg;
        float mowing=sin(field.x*1.32+.48*moisture);
        float dry=smoothstep(.025,.20,-moisture+.36*grain);
        vec3 straw=vec3(.218,.167,.076)*(1.+grain);
        float moss=texture2D(map,field*.183).g-.62;
        float wear=smoothstep(.34,.98,shade+grain*.41);
        diffuseColor.rgb *= turfPatch * (1.01+grain*1.08+moisture*.42);
        diffuseColor.rgb *= vec3(1.-moisture*.62,1.,1.+moisture*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,straw,dry*.33);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.145,.093,.052)*(1.+grain),wear*.86);
        diffuseColor.rgb *= 1.-.66*shade-.62*edges.r;
        diffuseColor.rgb *= vec3(1.+moss*.35,1.+moss*.26,1.-moss*.08)*(.99+.052*mowing);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.104,.093,.047)*(.95+grain),min(.8,edges.g*1.43));
      `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.94 + grain*.12 - moisture*.18,.84,1.);
      `,
          );
    };
  }
  return (trees: TreeDescriptor[]) => {
    data.fill(0);
    for (const tree of trees) {
      const u = (tree.x - west) * region.z * size - 0.5,
        v = (tree.z - north) * region.w * size - 0.5;
      const radius = Math.max(1.7, tree.crownScale * 0.82);
      const rx = radius * region.z * size,
        ry = radius * region.w * size;
      for (let y = Math.max(0, Math.ceil(v - ry)); y <= Math.min(size - 1, v + ry); y++) {
        for (let x = Math.max(0, Math.ceil(u - rx)); x <= Math.min(size - 1, u + rx); x++) {
          const distance = Math.hypot((x - u) / rx, (y - v) / ry);
          const i = x + y * size;
          data[i] = Math.max(data[i], 255 * Math.max(0, 1 - distance) ** 1.45);
        }
      }
    }
    mask.needsUpdate = true;
  };
}

// Use the same clipped planting profile on freestanding beds and the plants
// already merged into landmark batches. All dimensions come from their builders.
export function clippedPlant(width: number, height: number, depth: number, hex: number) {
  const segments = (span: number) => Math.min(16, Math.max(2, Math.ceil(span * 1.8)));
  const g = new THREE.BoxGeometry(width, height, depth, segments(width), 3, segments(depth));
  const pos = g.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const color = new THREE.Color(hex);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const h = y / height + 0.5;
    const f = Math.sin(39 * x + 16 * y - 57 * z) * Math.cos(37 * z - 22 * y);
    const edge = Math.max(0, Math.abs(x) - width * 0.5 + 0.13, Math.abs(z) - depth * 0.5 + 0.13);
    const bevel = 0.09 * (2 * h - 1) ** 2;
    pos.setXYZ(
      i,
      x * (1 - bevel / width),
      y + height * (0.047 * f - edge * 0.64 * h),
      z * (1 - bevel / depth),
    );
    const shade = 0.33 + 0.69 * h + 0.17 * f;
    colors.setXYZ(i, color.r * shade, color.g * shade, color.b * shade);
  }
  g.setAttribute('color', colors);
  g.computeVertexNormals();
  return g;
}
