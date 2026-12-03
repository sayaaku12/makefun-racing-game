// APEX CIRCUIT track: a closed Catmull-Rom loop with a long bottom straight,
// a right-hand hairpin, S-curves across the top and a left-hand hairpin back down.
// One job: the centreline, distances on it, and "am I on the road?" queries.
import { TRACK_HALF } from './config.js';

// Control points, clockwise. The start/finish straight is the bottom edge (y = 1400).
const CONTROL = [
  [520, 1400], [980, 1400], [1560, 1400], [2120, 1400],
  [2380, 1280], [2460, 980], [2340, 690], [1980, 560],
  [1620, 760], [1290, 500], [940, 450], [610, 610],
  [410, 860], [350, 1150],
];
const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline once: points, per-point angle, cumulative length. */
function buildCentreline() {
  const points = [];
  const n = CONTROL.length;
  const per = SAMPLES / n;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < per; k += 1) points.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  const angles = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  const cum = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { points, angles, cum, length: cum[points.length] };
}

export const CENTRELINE = buildCentreline();
export const TRACK_COUNT = CENTRELINE.points.length;

/** Sample index nearest the start line (the bottom straight, x = 520). */
export const START_INDEX = (() => {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < TRACK_COUNT; i += 1) {
    const p = CENTRELINE.points[i];
    const d = Math.hypot(p[0] - 520, p[1] - 1400);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
})();

/** Wrap an index into [0, TRACK_COUNT). */
export function wrapIndex(i) {
  return ((i % TRACK_COUNT) + TRACK_COUNT) % TRACK_COUNT;
}

/** Distance along the track between two sample indices, going forward. */
export function forwardDistance(from, to) {
  const a = CENTRELINE.cum[from];
  const b = CENTRELINE.cum[to];
  return b >= a ? b - a : b - a + CENTRELINE.length;
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint` and falling back
 * to a full scan when the hint is stale (a teleport or a fresh reset).
 */
export function nearestIndex(x, y, hint) {
  const pts = CENTRELINE.points;
  let best = hint;
  let bestD = Infinity;
  const span = 48;
  for (let k = -span; k <= span; k += 1) {
    const i = wrapIndex(hint + k);
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 220 * 220) {
    for (let i = 0; i < TRACK_COUNT; i += 1) {
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Signed lateral offset from the centreline at sample `index` (positive = left of travel). */
export function lateralOffset(x, y, index) {
  const p = CENTRELINE.points[index];
  const a = CENTRELINE.angles[index];
  const dx = x - p[0];
  const dy = y - p[1];
  return -dx * Math.sin(a) + dy * Math.cos(a);
}

/** True when (x, y) is on the asphalt (inside the road edge). */
export function isOnTrack(x, y, index) {
  return nearestIndex(x, y, index).dist <= TRACK_HALF - 4;
}

/** How sharply the road turns `ahead` samples past `index` (radians, signed). */
export function turnAhead(index, ahead) {
  let turn = 0;
  for (let k = 0; k < ahead; k += 1) {
    let d = CENTRELINE.angles[wrapIndex(index + k + 1)] - CENTRELINE.angles[wrapIndex(index + k)];
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    turn += d;
  }
  return turn;
}
