import * as THREE from 'three';
import { HOSTEL_TOWERS } from '../data/estimatedPlaces';
import { PhotoModel } from './photoModel';
import type { LandscapeRequests } from '../environment/requests';

/** Estimated apartment towers placed along the route described by the user. */
export function buildHostelTowers(material: THREE.Material, requests: LandscapeRequests) {
  const group = new THREE.Group();
  for (const tower of HOSTEL_TOWERS) {
    const model = new PhotoModel();
    const { width:w, depth:d, yaw } = tower;
    const floors=8, floorHeight=3.25, height=floors*floorHeight;
    model.box(0,0.35,0,w,0.7,d,0xb85d49);
    model.box(0,height/2,0,w-0.55,height-1.3,d-0.55,0xeadfc9);
    model.box(0,1.5,0.01,w-0.55,2.1,d-0.55,0xb85d49);
    model.box(0,height+0.35,0,w+0.65,0.7,d+0.65,0xf4eddf);
    for(let floor=1;floor<floors;floor++){
      const y=0.9+floor*floorHeight;
      for(const side of [-1,1]){
        model.box(0,y,side*(d/2+0.34),w-0.8,0.12,0.68,0xd6c9b1);
        model.box(0,y+0.5,side*(d/2+0.68),w-1.1,0.88,0.08,0xf3ebdc);
        for(let bay=-1;bay<=1;bay++){
          const x=bay*2.35;
          model.box(x,y+1.72,side*(d/2-0.02),1.55,1.42,0.08,0x34434a);
          model.box(x-0.78,y+1.72,side*(d/2-0.08),0.08,1.55,0.12,0xe0d5c0);
        }
      }
      for(let side of [-1,1]){
        model.box(side*(w/2+0.06),y,0,0.3,0.12,d-0.8,0xd6c9b1);
      }
    }
    const mesh=model.mesh('estimated-'+tower.name.toLowerCase().replace(' ','-'),material);
    mesh.rotation.y=yaw;mesh.position.set(tower.center[0],0,tower.center[1]);group.add(mesh);
    requests.solids.push({x:tower.center[0],z:tower.center[1],r:Math.SQRT2*w/2});
  }
  return group;
}
