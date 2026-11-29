# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ice-makefun/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ice-makefun/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — a 2D physics sandbox game for the "Make the best physics sandbox game" bounty.

Tumbleworks is a 2D physics sandbox in a desktop browser. Build with
balls, crates, planks, wheels, ropes, springs and bombs on a hand-built
rigid-body engine — gravity, collisions, stacking, constraints and
drag-and-throw, all simulated live. Then take on three challenges: knock
a tower down with five cannon balls, bridge a pit so a cart can cross,
or tip a row of dominoes and watch the chain fall.

## Play

Serve the game and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries: plain Canvas 2D and ES
modules, with sound synthesised in WebAudio.

## Controls

| Key | Does |
| --- | --- |
| Mouse drag | Grab a part and throw it |
| 1–0 | Pick a tool (Grab, Ball, Box, Plank, Wheel, Rope, Spring, Bomb, Pin, Delete) |
| C | Cycle the material for the next part (wood, metal, rubber) |
| G | Flip gravity |
| W | Wind gust |
| F | Freeze / unfreeze the yard |
| L | Slow motion on / off |
| Space / P | Pause |
| M | Mute |
| R | Restart the current mode |
| Esc | Back to the title screen |

Click a mode card on the title screen to play it. In Tower Siege, click
the yard with the Grab tool to fire a ball from the cannon.

## Modes

1. **Free Play** — an open yard. Spawn parts, tie ropes, light bombs.
   Hard impacts score points; the best score is kept per mode.
2. **Tower Siege** — a 12-block tower stands on the right. You have 5
   balls and 90 seconds; topple 10 blocks to win.
3. **Bridge the Gap** — a pit splits the yard. Build a bridge from
   planks, then roll the cart across. Fewer planks means more points.
4. **Domino Run** — 14 tiles in a curving row. Tip the first one and
   drop at least 11 within 30 seconds.

## Scoring

Free Play pays points for hard impacts and explosions. Tower Siege pays
100 points per toppled block, plus 150 per ball left and a time bonus.
Bridge the Gap starts at 1,200 and loses 40 points per plank used, plus
a speed bonus. Domino Run pays 50 points per fallen tile, plus 200 for
a completed chain. Best scores are kept in localStorage, one per mode.

## Building tips

- Planks overlap: lay three 200 px planks across the pit — one on each
  bank and one resting across both — so the cart's wheels always have
  something under them.
- Ropes only pull — they go slack when the parts get closer than the
  rope's length. Springs push and pull, and wobble.
- Pin a plank to the bank and hang the rest of the bridge from ropes.
- A bomb under a stack clears it faster than any ball.
- Rubber bounces, metal rolls far, wood is the all-rounder.

## Layout

- `game/index.html` — the page; the canvas and the module entry point.
- `game/src/engine.js` — the rigid-body engine: circles, rotated boxes,
  collisions, constraints, bombs, particles, sleep.
- `game/src/tools.js` — the toolbar: what each tool spawns or does.
- `game/src/modes.js` — the four modes: scenes, goals, timers, scoring.
- `game/src/render.js` — the yard, the parts, the HUD, the toolbar and
  the screens.
- `game/src/shots.js` — deterministic `?shot=` states for screenshots.
- `game/src/audio.js` — synthesised thuds, pops, booms and chimes.
- `game/src/rng.js` — the seeded random source.
- `game/src/main.js` — the loop, the input and the screens.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`.
- `serve.ts` — a small static server for playing locally.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code, taken in a headless browser from deterministic `?shot=` URLs (see
`shots.json`): the title screen with the toolbar, the tower mid-collapse,
the cart crossing the bridge, and free play in motion.

## License

MIT — see `LICENSE`.
