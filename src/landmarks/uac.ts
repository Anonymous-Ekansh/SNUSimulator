import * as THREE from 'three';
import { centroidOf, wallSegments } from './facadeKit';
import { PhotoModel } from './photoModel';
import type { Position2 } from '../data/types';

/** Photo-derived, estimated sandstone and shaded-glass treatment on the mapped UAC/SARC footprint. */
export function buildUac(ring: Position2[], material: THREE.Material) {
  const model = new PhotoModel();
  for (const wall of wallSegments(ring, centroidOf(ring))) {
    const [x,z] = wall.midpoint;
    const w = wall.length;
    const start = model.parts.length;
    // Warm stone plinth, recessed continuous glazing and deep flat roof edge.
    model.box(0,0.56,0.16,w,1.12,0.32,0x978a72);
    model.box(0,2.88,0.10,w,3.1,0.20,0xb9aa8b);
    model.glazing(0,2.95,0.23,w*0.72,2.35,Math.max(3,Math.floor(w/2.2)),1,0x273e45);
    model.box(0,4.58,0.12,w,0.12,0.28,0x34383a);
    model.box(0,4.83,0.25,w+0.75,0.34,1.0,0x433f38);
    model.box(0,4.63,0.79,w+0.5,0.07,0.13,0xc6ae7c);
    for(let i=0;i<=Math.floor(w/4);i++){
      const u=-w/2+0.35+i*4;
      model.box(u,2.95,0.34,0.15,2.75,0.18,0xc3b28e);
      model.box(u,4.55,0.30,0.34,0.12,0.2,0xe0d4bc);
    }
    // Timber-like terrace fascia and structural colonnade recalls the photo's shaded approach.
    if(w>14){
      for(let i=0;i<Math.floor(w/5);i++){
        const u=-w/2+2.5+i*5;
        model.box(u,2.18,1.05,0.24,4.36,0.28,0x958264);
      }
      for(let i=0;i<Math.floor(w/1.25);i++){
        const u=-w/2+i*1.25;
        model.box(u,4.45,1.05,0.07,0.08,1.65,0x897653);
      }
    }
    for(let i=start;i<model.parts.length;i++) model.parts[i].rotateY(wall.yaw).translate(x,0,z);
  }
  return model.mesh('uac-sandstone-glass-facade',material);
}
