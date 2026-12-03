// Dev harness 2: per-sector time + min speed, to find where cars stall.
import { CENTRELINE, TRACK_COUNT } from './game/src/track.js';
import { makeField, resetRace } from './game/src/car.js';
import { stepCar, resolveBump, raceOrder } from './game/src/physics.js';
import { driveCar } from './game/src/ai.js';
import { STEP, CAR } from './game/src/config.js';

const cars = makeField();
resetRace(cars);
for (const car of cars) if (!car.spec.player) car.paceJitter = 0;
let raceTime = 0;
const SECTORS = 12;
const sectorTime = cars.map(() => new Array(SECTORS).fill(0));
const sectorMinSpeed = cars.map(() => new Array(SECTORS).fill(9999));
const steps = Math.round(120 / STEP);
for (let i = 0; i < steps; i += 1) {
  raceTime += STEP;
  const order = raceOrder(cars);
  const leader = order[0].progress;
  for (const car of cars) {
    if (car.finished) continue;
    const input = car.spec.player
      ? { ...driveCar(car, null), throttle: car.speed < CAR.topSpeed * 0.93 ? 1 : 0 }
      : driveCar(car, leader);
    stepCar(car, input, STEP, raceTime);
    const s = Math.floor((car.trackIndex / TRACK_COUNT) * SECTORS);
    sectorTime[car.index][s] += STEP;
    if (Math.abs(car.speed) < sectorMinSpeed[car.index][s]) sectorMinSpeed[car.index][s] = Math.abs(car.speed);
  }
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) resolveBump(cars[a], cars[b], raceTime);
  }
  if (cars.every((c) => c.finished)) break;
}
console.log('sector: 0=bottom straight start, 3=right hairpin, 6=top S, 9=left hairpin');
for (const car of cars) {
  console.log(`${car.name}: time/sector ${sectorTime[car.index].map((t) => t.toFixed(1)).join(' ')}`);
  console.log(`         minSpeed/sector ${sectorMinSpeed[car.index].map((t) => (t === 9999 ? '--' : t.toFixed(0))).join(' ')}`);
}
