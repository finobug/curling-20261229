// The Ember skip: reads the house and picks a draw, guard or take-out.
import { CENTRE_Y, HACK, HOUSE, STONE_R, powerToReach } from './config.js';
import { clamp, scoreEnd, shotStone } from './physics.js';

function aimAt(x, y, spin) {
  // Aim off the target by the curl the handle will add on the way down.
  const dx = x - HACK.x, dy = y - HACK.y;
  const curlDrift = spin * 46;
  return Math.atan2(dy - curlDrift, dx);
}

// Returns {angle, power, spin, type, label} for the AI's next delivery.
export function chooseAiShot(state, rng) {
  const diff = state.difficulty;
  const stones = state.stones.filter(s => !s.removed);
  const shot = shotStone(stones);
  const standing = scoreEnd(stones);
  const aiCounting = standing.team === 1;
  const lastStone = state.thrown[1] >= 5;
  let plan;
  const opponentInHouse = stones.filter(s => s.team === 0 &&
    Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.rings[0] + STONE_R);
  const guardInFront = stones.some(s => s.team === 1 && s.x > 760 && s.x < HOUSE.x - 90 &&
    Math.abs(s.y - CENTRE_Y) < 60);

  if (shot && shot.team === 0 && opponentInHouse.length && (lastStone || rng() < 0.72)) {
    // Take-out: hit the shot stone full enough to roll it out of the rings.
    const spin = shot.y < CENTRE_Y ? -0.55 : 0.55;
    plan = { type: 'takeout', label: 'Ember calls the take-out',
             angle: aimAt(shot.x, shot.y, spin), spin,
             power: powerToReach(Math.hypot(shot.x - HACK.x, shot.y - HACK.y) * 1.9) };
  } else if (aiCounting && !guardInFront && !lastStone && rng() < 0.6) {
    // Protect the count with a centre guard.
    const gx = HOUSE.x - 190, gy = CENTRE_Y + (rng() - 0.5) * 40;
    const spin = gy < CENTRE_Y ? -0.7 : 0.7;
    plan = { type: 'guard', label: 'Ember lays a guard',
             angle: aimAt(gx, gy, spin), spin,
             power: powerToReach(Math.hypot(gx - HACK.x, gy - HACK.y)) };
  } else {
    // Draw to the button, or freeze onto the shot stone when behind.
    const freeze = shot && shot.team === 0 && rng() < 0.45;
    const tx = freeze ? shot.x - STONE_R * 2 - 4 : HOUSE.x + (rng() - 0.5) * 36;
    const ty = freeze ? shot.y : HOUSE.y + (rng() - 0.5) * 52;
    const spin = ty < CENTRE_Y ? -0.8 : 0.8;
    plan = { type: 'draw', label: freeze ? 'Ember freezes to the shot stone' : 'Ember draws to the button',
             angle: aimAt(tx, ty, spin), spin,
             power: powerToReach(Math.hypot(tx - HACK.x, ty - HACK.y) * 1.01) };
  }
  plan.angle += (rng() * 2 - 1) * diff.aimError;
  plan.power = clamp(plan.power + (rng() * 2 - 1) * diff.powerError, 8, 100);
  plan.spin = clamp(plan.spin + (rng() * 2 - 1) * 0.12, -1, 1);
  return plan;
}
