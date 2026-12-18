import * as THREE from 'three';
import { centroidOf, wallSegments } from './facadeKit';
import { PhotoModel } from './photoModel';
import type { Position2 } from '../data/types';
import { flatPolygonGeometry } from '../world/geometry';

/** Photo-derived, estimated sandstone and shaded-glass treatment on the mapped UAC/SARC footprint. */
export function buildUac(ring: Position2[], material: THREE.Material) {
  const model = new PhotoModel();
  const closedRing = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring : [...ring, ring[0]];
  // The reference building reads as ground plus first floor. Add full floor and roof plates.
  model.add(flatPolygonGeometry([closedRing], 4.9), 0x756f64);
  model.add(flatPolygonGeometry([closedRing], 9.8), 0xb5a98f);
  for (const wall of wallSegments(ring, centroidOf(ring))) {
    const [x,z] = wall.midpoint;
    const w = wall.length;
    const start = model.parts.length;
    // Warm stone plinth and paired glazed storeys, divided by a clear shadow band.
    model.box(0,0.56,0.16,w,1.12,0.32,0x978a72);
    model.box(0,2.8,0.10,w,3.0,0.20,0xb9aa8b);
    model.glazing(0,2.75,0.23,w*0.72,2.35,Math.max(3,Math.floor(w/2.2)),1,0x273e45);
    model.box(0,4.9,0.25,w+0.35,0.22,0.7,0x625c50);
    model.box(0,7.35,0.10,w,3.0,0.20,0xb9aa8b);
    model.glazing(0,7.25,0.23,w*0.72,2.35,Math.max(3,Math.floor(w/2.2)),1,0x273e45);
    model.box(0,9.45,0.12,w,0.12,0.28,0x34383a);
    model.box(0,9.72,0.25,w+0.85,0.38,1.0,0x433f38);
    model.box(0,9.52,0.79,w+0.6,0.07,0.13,0xc6ae7c);
    for(let i=0;i<=Math.floor(w/4);i++){
      const u=-w/2+0.35+i*4;
      model.box(u,2.75,0.34,0.15,2.75,0.18,0xc3b28e);
      model.box(u,7.25,0.34,0.15,2.75,0.18,0xc3b28e);
      model.box(u,4.45,0.30,0.34,0.12,0.2,0xe0d4bc);
      model.box(u,8.95,0.30,0.34,0.12,0.2,0xe0d4bc);
    }
    // Timber-like terrace fascia and structural colonnade recalls the photo's shaded approach.
    if(w>14){
      for(let i=0;i<Math.floor(w/5);i++){
        const u=-w/2+2.5+i*5;
        model.box(u,6.4,1.05,0.24,8.4,0.28,0x958264);
      }
      for(let i=0;i<Math.floor(w/1.25);i++){
        const u=-w/2+i*1.25;
        model.box(u,9.25,1.05,0.07,0.08,1.65,0x897653);
      }
    }
    for(let i=start;i<model.parts.length;i++) model.parts[i].rotateY(wall.yaw).translate(x,0,z);
  }
  return model.mesh('uac-sandstone-glass-facade',material);
}
