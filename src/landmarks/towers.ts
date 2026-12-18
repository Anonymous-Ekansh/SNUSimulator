import * as THREE from 'three';
import { HOSTEL_TOWERS } from '../data/estimatedPlaces';
import { PhotoModel } from './photoModel';

/** Estimated apartment towers placed along the route described by the user. */
export function buildHostelTowers(material: THREE.Material) {
  const group = new THREE.Group();
  for (const tower of HOSTEL_TOWERS) {
    const model = new PhotoModel();
    const { width:w, depth:d, yaw } = tower;
    model.box(0,0.35,0,w,0.7,d,0xb85d49);
    model.box(0,12.2,0,w-1,23,d-1,0xeadfc9);
    model.box(0,1.5,0.01,w-1,2.1,d-0.9,0xb85d49);
    model.box(0,24.1,0,w+0.8,0.7,d+0.8,0xf4eddf);
    for(let floor=1;floor<=6;floor++){
      const y=2.3+floor*3.35;
      model.box(0,y,-d/2-0.45,w-1.5,0.14,0.8,0xd6c9b1);
      model.box(0,y+0.52,-d/2-0.84,w-1.8,0.9,0.08,0xf3ebdc);
      for(let bay=-4;bay<=4;bay++){
        const x=bay*2.7;
        model.box(x,y+1.72,-d/2+0.02,1.75,1.4,0.08,0x34434a);
        model.box(x-0.88,y+1.72,-d/2-0.04,0.08,1.55,0.12,0xe0d5c0);
      }
      for(let side of [-1,1]){
        model.box(side*(w/2+0.06),y,0,0.35,0.12,d-2,0xd6c9b1);
        for(let bay=-2;bay<=2;bay++) model.box(side*(w/2+0.22),y+0.5,bay*2.5,0.08,0.86,0.08,0xf3ebdc);
      }
    }
    const mesh=model.mesh('estimated-'+tower.name.toLowerCase().replace(' ','-'),material);
    mesh.rotation.y=yaw;mesh.position.set(tower.center[0],0,tower.center[1]);group.add(mesh);
  }
  return group;
}
