// The guest iPad must never zoom (rex 2026-12-20: a double tap zoomed the page in and it could not be zoomed back out, because the
// hologram stage takes every touch). guest.html's viewport already says maximum-scale=1 and user-scalable=no, but iOS Safari lets
// people zoom anyway for accessibility, so the page also cancels Safari's pinch and double-tap gestures and, if a zoom still gets
// through, snaps back to 1. The page's own taps, drags and the tour's turn use pointer events, which none of this touches.
const LOCKED = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no';

export function preventZoom() {
  const block = (event: Event) => event.preventDefault();
  // Safari-only pinch events: cancelling them stops the page zoom, not the pointer events underneath.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, block, { passive: false });
  // iPadOS desktop-class Safari zooms on a double tap that reaches dblclick; the guest page uses no double click.
  document.addEventListener('dblclick', block, { passive: false });
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]'), viewport = window.visualViewport;
  if (!meta || !viewport) return;
  let timer = 0;
  viewport.addEventListener('resize', () => {
    if (viewport.scale <= 1.01 || timer) return;
    // Zoomed after all: rewriting the viewport tag makes Safari lay the page out again at scale 1.
    timer = window.setTimeout(() => {
      timer = 0;
      if (viewport.scale <= 1.01) return;
      meta.content = 'width=device-width,initial-scale=1';
      requestAnimationFrame(() => { meta.content = LOCKED; });
    }, 400);
  });
}
