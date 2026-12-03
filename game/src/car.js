// Cars: build the five racers, stage them on the grid, reset them for a new race.
// One job: car state, nothing about how it moves.
import { CARS, CAR } from './config.js';
import { CENTRELINE, START_INDEX, wrapIndex } from './track.js';

/** A fresh car object for `spec` (one of CARS), with no race state yet. */
export function makeCar(spec, index) {
  return {
    index,
    spec,
    name: spec.name,
    x: 0, y: 0, angle: 0,
    speed: 0,
    steer: 0,
    slip: 0, // visual drift angle, radians
    trackIndex: START_INDEX,
    progress: 0, // unwrapped distance along the centreline, px
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    boostCharges: CAR.boostCharges,
    boostTime: 0,
    padCooldown: 0,
    offTrack: false,
    sparks: 0,
    drift: false,
    paceJitter: 0, // AI only: small per-race pace offset
    latOffset: 0, // AI only: preferred line across the road, px (spreads the pack)
  };
}

/** Distance from the start line back to sample `gi`, along the track (px). */
function distanceBehindStart(gi) {
  const d = CENTRELINE.cum[START_INDEX] - CENTRELINE.cum[gi];
  return d >= 0 ? d : d + CENTRELINE.length;
}

/**
 * Stage all five cars on the grid behind the start line: two columns, the player
 * at the back of the pack (P5) so the race is a fight forward.
 */
export function stageGrid(cars) {
  cars.forEach((car, slot) => {
    // The player (slot 0) starts at the back of the pack; rivals fill the front rows.
    const gridSlot = cars.length - 1 - slot;
    const row = Math.floor(gridSlot / 2); // 0, 0, 1, 1, 2
    const col = gridSlot % 2; // left, right
    const back = 26 + row * 15; // samples behind the start line
    const gi = wrapIndex(START_INDEX - back);
    const p = CENTRELINE.points[gi];
    const a = CENTRELINE.angles[gi];
    const lat = col === 0 ? -34 : 34;
    car.x = p[0] - Math.sin(a) * lat;
    car.y = p[1] + Math.cos(a) * lat;
    car.angle = a;
    car.speed = 0;
    car.steer = 0;
    car.slip = 0;
    car.trackIndex = gi;
    car.progress = -distanceBehindStart(gi);
    car.lap = 1;
    car.lapStart = 0;
    car.lapTimes = [];
    car.bestLap = null;
    car.finished = false;
    car.finishTime = null;
    car.boostCharges = CAR.boostCharges;
    car.boostTime = 0;
    car.padCooldown = 0;
    car.offTrack = false;
    car.sparks = 0;
    car.drift = false;
  });
}

/** Build the full five-car field: the player first, then the four rivals. */
export function makeField() {
  return CARS.map((spec, i) => makeCar(spec, i));
}

/** Reset every car to the grid and clear race timing. */
export function resetRace(cars) {
  stageGrid(cars);
}
