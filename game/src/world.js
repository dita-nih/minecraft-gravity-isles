// The world: one 64x64 floating island, three mid-sky islets and an inverted island above.
// Generation is seeded, so a seed always rebuilds the same isles and the same crystal spots.
import {
  AIR, GRASS, DIRT, STONE, WOOD, LEAF, SAND, WATER, CRYSTAL, WORLD,
} from './constants.js';
import { mulberry32, fbm } from './noise.js';

const W = WORLD.w;
const D = WORLD.d;
const H = WORLD.h;
const CX = 31.5;
const CZ = 31.5;
const TAU = Math.PI * 2;

export class World {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    // Sparse grid keyed by a single integer: (y * d + z) * w + x.
    this.voxels = new Map();
    this.surfaceY = new Map();      // main-island terrain height before trees
    this.crystalBlocks = [];        // {x, y, z}
    this.orbs = [];                 // {x, y, z, phase, taken, mesh, shell}
    this.trees = [];                // {x, z, top, trunk}
    this.upsideDown = null;
    this.spawn = { x: CX, y: 30, z: CZ };
    this.generate();
  }

  inside(x, y, z) {
    return x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H;
  }

  slot(x, y, z) {
    return (y * D + z) * W + x;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.voxels.get(this.slot(x, y, z)) || AIR;
  }

  set(x, y, z, type) {
    if (!this.inside(x, y, z)) return;
    const key = this.slot(x, y, z);
    if (type) this.voxels.set(key, type);
    else this.voxels.delete(key);
  }

  /** Anything you can stand on: water is swimmable air for collision. */
  solidAt(x, y, z) {
    const type = this.get(x, y, z);
    return type !== AIR && type !== WATER;
  }

  /** Anything that hides the face behind it. */
  opaqueAt(x, y, z) {
    return this.solidAt(x, y, z);
  }

  forEach(visit) {
    for (const [key, type] of this.voxels) {
      const x = key % W;
      const rest = (key - x) / W;
      const z = rest % D;
      const y = (rest - z) / D;
      visit(x, y, z, type);
    }
  }

  /** Highest solid block in a column, or -1 for open sky. */
  groundYAt(x, z) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    for (let y = H - 1; y >= 0; y--) {
      if (this.solidAt(bx, y, bz)) return y;
    }
    return -1;
  }

  // -------------------------------------------------------------- generation

  generate() {
    const rnd = mulberry32(this.seed ^ 0x51ed270b);
    this.mainIsland();
    this.mainIslandTrees(rnd);
    this.skyIslets(rnd);
    this.invertedIsland(rnd);
    this.mainIslandCrystals(rnd);
    this.floatingOrbs(rnd);

    const centre = this.surfaceY.get('32,32') ?? 16;
    this.spawn = { x: CX, y: centre + 1.9, z: CZ };
  }

  mainIsland() {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        const dx = x - CX;
        const dz = z - CZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 34) continue;

        const angle = Math.atan2(dz, dx);
        const wobble = (fbm(x * 0.055 + 4.1, z * 0.055 - 2.3, this.seed) - 0.5) * 5.2;
        const limb = Math.sin(angle * 3 + (this.seed % 17) * 0.7) * 1.15;
        const coast = 26.5 + wobble + limb;
        if (dist > coast) continue;

        const edge = 1 - dist / coast;             // 1 at the centre, 0 at the shore
        const top = Math.floor(
          12
          + fbm(x * 0.075 + 13.2, z * 0.075 - 7.4, this.seed + 7) * 6.4
          + edge * 2.8
          + (fbm(x * 0.19, z * 0.19, this.seed + 19) - 0.5) * 1.4,
        );
        const depth = 3 + edge * 11 + fbm(x * 0.14 + 8, z * 0.14 + 3, this.seed + 31) * 3.5;
        const bottom = Math.max(1, Math.floor(top - depth));

        for (let y = bottom; y <= top; y++) {
          let type = STONE;
          if (y === top) type = edge < 0.13 ? SAND : GRASS;
          else if (y >= top - 2) type = DIRT;
          this.set(x, y, z, type);
        }
        this.surfaceY.set(x + ',' + z, top);
      }
    }
  }

  mainIslandTrees(rnd) {
    for (let attempt = 0; attempt < 34; attempt++) {
      const x = 6 + Math.floor(rnd() * (W - 12));
      const z = 6 + Math.floor(rnd() * (D - 12));
      const top = this.surfaceY.get(x + ',' + z);
      if (top === undefined) continue;
      if (this.get(x, top, z) !== GRASS) continue;
      if (this.get(x, top + 1, z) !== AIR) continue;
      if (Math.hypot(x - CX, z - CZ) < 7.5) continue;
      if (this.trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < 5.5)) continue;

      const trunk = 4 + Math.floor(rnd() * 3);
      for (let dy = 1; dy <= trunk; dy++) this.set(x, top + dy, z, WOOD);

      const crown = top + trunk;
      for (let dy = -1; dy <= 1; dy++) {
        const radius = dy === 1 ? 1 : 2;
        for (let dx = -radius; dx <= radius; dx++) {
          for (let dz = -radius; dz <= radius; dz++) {
            if (dx === 0 && dz === 0 && dy < 1) continue;
            if (Math.abs(dx) + Math.abs(dz) > (dy === 1 ? 2 : 3)) continue;
            if (this.get(x + dx, crown + dy, z + dz) === AIR) {
              this.set(x + dx, crown + dy, z + dz, LEAF);
            }
          }
        }
      }
      this.set(x, crown + 2, z, LEAF);
      this.trees.push({ x, z, top, trunk });
    }
  }

  skyIslets(rnd) {
    const islets = [
      { x: 13, z: 15, y: 30, r: 6.4, tree: true, crystal: [2, 1] },
      { x: 50, z: 47, y: 34, r: 5.4, tree: false, crystal: [-2, 1] },
      { x: 15, z: 49, y: 27, r: 4.6, tree: false, crystal: [1, -1] },
    ];

    for (const isle of islets) {
      const reach = Math.ceil(isle.r);
      for (let dx = -reach; dx <= reach; dx++) {
        for (let dz = -reach; dz <= reach; dz++) {
          const dist = Math.hypot(dx, dz);
          const shape = isle.r * (0.82 + fbm((isle.x + dx) * 0.25, (isle.z + dz) * 0.25, this.seed + 71) * 0.28);
          if (dist > shape) continue;
          const edge = 1 - dist / shape;
          const thickness = 2 + Math.floor(edge * 3.4);
          const top = isle.y + (edge > 0.55 ? 0 : -1);
          for (let k = 0; k < thickness; k++) {
            const type = k === 0 ? GRASS : k === 1 ? DIRT : STONE;
            this.set(isle.x + dx, top - k, isle.z + dz, type);
          }
        }
      }

      if (isle.tree) this.skyTree(isle.x, isle.y, isle.z);

      // One crystal per islet: the preferred spot, else the nearest grass column to it.
      const wanted = { x: isle.x + isle.crystal[0], z: isle.z + isle.crystal[1] };
      let placed = false;
      for (let ring = 0; ring <= 4 && !placed; ring++) {
        for (let ox = -ring; ox <= ring && !placed; ox++) {
          for (let oz = -ring; oz <= ring && !placed; oz++) {
            if (Math.max(Math.abs(ox), Math.abs(oz)) !== ring) continue;
            const x = wanted.x + ox;
            const z = wanted.z + oz;
            const top = this.groundYAt(x, z);
            if (top < 0 || this.get(x, top, z) !== GRASS) continue;
            if (this.get(x, top + 1, z) !== AIR) continue;
            this.set(x, top + 1, z, CRYSTAL);
            this.crystalBlocks.push({ x, y: top + 1, z });
            placed = true;
          }
        }
      }
    }
  }

  skyTree(x, y, z) {
    for (let dy = 1; dy <= 3; dy++) this.set(x, y + dy, z, WOOD);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        if (this.get(x + dx, y + 4, z + dz) === AIR) this.set(x + dx, y + 4, z + dz, LEAF);
      }
    }
    this.set(x, y + 5, z, LEAF);
  }

  invertedIsland() {
    const UX = 32;
    const UZ = 32;
    const UY = 56;
    const UR = 12.6;

    for (let dx = -Math.ceil(UR); dx <= Math.ceil(UR); dx++) {
      for (let dz = -Math.ceil(UR); dz <= Math.ceil(UR); dz++) {
        const dist = Math.hypot(dx, dz);
        const shape = UR * (0.9 + fbm((UX + dx) * 0.16 + 9, (UZ + dz) * 0.16 - 4, this.seed + 101) * 0.2);
        if (dist > shape) continue;
        const edge = 1 - dist / shape;
        const thickness = 2 + Math.floor(edge * 5.2);
        for (let k = 0; k < thickness; k++) {
          // Grass is the lowest face here: the island reads green from below.
          const type = k === 0 ? GRASS : k < 3 ? DIRT : STONE;
          this.set(UX + dx, UY + k, UZ + dz, type);
        }
      }
    }

    // Trees hanging downward from the underside.
    const hangers = [[-4, -3], [4, -4], [0, 5], [-6, 4]];
    for (const [ox, oz] of hangers) {
      const x = UX + ox;
      const z = UZ + oz;
      this.set(x, UY - 1, z, WOOD);
      this.set(x, UY - 2, z, WOOD);
      this.set(x, UY - 3, z, LEAF);
      this.set(x + 1, UY - 3, z, LEAF);
      this.set(x - 1, UY - 3, z, LEAF);
      this.set(x, UY - 3, z + 1, LEAF);
      this.set(x, UY - 3, z - 1, LEAF);
      this.set(x, UY - 4, z, LEAF);
    }

    // Three crystals set into the underside face.
    const seams = [[-7, 1], [6, -2], [1, -7]];
    let set3 = 0;
    for (const [ox, oz] of seams) {
      const x = UX + ox;
      const z = UZ + oz;
      if (this.get(x, UY, z) !== GRASS || this.get(x, UY - 1, z) !== AIR) continue;
      this.set(x, UY - 1, z, CRYSTAL);
      this.crystalBlocks.push({ x, y: UY - 1, z });
      set3 += 1;
    }
    if (set3 < 3) {
      outer:
      for (let dx = -12; dx <= 12; dx++) {
        for (let dz = -12; dz <= 12; dz++) {
          if (set3 >= 3) break outer;
          const x = UX + dx;
          const z = UZ + dz;
          if (this.get(x, UY, z) !== GRASS || this.get(x, UY - 1, z) !== AIR) continue;
          if (Math.hypot(dx, dz) < 4) continue;
          this.set(x, UY - 1, z, CRYSTAL);
          this.crystalBlocks.push({ x, y: UY - 1, z });
          set3 += 1;
        }
      }
    }

    this.upsideDown = { x: UX, y: UY, z: UZ, r: UR };
  }

  mainIslandCrystals(rnd) {
    for (let i = 0; i < 6; i++) {
      let placed = false;
      for (let attempt = 0; attempt < 28 && !placed; attempt++) {
        const angle = (i / 6) * TAU + (rnd() - 0.5) * 0.7;
        const radius = 9 + rnd() * 15;
        const x = Math.round(CX + Math.cos(angle) * radius);
        const z = Math.round(CZ + Math.sin(angle) * radius);
        const top = this.surfaceY.get(x + ',' + z);
        if (top === undefined) continue;
        const surface = this.get(x, top, z);
        if (surface !== GRASS && surface !== SAND) continue;
        if (this.get(x, top + 1, z) !== AIR) continue;
        if (Math.hypot(x - CX, z - CZ) < 4.5) continue;
        this.set(x, top + 1, z, CRYSTAL);
        this.crystalBlocks.push({ x, y: top + 1, z });
        placed = true;
      }
      if (!placed) this.findCrystalSpot(i);
    }
    // Belt and braces: the run always has exactly 12 crystal blocks to mine.
    for (let guard = 0; this.crystalBlocks.length < 12 && guard < 400; guard++) {
      this.findCrystalSpot(this.crystalBlocks.length);
    }
  }

  /** Fallback scan over the main island surface for one more crystal block. */
  findCrystalSpot() {
    for (const [key, top] of this.surfaceY) {
      const [x, z] = key.split(',').map(Number);
      if (Math.hypot(x - CX, z - CZ) < 6) continue;
      const surface = this.get(x, top, z);
      if (surface !== GRASS && surface !== SAND) continue;
      if (this.get(x, top + 1, z) !== AIR) continue;
      if (this.crystalBlocks.some((c) => Math.hypot(c.x - x, c.z - z) < 3)) continue;
      this.set(x, top + 1, z, CRYSTAL);
      this.crystalBlocks.push({ x, y: top + 1, z });
      return true;
    }
    return false;
  }

  floatingOrbs(rnd) {
    const spots = [
      { x: 32, y: 27, z: 19 },
      { x: 20, y: 25, z: 44 },
      { x: 46, y: 26, z: 22 },
      { x: 24, y: 40, z: 29 },
      { x: 43, y: 43, z: 40 },
      { x: 33, y: 46, z: 21 },
      { x: 27, y: 50, z: 38 },
      { x: 39, y: 51, z: 27 },
    ];
    for (const spot of spots) {
      let y = spot.y;
      while (y < H - 2 && this.solidAt(spot.x, y, spot.z)) y++;
      this.orbs.push({
        x: spot.x + 0.5,
        y: y + 0.5,
        z: spot.z + 0.5,
        phase: rnd() * TAU,
        taken: false,
        mesh: null,
        shell: null,
      });
    }
  }
}

export { W, D, H, CX, CZ };
