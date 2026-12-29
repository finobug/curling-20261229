// Button & Broom — match flow, input and the delivery / sweeping loop.
import { CENTRE_Y, DIFFICULTIES, ENDS_IN_MATCH, HACK, HOUSE, SHOT_TYPES, STONES_PER_END, TEAMS, speedForPower } from './config.js';
import { clamp, collideStones, makeStone, scoreEnd, simulatePath, stepStone, stoneHogged, stoneOutOfPlay, stoneSpeed } from './physics.js';
import { chooseAiShot } from './ai.js';
import { drawScene } from './render.js';
import { chime, clack, click, initAudio, isMuted, setMuted, setSlide, setSweep } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let rngState = 987654321;
const rng = () => { rngState = (rngState * 1103515245 + 12345) % 2147483648; return rngState / 2147483648; };

const state = {
  phase: 'title',            // title | aim | sliding | aiAim | endScore | matchEnd
  end: 1, hammer: 1, turn: 0,
  score: [0, 0], endScores: [], thrown: [0, 0],
  stones: [], activeStone: null, sweeping: false,
  power: 60, spin: 0.7, shotType: 'draw',
  aimPoint: { x: HOUSE.x, y: HOUSE.y }, preview: null,
  message: 'Welcome to the Kestrel Rink.',
  difficulty: DIFFICULTIES[1], difficultyIndex: 1,
  particles: [], flash: null, endMessage: '', aiPlan: null, aiTimer: 0,
  mouseDown: false, spaceDown: false, shotMode: params.get('shot'),
};

function firstThrower() { return state.hammer === 0 ? 1 : 0; }
function resetMatch() {
  state.end = 1; state.hammer = 1; state.score = [0, 0]; state.endScores = [];
  startEnd();
}
function startEnd() {
  state.stones = []; state.thrown = [0, 0]; state.activeStone = null;
  state.turn = firstThrower();
  beginTurn();
}
function beginTurn() {
  if (state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END) return finishEnd();
  state.activeStone = null; state.sweeping = false;
  if (TEAMS[state.turn].human) {
    state.phase = 'aim';
    const last = state.thrown[0] === STONES_PER_END - 1;
    state.message = last && state.hammer === 0
      ? 'Last stone, hammer in hand — make it count, skip.'
      : `Your stone ${state.thrown[0] + 1} of ${STONES_PER_END}. Call the shot.`;
    placeDeliveryStone();
    updatePreview();
  } else {
    state.phase = 'aiAim';
    state.aiPlan = chooseAiShot(state, rng);
    state.aiTimer = 1.15;
    state.power = state.aiPlan.power; state.spin = state.aiPlan.spin;
    state.shotType = state.aiPlan.type;
    state.message = state.aiPlan.label + '…';
    placeDeliveryStone();
    state.aimPoint = {
      x: HACK.x + Math.cos(state.aiPlan.angle) * 700,
      y: HACK.y + Math.sin(state.aiPlan.angle) * 700,
    };
    updatePreview(state.aiPlan.angle);
  }
}
function placeDeliveryStone() {
  const stone = makeStone(state.turn, HACK.x, HACK.y, 0, 0, state.spin, state.thrown[state.turn] + 1);
  state.stones.push(stone);
  state.activeStone = stone;
}
function aimAngle() {
  return Math.atan2(state.aimPoint.y - HACK.y, state.aimPoint.x - HACK.x);
}
function updatePreview(angle = aimAngle()) {
  state.preview = simulatePath(HACK.x, HACK.y, angle, speedForPower(state.power), state.spin, state.stones.slice(0, -1));
}
function deliver(angle) {
  const stone = state.activeStone;
  const speed = speedForPower(state.power);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = state.spin;
  stone.delivered = true; stone.moving = true; stone.trail = [];
  state.thrown[state.turn]++;
  state.phase = 'sliding';
  state.preview = null;
  state.message = TEAMS[state.turn].human
    ? 'Away it goes — hold to sweep!'
    : 'Ember delivers… watch the line.';
  click();
}
function finishDelivery() {
  setSlide(0); setSweep(false); state.sweeping = false;
  for (const s of state.stones) {
    if (s.removed) continue;
    const out = stoneOutOfPlay(s);
    if (out) { s.removed = true; burst(s.x, s.y, '#b3402e', 10); }
    else if (stoneHogged(s)) {
      s.removed = true;
      flash('Hogged! Short of the hog line.');
      burst(s.x, s.y, '#b3402e', 10);
    }
  }
  const standing = scoreEnd(state.stones);
  if (standing.points > 0) {
    state.message = `${TEAMS[standing.team].name} counting ${standing.points}.`;
  }
  state.turn = state.turn === 0 ? 1 : 0;
  // A team that has thrown all its stones yields the turn back.
  if (state.thrown[state.turn] >= STONES_PER_END && state.thrown[1 - state.turn] < STONES_PER_END) {
    state.turn = 1 - state.turn;
  }
  beginTurn();
}
function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team >= 0) { row[result.team] = result.points; state.score[result.team] += result.points; }
  state.endScores.push(row);
  state.endMessage = result.team < 0
    ? `End ${state.end}: blank end — no score`
    : `End ${state.end}: ${TEAMS[result.team].name} scores ${result.points}`;
  if (result.team >= 0) state.hammer = result.team === 0 ? 1 : 0;  // scorer gives up the hammer
  chime(result.team === 0);
  if (state.end >= ENDS_IN_MATCH && state.score[0] !== state.score[1]) {
    state.phase = 'matchEnd';
  } else {
    if (state.end >= ENDS_IN_MATCH) state.endMessage += ' — tied, extra end!';
    state.phase = 'endScore';
  }
  state.message = state.endMessage;
}
function nextEnd() {
  state.end++;
  startEnd();
  flash(`End ${state.end} — ${TEAMS[state.hammer].name} has the hammer`);
}
function flash(text) { state.flash = { text, until: performance.now() + 1600 }; }
function burst(x, y, colour, n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = 30 + rng() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + rng() * 3, colour, life: 1 });
  }
}

