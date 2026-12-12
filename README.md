# emberleaf-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/CherlyLucy/emberleaf-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/CherlyLucy/emberleaf-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Emberleaf Maze** — a lantern-keeper maze game that plays offline in a desktop browser from its own static files. Gather the moon shards, steal back the sun key, and slip out through the golden arch before the wisps dim your lantern.

## The game

- **Three gardens, each a fresh maze.** Garden I · First Lantern (19×13), Garden II · Drowned Court (23×15), and Garden III · Emberheart Deep (27×17), generated with a recursive backtracker plus knocked-out loop walls, so every run is a new layout with escape routes.
- **A way out worth finding.** The exit arch sits at the cell farthest from your start by walking distance and stays padlocked until you hold every moon shard and the sun key — both placed far apart so the whole maze matters.
- **A map that fills as you go.** The garden map in the right rail inks in every corridor you explore, marking shards, the key, and the exit once seen; your breadcrumb trail fades behind you on the board itself.
- **Timed and counted.** Every run tracks time, steps, score, hearts, gems, and map percentage against a par time, and ends with a grade (S/A/B/C) and a full score breakdown: par bonus, exploration bonus, hearts kept.
- **Wisps on patrol.** Purple wisps wander the corridors and hunt you by walking distance when you stray close. Three touches put your lantern out — dash straight through them when cornered.
- **Keyboard and mouse.** WASD/arrows to walk, click any corridor to auto-walk the dotted shortest path, Space/Shift to dash, P pause, R restart, M mute.
- **All original, no assets.** Every sprite is drawn in canvas code, every sound (chimes, unlock arpeggio, garden pad) is synthesised with WebAudio, and the game makes no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. Node 22.18+ is only needed for the local server and the entrypoint:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as a module
- `game/src/` — `config` (tuning), `maze` (generation + pathfinding), `world` (rules), `render` (all drawing), `input`, `audio`, `shots` (deterministic screenshot scenes), `main` (loop + screens)
- `screenshots/` — four real renders: title, Garden I in play, Garden III deep, garden cleared
- `main.ts` — entrypoint that hands the game in; `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — tiny local static server; `shots.json` — the screenshot scenes

---

<sub>Entered on [make.fun](https://make.fun/?ref=e7a56wa6&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
