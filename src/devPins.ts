// DEV road-audit pins (2026-12-04), in the free fly camera (`?showcase`, `?rotation`): P drops a numbered pin where the view centre meets
// the ground or a road, Shift+P shows or hides every pin. Each drop saves its number, point, camera pose and a JPEG of the frame through
// the Vite middleware (vite.config.ts → scripts/roadPins.mjs) into artifacts/road-audit/pins.json and pins.md, then a one-line note
// field opens (Enter saves it, empty Enter or Esc skips; the fly keys work again either way). Resolved pins are not drawn; `&pinsAll` draws them.
import * as T from 'three';

type Pin = { number: number; point: number[]; resolved: unknown };
const ROUTE = '/__road-audit/pins';
/** Ground and road finishes the look ray may land on (environment, street kit, urban fill, lot surrounds). */
const GROUND = /^(road|sidewalk|landscape|plaza|service_area|urban-fill-street|surround-warm-paving|surround-deck)$/;

function marker(pin: Pin) {
  const group = new T.Group(); group.name = `road-audit-pin-${pin.number}`;
  const colour = pin.resolved ? '#7d8a90' : '#ff5a36';
  const pole = new T.Mesh(new T.CylinderGeometry(.25, .25, 10, 8), new T.MeshBasicMaterial({ color: colour, depthTest: false, transparent: true, opacity: .85 }));
  pole.position.y = 5; pole.renderOrder = 999;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!; g.fillStyle = colour; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(pin.number), 64, 68);
  const label = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, sizeAttenuation: false }));
  label.scale.setScalar(.045); label.position.y = 11; label.renderOrder = 1000;
  group.add(pole, label); group.position.fromArray(pin.point);
  return group;
}

/** Mounts the pin tool; returns the hook main calls right after each composer render (the frame is still in the drawing buffer). */
export function mountPins(scene: T.Scene, camera: T.PerspectiveCamera, canvas: HTMLCanvasElement, showResolved: boolean) {
  const root = new T.Group(); root.name = 'road-audit-pins'; scene.add(root);
  const ray = new T.Raycaster(), centre = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  let highest = 0;
  const show = (pins: Pin[]) => { root.clear(); for (const p of pins) { highest = Math.max(highest, p.number); if (showResolved || !p.resolved) root.add(marker(p)); } };
  void fetch(ROUTE).then(r => r.json()).then(({ pins }) => show(pins)).catch(error => console.warn('road-audit pins: could not load', error));
  let pending: { point: number[]; position: number[]; direction: number[] } | null = null;

  const lookPoint = () => {
    ray.setFromCamera(centre, camera);
    const targets: T.Object3D[] = [];
    scene.traverseVisible(o => { const m = (o as T.Mesh).material; if ((o as T.Mesh).isMesh && !Array.isArray(m) && m && GROUND.test(m.name)) targets.push(o); });
    const first = ray.intersectObjects(targets, false)[0];
    return first ? first.point : ray.ray.intersectPlane(plane, hit);
  };
  const noteField = (number: number) => {
    const input = document.createElement('input');
    input.type = 'text'; input.maxLength = 300; input.placeholder = `ピン ${number} のメモ（任意）· Enter で保存 · Esc で閉じる`;
    input.setAttribute('aria-label', `ピン ${number} のメモ`);
    Object.assign(input.style, { position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)', width: 'min(520px, 80vw)', zIndex: '50',
      font: '15px system-ui, sans-serif', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ff5a36', background: 'rgba(255,255,255,.95)' });
    const close = () => input.blur(); // the blur handler removes the field; key events go back to the window's fly keys
    input.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      else if (e.key === 'Enter') {
        const note = input.value.trim();
        if (note) void fetch(`${ROUTE}/note`, { method: 'POST', body: JSON.stringify({ number, note }) }).catch(error => console.warn('road-audit pins: note not saved', error));
        close();
      }
    });
    input.addEventListener('blur', () => setTimeout(() => input.remove()));
    document.body.appendChild(input); input.focus();
  };

  addEventListener('keydown', e => {
    if (e.code !== 'KeyP' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    if (e.shiftKey) { root.visible = !root.visible; return; }
    const point = lookPoint(); if (!point) return;
    const direction = camera.getWorldDirection(new T.Vector3());
    pending = { point: point.toArray(), position: camera.position.toArray(), direction: direction.toArray() };
    root.visible = true;
    root.add(marker({ number: highest + 1, point: pending.point, resolved: null })); // the server numbers it; the list reloads after the save
  });

  return () => {
    if (!pending) return;
    const { point, position, direction } = pending; pending = null;
    const image = canvas.toDataURL('image/jpeg', .85);
    void fetch(ROUTE, { method: 'POST', body: JSON.stringify({ point, camera: { position, direction }, image, url: location.search }) })
      .then(r => r.json()).then(async pin => {
        if (pin.error) throw new Error(pin.error);
        show((await (await fetch(ROUTE)).json()).pins);
        console.info(`road-audit pin ${pin.number} at ${point.map(v => v.toFixed(1)).join(', ')} → ${pin.screenshot}`);
        noteField(pin.number);
      }).catch(error => console.warn('road-audit pins: not saved', error));
  };
}
