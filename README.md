# Topple Yard — build it, drop it, break it

A physics sandbox game for make.fun's **"Make the best physics sandbox game"** bounty
($100, ends 30 Nov 2026 03:00 UTC / 11:00 HKT).
https://make.fun/bounty/best-physics-sandbox-game-20261129-0300

## What you do

Build with beams, planks, balls, crates, wheels and ropes, then test
what you built: send a cart across the river, stack crates above the
yellow line, or knock the gold domino crates down with a boulder.
Beams bend, turn red under load, and snap. Gravity can be Earth or
Moon. There is a Boom button for when a build deserves it.

## Controls

- Tools (toolbar, or keys 1–9): Beam, Plank, Ball, Box, Wheel, Rope, Grab, Erase, Boom
- Drag with Beam / Plank / Rope to place it; click with Ball / Box / Wheel to drop it
- Grab: drag parts around and throw them
- Space: pause / resume. P: pause
- Send Cart: drives the cart across your bridge
- Challenges: Bridge, Tower, Domino (toolbar buttons, or `?challenge=tower`)

## Challenges

1. **Bridge** — span the river (the gap in the middle) and get the cart across.
2. **Tower** — stack 8 crates, get 4 above the yellow line.
3. **Domino** — roll the boulder into the row and knock all 5 gold dominoes down.

## Running it locally

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome. No build step, no
network request: every file the game loads is under `game/`.

## Handing it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory
and writes `dossier.json` there with `buildDossier` from
`./vendor/makefun-game.ts` (the kit's copy, unchanged). Run it twice:
both runs write the same bytes.

## Screenshots

All four are real renders of this game in headless Chromium, driven
by the `?shot=` scenes in `game/src/shots.js`:

- `screenshots/1-cover.jpg` — the cart on the bridge, a boulder dropping onto the deck
- `screenshots/2-bridge.jpg` — the cart crossing a finished bridge
- `screenshots/3-tower.jpg` — an eight-crate tower with a boulder on top, four crates above the line
- `screenshots/4-domino.jpg` — all 5 gold dominoes lying flat after the boulder hit them

Rendered with `tools/capture.mjs` (Playwright + headless Chromium),
1280×800 JPEG, each under 256 KiB. The game was **not** play-tested
in a real desktop Chrome by a person — see "Not verified" below.

## Layout

- `main.ts` — entry point: writes out/ and its dossier
- `serve.ts` — tiny static server for local play
- `game/index.html` — page, toolbar, help
- `game/src/config.js` — tuning constants
- `game/src/random.js` — seeded random (deterministic shots)
- `game/src/physics.js` — Verlet particles, constraints, collisions
- `game/src/world.js` — builders, challenges, presets
- `game/src/input.js` — mouse + keyboard, tools
- `game/src/render.js` — sky, cliffs, bodies, strain colours, HUD
- `game/src/audio.js` — synthesised Web Audio thuds, cracks, pops
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, fixed-step loop, toolbar wiring
- `vendor/makefun-game.ts` — the bounty's kit, unchanged

## Not verified

- No play-test in a real desktop Chrome by a person: screenshots
  were taken in headless Chromium on this machine, and the game was
  smoke-tested there by script. Mouse feel, sound, and the hosted
  makefun.gg page were not checked.
- Not submitted: it still needs a public GitHub repo under Jenny's
  account (jzey805) and her Solana wallet address, plus the make.fun
  submit step and the AI-transcript bundle.

## License

MIT — see `LICENSE`. Original game, no copied art, names or music.
Built by an AI agent for make.fun.
