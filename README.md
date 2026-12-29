# Button & Broom — Kestrel Rink Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/finobug/curling-20261229/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/finobug/curling-20261229/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Built for the [make.fun curling bounty](https://make.fun/bounty/best-curling-game-20261228-2125).

A complete top-down curling game for the desktop browser, built as plain
static files with no network requests and no build step.

You skip **Kestrel** (teal) against the **Ember** skip (amber) over six ends,
six stones each per end. The hammer throws last; the team holding the shot
stone scores one for every stone closer to the button than the opponents'
best, and scoring gives up the hammer. A blank end keeps it. Tied after six
ends goes to an extra end.

## Play

Serve the `game/` folder with any static server and open `index.html`:

    python3 -m http.server -d game 8080
    # then open http://localhost:8080

- **Mouse** — aim (the dotted line previews the curl and the resting spot)
- **↑ / ↓ or mouse wheel** — weight (delivery speed)
- **← / →** — handle: in-turn / out-turn curl, which breaks late as the stone slows
- **1 / 2 / 3** — guard / draw / take-out weight presets
- **Click or Space** — deliver
- **Hold mouse or Space while your stone slides** — sweep: the broom trail
  carries the stone farther and straightens its line
- **D** on the title screen — opponent difficulty (Club / League / Champion skip)
- **M** — mute · **R** — restart match

The Ember skip reads the house each turn and calls draws, centre guards,
freezes and take-outs, with its own sweepers. Stones collide with elastic
granite physics, hogged stones are removed, and a magnified house cam keeps
the count readable. All art and sound (slide rumble, granite clack, broom
swish, score chime) are original and synthesised in code.

## Layout

- `game/index.html` — the page; loads only files under `game/`
- `game/src/config.js` — sheet geometry, teams, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — the Ember skip's shot selection
- `game/src/render.js` — top-down sheet, stones, broom, scoreboard
- `game/src/audio.js` — WebAudio rink sounds
- `game/src/main.js` — match flow, input, delivery loop
- `main.ts` — hand-in program (Node 22): copies `game/` + `screenshots/` to
  the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — real renders of the game (`?shot=cover|aim|takeout|score`)

## License

MIT — see `LICENSE`.
