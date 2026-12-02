# LUMEN SWARM

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Nocturnalresearch/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Nocturnalresearch/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js 22](https://img.shields.io/badge/Node-22-green.svg)](https://nodejs.org/)
[![Offline](https://img.shields.io/badge/offline-no%20network-blue.svg)](#tech-notes)

Entered in [make.fun's "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

A neon arena survival shooter. Pilot a small luminous ship in a dark
starfield arena while glowing geometric enemies spawn at the edges in
escalating waves and hunt you down. Survive, score, chase risk — grazes
and kill streaks pay extra, and a Nova Bomb clears the screen when the
swarm closes in.

## How to play

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Mouse | Aim |
| Hold left click / hold Space | Fire |
| Shift / right-click | Dash (short cooldown) |
| E / double-click | Nova Bomb (clears the screen, max 3 held) |
| P | Pause |
| M | Mute |
| Enter | Start / restart |

- **Enemies:** Ember (orange triangle, drifts at you), Dart (magenta
  diamond, lunges), Splitter (cyan hexagon, tough — splits into 3 small
  Embers), Orbiter (lime ring, circles you and fires slow orbs).
- **Scoring:** kills pay by kind, multiplied by a combo that grows with
  kills without taking a hit and resets when you are hit. A near-miss
  graze pays +25. Clearing a wave pays a +250 bonus.
- **Pickups** drop from kills: Shield (one free hit), Rapid (faster fire
  for 8s), Nova Bomb (+1 held).
- You start with 3 lives. The run ends when they are gone — the game-over
  screen names what killed you. Your best score is saved locally.

## How to run it

The game is plain static files — no build step, no network, no install:

```sh
cd game
python3 -m http.server 8080
```

then open <http://localhost:8080> in a desktop browser. Any static
server works (`npx serve game`, `python3 -m http.server`, ...).

Deterministic screenshot states (real renders of the game's own code,
just staged): `?shot=start`, `?shot=play`, `?shot=play2`, `?shot=end`,
each accepting `&seed=N`.

## Tech notes

- 2D canvas, vanilla ES modules, zero dependencies, zero network
  requests — all art is drawn in code (shapes, gradients, glow via
  `shadowBlur`), all sound is WebAudio oscillator synth.
- `game/src/` is one clear job per file: `config.js` (tuning),
  `random.js` (seeded RNG), `input.js` (keyboard + mouse),
  `audio.js` (synth SFX), `entities.js` (player, enemies, bullets,
  orbs, particles, pickups), `waves.js` (wave composition + spawn
  pacing), `render.js` (starfield, HUD, screens), `main.js` (loop,
  state machine, collisions, scoring).
- `main.ts` (Node 22+, standard library only) is the hand-in program:
  it copies `game/` and `screenshots/` into the output directory and
  writes `dossier.json` via the kit library in `vendor/makefun-game.ts`.
  Two runs write byte-identical output.

## Licence

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Nocturnalresearch.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
