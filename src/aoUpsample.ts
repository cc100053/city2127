import * as T from 'three';
import type { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// 4K perf (2026-12-06): GTAOPass's default output copies the whole frame and then multiplies the AO over it (two full-size passes).
// This draws the AO once, in a single pass that reads the frame and writes it darkened, and upsamples the reduced AO buffer guided by
// the full-size depth (joint bilateral), so a smaller AO buffer keeps its edges where a plain bilinear upsample would halo.
export function fuseAoOutput(ao: GTAOPass, depth: T.DepthTexture, camera: T.PerspectiveCamera) {
  const material = new T.ShaderMaterial({
    uniforms: { tColor: { value: null }, tAO: { value: null }, tDepth: { value: depth }, aoSize: { value: new T.Vector2() },
      intensity: { value: 1 }, cameraNear: { value: 1 }, cameraFar: { value: 1 }, bilateral: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */`#include <packing>
      uniform sampler2D tColor,tAO,tDepth;uniform vec2 aoSize;uniform float intensity,cameraNear,cameraFar,bilateral;varying vec2 vUv;
      float viewDepth(vec2 uv){return -perspectiveDepthToViewZ(texture2D(tDepth,uv).r,cameraNear,cameraFar);}
      void main(){
        vec4 color=texture2D(tColor,vUv);vec4 occlusion;
        if(bilateral<.5)occlusion=texture2D(tAO,vUv);
        else{
          vec2 p=vUv*aoSize-.5,f=fract(p),base=(floor(p)+.5)/aoSize,px=1./aoSize;float z=viewDepth(vUv);
          vec4 sum=vec4(0.);float weight=0.;
          for(int i=0;i<4;i++){
            vec2 o=vec2(float(i&1),float(i>>1)),uv=base+o*px;
            float w=(o.x>.5?f.x:1.-f.x)*(o.y>.5?f.y:1.-f.y)/(1e-3+abs(viewDepth(uv)-z)/z);
            sum+=texture2D(tAO,uv)*w;weight+=w;
          }
          occlusion=sum/weight;
        }
        gl_FragColor=vec4(color.rgb*mix(vec3(1.),occlusion.rgb,intensity),color.a*occlusion.a);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new FullScreenQuad(material), draw = ao.render.bind(ao);
  ao.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
    ao.output = -1; // Off: GTAO and its denoise only
    draw(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    const u = material.uniforms, target = ao.pdRenderTarget;
    u.tColor.value = readBuffer.texture; u.tAO.value = target.texture; u.aoSize.value.set(target.width, target.height);
    u.intensity.value = ao.blendIntensity; u.cameraNear.value = camera.near; u.cameraFar.value = camera.far;
    renderer.setRenderTarget(ao.renderToScreen ? null : writeBuffer);
    quad.render(renderer);
  };
  return material;
}
