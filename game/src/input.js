// input.js — both players' hands. Player 1 fights from the left side of the
// keyboard (A/D move, W jump, S block, F punch, G kick); Player 2 from the right
// (arrow keys, Down blocks, K punch, L kick). Also holds the simple sparring AI
// that can drive Player 2 for one-player practice when toggled on.

const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL' };

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set(); // went down since the last frame was read
    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => { this.held.clear(); this.pressed.clear(); });
  }

  // Read one player's intent for this frame.
  intent(player) {
    const k = player === 1 ? P1_KEYS : P2_KEYS;
    const out = {
      move: (this.held.has(k.right) ? 1 : 0) - (this.held.has(k.left) ? 1 : 0),
      jump: this.pressed.has(k.jump),
      block: this.held.has(k.block),
      punch: this.pressed.has(k.punch),
      kick: this.pressed.has(k.kick),
    };
    return out;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Call once at the end of each frame so `pressed` means "this frame only".
  endFrame() {
    this.pressed.clear();
  }
}

// A deliberately readable sparring partner: it walks at its opponent, guards
// when a blow is coming, and throws the move whose reach fits the distance.
// It reacts on a slow think timer so a learner can read it back.
export class SparringAI {
  constructor() {
    this.thinkLeft = 0;
    this.plan = { move: 0, jump: false, block: false, punch: false, kick: false };
    this.seed = 1234567;
  }

  // Small deterministic pseudo-random so practice feels varied but fair.
  nextRandom() {
    this.seed = (this.seed * 1103515245 + 12345) % 2147483648;
    return this.seed / 2147483648;
  }

  intent(me, foe) {
    if (--this.thinkLeft > 0) return this.plan;
    this.thinkLeft = 9 + Math.floor(this.nextRandom() * 8);
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x >= me.x ? 1 : -1;
    const plan = { move: 0, jump: false, block: false, punch: false, kick: false };
    if (foe.state === 'attack' && dist < 190 && this.nextRandom() < 0.55) {
      plan.block = true;
    } else if (dist > 118) {
      plan.move = toward;
      if (dist > 320 && this.nextRandom() < 0.25) plan.jump = true;
    } else if (dist > 92) {
      plan.kick = this.nextRandom() < 0.8;
      plan.punch = !plan.kick;
    } else {
      plan.punch = this.nextRandom() < 0.65;
      plan.kick = !plan.punch;
      if (this.nextRandom() < 0.2) plan.move = -toward;
    }
    this.plan = plan;
    return plan;
  }
}
