// fighter.js — one fighter: who they are, the moves they can throw, and the state
// machine that runs them (idle, walk, jump, attack, hitstun, blockstun, ko, win).
// A move is data: how long it winds up, how long its limb is live, how long the
// fighter needs to recover, how far it reaches and what it costs the other fighter.

export const MOVES = {
  punch: { name: 'punch', startup: 5, active: 6, recovery: 9, reach: 86, damage: 6, knockback: 5, stun: 11, height: 'high' },
  kick: { name: 'kick', startup: 10, active: 7, recovery: 16, reach: 112, damage: 10, knockback: 9, stun: 15, height: 'low' },
};

const MAX_HEALTH = 100;
const BLOCK_CHIP = 0.2; // a blocked hit still chips a fifth of its damage

export class Fighter {
  constructor(kind, name, x) {
    this.kind = kind;           // 'ember' or 'gale' — render.js paints by kind
    this.name = name;
    this.homeX = x;
    this.maxHealth = MAX_HEALTH;
    this.reset();
  }

  reset() {
    this.x = this.homeX;
    this.y = 0; // set to the floor by main.js via arena.floorY on round start
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.facing = this.homeX < 576 ? 1 : -1;
    this.health = this.maxHealth;
    this.state = 'idle';        // idle | attack | hitstun | blockstun | ko | win
    this.stateFrames = 0;
    this.stunLeft = 0;
    this.move = null;           // the MOVES entry being thrown, while attacking
    this.moveHasHit = false;    // one throw connects at most once
    this.blocking = false;
    this.walkPhase = 0;         // drives the leg swing while walking
    this.roundsWon = 0;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hitstun' || this.state === 'blockstun';
  }

  get down() {
    return this.state === 'ko';
  }

  // Begin a move if the fighter is free to act; returns true when it started.
  startMove(moveName) {
    if (this.busy || this.down || this.state === 'win') return false;
    this.move = MOVES[moveName];
    this.moveHasHit = false;
    this.state = 'attack';
    this.stateFrames = 0;
    this.vx = 0;
    return true;
  }

  // The live striking point of the move being thrown, or null when not active.
  strikePoint() {
    if (this.state !== 'attack' || !this.move) return null;
    const t = this.stateFrames;
    if (t < this.move.startup || t >= this.move.startup + this.move.active) return null;
    const reach = this.move.reach;
    return {
      x: this.x + this.facing * reach,
      y: this.move.height === 'high' ? this.y - 118 : this.y - 44,
      move: this.move,
    };
  }

  // Take a connecting hit. `attacker` threw it; returns 'hit' or 'blocked'.
  takeHit(attacker) {
    const move = attacker.move;
    if (this.blocking && this.grounded) {
      this.health = Math.max(0, this.health - Math.ceil(move.damage * BLOCK_CHIP));
      this.state = 'blockstun';
      this.stateFrames = 0;
      this.vx = attacker.facing * move.knockback * 0.45;
      return 'blocked';
    }
    this.health = Math.max(0, this.health - move.damage);
    this.vx = attacker.facing * move.knockback;
    this.move = null; // being hit interrupts whatever this fighter was throwing
    if (this.health <= 0) {
      this.state = 'ko';
      this.vx = attacker.facing * (move.knockback + 7);
    } else {
      this.state = 'hitstun';
      this.stunLeft = move.stun;
    }
    this.stateFrames = 0;
    return 'hit';
  }

  // Advance timers and state transitions one frame. Movement itself is applied
  // by main.js (it owns the inputs); this only ages whatever state we are in.
  age() {
    this.stateFrames++;
    if (this.state === 'attack' && this.move) {
      const total = this.move.startup + this.move.active + this.move.recovery;
      if (this.stateFrames >= total) {
        this.state = 'idle';
        this.move = null;
        this.stateFrames = 0;
      }
    } else if (this.state === 'hitstun') {
      if (this.stunLeft !== undefined && --this.stunLeft <= 0) {
        this.state = 'idle';
        this.stateFrames = 0;
      }
    } else if (this.state === 'blockstun') {
      if (this.stateFrames >= 7) {
        this.state = 'idle';
        this.stateFrames = 0;
      }
    }
    // Friction: knockback slides to a stop on the ground.
    if (this.grounded) {
      if (Math.abs(this.vx) < 0.4) this.vx = 0;
      else this.vx *= 0.78;
    }
  }
}