// ---- simulation step -------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  step(dt, now);
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}
function step(dt, now) {
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4; }
  state.particles = state.particles.filter(p => p.life > 0);
  if (state.phase === 'aiAim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) deliver(state.aiPlan.angle);
    return;
  }
  if (state.phase !== 'sliding') return;
  const active = state.activeStone;
  const humanStone = TEAMS[active.team].human;
  // Sweeping: the player holds mouse/Space on their own stone; the Ember
  // sweepers work when their draw is running light.
  state.sweeping = humanStone
    ? (state.mouseDown || state.spaceDown) && stoneSpeed(active) > 25
    : state.aiPlan && state.aiPlan.type !== 'takeout' && stoneSpeed(active) > 60 && stoneSpeed(active) < 240;
  setSweep(state.sweeping);
  setSlide(stoneSpeed(active) / 520);
  const sub = 3;
  for (let i = 0; i < sub; i++) {
    for (const s of state.stones) {
      if (!s.removed && s.moving) stepStone(s, dt / sub, state.sweeping && s === active);
    }
    collideStones(state.stones, (strength, x, y) => { clack(strength); burst(x, y, '#ffffff', Math.round(4 + strength * 10)); });
  }
  if (active && !active.removed) {
    const last = active.trail[active.trail.length - 1];
    if (!last || Math.hypot(active.x - last.x, active.y - last.y) > 9) {
      active.trail.push({ x: active.x, y: active.y, swept: state.sweeping });
      if (active.trail.length > 160) active.trail.shift();
    }
    if (state.sweeping && rng() < 0.6) {
      state.particles.push({ x: active.x + 22, y: active.y + (rng() - 0.5) * 34, vx: 40, vy: (rng() - 0.5) * 30, r: 2.2, colour: '#ffffff', life: 0.7 });
    }
  }
  const anyMoving = state.stones.some(s => !s.removed && s.moving);
  if (!anyMoving) finishDelivery();
}

