// Exhibition screens must not dim. Safari releases the lock when the page is hidden, so it is re-requested on return and on the next
// touch; browsers without it, and pages on plain http, keep their own sleep setting.
let lock: WakeLockSentinel | null = null;
async function request() {
  if (lock || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch { /* Not allowed yet (no user activation, low power); the next touch retries. */ }
}
export function keepScreenAwake() {
  document.addEventListener('visibilitychange', () => void request());
  document.addEventListener('pointerdown', () => void request());
  void request();
}
export const staysAwake = () => lock !== null;
