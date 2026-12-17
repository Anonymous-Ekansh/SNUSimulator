import * as THREE from 'three';
import { mergeColored, paintGeometry } from '../environment/materials';
import type { Position2 } from '../data/types';

// Estimated photo proportions in metres. Local +Z faces the viewer.
export class PhotoModel {
  parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number) {
    this.parts.push(paintGeometry(g, color));
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, angle = 0) {
    this.add(new THREE.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), color);
  }
  glazing(x: number, y: number, z: number, w: number, h: number, n: number, rows = 1, color = 0x36566a) {
    const face = z + 0.06;
    this.box(x, y, z, w, h, 0.1, color);
    for (let i = 0; i <= n; i++) this.box(x + w * (i / n - 0.5), y, face, 0.065, h, 0.08, 0xc7c7bf);
    for (let i = 0; i <= rows; i++) this.box(x, y + h * (i / rows - 0.5), face, w, 0.065, 0.085, 0xc7c7bf);
  }
  mesh(name: string, material: THREE.Material) {
    const mesh = new THREE.Mesh(mergeColored(this.parts), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export function frontage(
  a: Position2,
  b: Position2,
  material: THREE.Material,
  model: PhotoModel,
  name: string,
) {
  const mesh = model.mesh(name, material);
  mesh.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
  mesh.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  return mesh;
}

export function lettering(
  parent: THREE.Mesh,
  text: string,
  y: number,
  z: number,
  width: number,
  height: number,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#202e39';
  ctx.font = 'bold 104px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 67, 1010);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const letters = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  letters.name = text;
  letters.position.set(0, y, z);
  parent.add(letters);
}
