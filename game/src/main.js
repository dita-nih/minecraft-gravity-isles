// GRAVITY ISLES — bootstrap, fixed-step loop, mining/placing, crystals and run flow.
import * as THREE from 'three';
import {
  AIR, WATER, CRYSTAL, BLOCKS, HOTBAR, WORLD, PLAYER, REACH, FLIP_COOLDOWN,
} from './constants.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Renderer } from './renderer.js';
import { Hud } from './hud.js';
import { Sfx } from './audio.js';
import { Input } from './input.js';
import { applyShotMode } from './shots.js';

const canvas = document.getElementById('c');
const params = new URLSearchParams(location.search);
const LOW = params.get('low') === '1';
const STILL = params.get('still') === '1';
const SEED = params.has('seed') ? Number(params.get('seed')) | 0 : ((Math.random() * 1e9) | 0);

const renderer = new Renderer(canvas, { low: LOW });
const camera = renderer.camera;
const hud = new Hud();
const sfx = new Sfx();

let world = new World(SEED);
let player = new Player(world);
let selected = 0;
let titleAngle = 0.55;
let frames = 0;
let particles = [];
let highlightTimer = 0;

const state = {
  playing: false,
  over: false,
  won: false,
  frozen: false,
  score: 0,
  collected: 0,
  startTime: performance.now(),
  elapsed: 0,
};

const heading = new THREE.Vector3();
const particleGeometry = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const particleGroup = new THREE.Group();
renderer.scene.add(particleGroup);

player.respawn(world.spawn);
player.yaw = 2.35;
player.pitch = -0.04;

// ------------------------------------------------------------------ setup

function rebuildScene() {
  renderer.rebuild(world);
  renderer.addOrbs(world);
  hud.update(state, player);
}

function syncCamera() {
  if (!state.playing) return;
  player.eye(camera.position);
  camera.rotation.set(player.pitch, player.yaw, player.gUp === -1 ? Math.PI : 0);
}

function showScreen(id, visible) {
  document.getElementById(id).classList.toggle('hidden', !visible);
}

function resetGame(playing = true, lock = false) {
  clearParticles();
  world = new World(SEED);
  player = new Player(world);
  player.respawn(world.spawn);
  player.yaw = 2.35;
  player.pitch = -0.04;
  selected = 0;
  hud.select(0);

  state.playing = playing;
  state.over = false;
  state.won = false;
  state.frozen = false;
  state.score = 0;
  state.collected = 0;
  state.startTime = performance.now();
  state.elapsed = 0;

  showScreen('lose', false);
  showScreen('win', false);
  showScreen('title', !playing);
  showScreen('hud', playing);
  if (playing && lock) input.requestLock();

  rebuildScene();
  syncCamera();
}

function start({ lock = true, silent = false } = {}) {
  sfx.unlock();
  showScreen('title', false);
  showScreen('lose', false);
  showScreen('win', false);
  showScreen('hud', true);
  state.playing = true;
  state.over = false;
  state.won = false;
  state.frozen = false;
  state.startTime = performance.now();
  if (lock) input.requestLock();
  if (!silent) hud.message('Press E to flip gravity — collect 10 Sky Crystals');
}

// ------------------------------------------------------------------ actions

function flipGravity() {
  if (!state.playing || state.over) return;
  if (player.flipCd > 0) {
    hud.message(`Gravity drive recharging — ${player.flipCd.toFixed(1)}s`);
    return;
  }
  player.setGravity(-player.gUp);
  player.flipCd = FLIP_COOLDOWN;
  sfx.flip();
  hud.message(
    player.gUp === -1
      ? '▲ GRAVITY FLIPPED — you are falling up!'
      : '▼ Gravity normal — falling down',
    player.gUp === -1 ? 'flipped' : '',
  );
  hud.update(state, player);
}

function awardCrystal() {
  if (state.over) return;
  state.score += 10;
  state.collected += 1;
  sfx.crystal();
  hud.update(state, player);
  hud.message(`💎 Sky Crystal! +10  (${state.collected}/${WORLD.totalCrystals})`, 'crystal');
  if (state.collected >= WORLD.need) win();
}

function win() {
  if (state.over) return;
  state.over = true;
  state.won = true;
  sfx.win();
  hud.setWin(state.score, Math.max(1, Math.round((performance.now() - state.startTime) / 1000)));
  showScreen('win', true);
  document.exitPointerLock?.();
}

function lose() {
  if (state.over) return;
  state.over = true;
  sfx.lose();
  hud.setLose(state.score, state.collected);
  showScreen('lose', true);
  document.exitPointerLock?.();
}

