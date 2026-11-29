// arena.js — the rooftop stage: dimensions, floor line, gravity and the shared
// physics step (movement integration, stage bounds, body push-apart) that both
// fighters live under. No drawing here; render.js paints what this describes.

export const ARENA = {
  width: 1152,
  height: 720,
  floorY: 596,          // y of the rooftop floor the fighters stand on
  minX: 56,             // left wall (a fighter's centre may not pass it)
  maxX: 1096,           // right wall
  gravity: 0.85,        // px per frame^2 pulling a jumping fighter back down
  jumpVelocity: -16.5,  // px per frame at the start of a jump
  walkSpeed: 4.4,       // px per frame while walking
  bodyWidth: 54,        // two fighters may not overlap closer than this
};

// Integrate one fighter's velocity, land them on the floor, keep them in stage.
export function stepBody(f) {
  f.x += f.vx;
  f.y += f.vy;
  if (f.y < ARENA.floorY) {
    f.vy += ARENA.gravity;
  } else {
    f.y = ARENA.floorY;
    f.vy = 0;
    f.grounded = true;
  }
  if (f.x < ARENA.minX) f.x = ARENA.minX;
  if (f.x > ARENA.maxX) f.x = ARENA.maxX;
}

// Two standing bodies push each other apart so they never share the same space.
export function separateBodies(a, b) {
  if (a.state === 'ko' || b.state === 'ko') return;
  const dx = b.x - a.x;
  const overlap = ARENA.bodyWidth - Math.abs(dx);
  if (overlap <= 0) return;
  const push = overlap / 2 * (dx >= 0 ? 1 : -1);
  a.x -= push;
  b.x += push;
  if (a.x < ARENA.minX) { b.x += ARENA.minX - a.x; a.x = ARENA.minX; }
  if (b.x > ARENA.maxX) { a.x -= b.x - ARENA.maxX; b.x = ARENA.maxX; }
}

// Each fighter always faces the other (turning is instant, classic for the genre).
export function faceEachOther(a, b) {
  a.facing = b.x >= a.x ? 1 : -1;
  b.facing = a.x >= b.x ? 1 : -1;
}
