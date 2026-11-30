[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/dita-nih/minecraft-gravity-isles/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/dita-nih/minecraft-gravity-isles/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# GRAVITY ISLES

**A browser voxel sandbox where gravity is a choice.**

Mine, build and explore a 64×64 floating archipelago. Press **E** and gravity flips: you fall
**up**, the camera rolls over, and you land on an upside-down island hanging in the sky with its
own trees, crystals and caves. Collect **10 Sky Crystals** to win — the best ones are in the world
above you.

Everything is original: the name, blocks, island generation, pixel-art textures and synthesised
sound are made for this game. No Minecraft assets, textures, names or code are used. Three.js r160
is vendored under `game/vendor/` (MIT).

## Run it

Requires **Node.js 22.18+** (Node 24 also works) and a desktop browser such as Chrome.

```bash
node main.ts --port 8081
# open http://localhost:8081
```

`node main.ts` serves on port 8080 by default. No install step, no CDN, no network requests — the
game is plain static files under `game/`.

## Build the entry

```bash
node main.ts build
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json` with the official
`vendor/makefun-game.ts` library. The scorer's single-run form also works:

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Input | Action |
| --- | --- |
| **W A S D** | Move |
| **Mouse** | Look (click the world to capture the pointer) |
| **Space** | Jump — always away from the surface you stand on |
| **Shift** | Sprint |
| **Left click** | Mine the targeted block |
| **Right click** | Place the selected block |
| **1–7** | Choose Grass, Dirt, Stone, Wood, Leaves, Brick, Crystal |
| **Mouse wheel** | Cycle the hotbar |
| **E** | Flip gravity (2.5 s recharge) |
| **R** | Restart the isles |
| **Esc** | Release the mouse |

## Goal, world and failure

- **Win:** collect **10** of the **20** Sky Crystals (12 crystal blocks + 8 floating orbs).
- **Lose:** fall off the world, above or below. There is no floor under the archipelago.
- **Restart:** the **R** key or the buttons on the win/lose screens; the same seed rebuilds the isles.

The world is seeded at 64×64×84: a tapered main island with grass, dirt, stone, sand shores and
trees; three mid-sky islets; and a large inverted island at y=56 whose grass faces down, with trees
growing downward and crystals embedded in its underside.

## Files

| Path | Role |
| --- | --- |
| `game/index.html` | Page, HUD, title/win/lose screens, import map, styles |
| `game/src/main.js` | Bootstrap, fixed-step loop, mining/placing, crystals, win/lose/restart |
| `game/src/world.js` | Seeded island generation, inverted island, crystals and orbs |
| `game/src/player.js` | Gravity-aware AABB voxel physics, step assist, jump, flip |
| `game/src/renderer.js` | Three.js scene, instanced blocks, shadows, clouds, orbs, highlight |
| `game/src/textures.js` | Procedural 16×16 pixel-art block textures |
| `game/src/hud.js` | Score, goal bar, gravity readout, hotbar, messages |
| `game/src/audio.js` | WebAudio synth for every sound effect |
| `game/src/input.js` | Keyboard, pointer-lock mouse, clicks and hotbar keys |
| `game/src/shots.js` | Deterministic `?auto=1&mode=…` staging for screenshots |
| `game/src/noise.js`, `constants.js` | Seeded noise/RNG and shared tuning |
| `game/vendor/three.module.js` | Vendored Three.js r160 (MIT), one header line added |
| `main.ts` | Node 22 static server and dossier build |
| `vendor/makefun-game.ts` | Official make.fun kit file, copied unchanged |
| `tools/test.py` | Headless functional test (17 checks: title, errors, flip, crystals, lose, restart) |
| `tools/shoot.py` | Retakes the four 1280×720 screenshots, compressed under 256 KiB |
| `tools/probe.py` | WebGL/game diagnostics |
| `screenshots/` | Four real renders: title, gameplay, gravity flip, mining |
| `OUTLINE.md` | Dossier outline of the game and source |

## Verify

```bash
node main.ts build
node main.ts --port 8081            # in one terminal
python3 tools/test.py               # in another
python3 tools/shoot.py              # retakes screenshots/
python3 tools/probe.py              # optional diagnostics
```

The tools need Python Playwright and Pillow (`pip install playwright==1.55.0 pillow`). They look for
a Playwright Chromium in the usual cache and fall back to `CHROME_PATH`; set `GAME_URL` if the
server is not on `http://localhost:8081`.

`tools/test.py` asserts: title screen on load, no JS errors, 12 crystal blocks + 8 orbs, gravity flip
makes the player rise with the HUD showing FLIPPED, an orb pickup awards +10 and increments the
counter, falling out of the world opens the lose screen, and restart clears the run.

The dossier caps are 160 KiB of text, 4 screenshots of at most 256 KiB each, 993 game files and
48 MiB of game files. `tools/shoot.py` palette-quantizes each PNG to stay under the image cap.
