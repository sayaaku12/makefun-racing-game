# APEX CIRCUIT — Measurements

## Play-test checklist (run twice in a real browser, Chromium via Playwright)

Two full runs of `playtest.mjs` (real keyboard/mouse, no staged input) and two
runs of `capture.mjs` (screenshot staging), all on 2026-12-03:

- [x] 0 page errors, 0 console errors, 0 failed requests, 0 external requests
      (capture.mjs asserts this and exits 1 on any of them; both runs clean)
- [x] Title screen renders; clicking START RACE enters the countdown
- [x] Countdown 3-2-1-GO with lights, cars held on the grid until GO
- [x] Keyboard driving works: ArrowUp accelerates to the 560 px/s top speed,
      ArrowLeft/Right steer (heading changes), Space boosts to 740 px/s and
      spends one of 3 charges, P pauses and resumes
- [x] Lap 1 completes under real keyboard driving (13.4 s in the test run)
- [x] Results screen appears after lap 3; R / click restarts the race
- [x] Determinism: `capture.mjs` run twice produces byte-identical screenshots
      (2-grid.jpg unchanged across runs; all four staged from `?shot=…&seed=1`)

## Measured numbers

- Track length: 5,440 px (closed loop: long straight, right hairpin, S-curves,
  left hairpin). Top speed 560 px/s = 308 km/h on the HUD; boost top 740 px/s
  = 407 km/h.
- Headless full-field sim (seed 1, all five cars on autopilot, 3 laps):
  VOLT 34.8 s, APEX-1 35.1 s, COMET 35.1 s, ORCHID 35.6 s, REEF 36.2 s.
  Lap times 11.3–12.9 s; the whole field finishes within 1.4 s.
- Keyboard play-test (human-style closed-loop steering): lap 1 in 13.4 s,
  top speed 560 px/s reached, boost 740 px/s, 1 charge spent per boost.
- AI pace spread: VOLT 0.965, COMET 0.945, ORCHID 0.925, REEF 0.905 of player
  pace, plus a ±4–6% rubber band around the field mean, so the pack stays
  within a few seconds for the whole race.

## Screenshots (all 1280x720 JPEG q85, real renders of this game's own code)

- `1-race.jpg` (61,474 B, cover) — `?shot=race&seed=1`, 16 s of racing: LAP 2/3,
  3rd of 5, 261 km/h, player mid-corner at the hairpin exit with tyre smoke,
  four rivals in frame, boost pads on the straight, minimap + standings visible.
- `2-grid.jpg` (67,813 B) — `?shot=grid&seed=1`: the five cars staged on the
  grid, countdown showing "1", checkered start/finish line and boost pads in
  view, full HUD (LAP 1/3, 0 km/h, 5th, 3 boost charges, minimap).
- `3-drift.jpg` (62,919 B) — `?shot=drift&seed=1`, 41 s of racing: LAP 3/3,
  2nd, 238 km/h, the pack bunched at the checkered line with tyre marks and
  drift smoke through the left hairpin.
- `4-results.jpg` (53,909 B) — `?shot=results&seed=1`: a full 3-lap race played
  out (FINISH 2nd, total 0:34.72, best lap 0:11.15, lap times listed, final
  order, "Press R or click to race again").

## Honest weaknesses

- The race is short: ~35 s for 3 laps at full pace. A longer track or a 5-lap
  option would give the race more room to breathe.
- The AI all drive the same pure-pursuit line with only a lateral offset to
  separate them; they never defend, overtake on purpose, or make mistakes, so
  the pack can look like a procession on the straights.
- No engine braking into corners for the player beyond the brake key; first-time
  players who hold Up and never steer grind the outside wall (the barrier now
  deflects them back, but it still costs a second or two).
- Tyre marks are simple fading line segments; there is no skid audio cue tied
  to drifting, and the engine hum is a single oscillator, not a layered sound.
- The camera is north-up and does not rotate with the car, so on the top
  S-curves the car drives "down" the screen; readable, but less dramatic than
  a rotating camera would be.
- The field is almost too close: the rubber band keeps everyone within ~1.5 s
  in the headless sim, so a clean drive rarely opens a real gap on the AI.
