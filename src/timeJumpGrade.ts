// 2027→2127 time jump, P4 (2026-12-05): the wave drawn per pixel. Every surface ahead of the wave (farther than `radius` from
// WAVE_ORIGIN) stays 2027 in its own colour (rex 2026-12-05: no grey); a bright front line sweeps across the ground and up every facade as the wave passes, and a
// short cyan afterglow with scan bands trails it. Before this the 2027 look was a whole-frame CSS filter on the host and the wave was
// only additive light on a near-white noon plaza, which read as nothing (coordinator review of P1).
// World position comes from the GTAO prepass depth; where the prepass has none (the ground plane, the bay and the floor are hidden
// from it, and `?quality=low` has no AO at all) a pixel looking down takes the point where its ray meets y = 0, and the sky takes
// the frame-wide mix. Runs before bloom, so the front line blooms. Off (no cost) outside the time jump.
import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { WAVE_ORIGIN, WAVE_REACH } from './timeJump.ts';

export function createWaveGrade(camera: T.PerspectiveCamera, depth: T.Texture | null) {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: depth }, hasDepth: { value: depth ? 1 : 0 },
      invProj: { value: camera.projectionMatrixInverse }, camWorld: { value: camera.matrixWorld },
      origin: { value: new T.Vector2(WAVE_ORIGIN.x, WAVE_ORIGIN.z) }, radius: { value: 0 }, boost: { value: 1 }, front: { value: 1 },
      sky: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse,tDepth;uniform float hasDepth,radius,boost,front,sky;uniform mat4 invProj,camWorld;uniform vec2 origin;
      varying vec2 vUv;
      void main(){
        vec4 c=texture2D(tDiffuse,vUv);
        float d=hasDepth>.5?texture2D(tDepth,vUv).x:1.;
        vec4 v=invProj*vec4(vUv*2.-1.,d*2.-1.,1.);v/=v.w;
        vec3 eye=(camWorld*vec4(0.,0.,0.,1.)).xyz,world=(camWorld*vec4(v.xyz,1.)).xyz,ray=normalize(world-eye);
        float known=step(d,.99999);
        // No depth: a ray looking down lands on the ground plane (the bay, the floor); one looking up is sky.
        if(known<.5&&ray.y<-.002){world=eye+ray*(-eye.y/ray.y);known=1.;}
        float s=distance(world.xz,origin)-radius,dist=distance(world,eye);
        // 1 = still 2027 here. The sky follows the frame-wide mix.
        float old=known>.5?smoothstep(-4.,4.,s):sky;
        float l=dot(c.rgb,vec3(.2126,.7152,.0722));
        // rex 2026-12-05: 2027 keeps its own colour. Just behind the front 2127 comes up richer and brighter for the effect, then
        // settles back to the plain city a few hundred metres behind it.
        vec3 rich=mix(vec3(l),c.rgb,1.35)*1.12;
        float lift=known*(1.-old)*exp(min(s,0.)/(160.+dist*.08))*boost;
        vec3 col=mix(c.rgb,rich,lift);
        // The front: a line a few metres thick (thicker with distance, so it stays a few pixels wide), then the afterglow behind it.
        // Width at least ~3 px on screen (fwidth), capped so depth edges, where s jumps, do not light every silhouette.
        float w=clamp(fwidth(s)*3.,3.+dist*.01,8.+dist*.04),on=known*front;
        float line=exp(-s*s/(w*w))*on;
        float glow=(s<0.?exp(s/(40.+dist*.06)):0.)*on;
        float bands=step(.82,fract(world.y/3.2-s*.02))*glow*smoothstep(.5,6.,world.y);
        col+=vec3(.25,.8,1.)*(line*7.+glow*.35+bands*.5);
        gl_FragColor=vec4(col,c.a);
      }`,
  });
  pass.enabled = false;
  // ShaderPass clones its uniforms: point these back at the live depth texture and camera matrices.
  const u = pass.material.uniforms;
  u.tDepth.value = depth; u.invProj.value = camera.projectionMatrixInverse; u.camWorld.value = camera.matrixWorld;
  return {
    pass,
    /** `radius` m of 2127 around Fuji (0 all 2027; WAVE_REACH or more turns the pass off); `boost` 0–1 the passing lift behind the front. */
    set(radius: number, boost: number) {
      const front = radius > 0 && radius < WAVE_REACH ? Math.min(1, radius / 40) * (1 - T.MathUtils.smoothstep(radius, WAVE_REACH * .8, WAVE_REACH)) : 0;
      pass.enabled = radius > 0 && radius < WAVE_REACH && (boost > 0 || front > 0);
      u.radius.value = radius; u.boost.value = boost; u.front.value = front;
      // The sky has no position: it turns from 2027 to 2127 with the wave's share of the city.
      u.sky.value = 1 - Math.min(1, radius / 1400);
    },
  };
}
