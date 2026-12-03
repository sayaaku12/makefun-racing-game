// Render: draw the world — grass, track, curbs, start line, boost pads, cars,
// tyre marks, sparks, speed lines — plus the title and results screens.
// One job: pixels. It never changes game state.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TRACK_HALF, LAPS, CARS, BOOST_PADS, CAR } from './config.js';
import { CENTRELINE, TRACK_COUNT, START_INDEX } from './track.js';
import { formatTime } from './hud.js';
import { raceOrder } from './physics.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Camera: follow the player, clamped inside the world, with shake offset. */
export function cameraFor(player, shake) {
  const scale = 0.82;
  const vw = VIEW_W / scale;
  const vh = VIEW_H / scale;
  let x = clamp(player.x - vw / 2, -80, WORLD_W - vw + 80);
  let y = clamp(player.y - vh / 2, -80, WORLD_H - vh + 80);
  if (shake > 0) {
    x += (Math.random() - 0.5) * shake * 14;
    y += (Math.random() - 0.5) * shake * 14;
  }
  return { x, y, scale };
}

function traceCentreline(ctx) {
  ctx.beginPath();
  for (let i = 0; i <= TRACK_COUNT; i += 1) {
    const p = CENTRELINE.points[i % TRACK_COUNT];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
}

function drawGrass(ctx, cam) {
  ctx.fillStyle = '#2f7a37';
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW_W / cam.scale + 80, VIEW_H / cam.scale + 80);
  // Mow stripes: alternating bands across the whole field.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = 0; y < WORLD_H; y += 240) ctx.fillRect(0, y, WORLD_W, 120);
  // A few trees outside the racing line, for scale.
  ctx.fillStyle = '#256b2c';
  for (const [tx, ty] of [[220, 300], [2380, 300], [220, 1650], [2450, 1600], [1300, 120], [1300, 1680], [120, 900], [2500, 700]]) {
    ctx.beginPath();
    ctx.arc(tx, ty, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d5a24';
    ctx.beginPath();
    ctx.arc(tx - 8, ty - 6, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#256b2c';
  }
}

function drawTrack(ctx) {
  // White edge, asphalt, then the centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = TRACK_HALF * 2 + 8;
  traceCentreline(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#3d434d';
  ctx.lineWidth = TRACK_HALF * 2;
  traceCentreline(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#4a515c';
  ctx.lineWidth = TRACK_HALF * 2 - 22;
  traceCentreline(ctx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  traceCentreline(ctx);
  ctx.stroke();
  ctx.setLineDash([]);

  // Red/white curbs on the outside of the two hairpins and the S-curves.
  for (let i = 0; i < TRACK_COUNT; i += 6) {
    const a0 = CENTRELINE.angles[i];
    const a1 = CENTRELINE.angles[(i + 6) % TRACK_COUNT];
    let turn = a1 - a0;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    if (Math.abs(turn) < 0.02) continue;
    const p = CENTRELINE.points[i];
    const side = turn > 0 ? 1 : -1;
    const nx = -Math.sin(a0) * side;
    const ny = Math.cos(a0) * side;
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e83a2e' : '#ffffff';
    ctx.save();
    ctx.translate(p[0] + nx * (TRACK_HALF - 2), p[1] + ny * (TRACK_HALF - 2));
    ctx.rotate(a0);
    ctx.fillRect(-14, -7, 28, 14);
    ctx.restore();
  }

  // Checkered start/finish line across the road.
  const sp = CENTRELINE.points[START_INDEX];
  const sa = CENTRELINE.angles[START_INDEX];
  ctx.save();
  ctx.translate(sp[0], sp[1]);
  ctx.rotate(sa);
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-14 + r * 14, -TRACK_HALF + c * (TRACK_HALF * 2 / 8), 14, TRACK_HALF * 2 / 8);
    }
  }
  ctx.restore();

  // Boost pads: glowing cyan chevrons on the straight.
  for (const pad of BOOST_PADS) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.save();
    ctx.translate(pad.x, pad.y);
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(-34, k * 44 - 16);
      ctx.lineTo(0, k * 44);
      ctx.lineTo(-34, k * 44 + 16);
      ctx.lineTo(-34, k * 44 + 6);
      ctx.lineTo(-14, k * 44);
      ctx.lineTo(-34, k * 44 - 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTyreMarks(ctx, marks) {
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + car.slip);
  const body = car.spec.body;
  const accent = car.spec.accent;
  // Wheels.
  ctx.fillStyle = '#14161a';
  const L = 34;
  const W = 18;
  for (const [wx, wy] of [[-L / 2 + 6, -W / 2 - 2], [L / 2 - 6, -W / 2 - 2], [-L / 2 + 6, W / 2 - 2], [L / 2 - 6, W / 2 - 2]]) {
    ctx.fillRect(wx, wy, 9, 6);
  }
  // Body silhouette by shape.
  ctx.fillStyle = body;
  ctx.beginPath();
  if (car.spec.shape === 'dart') {
    ctx.moveTo(L / 2 + 4, 0); ctx.lineTo(L / 2 - 8, -W / 2); ctx.lineTo(-L / 2, -W / 2 + 2);
    ctx.lineTo(-L / 2, W / 2 - 2); ctx.lineTo(L / 2 - 8, W / 2); ctx.closePath();
  } else if (car.spec.shape === 'box') {
    ctx.rect(-L / 2, -W / 2, L, W);
  } else if (car.spec.shape === 'long') {
    ctx.moveTo(L / 2 + 8, 0); ctx.lineTo(L / 2 - 4, -W / 2 + 2); ctx.lineTo(-L / 2, -W / 2 + 2);
    ctx.lineTo(-L / 2, W / 2 - 2); ctx.lineTo(L / 2 - 4, W / 2 - 2); ctx.closePath();
  } else if (car.spec.shape === 'wide') {
    ctx.moveTo(L / 2, -3); ctx.lineTo(L / 2 - 6, -W / 2 - 3); ctx.lineTo(-L / 2 + 4, -W / 2 - 3);
    ctx.lineTo(-L / 2, -W / 2 + 6); ctx.lineTo(-L / 2, W / 2 - 6); ctx.lineTo(-L / 2 + 4, W / 2 + 3);
    ctx.lineTo(L / 2 - 6, W / 2 + 3); ctx.lineTo(L / 2, 3); ctx.closePath();
  } else {
    ctx.moveTo(L / 2 - 2, -W / 2 + 4); ctx.lineTo(-L / 2 + 2, -W / 2 + 2); ctx.lineTo(-L / 2 + 2, W / 2 - 2);
    ctx.lineTo(L / 2 - 2, W / 2 - 4); ctx.closePath();
  }
  ctx.fill();
  // Cockpit + stripe.
  ctx.fillStyle = '#10131a';
  ctx.beginPath();
  ctx.roundRect(-6, -6, 14, 12, 4);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(-L / 2 + 2, -2, L - 10, 4);
  // Player marker: a white ring so the eye finds its own car.
  if (car.spec.player) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Barrier scrape sparks.
  if (car.sparks > 0) {
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'smoke' || p.kind === 'dust') {
      ctx.fillStyle = p.kind === 'smoke' ? `rgba(200,200,205,${0.35 * p.life})` : `rgba(160,130,90,${0.4 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (2 - p.life), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255,176,32,${p.life})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
      ctx.stroke();
    }
  }
}

function drawSpeedLines(ctx, speedRatio) {
  if (speedRatio < 0.62) return;
  const strength = (speedRatio - 0.62) / 0.38;
  ctx.strokeStyle = `rgba(255,255,255,${0.28 * strength})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const edge = i % 4;
    const t = (i * 97 + Math.floor(performance.now() / 16) * 13) % 100 / 100;
    let x1, y1, x2, y2;
    if (edge === 0) { x1 = t * VIEW_W; y1 = 0; x2 = x1; y2 = 46 + 60 * strength; }
    else if (edge === 1) { x1 = t * VIEW_W; y1 = VIEW_H; x2 = x1; y2 = VIEW_H - 46 - 60 * strength; }
    else if (edge === 2) { x1 = 0; y1 = t * VIEW_H; x2 = 46 + 60 * strength; y2 = y1; }
    else { x1 = VIEW_W; y1 = t * VIEW_H; x2 = VIEW_W - 46 - 60 * strength; y2 = y1; }
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

/** Draw the live world: camera transform, then track, marks, cars, particles. */
export function drawWorld(ctx, world) {
  const player = world.cars[0];
  const cam = cameraFor(player, world.shake);
  ctx.save();
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawGrass(ctx, cam);
  drawTrack(ctx);
  drawTyreMarks(ctx, world.marks);
  for (const car of world.cars) drawCar(ctx, car);
  drawParticles(ctx, world.particles);
  ctx.restore();
  const speedRatio = Math.abs(player.speed) / CAR.topSpeed;
  drawSpeedLines(ctx, speedRatio);
}

/** Title screen button rects (canvas coords) — shared with click handling. */
export function titleLayout() {
  const swatches = CARS.map((_, i) => ({ x: VIEW_W / 2 - 190 + i * 80, y: 400, w: 64, h: 64 }));
  return {
    swatches,
    start: { x: VIEW_W / 2 - 130, y: 500, w: 260, h: 64 },
  };
}

/** Title screen: name, car pick, controls, start button, over a live track view. */
export function drawTitle(ctx, world) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 76px system-ui, sans-serif';
  ctx.fillText('APEX CIRCUIT', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('3 LAPS  •  5 CARS  •  ONE CHECKERED LINE', VIEW_W / 2, 192);
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD to drive  •  SPACE to boost  •  P to pause', VIEW_W / 2, 240);
  ctx.fillText('Brake early for the hairpins — the S-curves reward it. Boost pads on the straight.', VIEW_W / 2, 268);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('PICK YOUR CAR — CLICK A SWATCH', VIEW_W / 2, 372);
  const layout = titleLayout();
  layout.swatches.forEach((r, i) => {
    ctx.fillStyle = CARS[i].body;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    if (world.selectedCar === i) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(CARS[i].name, r.x + r.w / 2, r.y + r.h + 20);
  });
  const s = layout.start;
  ctx.fillStyle = '#e83a2e';
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w, s.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('START RACE', VIEW_W / 2, s.y + 42);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('or press ENTER', VIEW_W / 2, s.y + 92);
}

/** Results screen after lap 3: final position, times, restart prompt. */
export function drawResults(ctx, world) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(8, 12, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = world.cars[0];
  const order = raceOrder(world.cars);
  const position = order.indexOf(player) + 1;
  const ordinals = ['1st', '2nd', '3rd', '4th', '5th'];
  ctx.textAlign = 'center';
  ctx.fillStyle = position === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText(position === 1 ? 'YOU WIN!' : `FINISH — ${ordinals[position - 1]}`, VIEW_W / 2, 150);
  ctx.fillStyle = '#cdd8ea';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`TOTAL TIME  ${formatTime(player.finishTime)}      BEST LAP  ${formatTime(player.bestLap)}`, VIEW_W / 2, 200);
  // Lap times.
  ctx.font = '600 19px system-ui, sans-serif';
  player.lapTimes.forEach((t, i) => {
    ctx.fillStyle = t === player.bestLap ? '#37e08a' : '#ffffff';
    ctx.fillText(`LAP ${i + 1}   ${formatTime(t)}`, VIEW_W / 2, 248 + i * 30);
  });
  // Full order.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('FINAL ORDER', VIEW_W / 2, 380);
  order.forEach((car, i) => {
    ctx.fillStyle = car.spec.player ? '#ffd23e' : '#ffffff';
    ctx.font = '600 18px system-ui, sans-serif';
    const t = car.finished ? formatTime(car.finishTime) : 'DNF';
    ctx.fillText(`${i + 1}. ${car.name}   ${t}`, VIEW_W / 2, 410 + i * 28);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again', VIEW_W / 2, 580);
}
