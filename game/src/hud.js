// HUD: score, crystal goal, gravity readout, altitude, hotbar and toast messages.
import { BLOCKS, HOTBAR, WORLD } from './constants.js';

const cssColor = (value) => '#' + value.toString(16).padStart(6, '0');

export class Hud {
  constructor() {
    this.scoreEl = document.getElementById('scoreV');
    this.crystalsEl = document.getElementById('crys');
    this.barEl = document.getElementById('barFill');
    this.gravEl = document.getElementById('grav');
    this.gravValue = document.getElementById('gravV');
    this.gravHint = document.getElementById('gravHint');
    this.altEl = document.getElementById('altV');
    this.hotbarEl = document.getElementById('hotbar');
    this.toastEl = document.getElementById('msg');
    this.loseScore = document.getElementById('loseScore');
    this.winScore = document.getElementById('winScore');
    this.toastTimer = 0;
    this.slots = [];
    this.fillHotbar();
  }

  fillHotbar() {
    this.hotbarEl.innerHTML = '';
    this.slots = HOTBAR.map((type, index) => {
      const block = BLOCKS[type];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.type = String(type);
      slot.innerHTML =
        `<span class="key">${index + 1}</span>` +
        `<span class="swatch" style="background:${cssColor(block.color)}"></span>` +
        `<span class="name">${block.name}</span>`;
      this.hotbarEl.appendChild(slot);
      return slot;
    });
    this.select(0);
  }

  select(index) {
    this.slots.forEach((slot, i) => slot.classList.toggle('active', i === index));
  }

  update(state, player) {
    this.scoreEl.textContent = String(state.score);
    this.crystalsEl.textContent = `${state.collected} / ${WORLD.totalCrystals}`;
    const progress = Math.min(100, (state.collected / WORLD.need) * 100);
    this.barEl.style.width = progress.toFixed(1) + '%';

    const flipped = player.gUp === -1;
    this.gravEl.classList.toggle('flipped', flipped);
    this.gravEl.classList.toggle('normal', !flipped);
    this.gravValue.textContent = flipped ? '▲ FLIPPED' : '▼ NORMAL';
    this.gravHint.textContent = player.flipCd > 0
      ? `E · ${player.flipCd.toFixed(1)}s`
      : 'E · FLIP READY';
    this.altEl.textContent = `${Math.round(player.pos.y)}m`;
  }

  message(text, kind = '') {
    this.toastEl.textContent = text;
    this.toastEl.className = kind;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), 2300);
  }

  setLose(score, collected) {
    this.loseScore.textContent = `Score ${score} · ${collected} Sky Crystals collected`;
  }

  setWin(score, seconds) {
    this.winScore.textContent = `10 crystals in ${seconds}s · Score ${score}`;
  }
}
