// Physics: one step of one car — steering, grip, off-track drag, barriers,
// boost pads, car-to-car bumps, and lap counting. No drawing, no input here.
import { CAR, TRACK_HALF, LAPS, BOOST_PADS } from './config.js';
import { CENTRELINE, TRACK_COUNT, nearestIndex, wrapIndex, lateralOffset } from './track.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Step `car` forward by `dt` seconds.
 * `drive` is { throttle: -1..1, steer: -1..1, boost: boolean }.
 * Returns an event bag: { hitBarrier, usedBoost, hitPad, lapDone, finished }.
 */
export function stepCar(car, drive, dt, raceTime) {
  const events = { hitBarrier: false, usedBoost: false, hitPad: false, lapDone: false, finished: false };
  const near = nearestIndex(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const offTrack = near.dist > TRACK_HALF - 6;
  car.offTrack = offTrack;

  // --- steering: sharper at low speed, washes out at the top end ---
  const speedAbs = Math.abs(car.speed);
  const steerAuthority = clamp(speedAbs / 170, 0, 1) * (1 - clamp(speedAbs / 900, 0, 0.45));
  const grip = offTrack ? CAR.grip * CAR.offTrackGrip : CAR.grip;
  car.steer = drive.steer;
  car.angle += drive.steer * grip * steerAuthority * dt * Math.sign(car.speed || 1);

  // --- boost: a short burst, only while moving forward ---
  if (drive.boost && car.boostCharges > 0 && car.boostTime <= 0 && car.speed > 40) {
    car.boostCharges -= 1;
    car.boostTime = CAR.boostSeconds;
    events.usedBoost = true;
  }
  if (car.boostTime > 0) car.boostTime -= dt;
  const boosting = car.boostTime > 0;

  // --- longitudinal: throttle, brake/reverse, drag ---
  let top = boosting ? CAR.boostTopSpeed : CAR.topSpeed;
  if (offTrack) top *= 0.55;
  if (drive.throttle > 0) {
    car.speed += (boosting ? CAR.boostAccel : CAR.accel) * drive.throttle * dt;
  } else if (drive.throttle < 0) {
    if (car.speed > 20) car.speed -= CAR.brake * dt; // braking
    else car.speed += CAR.reverseAccel * drive.throttle * dt; // reversing
  }
  const drag = offTrack ? CAR.drag + CAR.offTrackDrag : CAR.drag;
  car.speed -= car.speed * drag * dt * 0.35;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 900 * dt);
  if (car.speed < -160) car.speed = -160;

  // --- drift: hard steering at speed bleeds a little pace and slides the tail ---
  const wantDrift = Math.abs(drive.steer) > 0.65 && speedAbs > 380 && !offTrack;
  car.drift = wantDrift;
  if (wantDrift) car.speed -= 26 * dt;
  const targetSlip = wantDrift ? drive.steer * 0.22 : 0;
  car.slip += (targetSlip - car.slip) * Math.min(1, dt * 8);

  // --- integrate along the heading (plus a touch of slip sideways) ---
  const heading = car.angle + car.slip;
  car.x += Math.cos(heading) * car.speed * dt;
  car.y += Math.sin(heading) * car.speed * dt;

  // --- barriers: the track edge is a wall; hitting it sparks and costs speed ---
  const after = nearestIndex(car.x, car.y, car.trackIndex);
  car.trackIndex = after.index;
  if (after.dist > TRACK_HALF + 12) {
    const p = CENTRELINE.points[after.index];
    const a = CENTRELINE.angles[after.index];
    const lat = lateralOffset(car.x, car.y, after.index);
    const push = after.dist - (TRACK_HALF + 12);
    const nx = -Math.sin(a) * Math.sign(lat);
    const ny = Math.cos(a) * Math.sign(lat);
    car.x -= nx * push;
    car.y -= ny * push;
    if (car.speed > 120) {
      car.speed *= 0.8;
      car.sparks = 1;
      events.hitBarrier = true;
      // Deflect the nose back toward the road so a wide car rejoins the track
      // instead of grinding along the wall.
      const toCentre = Math.atan2(p[1] - car.y, p[0] - car.x) - car.angle;
      const turn = ((toCentre + Math.PI) % (2 * Math.PI)) - Math.PI;
      car.angle += turn * 0.35;
    }
  }
  if (car.sparks > 0) car.sparks = Math.max(0, car.sparks - dt * 2.2);

  // --- boost pads: crossing one refills a charge ---
  car.padCooldown = Math.max(0, car.padCooldown - dt);
  if (car.padCooldown <= 0) {
    for (const pad of BOOST_PADS) {
      if (Math.abs(car.x - pad.x) < pad.w / 2 && Math.abs(car.y - pad.y) < pad.h / 2) {
        if (car.boostCharges < CAR.boostCharges) car.boostCharges += 1;
        car.speed = Math.min(car.speed + 130, CAR.boostTopSpeed);
        car.padCooldown = 1.5;
        events.hitPad = true;
        break;
      }
    }
  }

  // --- lap counting: unwrapped progress along the centreline ---
  updateProgress(car);
  if (!car.finished && car.progress >= CENTRELINE.length * car.lap) {
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.bestLap = car.bestLap === null ? lapTime : Math.min(car.bestLap, lapTime);
    car.lapStart = raceTime;
    car.lap += 1;
    car.boostCharges = Math.min(CAR.boostCharges, car.boostCharges + 1);
    events.lapDone = true;
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishTime = raceTime;
      events.finished = true;
    }
  }
  return events;
}

// Keep the previous sample index on the car so progress unwinds across the wrap.
function updateProgress(car) {
  const prev = car._prevIndex === undefined ? car.trackIndex : car._prevIndex;
  let d = car.trackIndex - prev;
  if (d < -TRACK_COUNT / 2) d += TRACK_COUNT;
  if (d > TRACK_COUNT / 2) d -= TRACK_COUNT;
  // Convert samples to px via the average sample spacing.
  const pxPerSample = CENTRELINE.length / TRACK_COUNT;
  car.progress += d * pxPerSample;
  car._prevIndex = car.trackIndex;
}

/**
 * Resolve a bumper-to-bumper bump between two cars: push them apart and, at most
 * once per 0.3 s per pair, bleed speed. (Bleeding every step while overlapped
 * drains a car to a crawl the moment it touches the pack.)
 */
export function resolveBump(a, b, now = 0) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 4;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const lastA = a._bumpTimes?.[b.index] ?? -Infinity;
  if (now - lastA < 0.3) return true;
  if (!a._bumpTimes) a._bumpTimes = {};
  if (!b._bumpTimes) b._bumpTimes = {};
  a._bumpTimes[b.index] = now;
  b._bumpTimes[a.index] = now;
  const rel = (a.speed - b.speed) * 0.18;
  a.speed -= rel;
  b.speed += rel;
  a.speed *= 0.975;
  b.speed *= 0.975;
  return true;
}

/** Rank cars by race progress (finished cars first, by finish time). */
export function raceOrder(cars) {
  return cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
