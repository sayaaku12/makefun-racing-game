// Probe: hold ArrowUp from the grid and sample the player car every second.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 8125;
const server = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: import.meta.dirname, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', resolve));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await page.mouse.click(640, 532);
  await page.waitForTimeout(3800);
  await page.keyboard.down('ArrowUp');
  for (let s = 1; s <= 8; s += 1) {
    await page.waitForTimeout(1000);
    const st = await page.evaluate(() => {
      const c = window.__apex.cars[0];
      return { speed: Math.round(c.speed), x: Math.round(c.x), y: Math.round(c.y), angle: c.angle.toFixed(2), offTrack: c.offTrack, idx: c.trackIndex, progress: Math.round(c.progress), steer: c.steer };
    });
    console.log(`t=${s}s`, JSON.stringify(st));
  }
  await page.keyboard.up('ArrowUp');
} finally {
  await browser.close();
  server.kill();
}
