import * as THREE from 'three';
import { buildHoloRoom, HOLO_ALIGNMENT, HOLO_BACKDROP } from './holoRoom.js';

type PortalConfig = {
  windowToCity: number[];
  bounds: { left: number; right: number; bottom: number; top: number };
};

/** The room seen through Fuji's original pane, with city depth in front of the pane. */
export function buildHoloPortal(scene: THREE.Scene, renderer: THREE.WebGLRenderer,
  { windowToCity, bounds: { left, right, bottom, top } }: PortalConfig) {
  const frame = new THREE.Matrix4().fromArray(windowToCity);
  const inverseFrame = frame.clone().invert();
  // Use the inner glass face so the original mullions and reveals can cover the view.
  const innerGlass = .108;
  const exterior = new THREE.Plane(new THREE.Vector3(0, 0, -1), innerGlass).applyMatrix4(frame);
  const cityClipping = renderer.clippingPlanes;
  const innerClip = [...cityClipping, exterior];
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const roomScene = new THREE.Scene();
  roomScene.background = new THREE.Color(HOLO_BACKDROP);
  // Build in the iframe so Three.js sees its own realm's typed buffers and textures.
  const room = buildHoloRoom(HOLO_ALIGNMENT);
  roomScene.add(room);
  const roomCamera = new THREE.PerspectiveCamera();
  renderer.compile(roomScene, roomCamera);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(right - left, top - bottom)
    .translate((left + right) / 2, (bottom + top) / 2, innerGlass), new THREE.ShaderMaterial({
    uniforms: { roomView: { value: target.texture } },
    side: THREE.BackSide,
    vertexShader: `
      varying vec4 clipPosition;
      void main() {
        clipPosition = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = clipPosition;
      }`,
    fragmentShader: `
      uniform sampler2D roomView;
      varying vec4 clipPosition;
      void main() {
        vec2 uv = .5 * (clipPosition.xy / clipPosition.w + 1.);
        gl_FragColor = vec4(texture2D(roomView, uv).rgb, 1.);
      }`,
  }));
  pane.name = 'holo-opening-window';
  pane.matrixAutoUpdate = false;
  pane.matrix.copy(frame);
  pane.visible = false;
  scene.add(pane);
  const paneBounds = new THREE.Box3().setFromObject(pane);

  const eye = new THREE.Vector3(), size = new THREE.Vector2();
  const frustum = new THREE.Frustum(), cameraProjection = new THREE.Matrix4();
  const frameRotation = new THREE.Quaternion().setFromRotationMatrix(inverseFrame);
  let active = false, time = 0;
  return {
    pane,
    setActive(value: boolean, at = 0) { active = value; time = at; },
    render(camera: THREE.PerspectiveCamera) {
      camera.updateMatrixWorld();
      eye.copy(camera.position).applyMatrix4(inverseFrame);
      const inside = active && eye.z > 0;
      if (active && !inside) {
        frustum.setFromProjectionMatrix(cameraProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      }
      pane.visible = active && !inside && frustum.intersectsBox(paneBounds);
      if (pane.visible) {
        room.userData.update(time);
        renderer.getDrawingBufferSize(size);
        if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
        roomCamera.position.copy(eye);
        roomCamera.quaternion.copy(camera.quaternion).premultiply(frameRotation);
        roomCamera.projectionMatrix.copy(camera.projectionMatrix);
        roomCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);

        // This view shares the city camera, but its depth is resolved inside the room.
        const previousTarget = renderer.getRenderTarget();
        renderer.clippingPlanes = cityClipping;
        renderer.setRenderTarget(target);
        renderer.render(roomScene, roomCamera);
        renderer.setRenderTarget(previousTarget);
      }
      renderer.clippingPlanes = inside ? innerClip : cityClipping;
    },
  };
}
