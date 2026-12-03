// Interactive play-test: click START, drive with real keyboard input, check the
// countdown, lap counter, boost, pause, and that no errors appear. Prints a report.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 8124;
const server = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: import.meta.dirname, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', resolve));

const browser = await chromium.launch();
const report = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) errors.push(`external: ${r.url()}`); });

  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const titleScreen = await page.evaluate(() => window.__apex.screen);
  report.push(`title screen: ${titleScreen}`);

  // Click START RACE (canvas coords: centre, y 500..564).
  await page.mouse.click(640, 532);
  await page.waitForTimeout(400);
  report.push(`after click: ${await page.evaluate(() => window.__apex.screen)} (expect countdown)`);

  // Wait out the countdown, then drive with a closed loop over real keys:
  // hold Up, steer left/right following the autopilot's hint.
  await page.waitForTimeout(3600);
  report.push(`after countdown: ${await page.evaluate(() => window.__apex.screen)} (expect race)`);
  await page.keyboard.down('ArrowUp');
  const steerLoop = setInterval(async () => {
    const hint = await page.evaluate(() => window.__apex.steerHint ?? 0).catch(() => 0);
    if (hint < -0.15) { await page.keyboard.down('ArrowLeft'); await page.keyboard.up('ArrowRight'); }
    else if (hint > 0.15) { await page.keyboard.down('ArrowRight'); await page.keyboard.up('ArrowLeft'); }
    else { await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowRight'); }
  }, 120);
  await page.waitForTimeout(5000);
  const mid = await page.evaluate(() => {
    const w = window.__apex;
    return { speed: Math.round(w.cars[0].speed), lap: w.cars[0].lap, progress: Math.round(w.cars[0].progress), screen: w.screen };
  });
  report.push(`driving 5s: speed=${mid.speed} lap=${mid.lap} progress=${mid.progress}px screen=${mid.screen}`);

  // Boost: hold Space, speed should jump above the 560 top speed.
  await page.keyboard.down('Space');
  await page.waitForTimeout(900);
  const boosted = await page.evaluate(() => ({ speed: Math.round(window.__apex.cars[0].speed), charges: window.__apex.cars[0].boostCharges }));
  await page.keyboard.up('Space');
  report.push(`boost: speed=${boosted.speed} (top 560, boost top 740) charges left=${boosted.charges}`);

  // Steering: hold left for a second, the heading must change.
  clearInterval(steerLoop);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowRight');
  const angleBefore = await page.evaluate(() => window.__apex.cars[0].angle);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowLeft');
  const angleAfter = await page.evaluate(() => window.__apex.cars[0].angle);
  report.push(`steer left: angle ${angleBefore.toFixed(2)} -> ${angleAfter.toFixed(2)} rad`);

  // Keep driving to finish lap 1.
  await page.waitForTimeout(12000);
  const lap1 = await page.evaluate(() => ({ lap: window.__apex.cars[0].lap, times: window.__apex.cars[0].lapTimes.map((t) => t.toFixed(1)) }));
  report.push(`after ~18s driving: lap=${lap1.lap} lapTimes=[${lap1.times.join(', ')}]`);

  // Pause.
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  const paused = await page.evaluate(() => window.__apex.paused);
  await page.screenshot({ path: '/tmp/apex-pause.jpg', type: 'jpeg', quality: 85 });
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  report.push(`pause toggles: ${paused} (expect true), resumed: ${await page.evaluate(() => !window.__apex.paused)}`);

  await page.screenshot({ path: '/tmp/apex-drive.jpg', type: 'jpeg', quality: 85 });
  report.push(`errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  await page.close();
} finally {
  await browser.close();
  server.kill();
}
console.log(report.join('\n'));
