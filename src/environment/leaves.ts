import * as THREE from 'three';
import { mulberry32 } from './spatial';

// One two-sided cutout per spray. A tapered branching mask keeps the outer edge porous.
export function leafMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(742);
  ctx.translate(64, 64);
  for (let i = 0; i < 9; i++) {
    ctx.rotate(2.4);
    const length = 37 + rng()*23;
    ctx.strokeStyle = '#686452';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    ctx.stroke();
    for (let n = 0; n < 23; n++) {
      const v = 130 + Math.floor(rng()*125);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.ellipse(rng()*length, (rng()-.5)*29, 4+rng()*5, 2+rng()*2, rng()*3, 0, 2*Math.PI);
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  return new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.42});
}

export function sprays(crown: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
  const pos = crown.getAttribute('position'), color = crown.getAttribute('color');
  const rng = mulberry32(335);
  const points: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = [];
  for (let i = 0; i < pos.count; i += 11) {
    if (color.getY(i) < color.getX(i)) continue;
    const a = rng()*Math.PI, w = .06 + .055*rng(), k = points.length/3;
    const tilt = rng()-.5;
    for (const u of [-1,1]) for (const v of [-1,1]) {
      points.push(pos.getX(i)+w*(u*Math.cos(a)-tilt*v*Math.sin(a)),pos.getY(i)+v*w*.68,
        pos.getZ(i)+w*(u*Math.sin(a)+tilt*v*Math.cos(a)));
      uv.push((u+1)/2,(v+1)/2);
      colors.push(color.getX(i)*1.25,color.getY(i)*1.24,color.getZ(i)*1.08);
    }
    indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geometry,material,Math.max(1,capacity));
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}
