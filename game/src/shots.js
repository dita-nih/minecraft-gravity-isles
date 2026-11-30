// Screenshot staging: `?auto=1&mode=game|flip|mine` poses the real game for a render.
import { CRYSTAL, GRASS, SAND, AIR, WOOD, LEAF } from './constants.js';

function clearFoliage(world, cx, cy, cz, rx, ry, rz) {
  for (let x = cx - rx; x <= cx + rx; x++) {
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let z = cz - rz; z <= cz + rz; z++) {
        const type = world.get(x, y, z);
        if (type === WOOD || type === LEAF) world.set(x, y, z, AIR);
      }
    }
  }
}

function mainTop(world, x, z) {
  const top = world.surfaceY.get(x + ',' + z);
  return top === undefined ? world.groundYAt(x, z) : top;
}

function standAt(world, player, x, z) {
  const top = mainTop(world, x, z);
  player.pos.set(x + 0.5, top + 1.9, z + 0.5);
  player.vel.set(0, 0, 0);
  player.onGround = true;
}

function lookAt(player, tx, ty, tz) {
  const eye = player.eye();
  const dx = tx - eye.x;
  const dy = ty - eye.y;
  const dz = tz - eye.z;
  player.yaw = Math.atan2(-dx, -dz);
  player.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(dy, Math.hypot(dx, dz))));
}

/** A south-side vantage on the main island with open sky above and no tree in front. */
function openVantage(world) {
  let best = null;
  let bestClearance = -1;
  for (const [key, top] of world.surfaceY) {
    const [x, z] = key.split(',').map(Number);
    const fromCentre = Math.hypot(x - 32, z - 32);
    if (fromCentre < 11 || fromCentre > 25) continue;
    if (z < 36) continue;

    let roofed = false;
    for (let y = top + 2; y < 55; y++) {
      if (world.solidAt(x, y, z)) { roofed = true; break; }
    }
    if (roofed) continue;

    let nearestTree = 99;
    for (const tree of world.trees) {
      nearestTree = Math.min(nearestTree, Math.hypot(tree.x - x, tree.z - z));
    }
    if (nearestTree > bestClearance) {
      bestClearance = nearestTree;
      best = { x, z, top };
    }
  }
  return best ?? { x: 32, z: 52, top: mainTop(world, 32, 52) };
}

export function applyShotMode(ctx) {
  const { params, game, world, player } = ctx;
  if (params.get('auto') !== '1') return null;

  game.start({ lock: false, silent: true });
  game.freeze(params.get('still') === '1');
  const mode = params.get('mode') || 'game';

  if (mode === 'game') {
    const spot = openVantage(world);
    clearFoliage(world, spot.x, spot.top + 4, spot.z, 5, 9, 5);
    standAt(world, player, spot.x, spot.z);
    player.gUp = 1;

    // Face the nearest sky islet, tilted a little upward, so the shot shows the
    // island underfoot, the mid-sky islets and the open sky between them.
    const islets = [
      { x: 13.5, y: 31, z: 15.5 },
      { x: 50.5, y: 35, z: 47.5 },
      { x: 15.5, y: 28, z: 49.5 },
    ];
    let target = islets[0];
    for (const isle of islets) {
      const a = Math.hypot(isle.x - player.pos.x, isle.z - player.pos.z);
      const b = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
      if (a < b) target = isle;
    }
    player.yaw = Math.atan2(-(target.x - player.pos.x), -(target.z - player.pos.z));
    player.pitch = 0.12;
    game.syncCamera();
    game.hud.message('Explore the isles — press E to fall up', '');
  }

  if (mode === 'flip') {
    player.gUp = -1;
    player.pos.set(16, 45, 50);
    player.vel.set(0, 0, 0);
    player.onGround = false;
    lookAt(player, 30, 55, 40);
    game.syncCamera();
    game.hud.message('▲ Gravity flipped — the island hangs above you', 'flipped');
  }

  if (mode === 'mine') {
    const x = 27;
    const z = 43;
    clearFoliage(world, x, 21, z, 6, 9, 8);
    standAt(world, player, x, z);
    player.gUp = 1;

    // A small crystal vein straight ahead, so the shot is a real mine, not a posed sprite.
    const top = mainTop(world, 27, 39);
    const y = top + 1;
    for (let bx = 26; bx <= 28; bx++) {
      const ground = world.get(bx, top, 39);
      if (ground !== GRASS && ground !== SAND) world.set(bx, top, 39, GRASS);
      world.set(bx, y, 39, CRYSTAL);
    }
    ctx.renderer.rebuild(world);

    lookAt(player, 27.5, y + 0.5, 39.5);
    game.syncCamera();
    game.mineAtCursor();
    game.hud.message('💎 Sky Crystal! +10', 'crystal');
  }

  game.hud.update(game.state, player);
  return mode;
}
