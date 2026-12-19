import * as THREE from 'three';

// One HDR scene buffer. Sample opposing depth pairs so a sloping plane
// cancels itself and only concave corners receive extra shade.
export function createCameraPass(renderer: THREE.WebGLRenderer, mobile: boolean) {
  const supported = !mobile && renderer.extensions.has('EXT_color_buffer_float');
  let target: THREE.WebGLRenderTarget | undefined;
  const size = new THREE.Vector2();
  const clip = new THREE.Vector3();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { frame: { value: null }, depthImage: { value: null }, size: { value: size }, clip: { value: clip } },
    vertexShader: 'varying vec2 st; void main(){st=position.xy*.5+.5;gl_Position=vec4(position,1.);}',
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame,depthImage;
      uniform vec2 size;
      uniform vec3 clip;
      float distanceAt(vec2 p){
        return clip.x / (1.-texture2D(depthImage,p).r*(1.-clip.x/clip.y));
      }
      float horizon(float dz,float radius){
        return dz*inversesqrt(dz*dz+radius*radius)*(1.-smoothstep(radius*2.,radius*7.,abs(dz)));
      }
      void main(){
        vec3 rgb=texture2D(frame,st).rgb;
        float z=distanceAt(st);
        if(z<110.){
          float unit=z/clip.z;
          float reach=clamp(.66/unit,3.,size.y*.04);
          float ao=0.;
          vec2 dir=vec2(.966,.259);
          for(int i=0;i<3;i++){
            float r=1.+reach*(.06+.094*float(i*i));
            vec2 delta=dir*r/size;
            float a=horizon(z-distanceAt(st+delta),r*unit);
            float b=horizon(z-distanceAt(st-delta),r*unit);
            ao+=max(0.,a+b-.065);
            dir=mat2(-.737,.676,-.676,-.737)*dir;
          }
          rgb*=exp(-.215*ao*(1.-smoothstep(45.,110.,z)));
        }
        // Preserve warm highlights and cool indirect light through the shoulder.
        float luma=dot(rgb,vec3(.2126,.7152,.0722));
        rgb=mix(vec3(luma),rgb,.91);
        rgb*=mix(vec3(.93,.988,1.065),vec3(1.035,1.01,.962),smoothstep(.025,.63,luma));
        vec2 q=st-.5;
        rgb*=1.-.32*dot(q,q);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const triangle = new THREE.Mesh(geometry,material);
  triangle.frustumCulled = false;
  const flat = new THREE.Camera();
  return {
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, high: boolean) {
      if (!supported || !high) {
        target?.dispose();
        target = undefined;
        renderer.render(scene,camera);
        return;
      }
      renderer.getDrawingBufferSize(size);
      if (!target) {
        target = new THREE.WebGLRenderTarget(size.x,size.y,{
          type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(size.x,size.y,THREE.UnsignedIntType),
        });
        material.uniforms.frame.value = target.texture;
        material.uniforms.depthImage.value = target.depthTexture;
      }
      target.setSize(size.x,size.y);
      clip.set(camera.near,camera.far,camera.projectionMatrix.elements[5]*size.y*.5);
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.info.autoReset = false;
      try { renderer.render(triangle,flat); }
      finally { renderer.info.autoReset = true; }
    },
    dispose(){target?.dispose(); geometry.dispose(); material.dispose();},
  };
}
