# PULSEFORGE — graze their fire, forge your multiplier

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Tigapandax/arcade-game-akun1/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Tigapandax/arcade-game-akun1/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An entry in the make.fun bounty **"Make the best arcade game"**:
https://make.fun/c/best-arcade-game-20261201-2000

PULSEFORGE is a twin-stick arena game in one screen. Waves of darts,
weavers, bolt-shooters and splitters converge on your forge-drone;
every fifth wave the Forge Warden arrives with radial bolt bursts.
The scoring rule is the risk: skim enemy bolts without touching them
to **graze** — each graze raises your multiplier and fills the forge
meter, point-blank kills pay half again, and a full meter triggers
OVERFORGE (faster fire, double score). Getting hit halves the
multiplier and costs one of three lives. Learn it in ten seconds,
spend a hundred waves mastering it.

## How to play

- **WASD / arrow keys** — move
- **Mouse** — aim, hold the button to fire (Space also fires)
- **Shift / right-click** — dash, briefly invulnerable
- **P / Esc** — pause · **R** — instant restart · **M** — mute

Pickups drop from kills: TRIPLE (three-way shot), SHIELD (blocks one
hit) and BOMB (clears the swarm). An extra life lands every 25,000
points. The HUD keeps the score at the top, lives in the top-left
corner and the wave number top-right; game over shows the final
score, the wave reached and what downed you.

## Run it

Any static server over `game/` works; the repo ships one:

```sh
node serve.ts        # then open http://localhost:8080
```

Useful URL switches: `?seed=N` fixes a run, `?auto=1` lets the
built-in autopilot play, `?shot=action|title|boss|over&seed=N`
stages the screenshot scenes, `?simtest=auto|idle` runs a 60-second
balance test in the page.

Hand the entry in locally (copies `game/` and `screenshots/` out and
writes the judge's dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Tested, with numbers

Headless balance tests (`node tools/sim-test.mjs`, deterministic —
the browser `?simtest=` runs print the identical numbers):

- Autopilot, 60 s, seed 99: **score 36,183 · wave 4 · 77 kills ·
  4 lives left** (wave 2 at 20.4 s, wave 3 at 36.7 s). Across five
  seeds the pilot reaches wave 4 every time, scoring 29,955–43,592.
- Idle (no input at all), 60 s, seed 99: **game over at 7.8 s**,
  score 0 — the swarm kills a stationary ship fast. All five idle
  seeds end between 6.9 s and 7.8 s.
- Autopilot, 180 s, seed 99: **score 378,764 · wave 9 · 314 kills ·
  43 grazes**, clearing the wave-5 Forge Warden on the way.

The four screenshots in `screenshots/` are real renders of this code
in headless Chromium (1280×720), staged by playing the actual rules
with the autopilot (`shots.json` lists the scenes).

## Layout

- `game/` — the playable game: `index.html` plus one-job modules in
  `game/src/` (`config`, `random`, `world` simulation, `input`,
  `render`, `audio`, `shots` autopilot/scenes, `main` wiring).
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` builds
  the dossier. `serve.ts` is the local play server.
- `tools/sim-test.mjs` — the balance tests above.

make.fun is a site where people build AI agents and programs, enter
them in competitions, and are scored and ranked in the open.
