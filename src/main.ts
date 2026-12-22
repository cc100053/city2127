/// <reference types="vite/client" />
import { HeadlineCamera, headlineShot, SHOTS, type ShotId } from './headlineCamera';
import { BEAT_SECONDS } from './minatoTimeline';
import { GEN_BEAT } from './genTimeline';
import { EnergyNarration } from './energyNarration';
import * as T from 'three';
import { raycastTrees } from './fastRaycast';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { fuseAoOutput } from './aoUpsample';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { bake, cityRig, stone } from './cityRig';
import { heroCamera, HERO_SETTLED_POSITION, HERO_TARGET } from './heroCamera';
import { moveToLot } from './lotPlacement';
import { changeSites, DRAWER_HOUSING, DISTRICT, FUSION_PLANT, LOTS, POD_TOWER_PLACEMENTS } from './layout';
import { FUSION_PLANT_ROOT, fusionBakes, prepareFusionPlant } from './fusionPlant';
import { fusionSurroundings } from './fusionSurroundings';
import { q05aGrove, q05cBeds, q05GateLawn } from './q05Garden';
import { prepareReverseAc, REVERSE_AC, reverseAcBakes } from './reverseAc';
import { addLotSurroundings } from './lotSurroundings';
import { BREATHING_LEAF, breathingLeafBakes, prepareBreathingLeaf } from './breathingLeaf';
import { SNOW_CLOUD, snowCloudBakes, prepareSnowCloud } from './snowCloud';
import { createWorldState } from './worldState';
import { displayHour, type DisplayMode, sunHeight, daylight, moodAt, withNight, nightLighting } from './dayCycle';
import { overlay } from './overlay';
import { addCityModel } from './modelAssets';
import { loadOdaiba, updateOdaiba, updateFuji } from './odaibaScene';
import { bridgeLights } from './bayContext';
import { paveUnderStructures } from './groundMask';
import { updateFloaters } from './floaters';
import { updateHoverBeds } from './plazaDeck';
import { build2127 } from './odaiba2127';
import { bayWater, waterLights } from './bayWater';
import { residentIdentity, scoresToWorldState, startSurveyAtmosphere } from './surveyAtmosphere';
import { isExhibitionView } from './surveyView';
import { newLotSwap } from './newRotationLots.ts';
import { loadRotationLotModels } from './rotationLotModels.ts';
import { addRotationMotion, movingMeshes, startRotationMotion, updateRotationMotion } from './rotationMotion.ts';
import { terraceLife } from './terraceLife.ts';
import { bakedPeople } from './bakedPeople.ts';
import { ENGAWA_MOVING, engawaMotion, engawaSurroundings } from './engawaHousing';
import { EAVE_MOVING, gardenEaveMotion, gardenEaveSurroundings } from './gardenEaveHousing';
import { setTourBeats, beatStart } from './tourBeat';
import { SiteAssetLoaderCache } from './siteAssets/assetLoader';
import { airshipShelfMotion, reconfigHallMotion, reconfigMoving, shelfMoving } from './swEventHalls';
import { q03aForecourt, q03bEngawa, q03cPaths } from './q03Courts';
import { q07aSquare, q07bStreet, q07cLayers } from './q07Courts';
import { q09bCourt } from './q09bCourt';
import { q09cCourt } from './q09cCourt';
import { plantSiteSurrounds } from './siteSurrounds.ts';
import { conceptVisit, featuredAnswer, q02Swap, q03Shot, q03Swap, q05Shot, q05Swap, q07Shot, q07Swap, q09Shot, q09Swap, Q02_SHOTS, rotationVisit } from './rotationLayout';
import { prepareCalendarHall, calendarHallBakes } from './calendarHall';
import { q09aCourt } from './q09aCourt';
import { AIRSHIP_SHELF, CALENDAR_HALL, ENGAWA_HOUSING, GARDEN_EAVE_HOUSING, LotRuntime, RECONFIG_HALL, PARK_SURROUND, STRATA_TOWER, TENSEGRITY_FLOORS } from './lotRuntime';
import { ConceptHologram } from './conceptHologram';
import { bayFlowerShown } from './bayFlower';
import { createCityChangeManager } from './createCityChangeManager';
import { AO_PLAN_CLIP, dropSmallShadowCasters, renderQuality, renderScale, shadowScheduler } from './renderQuality';
import { ARRIVAL_SECONDS, VoteJourney } from './voteJourney';
import { shotTimeline } from './resultTimeline';
import { DISPLAY_MS } from '../survey/src/shared/displayTiming';
import { LIGHT_LAND_MS } from '../survey/src/shared/screenStage';
import { housingPrototype } from './housingPrototype';
import { skyRing, STANDALONE_VOICES } from './skyRing';
import { GuestExplore } from './guestExplore';
import { VoiceLabel } from './voiceLabel';
import { AttractLoop, attractCta, IDLE_SECONDS } from './attractLoop';
import { createTimeJump } from './timeJump';
import { cutUniforms } from './timeJumpCut';
import { createAnswerHolos, type AnswerHolo } from './answerHolo';
import { createWaveGrade, KNOWN_DEPTH } from './timeJumpGrade';
import { createWaterMirror, type MirrorState } from './timeJumpMirror';
import { createRideTraffic, ridePose } from './timeJumpRide';
import { VoicesReplay } from './voicesReplay';
import type { ExploreLook } from './surveyView';
import { heroHolograms } from './heroHolograms';
import { spaceElevator, spaceElevatorNear } from './spaceElevator';
import { buildSphereGlint } from './sphereGlint';
// Shared-screen type, self-hosted (IBM Plex Sans JP + Mono, rex 2026-12-12 WP2): sliced by unicode-range, so only used glyphs load.
import './fonts.css';
import './style.css';

