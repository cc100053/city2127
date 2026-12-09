import * as T from 'three';
import { plazaDeck, updatePlaza } from './plazaDeck.ts';
import { HOLOGRAMS } from './layout.ts';
import { addCityModel } from './modelAssets';
import { hydroTerrace } from './hydroTerrace.ts';
import { bayFlower, cutUnderPlatform } from './bayFlower.ts';
import { placeOdaibaModel } from './odaibaPlacement';
import layout from './odaiba-layout.json';
import { civicCore, loadCivicFacade, updateCivic } from './civicCore';
import { floaters } from './floaters';
import { bodyFootprints, carveContext, inRect, loadMegastructures, updateMegastructures } from './megastructures';
import { publishOccupants, publishRoofWalks } from './occupants';
import trees from '../asset/models/odaiba-masterplan/tree_instances.json';
import { facadeClimate, publishRoofGardens, towerGlow, towerNight } from './districtMeters';
import { plantBackdropGrove, plantCanopy, plantLandscapeCanopy, plantRoofCanopy } from './coastalCanopy';
import { contextFacades } from './contextFacades';
import { bake } from './cityRig';
import { bayGarden } from './bayGarden.ts';
import { shoreBank, shoreDistance, trimShore } from './shoreBank.ts';
import { AUTHORED_LOTS, CONCEPT_LOT, changeSites, DISTRICT, inDistrict, inWestPilot, inMovedLandLot, inPodTowerFrontage, inQ01Quay, LOTS, Q01_QUAY, PLAZA, POD_TOWER, promenades, SEAWARD_GLSL, URBAN_FILL } from './layout';
import { HERO_CLEAR, inHeroClear } from './megaFootprints';
import { shadeBowGuideway } from './hullPortal.ts';
import { fillWorld, type FillCell } from './urbanFill';
import { bayContext, recedeBeyondDistrict } from './bayContext';
import { inWater, publishDoorways, publishEntrances, routes, waterGLSL } from './mobility';
import { onBackdropRun, onFormerStreet, repairRoads } from './roadRepair';
import { streetNetwork, updateStreetKit, WEST_HOMES_ACCESS, westHomesGroveClearance } from './streetKit';
import { q06BackdropClearance } from './q06ShoreSite.ts';
import { authoredPoint } from './lotPlacement.ts';
import { backdropFabric, buildUrbanFill, planUrbanFill } from './urbanFill';
import { buildBlockUses, groundRaster, planBlockUses, pocketParkPaved, type SpareBlock, type UsedBlock } from './blockUses.ts';
import { builtRoots, greenShare, groundGLSL, groundMaskTexture, paintGroundMask, paveUnderStructures, Q04_LOOP } from './groundMask';
import { METER_GROUND } from './districtMeters';
import { automationBays } from './automationBays.ts';

// Literal paths bundle the district-detailed environment (scripts/crop-odaiba-district.py) and six retained landmarks; Fuji is now the procedural civic chassis, Telecom Center lies outside the district.
const environmentUrl = new URL('../asset/models/odaiba-masterplan/odaiba_district_v01_environment.glb', import.meta.url).href;
const buildingUrls: Record<string, string> = {
  'aqua-city-odaiba': new URL('../asset/models/aqua-city-odaiba/aqua-city-odaiba.glb', import.meta.url).href,
  'decks-tokyo-beach': new URL('../asset/models/decks-tokyo-beach/decks-tokyo-beach.glb', import.meta.url).href,
  'divercity-tokyo-plaza': new URL('../asset/models/divercity-tokyo-plaza/divercity-tokyo-plaza.glb', import.meta.url).href,
  'divercity-office-tower': new URL('../asset/models/divercity-office-tower/divercity-office-tower.glb', import.meta.url).href,
  'hilton-tokyo-odaiba': new URL('../asset/models/hilton-tokyo-odaiba/hilton-tokyo-odaiba.glb', import.meta.url).href,
  'grand-nikko-tokyo-daiba': new URL('../asset/models/grand-nikko-tokyo-daiba/grand-nikko-tokyo-daiba.glb', import.meta.url).href,
};

// Masterplan blockout materials retuned to the project palette (ART.md): pale stone ground, soft green, context pushed back into the haze.
const environmentFinish: Record<string, [color: string, roughness: number, metalness: number]> = {
  road: ['#7d8a90', .88, 0], sidewalk: ['#ddd8cc', .78, 0], plaza: ['#e6dfd1', .66, 0], service_area: ['#d3d5ce', .8, 0],
  landscape: ['#839768', .9, 0], water: ['#5a93a8', .62, 0], rail_structure: ['#e6ebea', .42, .35], station: ['#a7c3cf', .12, .55],
  context_unknown: ['#e3dccf', .9, 0], context_office_commercial: ['#dfd8ca', .85, 0], context_utility_service: ['#d8d4c9', .9, 0], context_public_cultural: ['#e2dbcd', .9, 0],
};

