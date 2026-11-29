// render.js — everything the player sees: the dusk rooftop stage with its
// lantern strings and skyline layers, the two fighters (EMBER in crimson with
// spiked hair, GALE in teal with a topknot — silhouettes that never read as
// each other), hit sparks, and the HUD: health bars, names, round pips, the
// round timer, the controls hint and the big centre banners.

import { ARENA } from './arena.js';

const SKIN = '#e0a173';

// ---------- the stage ----------

export function drawStage(ctx, time) {
  const { width, height, floorY } = ARENA;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, '#241a4d');
  sky.addColorStop(0.55, '#7a3358');
  sky.addColorStop(1, '#e8895a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, floorY + 2);
  // Low sun, sinking behind the rooftops on the left.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(168, 392, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 130, 0.35)';
  ctx.beginPath();
  ctx.arc(168, 392, 74, 0, Math.PI * 2);
  ctx.fill();
  // Far skyline.
  ctx.fillStyle = '#3a2a5e';
  skyline(ctx, 402, [70, 130, 90, 170, 110, 150, 80, 140, 100, 180, 95, 125]);
  // Near rooftops with lit windows.
  ctx.fillStyle = '#241a3e';
  skyline(ctx, 470, [120, 70, 160, 95, 140, 60, 175, 105, 85, 150, 115, 75]);
  ctx.fillStyle = 'rgba(255, 205, 105, 0.8)';
  for (let i = 0; i < 46; i++) {
    const wx = (i * 173) % width;
    const wy = 486 + ((i * 97) % 92);
    if ((i * 31 + Math.floor(time / 50)) % 13 !== 0) ctx.fillRect(wx, wy, 5, 7);
  }
  // Lantern strings across the top.
  drawLanternString(ctx, 66, 150, 18, time);
  drawLanternString(ctx, 128, 96, 26, time + 40);
  // The rooftop floor.
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.fillStyle = '#5d4130';
  ctx.fillRect(0, floorY, width, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < width; x += 118) {
    ctx.beginPath();
    ctx.moveTo(x, floorY + 12);
    ctx.lineTo(x - 18, height);
    ctx.stroke();
  }
  // Painted duelling circle at centre stage.
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.4)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(576, floorY + 58, 190, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function skyline(ctx, base, heights) {
  let x = -10;
  for (let i = 0; i < heights.length; i++) {
    const w = 78 + ((i * 53) % 46);
    ctx.fillRect(x, base - heights[i], w, heights[i] + 200);
    x += w + 14;
  }
}

function drawLanternString(ctx, yTop, sag, count, time) {
  ctx.strokeStyle = 'rgba(20, 12, 30, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= ARENA.width; x += 24) {
    const t = x / ARENA.width;
    const y = yTop + Math.sin(t * Math.PI) * sag;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const colours = ['#ff5a3c', '#ffd76a', '#ff8fb2', '#7ae0c3'];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = t * ARENA.width;
    const y = yTop + Math.sin(t * Math.PI) * sag + 12 + Math.sin(time / 40 + i) * 2;
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- the fighters ----------

const LOOKS = {
  ember: { cloth: '#d63c2f', dark: '#7a1f1a', trim: '#ffd76a', hair: '#33190a' },
  gale: { cloth: '#1f8a8c', dark: '#14555e', trim: '#f3e9d2', hair: '#101820' },
};

export function drawFighter(ctx, f, time) {
  if (f.state === 'ko') {
    drawDowned(ctx, f, time);
    return;
  }
  const look = LOOKS[f.kind];
  ctx.save();
  ctx.translate(f.x, f.y);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 40, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing, 1);
  const pose = poseOf(f, time);
  ctx.rotate(pose.lean);
  ctx.lineCap = 'round';
  // Back limbs (darker), then torso, then front limbs, then head.
  limb(ctx, pose.hip, pose.backFoot, 13, look.dark);
  limb(ctx, pose.shoulder, pose.backHand, 10, shade(look.cloth, -24));
  // Torso.
  ctx.fillStyle = look.cloth;
  roundRect(ctx, -17, pose.torsoTop, 34, pose.hip[1] - pose.torsoTop + 8, 12);
  ctx.fill();
  ctx.fillStyle = look.trim;
  ctx.fillRect(-17, pose.hip[1] - 12, 34, 6); // belt / sash
  // Front limbs.
  limb(ctx, pose.hip, pose.frontFoot, 13, look.dark === '#7a1f1a' ? '#93302a' : '#1a6a72');
  limb(ctx, pose.shoulder, pose.frontHand, 10, look.cloth);
  // Fists / front foot emphasis.
  dot(ctx, pose.frontHand, 7, SKIN);
  dot(ctx, pose.backHand, 6, SKIN);
  // Head.
  const [hx, hy] = pose.head;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(hx, hy, 14, 0, Math.PI * 2);
  ctx.fill();
  drawHair(ctx, f.kind, hx, hy, time);
  // Eye: a single determined dot on the facing side.
  ctx.fillStyle = '#1c1210';
  ctx.beginPath();
  ctx.arc(hx + 7, hy + 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (f.blocking || f.state === 'blockstun') drawGuard(ctx, f);
}

// Joint positions for the current pose, in facing space (origin at the feet).
function poseOf(f, time) {
  const bob = f.grounded && f.state === 'idle' ? Math.sin(time / 16 + f.homeX) * 2.5 : 0;
  const hip = [0, -66 + bob];
  const shoulder = [2, -112 + bob];
  const head = [4, -136 + bob];
  const pose = {
    hip, shoulder, head,
    torsoTop: -124 + bob,
    frontFoot: [20, 0], backFoot: [-20, 0],
    frontHand: [22, -96 + bob], backHand: [-14, -102 + bob],
    lean: 0,
  };
  if (!f.grounded) {
    pose.frontFoot = [14, -22];
    pose.backFoot = [-10, -34];
    pose.frontHand = [26, -84];
    pose.backHand = [-20, -88];
    return pose;
  }
  if (f.state === 'attack' && f.move) {
    const e = extensionOf(f);
    if (f.move.name === 'punch') {
      pose.frontHand = [22 + 62 * e, -116 + bob];
      pose.backHand = [-16, -100 + bob];
      pose.lean = 0.1 * e;
    } else {
      pose.frontFoot = [20 + 92 * e, -34 * e];
      pose.backFoot = [-22, 0];
      pose.frontHand = [24, -88 + bob];
      pose.lean = 0.12 * e;
    }
    return pose;
  }
  if (f.state === 'hitstun') {
    pose.lean = -0.22;
    pose.head = [-4, -132 + bob];
    pose.frontHand = [10, -142];
    pose.backHand = [-26, -128];
    return pose;
  }
  if (f.state === 'win') {
    pose.frontHand = [16, -168];
    pose.backHand = [-18, -98];
    pose.head = [4, -140 + Math.sin(time / 10) * 1.5];
    return pose;
  }
  if (f.blocking || f.state === 'blockstun') {
    pose.frontHand = [28, -112 + bob];
    pose.backHand = [26, -88 + bob];
    pose.lean = 0.06;
    return pose;
  }
  if (Math.abs(f.vx) > 0.5) {
    const s = Math.sin(f.walkPhase);
    pose.frontFoot = [20 * s + 6, -Math.max(0, -6 * s)];
    pose.backFoot = [-20 * s - 6, -Math.max(0, 6 * s)];
    pose.frontHand = [18 - 8 * s, -96 + bob];
    pose.backHand = [-12 + 8 * s, -100 + bob];
  }
  return pose;
}

// How far a thrown limb has travelled: 0 wound back, 1 fully extended.
function extensionOf(f) {
  const m = f.move;
  const t = f.stateFrames;
  if (t < m.startup) return -0.25 * (1 - t / m.startup);
  if (t < m.startup + m.active) return 1;
  const back = (t - m.startup - m.active) / m.recovery;
  return 1 - back * 0.9;
}

function drawHair(ctx, kind, hx, hy, time) {
  if (kind === 'ember') {
    // Spiked hair: five bold spikes.
    ctx.fillStyle = LOOKS.ember.hair;
    ctx.beginPath();
    ctx.moveTo(hx - 13, hy - 6);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.95 + i * 0.28);
      ctx.lineTo(hx + Math.cos(a) * 12, hy + Math.sin(a) * 12 - 4);
      ctx.lineTo(hx + Math.cos(a + 0.14) * 21, hy + Math.sin(a + 0.14) * 19 - 5);
    }
    ctx.lineTo(hx + 13, hy - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    // Gale: a smooth cap plus a topknot that bobs.
    ctx.fillStyle = LOOKS.gale.hair;
    ctx.beginPath();
    ctx.arc(hx, hy - 3, 14, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    ctx.fill();
    const bob = Math.sin(time / 12) * 1.6;
    ctx.beginPath();
    ctx.arc(hx - 2, hy - 19 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = LOOKS.gale.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx - 2, hy - 19 + bob, 6, -0.4, 2.2);
    ctx.stroke();
  }
}

function drawGuard(ctx, f) {
  // A pale arc in front of a blocking fighter: the block reads at a glance.
  ctx.save();
  ctx.translate(f.x + f.facing * 40, f.y - 88);
  ctx.strokeStyle = 'rgba(160, 225, 255, 0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, f.facing > 0 ? -1.15 : Math.PI - 1.15 + 0, f.facing > 0 ? 1.15 : Math.PI + 1.15);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 245, 255, 0.4)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, 44, f.facing > 0 ? -0.8 : Math.PI - 0.8, f.facing > 0 ? 0.8 : Math.PI + 0.8);
  ctx.stroke();
  ctx.restore();
}

function drawDowned(ctx, f, time) {
  const look = LOOKS[f.kind];
  ctx.save();
  ctx.translate(f.x, ARENA.floorY);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing, 1);
  ctx.lineCap = 'round';
  // Lying flat: legs stretched one way, torso and head the other.
  limb(ctx, [6, -12], [52, -6], 12, look.dark);
  limb(ctx, [2, -16], [46, -18], 12, look.dark);
  ctx.fillStyle = look.cloth;
  roundRect(ctx, -38, -24, 48, 17, 8);
  ctx.fill();
  limb(ctx, [-16, -14], [-40, -4], 9, look.cloth);
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(-48, -13, 13, 0, Math.PI * 2);
  ctx.fill();
  drawHair(ctx, f.kind, -48, -13, time);
  // Circling stars over the loser's head.
  ctx.fillStyle = '#ffd76a';
  for (let i = 0; i < 3; i++) {
    const a = time / 18 + (i * Math.PI * 2) / 3;
    const sx = -48 + Math.cos(a) * 20;
    const sy = -34 + Math.sin(a) * 6;
    star(ctx, sx, sy, 5);
  }
  ctx.restore();
}

// ---------- effects ----------

export function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const t = s.age / s.max;
    if (t >= 1) continue;
    const radius = 8 + 44 * t;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = s.kind === 'block' ? '#aee6ff' : '#ffd76a';
    ctx.lineWidth = 4 - 2 * t;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + s.spin;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * radius * 0.35, s.y + Math.sin(a) * radius * 0.35);
      ctx.lineTo(s.x + Math.cos(a) * radius, s.y + Math.sin(a) * radius);
      ctx.stroke();
    }
    ctx.fillStyle = s.kind === 'block' ? '#e8f7ff' : '#fff3c4';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 7 * (1 - t) + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- HUD and banners ----------

