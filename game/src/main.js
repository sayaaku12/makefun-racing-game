// APEX CIRCUIT — entry point. Owns the world object, the fixed-step loop, the
// screen state machine (title → countdown → race → results), and the screenshot
// staging hook (?shot=...&seed=1). Everything else lives in one-job modules.
import { VIEW_W, VIEW_H, STEP, COUNTDOWN_SECONDS, CARS, CAR } from './config.js';
import { makeRng } from './rng.js';
import { makeField, resetRace } from './car.js';
import { stepCar, resolveBump, raceOrder } from './physics.js';
import { driveCar } from './ai.js';
import { createInput } from './input.js';
import { AudioEngine } from './audio.js';
import { drawWorld, drawTitle, drawResults, titleLayout } from './render.js';
import { drawHud, drawCountdown, drawPaused } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const input = createInput(canvas);
const audio = new AudioEngine();

const world = {
  cars: makeField(),
  particles: [],
  marks: [],
  raceTime: 0,
  screen: 'title',
  countdownLeft: COUNTDOWN_SECONDS,
  resultsTimer: 0,
  shake: 0,
  trackName: 'APEX CIRCUIT',
  selectedCar: 0,
  paused: false,
  frozen: false,
  rng: makeRng(seed),

  reset() {
    this.rng = makeRng(seed);
    for (const car of this.cars) {
      if (!car.spec.player) {
        car.paceJitter = (this.rng() - 0.5) * 0.05;
        car.latOffset = (this.rng() - 0.5) * 64; // spread the pack across the road
      } else {
        car.latOffset = 0;
      }
    }
    resetRace(this.cars);
    this.particles = [];
    this.marks = [];
    this.raceTime = 0;
    this.countdownLeft = COUNTDOWN_SECONDS;
    this.resultsTimer = 0;
    this.shake = 0;
    this.paused = false;
  },

  beginRace() {
    this.reset();
    this.screen = 'countdown';
  },

  applyStep(car, drive, dt) {
    const events = stepCar(car, drive, dt, this.raceTime);
    if (events.hitBarrier) {
      this.shake = 1;
      this.spawnSparks(car.x, car.y);
      if (car.spec.player) audio.thud(true);
    }
    if (events.usedBoost && car.spec.player) audio.boost();
    if (events.hitPad && car.spec.player) audio.boost();
    if (events.lapDone && car.spec.player) audio.lapChime();
    if (car.drift && Math.abs(car.speed) > 380) this.leaveTyreMark(car);
    else car._markPrev = null; // stale marks draw a long line across the map
    if (car.offTrack && Math.abs(car.speed) > 150) this.spawnDust(car.x, car.y);
    return events;
  },

  spawnSparks(x, y) {
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 260;
      this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, size: 2 });
    }
  },

  spawnSmoke(x, y) {
    this.particles.push({ kind: 'smoke', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 1, size: 6 });
  },

  spawnDust(x, y) {
    this.particles.push({ kind: 'dust', x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 24, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.7, size: 5 });
  },

  leaveTyreMark(car) {
    const rearX = car.x - Math.cos(car.angle) * 14;
    const rearY = car.y - Math.sin(car.angle) * 14;
    const prev = car._markPrev;
    if (prev) {
      this.marks.push({ x1: prev.x, y1: prev.y, x2: rearX, y2: rearY, life: 1 });
      if (this.marks.length > 500) this.marks.shift();
      if (Math.random() < 0.5) this.spawnSmoke(rearX, rearY);
    }
    car._markPrev = { x: rearX, y: rearY };
  },

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.4;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const m of this.marks) m.life -= dt * 0.06;
    this.marks = this.marks.filter((m) => m.life > 0);
    this.shake = Math.max(0, this.shake - dt * 2.4);
  },
};

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function handleTitleClicks() {
  const layout = titleLayout();
  for (const click of input.takeClicks()) {
    audio.ensure();
    let hit = false;
    layout.swatches.forEach((r, i) => {
      if (pointInRect(click.x, click.y, r)) {
        world.selectedCar = i;
        world.cars[0].spec.body = CARS[i].body;
        world.cars[0].spec.accent = CARS[i].accent;
        hit = true;
      }
    });
    if (!hit && pointInRect(click.x, click.y, layout.start)) startRace();
  }
  if (input.pressed('Enter')) {
    audio.ensure();
    startRace();
  }
}

function startRace() {
  world.beginRace();
}

function stepRace(dt) {
  world.raceTime += dt;
  const running = world.cars.filter((c) => !c.finished);
  const mean = running.reduce((sum, c) => sum + c.progress, 0) / Math.max(1, running.length);
  const player = world.cars[0];
  for (const car of world.cars) {
    if (car.finished) continue;
    const drive = car.spec.player ? input.drive() : driveCar(car, mean);
    world.applyStep(car, drive, dt);
  }
  for (let a = 0; a < world.cars.length; a += 1) {
    for (let b = a + 1; b < world.cars.length; b += 1) {
      if (resolveBump(world.cars[a], world.cars[b], world.raceTime) && (world.cars[a].spec.player || world.cars[b].spec.player)) audio.thud(false);
    }
  }
  world.updateParticles(dt);
  const speedRatio = Math.abs(player.speed) / CAR.topSpeed;
  audio.engine(speedRatio, true);
  // Steering hint for play-tests: which way the autopilot would steer the player.
  world.steerHint = driveCar(player, mean).steer;
  if (player.finished) {
    world.resultsTimer += dt;
    if (world.resultsTimer > 4 || world.cars.every((c) => c.finished)) world.screen = 'results';
  }
}

let accumulator = 0;
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;

  if (world.screen === 'title') {
    handleTitleClicks();
  } else if (world.screen === 'countdown') {
    if (input.pressed('KeyP') || input.pressed('Escape')) world.paused = !world.paused;
    if (!world.paused) {
      world.countdownLeft -= dt;
      if (world.countdownLeft <= 0) world.screen = 'race';
    }
  } else if (world.screen === 'race') {
    if (input.pressed('KeyP') || input.pressed('Escape')) world.paused = !world.paused;
    if (!world.paused && !world.frozen) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepRace(STEP);
        accumulator -= STEP;
      }
    }
  } else if (world.screen === 'results') {
    if (input.pressed('KeyR') || input.takeClicks().length > 0) startRace();
  }

  render();
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (world.screen === 'title') {
    drawTitle(ctx, world);
  } else if (world.screen === 'results') {
    drawResults(ctx, world);
  } else {
    drawWorld(ctx, world);
    drawHud(ctx, world);
    if (world.screen === 'countdown') drawCountdown(ctx, Math.max(0, world.countdownLeft));
    if (world.paused) drawPaused(ctx);
  }
}

// --- boot ---
world.reset();
// A read-only handle for play-tests and the browser console; the game never needs it.
window.__apex = world;
if (shotName) {
  const screen = stageShot(shotName, world);
  world.screen = screen;
  world.frozen = true;
  render();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
