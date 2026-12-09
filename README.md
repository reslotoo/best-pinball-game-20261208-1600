# WAYANG PINBALL — shadow-puppet table

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/c/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/reslotoo/best-pinball-game-20261208-1600/rank.svg)](https://make.fun/c/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/reslotoo/best-pinball-game-20261208-1600/reward.svg)](https://make.fun/c/best-pinball-game-20261208-1600)

**WAYANG PINBALL: shadow-puppet table — 3 pop bumpers, 5 WAYANG lanes, 4 hero quests, 3-ball multiball + Mahabharata wizard, x5 combo, gamelan synth**

A complete pinball game played on an original Indonesian shadow-puppet table,
in a desktop browser from static files — no network, no build step. Light the
WAYANG lanes, finish the four hero quests, lock three balls in the Candi
temple, and wake the Mahabharata wizard mode.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080).

- **Flippers** — Z / ← left, / / → right (or click the left/right half of the table)
- **Plunger** — hold Space to charge, release to launch; the green zone is the skill shot (100K). Hold the right edge of the table with the mouse.
- **Pause** — P · **Restart** — R · **Mute** — M

## What is in the game

1. **WAYANG lanes** — 5 rollover lanes spell W-A-Y-A-N-G; completing them pays 50K and advances the quest line.
2. **4 hero quests** — Arjuna (3 ramps in a row), Bima (9 pop bumpers), Gatotkaca (2 orbits), Srikandi (all 3 drop targets). Each finished quest pays 75K.
3. **3-ball multiball + Mahabharata wizard** — lock 3 balls in the Candi temple for multiball with a 250K jackpot on ramps and orbits; finish all 4 quests to wake the wizard, doubling every score for 30 seconds.
4. **Combo multiplier x2–x5** — chain scoring hits within 4 seconds to raise the multiplier.
5. **Skill shot + ball save** — a perfectly charged launch (green zone) pays 100K; every served ball is saved from the drain for 12 seconds.
6. **Real pinball physics** — custom circle-vs-segment engine: gravity, snappy flippers with angular-velocity throws, active pop bumpers, slingshots, spinner, guided ramps, orbit, outlane saves and a drain.
7. **Gamelan synth** — every sound is synthesised live with WebAudio (pelog-flavoured pentatonic metallophones, gong, kendang thump). No audio files.
8. **High score** — saved locally; the title screen shows it.

## Shots and scoring

| Shot | Points |
|---|---:|
| Pop bumper | 1,000 |
| Slingshot | 100 |
| WAYANG lane | 5,000 |
| WAYANG complete | 50,000 |
| Ramp (Candi / Naga) | 15,000 |
| Orbit | 10,000 |
| Drop target | 5,000 (all 3: +25,000) |
| Spinner tick | 100 |
| Skill shot | 100,000 |
| Candi lock | 25,000 |
| Jackpot (multiball) | 250,000 |
| Hero quest complete | 75,000 |

## Files

- `game/index.html` — page + HUD side panels
- `game/src/config.js` — table geometry + scoring table
- `game/src/physics.js` — ball step, circle-vs-segment collisions, flippers
- `game/src/table.js` — walls, bumpers, lanes, ramps, targets, holes
- `game/src/missions.js` — WAYANG lanes, quests, locks, multiball, combos, wizard
- `game/src/audio.js` — WebAudio gamelan synth
- `game/src/render.js` — batik table, wayang silhouettes, lights, particles
- `game/src/input.js` — keyboard + mouse
- `game/src/main.js` — game loop, states, scoring, HUD
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — kit library, copied unchanged

## Checks

- `node main.ts` with `MAKEFUN_OUTPUT_DIR=out` writes the dossier.
- `node cli/makefun.mjs check` (kit) — 0 fail.
- Headless-Chrome self-test (`tools/selftest.mjs`) and screenshots (`tools/shots.mjs`) — see `TEST_RESULTS.md`.
