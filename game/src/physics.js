// Stone physics: sliding friction, handle curl, sweeping and stone collisions.
import { CURL, FRICTION, HOUSE, SHEET, STONE_R, SWEPT_FRICTION, BACK_X, HOG_X } from './config.js';

export function makeStone(team, x, y, vx = 0, vy = 0, spin = 0, number = 1) {
  return { team, x, y, vx, vy, spin, number, moving: vx !== 0 || vy !== 0,
           delivered: false, crossedHog: false, removed: false, trail: [], angle: 0 };
}

export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

// Advance one stone. `sweeping` polishes the ice ahead of it: less friction,
// and the line straightens because the curl is damped too.
export function stepStone(s, dt, sweeping) {
  const speed = stoneSpeed(s);
  if (speed <= 0) { s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  const friction = FRICTION * (sweeping ? SWEPT_FRICTION : 1);
  // Curl grows as the stone slows — the classic late break.
  const lateBreak = Math.max(0, 1 - speed / 560);
  const curlAccel = s.spin * CURL * lateBreak * (sweeping ? 0.35 : 1);
  let nvx = s.vx + (-uy * curlAccel - ux * friction) * dt;
  let nvy = s.vy + ( ux * curlAccel - uy * friction) * dt;
  if (nvx * s.vx + nvy * s.vy <= 0 || Math.hypot(nvx, nvy) < 4) { nvx = 0; nvy = 0; }
  s.vx = nvx; s.vy = nvy;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.angle += s.spin * dt * 1.6 + speed * dt * 0.002;
  s.moving = stoneSpeed(s) > 0;
  if (s.x - STONE_R > HOG_X) s.crossedHog = true;
}

// Equal-mass elastic collisions with a whisper of energy loss and spin transfer.
export function collideStones(stones, onClack) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = STONE_R * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const tangent = (a.vx - b.vx) * -ny + (a.vy - b.vy) * nx;
      a.spin = clamp(a.spin + tangent * 0.0012, -1, 1);
      b.spin = clamp(b.spin - tangent * 0.0012, -1, 1);
      a.moving = b.moving = true;
      if (onClack) onClack(Math.min(1, rel / 320), (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// A stone leaves play past the back line, off the side, or hogged short.
export function stoneOutOfPlay(s) {
  if (s.x - STONE_R > BACK_X + 26) return 'through the house';
  if (s.y < SHEET.y + 4 || s.y > SHEET.y + SHEET.h - 4) return 'off the sheet';
  if (s.x > SHEET.x + SHEET.w - 6) return 'through the house';
  return null;
}
export function stoneHogged(s) {
  return s.delivered && !s.crossedHog && !s.moving;
}

// Simulate an unswept delivery for the aim preview: dotted curl path + rest spot.
export function simulatePath(x, y, angle, speed, spin, stones) {
  const ghost = makeStone(0, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, spin);
  const points = [];
  for (let t = 0; t < 900 && ghost.moving; t++) {
    stepStone(ghost, 1 / 60, false);
    if (t % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    for (const s of stones) {
      if (!s.removed && Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_R * 2) {
        return { points, rest: { x: ghost.x, y: ghost.y }, hits: s };
      }
    }
    if (stoneOutOfPlay(ghost)) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y }, hits: null };
}

// Curling scoring: only the team with the shot stone counts, one per stone
// lying closer than the opponents' best, inside the house.
export function scoreEnd(stones) {
  const inHouse = stones.filter(s => !s.removed &&
    Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.rings[0] + STONE_R);
  if (!inHouse.length) return { team: -1, points: 0, shot: null };
  const ranked = [...inHouse].sort((a, b) =>
    Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) - Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  const winner = ranked[0].team;
  const bestOther = ranked.find(s => s.team !== winner);
  const limit = bestOther ? Math.hypot(bestOther.x - HOUSE.x, bestOther.y - HOUSE.y) : Infinity;
  const points = ranked.filter(s => s.team === winner &&
    Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) < limit).length;
  return { team: winner, points, shot: ranked[0] };
}
export function shotStone(stones) {
  const live = stones.filter(s => !s.removed);
  if (!live.length) return null;
  return live.reduce((best, s) =>
    Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) < Math.hypot(best.x - HOUSE.x, best.y - HOUSE.y) ? s : best);
}