// 2127 retrofit by material: mall roofs become planted, hotel roofs pale ceramic terraces (r5 pass 2: target v2 has no blue metal roofs), stark white cladding warm ceramic; no extra geometry.
const roofRetrofit: Record<string, [color: string, roughness: number, metalness: number]> = {
  'Roof and Shadow': ['#7f9b6d', .85, 0], 'Standing seam roof.001': ['#f1f0ea', .55, .05], 'Gray roof metal': ['#f1f0ea', .55, .05],
  'PCa_Panel_OffWhite': ['#f1f0ea', .62, 0],
  // r6 pass 2: DECKS' coral and ochre fins read as red stripes; target v2's mid-rises are ivory only.
  'Muted Coral Vertical Structure': ['#f1f0ea', .58, 0], 'Ochre Accent Structure': ['#f1f0ea', .58, 0], 'Facade_White': ['#f1f0ea', .6, 0],
  'Warm Ivory Structure': ['#f1f0ea', .6, 0], 'Pale balcony slab and crown': ['#f1f0ea', .6, 0], 'Light vertical piers.001': ['#f1f0ea', .6, 0],
};
// Aqua City and DECKS flat facade panels become storey-banded curtain walls: warm spandrels, dark panes with lit interiors per bay.
const curtainWalls: Record<string, string> = {
  // r4 pass 4: warm ivory spandrels (target v2's cream mid-rises), no brown or ochre bands; r9: paler ivory so frames read white, not sandstone.
  'Muted Pink Panels': '#f3f2ec',
  // r6 pass 2: the hotel walls and the Grand Nikko tower become the same banded curtain wall (target v2's glass hotels).
  'Warm ivory facade': '#f3f2ec', 'Warm off white facade.001': '#f3f2ec', 'Pale Mint Panels': '#f3f2ec', 'Ochre Commercial Panels': '#f3f2ec', 'Blue Gray Cladding': '#f3f2ec', 'Dark Blue Gray Glazing': '#f3f2ec',
};
const curtainGlow = { value: .15 }, curtainNight = { value: 0 }, curtainSeam = { value: .6 };
function curtainWall(material: T.MeshStandardMaterial, spandrel: string) {
  material.color.set(spandrel); material.roughness = .45; material.metalness = .1;
  material.onBeforeCompile = shader => {
    shader.uniforms.curtainGlow = curtainGlow; shader.uniforms.curtainNight = curtainNight; shader.uniforms.curtainSeam = curtainSeam;
    shader.uniforms.facadeGreen = facadeClimate.green; shader.uniforms.facadeLouvre = facadeClimate.louvre;
    // Along-facade coordinate from the world normal, so bays run on every face orientation; roofs (normal up) stay plain.
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 curtainP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec3 n = normalize(mat3(modelMatrix) * objectNormal); vec4 w = modelMatrix * vec4(transformed, 1.); curtainP = vec3(abs(n.x) > abs(n.z) ? w.z : w.x, w.y, abs(n.y)); }`);
    // r6 pass 2 (target v2): full-height glass storeys between thin pale slab bands. Only whole floor runs of occupied bays glow warm;
    // the rest is clear blue-grey glass, so facades read as glazing with lit rooms instead of a beige wash with dark dots.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float curtainGlow, curtainNight, curtainSeam, facadeGreen, facadeLouvre;\nvarying vec3 curtainP;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      float storey = fract(curtainP.y / 4.2), mullion = fract(curtainP.x / 1.8);
      float pane = step(.3, storey) * step(storey, .9) * step(mullion, .75) * (1. - step(.5, curtainP.z)) * step(1.2, curtainP.y);
      // r6 pass 3: soft occupancy (no on/off blocks) and warm champagne glass, matching contextFacades' panels, so towers read as one
      // even, golden glass grid (target v2) instead of a patchwork of dark blue and beige where the two facade systems meet.
      float occupied = .35 + .65 * fract(sin(dot(floor(vec2(curtainP.x / 5.4, curtainP.y / 4.2)), vec2(12.9898, 78.233))) * 43758.5453);
      // r9: cool blue-grey glass with whole lit floor runs on about one bay in three (matches contextFacades), not a warm champagne wash.
      occupied = .08 + .92 * step(mix(.78, .61, curtainNight / .15), occupied); // P7: ~60% of bays lit at night
      // r9 pass 3: lighter sky-grey glass so mid-rises read ivory and glazed (target v2), not dark-striped.
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .57, .62), pane);
      // r1 megaframe: every 4 storeys (16.8 m) a white slab band with a cool seam line under it and a darker shadow lip.
      float f4 = fract(curtainP.y / 16.8), wallF = (1. - step(.5, curtainP.z)) * step(1.2, curtainP.y);
      float band = wallF * step(f4, .083), lip = wallF * step(.083, f4) * step(f4, .1), seam = wallF * step(.955, f4);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.96, .96, .93), band);
      diffuseColor.rgb *= 1. - .22 * lip; pane *= 1. - max(max(band, lip), seam);
      // Environment Meter (districtMeters.ts): a share of bays becomes planted balconies (canopy cooling) or white solar louvres
      // (active cooling); one hash splits the two sets, so they never overlap and bays switch one by one as the share eases.
      vec2 bay = floor(vec2(curtainP.x / 5.4, curtainP.y / 4.2));
      float h = fract(sin(dot(bay, vec2(39.3468, 11.135))) * 24634.6345), wall = (1. - step(.5, curtainP.z)) * step(4.5, curtainP.y);
      float foliage = wall * step(h, facadeGreen) * step(storey, .64 + .12 * sin(curtainP.x * 2.3 + bay.y * 1.7));
      float louvre = wall * step(1. - facadeLouvre, h) * step(.45, fract(curtainP.x / .9)) * step(.08, storey);
      float leafNoise = fract(sin(dot(floor(curtainP.xy * 1.6), vec2(12.99, 78.23))) * 43758.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .12, .03), vec3(.13, .24, .07), leafNoise), foliage);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .85, .8), louvre);
      pane *= (1. - foliage) * (1. - louvre);
      float seamLine = seam;`)
      // Panes are glass: glossy and partly metallic so they pick up the sky instead of reading as flat dark dots.
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .14, pane);\nmetalnessFactor = mix(metalnessFactor, .4, pane);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vec3(1., .72, .4), vec3(.7, .41, .17), curtainNight / .15) * pane * (curtainGlow * occupied + curtainNight * .3) + vec3(.81, .91, 1.) * seamLine * curtainSeam * 1.6;');
  };
  material.customProgramCacheKey = () => 'curtain-wall';
}
const glazing = new Set<T.MeshStandardMaterial>(), warm = new T.Color('#ffd49a'), amber = new T.Color('#ff9440'), dayGlow = .14; // r5 pass 2: warmer lit bands by day (target v2's golden hotel glazing)
const glazingNight = { value: 0 };
// Hero atmosphere: at night about half the 6 m × 4.2 m glazing cells go dark (world-space hash), so lit rooms read as scattered life, not a lamp.
function nightRooms(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    shader.uniforms.glazingNight = glazingNight;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 roomP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nroomP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float glazingNight;\nvarying vec3 roomP;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float room = fract(sin(dot(floor(vec2((roomP.x + roomP.z) / 6., roomP.y / 4.2)), vec2(12.9898, 78.233))) * 43758.5453);
      totalEmissiveRadiance *= mix(1., step(.4, room), glazingNight);`);
  };
  material.customProgramCacheKey = () => 'night-rooms';
}
/** Landmark glazing: warm faint day glow, scattered lit rooms at night (`updateOdaiba`). */
function glaze(material: T.MeshStandardMaterial) {
  if (glazing.has(material)) return;
  material.emissive.copy(warm); material.emissiveIntensity = dayGlow; material.roughness=.22;material.metalness=.38;nightRooms(material);glazing.add(material);
}
/** Retained landmark glazing glows warm, strongest at night; the civic chassis uses the shared city finishes. */
export function updateOdaiba(night: number) {
  updateCivic(night);
  // A faint daytime glow keeps the dark glazing reading as occupied, warm interiors (CITY_MASTER_TASTE) instead of voids.
  // Hero atmosphere: night keeps a light hierarchy — fewer, brighter lit rooms and scattered lit floors, so landmarks lead.
  for (const material of glazing) { material.emissive.copy(warm).lerp(amber, night); material.emissiveIntensity = dayGlow + night * (.5 - dayGlow); } // P7 r2: saturated, lower-energy amber survives tonemapping
  glazingNight.value = night;
  curtainGlow.value = .15 + night * .8; curtainNight.value = night * .15; curtainSeam.value = .6 + night * 1.6; towerGlow.value = .3 + night * .9; towerNight.value = night;
  updateMegastructures(night); updatePlaza(night); updateStreetKit(night);
}

// Ground finishes lie within centimetres of each other (building pads over the lawn terrain, plazas and service yards beside them), finer
// than the depth precision at hero range, so they z-fight. A depth offset per finish fixes the stacking order at any distance; up close the
// real geometry still decides. Same-finish pairs (pads/footpaths, planters/terrain) share a colour, so they need no order.
const groundLayer: Record<string, number> = { road: 1, service_area: 1, plaza: 2, sidewalk: 3, road_marking: 4 };
// Ground finishes that stop at the seaward cut; massing, guideway and revetment keep their geometry. All ground finishes open over the stage 3
// water (streetKit `waterGarden`), whose surface lies 0.35 m under its coping.
const cutGround = new Set(['landscape', 'road', 'sidewalk', 'road_marking']), wetGround = new Set([...cutGround, 'plaza', 'service_area']);
function openBay(material: T.Material, bay = true) {
  const compile = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 bayCut;').replace('#include <project_vertex>', '#include <project_vertex>\nbayCut=(modelMatrix*vec4(transformed,1.)).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 bayCut;').replace('#include <clipping_planes_fragment>', `{ vec2 p=bayCut; if(${bay ? `(${SEAWARD_GLSL}) || ` : ''}${waterGLSL()}) discard; }\n#include <clipping_planes_fragment>`);
  };
  material.customProgramCacheKey = () => key() + (bay ? '|open-bay' : '|open-water');
}

