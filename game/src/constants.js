// GRAVITY ISLES — shared block ids, palette and tuning.
// One source of truth for every module: world generation, physics, meshes and the HUD.

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAF = 5;
export const SAND = 6;
export const WATER = 7;
export const CRYSTAL = 8;
export const BRICK = 9;

// Index = block id. `pattern` selects the procedural 16x16 painter in textures.js.
export const BLOCKS = [
  null,
  { name: 'Grass', color: 0x6cc24a, top: 0x82d95c, pattern: 'grass', sides: true },
  { name: 'Dirt', color: 0x8b5a33, pattern: 'dirt' },
  { name: 'Stone', color: 0x8e949f, pattern: 'stone' },
  { name: 'Wood', color: 0x7b4a22, pattern: 'wood' },
  { name: 'Leaves', color: 0x2f9e46, pattern: 'leaf' },
  { name: 'Sand', color: 0xe7d18b, pattern: 'sand' },
  { name: 'Water', color: 0x2f7fd4, pattern: 'water', transparent: true },
  { name: 'Crystal', color: 0x35e0ff, pattern: 'crystal', emissive: 0x1ac9ff },
  { name: 'Brick', color: 0xb8543f, pattern: 'brick' },
];

// The seven placeable blocks, keys 1-7.
export const HOTBAR = [GRASS, DIRT, STONE, WOOD, LEAF, BRICK, CRYSTAL];

export const WORLD = {
  w: 64,
  d: 64,
  h: 84,
  // 10 of the 20 crystals win the run.
  need: 10,
  totalCrystals: 20,
  seed: 1,
};

export const PLAYER = {
  radius: 0.32,
  halfHeight: 0.9,
  eyeOffset: 0.62,
};

export const REACH = 6;
export const FLIP_COOLDOWN = 2.5;

// Physics, in blocks and seconds.
export const GRAVITY_ACCEL = 22;
export const JUMP_SPEED = 8.4;
export const WALK_SPEED = 5.6;
export const SPRINT_SPEED = 8.8;
export const MAX_FALL = 34;
