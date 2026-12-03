// APEX CIRCUIT — tuning constants and the five cars on the grid.
// One job: every number the rest of the game reads, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const TRACK_HALF = 72;
export const LAPS = 3;
export const STEP = 1 / 60;

// Car physics (world units are pixels, speeds px/s).
export const CAR = {
  length: 34,
  width: 18,
  radius: 15,
  accel: 430,
  brake: 780,
  reverseAccel: 220,
  topSpeed: 560,
  boostTopSpeed: 740,
  boostAccel: 560,
  drag: 0.35,
  offTrackDrag: 1.6,
  offTrackGrip: 0.42,
  grip: 2.7, // rad/s of turn at full lock, scaled by speed
  boostSeconds: 1.25,
  boostCharges: 3,
};

// How the speedometer maps world speed to the km/h the HUD shows.
export const KMH_PER_PX = 0.55;

// The five cars: name, body colour, accent, silhouette, pace (1.0 = player pace).
export const CARS = [
  { name: 'APEX-1', body: '#e83a2e', accent: '#ffffff', shape: 'dart', pace: 1.0, player: true },
  { name: 'VOLT', body: '#2e7de8', accent: '#bfe0ff', shape: 'box', pace: 0.965, player: false },
  { name: 'COMET', body: '#f2c200', accent: '#3a2c00', shape: 'long', pace: 0.945, player: false },
  { name: 'ORCHID', body: '#9b4de8', accent: '#e8d5ff', shape: 'wide', pace: 0.925, player: false },
  { name: 'REEF', body: '#17b890', accent: '#d8fff2', shape: 'compact', pace: 0.905, player: false },
];

// Boost pads sit on the long bottom straight, across the full track width.
export const BOOST_PADS = [
  { x: 1180, y: 1400, w: 120, h: 170 },
  { x: 1780, y: 1400, w: 120, h: 170 },
];

// Countdown timing (seconds) before the green light.
export const COUNTDOWN_SECONDS = 3.6;
