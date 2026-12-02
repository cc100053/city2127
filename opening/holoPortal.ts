import * as THREE from 'three';
import { buildHoloRoom, HOLO_ALIGNMENT, HOLO_BACKDROP, type RoomReveal } from './holoRoom.js';

type PortalConfig = {
  windowToCity: number[];
  bounds: { left: number; right: number; bottom: number; top: number };
  /** The solid venue (`?solid`) in place of the hologram; built by the caller in this realm. */
  room?: THREE.Object3D;
  /** Window-local points [x, y, z, born s, …] of the blue light trail that leads the camera out to hero (`?solid`). */
  trail?: number[];
};
/** Arrival state: the room sweep, the pane's light field and iris (0–1), the facade ripple (m) and the halo (0–1). */
export type PortalReveal = RoomReveal & { field: number; open: number; ripple: number; halo: number };

const RIM = '#dff3ff', FIELD = '#7fd6c4';
const RIPPLE_BAYS = 6;

/** The room seen through Fuji's original pane, with city depth in front of the pane. */
export function buildHoloPortal(scene: THREE.Scene, renderer: THREE.WebGLRenderer,
  { windowToCity, bounds: { left, right, bottom, top }, room: solidRoom, trail: trailPoints }: PortalConfig) {
  const frame = new THREE.Matrix4().fromArray(windowToCity);
  const inverseFrame = frame.clone().invert();
  // Use the inner glass face so the original mullions and reveals can cover the view.
  const innerGlass = .108;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const roomScene = new THREE.Scene();
  roomScene.background = new THREE.Color(HOLO_BACKDROP);
  // Build in the iframe so Three.js sees its own realm's typed buffers and textures.
  const room = solidRoom ?? buildHoloRoom(HOLO_ALIGNMENT);
  if (solidRoom) roomScene.environment = solidRoom.userData.environment;
  roomScene.add(room);
  const roomCamera = new THREE.PerspectiveCamera();
  renderer.compile(roomScene, roomCamera);
  const width = right - left, height = top - bottom, centre = [(left + right) / 2, (bottom + top) / 2];
  const field = { value: 1 }, open = { value: 1 }, arriving = { value: 0 }, exposure = { value: 1 };
  const lightColor = { value: new THREE.Color(FIELD) }, rimColor = { value: new THREE.Color(RIM) };
  // Without an arrival the pane is the plain R5 view. During the arrival the real glass first fills with
  // a teal light field from its centre (the destination, readable from the hero), then the field opens
  // like an iris onto the hologram room as the camera closes in. A cold rim holds the frame throughout.
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height)
    .translate(centre[0], centre[1], innerGlass), new THREE.ShaderMaterial({
    uniforms: {
      roomView: { value: target.texture }, field, open, arriving, lightColor, rimColor, exposure,
      halfSize: { value: new THREE.Vector2(width / 2, height / 2) },
    },
    side: THREE.BackSide,
    vertexShader: `
      varying vec4 clipPosition;
      varying vec2 paneOffset;
      void main() {
        paneOffset = position.xy - vec2(${centre[0].toFixed(4)}, ${centre[1].toFixed(4)});
        clipPosition = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = clipPosition;
      }`,
    fragmentShader: `
      uniform sampler2D roomView;
      uniform float field, open, arriving, exposure;
      uniform vec2 halfSize;
      uniform vec3 lightColor, rimColor;
      varying vec4 clipPosition;
      varying vec2 paneOffset;
      void main() {
        vec2 uv = .5 * (clipPosition.xy / clipPosition.w + 1.);
        vec3 room = texture2D(roomView, uv).rgb;
        if (arriving < .5) { gl_FragColor = vec4(room, 1.); return; }
        // The room canvas indoors shows these colours directly. The city instead applies exposure, Neutral tone
        // mapping (whose toe subtracts the darkest channel) and its shadow grade from src/main.ts (saturation
        // 1.08, contrast 1.12 about .45, cool shadow tint). Undo them in reverse so the glass is no seam;
        // check.mjs compares the brightness on both sides.
        vec3 display = sRGBTransferOETF(vec4(room, 1.)).rgb / vec3(.96, .99, 1.03);
        display = (display - .45) / 1.12 + .45;
        float luma = dot(display, vec3(.2126, .7152, .0722));
        display = luma + (display - luma) / 1.08;
        room = sRGBTransferEOTF(vec4(clamp(display, 0., 1.), 1.)).rgb;
        float darkest = min(room.r, min(room.g, room.b));
        room = (room + (darkest < .04 ? .4 * sqrt(max(darkest, 0.)) - darkest : .04)) / exposure;
        // Rounded-square iris in pane units: 0 at the centre, about 1.12 in the corners.
        vec2 q = abs(paneOffset) / halfSize;
        float iris = pow(pow(q.x, 6.) + pow(q.y, 6.), 1. / 6.);
        float px = max(fwidth(iris), 1e-4);
        float lit = 1. - smoothstep(field * 1.2 - px, field * 1.2 + px, iris);
        float hole = 1. - smoothstep(open * 1.2 - px, open * 1.2 + px, iris);
        // A hot edge leads each front; it fades once the front reaches the frame.
        float lead = (px * 2. + .015);
        float edge = max(exp(-pow((iris - field * 1.2) / lead, 2.)) * (1. - smoothstep(.85, 1., field)),
          exp(-pow((iris - open * 1.2) / lead, 2.)) * smoothstep(0., .05, open) * (1. - smoothstep(.85, 1., open)));
        // The frame band is at least ~2.5 px, so the pane reads as a lit window from the hero shot.
        vec2 border = halfSize - abs(paneOffset);
        float frameEdge = min(border.x, border.y);
        float rim = (1. - smoothstep(0., max(fwidth(frameEdge) * 2.5, .1), frameEdge)) * smoothstep(0., .35, field);
        vec3 light = lightColor * (.75 + .25 * smoothstep(0., 1., iris));
        vec3 color = mix(light, room, hole);
        float glow = max(edge, rim);
        gl_FragColor = vec4(mix(color * lit, rimColor, glow), max(lit, glow));
      }`,
  }));
  pane.name = 'holo-opening-window';
  pane.matrixAutoUpdate = false;
  pane.matrix.copy(frame);
  pane.visible = false;
  scene.add(pane);
  const paneBounds = new THREE.Box3().setFromObject(pane);

  // Teal strips on the mullions, sill and head of the same curtain-wall row: a ring runs out from the pane
  // along the real window grid. Each strip keeps at least ~1.5 px so it reads on the pale facade.
  const ripple = { value: 0 }, strength = { value: 0 }, pixel = { value: .001 };
  const bay = width + .34, reach = RIPPLE_BAYS * bay + .17;
  // Proud of the glass so the city's own mullions do not swallow them.
  const proud = -.3;
  const strips: number[] = [], across: number[] = [];
  const strip = (ax: number, ay: number, bx: number, by: number) => {
    const [nx, ny] = ax === bx ? [1, 0] : [0, 1];
    for (const [x, y, side] of [[ax, ay, -1], [bx, by, -1], [bx, by, 1], [ax, ay, -1], [bx, by, 1], [ax, ay, 1]]) {
      strips.push(x, y, proud);
      across.push(nx * side, ny * side);
    }
  };
  for (let k = 0; k <= RIPPLE_BAYS; k++) {
    for (const x of [left - .17 - k * bay, right + .17 + k * bay]) strip(x, bottom - .26, x, top + .32);
  }
  for (const y of [bottom - .13, top + .16]) strip(left - reach, y, right + reach, y);
  const facadeGeometry = new THREE.BufferGeometry();
  facadeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(strips, 3));
  facadeGeometry.setAttribute('across', new THREE.Float32BufferAttribute(across, 2));
  const facade = new THREE.Mesh(facadeGeometry, new THREE.ShaderMaterial({
    uniforms: { ripple, strength, pixel, color: lightColor, hot: rimColor },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 across;
      uniform float pixel;
      varying float along;
      void main() {
        along = abs(position.x - ${centre[0].toFixed(4)});
        float distanceToEye = length((modelViewMatrix * vec4(position, 1.)).xyz);
        vec3 widened = position + vec3(across * max(.06, distanceToEye * pixel * .8), 0.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(widened, 1.);
      }`,
    fragmentShader: `
      uniform float ripple, strength;
      uniform vec3 color, hot;
      varying float along;
      void main() {
        float front = exp(-pow((along - ripple) / 4., 2.));
        float trail = .35 * smoothstep(ripple + 2., ripple - 6., along);
        float alpha = strength * max(front, trail) * exp(-along / 26.);
        gl_FragColor = vec4(mix(color, hot, front), alpha);
      }`,
  }));
  facade.name = 'holo-opening-facade-field';
  facade.matrixAutoUpdate = false;
  facade.matrix.copy(frame);
  facade.frustumCulled = false;
  facade.visible = false;
  scene.add(facade);

  // A soft teal halo marks the pane while it is still only a few pixels in the hero shot.
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const haloPaint = haloCanvas.getContext('2d')!;
  const gradient = haloPaint.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(223,243,255,1)');
  gradient.addColorStop(.18, 'rgba(127,214,196,.75)');
  gradient.addColorStop(1, 'rgba(127,214,196,0)');
  haloPaint.fillStyle = gradient;
  haloPaint.fillRect(0, 0, 128, 128);
  const haloMap = new THREE.CanvasTexture(haloCanvas);
  haloMap.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, sizeAttenuation: false, depthWrite: false, transparent: true }));
  halo.name = 'holo-opening-halo';
  halo.position.set(centre[0], centre[1], -.6).applyMatrix4(frame);
  halo.visible = false;
  scene.add(halo);

  const trail = trailPoints ? buildTrail(trailPoints, frame, pixel, { left, right, bottom, top }) : null;
  if (trail) scene.add(trail.mesh);

  const eye = new THREE.Vector3(), size = new THREE.Vector2();
  const frustum = new THREE.Frustum(), cameraProjection = new THREE.Matrix4();
  const frameRotation = new THREE.Quaternion().setFromRotationMatrix(inverseFrame);
  let active = false, time = 0, reveal: PortalReveal | null = null;
  return {
    pane, trail: trail?.mesh,
    setActive(value: boolean, at = 0, arrival: PortalReveal | null = null) { active = value; time = at; reveal = arrival; },
    render(camera: THREE.PerspectiveCamera) {
      camera.updateMatrixWorld();
      eye.copy(camera.position).applyMatrix4(inverseFrame);
      const inside = active && eye.z > 0;
      arriving.value = Number(Boolean(reveal));
      exposure.value = renderer.toneMappingExposure;
      // Blend only during the arrival; R5's look-back keeps the opaque pane and its draw order.
      if (pane.material.transparent !== Boolean(reveal)) {
        pane.material.transparent = Boolean(reveal);
        pane.material.needsUpdate = true;
      }
      field.value = reveal ? reveal.field : 1;
      open.value = reveal ? reveal.open : 1;
      ripple.value = reveal?.ripple ?? 0;
      strength.value = reveal ? reveal.field * (1 - reveal.open) : 0;
      // Metres per pixel at unit distance, for the strips' minimum width.
      pixel.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(1, renderer.getDrawingBufferSize(size).y);
      facade.visible = active && !inside && strength.value > 0;
      if (trail) trail.update(active && !reveal ? time : 0);
      halo.material.opacity = reveal?.halo ?? 0;
      halo.scale.setScalar(.07 + .05 * (reveal?.halo ?? 0));
      halo.visible = active && !inside && halo.material.opacity > 0;
      if (active && !inside) {
        frustum.setFromProjectionMatrix(cameraProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      }
      pane.visible = active && !inside && field.value > 0 && frustum.intersectsBox(paneBounds);
      if (pane.visible) {
        room.userData.update(time, reveal);
        renderer.getDrawingBufferSize(size);
        if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
        roomCamera.position.copy(eye);
        roomCamera.quaternion.copy(camera.quaternion).premultiply(frameRotation);
        roomCamera.projectionMatrix.copy(camera.projectionMatrix);
        roomCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);

        // This view shares the city camera, but its depth is resolved inside the room.
        const previousTarget = renderer.getRenderTarget();
        renderer.setRenderTarget(target);
        renderer.render(roomScene, roomCamera);
        renderer.setRenderTarget(previousTarget);
      }
    },
  };
}

// The venue's blue route strip, carried on out of the window to hero: a camera-facing ribbon, each point lighting at its
// `born` time. The newest stretch burns hot and cools to a steady blue with pulses; the whole trail fades before hero settles.
const TRAIL_FADE = [10.8, 12.2], TRAIL_RING_START = 6.85;
function buildTrail(points: number[], frame: THREE.Matrix4, pixel: { value: number }, bounds: PortalConfig['bounds']) {
  const count = points.length / 4;
  const position: number[] = [], tangent: number[] = [], side: number[] = [], born: number[] = [], index: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1) * 4, b = Math.min(count - 1, i + 1) * 4;
    const tx = points[b] - points[a], ty = points[b + 1] - points[a + 1], tz = points[b + 2] - points[a + 2];
    for (const s of [-1, 1]) {
      position.push(points[i * 4], points[i * 4 + 1], points[i * 4 + 2]);
      tangent.push(tx, ty, tz);
      side.push(s);
      born.push(points[i * 4 + 3]);
    }
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tangent3', new THREE.Float32BufferAttribute(tangent, 3));
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
  geometry.setAttribute('born', new THREE.Float32BufferAttribute(born, 1));
  geometry.setIndex(index);
  const time = { value: 0 };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { time, pixel, boost: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec3 tangent3;
      attribute float side, born;
      uniform float pixel;
      uniform float boost;
      varying float vSide, vBorn;
      void main() {
        vSide = side; vBorn = born;
        vec4 view = modelViewMatrix * vec4(position, 1.);
        vec3 along = (modelViewMatrix * vec4(tangent3, 0.)).xyz;
        vec3 across = normalize(cross(along, view.xyz) + vec3(1e-6));
        // 16 cm in the air (the camera flies 1.2 m over it), never thinner than ~8 px on screen.
        view.xyz += across * side * max(.08, -view.z * pixel * 4.) * boost;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time, boost;
      varying float vSide, vBorn;
      void main() {
        float age = time - vBorn;
        if (age < 0.) discard;
        float core = exp(-vSide * vSide * 3.);
        // Hot as it lights, then a pulse runs outward every 1.4 s.
        float hot = exp(-age * 5.) + .8 * exp(-mod(age, 1.4) * 7.) * step(.5, age);
        float fade = 1. - smoothstep(${TRAIL_FADE[0].toFixed(1)}, ${TRAIL_FADE[1].toFixed(1)}, time);
        vec3 color = mix(vec3(.18, .48, 1.), vec3(.8, .9, 1.), hot * core);
        gl_FragColor = vec4(color * (1.6 + 3. * hot) * boost * core * fade, 1.);
      }`,
  }));
  mesh.name = 'holo-opening-trail';
  mesh.frustumCulled = false;

  // The same blue on the city's own mullions, sill and head round the pane: the indoor frame ring sits behind them,
  // so from outside the frame is lit here. A short flash runs round it as the trail leaves.
  const { left, right, bottom, top } = bounds;
  const l = left - .17, r = right + .17, b = bottom - .13, h = top + .16, z = -.8;
  const loop = [[l, b], [r, b], [r, h], [l, h], [l, b]];
  const ringPosition: number[] = [], ringTangent: number[] = [], ringSide: number[] = [], ringBorn: number[] = [], ringIndex: number[] = [];
  const perimeter = 2 * (r - l + h - b);
  let run = 0;
  loop.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = loop[i], length = Math.hypot(x1 - x0, y1 - y0);
    for (const [x, y, at] of [[x0, y0, run], [x1, y1, run + length]]) {
      for (const s of [-1, 1]) {
        ringPosition.push(x, y, z); ringTangent.push(x1 - x0, y1 - y0, 0); ringSide.push(s);
        ringBorn.push(TRAIL_RING_START + .45 * at / perimeter);
      }
    }
    const k = i * 4;
    ringIndex.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    run += length;
  });
  const ringGeometry = new THREE.BufferGeometry();
  ringGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ringPosition, 3));
  ringGeometry.setAttribute('tangent3', new THREE.Float32BufferAttribute(ringTangent, 3));
  ringGeometry.setAttribute('side', new THREE.Float32BufferAttribute(ringSide, 1));
  ringGeometry.setAttribute('born', new THREE.Float32BufferAttribute(ringBorn, 1));
  ringGeometry.setIndex(ringIndex);
  // Wider and brighter than the trail: it has to read against the pale facade from the look-back and the pull-back.
  const ringMaterial = (mesh.material as THREE.ShaderMaterial).clone();
  ringMaterial.uniforms = { time, pixel, boost: { value: 1.7 } };
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.name = 'holo-opening-frame-ring';
  ring.frustumCulled = false;

  const group = new THREE.Group();
  group.name = 'holo-opening-exit-light';
  group.matrixAutoUpdate = false;
  group.matrix.copy(frame);
  group.visible = false;
  group.add(mesh, ring);
  return {
    mesh: group,
    update(t: number) {
      time.value = t;
      group.visible = t > TRAIL_RING_START && t < TRAIL_FADE[1];
    },
  };
}
