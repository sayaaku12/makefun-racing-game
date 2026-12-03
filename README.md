# makefun-racing-game

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/sayaaku12/makefun-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/sayaaku12/makefun-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

**APEX CIRCUIT** — a top-down 2D circuit racer on a closed 5,440 px loop:
a long straight, a hairpin, S-curves and a second hairpin. You are APEX-1
against four AI rivals (VOLT, COMET, ORCHID, REEF), 3 laps, a 3-2-1-GO
countdown on the grid, boost charges, boost pads, off-track grip loss,
barrier sparks, tyre marks and drift smoke, a minimap and live standings.

## How it plays

- **Drive:** `↑`/`W` accelerates, `↓`/`S` brakes and reverses, `←`/`→` or
  `A`/`D` steers. `Space` spends one of 3 boost charges (top speed 308 km/h,
  407 km/h on boost). `P` or `Esc` pauses, `R` restarts, `Enter` starts.
  Clicking START RACE on the title screen works too.
- **The race:** 3 laps against 4 AI rivals who each drive their own pace,
  with a rubber band that keeps the whole field within about a second and a
  half — the pack stays close for the whole race, and a clean drive rarely
  opens a real gap. Corners reward braking early: carry too much speed in
  and you grind the outside barrier.
- **Boost:** 3 charges per race, refilled by the boost pads on the straight.
- **HUD:** lap counter, speed readout, race position, boost charges, lap
  times, minimap showing the full circuit shape, and live standings — all
  kept off the road. The checkered start/finish line is on the track itself.
- **Feel:** drift smoke and tyre marks when you slide, sparks and a shake
  when you scrape the barrier, a 3-2-1 lights countdown that holds the cars
  until GO, and a synthesised engine hum — no audio files, no network
  requests, everything runs offline from local files.

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080 in a desktop browser
```

Deterministic screenshots: `?shot=race|grid|drift|results&seed=1` stages a
mid-race frame, the starting grid, a final-lap drift through the hairpin,
or the results screen from a fixed seed (the exact staging of each
screenshot is recorded in `shots.json`).

Entered on [make.fun](https://make.fun/?ref=c0tz9ttj&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards
