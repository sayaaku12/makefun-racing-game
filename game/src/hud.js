// HUD: everything the driver needs, drawn on the canvas so every screenshot carries
// it — lap counter, speed, position, lap times, boost meter, standings, minimap.
// One job: overlay drawing, never game logic.
import { VIEW_W, VIEW_H, KMH_PER_PX, LAPS, CAR } from './config.js';
import { CENTRELINE, TRACK_COUNT, START_INDEX } from './track.js';
import { raceOrder } from './physics.js';

/** "1:23.45" from seconds; "--:--.--" when null. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

/** The full race HUD. `world` carries cars, raceTime, and the player's standing. */
export function drawHud(ctx, world) {
  const player = world.cars[0];
  const order = raceOrder(world.cars);
  const position = order.indexOf(player) + 1;
  const speedKmh = Math.round(Math.abs(player.speed) * KMH_PER_PX);

  // --- top-left: lap counter + lap times ---
  panel(ctx, 16, 14, 250, 108);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 50);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`LAST  ${formatTime(player.lapTimes[player.lapTimes.length - 1])}`, 30, 80);
  ctx.fillText(`BEST  ${formatTime(player.bestLap)}`, 30, 103);

  // --- top-centre: position ---
  panel(ctx, VIEW_W / 2 - 78, 14, 156, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(ORDINALS[position - 1], VIEW_W / 2, 50);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`OF ${world.cars.length}  •  ${world.trackName}`, VIEW_W / 2, 70);

  // --- top-right: speed + boost ---
  panel(ctx, VIEW_W - 266, 14, 250, 108);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(`${speedKmh}`, VIEW_W - 78, 66);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('km/h', VIEW_W - 30, 66);
  // Boost meter: three charge pips + a fill bar while boosting.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('BOOST  [SPACE]', VIEW_W - 252, 92);
  for (let i = 0; i < CAR.boostCharges; i += 1) {
    ctx.fillStyle = i < player.boostCharges ? '#22d3ee' : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 122 + i * 26, 78, 20, 16, 4);
    ctx.fill();
  }
  if (player.boostTime > 0) {
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(VIEW_W - 252, 104, 222 * (player.boostTime / CAR.boostSeconds), 6);
  }

  drawStandings(ctx, world, order);
  drawMinimap(ctx, world);
}

function drawStandings(ctx, world, order) {
  panel(ctx, 16, VIEW_H - 158, 210, 142);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('STANDINGS', 30, VIEW_H - 132);
  order.forEach((car, i) => {
    const y = VIEW_H - 108 + i * 22;
    ctx.fillStyle = car.spec.body;
    ctx.beginPath();
    ctx.arc(34, y - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#ffd23e' : '#ffffff';
    ctx.font = i === 0 ? '800 15px system-ui, sans-serif' : '600 15px system-ui, sans-serif';
    const gap = i === 0 ? '' : `  +${((order[0].progress - car.progress) / 420).toFixed(1)}s`;
    ctx.fillText(`${i + 1}. ${car.name}${gap}`, 48, y);
  });
}

function drawMinimap(ctx, world) {
  const w = 216;
  const h = 148;
  const x0 = VIEW_W - w - 16;
  const y0 = VIEW_H - h - 16;
  panel(ctx, x0, y0, w, h);
  const sx = (w - 24) / 2600;
  const sy = (h - 24) / 1800;
  const s = Math.min(sx, sy);
  const ox = x0 + (w - 2600 * s) / 2;
  const oy = y0 + (h - 1800 * s) / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= TRACK_COUNT; i += 1) {
    const p = CENTRELINE.points[i % TRACK_COUNT];
    const px = ox + p[0] * s;
    const py = oy + p[1] * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Start line tick on the minimap.
  const sp = CENTRELINE.points[START_INDEX];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + sp[0] * s - 5, oy + sp[1] * s);
  ctx.lineTo(ox + sp[0] * s + 5, oy + sp[1] * s);
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = car.spec.body;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.spec.player ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.spec.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('APEX CIRCUIT', x0 + 10, y0 + 14);
}

/** The 3-2-1-GO lights, drawn big over the centre of the screen. */
export function drawCountdown(ctx, secondsLeft) {
  const step = secondsLeft > 2.4 ? 3 : secondsLeft > 1.2 ? 2 : secondsLeft > 0 ? 1 : 0;
  const cx = VIEW_W / 2;
  const cy = 210;
  ctx.fillStyle = 'rgba(8, 12, 20, 0.66)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy - 66, 300, 132, 14);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = step !== 0 && i < 4 - step;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(cx - 84 + i * 84, cy - 6, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = step === 0 ? '#37e08a' : '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(step === 0 ? 'GO!' : `${step}`, cx, cy + 56);
}

/** A small "PAUSED — press P to resume" banner. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Press P or Esc to resume', VIEW_W / 2, VIEW_H / 2 + 28);
}
