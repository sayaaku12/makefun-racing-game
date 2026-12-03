// AI rivals: chase a point ahead on the centreline (on their own preferred line
// across the road, so the pack spreads out instead of queuing), brake for corners,
// and keep the field close with a mild rubber band. The same driver also steers
// the player car in screenshot scenes, so staged frames are real races, not poses.
import { CAR } from './config.js';
import { CENTRELINE, TRACK_COUNT, wrapIndex, turnAhead } from './track.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** How far ahead (samples) the driver looks, growing with speed. */
function lookAhead(car) {
  return Math.round(9 + Math.abs(car.speed) / 42);
}

/**
 * The drive input { throttle, steer, boost } for `car`.
 * `meanProgress` is the field's mean progress, for rubber-banding (a car ahead of
 * the pack eases off, one left behind finds a little more); pass null to disable.
 * `paceScale` scales the car's target pace (screenshot staging runs the player
 * a touch slower than the fastest rival, so the frame shows a fight).
 */
export function driveCar(car, meanProgress, paceScale = 1) {
  const ahead = lookAhead(car);
  const targetIndex = wrapIndex(car.trackIndex + ahead);
  const target = CENTRELINE.points[targetIndex];
  const angle = CENTRELINE.angles[targetIndex];
  // Aim at the target point shifted onto the car's own line across the road.
  const tx = target[0] - Math.sin(angle) * car.latOffset;
  const ty = target[1] + Math.cos(angle) * car.latOffset;
  const dx = tx - car.x;
  const dy = ty - car.y;
  let want = Math.atan2(dy, dx) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = clamp(want * 2.4, -1, 1);

  // Corner speed: the sharper the road ahead, the slower the target pace.
  const turn = Math.abs(turnAhead(car.trackIndex, 16));
  const cornerFactor = clamp(1 - turn * 0.55, 0.42, 1);
  let pace = CAR.topSpeed * car.spec.pace * (1 + car.paceJitter) * cornerFactor * paceScale;

  // Rubber band: ahead of the pack eases off, left behind finds a little more.
  if (meanProgress !== null && !car.spec.player) {
    pace *= 1 + clamp((meanProgress - car.progress) / 4000, -0.04, 0.06);
  }
  const throttle = car.speed < pace ? 1 : (car.speed > pace + 60 ? -0.6 : 0);
  const boost = car.boostCharges > 0 && car.boostTime <= 0 && Math.abs(turn) < 0.05 && car.speed > 300 && car.speed < pace * 0.98;
  return { throttle, steer, boost };
}

/**
 * The player's autopilot for screenshot scenes: the same driver, a touch slower
 * than the fastest rival, so the staged race frame shows a fight, not a runaway.
 */
export function drivePlayerShot(car) {
  return driveCar(car, null, 0.96);
}