// ---- input -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width * 1280,
           y: (event.clientY - rect.top) / rect.height * 720 };
}
canvas.addEventListener('mousemove', (event) => {
  if (state.phase !== 'aim') return;
  const p = canvasPoint(event);
  state.aimPoint = { x: clamp(p.x, HACK.x + 90, 1220), y: clamp(p.y, 150, 590) };
  updatePreview();
});
canvas.addEventListener('mousedown', (event) => {
  initAudio();
  state.mouseDown = true;
  if (state.phase === 'title') { resetMatch(); return; }
  if (state.phase === 'endScore') { nextEnd(); return; }
  if (state.phase === 'matchEnd') { resetMatch(); return; }
  if (state.phase === 'aim') {
    const p = canvasPoint(event);
    state.aimPoint = { x: clamp(p.x, HACK.x + 90, 1220), y: clamp(p.y, 150, 590) };
    deliver(aimAngle());
  }
});
window.addEventListener('mouseup', () => { state.mouseDown = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (state.phase !== 'aim') return;
  state.power = clamp(state.power - Math.sign(event.deltaY) * 1.5, 5, 100);
  updatePreview();
}, { passive: false });
window.addEventListener('keydown', (event) => {
  initAudio();
  const key = event.key;
  if (key === ' ') { state.spaceDown = true; event.preventDefault(); }
  if (key === 'm' || key === 'M') { setMuted(!isMuted()); flash(isMuted() ? 'Sound off' : 'Sound on'); }
  if (key === 'r' || key === 'R') { resetMatch(); flash('New match — good curling!'); return; }
  if (state.phase === 'title') {
    if (key === 'd' || key === 'D') {
      state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
      state.difficulty = DIFFICULTIES[state.difficultyIndex]; click();
    }
    if (key === 'Enter' || key === ' ') resetMatch();
    return;
  }
  if (state.phase === 'endScore' && (key === 'Enter' || key === ' ')) { nextEnd(); return; }
  if (state.phase === 'matchEnd' && (key === 'Enter' || key === ' ')) { resetMatch(); return; }
  if (state.phase !== 'aim') return;
  if (key === 'ArrowUp' || key === 'w' || key === 'W') state.power = clamp(state.power + 1, 5, 100);
  else if (key === 'ArrowDown' || key === 's' || key === 'S') state.power = clamp(state.power - 1, 5, 100);
  else if (key === 'ArrowLeft' || key === 'a' || key === 'A') state.spin = clamp(state.spin - 0.1, -1, 1);
  else if (key === 'ArrowRight' || key === 'd' || key === 'D') state.spin = clamp(state.spin + 0.1, -1, 1);
  else if (key === '1' || key === '2' || key === '3') {
    const shot = SHOT_TYPES[Number(key) - 1];
    state.shotType = shot.id; state.power = shot.power; click();
  }
  else if (key === 'Enter' || key === ' ') { deliver(aimAngle()); return; }
  else return;
  event.preventDefault();
  if (state.activeStone) state.activeStone.spin = state.spin;
  updatePreview();
});
window.addEventListener('keyup', (event) => { if (event.key === ' ') state.spaceDown = false; });

