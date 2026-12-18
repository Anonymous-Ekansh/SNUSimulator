import * as THREE from 'three';

// Shared by vegetation and props. Expand the view to cover camera travel
// between rebuilds and retain nearby casters even behind the player.
export class MobileView {
  private planes = new THREE.Frustum();
  private projection = new THREE.Matrix4();
  private matrix = new THREE.Matrix4();
  private orientation = new THREE.Quaternion();
  private position = new THREE.Vector3(Infinity, Infinity, Infinity);
  private sphere = new THREE.Sphere();
  revision = 0;

  update(camera: THREE.PerspectiveCamera) {
    if (
      this.position.distanceToSquared(camera.position) < 36 &&
      Math.abs(camera.quaternion.dot(this.orientation)) > 0.999 &&
      this.projection.equals(camera.projectionMatrix)
    )
      return;
    camera.updateMatrixWorld();
    this.position.copy(camera.position);
    this.orientation.copy(camera.quaternion);
    this.projection.copy(camera.projectionMatrix);
    this.planes.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(this.projection, camera.matrixWorldInverse),
    );
    this.revision++;
  }

  includes(x: number, y: number, z: number, range = Infinity) {
    const center = this.sphere.center.set(x, y, z);
    const distance = center.distanceTo(this.position);
    if (distance < 55) return true;
    if (distance > range) return false;
    this.sphere.radius = 22 + distance * 0.13;
    return this.planes.intersectsSphere(this.sphere);
  }
}
