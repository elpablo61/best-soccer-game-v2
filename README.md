# Streetlight Cup Final — Ember City vs Harbor Rovers

[![Best Soccer Game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/elpablo61/best-soccer-game-v2/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/elpablo61/best-soccer-game-v2/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 2D soccer game that runs offline from static files: open `game/index.html` in a desktop browser and play the Streetlight Cup final — **Ember City** (amber) against **Harbor Rovers** (teal), two 90-second halves under the floodlights, with a crowd that erupts when the ball crosses the line.

## How to play

You are Ember City. The white ring marks the player you control; it switches to whoever has the ball or is nearest to it.

- **WASD / Arrow keys** — move
- **X or mouse click** — pass (click near a teammate to pick them out)
- **Hold C, release to shoot** — the longer you hold, the harder and higher the shot
- **Shift** — sprint. Sprinting drains stamina; a tired player runs slower, so pass and move instead of chasing all day
- **P** — pause · **M** — mute · **R** — play again after full time

## What's in the game

- **A real match**: scoreboard and clock always on screen, two halves, half-time, a full-time whistle and a result screen with restart.
- **Depth**: passing that leads the receiver, AI that presses the carrier in pairs, holds its shape off the ball and shoots when the gap opens; keepers who track the ball and smother or parry shots.
- **Feel**: passes that travel, shots that rise off the grass, a goal banner, a crowd roar (synthesized in code) and two stands of supporters who leap when you score.
- **Original everything**: fictional clubs, hand-drawn canvas art, and all sounds synthesized with WebAudio — no copied names, art or audio.

## Layout

- `game/index.html` — the page
- `game/src/main.js` — the game loop and the human's touches
- `game/src/pitch.js` — the field, its lines, goals and grass
- `game/src/players.js` — the squads, movement and stamina
- `game/src/ball.js` — ball physics, trapping, tackling and saves
- `game/src/ai.js` — pressing, positioning, passing and shooting decisions
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — everything the eye sees
- `game/src/audio.js` — synthesized whistle, kick, cheer and click
- `game/src/match.js` — clock, score, halves and the result
- `game/src/crowd.js` — the stands

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game running in a headless browser: kickoff, an attack building on the Rovers' goal, and a goal celebration.

MIT licensed — see `LICENSE`.
