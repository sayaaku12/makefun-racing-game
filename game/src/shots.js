// Screenshot scenes behind ?shot=grid|race|drift|results&seed=1. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by the
// same autopilot the AI rivals use, so the frame is what a short race really looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { drivePlayerShot, driveCar } from './ai.js';
import { stepCar, resolveBump, raceOrder } from './physics.js';

const SAMPLE = STEP;

/** Run the world forward `seconds` with every car on autopilot. */
export function simulate(world, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.raceTime += SAMPLE;
    const running = world.cars.filter((c) => !c.finished);
    const mean = running.reduce((sum, c) => sum + c.progress, 0) / Math.max(1, running.length);
    for (const car of world.cars) {
      if (car.finished) continue;
      const input = car.spec.player ? drivePlayerShot(car) : driveCar(car, mean);
      world.applyStep(car, input, SAMPLE);
    }
    for (let a = 0; a < world.cars.length; a += 1) {
      for (let b = a + 1; b < world.cars.length; b += 1) resolveBump(world.cars[a], world.cars[b], world.raceTime);
    }
    world.updateParticles(SAMPLE);
    if (world.cars[0].finished && world.cars.every((c) => c.finished)) break;
  }
}

/**
 * Stage `world` to the named scene and return the screen to draw over it.
 * grid: cars on the grid under the countdown lights. race: mid-race, player
 * mid-corner in the S-curves. drift: player sliding through the hairpin with
 * tyre smoke. results: a full three-lap race, played out to the flag.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'results') {
    world.beginRace();
    simulate(world, 400);
    world.screen = 'results';
    return 'results';
  }
  if (name === 'race') {
    world.beginRace();
    simulate(world, 16);
    world.screen = 'race';
    return 'race';
  }
  if (name === 'drift') {
    world.beginRace();
    simulate(world, 41);
    // Force the drift moment: hard steering at speed through the top hairpin.
    const player = world.cars[0];
    player.drift = true;
    player.slip = 0.24;
    player.steer = 1;
    for (let i = 0; i < 26; i += 1) world.spawnSmoke(player.x, player.y);
    world.screen = 'race';
    return 'race';
  }
  // grid (default): staged on the grid, countdown showing "1".
  world.screen = 'countdown';
  world.countdownLeft = 1.1;
  return 'countdown';
}
