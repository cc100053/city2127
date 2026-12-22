// The frame's passes in order: scene, light copy, contact shadows, the time-jump wave, bloom, vignette, output, colour grade (moved out of
// main.ts 2026-12-22, unchanged). `overlays`: what stays out of the glass depth this frame.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { fuseAoOutput } from './aoUpsample';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { waterLights } from './bayWater';
import { AO_PLAN_CLIP, type renderQuality } from './renderQuality';
import { createWaveGrade, KNOWN_DEPTH } from './timeJumpGrade';

export function createCityComposer(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,quality:ReturnType<typeof renderQuality>,overlays:()=>(T.Object3D|undefined)[]) {
  // The scene draws into its own target with a depth texture (MSAA when the preset asks for it): AO and the time-jump wave read this depth
  // instead of redrawing the whole city in a prepass (4K perf phase 1, 2026-12-06: the prepass was ~2,000 extra draws a frame).
  // The light-copy pass below carries its colour into the composer's chain. MSAA here only: the post passes after it run single-sampled
  // (before 2026-12-06 every post pass drew into MSAA targets, most of the cost of MSAA at 4K).
  const sceneDepth=new T.DepthTexture(1,1),sceneTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:quality.msaaSamples,depthTexture:sceneDepth});
  const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType}));composer.setSize(innerWidth,innerHeight);
  // Glass (lit, transparent, no depth write) still stands for a surface in the AO depth, as it did in the old prepass: after the scene, those
  // meshes alone write depth again (no colour), on their own layer that mirrors layer 0 so the time jump's hiding carries over. The lights
  // join that layer too, so both renders share one lights state. Overlays (unlit basic/shader), sprites and the elevator stay out, as before.
  // Roots the time-jump wave is cutting this frame (src/timeJumpCut.ts) stay out too: the override material has no cut, so their glass would write its hidden half.
  const GLASS=2,glassDepth=new T.MeshBasicMaterial({colorWrite:false});let glass:T.Object3D[]=[],lights:T.Object3D[]=[],glassScan=0;
  const drawGlassDepth=(r:T.WebGLRenderer)=>{
    if(glassScan++%120===0){glass=[];lights=[];scene.traverse(o=>{if((o as T.Light).isLight){lights.push(o);return;}const m=(o as T.Mesh).material;
      if((o as T.Mesh).isMesh&&m&&[m].flat().some(x=>x.transparent&&!x.depthWrite&&!(x as T.MeshBasicMaterial).isMeshBasicMaterial&&!(x as T.ShaderMaterial).isShaderMaterial))glass.push(o);});}
    for(const o of glass)if(o.layers.isEnabled(0))o.layers.enable(GLASS);else o.layers.disable(GLASS);
    for(const o of lights)o.layers.enable(GLASS);
    const out=overlays().filter(o=>o?.visible) as T.Object3D[],mask=camera.layers.mask,background=scene.background;
    for(const o of out)o.visible=false;
    camera.layers.set(GLASS);scene.background=null;scene.overrideMaterial=glassDepth;scene.matrixWorldAutoUpdate=false;r.autoClear=false;
    r.render(scene,camera);
    r.autoClear=true;scene.matrixWorldAutoUpdate=true;scene.overrideMaterial=null;scene.background=background;camera.layers.mask=mask;
    for(const o of out)o.visible=true;
  };
  composer.addPass(new class extends Pass{
    constructor(){super();this.needsSwap=false;}
    render(r:T.WebGLRenderer){r.setRenderTarget(sceneTarget);r.render(scene,camera);if(quality.ambientOcclusion)drawGlassDepth(r);}
    setSize(width:number,height:number){sceneTarget.setSize(width,height);}
  }());
  // Night water reflections: copy the lit scene (water masked out by its zero alpha) at quarter resolution; the bay samples it next frame.
  const lightCopy=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});waterLights.frame.value=lightCopy.texture;
  // The same pass restores alpha into the composer's buffer, since later passes (bloom/AO compositing) do not tolerate the water's zero alpha.
  const copyQuad=new FullScreenQuad(new T.ShaderMaterial({uniforms:{tDiffuse:{value:null},mask:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D tDiffuse;uniform float mask;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);gl_FragColor=vec4(c.rgb*mix(1.,c.a,mask),1.);}'}));
  composer.addPass(new class extends Pass{
    render(r:T.WebGLRenderer,write:T.WebGLRenderTarget){
      const u=(copyQuad.material as T.ShaderMaterial).uniforms;u.tDiffuse.value=sceneTarget.texture;
      if(waterLights.night.value>0){u.mask.value=1;r.setRenderTarget(lightCopy);copyQuad.render(r);}
      u.mask.value=0;r.setRenderTarget(write);copyQuad.render(r);
    }
    setSize(width:number,height:number){lightCopy.setSize(width>>2,height>>2);waterLights.size.value.set(width,height);}
  }());
  // Contact shadows where slabs, planters and cores meet: the cheapest step from blockout to built object.
  // GTAO reads the scene pass's depth and rebuilds normals from it. Before 2026-12-06 it drew its own normal/depth prepass, which needed a
  // hand-kept list of things to hide (curved sea, overlays, sprites, wave fx); the scene's own depth already has the curvature.
  const ao=new GTAOPass(scene,camera,innerWidth,innerHeight);ao.setGBuffer(sceneDepth);ao.updateGtaoMaterial({radius:3,distanceFallOff:.8,thickness:3,samples:16});
  // Only the district gets AO, as with the old prepass that hid the sea plane and the curved bay context (their far, low-precision depth
  // drew grain): the shader's scene clip box, with its test narrowed to the plan (x/z) plus a floor at KNOWN_DEPTH.minY.
  ao.gtaoMaterial.fragmentShader=ao.gtaoMaterial.fragmentShader.replace(...AO_PLAN_CLIP);
  ao.setSceneClipBox(new T.Box3(new T.Vector3(KNOWN_DEPTH.minX,KNOWN_DEPTH.minY,KNOWN_DEPTH.minZ),new T.Vector3(KNOWN_DEPTH.maxX,1e4,KNOWN_DEPTH.maxZ)));ao.blendIntensity=1;ao.enabled=quality.ambientOcclusion;
  // The composer resizes every pass to the canvas; AO keeps its reduced buffer, upsampled onto the full frame guided by depth (fuseAoOutput).
  // ponytail: GTAOPass.setSize still resizes the unused normal target the constructor made (no public way to skip it).
  const aoSize=ao.setSize.bind(ao);ao.setSize=(width,height)=>aoSize(Math.round(width*quality.aoScale),Math.round(height*quality.aoScale));composer.addPass(ao);
  fuseAoOutput(ao,sceneDepth,camera);
  // 2027→2127 wave per pixel (src/timeJumpGrade.ts), before bloom so its front line glows; off outside the time jump.
  const waveGrade=createWaveGrade(camera,sceneDepth);composer.addPass(waveGrade.pass);
  const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.2,.7,1);composer.addPass(bloom);
  const vignette=new ShaderPass(VignetteShader);vignette.uniforms.offset.value=.9;vignette.uniforms.darkness.value=.9;composer.addPass(vignette);composer.addPass(new OutputPass());
  // Display-space grade after tone mapping: richer colour and contrast by day, warm highlights over cool shadows (golden-hour print look).
  const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},amount:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D tDiffuse;uniform float amount;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));vec3 g=mix(vec3(l),c.rgb,1.08);g=(g-.45)*1.12+.45;g*=mix(vec3(.96,.99,1.03),vec3(1.07,1.01,.9),smoothstep(.1,.8,l));gl_FragColor=vec4(mix(c.rgb,clamp(g,0.,1.),amount),c.a);}'});
  composer.addPass(grade);
  return {composer,waveGrade,bloom,vignette,grade};
}
