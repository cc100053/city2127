// The sky dome and the environment light the city reflects (moved out of main.ts 2026-12-22, unchanged). main.ts sets its colours each frame.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function buildCitySky(scene:T.Scene,renderer:T.WebGLRenderer) {
  // Generated clouds fade into the clock-driven gradient at dusk; the sky follows the camera.
  const skyTexture=new T.TextureLoader().load(new URL('../asset/textures/maritime-sky.png',import.meta.url).href,texture=>{
    // The generated sky is LDR: preserve HDR light-card energy while replacing enclosed-room reflections.
    const capture=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
    // Reflections see a softened, warmer copy of the sky: the generated blue is too saturated for bay water and glass at golden hour.
    const soft=document.createElement('canvas');soft.width=texture.image.width;soft.height=texture.image.height;
    const context=soft.getContext('2d')!;context.filter='saturate(.8) sepia(.06) brightness(1.08)';context.drawImage(texture.image,0,0);
    const reflected=new T.CanvasTexture(soft);reflected.colorSpace=T.SRGBColorSpace;reflected.mapping=T.EquirectangularReflectionMapping;
    capture.background=reflected;
    capture.traverse(object=>{if(object instanceof T.Mesh && object.material instanceof T.MeshStandardMaterial)object.visible=false;});
    scene.environment=pmrem.fromScene(capture,.04).texture;
    capture.dispose();pmrem.dispose();reflected.dispose();
  });skyTexture.colorSpace=T.SRGBColorSpace;skyTexture.wrapS=T.RepeatWrapping;
  skyTexture.mapping=T.EquirectangularReflectionMapping;
  const sky=new T.Mesh(new T.SphereGeometry(1500,24,12),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},horizon:{value:new T.Color()},clouds:{value:skyTexture},day:{value:1},tint:{value:new T.Color(1,1,1)},sunDir:{value:new T.Vector3(0,1,0)},sunGlow:{value:new T.Color()},night:{value:0}},
    vertexShader:'varying vec3 p;varying vec2 skyUv;void main(){p=position;skyUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // A broad warm bloom around the sun's bearing lights the horizon and cloud edges on that side of the frame (target: backlit bay to the right).
    // Altitude is measured from the curved sea's horizon (about 4.7° below level, see EARTH in bayContext), so a warm haze band sits on the sea and clouds rise above it.
    // The hero frame shows only ~6° of sky, so the generated cumulus band (texture rows ~.40–.50) is mapped just above the sea horizon,
    // tiled twice around; its saturated blue is keyed out (blue minus red) so the clock gradient shows between warm, desaturated clouds.
    fragmentShader:'uniform vec3 top,horizon,tint,sunDir,sunGlow;uniform sampler2D clouds;uniform float day,night;float starHash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}varying vec3 p;varying vec2 skyUv;void main(){vec3 v=normalize(p);float altitude=v.y+.085;float h=clamp(altitude*7.,0.,1.);vec3 gradient=mix(horizon,top,pow(h,.8));float toSun=max(dot(v,sunDir),0.);gradient+=sunGlow*(pow(toSun,5.)*.45+pow(toSun,48.)*.6)*(1.-.5*h);vec3 c=texture2D(clouds,vec2(skyUv.x*2.,clamp(.4+(skyUv.y-.474)*2.2,.02,.98))).rgb;float mask=1.-smoothstep(.1,.4,c.b-c.r);vec3 cloud=mix(vec3(dot(c,vec3(.299,.587,.114))),c,.5)*tint*1.14+sunGlow*pow(toSun,6.)*.25;vec3 sky=mix(gradient,cloud,day*mask*.95*smoothstep(.006,.035,altitude));if(night>0.){sky+=night*vec3(.2,.12,.07)*exp(-max(altitude,0.)*22.);vec2 g=vec2(atan(v.z,v.x),asin(clamp(v.y,-1.,1.)))*190.,cell=floor(g);float r=starHash(cell);vec2 at=cell+.2+.6*vec2(starHash(cell+7.1),starHash(cell+3.3));float star=smoothstep(.975,1.,r)*(1.-smoothstep(.0,.16+.14*starHash(cell+1.7),length(g-at)));sky+=night*star*smoothstep(.03,.2,altitude)*mix(vec3(.75,.85,1.15),vec3(1.1,.98,.85),starHash(cell+9.))*2.4;}gl_FragColor=vec4(sky,1.);}'}));
  sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);
  return sky;
}
