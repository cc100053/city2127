import assert from 'node:assert/strict';

// Exercise the real guest startup and retry path, which &dev-hand bypasses.
// Hold one half of the first attempt until the second camera is playing.
export async function checkHandRecovery(browser, base) {
  for (const firstFailure of ['camera', 'worker']) {
    const page = await browser.newPage();
    try {
      await page.addInitScript(first => {
        const state = window.recovery = { cameras: 0, workers: 0, streams: [], frames: 0 };
        const delayed = new Promise(resolve => { state.release = resolve; });
        navigator.mediaDevices.getUserMedia = async () => {
          if (++state.cameras === 1) {
            if (first === 'camera') throw new Error('camera busy');
            await delayed;
          }
          const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
          const stream = canvas.captureStream(15);
          setInterval(() => ctx.fillRect(0, 0, 10, 10), 66);
          state.streams.push(stream);
          return stream;
        };
        window.Worker = class {
          terminate() { this.closed = true; }
          async postMessage(msg) {
            if (msg.type === 'init') {
              if (++state.workers === 1) {
                if (first === 'camera') await delayed;
                if (!this.closed) this.onmessage({ data: { type: 'error', message: 'init failed', fatal: true } });
              } else this.onmessage({ data: { type: 'ready', delegate: 'GPU' } });
            } else if (msg.type === 'frame') {
              msg.bitmap.close();
              state.frames++;
              this.onmessage({ data: { type: 'result', id: msg.id, t: msg.t, landmarks: [], world: [], width: 300, height: 150, inferMs: 1 } });
            }
          }
        };
      }, firstFailure);
      await page.goto(base + '/guest?station=A&hand&noscan');
      await page.waitForFunction(() => recovery.cameras === 2 && !document.querySelector('.hand-layer.is-failed'), null, { timeout: 10000 });
      await page.evaluate(() => window.recovery.release());
      if (firstFailure === 'worker') await page.waitForFunction(() => recovery.streams.length === 2);
      const result = await page.evaluate(() => {
        const { workers, streams } = window.recovery;
        return { workers, live: streams.map(s => s.active), current: streams[0] === document.querySelector('.hand-video').srcObject };
      });
      assert.deepEqual(result, { workers: 2, live: firstFailure === 'worker' ? [true, false] : [true], current: true }, firstFailure);
      await page.waitForFunction(() => recovery.frames >= 2, null, { timeout: 5000 });
      console.log('PASS hand recovery after first failure in', firstFailure);
    } finally { await page.close(); }
  }
}