// ---- deterministic screenshot scenes (?shot=cover|aim|takeout|score) -------
function seedScene(name) {
  state.phase = 'sliding'; state.end = 4; state.hammer = 0;
  state.score = [5, 4]; state.thrown = [4, 4];
  state.endScores = [[2, 0], [0, 2], [3, 2]];
  const put = (team, x, y, n, spin = 0) => {
    const s = makeStone(team, x, y, 0, 0, spin, n);
    s.delivered = true; s.crossedHog = true; s.angle = spin * 2 + n;
    state.stones.push(s); return s;
  };
  if (name === 'cover' || name === 'takeout') {
    put(1, HOUSE.x - 6, HOUSE.y - 34, 3, 0.6);
    put(0, HOUSE.x + 30, HOUSE.y + 26, 2, -0.5);
    put(1, HOUSE.x + 66, HOUSE.y - 52, 4, 0.4);
    put(0, HOUSE.x - 150, HOUSE.y - 8, 3, 0.8);            // centre guard
    put(1, HOUSE.x - 96, HOUSE.y + 74, 2, -0.7);
    put(0, HOUSE.x - 52, HOUSE.y + 88, 4, 0.5);
    const runner = put(0, 812, HOUSE.y - 58, 5, 0.85);
    runner.vx = 265; runner.vy = 26; runner.moving = true;
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      runner.trail.push({ x: 330 + t * 482, y: HOUSE.y - 98 + Math.sin(t * 2.4) * 13 + t * 40, swept: i > 14 });
    }
    state.activeStone = runner; state.turn = 0; state.sweeping = true;
    state.mouseDown = true; state.power = 62; state.spin = 0.85; state.shotType = 'draw';
    state.message = 'Sweep! Carry the draw past the guard to the button.';
    if (name === 'takeout') {
      runner.x = HOUSE.x - 44; runner.y = HOUSE.y - 40; runner.vx = 330; runner.vy = 14;
      runner.trail = runner.trail.map((p, i) => ({ x: 560 + i * 9.4, y: HOUSE.y - 62 + i * 0.5, swept: i > 22 }));
      const struck = state.stones[0]; struck.vx = 150; struck.vy = -96; struck.moving = true;
      state.power = 84; state.shotType = 'takeout'; state.sweeping = false; state.mouseDown = false;
      state.message = 'Take-out! Granite on granite — the shot stone rolls away.';
      burst(HOUSE.x - 22, HOUSE.y - 38, '#ffffff', 16);
    }
  } else if (name === 'aim') {
    state.phase = 'aim'; state.end = 3; state.hammer = 1; state.score = [4, 2];
    state.thrown = [3, 3]; state.turn = 0;
    put(1, HOUSE.x - 8, HOUSE.y + 56, 3, -0.6);
    put(0, HOUSE.x + 56, HOUSE.y - 48, 2, 0.5);
    put(1, HOUSE.x - 158, HOUSE.y + 4, 2, 0.7);
    put(0, HOUSE.x - 88, HOUSE.y - 88, 3, -0.8);
    state.power = 60; state.spin = 0.8; state.shotType = 'draw';
    state.aimPoint = { x: HOUSE.x - 40, y: HOUSE.y - 72 };
    placeDeliveryStone();
    updatePreview();
    state.message = 'Your stone 4 of 6. The dotted line is the curl — call the weight.';
  } else if (name === 'score') {
    state.phase = 'endScore'; state.end = 4; state.hammer = 1;
    state.score = [7, 4]; state.thrown = [6, 6];
    state.endScores = [[3, 0], [0, 2], [1, 2], [3, 0]];
    state.endMessage = 'End 4: KESTREL scores 3';
    put(0, HOUSE.x - 4, HOUSE.y - 10, 6, 0.8);
    put(0, HOUSE.x + 34, HOUSE.y + 30, 4, -0.5);
    put(0, HOUSE.x - 58, HOUSE.y + 44, 5, 0.6);
    put(1, HOUSE.x + 82, HOUSE.y - 44, 5, -0.4);
    put(1, HOUSE.x - 140, HOUSE.y - 6, 3, 0.7);
    put(0, HOUSE.x - 168, HOUSE.y + 30, 2, -0.6);
    state.message = 'End 4: KESTREL scores 3 — hammer passes to Ember.';
  }
}
if (state.shotMode) {
  seedScene(state.shotMode);
  // Freeze the staged scene so the screenshot is the staged render.
  const frozen = state.phase;
  drawScene(ctx, state, performance.now());
  if (frozen === 'sliding') state.phase = 'sliding';
  // Keep redrawing the same staged moment (broom wiggle only).
  const still = (now) => { drawScene(ctx, state, now); requestAnimationFrame(still); };
  requestAnimationFrame(still);
} else {
  startEnd();
  state.phase = 'title';
  requestAnimationFrame(frame);
}
