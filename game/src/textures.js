// Procedural 16x16 pixel-art textures, painted on canvases at load time.
// The game ships no image files: every pixel below is drawn here.
import * as THREE from 'three';
import { BLOCKS, GRASS, DIRT } from './constants.js';
import { mulberry32 } from './noise.js';

const SIZE = 16;

/** Lighten or darken a hex colour, keeping it inside sRGB. */
function tone(color, delta, saturation = 0) {
  const c = new THREE.Color(color);
  c.offsetHSL(saturation, 0, delta);
  return '#' + c.getHexString();
}

function px(g, x, y, color, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(((x % SIZE) + SIZE) % SIZE, ((y % SIZE) + SIZE) % SIZE, w, h);
}

/** Base coat: every cell a slightly different tone, so nothing looks flat. */
function coat(g, base, rnd, spread = 0.07, sat = 0.02) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const c = new THREE.Color(base);
      c.offsetHSL((rnd() - 0.5) * sat, 0, (rnd() - 0.5) * spread);
      px(g, x, y, '#' + c.getHexString());
    }
  }
}

const brush = {
  grassTop(g, base, rnd) {
    coat(g, base, rnd, 0.09);
    for (let i = 0; i < 26; i++) {
      const light = rnd() > 0.5;
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, light ? 0.1 : -0.1));
    }
    // A few brighter blades.
    for (let i = 0; i < 10; i++) {
      const x = (rnd() * SIZE) | 0;
      const y = (rnd() * SIZE) | 0;
      px(g, x, y, tone(base, 0.14), 1, 2);
    }
  },

  grassSide(g, base, rnd) {
    // Dirt body with a ragged green crown along the top edge.
    coat(g, BLOCKS[DIRT].color, rnd, 0.08);
    for (let i = 0; i < 14; i++) {
      px(g, (rnd() * SIZE) | 0, 6 + ((rnd() * 9) | 0), tone(BLOCKS[DIRT].color, -0.1), 1, 1);
    }
    for (let x = 0; x < SIZE; x++) {
      const crown = 3 + (rnd() > 0.6 ? 1 : 0) + (rnd() > 0.85 ? 1 : 0);
      for (let y = 0; y < crown; y++) {
        const c = new THREE.Color(base);
        c.offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
        px(g, x, y, '#' + c.getHexString());
      }
      if (rnd() > 0.5) px(g, x, crown, tone(base, -0.09));
    }
    for (let i = 0; i < 8; i++) px(g, (rnd() * SIZE) | 0, (rnd() * 3) | 0, tone(base, 0.12));
  },

  dirt(g, base, rnd) {
    coat(g, base, rnd, 0.08);
    for (let i = 0; i < 22; i++) {
      const x = (rnd() * SIZE) | 0;
      const y = (rnd() * SIZE) | 0;
      px(g, x, y, tone(base, -0.11), rnd() > 0.6 ? 2 : 1, 1);
    }
    for (let i = 0; i < 12; i++) px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, 0.11));
  },

  stone(g, base, rnd) {
    coat(g, base, rnd, 0.06);
    // Short diagonal cracks.
    for (let i = 0; i < 6; i++) {
      let x = (rnd() * SIZE) | 0;
      let y = (rnd() * SIZE) | 0;
      for (let step = 0; step < 4; step++) {
        px(g, x, y, tone(base, -0.14));
        x += rnd() > 0.5 ? 1 : -1;
        y += 1;
      }
    }
    for (let i = 0; i < 9; i++) px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, 0.1));
  },

  wood(g, base, rnd) {
    coat(g, base, rnd, 0.09);
    // Vertical grain: dark groove, light highlight, every four columns.
    for (let x = 0; x < SIZE; x += 4) {
      px(g, x, 0, tone(base, -0.13), 1, SIZE);
      px(g, x + 2, 0, tone(base, 0.08), 1, SIZE);
    }
    for (let i = 0; i < 7; i++) {
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, -0.16), 1, 2);
    }
  },

  leaf(g, base, rnd) {
    coat(g, base, rnd, 0.13, 0.05);
    for (let i = 0; i < 38; i++) {
      const up = rnd() > 0.55;
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, up ? 0.12 : -0.16));
    }
    // Holes of sky between clusters.
    for (let i = 0; i < 5; i++) {
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, -0.24), 2, 1);
    }
  },

  sand(g, base, rnd) {
    coat(g, base, rnd, 0.05);
    for (let i = 0; i < 28; i++) {
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, rnd() > 0.5 ? 0.08 : -0.08));
    }
  },

  water(g, base, rnd) {
    coat(g, base, rnd, 0.07, 0.04);
    for (let y = 2; y < SIZE; y += 5) {
      for (let x = 0; x < SIZE; x++) {
        if (rnd() > 0.25) px(g, x, y, tone(base, 0.12));
      }
    }
  },

  crystal(g, base, rnd) {
    coat(g, base, rnd, 0.08, 0.04);
    // A bright facet running diagonally, with a darker edge beside it.
    for (let y = 0; y < SIZE; y++) {
      px(g, (y * 2 + 3) % SIZE, y, tone(0xbdf8ff, 0.3));
      if (y % 3 === 0) px(g, (y * 2 + 4) % SIZE, y, tone(0x0a9ec7, -0.16));
    }
    for (let i = 0; i < 10; i++) px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, '#eafeff');
  },

  brick(g, base, rnd) {
    coat(g, base, rnd, 0.06);
    // Mortar: one horizontal course every eight rows, staggered headers.
    for (let y = 0; y < SIZE; y += 8) {
      px(g, 0, y, tone(0xd9c9b9, 0.14), SIZE, 1);
      const stagger = (y / 8) % 2 === 0 ? 0 : 4;
      for (let x = stagger; x < SIZE; x += 8) px(g, x, y, tone(0xd9c9b9, 0.14), 1, 8);
    }
    for (let i = 0; i < 9; i++) {
      px(g, (rnd() * SIZE) | 0, (rnd() * SIZE) | 0, tone(base, -0.1));
    }
  },
};

function paint(pattern, color, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  brush[pattern](g, color, mulberry32(seed));

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** One texture per block id; grass gets distinct top, side and bottom faces. */
export function makeBlockTextures() {
  const textures = new Map();
  for (let id = 1; id < BLOCKS.length; id++) {
    const block = BLOCKS[id];
    const seed = 0x9e3779b9 ^ Math.imul(id, 2654435761);

    if (id === GRASS) {
      textures.set(id, {
        top: paint('grassTop', block.top, seed + 11),
        side: paint('grassSide', block.color, seed + 12),
        bottom: paint('dirt', BLOCKS[DIRT].color, seed + 13),
        main: paint('grassSide', block.color, seed + 14),
      });
    } else {
      textures.set(id, { main: paint(block.pattern, block.color, seed) });
    }
  }
  return textures;
}
