# GRAVITY ISLES — dossier outline

**Pitch.** A first-person voxel sandbox on a floating 64×64 archipelago. Mine blocks, place
blocks, explore three layers of sky islands, and collect Sky Crystals. The genre's fixed down
becomes a choice: press **E** and you fall up onto an upside-down island.

**The twist — gravity is a choice.** Gravity is a signed local-up vector. Flipping it accelerates
the player upward instead of downward, rolls the camera 180°, inverts mouse-look pitch, and changes
which side of a block counts as the floor. The inverted island is a real, collidable upside-down
landmass: grass on its underside, trees growing downward, crystals embedded in its ceiling. Falling
up is not a cutscene; it uses the same AABB voxel physics, jumping and collision as normal gravity.

**Core loop.**
1. Explore the main island, mine terrain, bridge gaps, place blocks from the seven-slot hotbar.
2. Press E to fall up. Land on mid-sky islets or the inverted island. Press E again to fall back.
3. Collect 20 Sky Crystals (12 mineable crystal blocks + 8 floating orbs); 10 win the run.
4. Do not drift off the edge of the world. Falling below or above the archipelago loses the run.
   Win or lose, R restarts the isles.

**Controls.** WASD move · mouse look · Space jump · Shift sprint · left click mine · right click
place · 1–7 pick block · wheel cycles blocks · E flip gravity (2.5 s recharge) · R restart.

**World generation** (`game/src/world.js`, seeded by `game/src/noise.js`):
- A 64×64×84 volume of voxels in a sparse integer-keyed grid; a seed always rebuilds the same
  islands and crystal spots.
- Main island: irregular radius with fbm coast wobble and a three-lobed rim, layered floating
  underside tapering to y≈2, grass/dirt/stone with sand shores, scattered trees, and a clear spawn
  plateau at the centre.
- Three mid-sky islets at y≈27–34 with their own grass/dirt/stone discs, a tree and a crystal each.
- Inverted island: radius ≈12.6 at y=56; the grass layer is the lowest face, dirt and stone rise
  above it, four trees hang downward, and three crystal blocks are set into the underside.
- 12 crystal blocks in total (3 islet, 3 underside, 6 main-island) and 8 floating octahedral orbs;
  10 of 20 needed to win.

**Player physics** (`game/src/player.js`): AABB body (radius 0.32, height 1.8) against the voxel
grid, axis-by-axis collision with substeps, a one-block step assist, a ground probe on either side,
gravity sign `gUp`, jump along local up, fall-speed cap, and a camera eye offset that follows local
up. Flipping gravity reverses acceleration and which surface counts as standing.

**Building and mining** (`game/src/main.js`): DDA voxel raycast (reach 6, water pass-through),
left click removes a block, right click places the selected hotbar block on the hit face, and
placement is refused if it would intersect the player. Editing rebuilds the instanced meshes.
Crystal blocks award +10 and increment the count; orbs award the same on touch. Particles, hover
outline, block sounds and a live score/HUD update accompany both actions.

**Rendering** (`game/src/renderer.js`, `game/src/textures.js`): Three.js r160, one InstancedMesh per
block type, hidden-face culling, a directional sun with shadows, hemisphere light, fog, a day-lit
sky, instanced clouds, an emissive crystal material, animated orb shells and a hover wireframe. All
block textures are painted procedurally on 16×16 canvases at runtime; grass uses separate top, side
and bottom faces (green underside for the inverted island). No image files are loaded.

**Audio** (`game/src/audio.js`): WebAudio oscillators and filtered noise generate mining, placing,
flipping, pickup, jump, land, lose and win sounds. No audio files.

**HUD and flow** (`game/src/hud.js`, `game/index.html`): a title screen with the twist and controls,
a 7-slot hotbar, score, crystal count and 10-crystal goal bar, gravity state and cooldown, altitude,
toast messages, a crosshair, and win and lose screens, both with restart. Pointer lock, Escape
release and click-to-recapture are handled by `game/src/input.js`.

**Screenshots** (`screenshots/`, 1280×720, real renders of this game):
1. `01-title.png` — title over the floating archipelago.
2. `02-gameplay.png` — exploring the main island; HUD, hotbar, sky islets and the inverted island.
3. `03-gravity-flip.png` — flipped gravity: the green underside, hanging trees and crystals.
4. `04-mining.png` — mining a Crystal block: score 10, 1/20, the block hole and burst.

**Files.**
- `game/index.html`, `game/src/{main,world,player,renderer,textures,hud,audio,input,shots,noise,constants}.js`
- `game/vendor/three.module.js` (vendored Three.js r160, MIT)
- `main.ts` (Node static server; build copies game/ + screenshots/ and writes dossier.json)
- `vendor/makefun-game.ts` (official kit file, unchanged)
- `tools/{test,shoot,probe}.py`, `README.md`, `LICENSE` (MIT)

**Originality.** GRAVITY ISLES is its own game: original name, block set, island generator, pixel
textures, synthesised sounds and HUD. It uses no Minecraft name, art, assets or code. The only
third-party code is Three.js r160, vendored under `game/vendor/` with its MIT licence.