/** DDA voxel raycast. Water is see-through, so you can look into the shallows. */
function raycast(origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = direction.x > 0 ? 1 : direction.x < 0 ? -1 : 0;
  const stepY = direction.y > 0 ? 1 : direction.y < 0 ? -1 : 0;
  const stepZ = direction.z > 0 ? 1 : direction.z < 0 ? -1 : 0;
  const deltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);
  let nextX = direction.x === 0 ? Infinity : (direction.x > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let nextY = direction.y === 0 ? Infinity : (direction.y > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let nextZ = direction.z === 0 ? Infinity : (direction.z > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let distance = 0;

  for (let guard = 0; guard < 256; guard++) {
    if (nextX < nextY && nextX < nextZ) {
      x += stepX;
      distance = nextX;
      nextX += deltaX;
      nx = -stepX; ny = 0; nz = 0;
    } else if (nextY < nextZ) {
      y += stepY;
      distance = nextY;
      nextY += deltaY;
      nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ;
      distance = nextZ;
      nextZ += deltaZ;
      nx = 0; ny = 0; nz = -stepZ;
    }
    if (distance > maxDistance) return null;

    const type = world.get(x, y, z);
    if (type !== AIR && type !== WATER) {
      return { x, y, z, type, nx, ny, nz, distance };
    }
  }
  return null;
}

function mineAtCursor() {
  if (!state.playing || state.over) return null;
  const hit = raycast(camera.position, camera.getWorldDirection(heading), REACH);
  if (!hit) return null;

  world.set(hit.x, hit.y, hit.z, AIR);
  renderer.rebuild(world);
  burst(hit.x, hit.y, hit.z, BLOCKS[hit.type].color);
  sfx.breakBlock();
  if (hit.type === CRYSTAL) awardCrystal();
  return hit;
}

function overlapsPlayer(bx, by, bz) {
  const p = player.pos;
  return (
    p.x + PLAYER.radius > bx && p.x - PLAYER.radius < bx + 1 &&
    p.y + PLAYER.halfHeight > by && p.y - PLAYER.halfHeight < by + 1 &&
    p.z + PLAYER.radius > bz && p.z - PLAYER.radius < bz + 1
  );
}

function placeAtCursor() {
  if (!state.playing || state.over) return null;
  const hit = raycast(camera.position, camera.getWorldDirection(heading), REACH);
  if (!hit) return null;

  const x = hit.x + hit.nx;
  const y = hit.y + hit.ny;
  const z = hit.z + hit.nz;
  if (x < 0 || x >= WORLD.w || z < 0 || z >= WORLD.d || y < 0 || y >= WORLD.h) return null;

  const current = world.get(x, y, z);
  if (current !== AIR && current !== WATER) return null;
  if (overlapsPlayer(x, y, z)) {
    hud.message('No room to place that block here');
    return null;
  }

  world.set(x, y, z, HOTBAR[selected]);
  renderer.rebuild(world);
  sfx.place();
  return { x, y, z, type: HOTBAR[selected] };
}

// ------------------------------------------------------------------ particles

function burst(x, y, z, color) {
  for (let i = 0; i < 14; i++) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.position.set(
      x + 0.5 + (Math.random() - 0.5) * 0.55,
      y + 0.5 + (Math.random() - 0.5) * 0.55,
      z + 0.5 + (Math.random() - 0.5) * 0.55,
    );
    particleGroup.add(mesh);
    particles.push({
      mesh,
      material,
      vx: (Math.random() - 0.5) * 3.6,
      vy: Math.random() * 2.6 + 0.8,
      vz: (Math.random() - 0.5) * 3.6,
      life: 1,
    });
  }
  if (particles.length > 180) {
    const dropped = particles.splice(0, particles.length - 180);
    for (const p of dropped) {
      particleGroup.remove(p.mesh);
      p.material.dispose();
    }
  }
}

function updateParticles(dt) {
  if (particles.length === 0) return;
  const alive = [];
  for (const p of particles) {
    p.life -= dt * 1.15;
    if (p.life <= 0) {
      particleGroup.remove(p.mesh);
      p.material.dispose();
      continue;
    }
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    p.vy -= 8 * dt;
    p.material.opacity = Math.max(0, p.life);
    p.mesh.scale.setScalar(0.6 + p.life * 0.5);
    alive.push(p);
  }
  particles = alive;
}

function clearParticles() {
  for (const p of particles) {
    particleGroup.remove(p.mesh);
    p.material.dispose();
  }
  particles = [];
}

// ------------------------------------------------------------------ loop

function update(dt) {
  if (!state.playing || state.over || state.frozen) return;
  state.elapsed += dt;
  player.update(dt, input.keys);
  if (player.landed) sfx.land();

  for (const orb of world.orbs) {
    if (orb.taken) continue;
    const dx = orb.x - player.pos.x;
    const dy = orb.y - player.pos.y;
    const dz = orb.z - player.pos.z;
    if (dx * dx + dy * dy + dz * dz < 2.4) {
      orb.taken = true;
      renderer.hideOrb(orb);
      awardCrystal();
    }
  }

  if (
    player.pos.y < -12 ||
    player.pos.y > WORLD.h + 18 ||
    player.pos.x < -45 || player.pos.x > WORLD.w + 45 ||
    player.pos.z < -45 || player.pos.z > WORLD.d + 45
  ) {
    lose();
  }

  hud.update(state, player);
}

function updateCamera(dt) {
  if (state.playing) {
    player.eye(camera.position);
    camera.rotation.set(player.pitch, player.yaw, player.gUp === -1 ? Math.PI : 0);
    return;
  }
  titleAngle += dt * 0.06;
  camera.position.set(
    32 + Math.sin(titleAngle) * 48,
    40 + Math.sin(titleAngle * 0.7) * 2.5,
    32 + Math.cos(titleAngle) * 48,
  );
  camera.lookAt(32, 24, 32);
  camera.rotation.z = 0;
}

function updateHighlight(dt) {
  highlightTimer -= dt;
  if (highlightTimer > 0) return;
  highlightTimer = 0.07;
  if (!state.playing || state.over) {
    renderer.setHighlight(null);
    return;
  }
  renderer.setHighlight(raycast(camera.position, camera.getWorldDirection(heading), REACH));
}

const STEP = 1 / 120;
let accumulator = 0;
let lastTime = performance.now();
let running = true;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - lastTime) / 1000));
  lastTime = now;

  accumulator += dt;
  let budget = 0;
  while (accumulator >= STEP && budget < 8) {
    update(STEP);
    accumulator -= STEP;
    budget += 1;
  }
  if (!state.playing || state.over) accumulator = 0;

  updateCamera(dt);
  updateHighlight(dt);
  if (!state.frozen) updateParticles(dt);
  renderer.updateOrbs(now * 0.001);
  renderer.updateClouds(dt);
  renderer.setSky(now);
  renderer.render();

  frames += 1;
  const shotFrames = params.get('auto') === '1' ? 20 : 48;
  if (STILL && frames >= shotFrames) {
    running = false;
    window.__SHOT_READY = true;
    return;
  }
  if (running) requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ input

