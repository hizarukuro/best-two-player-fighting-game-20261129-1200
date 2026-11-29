// main.js — the match itself: two fighters, best of three rounds, a 60-second
// clock. Owns the phases (title, intro, fight, roundEnd, matchEnd), reads both
// players' intents, resolves strikes (hitstop, sparks, chip damage on a block),
// and hands every frame to render.js. A ?shot=<scene> URL freezes a staged
// scene instead of playing, which is how the entry's screenshots are taken.

import { ARENA, stepBody, separateBodies, faceEachOther } from './arena.js';
import { Fighter } from './fighter.js';
import { Keyboard, SparringAI } from './input.js';
import { SoundKit } from './sound.js';
import { drawStage, drawFighter, drawSparks, drawHUD, drawBanner, drawTitleCard } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keyboard = new Keyboard();
const ai = new SparringAI();
const sound = new SoundKit();

const ROUND_SECONDS = 60;
const ROUNDS_TO_WIN = 2;

const p1 = new Fighter('ember', 'EMBER', 356);
const p2 = new Fighter('gale', 'GALE', 796);

const match = {
  phase: 'title', // title | intro | fight | roundEnd | matchEnd
  round: 1,
  phaseFrames: 0,
  timerFrames: ROUND_SECONDS * 60,
  hitstop: 0,
  sparks: [],
  aiOn: false,
  roundWinner: null,
  endByKO: false,
  frozen: false,
};

function resetFighter(f) {
  const won = f.roundsWon;
  f.reset();
  f.roundsWon = won;
  f.y = ARENA.floorY;
}

function startMatch() {
  p1.roundsWon = 0;
  p2.roundsWon = 0;
  match.round = 1;
  startRound();
}

function startRound() {
  resetFighter(p1);
  resetFighter(p2);
  faceEachOther(p1, p2);
  match.timerFrames = ROUND_SECONDS * 60;
  match.phase = 'intro';
  match.phaseFrames = 0;
  match.roundWinner = null;
  match.endByKO = false;
  match.sparks.length = 0;
}

function decideRound(winner, byKO) {
  match.roundWinner = winner;
  match.endByKO = byKO;
  if (winner) winner.roundsWon++;
  match.phase = 'roundEnd';
  match.phaseFrames = 0;
  if (byKO) sound.ko(); else sound.bell();
}

function advanceAfterRound() {
  if (p1.roundsWon >= ROUNDS_TO_WIN || p2.roundsWon >= ROUNDS_TO_WIN) {
    match.phase = 'matchEnd';
    const champion = p1.roundsWon > p2.roundsWon ? p1 : p2;
    champion.state = 'win';
    match.phaseFrames = 0;
  } else {
    match.round++;
    startRound();
  }
}

// ---------- per-frame update ----------

function applyIntent(f, intent) {
  if (match.phase !== 'fight' || f.down || f.state === 'win') return;
  f.blocking = intent.block && f.grounded && !f.busy;
  if (f.busy) return;
  if (!f.blocking) {
    if (intent.punch && f.startMove('punch')) sound.swing();
    else if (intent.kick && f.startMove('kick')) sound.swing();
  }
  if (f.grounded && !f.blocking) {
    f.vx = intent.move * ARENA.walkSpeed;
    if (intent.move !== 0) f.walkPhase += 0.22;
    if (intent.jump) {
      f.vy = ARENA.jumpVelocity;
      f.grounded = false;
    }
  } else if (f.grounded) {
    f.vx = 0;
  }
}

function resolveStrikes() {
  for (const [attacker, defender] of [[p1, p2], [p2, p1]]) {
    const point = attacker.strikePoint();
    if (!point || attacker.moveHasHit || defender.down) continue;
    const dx = Math.abs(point.x - defender.x);
    const inVertical = point.y > defender.y - 168 && point.y < defender.y + 6;
    if (dx >= 50 || !inVertical) continue;
    attacker.moveHasHit = true;
    const result = defender.takeHit(attacker);
    match.sparks.push({
      x: point.x, y: point.y, age: 0, max: 16,
      kind: result === 'blocked' ? 'block' : 'hit',
      spin: Math.random() * Math.PI,
    });
    if (result === 'blocked') {
      sound.blocked();
      match.hitstop = Math.max(match.hitstop, 2);
    } else {
      sound.hit();
      match.hitstop = Math.max(match.hitstop, 5); // the frame a hit stops on
      if (defender.state === 'ko') decideRound(attacker, true);
    }
  }
}