export function drawHUD(ctx, view) {
  const { p1, p2, seconds, round, aiOn } = view;
  drawHealthBar(ctx, p1, 36, false);
  drawHealthBar(ctx, p2, ARENA.width - 36, true);
  // Timer box.
  ctx.fillStyle = '#17102a';
  roundRect(ctx, 528, 22, 96, 62, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  roundRect(ctx, 528, 22, 96, 62, 10);
  ctx.stroke();
  ctx.fillStyle = seconds <= 10 ? '#ff6a5a' : '#f3e9d2';
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(seconds), 576, 68);
  ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbbd97';
  ctx.fillText(`ROUND ${round}`, 576, 108);
  if (aiOn) {
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7ae0c3';
    ctx.fillText('AI SPARRING: ON (T)', 576, 132);
  }
  drawControlsHint(ctx);
}

function drawHealthBar(ctx, f, edgeX, flip) {
  const w = 428;
  const x = flip ? edgeX - w : edgeX;
  const frac = Math.max(0, f.health / f.maxHealth);
  // Name and round pips.
  ctx.font = 'bold 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f3e9d2';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(f.name, flip ? edgeX : edgeX, 30);
  for (let i = 0; i < 2; i++) {
    const px = flip ? edgeX - 12 - i * 26 : edgeX + 12 + i * 26;
    ctx.beginPath();
    ctx.arc(px, 48, 8, 0, Math.PI * 2);
    if (i < f.roundsWon) {
      ctx.fillStyle = '#ffd76a';
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Bar: dark tray, red loss showing behind, health draining from the middle out.
  ctx.fillStyle = '#17102a';
  roundRect(ctx, x - 3, 58, w + 6, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#a02318';
  roundRect(ctx, x, 61, w, 20, 5);
  ctx.fill();
  ctx.fillStyle = frac > 0.3 ? '#ffc93c' : '#ff7a3c';
  const hw = w * frac;
  roundRect(ctx, flip ? x + (w - hw) : x, 61, hw, 20, 5);
  ctx.fill();
}

function drawControlsHint(ctx) {
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(243, 233, 210, 0.88)';
  ctx.textAlign = 'left';
  ctx.fillText('P1 · A/D move · W jump · S block · F punch · G kick', 26, ARENA.height - 16);
  ctx.textAlign = 'right';
  ctx.fillText('P2 · ←/→ move · ↑ jump · ↓ block · K punch · L kick', ARENA.width - 26, ARENA.height - 16);
}

export function drawBanner(ctx, big, sub) {
  if (big) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(13, 8, 24, 0.85)';
    ctx.strokeText(big, 576, 330);
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(big, 576, 330);
    ctx.restore();
  }
  if (sub) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(13, 8, 24, 0.85)';
    ctx.strokeText(sub, 576, 382);
    ctx.fillStyle = '#f3e9d2';
    ctx.fillText(sub, 576, 382);
    ctx.restore();
  }
}

export function drawTitleCard(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 10, 30, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 74px "Segoe UI", system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(13, 8, 24, 0.9)';
  ctx.strokeText('EMBER vs GALE', 576, 268);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('EMBER vs GALE', 576, 268);
  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f3e9d2';
  ctx.fillText('— ROOFTOP DUEL —', 576, 316);
  ctx.font = '21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText('Two fighters, one keyboard. First to take two rounds takes the night.', 576, 402);
  ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick', 576, 440);
  ctx.fillText('P2: Arrows move · ↑ jump · ↓ block · K punch · L kick', 576, 472);
  if (Math.floor(time / 30) % 2 === 0) {
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7ae0c3';
    ctx.fillText('PRESS ENTER TO BEGIN', 576, 536);
  }
  ctx.restore();
}

// ---------- small helpers ----------

function limb(ctx, from, to, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.stroke();
}

function dot(ctx, at, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(at[0], at[1], r, 0, Math.PI * 2);
  ctx.fill();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt);
  const g = clamp(((n >> 8) & 0xff) + amt);
  const b = clamp((n & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}