// Height fog: FogExp2 thickens toward the water (45 m scale height), so low ground and the far shore fall into haze while towers stand clear.
// World height comes from the view-space position (rigid view matrix), so instanced meshes and every fogged material need no extra uniform.
T.ShaderChunk.fog_pars_vertex+='\n#ifdef USE_FOG\nvarying float vFogY;\n#endif';
T.ShaderChunk.fog_vertex+='\n#ifdef USE_FOG\nvFogY=(transpose(mat3(viewMatrix))*mvPosition.xyz+cameraPosition).y;\n#endif';
T.ShaderChunk.fog_pars_fragment+='\n#ifdef USE_FOG\nvarying float vFogY;\n#endif';
T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace('fogDensity * fogDensity * vFogDepth * vFogDepth','fogDensity * fogDensity * vFogDepth * vFogDepth * (1. + 1.4 * exp(-max(vFogY, 0.) / 45.))');
try {
  const scene=new T.Scene();scene.background=new T.Color('#dfd6cd');scene.fog=new T.FogExp2('#dfd6cd',.0005);
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  const quality=renderQuality(location.search);
  renderer.setPixelRatio(Math.min(devicePixelRatio,quality.pixelRatioCap)*renderScale(location.search));renderer.setSize(innerWidth,innerHeight);
  renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.84;renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.info.autoReset=false;renderer.shadowMap.enabled=quality.shadows;renderer.shadowMap.type=T.VSMShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.domElement.setAttribute('aria-label','The Odaiba waterfront around the Fuji TV sphere in 2127. Drag to orbit, scroll to zoom, right-drag to pan. One city day, dawn to night, passes every three minutes.');
  document.querySelector('#app')!.appendChild(renderer.domElement);
  scene.environmentIntensity=.6;
  const camera=heroCamera(innerWidth,innerHeight);
  const reviewParams=new URLSearchParams(location.search);
  const civicReview=import.meta.env.DEV && reviewParams.get('review')==='civic';
  if(civicReview){camera.position.set(-180,105,-235);camera.lookAt(-10,78,20);}
  // DEV street review: a promenade bench, its walkers and the seaside avenue from 40 m (orbit may close to 30 m).
  // Ring review allows below-ring and resident-height interior views.
  const ringReview=import.meta.env.DEV && reviewParams.get('review')==='ring';
  const streetReview=import.meta.env.DEV && (reviewParams.get('review')==='street'||ringReview);
  // `&cam=x,y,z` places the review camera; `&at=x,y,z` sets its aim.
  const triple=(key:string,fallback:[number,number,number])=>{const v=reviewParams.get(key)?.split(',').map(Number);return v?.length===3&&v.every(Number.isFinite)?v as [number,number,number]:fallback;};
  const reviewAim=triple('at',[-24,0,-268]);
  if(streetReview){camera.position.set(...triple('cam',[-40,20,-245]));camera.lookAt(...reviewAim);}
  // DEV `?showcase` (src/devShowcase.ts): free camera, opening on the two west-bay drafts; `&cam=`/`&at=` override the pose.
  const showcaseCamera=import.meta.env.DEV&&!civicReview&&!streetReview&&reviewParams.has('showcase');
  const showcaseAim=triple('at',[-860,50,300]);
  if(showcaseCamera){camera.position.set(...triple('cam',[-560,200,-330]));camera.lookAt(...showcaseAim);}
  // Review captures reach the live scene here, e.g. to follow one car (artifacts/car-closeup-polish).
  if(streetReview)(window as unknown as {cityReview:object}).cityReview={scene,camera};
  const reviewTime=import.meta.env.DEV && reviewParams.has('reviewTime') ? Number(reviewParams.get('reviewTime')) : NaN;
  const ambient=new T.HemisphereLight('#edf1e4','#8a8274',2.2);scene.add(ambient);
  const sphereGlint=buildSphereGlint(scene);let glintAmount=0;
  const sun=new T.DirectionalLight('#ffe4b8',3.4);sun.position.set(-20,38,18);sun.castShadow=true;
  // Shadow box fitted to the hero cluster (Fuji TV, Aqua City, DECKS, Hilton, Nikko, DiverCity), in metres.
  sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-480,right:480,top:480,bottom:-480,near:10,far:2400});sun.shadow.normalBias=.3;sun.shadow.radius=5;sun.shadow.blurSamples=12;scene.add(sun);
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
  // Open sea beyond the masterplan plate; fog closes the horizon.
  const water=bayWater();
  // 100 m cells so the sea can curve down to its horizon beyond the plate.
  const floor=new T.Mesh(new T.PlaneGeometry(18000,18000,180,180),water);floor.rotation.x=-Math.PI/2;floor.position.y=-1.2;floor.receiveShadow=true;scene.add(floor);
  const rig=cityRig(scene);
  build2127(scene);
  // Sky Ring voices: the proposal count from the survey server, a plausible mid count in standalone review.
  const ring=skyRing(scene);ring.setVoices(STANDALONE_VOICES);
  // Hero holograms: the same count feeds the 住民の声 panel; its four Meter bars follow the layout's rungs.
  const holo=heroHolograms(scene,renderer.capabilities.getMaxAnisotropy());holo.setVoices(STANDALONE_VOICES);
  const elevator=spaceElevator(scene),elevatorNear=spaceElevatorNear(scene,elevator);
  // Models that arrive after the district (lot GLBs) get their paved apron on the first two diagnostics passes (groundMask.ts).
  let odaibaLoaded=false,groundRepaints=0;
  const q06Review = import.meta.env.DEV && reviewParams.has('q06') &&
    !reviewParams.has('survey') && !reviewParams.has('rotation')
    ? import('./devQ06Shore').then(module => {
      const option = module.q06ReviewState(reviewParams.get('q06'));
      return option ? { module, option } : null;
    }) : null;
  const odaibaLoad = q06Review ? q06Review.then(review =>
    loadOdaiba(scene, water, review ? (x, z, margin) => review.module.q06AccessClearance(review.option, x, z, margin) : undefined))
    : loadOdaiba(scene, water);
  const odaibaReady=odaibaLoad.then(()=>odaibaLoaded=true).catch(error=>{const message=document.createElement('p');message.className='error';message.textContent='Odaiba could not load. Reload to try again. '+(error instanceof Error ? error.message : String(error));document.body.appendChild(message);console.error(error);return false;});
  if(import.meta.env.DEV && new URLSearchParams(location.search).has('asset-preview')){
    const input=document.createElement('input');input.type='file';input.accept='.glb,model/gltf-binary';input.className='asset-preview';input.title='Preview a Blender GLB in the city scene';input.setAttribute('aria-label','Preview a Blender GLB');
    document.body.appendChild(input);
    input.addEventListener('change',async()=>{
      const file=input.files?.[0];if(!file)return;
      const url=URL.createObjectURL(file);input.disabled=true;
      try{await addCityModel(scene,url,[0,0,0]);input.title=`Loaded ${file.name}; reload to preview another model`;}
      catch(error){input.disabled=false;console.error('GLB preview failed',error);alert(`GLB preview failed: ${error instanceof Error?error.message:String(error)}`);}
      finally{URL.revokeObjectURL(url);}
    });
  }
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.target.set(...HERO_TARGET);controls.enableDamping=true;controls.dampingFactor=.06;controls.rotateSpeed=.45;controls.zoomSpeed=.6;controls.panSpeed=.8;
  if(civicReview)controls.target.set(-10,78,20);
  if(streetReview)controls.target.set(...reviewAim);
  if(showcaseCamera)controls.target.set(...showcaseAim);
  // Orbit and pan stay on the hero district; the hazed ground beyond is backdrop, not a destination.
  const districtMin=new T.Vector3(DISTRICT.minX,0,DISTRICT.minZ),districtMax=new T.Vector3(DISTRICT.maxX,160,DISTRICT.maxZ),panBack=new T.Vector3();
  controls.minDistance=ringReview?.8:streetReview?30:150;controls.maxDistance=1000;controls.minPolarAngle=ringReview?0:.35;controls.maxPolarAngle=ringReview?Math.PI-.05:1.42;controls.screenSpacePanning=false;
  // Showcase: close-ups to whole-bay views and any angle down to just above the horizon; the district pan clamp is off (render loop).
  if(showcaseCamera){controls.minDistance=5;controls.maxDistance=4000;controls.minPolarAngle=0;controls.maxPolarAngle=Math.PI/2-.02;}
  controls.update();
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
  const GLASS=2,glassDepth=new T.MeshBasicMaterial({colorWrite:false});let glass:T.Object3D[]=[],lights:T.Object3D[]=[],glassScan=0,cutRoots:T.Object3D[]=[];
  const drawGlassDepth=(r:T.WebGLRenderer)=>{
    if(glassScan++%120===0){glass=[];lights=[];scene.traverse(o=>{if((o as T.Light).isLight){lights.push(o);return;}const m=(o as T.Mesh).material;
      if((o as T.Mesh).isMesh&&m&&[m].flat().some(x=>x.transparent&&!x.depthWrite&&!(x as T.MeshBasicMaterial).isMeshBasicMaterial&&!(x as T.ShaderMaterial).isShaderMaterial))glass.push(o);});}
    for(const o of glass)if(o.layers.isEnabled(0))o.layers.enable(GLASS);else o.layers.disable(GLASS);
    for(const o of lights)o.layers.enable(GLASS);
    const out=[elevator,elevatorNear.root,openingPortal?.pane,...cutRoots].filter(o=>o?.visible) as T.Object3D[],mask=camera.layers.mask,background=scene.background;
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
  let openingPortal:ReturnType<typeof import('../opening/holoPortal.ts').buildHoloPortal>|undefined;
  // 2027→2127 wave per pixel (src/timeJumpGrade.ts), before bloom so its front line glows; off outside the time jump.
  const waveGrade=createWaveGrade(camera,sceneDepth);composer.addPass(waveGrade.pass);
  const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.2,.7,1);composer.addPass(bloom);
  const vignette=new ShaderPass(VignetteShader);vignette.uniforms.offset.value=.9;vignette.uniforms.darkness.value=.9;composer.addPass(vignette);composer.addPass(new OutputPass());
  // Display-space grade after tone mapping: richer colour and contrast by day, warm highlights over cool shadows (golden-hour print look).
  const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},amount:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D tDiffuse;uniform float amount;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));vec3 g=mix(vec3(l),c.rgb,1.08);g=(g-.45)*1.12+.45;g*=mix(vec3(.96,.99,1.03),vec3(1.07,1.01,.9),smoothstep(.1,.8,l));gl_FragColor=vec4(mix(c.rgb,clamp(g,0.,1.),amount),c.a);}'});
  composer.addPass(grade);
  const world=createWorldState();let now=0,pinnedClock:number|null=null;
  const params=new URLSearchParams(location.search);
  // `?survey` or `?survey=ws://host:port/ws`: survey policy scores drive the city state; the day/night light still runs.
  const surveyParam=params.get('survey');
  // DEV `?rotation`: a question-rotation run held in the page (src/devRotationPanel.ts) stands in for the server; the panel plays any of the 27 options.
  const localRotation=import.meta.env.DEV&&surveyParam===null&&params.has('rotation');
  const surveyUrl=localRotation?'dev:rotation':surveyParam===null?null:/^wss?:\/\//.test(surveyParam)?surveyParam:`ws://${location.hostname}:8787/ws`;
  // `?hour=21` holds the clock at one hour, for review captures.
  const heldHour=Number(params.get('hour')??NaN);let hold=heldHour>=0&&heldHour<24?heldHour:null;
  let displayMode: DisplayMode = 'auto';
  const updateOverlay=overlay();
  // DEV-only `?meters=nw:high,ne:low` (band or score −12..12 per site, unlisted = 0) applies a v2 layout without the survey server, for review captures; `window.cityMeters('ne:high')` then animates a live change.
  const metersParam=import.meta.env.DEV?params.get('meters'):null;
  // DEV-only `?scaleLab` (`&profile=leaning&guests=120&seed=3&journey`): a seeded guest sequence through Scale A and the vote journey, without the survey server.
  const scaleLab=import.meta.env.DEV&&!surveyUrl&&params.has('scaleLab');
  const housing=import.meta.env.DEV&&!surveyUrl&&metersParam===null&&!scaleLab&&!params.has('energy')&&params.has('housing');
  const energyReview=import.meta.env.DEV&&!surveyUrl&&metersParam===null&&!scaleLab&&params.has('energy');
  const shotPreview=import.meta.env.DEV&&!surveyUrl&&metersParam===null&&!scaleLab&&!housing&&!energyReview&&!civicReview&&!streetReview&&params.has('shot');
  let reverseAcMotion:((now:number)=>void)|undefined,breathingLeafMotion:((now:number)=>void)|undefined,snowCloudMotion:((now:number,dark:number)=>void)|undefined,calendarHallMotion:ReturnType<typeof prepareCalendarHall>;
  const swMotions:{model:T.Object3D;motion:(now:number,openAt:number)=>void;kind:'reconfig'|'shelf'}[]=[];
  let fusionPlant:{model:T.Object3D;motion:(now:number,reduced:boolean)=>void}|undefined;
  if(!housing&&!energyReview){
    // Fixed city background: votes and recovery never retarget the dwellings; the update cycle stays in DEV.
    const background=housingPrototype();background.select('mixed');background.root.name='housing-background';scene.add(background.root);
    // Housing U is retired from the city (owner 2026-11-19). The DEV `?housing` study keeps it.
    background.parts.mobile.visible=false;
    // Housing M leaves too (owner 2026-11-19): its unpolished stilt cabins crowded the NE PARK and pod-tower close-ups.
    background.parts.material.visible=false;
    const podTowerUrl = new URL('../asset/models/pod-frame-tower-2127/pod-frame-tower-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const { position, yaw } = POD_TOWER_PLACEMENTS.B;
      const model = await addCityModel(background.root, podTowerUrl, position, yaw);
      const street = q07bStreet(model); // before the bake: the homes on the street are copies of two of the tower's pods
      // Keep the glazing and pod shells separately sortable and batch the static opaque parts; named once complete (lotRuntime looks it up).
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent));
      model.add(street);
      model.name = 'pod-frame-tower-2127';
      terraceLife(model, model.name); // living-city CU-1: residents in the roof garden
      bakedPeople(model, model.name); // Studio residents where the GLB's block figures stood (entrances, glass rooms)
    }).catch(error => console.error('Pod frame tower could not load', error));
    // Q07-A tensegrity floors and Q07-C strata tower on the same lot (owner 2026-12-01): loaded hidden; lotRuntime shows the one a
    // rotation run holds in place of the pod-frame tower. The floors' lift car runs (src/rotationMotion.ts); the strata crane is a later round.
    for (const [option, name, label, url] of [
      ['A', TENSEGRITY_FLOORS, 'Tensegrity floors', new URL('../asset/models/q06a-tensegrity-floors-2127/q06a-tensegrity-floors-2127.glb', import.meta.url).href],
      ['C', STRATA_TOWER, 'Strata tower', new URL('../asset/models/q06c-strata-tower-2127/q06c-strata-tower-2127.glb', import.meta.url).href],
    ] as const) {
      void odaibaReady.then(async ready => {
        if (!ready) return;
        const { position, yaw } = POD_TOWER_PLACEMENTS[option];
        const model = await addCityModel(background.root, url, position, yaw);
        // The tensegrity floors' lift car rides its strut (src/rotationMotion.ts): keep it out of the batch.
        const moving = movingMeshes(name, model);
        startRotationMotion(name, model);
        model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
        model.add(option === 'A' ? q07aSquare(model) : q07cLayers(model));
        model.visible = false; // until lotRuntime shows it: views without a rotation run keep the pod-frame tower alone
        model.name = name;
      }).catch(error => console.error(`${label} could not load`, error));
    }
    // Q09-A calendar hall on the SW lot (owner 2026-12-01): loaded hidden; lotRuntime shows it in place of the event shelf in rotation
    // runs. Sea stand (model −z) to the south, so yaw π; the 46.9 × 38.6 m open plan fills the 48 × 40 m lot. Brought in live, it
    // arrives closed, lowers its walls into stands and fills with people (src/calendarHall.ts).
    const calendarHallUrl = new URL('../asset/models/q08a-calendar-hall-2127/q08a-calendar-hall-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const model = moveToLot(await addCityModel(scene, calendarHallUrl, [changeSites.sw.x, 0, changeSites.sw.z], Math.PI), 'q09');
      calendarHallMotion = prepareCalendarHall(model, scene);
      // Keep the walls, chains, streamers, drums, counterweights and flags movable and batch the static opaque parts.
      model.add(...bake(model, calendarHallBakes));
      model.add(q09aCourt(model));
      model.visible = false;
      model.name = CALENDAR_HALL;
    }).catch(error => console.error('Calendar hall could not load', error));
    // Q09-B reconfigurable hall and Q09-C airship module shelf on the same lot (owner 2026-12-03 / 12-04): loaded hidden; lotRuntime
    // shows the one a rotation run holds. Each runs its own loop from its arrival (src/swEventHalls.ts); their forecourts hang under them.
    for (const [name, label, url, prepare, keep, surroundings] of [
      [RECONFIG_HALL, 'Reconfigurable hall', new URL('../asset/models/q08b-reconfigurable-hall-2127/q08b-reconfigurable-hall-2127.glb', import.meta.url).href, reconfigHallMotion, reconfigMoving, q09bCourt],
      [AIRSHIP_SHELF, 'Airship module shelf', new URL('../asset/models/q08c-module-shelf-2127/q08c-module-shelf-2127.glb', import.meta.url).href, airshipShelfMotion, shelfMoving, q09cCourt],
    ] as const) {
      void odaibaReady.then(async ready => {
        if (!ready) return;
        const model = moveToLot(await addCityModel(scene, url, [changeSites.sw.x, 0, changeSites.sw.z], 0), 'q09');
        const motion = prepare(model), moving = keep(model);
        if (motion) swMotions.push({ model, motion, kind: name === RECONFIG_HALL ? 'reconfig' : 'shelf' });
        const ground = surroundings(model); // before the bake: Q09-C's shop is a copy of one of the shelf's rooms
        model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
        model.add(ground);
        model.visible = false;
        model.name = name;
        terraceLife(model, name); // living-city CU-1: residents on the reconfigurable hall's floor (the shelf has none listed)
      }).catch(error => console.error(`${label} could not load`, error));
    }
    // Q02-C fusion pulse plant on the south shore (owner 2026-12-04, in place of the rectenna farm in rotation runs): loaded hidden;
    // lotRuntime shows it when a run holds Q02-C. Its tube glows on a 3.6 s pulse cycle (src/fusionPlant.ts).
    const fusionUrl = new URL('../asset/models/q02c-fusion-pulse-2127/q02c-fusion-pulse-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const model = moveToLot(await addCityModel(scene, fusionUrl, [FUSION_PLANT.x, FUSION_PLANT.y, FUSION_PLANT.z], FUSION_PLANT.yaw), 'q02c');
      const motion = prepareFusionPlant(model);
      model.add(...bake(model, fusionBakes));
      model.add(fusionSurroundings());
      model.visible = false;
      model.name = FUSION_PLANT_ROOT;
      if (motion) fusionPlant = { model, motion };
    }).catch(error => console.error('Fusion plant could not load', error));
    const drawerHousingUrl = new URL('../asset/models/drawer-housing-2127/drawer-housing-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const model = await addCityModel(background.root, drawerHousingUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI);
      model.name = 'drawer-housing-2127';
      // Keep the glazing separately sortable and the two car drawers movable (src/rotationMotion.ts); batch the static opaque parts.
      const moving = movingMeshes('drawer-housing-2127', model);
      startRotationMotion('drawer-housing-2127', model);
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
      const foundation = new T.Mesh(new T.BoxGeometry(49, .36, 19.57), stone);
      foundation.position.set(0, -.18, -.865);
      foundation.receiveShadow = true;
      model.add(foundation, q03aForecourt());
    }).catch(error => console.error('Drawer housing could not load', error));
    // Q03-B engawa car housing on the same lot and facing (owner 2026-12-03): loaded hidden; lotRuntime shows it in place of the drawer
    // housing. Its two moving cars trade places on the loop road and the drive (src/engawaHousing.ts); its forecourt hangs under it.
    const engawaUrl = new URL('../asset/models/q03b-engawa-car-housing-2127/q03b-engawa-car-housing-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const model = await addCityModel(background.root, engawaUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI);
      const moving = new Set<T.Mesh>();
      for (const name of ENGAWA_MOVING) model.getObjectByName(name)?.traverse(o => { if (o instanceof T.Mesh) moving.add(o); });
      const motion = engawaMotion(model);
      if (motion) addRotationMotion(model, motion);
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
      model.add(engawaSurroundings(), q03bEngawa());
      model.visible = false;
      model.name = ENGAWA_HOUSING;
    }).catch(error => console.error('Engawa car housing could not load', error));
    // Q03-C glowing-eave garden housing on the same lot and facing (rex 2026-12-05): loaded hidden; lotRuntime shows it in place of the
    // drawer housing. One eave bay lights and a city car pod comes for the resident who called it (src/gardenEaveHousing.ts); its garden,
    // which folds the loop road's sides and back run under lawn, hangs under it.
    const gardenEaveUrl = new URL('../asset/models/q03c-garden-eave-housing-2127/q03c-garden-eave-housing-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      // Hidden as soon as it lands, so it never shows over the drawer housing while the car family is still loading.
      const [model, carFamily] = await Promise.all([addCityModel(background.root, gardenEaveUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI)
        .then(model => { model.visible = false; return model; }),
        new SiteAssetLoaderCache().load('car-family-2127').then(({ root }) => root, () => undefined)]);
      const motion = gardenEaveMotion(model, carFamily);
      if (motion) addRotationMotion(model, motion);
      const moving = new Set<T.Mesh>();
      for (const name of [...EAVE_MOVING, 'q03c-car-pod', 'q03c-caller']) model.getObjectByName(name)?.traverse(o => { if (o instanceof T.Mesh) moving.add(o); });
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
      model.add(gardenEaveSurroundings(), q03cPaths());
      model.visible = false;
      model.name = GARDEN_EAVE_HOUSING;
      terraceLife(model, GARDEN_EAVE_HOUSING); // living-city CU-1: residents on the eave terraces
    }).catch(error => console.error('Garden eave housing could not load', error));
    // Street trees round the Q08 lot and the Q07 forecourt (phase 3 surroundings, src/siteSurrounds.ts).
    void odaibaReady.then(ready => { if (ready) plantSiteSurrounds(scene); });
    // Q05 shared park surround (owner 2026-11-28, C-R2b): the ring walk, link walks and planting round the NE PARK plinth, the same for
    // the NE park and all three Q05 models, so it stays shown (never one of lotRuntime's fades).
    const parkSurroundUrl = new URL('../asset/models/q05-park-surround-2127/q05-park-surround-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const lot = LOTS['ne-park'];
      const model = await addCityModel(scene, parkSurroundUrl, [lot.x, 0, lot.z]);
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent), q05GateLawn());
      bakedPeople(model, PARK_SURROUND); // Studio residents on the ring walk and benches, where its block figures stood
      model.name = PARK_SURROUND;
    }).catch(error => console.error('Q05 park surround could not load', error));
    // Q05-A reverse air conditioner on the NE PARK lot: loaded hidden; lotRuntime shows it in place of the NE park in rotation runs.
    const reverseAcUrl = new URL('../asset/models/q05a-reverse-ac-2127/q05a-reverse-ac-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const lot = LOTS['ne-park'];
      const model = await addCityModel(scene, reverseAcUrl, [lot.x, 0, lot.z]);
      reverseAcMotion = prepareReverseAc(model);
      q05aGrove(model);
      // Keep the glass, the plume and the turning spiral separate and batch the static opaque parts; named once complete.
      model.add(...bake(model, reverseAcBakes));
      // The owner-picked surroundings (src/lotSurroundings.ts) hide and fade with the tower.
      addLotSurroundings(model, REVERSE_AC);
      bakedPeople(model, REVERSE_AC);
      model.name = REVERSE_AC;
    }).catch(error => console.error('Reverse air conditioner could not load', error));
    // Q05-B breathing giant leaf on the same lot, likewise loaded hidden for rotation runs.
    const breathingLeafUrl = new URL('../asset/models/q05b-breathing-leaf-2127/q05b-breathing-leaf-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const lot = LOTS['ne-park'];
      const model = await addCityModel(scene, breathingLeafUrl, [lot.x, 0, lot.z]);
      breathingLeafMotion = prepareBreathingLeaf(model);
      // Keep the mist and the glowing parts separate and batch the static opaque parts; named once complete.
      model.add(...bake(model, breathingLeafBakes));
      bakedPeople(model, BREATHING_LEAF);
      model.name = BREATHING_LEAF;
    }).catch(error => console.error('Breathing giant leaf could not load', error));
    // Q05-C snow-cloud fountain on the same lot, likewise loaded hidden for rotation runs.
    const snowCloudUrl = new URL('../asset/models/q05c-snow-cloud-2127/q05c-snow-cloud-2127.glb', import.meta.url).href;
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const lot = LOTS['ne-park'];
      const model = await addCityModel(scene, snowCloudUrl, [lot.x, 0, lot.z]);
      snowCloudMotion = prepareSnowCloud(model);
      const cushions = q05cBeds(model);
      // Keep the cloud, snow, haze, fog and glowing parts separate and batch the static opaque parts; named once complete.
      model.add(...bake(model, snowCloudBakes), cushions);
      bakedPeople(model, SNOW_CLOUD); // children in the snow, adults round them, people on the benches
      model.name = SNOW_CLOUD;
    }).catch(error => console.error('Snow-cloud fountain could not load', error));
  }
  // DEV `?showcase`: the unplaced Q10-A and Q11-C drafts on the west bay (src/devShowcase.ts), outside the rotation.
  let showcaseFrame:((now:number)=>void)|undefined,showcaseFly:(()=>boolean)|undefined;
  // `?showcase` and the `?rotation` モデルシーン · DEV panel: WASD / QE fly the camera (devShowcase showcaseKeys).
  if(showcaseCamera||localRotation)void import('./devShowcase').then(({showcaseKeys})=>{showcaseFly=showcaseKeys(camera,controls.target);});
  // DEV road-audit pins in the same fly camera (src/devPins.ts): P drops a pin at the view centre, Shift+P shows or hides them. Only with
  // `&pins` (or `&pinsAll`): rex 2026-12-10, the marked pins showed on the big screen, which runs `?rotation` too.
  let pinFrame:(()=>void)|undefined;
  if(import.meta.env.DEV&&(showcaseCamera||localRotation)&&(params.has('pins')||params.has('pinsAll')))void import('./devPins').then(({mountPins})=>{pinFrame=mountPins(scene,camera,renderer.domElement,params.has('pinsAll'));});
  if(import.meta.env.DEV&&!surveyUrl&&params.has('showcase'))void odaibaReady.then(async ready=>{
    if(!ready)return;
    const {startShowcase}=await import('./devShowcase');showcaseFrame=startShowcase(scene);
  });
  // DEV E3 city composition: a separate design comparison, never derived from environment Meter bands.
  let devFrame:((now:number,darkness:number)=>void)|undefined;
  if(import.meta.env.DEV&&energyReview)
    import('./devEnergy').then(({startEnergyReview})=>{devFrame=startEnergyReview(scene,params);});
  const cityChanges=surveyUrl||metersParam!==null||scaleLab||housing||shotPreview?createCityChangeManager(scene):null;
  if(import.meta.env.DEV&&housing)import('./devHousing').then(async({startHousingReview})=>{
    if(!await odaibaReady)return;
    devFrame=startHousingReview(scene,camera,controls,cityChanges!,params);
  });
  if(import.meta.env.DEV&&scaleLab)import('./devScaleLab').then(async({startScaleLab})=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    devFrame=startScaleLab(scene,camera,cityChanges!,()=>now,params);
  });
  // Civic/street reviews keep their own authored camera.
  const headlineCamera=(surveyUrl||metersParam!==null||shotPreview)&&!civicReview&&!streetReview?new HeadlineCamera(camera,controls):null;
  let devShot:{position:readonly [number,number,number];target:readonly [number,number,number];up?:readonly [number,number,number]}|null=null;
  if (q06Review) void q06Review.then(async review => {
    if (!review) return;
    const pose = review.module.q06Camera(review.option, params.get('q06View'));
    devShot = pose;
    controls.enabled = false;
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    if (!await odaibaReady) return;
    await review.module.mountQ06Review(scene, review.option, params);
    renderer.domElement.dataset.q06 = review.option;
  }).catch(error => {
    document.body.dataset.q06Error = String(error);
    throw error;
  });
  const cameraMotion=matchMedia('(prefers-reduced-motion: reduce)');
  // Venue screen (`?venue`, production): the host page (opening/, `?screen`) flies this camera into the HAL223 venue and back,
  // shows the venue through the Fuji window and hands the camera back with `cityRelease()` before a result or landmark plays.
  const venueHost=params.has('venue');
  let fujiBounds:{min:number[];max:number[]}|undefined;
  type GuestFigure=import('./guestFigure').GuestFigure;
  let guestFigure:GuestFigure|undefined,guestLoad:Promise<boolean>|undefined;
  let night2027:((dark:number)=>void)|undefined,exitGlass2027:((level:number)=>void)|undefined,movers2027:ReturnType<typeof import('./movers2027').createMovers2027>|undefined,timeJump:ReturnType<typeof createTimeJump>|undefined,waterMirror:ReturnType<typeof createWaterMirror>|undefined,rideTraffic:ReturnType<typeof createRideTraffic>|undefined,sites2027:Promise<unknown>|undefined,answerHolos:ReturnType<typeof createAnswerHolos>|undefined;
  if(import.meta.env.DEV||venueHost)Object.assign(window,{
    // Build these meshes in the city iframe's own renderer realm, only when the opening or venue screen asks for them.
    cityOpeningExterior:async ()=>{
      const {buildHoloExterior}=await import('../opening/holoExterior.ts');
      return buildHoloExterior(scene);
    },
    // The venue screen's fly-out effects (opening/flightFx.ts): planned by the host, drawn in this scene.
    cityOpeningFlightFx:async ()=>{
      const {buildFlightFx}=await import('../opening/flightFx.ts');
      return buildFlightFx(scene);
    },
    cityOpeningPortal:async (config:Parameters<typeof import('../opening/holoPortal.ts').buildHoloPortal>[2]&{solid?:boolean})=>{
      const {buildHoloPortal}=await import('../opening/holoPortal.ts');
      // `solid`: the look-back shows the venue model; its shadows stay off here to spare the city frame.
      const room=config.solid?await import('../opening/venueRoom.js').then(({loadVenueRoom})=>loadVenueRoom(renderer)):undefined;
      room?.traverse(o=>{if((o as T.Light).isLight)(o as T.Light).castShadow=false;});
      openingPortal=buildHoloPortal(scene,renderer,{...config,room});
      return openingPortal.setActive;
    },
    // `cityHour(h)`: the host holds the clock at hour h (the big screen's idle light, opening/idleOrbit.js); null resumes `?hour` or the day.
    cityHour:(h:number|null)=>{hold=h!==null&&h>=0&&h<24?h:heldHour>=0&&heldHour<24?heldHour:null;},
    // `cityGlint(k)`: the big screen's idle sun glint on the 2027 Fuji TV sphere, 0–1 (src/sphereGlint.ts, opening/idleOrbit.js glintOf).
    cityGlint:(k:number)=>{glintAmount=Number.isFinite(k)?Math.max(0,Math.min(1,k)):0;},
    // `cityTourBeats({Q02C: s, …})`: each tour stop arrives in s seconds (null: not on the tour); beat-locked mechanisms play their loop
    // on that clock (src/tourBeat.ts). Sent every tour frame by the big screen, so a seek or a 次へ keeps the loop on its shots.
    cityTourBeats:(arrivals:Record<string,number|null>)=>setTourBeats(Object.fromEntries(Object.entries(arrivals).map(([key,s])=>[key,s===null?null:now+s]))),
    // `cityPose([x,y,z],[tx,ty,tz])`: free review camera for poses that are not in SHOTS yet.
    // Optional `fov` (degrees) for shot reviews; `near` (metres) lets the DEV opening approach the window.
    // `up`: the venue screen's fly-out banks the camera.
    cityPose:(position:[number,number,number],target:[number,number,number],fov?:number,near=2,up?:[number,number,number])=>{
      if(camera.near!==near||(fov!==undefined&&camera.fov!==fov)){
        camera.near=near;
        if(fov!==undefined)camera.fov=fov;
        camera.updateProjectionMatrix();
      }
      // The venue screen's fly-out carries on into the result's first seconds over the running headline camera.
      if(!venueHost)headlineCamera?.cancel();
      // Showcase keeps the camera free: the pose is a starting point, not a pin.
      if(showcaseCamera){devShot=null;camera.position.set(...position);controls.target.set(...target);controls.enabled=true;controls.update();return;}
      devShot={position,target,up};controls.enabled=false;
    },
    // The host's flight is over: the city's own cameras (hero, results, landmarks) take over from here.
    // A fly-out hands over on the result's close-up, where the headline camera already is (opening holoResultFlight).
    cityRelease:()=>{if(!devShot)return;devShot=null;camera.up.set(0,1,0);camera.near=2;camera.fov=42;camera.updateProjectionMatrix();if(headlineCamera?.active)return;camera.position.set(...HERO_SETTLED_POSITION);controls.target.set(...HERO_TARGET);controls.enabled=true;controls.update();},
    // 2027→2127 sample (`/opening/?timejump`, pivot P1): `radius` metres of 2127 around Fuji, the rest the stand-in 2027 (src/timeJump.ts).
    // `grey` 0–1: the passing colour lift behind the wave front (the host's `nofilter` and the ending pass 0). Returns true: the city grades per pixel.
    cityTimeJump:(radius:number,grey=1)=>{if(!timeJump){const jump=timeJump=createTimeJump(scene);cutRoots=jump.partial;
      // The team's whole 2027 city is the 2027 side (src/odaiba2027.ts); if it fails to load, their four first sites join the stand-in instead.
      sites2027=import('./odaiba2027').then(async({loadCity2027,loadOdaiba2027,cutMasterplanOverlap})=>{const city=await loadCity2027();
        // The 2127 ground is still being built on with rays, which do not see a hidden layer: it goes to the 2127 side once it is done.
        await odaibaReady;if(city){const{createMovers2027}=await import('./movers2027');let transit: import('./traffic27').Transit | undefined;
        try { transit=await (await import('./transit27Host')).prepareTransit27(city.roots); }
        catch(error){console.warn('2027 transit fallback',error);}
        const movers=movers2027=createMovers2027(camera.position,transit);night2027=dark=>{city.night(dark);movers.night(dark);};exitGlass2027=city.window;jump.fullCity([...city.roots,...movers.roots]);return;}await Promise.all([cutMasterplanOverlap(scene).then(patches=>{for(const patch of patches)jump.add2027(patch);}),
        loadOdaiba2027().then(sites=>{for(const site of sites)jump.add2027(site.root,site.lot);})]);}).catch(error=>console.warn('timejump 2027 sites: not loaded.',error));}timeJump.set(radius,now);waveGrade.set(radius,grey);return true;},
    // The 2027 Fuji's glass across the HAL223 exit, 1 whole to 0 gone: the host fades it before the fly-out passes through it.
    cityExitGlass:(level:number)=>exitGlass2027?.(level),
    cityTimeJumpWarm:(on:boolean)=>timeJump?.warm(on),
    // Frame capture (opening/record.mjs, scripts/clip.mjs): pins the city clock (movers, birds, water, sky) to the capture's time, so a
    // stepped frame shows the same city as a direct jump to it and people walk at their real speed in the video; null frees it.
    cityClock:(t:number|null)=>{pinnedClock=t;if(t!==null)now=t;},
    cityTimeJumpMirror:(state:MirrorState)=>{waterMirror??=createWaterMirror(renderer,scene,water,camera);waterMirror.set(state);},
    // Part (d): the 4D ride's camera at ride time t, its train and airship posed to match (null hides them).
    cityTimeJumpRide:(t:number|null)=>{rideTraffic??=createRideTraffic(scene);rideTraffic.set(t);if(t!==null&&!cutRoots.includes(rideTraffic.root))cutRoots.push(rideTraffic.root);return t===null?null:ridePose(t);},
    // Settles once the ride's own models and the 2027 sites are in (or failed): the host then warms the ride's frames.
    cityTimeJumpRideReady:()=>{rideTraffic??=createRideTraffic(scene);return Promise.all([rideTraffic.ready,sites2027]);},
    cityTimeJumpPillars:(points:[number,number][],levels:number[],colors?:string[],heights?:number[])=>{timeJump??=createTimeJump(scene);timeJump.pillars(points,levels,colors,heights);},
    // The rings round the guest's lots as the wave crosses them and as their vote lights land (opening/landingMarks.js).
    cityTimeJumpRings:(points:[number,number][],list:({radius:number;opacity:number;color:string}|null)[])=>{timeJump??=createTimeJump(scene);timeJump.rings(points,list);},
    // 答一題，大屏即刻起一座樓 (rex 2026-12-10, src/answerHolo.ts): the guest's answers printed as holograms on their 2027 lots; returns where each stands.
    cityAnswerHolos:(items:AnswerHolo[])=>{timeJump??=createTimeJump(scene);const jump=timeJump;answerHolos??=createAnswerHolos(scene,list=>jump.holes(list));return answerHolos.set(items);},
    cityAnswerHoloSite:(id:string)=>{timeJump??=createTimeJump(scene);const jump=timeJump;answerHolos??=createAnswerHolos(scene,list=>jump.holes(list));return answerHolos.site(id)??null;},
    // Guest character (src/guestFigure.ts), an optional part: loaded once when the host asks, true when it is there; its failures only hide it.
    cityGuestLoad:()=>guestLoad??=import('./guestFigure').then(({createGuestFigure})=>createGuestFigure(scene)).then(figure=>{guestFigure=figure;return true;}).catch(error=>{console.warn('guest character: not loaded.',error);return false;}),
    cityGuest:(frame:Parameters<GuestFigure['set']>[0])=>{try{guestFigure?.set(frame);}catch(error){console.warn('guest character: hidden.',error);if(guestFigure)guestFigure.group.visible=false;guestFigure=undefined;}return !!guestFigure;},
    cityGuestLook:(look:Parameters<GuestFigure['setLook']>[0],style?:Parameters<GuestFigure['setStyle']>[0])=>{guestFigure?.setLook(look);if(style)guestFigure?.setStyle(style);},
    // The guest's four buildings as tour stops: close-up pose, option text and effect line (src/timeJumpTour.ts).
    cityTourStops:async (answers:Record<string,string>)=>{const [{tourStops},{ROTATION_SET}]=await Promise.all([import('./timeJumpTour'),import('./devRotation')]);return tourStops(ROTATION_SET,answers);},
    // The close-up the playing result flies to ({position,target}, world metres), or null: the fly-out comes down onto it.
    cityResultShot:()=>headlineCamera?.goal??null,
    // The playing result's lot [x, z] (world metres), or null; and Fuji's frame bounds, which the fly-out's arc must clear.
    cityResultSite:()=>journey?.site?[journey.site.x,journey.site.z]:null,
    cityFujiBounds:()=>{if(fujiBounds!==undefined)return fujiBounds;const fuji=scene.getObjectByName('fuji-civic-chassis');if(!fuji)return null;const box=new T.Box3().setFromObject(fuji);return fujiBounds={min:box.min.toArray(),max:box.max.toArray()};},
  });
  if(import.meta.env.DEV){
    import('./devShotFrame').then(({cityShotFrame})=>Object.assign(window,{cityShotFrame:(id:string)=>cityShotFrame(scene,camera,id)}));
    Object.assign(window,{cityRaycastTrees:raycastTrees,cityScene:scene,cityCamera:camera,cityRenderer:renderer,cityRaycaster:new T.Raycaster()}); // DEV inspection handles for resident-scene surveys, scripts/perfBaseline.mjs and scripts/ridePasses.mjs
    Object.assign(window,{cityShot:(id?:string)=>{
      if(id===undefined){const pose={position:camera.position.toArray(),target:controls.target.toArray()};console.log(pose);return pose;}
      if(!Object.hasOwn(SHOTS,id))throw new Error(`Unknown shot: ${id}`);
      headlineCamera?.cancel();devShot=SHOTS[id as ShotId];controls.enabled=false;
    },
    // `cityElevatorNear(true)` / `?elevatorNear`: the R1 mid-distance elevator model instead of the far R6 silhouette.
    cityElevatorNear:(on:boolean)=>elevatorNear.setActive(on)});
    if(params.has('elevatorNear'))elevatorNear.setActive(true);
    // Surroundings calibration (DEV, owner 2026-12-03): `&calib=q04a:v2` with `?rotation&jump=`; src/devSurroundings.ts.
    if(params.has('calib'))import('./devSurroundings').then(({startSurroundingsCalibration})=>startSurroundingsCalibration(scene,params.get('calib')!,Number(params.get('calibLift'))||0));
    const shot=params.get('shot');
    if(shot==='energy:aoi') {
      const energy=cityChanges?.energy;
      if(!surveyUrl&&energy)Promise.all([import('./devAoi'),import('three/addons/postprocessing/BokehPass.js')]).then(async([{startAoi},{BokehPass}])=>{
        // DEV-only depth of field for the beat's medium and close shots (resident-cinematic rule 9), before bloom; devAoi switches it per shot. `aoiNoDof` leaves it out.
        const lens=params.has('aoiNoDof')?undefined:new BokehPass(scene,camera,{});
        if(lens){lens.enabled=false;composer.insertPass(lens,composer.passes.indexOf(bloom));}
        const review=await startAoi(energy,camera,controls,params,lens);
        devFrame=review.frame;
      });
    }
    // `?meters=nw:2&shot=nw:resident`: human-scale 湊 prototype (src/devMinato.ts); its pose is not in SHOTS, which stay the production close-ups.
    // `&kiosk=x,z&cam=px,py,pz,tx,ty,tz` (kiosk stage position, camera relative to the kiosk in metres) override the default kiosk for pose surveys.
    else if(shot==='nw:resident')import('./devMinato').then(({startMinato,residentPose,KIOSK})=>{
      const kp=params.get('kiosk')?.split(',').map(Number),cp=params.get('cam')?.split(',').map(Number);
      const override={kiosk:kp?[kp[0],kp[1]] as [number,number]:undefined,cam:cp?{position:cp.slice(0,3),target:cp.slice(3,6)}:undefined};
      const pose=residentPose(override.kiosk??KIOSK,override.cam),at=new T.Vector3(...pose.position);
      const setPose=(p:number[],t:number[])=>(window as unknown as {cityPose:(p:number[],t:number[])=>void}).cityPose(p,t);
      setPose(pose.position,pose.target);devFrame=startMinato(scene,camera,at,setPose,override);
    });
    // `?meters=sw:mixed&shot=free&pose=px,py,pz,tx,ty,tz&fov=52`: free review camera in world metres, for resident-scene surveys (`npm run capture` cannot call `cityPose`).
    else if(shot==='free'){const c=params.get('pose')?.split(',').map(Number);if(c?.length===6&&c.every(Number.isFinite))(window as unknown as {cityPose:(p:number[],t:number[],f?:number)=>void}).cityPose(c.slice(0,3),c.slice(3),params.has('fov')?Number(params.get('fov')):undefined);}
    else if(shot!==null)(window as unknown as {cityShot:(id:string)=>void}).cityShot(shot);
  }
  // Applied after the first frame, so `now` already holds the clock (or a held `reviewTime`) rather than its initial 0.
  if(import.meta.env.DEV && (metersParam!==null||shotPreview))import('./devMeters').then(async({devLayout})=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await cityChanges!.energy?.farmReady;
    const orbital=params.get('orbital');
    const first=devLayout(metersParam??'',orbital);holo.setTiers(first.tiers);
    cityChanges!.applyExhibitionLayout(first,'city-state-snapshot',now);
    const playMeters=(meters:string,at:number,orbitalVotes=orbital)=>{
      devShot=null;
      const reduced=cameraMotion.matches,layout=devLayout(meters,orbitalVotes);holo.setTiers(layout.tiers);
      const changes=cityChanges!.applyExhibitionLayout(layout,reduced?'city-state-snapshot':'city-state-updated',reduced?at:at+(headlineCamera?shotTimeline().change:ARRIVAL_SECONDS),undefined,at);
      if(reduced)headlineCamera?.cancel();else headlineCamera?.play(changes,at);
      return changes;
    };
    Object.assign(window,{cityMeters:(meters:string)=>playMeters(meters,now)});
    // `&metersTo=se:high&metersAge=8.3`: seconds since the live result; held `reviewTime` previews the settled headline shot.
    const to=params.get('metersTo');
    const orbitalTo=params.get('orbitalTo');
    if(to!==null||orbitalTo!==null)playMeters(to??metersParam??'',now-Number(params.get('metersAge')??1),orbitalTo??orbital);
  });
  const attractPreview=import.meta.env.DEV&&!surveyUrl&&params.has('attract')&&params.get('attract')!=='0';
  const journey=surveyUrl||attractPreview?new VoteJourney(scene,camera):null;
  // Rotation runs: Q02's three lots, the drawer housing (Q03), the reverse air conditioner (Q05), the pod tower (Q07) and SW (Q09) show the run's options (src/lotRuntime.ts); version4 runs never engage it.
  let newLotsStarted = false;
  const lots=surveyUrl&&cityChanges?new LotRuntime(scene,cityChanges.energy,bayFlowerShown(location.search,import.meta.env.DEV),cityChanges.commonsPlaza,cityChanges.sharingDistrict):null;
  // Interim (owner 2026-11-20): an option without a model yet is shown as a hologram on one concept lot (src/conceptHologram.ts).
  const concept=surveyUrl&&headlineCamera?new ConceptHologram(scene,SHOTS['concept:lot'].position):null;
  // DEV `?survey=…&residentDemo`: a live NW +1 headline visits 湊 after the building change (src/devResidentDemo.ts); everything else keeps the normal timeline.
  let residentDemo:{start:(changeEnd:number,to:'low'|'mixed'|'high',previous:'low'|'mixed'|'high')=>void;cancel:()=>void}|null=null,nwBand:'low'|'mixed'|'high'='mixed';
  if(import.meta.env.DEV&&surveyUrl&&headlineCamera&&params.has('residentDemo'))import('./devResidentDemo').then(({startResidentDemo})=>{const demo=startResidentDemo(scene,camera,controls);residentDemo=demo;devFrame=now=>demo.frame(now,headlineCamera.active);});
  // DEV 源 at the Q05-A tower (src/devGen.ts): `residentDemo` also plays his beat after a live Q05-A headline (vote pipeline or `?rotation`); `?rotation&genTime=t` holds his set,
  // `?rotation&genBeat` runs the beat on its own clock for reels (`__residentSeek`).
  let genDemo:{start:(changeEnd:number)=>void;cancel:()=>void}|null=null,genFrame:((now:number,dark:number)=>void)|undefined;
  // `?rotation&genDemo=6` replays it without the vote pipeline: that many seconds after load the panel plays Q05-A (a swap, or a visit when A stands).
  if(import.meta.env.DEV&&surveyUrl&&headlineCamera&&(params.has('residentDemo')||localRotation&&params.has('genDemo')))import('./devGen').then(({startGenDemo})=>{const demo=startGenDemo(scene,camera,controls,renderer);genDemo=demo;genFrame=(now,dark)=>demo.frame(now,dark,headlineCamera.active);
    if(localRotation&&params.has('genDemo'))setTimeout(()=>(window as unknown as {cityRotation?:(q:string,o:string)=>void}).cityRotation?.('Q05','A'),1000*(Number(params.get('genDemo'))||6));});
  else if(import.meta.env.DEV&&localRotation&&params.has('genTime'))import('./devGen').then(({startGenReview})=>{genFrame=startGenReview(scene,params,camera,renderer);});
  else if(import.meta.env.DEV&&localRotation&&params.has('genBeat'))import('./devGen').then(({startGenBeatReel})=>{genFrame=startGenBeatReel(scene,camera,controls,renderer);});
  // DEV `?rotation&itsuki`: a live Q05-B leaf result visits 樹 (Itsuki) after the building change (src/devItsuki.ts, itsukiTimeline.ts); `cityItsukiSeek(t,night)` holds a frame.
  let itsuki:{start:(at:number,dark:boolean)=>void;cancel:()=>void;seek:(t:number|null,dark:boolean,now:number)=>void}|null=null,itsukiDark=0;
  // A live energy headline narrates one compressed storage cycle during the close-up hold.
  const narration=surveyUrl&&headlineCamera?new EnergyNarration(()=>cityChanges?.energy):null;
  // 暮らしの声 #N over the close-up site; it lives only while the headline camera does, so every cancel path hides it.
  const voiceLabel=surveyUrl&&headlineCamera?new VoiceLabel():null;
  if(import.meta.env.DEV&&surveyUrl&&headlineCamera&&params.has('itsuki'))import('./devItsuki').then(({startItsuki})=>{const beat=startItsuki(scene,camera,controls,params,{cancelHeadline:()=>{headlineCamera.cancel();narration?.cancel();},returnHome:()=>headlineCamera.returnHome(now),hideLabel:()=>voiceLabel?.hide()});itsuki=beat;devFrame=(t,dark)=>{itsukiDark=dark;beat.frame(t,dark);};Object.assign(window,{cityItsukiSeek:(t:number|null,night?:boolean)=>beat.seek(t,night??itsukiDark>.5,now)});});
  // DEV `?rotation&shino`: a live Q05-C snow-cloud result visits 志乃 (Shino) after the building change (src/devShino.ts, shinoTimeline.ts); `cityShinoSeek(t,night)` holds a frame.
  let shino:{start:(at:number,dark:boolean)=>void;cancel:()=>void;seek:(t:number|null,dark:boolean,now:number)=>void}|null=null,shinoFrame:((now:number,dark:number)=>void)|undefined,shinoDark=0;
  if(import.meta.env.DEV&&surveyUrl&&headlineCamera&&params.has('shino'))import('./devShino').then(({startShino})=>{const beat=startShino(scene,camera,controls,renderer,params,{cancelHeadline:()=>{headlineCamera.cancel();narration?.cancel();},returnHome:()=>headlineCamera.returnHome(now),hideLabel:()=>voiceLabel?.hide()});shino=beat;shinoFrame=(t,dark)=>{shinoDark=dark;beat.frame(t,dark);};Object.assign(window,{cityShinoSeek:(t:number|null,night?:boolean)=>beat.seek(t,night??shinoDark>.5,now)});});
  // A guest's look at the Sky Ring or the space elevator (iPad, after their result) takes the camera from wherever it is; any city event takes it back.
  // The elevator look swaps in the near LOD and hides the ambient sky-corridor trails, one of which crosses E1 edge-on behind the station.
  const skyTrails=scene.getObjectByName('regional-air-trails');
  const explore=headlineCamera?new GuestExplore(camera,controls,ring,on=>{elevatorNear.setActive(on);if(skyTrails)skyTrails.visible=!on;}):null;
  const startExplore=(look:ExploreLook,at=now)=>{
    const position=camera.position.clone(),target=controls.target.clone();
    headlineCamera!.cancel();narration?.cancel();devShot=null;camera.position.copy(position);controls.target.copy(target);explore!.play(look,at);
  };
  if(import.meta.env.DEV&&explore){
    // `cityExplore(ordinal, target?)` / `cityExplore(null)`; `&explore=<ordinal>&exploreAt=<s>&exploreTarget=space-elevator` starts a look that many seconds ago (held `reviewTime` freezes it).
    const exploreTarget=(t:unknown):ExploreLook['target']=>t==='space-elevator'?t:'sky-ring';
    Object.assign(window,{cityExplore:(ordinal:number|null,target?:string)=>ordinal===null?explore.back(now):startExplore({target:exploreTarget(target),ordinal})});
    if(params.has('explore'))requestAnimationFrame(()=>requestAnimationFrame(()=>{explore.voices=ring.litVoices();startExplore({target:exploreTarget(params.get('exploreTarget')),ordinal:Number(params.get('explore'))||1},now-Number(params.get('exploreAt')??0));}));
  }
  // Idle attract loop (owner 2026-11-20): exhibition screens only; DEV `?meters=&attract&attractIdle=5` previews it without the server, `?attract=0` turns it off.
  const attractOn=!!headlineCamera&&params.get('attract')!=='0'&&((!!surveyUrl&&!localRotation)||(import.meta.env.DEV&&params.has('attract')));
  const attractIdle=import.meta.env.DEV&&params.has('attractIdle')?Number(params.get('attractIdle')):IDLE_SECONDS;
  const voicesReplay=attractOn?new VoicesReplay(journey):null;
  const attract=attractOn?new AttractLoop(camera,controls,attractCta(),Number.isFinite(attractIdle)?attractIdle:IDLE_SECONDS,0,voicesReplay):null;
  // DEV `&attractVoices=40`: a seeded run of that many guests for previewing 声の灯 without the server.
  if(attractPreview&&voicesReplay&&params.has('attractVoices'))import('./voicesReplay').then(({demoVoices})=>{const history=demoVoices(Number(params.get('attractVoices'))||40);journey!.setLanterns(history);voicesReplay.setHistory(history,history.length);});
  let voices=surveyUrl?0:STANDALONE_VOICES;
  if(attract){const wake=()=>attract.wake(now);renderer.domElement.addEventListener('pointerdown',wake);renderer.domElement.addEventListener('wheel',wake,{passive:true});addEventListener('keydown',wake);}
  if(surveyUrl)startSurveyAtmosphere(surveyUrl,(kind,view,displayMs)=>{
    attract?.wake(now);if((!localRotation||newLotsStarted)&&!venueHost)devShot=null;residentDemo?.cancel();genDemo?.cancel();itsuki?.cancel();shino?.cancel();explore?.interrupt();if(explore&&isExhibitionView(view))explore.voices=view.guestCount;
    if(isExhibitionView(view)){
      voices=view.guestCount;voicesReplay?.setHistory(view.recentProposals,view.guestCount);
      // Rotation runs render the server layout too: its Meter tiers stay frozen at 0, the AUTO HUB included (Q01 has no model yet).
      const layout=view.layout,prevNw=nwBand;nwBand=layout.bands.nw;
      // Cancel any legacy score blend while preserving its current rendered atmosphere.
      world.blendTo(world.state,now);ring.setVoices(view.guestCount);holo.setVoices(view.guestCount);holo.setTiers(layout.tiers);
      if (view.rotation && !newLotsStarted) {
        newLotsStarted = true;
        void loadRotationLotModels(scene, view.rotation.shown);
      }
      const latest=view.latestProposal;
      // Vote journey: a live result's four votes fly to the sites first; the city transition and pulses start after the close-up settles,
      // while the carrier evidence for the resident card is computed now. Snapshots, resets, Undo and reduced motion stay immediate.
      if(kind==='city-state-updated'&&latest&&!cameraMotion.matches&&displayMs>=DISPLAY_MS-100){
        const changeAt=now+(headlineCamera?shotTimeline(displayMs).change:ARRIVAL_SECONDS);
        lots?.setQ02(view.rotation?.shown.Q02,changeAt,false);lots?.setQ03(view.rotation?.shown.Q03,changeAt,false);lots?.setQ05(view.rotation?.shown.Q05,changeAt,false);lots?.setQ06(view.rotation?.shown.Q07,changeAt,false);lots?.setQ08(view.rotation?.shown.Q09,changeAt,false);
        lots?.setNewLots(view.rotation?.shown, changeAt, false);
        const changes=cityChanges!.applyExhibitionLayout(layout,kind,changeAt,view.slotSeeds,now,latest.votes);
        // Rotation runs fly one big orb to the outcome question's site and fade the other three answers (src/voteJourney.ts playRotation).
        // Venue screen fly-out in progress (the host holds the camera): its own lights fly in, the city's orbs land with them.
        if(view.rotation)journey!.playRotation(latest,now,venueHost&&devShot?{landAt:now+LIGHT_LAND_MS/1000}:undefined);
        else journey!.play(latest.votes,latest.ordinal,now,changes[0]?.headline&&changes[0].district&&!changes[0].focalOnly?changes[0]:undefined);
        // DEV demo: the headline shot is held BEAT_SECONDS longer after the building change, so 湊's visit fits before the return to hero.
        const visit=residentDemo&&changes[0]?.socketId==='nw'&&['nw:focal','nw:focal-low'].includes(headlineShot(changes[0])??'');
        // Q02, Q03, Q05, Q07 and Q09 swaps have no Meter carrier: the camera flies to the lot of the model it shows (src/rotationLayout.ts Q02_SHOTS, q03Shot, q05Shot, q07Shot, q09Shot).
        // Plan 3.4: when nothing visible changed, it visits a site already showing the guest's answer (rotationVisit) instead.
        // Interim (owner 2026-11-20): nothing new and nothing to visit flies to the concept lot, whose hologram names the guest's option (conceptVisit).
        const q02=q02Swap(latest),q03=q03Swap(latest),q05=q05Swap(latest),q07=q07Swap(latest),q09=q09Swap(latest),seen=rotationVisit(latest),idea=conceptVisit(latest);
        // DEV demo: a Q05-A headline (the tower arrives, or a visit to it) holds GEN_BEAT longer after the building change, for 源's visit.
        const genVisit=!!genDemo&&(seen?seen.shot==='q05:tower':!idea&&!q02&&!q03&&q05?.to==='A'&&q05Shot(q05)==='q05:tower'),showMs=genVisit?(shotTimeline(displayMs).changeEnd+GEN_BEAT)*1000:displayMs;
        if(idea&&headlineCamera)concept?.show(idea.label,changeAt,now+displayMs/1000);else concept?.hide();
        const newLot = newLotSwap(latest);
        const shot=(seen?headlineCamera?.playShot(seen.shot,now,showMs):idea?headlineCamera?.playShot(idea.shot,now,displayMs):newLot?headlineCamera?.playShot(newLot.shot,now,displayMs):q02?headlineCamera?.playShot(Q02_SHOTS[q02.to],now,displayMs):q03?headlineCamera?.playShot(q03Shot(q03),now,displayMs):q05?headlineCamera?.playShot(q05Shot(q05),now,showMs):q07?headlineCamera?.playShot(q07Shot(q07),now,displayMs):q09?headlineCamera?.playShot(q09Shot(q09),now,displayMs):headlineCamera?.play(changes,now,visit?(shotTimeline(displayMs).changeEnd+BEAT_SECONDS)*1000:displayMs))??null;
        narration?.play(shot,changes[0],now,displayMs);
        // A rotation result's tag carries the guest's option from the fly-in on, so the choice is named before the change plays.
        if(shot&&voiceLabel){const t=shotTimeline(displayMs),pick=featuredAnswer(latest);voiceLabel.show(pick?`${residentIdentity(latest)} ｜ ${pick.label}`:residentIdentity(latest),SHOTS[shot].labelTarget??SHOTS[shot].target,now+(pick?t.flyIn:t.hold),now+(visit||genVisit?t.changeEnd:t.flyOut));}
        if(visit&&(shot==='nw:focal'||shot==='nw:focal-low'))residentDemo!.start(now+shotTimeline(displayMs).changeEnd,layout.bands.nw,prevNw);
        if(genVisit&&shot==='q05:tower')genDemo!.start(now+shotTimeline(displayMs).changeEnd);
        if(itsuki&&q05&&shot==='q05:leaf'&&q05.to==='B')itsuki.start(now+shotTimeline(displayMs).changeEnd,itsukiDark>.5);
        if(shino&&q05&&shot==='q05:cloud'&&q05.to==='C')shino.start(now+shotTimeline(displayMs).changeEnd,shinoDark>.5);
        return changes;
      }
      headlineCamera?.returnHome(now);narration?.cancel();concept?.hide();
      if(view.rotation)journey!.setRotationLanterns(view.recentProposals);else journey!.setLanterns(view.recentProposals);
      lots?.setQ02(view.rotation?.shown.Q02,now,true);lots?.setQ03(view.rotation?.shown.Q03,now,true);lots?.setQ05(view.rotation?.shown.Q05,now,true);lots?.setQ06(view.rotation?.shown.Q07,now,true);lots?.setQ08(view.rotation?.shown.Q09,now,true);
      lots?.setNewLots(view.rotation?.shown, now, true);
      return cityChanges!.applyExhibitionLayout(layout,kind==='city-state-updated'?'city-state-snapshot':kind,now,view.slotSeeds);
    }
    headlineCamera?.returnHome(now);narration?.cancel();concept?.hide();journey!.cancel();lots?.setQ02(undefined,now,true);lots?.setQ03(undefined,now,true);lots?.setQ05(undefined,now,true);lots?.setQ06(undefined,now,true);lots?.setQ08(undefined,now,true);
    lots?.setNewLots(undefined, now, true);
    world.blendTo(scoresToWorldState(view.scores),now);
    if(kind==='city-state-updated')cityChanges!.applyIncrementalUpdate(view,now);
    else cityChanges!.restoreFromSnapshot(view,now);
  }, mode => { displayMode = mode; }, look => { if(!explore)return; if(look)startExplore(look); else explore.back(now); },
    localRotation?(_url,onView,onStatus)=>{void import('./devRotationPanel').then(({mountRotationPanel})=>mountRotationPanel(onView,onStatus,(window as unknown as {cityShot:(id:string)=>void}).cityShot,!params.has('nopanel')));}:undefined);
  // Day tints per mood, then dusk and night colours laid over them by the clock.
  const dayBase=new T.Color('#d3dde0'),dayPulse=new T.Color('#accbdc'),dayStill=new T.Color('#e0e6dc');
  const topBase=new T.Color('#6e9cc6'),topPulse=new T.Color('#6a8db0'),topStill=new T.Color('#a9bcc4');
  const duskHorizon=new T.Color('#f6b58a'),duskTop=new T.Color('#7a86ad'),nightHorizon=new T.Color('#2a3354'),nightTop=new T.Color('#070d1c');
  const sunLow=new T.Color('#ffae78'),sunHigh=new T.Color('#ffe7c4'),moon=new T.Color('#7d9be0'),ambientDay=new T.Color('#e3ebee'),ambientPulse=new T.Color('#a7c9ed'),ambientNight=new T.Color('#9fb4d0'),ambientLate=new T.Color('#f4dcc0'),white=new T.Color('#ffffff'),cloudGold=new T.Color('#ffcf98'),seaHaze=new T.Color('#a9c4d6'),horizonCream=new T.Color('#f7ead8'),sunBloom=new T.Color('#ffe2b0'),sunDirection=new T.Vector3();
  const groundDay=new T.Color('#8a8274'),groundNight=new T.Color('#7b8ca4'); // P7: the warm ground bounce turned the night greenery olive-teal
  const start=performance.now();
  const redrawShadow=shadowScheduler(quality.shadowHz);
  // DEV comparison only. Reuse the real bench matrices after the city actors update.
  let residentReview:((dt:number)=>void)|undefined, reviewLast=0;
  if(import.meta.env.DEV&&!surveyUrl&&params.has('residentLab')){
    void import('../resident-studio/waterfront.js').then(({waterfront})=>{
      controls.enabled=false;
      residentReview=waterfront(scene,camera,sun,ambient,true).frame;
    });
  }
  let frames=0,measureStart=start;
  renderer.setAnimationLoop(()=>{
    now=pinnedClock??(Number.isFinite(reviewTime)&&reviewTime>=0 ? reviewTime : (performance.now()-start)/1000);
    const hour=hold??displayHour(displayMode,now),height=sunHeight(hour),day=daylight(hour),dark=1-day,glow=1-T.MathUtils.smoothstep(Math.abs(height),0,1),nightSky=T.MathUtils.smoothstep(dark,.35,1);
    if(surveyUrl)world.update(now);
    const s=withNight(surveyUrl?world.state:moodAt(hour),dark);
    const pulse=T.MathUtils.clamp((s.neon-.25)/.7,0,1)*day,still=T.MathUtils.clamp((s.warmth-.55)/.3,0,1);
    (scene.background as T.Color).copy(dayBase).lerp(dayPulse,pulse).lerp(dayStill,still).lerp(duskHorizon,glow*.85).lerp(nightHorizon,nightSky);
    // Aerial perspective (hero atmosphere): the district stays readable, the far bay and shores fall into a cool haze that hugs the water.
    (scene.fog as T.FogExp2).color.copy(scene.background as T.Color).lerp(seaHaze,day*.6);(scene.fog as T.FogExp2).density=.0004+s.haze*.0001;grade.uniforms.amount.value=.35+.65*day;
    sky.material.uniforms.day.value=day;sky.material.uniforms.tint.value.copy(white).lerp(cloudGold,glow*.45);
    sky.position.copy(camera.position);sky.material.uniforms.horizon.value.copy(scene.background as T.Color).lerp(horizonCream,day*.6);sky.material.uniforms.top.value.copy(topBase).lerp(topPulse,pulse).lerp(topStill,still).lerp(duskTop,glow*.5).lerp(nightTop,nightSky);
    // The sun arcs east to west; below the horizon the same light becomes a dim moon from the opposite side, so shadows never stop.
    const arc=Math.PI*(hour-6)/12,up=height>0?1:-1;
    // The arc runs south of the island (+Z), so late-afternoon light rakes across the waterfront toward the hero pose and glints on the bay.
    sun.position.set(840*Math.cos(arc)*up,480*Math.abs(height)+48,760);
    sky.material.uniforms.sunDir.value.copy(sunDirection.copy(sun.position).normalize());sphereGlint.update(camera.position,sunDirection,glintAmount*day);sky.material.uniforms.sunGlow.value.copy(sunBloom).multiplyScalar(day*T.MathUtils.smoothstep(height,-.05,.1));
    sun.color.copy(sunLow).lerp(sunHigh,T.MathUtils.smoothstep(height,.25,1)).lerp(moon,dark);
    sun.intensity=(3.15+pulse*.2+still*.05+glow*.5)*T.MathUtils.smoothstep(height,-.02,.2)+.55*T.MathUtils.smoothstep(-height,.02,.25);
    const light=nightLighting(dark);
    ambient.intensity=(.6+pulse*.15+still*.15)*(1-glow*.18*day)*light.ambient;
    ambient.color.copy(ambientDay).lerp(ambientPulse,pulse).lerp(ambientLate,glow*.6).lerp(ambientNight,dark);ambient.groundColor.copy(groundDay).lerp(groundNight,nightSky);
    scene.environmentIntensity=light.environment;renderer.toneMappingExposure=light.exposure*(1+.16*day);
    waterLights.night.value=nightSky;sky.material.uniforms.night.value=nightSky;bridgeLights.value=nightSky;night2027?.(dark);
    bloom.strength=light.bloom+pulse*.04;vignette.uniforms.offset.value=light.vignette;
    // A rotation-panel fly step frees a pinned close-up (`&shot=`, 即時) or a playing headline camera.
    // The orbit floor drops to the close-up's distance, or OrbitControls would snap the camera back out to the hero minimum.
    if(showcaseFly?.()&&localRotation){if(devShot){devShot=null;controls.enabled=true;}if(headlineCamera?.active)headlineCamera.cancel();controls.minDistance=Math.min(controls.minDistance,camera.position.distanceTo(controls.target));}
    controls.update();if(!ringReview&&!showcaseCamera){panBack.copy(controls.target).clamp(districtMin,districtMax).sub(controls.target);controls.target.add(panBack);camera.position.add(panBack);}
    if(headlineCamera?.active&&cameraMotion.matches)headlineCamera.cancel();else headlineCamera?.update(now);
    narration?.update(now,cameraMotion.matches);explore?.update(now,cameraMotion.matches);
    attract?.update(now,!!headlineCamera?.active||!!explore?.active||devShot!==null,cameraMotion.matches,voices);
    if(headlineCamera?.active)voiceLabel?.update(camera,now);else voiceLabel?.hide();
    if((import.meta.env.DEV||venueHost)&&devShot){camera.position.set(...devShot.position);controls.target.set(...devShot.target);camera.up.set(...(devShot.up??[0,1,0]));camera.lookAt(controls.target);}
    cityChanges?.update(now,dark);lots?.update(now,cameraMotion.matches);updateRotationMotion(now,cameraMotion.matches);if(lots){const hall=lots.hallState();calendarHallMotion?.(now,{level:hall.level,openAt:beatStart('Q09A',hall.openAt)},cameraMotion.matches);}if(fusionPlant?.model.visible)fusionPlant.motion(now,cameraMotion.matches);if(lots&&!cameraMotion.matches)for(const sw of swMotions)if(sw.model.visible)sw.motion(now,beatStart(sw.kind==='reconfig'?'Q09B':'Q09C',lots.q09Arrival(sw.kind).openAt));if(!cameraMotion.matches){reverseAcMotion?.(now);breathingLeafMotion?.(now);snowCloudMotion?.(now,dark);showcaseFrame?.(now);}concept?.update(now);journey?.update(now,dark);devFrame?.(now,dark);genFrame?.(now,dark);shinoFrame?.(now,dark);elevatorNear.update(now,dark);ring.update(dark);holo.update(now,dark);updateFuji?.(now,cameraMotion.matches,dark);rig.update(s,now,dark,cityChanges?.automationLevel,hour);updateOdaiba(dark,now,cameraMotion.matches);updateFloaters(now,dark);updateHoverBeds(now);updateOverlay(hour,dark>.5);renderer.info.reset();
    if(import.meta.env.DEV&&residentReview){
      residentReview(Math.max(0,now-reviewLast));reviewLast=now;
      sky.position.copy(camera.position);
    }
    // Use this frame’s final exhibition pose for crowd visibility and detail, including on a seek.
    movers2027?.update(now,camera,cutUniforms.tjRadius.value);
    if(import.meta.env.DEV||venueHost)openingPortal?.render(camera);
    // Wall-clock rate, so held review times still redraw shadows as models load and Meter sites change.
    if(quality.shadows&&redrawShadow(performance.now(),hour,height)){if(quality.shadowMinRadius)dropSmallShadowCasters(scene,quality.shadowMinRadius);renderer.shadowMap.needsUpdate=true;}
    composer.render();pinFrame?.();
    if(++frames===120){if(odaibaLoaded&&groundRepaints<2){groundRepaints++;paveUnderStructures(scene);}renderer.domElement.dataset.hour=hour.toFixed(2);renderer.domElement.dataset.displayMode=displayMode;renderer.domElement.dataset.time=now.toFixed(2);renderer.domElement.dataset.fps=(120000/(performance.now()-measureStart)).toFixed(1);renderer.domElement.dataset.drawCalls=String(renderer.info.render.calls);renderer.domElement.dataset.triangles=String(renderer.info.render.triangles);renderer.domElement.dataset.geometries=String(renderer.info.memory.geometries);renderer.domElement.dataset.textures=String(renderer.info.memory.textures);if(cityChanges)renderer.domElement.dataset.siteAssets=JSON.stringify(cityChanges.getDiagnostics());if(cityChanges?.energy)renderer.domElement.dataset.energy=JSON.stringify(cityChanges.energy.getDiagnostics());if(lots)renderer.domElement.dataset.lots=JSON.stringify(lots.getDiagnostics());if(concept)renderer.domElement.dataset.concept=JSON.stringify(concept.diagnostics);frames=0;measureStart=performance.now();}
  });
  window.addEventListener('resize',()=>{
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
  });
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);const message=document.createElement('p');message.className='error';message.textContent='The graphics context was lost. Reload to return to the city.';document.body.appendChild(message);});
} catch(error) {
  const message=document.createElement('p');message.className='error';message.textContent='The city could not load. Reload to try again. '+(error instanceof Error ? error.message : String(error));document.body.appendChild(message);console.error(error);
}
