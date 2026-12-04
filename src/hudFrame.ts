// Decorative HUD chrome (static, aria-hidden) shared by the shared screen's text panels; style.css draws and positions it.
// Only the live mark and the top tabs remain (owner 2026-12-04): invented status numbers and spinning gauges read as data.
export function addHudChrome(panel: HTMLElement) {
  const status = document.createElement('div'), deco = document.createElement('div');
  status.className = 'hud-status';
  status.innerHTML = '<span class="hud-live"><i></i>ライブ</span>';
  deco.className = 'hud-deco';
  deco.innerHTML = '<i class="hud-tabs"><b></b><b></b><b></b></i>';
  for (const node of [status, deco]) node.setAttribute('aria-hidden', 'true');
  panel.append(status, deco);
}
