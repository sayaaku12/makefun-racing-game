// Dev harness (NOT part of the game): simulate full races headlessly and log pace.
// Run: node dev-sim.mjs [seconds] [playerPace]
import { CENTRELINE } from './game/src/track.js';
import { makeField, resetRace } from './game/src/car.js';
import { stepCar, resolveBump, raceOrder } from './game/src/physics.js';
import { driveCar, drivePlayerShot } from './game/src/ai.js';
import { STEP, CAR } from './game/src/config.js';

const seconds = Number(process.argv[2] || '90');
const cars = makeField();
resetRace(cars);
for (const car of cars) if (!car.spec.player) { car.paceJitter = 0; car.latOffset = (car.index - 2) * 16; }
let raceTime = 0;
let offTrackTime = cars.map(() => 0);
let barrierHits = cars.map(() => 0);
let minSpeed = cars.map(() => 9999);
const steps = Math.round(seconds / STEP);
for (let i = 0; i < steps; i += 1) {
  raceTime += STEP;
  const order = raceOrder(cars);
  const running = cars.filter((c) => !c.finished);
  const mean = running.reduce((sum, c) => sum + c.progress, 0) / Math.max(1, running.length);
  for (const car of cars) {
    if (car.finished) continue;
    const input = car.spec.player
      ? drivePlayerShot(car)
      : driveCar(car, mean);
    const ev = stepCar(car, input, STEP, raceTime);
    if (ev.hitBarrier) barrierHits[car.index] += 1;
    if (car.offTrack) offTrackTime[car.index] += STEP;
    if (Math.abs(car.speed) < minSpeed[car.index]) minSpeed[car.index] = Math.abs(car.speed);
  }
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) resolveBump(cars[a], cars[b], raceTime);
  }
  if (cars.every((c) => c.finished)) break;
}
console.log(`track length ${CENTRELINE.length.toFixed(0)} px`);
for (const car of raceOrder(cars)) {
  console.log(`${car.name.padEnd(7)} pos=${raceOrder(cars).indexOf(car) + 1} laps=${car.lapTimes.map((t) => t.toFixed(1)).join(',')} total=${(car.finishTime ?? raceTime).toFixed(1)}s minSpeed=${minSpeed[car.index].toFixed(0)} offTrack=${offTrackTime[car.index].toFixed(1)}s barriers=${barrierHits[car.index]}`);
}
