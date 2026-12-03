// Capture the four screenshots with Playwright: serve game/, load each ?shot=
// scene at 1280x720, wait for the staged frame, save a q85 JPEG, and record
// console errors and failed/external requests. Exits 1 on any page error.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const SHOTS = [
  { name: '1-race.jpg', query: '?shot=race&seed=1' },
  { name: '2-grid.jpg', query: '?shot=grid&seed=1' },
  { name: '3-drift.jpg', query: '?shot=drift&seed=1' },
  { name: '4-results.jpg', query: '?shot=results&seed=1' },
];
const PORT = 8123;
const BASE = `http://127.0.0.1:${PORT}/index.html`;

const server = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: import.meta.dirname, stdio: 'pipe' });
await new Promise((resolve) => server.stdout.on('data', resolve));

const browser = await chromium.launch();
const problems = [];
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });
    page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
    page.on('request', (r) => {
      if (!r.url().startsWith('http://127.0.0.1')) errors.push(`external request: ${r.url()}`);
    });
    await page.goto(BASE + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 85 });
    if (errors.length > 0) problems.push(`${shot.name}: ${errors.join(' | ')}`);
    console.log(`captured screenshots/${shot.name}${errors.length ? ` — PROBLEMS: ${errors.join(' | ')}` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

if (problems.length > 0) {
  console.error('CAPTURE PROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('all shots clean: 0 page errors, 0 console errors, 0 failed/external requests');