const input = new Input(canvas, {
  onLook(dx, dy) {
    if (!state.playing || state.over) return;
    const sensitivity = 0.0022;
    player.yaw -= dx * sensitivity;
    // When you stand upside down, dragging down should still look down.
    player.pitch -= dy * sensitivity * (player.gUp === 1 ? 1 : -1);
    player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
  },
  onDigit(index) {
    if (!state.playing || index < 0 || index >= HOTBAR.length) return;
    selected = index;
    hud.select(index);
  },
  onFlip: flipGravity,
  onRestart() {
    if (state.playing || state.over) resetGame(true, true);
  },
  onAction(button) {
    if (!state.playing || state.over) return;
    if (button === 0) mineAtCursor();
    else if (button === 2) placeAtCursor();
  },
  onCycle(delta) {
    if (!state.playing) return;
    selected = (selected + delta + HOTBAR.length) % HOTBAR.length;
    hud.select(selected);
  },
  onLockChange(locked) {
    if (!locked && state.playing && !state.over) {
      hud.message('Click the world to capture the mouse');
    }
  },
});

document.getElementById('startBtn').addEventListener('click', () => {
  resetGame(true, true);
  hud.message('Press E to flip gravity — collect 10 Sky Crystals');
});
document.getElementById('againBtn').addEventListener('click', () => resetGame(true, true));
document.getElementById('winBtn').addEventListener('click', () => resetGame(true, true));

// ------------------------------------------------------------------ boot

renderer.rebuild(world);
renderer.addOrbs(world);
hud.update(state, player);

const game = {
  get state() { return state; },
  get hud() { return hud; },
  get player() { return player; },
  get world() { return world; },
  start,
  syncCamera,
  mineAtCursor,
  resetGame,
  freeze(value) { state.frozen = !!value; },
  step(seconds) {
    const ticks = Math.max(1, Math.min(2400, Math.round(seconds * 120)));
    for (let i = 0; i < ticks; i++) update(1 / 120);
    syncCamera();
    hud.update(state, player);
    return {
      y: player.pos.y,
      gUp: player.gUp,
      score: state.score,
      collected: state.collected,
      over: state.over,
    };
  },
};

applyShotMode({ params, game, world, player, renderer, camera });

window.GAME = {
  get player() { return player; },
  get world() { return world; },
  get state() { return state; },
  get score() { return state.score; },
  get collected() { return state.collected; },
  get particles() { return particles.length; },
  orbs() { return world.orbs; },
  setGrav(sign) {
    player.setGravity(sign === -1 ? -1 : 1);
    player.flipCd = 0;
    hud.update(state, player);
  },
  teleport(x, y, z, yaw, pitch) {
    player.pos.set(x, y, z);
    player.vel.set(0, 0, 0);
    player.onGround = false;
    if (yaw !== undefined) player.yaw = yaw;
    if (pitch !== undefined) player.pitch = pitch;
    syncCamera();
  },
  collect() { awardCrystal(); },
  step(seconds) { return game.step(seconds); },
  reset() { resetGame(true, false); },
  mine() { syncCamera(); return mineAtCursor(); },
  ready: false,
};
window.GAME.ready = true;

requestAnimationFrame(frame);