/** The Q01 station quay (deck 1.8 m, sea wall to −3 m) covers the shore ground for every option, but B's canal lies at the bay's
 *  level (−0.8 m) under it: the ground triangles wholly inside the quay go, so the city sea shows in the canal. */
function cutUnderQ01Quay(environment: T.Object3D) {
  const ground = environment.getObjectByName('TERRAIN_LOW_DENSITY');
  if (!(ground instanceof T.Mesh)) return;
  const { x, z, depth, width } = Q01_QUAY, g = ground.geometry as T.BufferGeometry, p = g.attributes.position, index = g.index;
  const v = new T.Vector3(), keep: number[] = [], n = index?.count ?? p.count, at = (i: number) => index ? index.getX(i) : i;
  const under = (i: number) => {
    v.fromBufferAttribute(p, at(i)).applyMatrix4(ground.matrixWorld);
    [v.x, v.z] = authoredPoint('q01', v.x, v.z); // the quay moved with the pivot (src/lotPlacement.ts)
    return v.x > x - .01 && v.x < x + depth + .01 && Math.abs(v.z - z) < width / 2 + .01;
  };
  ground.updateWorldMatrix(true, false);
  for (let i = 0; i < n; i += 3) if (!(under(i) && under(i + 1) && under(i + 2))) keep.push(at(i), at(i + 1), at(i + 2));
  if (keep.length !== n) g.setIndex(keep);
}

/** Phase 03D environment (detail inside the district only), the bay context, six surveyed landmarks and the Fuji civic core, in metres. */
// Backdrop blocks and groves keep off the rotation lots beyond the district (Q06 shore, Q01 station quay).
// The pivot's moved land lots (src/lotPlacement.ts) clear the backdrop too: the fusion plant and the Q08 circle now stand on it.
const MOVED_LAND_LOTS = [LOTS['q02-fusion-south'], LOTS['south-cycle'], LOTS['q09-event']];
const rotationBackdropClearance = (x: number, z: number, margin: number) => q06BackdropClearance(x, z, margin) || inQ01Quay(x, z, margin) ||
  MOVED_LAND_LOTS.some(lot => Math.abs(x - lot.x) < lot.size / 2 + margin && Math.abs(z - lot.z) < lot.size / 2 + margin);
