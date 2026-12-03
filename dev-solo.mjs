// Dev harness 3: one car alone on track — lap times + speed trace per lap.
import { makeField, resetRace } from './game/src/car.js';
import { stepCar, raceOrder } from './game/src/physics.js';
import { driveCar } from './game/src/ai.js';
import { STEP, CAR } from './game/src/config.js';

const which = Number(process.argv[2] || '0'); // car index alone
const useShot = process.argv[3] === 'shot';
const cars = makeField();
resetRace(cars);
const car = cars[which];
car.paceJitter = 0;
let raceTime = 0;
let lastLapLog = 0;
const steps = Math.round(120 / STEP);
for (let i = 0; i < steps; i += 1) {
  raceTime += STEP;
  const input = useShot
    ? { ...driveCar(car, null), throttle: car.speed < CAR.topSpeed * 0.93 ? 1 : 0 }
    : driveCar(car, null);
  const ev = stepCar(car, input, STEP, raceTime);
  if (ev.lapDone) console.log(`lap ${car.lap - 1} done at ${raceTime.toFixed(1)}s (lap time ${(raceTime - lastLapLog).toFixed(1)}s) speed=${car.speed.toFixed(0)}`);
  if (ev.lapDone) lastLapLog = raceTime;
  if (i % 600 === 0) console.log(`t=${raceTime.toFixed(0)}s idx=${car.trackIndex} speed=${car.speed.toFixed(0)} offTrack=${car.offTrack} progress=${car.progress.toFixed(0)}`);
  if (car.finished) break;
}
console.log(`total ${raceTime.toFixed(1)}s laps=${car.lapTimes.map((t) => t.toFixed(1)).join(',')}`);