function update() {
  match.phaseFrames++;
  if (match.hitstop > 0) {
    match.hitstop--;
    return;
  }
  const intent1 = keyboard.intent(1);
  const intent2 = match.aiOn ? ai.intent(p2, p1) : keyboard.intent(2);

  if (match.phase === 'intro' && match.phaseFrames > 105) {
    match.phase = 'fight';
    match.phaseFrames = 0;
    sound.bell();
  }
  if (match.phase === 'fight') {
    applyIntent(p1, intent1);
    applyIntent(p2, intent2);
    resolveStrikes();
    if (match.phase === 'fight') { // a KO above may have ended the round already
      match.timerFrames--;
      if (match.timerFrames <= 0) {
        const winner = p1.health === p2.health ? null : (p1.health > p2.health ? p1 : p2);
        decideRound(winner, false);
      }
    }
  }
  if (match.phase === 'roundEnd') {
    if (match.phaseFrames === 45 && match.roundWinner) match.roundWinner.state = 'win';
    if (match.phaseFrames > 185) advanceAfterRound();
  }
  for (const f of [p1, p2]) {
    f.age();
    stepBody(f);
  }
  separateBodies(p1, p2);
  if (!p1.down && !p2.down) faceEachOther(p1, p2);
  for (const s of match.sparks) s.age++;
  match.sparks = match.sparks.filter((s) => s.age < s.max);
}

// ---------- banners ----------

function bannerFor() {
  switch (match.phase) {
    case 'intro':
      return match.phaseFrames < 62
        ? { big: `ROUND ${match.round}`, sub: match.round === 1 ? 'First to two rounds takes the night' : '' }
        : { big: 'FIGHT!', sub: '' };
    case 'roundEnd':
      if (match.endByKO) return { big: 'K.O.!', sub: match.roundWinner ? `${match.roundWinner.name} TAKES THE ROUND` : '' };
      return { big: 'TIME!', sub: match.roundWinner ? `${match.roundWinner.name} TAKES THE ROUND` : 'A DRAWN ROUND' };
    case 'matchEnd': {
      const champion = p1.roundsWon > p2.roundsWon ? p1 : p2;
      return { big: `${champion.name} WINS!`, sub: 'Press ENTER for a rematch' };
    }
    default:
      return { big: '', sub: '' };
  }
}

// ---------- staged scenes for screenshots (?shot=start|hit|ko|round2) ----------

function stageShotScene(name) {
  match.frozen = true;
  match.phase = 'fight';
  p1.y = ARENA.floorY;
  p2.y = ARENA.floorY;
  if (name === 'hit') {
    p1.x = 452; p2.x = 566;
    p2.health = 78;
    match.timerFrames = 47 * 60;
    p1.startMove('punch');
    p1.stateFrames = p1.move.startup + 2; // fist fully out
    p2.state = 'hitstun';
    p2.stunLeft = 999;
    match.sparks.push({ x: p1.x + p1.move.reach, y: p1.y - 118, age: 3, max: 60, kind: 'hit', spin: 0.6 });
  } else if (name === 'ko') {
    p1.x = 452; p2.x = 668;
    p1.health = 64; p2.health = 0;
    p1.roundsWon = 1;
    match.timerFrames = 38 * 60;
    p2.state = 'ko';
    match.phase = 'roundEnd';
    match.endByKO = true;
    match.roundWinner = p1;
    p1.state = 'win';
  } else if (name === 'round2') {
    match.round = 2;
    p1.roundsWon = 1;
    p1.x = 500; p2.x = 640;
    p1.health = 82; p2.health = 57;
    match.timerFrames = 29 * 60;
    faceEachOther(p1, p2);
    p2.startMove('kick');
    p2.stateFrames = p2.move.startup + 2; // leg fully out
    p1.blocking = true;
    match.sparks.push({ x: p1.x + 42, y: p1.y - 52, age: 3, max: 60, kind: 'block', spin: 0.2 });
  } else {
    // 'start': the face-off, full health, clock at 60.
    match.timerFrames = ROUND_SECONDS * 60;
  }
  faceEachOther(p1, p2);
  if (name === 'ko') p2.facing = -1;
}

// ---------- boot and loop ----------

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShotScene(shotParam);
else {
  p1.y = ARENA.floorY;
  p2.y = ARENA.floorY;
  faceEachOther(p1, p2);
}

// A small read handle for local testing; the game itself never reads it.
window.__duel = { p1, p2, match };

let frame = 0;
function loop() {
  frame++;
  if (!match.frozen) {
    if (keyboard.wasPressed('Enter')) {
      sound.wake();
      if (match.phase === 'title' || match.phase === 'matchEnd') startMatch();
    }
    if (keyboard.wasPressed('KeyT')) {
      match.aiOn = !match.aiOn;
      sound.wake();
    }
    update();
    keyboard.endFrame();
  }
  drawStage(ctx, frame);
  drawFighter(ctx, p2, frame);
  drawFighter(ctx, p1, frame);
  drawSparks(ctx, match.sparks);
  if (match.phase === 'title' && !match.frozen) {
    drawTitleCard(ctx, frame);
  } else {
    drawHUD(ctx, {
      p1, p2,
      seconds: Math.max(0, Math.ceil(match.timerFrames / 60)),
      round: match.round,
      aiOn: match.aiOn,
    });
    const banner = bannerFor();
    if (!match.frozen || shotParam === 'ko') drawBanner(ctx, banner.big, banner.sub);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