export async function loadOdaiba(scene: T.Scene, water?: T.Material, reserveBackdrop = rotationBackdropClearance) {
  const grass=new T.TextureLoader().load(new URL('../asset/textures/coastal-grass.png',import.meta.url).href);
  grass.colorSpace=T.SRGBColorSpace;grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.anisotropy=8;
  const [environment, structures, facade] = await Promise.all([
    addCityModel(scene, environmentUrl, [0, 0, 0]),
    loadMegastructures(),
    loadCivicFacade(),
  ]);
  environment.name = 'odaiba-environment';
  const receded = new Set<T.Material>();
  environment.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    const material = object.material as T.MeshStandardMaterial, finish = environmentFinish[material.name];
    if (finish) { material.color.set(finish[0]); material.roughness = finish[1]; material.metalness = finish[2]; }
    const layer = groundLayer[material.name];
    if (layer) { material.polygonOffset = true; material.polygonOffsetFactor = -layer; material.polygonOffsetUnits = -4 * layer; }
    // Context massing (district and backdrop) carries the same storey-banded curtain wall and lit bays as Aqua City and DECKS.
    if (finish && material.name.startsWith('context_') && material.customProgramCacheKey() !== 'curtain-wall') curtainWall(material, finish[0]);
    if(material.name==='landscape'){
      material.map=grass;material.color.set('#c6d0ae'); // r8: as lush, a touch less saturated and lighter than game green (user)
      // World metres keep the authored terrain patches at one consistent texture scale.
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 grassUv;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ngrassUv=(modelMatrix*vec4(transformed,1.)).xz/32.;');
        // Road fix (owner 2026-11-20): the sine-field gravel walks drawn here are gone; they ran under buildings and flared into stars at
        // their saddles. (Stage 3 had already removed the swale ponds; the designed water is streetKit's waterGarden, cut out by openBay.)
        // Urban ground (owner 2026-11-21): paving and block streets by default, grass only where the ground mask is green (groundMask.ts).
        shader.uniforms.groundMask={value:groundMaskTexture};
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec2 grassUv;\n${groundGLSL()}`).replace('#include <map_fragment>',`diffuseColor.rgb = groundFinish(grassUv*32., diffuseColor.rgb * mix(texture2D(map,grassUv).rgb,texture2D(map,grassUv*.19).rgb,.35), 1.);`);
      };
      material.customProgramCacheKey=()=>'coastal-grass';
    }
    // The sea lies under the whole plate; grazing shadows on it only produce acne.
    if (material.name === 'water') { object.castShadow = object.receiveShadow = false; if(water) object.material=water; }
  });
  const built = layout.buildings.filter(placement => inDistrict(placement.positionBlender[0], -placement.positionBlender[1]) && placement.id !== 'aqua-city-odaiba' && placement.id !== 'divercity-tokyo-plaza' /* polish2: under the enlarged Fuji frame */ && (placement.id === 'fuji-tv' || !bodyFootprints().some(zone => inRect(zone, placement.positionBlender[0], -placement.positionBlender[1]))));
  repairRoads(environment, built.filter(placement => placement.id !== 'fuji-tv')); // Fuji is the civic frame, which stands on its own pads
  // After finishes: shared materials are re-tuned once per mesh above, which would drop an earlier wrap.
  environment.traverse(object => { if (object instanceof T.Mesh && object.material !== water) receded.add(object.material); });
  receded.forEach(material => { if (wetGround.has(material.name)) openBay(material, cutGround.has(material.name)); recedeBeyondDistrict(material); });
  const guideway = environment.getObjectByName('YURIKAMOME_GUIDEWAY');
  if (guideway instanceof T.Mesh && guideway.material instanceof T.MeshStandardMaterial) {
    const material = guideway.material.clone();
    recedeBeyondDistrict(material);
    shadeBowGuideway(material);
    guideway.material = material;
  }
  const revetment = environment.getObjectByName('COAST_REVETMENT');
  if (revetment instanceof T.Mesh) cutUnderPlatform(revetment.material);
  carveContext(environment, (x, z) => inMovedLandLot(x, z, 4));
  const bank = shoreBank(environment), garden = bayGarden(environment); trimShore(environment); cutUnderQ01Quay(environment);
  // The environment joins the scene as soon as its GLB loads, so frames drawn while the megastructures and facade still load compile
  // these materials before the finishes and cuts above; nothing else bumps their version, so the ground kept its plain GLB shader (pale
  // land over the open bay, no paving). Recompile once now that every wrap is on.
  environment.traverse(object => { if (object instanceof T.Mesh) for (const material of [object.material].flat()) material.needsUpdate = true; });
  scene.add(contextFacades(environment), bank, garden, bayContext(), structures, floaters(), streetNetwork(environment), hydroTerrace(), bayFlower()); // after the recede wrap: the kit's ground keeps its own shading
  // The west homes' branch, platform and verge led to the authored Q04 lot; every Q04 model now stands about 110 m east (src/lotPlacement.ts),
  // so they stay built (their tests and the fill's clearance still read them) but unseen (rex 2026-12-05: the grey slab and shrub strip).
  const oldWestHomesAccess = scene.getObjectByName(WEST_HOMES_ACCESS); if (oldWestHomesAccess) oldWestHomesAccess.visible = false;
  // Urban fill (owner 2026-11-21): city blocks on open lawn, clear of landmarks (8 m round their surveyed bounds) and Meter ground.
  const landmarkBounds = built.map(placement => placement.boundsBlender);
  const fillCells = planUrbanFill([environment, ...scene.children], (x, z) =>
    METER_GROUND.some(([mx, mz, r]) => Math.hypot(x - mx, z - mz) < r) ||
    landmarkBounds.some(([[x0, y0], [x1, y1]]) => x > x0 - 8 && x < x1 + 8 && -z > y0 - 8 && -z < y1 + 8));
  const fill = buildUrbanFill(fillCells);
  scene.add(fill.root); glaze(fill.glass);
  // Surveyed trees on a fill block stay in the list at zero scale (each crown's pose depends on its index); street trees join the same batch.
  plantCanopy(scene,{instances:[...trees.instances.map(tree=>{
    const [x, north] = tree.position, z = -north;
    return fill.covers(x, z) || inPodTowerFrontage(x, z, 4) || inMovedLandLot(x, z, 4) ? {...tree,scale:0} : tree;
  }),...fill.trees]},true);
  // Living-city B1 (reviewer round 3): backdrop blocks beside the moved land lots showed as bare paving in the hero's left half; the fabric
  // now leaves only the Q06 shore and the Q01 quay alone, and the blocks round the moved lots fall to fillReserved, which gives them low
  // uses (yards, pod parks, courts) clear of the lots themselves.
  const fabricReserve = reserveBackdrop === rotationBackdropClearance ? (x: number, z: number, margin: number) => q06BackdropClearance(x, z, margin) || inQ01Quay(x, z, margin) : reserveBackdrop;
  const fabric = backdropFabric(environment, fabricReserve); scene.add(fabric.root, fabric.vacant);
  // Living-city movers round 2: no grove plinth (up to 19.5 m across its long axis) may lie over a backdrop run's lanes (src/roadRepair.ts).
  plantBackdropGrove(scene, environment, (x, z) => fabric.covers(x, z) || onBackdropRun(x, z, 20) ||
    westHomesGroveClearance(x, z) || inPodTowerFrontage(x, z, 19) || reserveBackdrop(x, z, 20) ||
    shoreDistance(x, z) > -32 || // the waterfront walk and the tidal edge stay open (rex 2026-12-08)
    // The authored west-homes lawn keeps its verge after the pivot moves the houses (src/lotPlacement.ts).
    [LOTS['west-homes'], AUTHORED_LOTS['west-homes'], LOTS['south-cycle']].some(lot => Math.hypot(x - lot.x, z - lot.z) < lot.size / 2 + 18));
  // Sky gardens crown the tall context towers (the only CTX mesh above 30 m inside the district).
  // Each roof garden's terraces go to the district Meters (sails/forest) and take a few residents (stroll line, standing group).
  const roofGarden=(model:T.Object3D,tower?:boolean)=>{const terraces=plantRoofCanopy(scene,model,tower);publishRoofGardens(terraces);publishRoofWalks(model,terraces);};
  environment.traverse(object=>{if(object instanceof T.Mesh && object.name.startsWith('CTX_') && new T.Box3().setFromObject(object).max.y>30)roofGarden(object,true);});
  scene.add(plazaDeck(scene, HOLOGRAMS.panels, Boolean(structures.getObjectByName('ring-transfer-2127')))); // P4: the Aqua City lot is the civic plaza deck
  await Promise.all(built.map(async placement => {
    if(placement.id==='fuji-tv'){const core=civicCore(facade);scene.add(core);publishOccupants(core.occupants);return;}
    const model = await addCityModel(scene, buildingUrls[placement.id], [0, 0, 0]);
    model.name = placement.id;
    placeOdaibaModel(model, placement);
    publishDoorways(model, environment);
    if(placement.id==='aqua-city-odaiba' || placement.id==='decks-tokyo-beach')roofGarden(model);
    else if(placement.id==='grand-nikko-tokyo-daiba' || placement.id==='divercity-office-tower')roofGarden(model,true);
    model.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      for (const material of [object.material].flat() as T.MeshStandardMaterial[])
        if (curtainWalls[material.name]) { if (!material.customProgramCacheKey().startsWith('curtain')) curtainWall(material, curtainWalls[material.name]); }
        else if (/glass|glazing|window reflection/i.test(material.name)) glaze(material);
        else if (roofRetrofit[material.name]) { const [color, roughness, metalness] = roofRetrofit[material.name]; material.color.set(color); material.roughness = roughness; material.metalness = metalness; }
    });
    // One draw per finish instead of one per surveyed part (30–50 per landmark); materials stay shared, so night glazing still applies.
    const parts: T.BufferGeometry[] = []; model.traverse(object => { if (object instanceof T.Mesh) parts.push(object.geometry); });
    const merged = bake(model); model.clear(); parts.forEach(geometry => geometry.dispose());
    merged.forEach(mesh => { mesh.name = placement.id; model.add(mesh); });
  }));
  const groves = plantLandscapeCanopy(scene,environment,scene.children.filter(object=>object.name==='fuji-civic-chassis' || Object.hasOwn(buildingUrls,object.name) || object.name==='plaza-deck'),[routes().streets[1]],(x,z)=>onFormerStreet(x,z)||fill.covers(x,z,6)||inPodTowerFrontage(x,z,4)||inMovedLandLot(x,z,4)||
    x>-456&&x<-404&&shoreDistance(x,z)>-20); // the waterfront palms leave the way to the Q01 quay open
  // Open landscape at ground level for the block uses (blockUses.ts groundRaster): lawn-material landscape with nothing on it below 8 m
  // (the guideway deck or a sky bridge may pass over). Plain meshes only: the people and tree batches are not obstacles.
  const solids: T.Mesh[] = []; [environment, ...scene.children].forEach(o => o.traverse(m => { if (m instanceof T.Mesh && !(m instanceof T.InstancedMesh) && m.visible) solids.push(m); }));
  const raster = groundRaster(solids, { minX: DISTRICT.minX - 10, maxX: DISTRICT.maxX + 10, minZ: DISTRICT.minZ - 10, maxZ: DISTRICT.maxZ + 10 });
  const openGround = (x: number, z: number) => !inDistrict(x, z) || ownGround(x, z) ? null : raster.open(x, z);
  const lotOpenToSky = (blk: SpareBlock) => !inHeroClear(blk.x, blk.z, 10) && [-.5, -.25, 0, .25, .5].every(s => [-.5, -.25, 0, .25, .5].every(t => {
    const p = fillWorld(blk.a + s * (URBAN_FILL.pitch[0] - 4), blk.b + t * (URBAN_FILL.pitch[1] - 4)); return openGround(p.x, p.z) !== null && raster.sky(p.x, p.z); }));
  const guidewayAt = routes().guideway.getSpacedPoints(400);
  publishEntrances(scene,environment);
  // Living-city B1 (docs/BLOCK_PATTERN.md §2): the blocks the fill left open take an urban use (src/blockUses.ts).
  // A block whose ground is mostly forecourt, footway, water or structure is not spare: fewer than four of nine points on open landscape.
  const openShare = (blk: SpareBlock) => [-.35, 0, .35].flatMap(s => [-.35, 0, .35].map(t => fillWorld(blk.a + s * URBAN_FILL.pitch[0], blk.b + t * URBAN_FILL.pitch[1])))
    .filter(p => openGround(p.x, p.z) !== null).length;
  const uses = planBlockUses(spareBlocks(fillCells, groves).filter(blk => !inForecourtCell(blk.i, blk.j) && (blk.grove || openShare(blk) >= 4)), blk => lotOpenToSky(blk), (x, z) => guidewayAt.some(p => Math.hypot(p.x - x, p.z - z) < 24));
  const blockUses = buildBlockUses(uses, openGround);
  scene.add(blockUses.root);
  // West pilot (rex 2026-12-09): the pod parks' islands and pocket parks bring their own trees, and the cross streets that carry the
  // planted median elsewhere become tree-lined avenues instead (a tree on each footway every 9 m, clear of junctions and of anything built).
  const avenue = westAvenueTrees(openGround);
  plantCanopy(scene, { instances: [...blockUses.trees, ...avenue, ...forecourtTrees(openGround)] }, false);
  if (blockUses.cells.length) { const extra = buildUrbanFill(blockUses.cells); scene.add(extra.root); glaze(extra.glass); plantCanopy(scene, { instances: extra.trees }, true); }
  if (import.meta.env?.DEV) (globalThis as { cityBlocks?: string }).cityBlocks = (`${JSON.stringify({ fill: fillCells.map(c => [Math.round(c.x), Math.round(c.z), c.kind]), district: uses.map(u => [Math.round(u.x), Math.round(u.z), u.use, u.items]), backdrop: fabric.uses.map(u => [Math.round(u.x), Math.round(u.z), u.use]) })}`); // dev: the block-use map (living-city B1)
  paintDistrictGround([...fillCells, ...blockUses.cells], groves, uses);
  Object.keys(buildingUrls).forEach(id => builtRoots.add(id));
  paveUnderStructures(scene);
  console.info(`[ground] district lawn share (land only) ${(greenShare((x, z) => inDistrict(x, z) && !inWater(x, z, 0)) * 100).toFixed(1)} %`);

}

/** West pilot forecourts (rex 2026-12-09, road audit R1): the frozen automation bays west of the pilot line stand across the block streets
 * (bay 5 on a junction), as they always did. Rather than move them (their spots were searched against the real meshes), the blocks each one
 * touches merge into one paved forecourt: the streets inside it close, the streets round it stay, and its blocks take no block use.
 * Each forecourt is [i0, i1, j0, j1] in fill cells, plus the bay centre in grid metres. */
const BAY_FOOT = 16;
const westForecourts = (() => {
  const [OX, OZ] = URBAN_FILL.origin, [ux, uz] = URBAN_FILL.axis, [PU, PV] = URBAN_FILL.pitch;
  return automationBays().bays.filter(b => inWestPilot(b.x, b.z)).map(b => {
    const a = (b.x - OX) * ux + (b.z - OZ) * uz, c = -(b.x - OX) * uz + (b.z - OZ) * ux;
    return { a, b: c, i0: Math.floor((a - BAY_FOOT) / PU), i1: Math.floor((a + BAY_FOOT) / PU), j0: Math.floor((c - BAY_FOOT) / PV), j1: Math.floor((c + BAY_FOOT) / PV) };
  });
})();
const inForecourtCell = (i: number, j: number) => westForecourts.some(f => i >= f.i0 && i <= f.i1 && j >= f.j0 && j <= f.j1);
/** Whether world (x, z) is inside a forecourt, `margin` metres out from its outer street's inner kerb. */
function inForecourt(x: number, z: number, margin = 0) {
  const [OX, OZ] = URBAN_FILL.origin, [ux, uz] = URBAN_FILL.axis, [PU, PV] = URBAN_FILL.pitch, h = URBAN_FILL.street / 2;
  const a = (x - OX) * ux + (z - OZ) * uz, b = -(x - OX) * uz + (z - OZ) * ux;
  return westForecourts.some(f => a > f.i0 * PU + h - margin && a < (f.i1 + 1) * PU - h + margin && b > f.j0 * PV + h - margin && b < (f.j1 + 1) * PV - h + margin);
}
/** A tree every 9 m along each forecourt's edge, 3 m in from the kerb, clear of the bay itself. */
function forecourtTrees(openGround: (x: number, z: number) => number | null) {
  const [PU, PV] = URBAN_FILL.pitch, h = URBAN_FILL.street / 2 + 3, out: { position: number[]; scale: number; type: string }[] = [];
  for (const f of westForecourts) {
    const a0 = f.i0 * PU + h, a1 = (f.i1 + 1) * PU - h, b0 = f.j0 * PV + h, b1 = (f.j1 + 1) * PV - h, spots: [number, number][] = [];
    for (let a = a0; a <= a1 + .1; a += (a1 - a0) / Math.max(1, Math.round((a1 - a0) / 9))) spots.push([a, b0], [a, b1]);
    for (let b = b0 + 9; b < b1 - 4; b += (b1 - b0) / Math.max(1, Math.round((b1 - b0) / 9))) spots.push([a0, b], [a1, b]);
    spots.forEach(([a, b], k) => {
      if (Math.hypot(a - f.a, b - f.b) < BAY_FOOT * 1.6) return;
      const { x, z } = fillWorld(a, b), y = openGround(x, z); if (y === null) return;
      out.push({ position: [x, -z, y], scale: .55 + (k % 4) * .05, type: 'broadleaf' });
    });
  }
  return out;
}

/** West pilot avenues (rex 2026-12-09): on the cross streets that carry the planted median east of the pilot (every third, `a` a multiple
 * of three pitches), a street tree on each footway every 9 m, kept 7 m off the junctions and only on open ground the streets reach. */
function westAvenueTrees(openGround: (x: number, z: number) => number | null) {
  const [PU, PV] = URBAN_FILL.pitch, out: { position: number[]; scale: number; type: string }[] = [];
  for (let k = -12; k <= 12; k++) for (const side of [-1, 1]) for (let b = -40 * PV; b <= 40 * PV; b += 9) {
    const a = k * 3 * PU + side * 4.4, dj = Math.abs(((b / PV) % 1 + 1.5) % 1 - .5) * PV;
    if (dj < 7) continue;
    const { x, z } = fillWorld(a, b);
    if (!inWestPilot(x, z) || inHeroClear(x, z, 6) || METER_GROUND.some(([mx, mz, r]) => Math.hypot(x - mx, z - mz) < r) ||
      Object.values(changeSites).some(c => Math.abs(x - c.x) < c.w * c.scale / 2 + 10 && Math.abs(z - c.z) < c.d * c.scale / 2 + 10)) continue;
    if (inForecourt(x, z, 2)) continue;
    const y = openGround(x, z); if (y === null) continue;
    out.push({ position: [x, -z, y], scale: .55 + ((k * 7 + b) % 5 + 5) % 5 * .04, type: 'broadleaf' });
  }
  return out;
}

/** Ground mask (owner 2026-11-21): lawn only in parks, grove terraces, promenade and water belts; everything else paves (groundMask.ts).
 * Block streets stay off lots, landmarks, plazas, megastructure feet and the ground district elements stand on. */
/** Ground that keeps its own finish: water, the Q01 quay, the pod tower frontage, the land lots and the concept lot (8 m round), the plaza deck. */
function ownGround(x: number, z: number) {
  return inWater(x, z, 0) || inQ01Quay(x, z, 4) || inPodTowerFrontage(x, z, 6) ||
    Object.entries(LOTS).some(([id, l]) => id !== 'pod-tower' && !l.sea && Math.abs(x - l.x) < l.size / 2 + 8 && Math.abs(z - l.z) < l.size / 2 + 8) ||
    Math.abs(x - CONCEPT_LOT.x) < CONCEPT_LOT.w / 2 + 8 && Math.abs(z - CONCEPT_LOT.z) < CONCEPT_LOT.d / 2 + 8 ||
    Math.abs((x - PLAZA.x) * Math.cos(PLAZA.yaw) - (z - PLAZA.z) * Math.sin(PLAZA.yaw)) < PLAZA.hu + PLAZA.east + 8 && Math.abs((x - PLAZA.x) * Math.sin(PLAZA.yaw) + (z - PLAZA.z) * Math.cos(PLAZA.yaw)) < PLAZA.hv + 8;
}
const cellOf = (x: number, z: number) => { const [OX, OZ] = URBAN_FILL.origin, [ux, uz] = URBAN_FILL.axis;
  return `${Math.floor(((x - OX) * ux + (z - OZ) * uz) / URBAN_FILL.pitch[0])},${Math.floor((-(x - OX) * uz + (z - OZ) * ux) / URBAN_FILL.pitch[1])}`; };

/** Living-city B1 (docs/BLOCK_PATTERN.md §2): the district blocks the fill could not build (Meter ground, hero clearance, beside landmarks),
 * whose centre is not on a lot, the plaza or water. B2 (§5): a block holding a terraced grove is flagged so it becomes a whole park, unless
 * it touches a lot, where the grove keeps its own round lawn. */
function spareBlocks(cells: FillCell[], groves: readonly (readonly number[])[]): SpareBlock[] {
  const built = new Set(cells.map(c => `${Math.round(c.a)},${Math.round(c.b)}`)), [PU, PV] = URBAN_FILL.pitch, out: SpareBlock[] = [];
  const hu = PU / 2 - URBAN_FILL.street / 2, hv = PV / 2 - URBAN_FILL.street / 2, groveCells = new Set(groves.map(([x, z]) => cellOf(x, z)));
  for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) {
    const a = (i + .5) * PU, b = (j + .5) * PV, { x, z } = fillWorld(a, b);
    if (!inDistrict(x, z) || built.has(`${Math.round(a)},${Math.round(b)}`) || ownGround(x, z)) continue;
    const touches = [[-hu, -hv], [hu, -hv], [-hu, hv], [hu, hv]].some(([s, t]) => { const p = fillWorld(a + s * .8, b + t * .8); return ownGround(p.x, p.z); });
    const grove = groveCells.has(`${i},${j}`);
    if (grove && touches) continue;
    out.push({ i, j, a, b, x, z, grove });
  }
  return out;
}

function paintDistrictGround(cells: FillCell[], groves: readonly (readonly number[])[], uses: readonly UsedBlock[]) {
  paintGroundMask(g => {
    // Beyond the district the shader paves the backdrop blocks itself (groundMask.ts `groundGLSL`); this mask is read inside it only.
    const [ux, uz] = URBAN_FILL.axis, hu = URBAN_FILL.pitch[0] / 2 - URBAN_FILL.street / 2, hv = URBAN_FILL.pitch[1] / 2 - URBAN_FILL.street / 2;
    for (const c of cells) {
      const { x, z } = fillWorld(c.a, c.b);
      if (c.kind === 'park' || c.kind === 'farm') g.rect('green', x, z, ux, uz, hu, hv);
      else if (c.kind === 'court') g.rect('green', x, z, ux, uz, hu * .45, hv * .45); // courtyard garden
      else if (c.kind === 'sports') g.rect('green', x, z, ux, uz, hu * .8, hv * .8);
    }
    // Living-city B1/B2: park blocks are lawn; the other uses (src/blockUses.ts) stand on the paving.
    const parked = new Set<string>();
    for (const u of uses) if (u.use === 'park') { parked.add(`${u.i},${u.j}`); if (u.grove || !inWestPilot(u.x, u.z)) g.rect('green', u.x, u.z, ux, uz, hu, hv); }
    // West pilot pocket parks: lawn but for the two paths and the round square (blockUses.ts `pocketParkPaved`).
    const pocket = uses.filter(u => u.use === 'park' && !u.grove && inWestPilot(u.x, u.z));
    if (pocket.length) g.where('green', (x, z) => pocket.some(u => { const dx = x - u.x, dz = z - u.z, s = dx * ux + dz * uz, t = -dx * uz + dz * ux;
      return Math.abs(s) < hu && Math.abs(t) < hv && !pocketParkPaved(s, t); }));
    // Grove lawns (beside lots, where the block keeps its paving) and the NE park are parks: streets reach their edge and stop with a kerb
    // (they cross only the thin promenade and water belts and the planted medians, which the shader lets them run through).
    for (const [x, z, , r] of groves) if (!parked.has(cellOf(x, z))) { g.circle('green', x, z, r * 2 + 6); g.circle('noStreet', x, z, r * 2 + 6); }
    for (const path of promenades) g.band('green', path.map(([x, , z]) => ({ x, z })), 30);
    const park = changeSites.ne; g.circle('green', park.x, park.z, 75); g.circle('noStreet', park.x, park.z, 75);
    // Q09 bay lawn (rex 2026-12-05): the halls moved onto the stood-down AUTO HUB's ground, whose access loop is hidden in rotation runs
    // (src/lotRuntime.ts); the open paving between their bay-side terrace and the promenade becomes a lawn the terrace looks onto.
    g.band('green', [[28, -335], [48, -338], [68, -336], [81, -330]].map(([x, z]) => ({ x, z })), 15); // clear of the hub's paved pad north of z −346
    g.circle('green', 52, -343, 8); // rounds out its join with the promenade lawn to the north-west
    g.where('green', (x, z) => inWater(x, z, 14) && !inWater(x, z, 0));
    g.where('noStreet', (x, z) => inWater(x, z, 14)); // no street runs into a pool: it stops at the lawn ring
    // The Q03 lot has its precinct walk (src/groundMask.ts PRECINCTS), which ends the grid walks itself: a square here cut them off short of it.
    for (const [id, l] of Object.entries(LOTS)) if (id !== 'pod-tower' && id !== 'drawer-housing' && !l.sea) {
      const half = id === 'west-homes' ? Q04_LOOP.stop : l.size / 2 + 8; // the Q04 loop street takes the grid streets (src/groundMask.ts)
      g.rect('noStreet', l.x, l.z, 1, 0, half, half);
    }
    g.rect('noStreet', POD_TOWER.x, POD_TOWER.z, Math.cos(POD_TOWER.yaw), -Math.sin(POD_TOWER.yaw), POD_TOWER.halfWidth, POD_TOWER.halfDepth);
    for (const s of Object.values(changeSites)) g.rect('noStreet', s.x, s.z, 1, 0, s.w * s.scale / 2 + 10, s.d * s.scale / 2 + 10);
    g.rect('noStreet', CONCEPT_LOT.x, CONCEPT_LOT.z, 1, 0, CONCEPT_LOT.w / 2 + 8, CONCEPT_LOT.d / 2 + 8);
    // Landmarks stop the streets by their real footprint (`paveUnderStructures`, built channel), not their axis-aligned survey box.
    // Megastructures stop streets at their real feet (built channel); their FOOTPRINTS rects include the open ground under the spans.
    for (const r of HERO_CLEAR) g.rect('noStreet', r.cx, r.cz, r.ux, r.uz, r.hu + 6, r.hv + 6);
    g.rect('noStreet', PLAZA.x, PLAZA.z, Math.cos(PLAZA.yaw), -Math.sin(PLAZA.yaw), PLAZA.hu + 8, PLAZA.hv + 8);
    for (const [x, z, r] of METER_GROUND) g.circle('noStreet', x, z, r);
    // West pilot forecourts: the streets inside each close; the street round it stays (inForecourt is the inner kerb of that street).
    for (const f of westForecourts) { const [PU, PV] = URBAN_FILL.pitch, h = URBAN_FILL.street / 2, c = fillWorld(((f.i0 + f.i1 + 1) * PU) / 2, ((f.j0 + f.j1 + 1) * PV) / 2);
      g.rect('noStreet', c.x, c.z, URBAN_FILL.axis[0], URBAN_FILL.axis[1], ((f.i1 - f.i0 + 1) * PU) / 2 - h, ((f.j1 - f.j0 + 1) * PV) / 2 - h); }
    // Linear parks: every third cross street (across the boulevard) carries a 20 m planted median, a green spine through
    // the paving. Painted last and kept off lots, landmarks and plazas.
    g.where('green', (x, z) => {
      const dx = x - URBAN_FILL.origin[0], dz = z - URBAN_FILL.origin[1], a = dx * ux + dz * uz, k = a / (URBAN_FILL.pitch[0] * 3);
      return inDistrict(x, z) && !inWestPilot(x, z) && Math.abs(k - Math.round(k)) * URBAN_FILL.pitch[0] * 3 < 10; // the west pilot plants its avenues instead
    }, 'noStreet');
  });
}
