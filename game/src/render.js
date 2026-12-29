// Top-down rendering of the Kestrel Rink sheet, stones, broom and scoreboard.
import { BACK_X, CENTRE_Y, ENDS_IN_MATCH, HACK, HOG_X, HOUSE, SHEET, SHOT_TYPES, STONE_R, STONES_PER_END, TEAMS, TEE_X, VIEW } from './config.js';
import { scoreEnd, shotStone } from './physics.js';

function seededSpeckles() {
  let seed = 20261229;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const dots = [];
  for (let i = 0; i < 900; i++) dots.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13 });
  const scratches = [];
  for (let i = 0; i < 46; i++) scratches.push({ x: SHEET.x + rnd() * SHEET.w, y: SHEET.y + rnd() * SHEET.h, len: 30 + rnd() * 130, ang: (rnd() - 0.5) * 0.5, a: 0.04 + rnd() * 0.07 });
  return { dots, scratches };
}
const ICE_TEXTURE = seededSpeckles();

export function drawScene(ctx, state, now) {
  drawBackdrop(ctx);
  drawSheet(ctx, state);
  drawTrails(ctx, state);
  if (state.phase === 'aim' || state.phase === 'aiAim') drawAimPreview(ctx, state, now);
  for (const s of state.stones) if (!s.removed) drawStone(ctx, s, state);
  if (state.sweeping && state.activeStone) drawBroom(ctx, state, now);
  drawParticles(ctx, state);
  drawScoreboard(ctx, state);
  drawControlBar(ctx, state, now);
  drawHouseInset(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endScore') drawEndScore(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.flash && now < state.flash.until) drawFlash(ctx, state, now);
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#12283c'); g.addColorStop(0.55, '#0b1a29'); g.addColorStop(1, '#07121d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let x = 0; x < VIEW.w; x += 46) ctx.fillRect(x, 0, 1, VIEW.h);
}

function drawSheet(ctx, state) {
  // Wooden boards around the ice.
  ctx.fillStyle = '#5a3d24';
  roundRect(ctx, SHEET.x - 16, SHEET.y - 16, SHEET.w + 32, SHEET.h + 32, 14); ctx.fill();
  ctx.fillStyle = '#77552f';
  roundRect(ctx, SHEET.x - 16, SHEET.y - 16, SHEET.w + 32, 15, 7); ctx.fill();
  ctx.fillStyle = '#f3e5c3';
  ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('K E S T R E L   R I N K      ·      B U T T O N   &   B R O O M   C U R L I N G   C L U B      ·      E S T .   1 9 6 2', VIEW.w / 2, SHEET.y - 5);
  // Ice.
  const ice = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  ice.addColorStop(0, '#dceef5'); ice.addColorStop(0.5, '#eef7fa'); ice.addColorStop(1, '#d4e8f1');
  ctx.fillStyle = ice; ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
  for (const d of ICE_TEXTURE.dots) {
    ctx.fillStyle = `rgba(90,140,170,${d.a})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  }
  ctx.lineWidth = 1;
  for (const s of ICE_TEXTURE.scratches) {
    ctx.strokeStyle = `rgba(120,165,190,${s.a})`;
    ctx.beginPath(); ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len); ctx.stroke();
  }
  // Lines: centre, hog, tee, back, sidelines.
  ctx.strokeStyle = 'rgba(38,84,120,0.55)'; ctx.lineWidth = 2;
  line(ctx, SHEET.x, CENTRE_Y, SHEET.x + SHEET.w, CENTRE_Y);
  ctx.strokeStyle = '#b3402e'; ctx.lineWidth = 5;
  line(ctx, HOG_X, SHEET.y, HOG_X, SHEET.y + SHEET.h);
  ctx.strokeStyle = 'rgba(38,84,120,0.7)'; ctx.lineWidth = 2;
  line(ctx, TEE_X, SHEET.y, TEE_X, SHEET.y + SHEET.h);
  line(ctx, BACK_X, SHEET.y, BACK_X, SHEET.y + SHEET.h);
  ctx.strokeStyle = '#265478'; ctx.lineWidth = 3;
  ctx.strokeRect(SHEET.x + 2, SHEET.y + 2, SHEET.w - 4, SHEET.h - 4);
  // Hacks at the delivery end.
  for (const dy of [-26, 26]) {
    ctx.fillStyle = '#33424f';
    roundRect(ctx, HACK.x - 22, CENTRE_Y + dy - 6, 34, 12, 4); ctx.fill();
    ctx.fillStyle = '#8fa5b3'; ctx.fillRect(HACK.x - 22, CENTRE_Y + dy - 6, 34, 3);
  }
  drawHouse(ctx, HOUSE.x, HOUSE.y, 1);
  ctx.fillStyle = 'rgba(38,84,120,0.75)';
  ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', HOG_X, SHEET.y + SHEET.h - 10);
  ctx.fillText('THE HOUSE', HOUSE.x, SHEET.y + 22);
  ctx.fillText('HACK', HACK.x, SHEET.y + SHEET.h - 10);
}

function drawHouse(ctx, cx, cy, scale) {
  const colours = ['#1d6f9f', '#f4ecd8', '#c33d2e', '#f8f4e6'];
  HOUSE.rings.forEach((r, i) => {
    ctx.fillStyle = colours[i];
    ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.fillStyle = '#173a52';
  ctx.beginPath(); ctx.arc(cx, cy, 4.5 * scale, 0, 7); ctx.fill();   // the button
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (s.trail.length < 2) continue;
    // Polished brush trail: a glossy swept ribbon behind the stone.
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i], q = s.trail[i - 1];
      const fade = i / s.trail.length;
      ctx.strokeStyle = p.swept ? `rgba(255,255,255,${0.10 + fade * 0.4})` : `rgba(140,180,205,${fade * 0.22})`;
      ctx.lineWidth = p.swept ? 26 : 15; ctx.lineCap = 'round';
      line(ctx, q.x, q.y, p.x, p.y);
    }
  }
}

function drawAimPreview(ctx, state, now) {
  const preview = state.preview;
  if (!preview) return;
  const team = TEAMS[state.turn];
  ctx.fillStyle = team.colour;
  preview.points.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.25 + 0.6 * (i / Math.max(1, preview.points.length));
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Ghost stone where the delivery comes to rest (or meets its target).
  const pulse = 1 + Math.sin(now / 180) * 0.07;
  ctx.strokeStyle = preview.hits ? '#c33d2e' : team.colour;
  ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(preview.rest.x, preview.rest.y, STONE_R * pulse, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
  if (preview.hits) {
    ctx.strokeStyle = '#c33d2e'; ctx.lineWidth = 3;
    const h = preview.hits, r = STONE_R + 7 + Math.sin(now / 150) * 2;
    for (const a of [0.6, 2.2, 3.7, 5.3]) {
      line(ctx, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r,
           h.x + Math.cos(a) * (r + 9), h.y + Math.sin(a) * (r + 9));
    }
  }
  // Broom target where the skip is calling the line.
  const tx = state.aimPoint.x, ty = state.aimPoint.y;
  ctx.strokeStyle = '#173a52'; ctx.lineWidth = 2;
  line(ctx, tx - 11, ty, tx + 11, ty); line(ctx, tx, ty - 11, tx, ty + 11);
  ctx.beginPath(); ctx.arc(tx, ty, 7, 0, 7); ctx.stroke();
}

export function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(20,45,70,0.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.88, 0, 0, 7); ctx.fill();
  const granite = ctx.createRadialGradient(s.x - 5, s.y - 6, 2, s.x, s.y, STONE_R);
  granite.addColorStop(0, '#9aa7b1'); granite.addColorStop(0.55, '#5d6a75'); granite.addColorStop(1, '#39434c');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = '#232c34'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#7e8b96';
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R * 0.72, 0, 7); ctx.fill();
  // Team handle, turned by the stone's handle rotation.
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -3.4, 22, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = team.colour;
  roundRect(ctx, -11, -3.4, 22, 3.6, 1.8); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 9px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(String(s.number), s.x, s.y + STONE_R + 10);
  const shot = state ? shotStone(state.stones) : null;
  if (shot === s && !s.moving) {
    ctx.strokeStyle = '#e8b23a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 4.5, 0, 7); ctx.stroke();
    ctx.fillStyle = '#8a6410'; ctx.font = '700 10px Georgia, serif';
    ctx.fillText('SHOT', s.x, s.y - STONE_R - 9);
  }
}

function drawBroom(ctx, state, now) {
  const s = state.activeStone;
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / speed, uy = s.vy / speed;
  const wiggle = Math.sin(now / 26) * 13;
  const bx = s.x + ux * (STONE_R + 16) - uy * wiggle;
  const by = s.y + uy * (STONE_R + 16) + ux * wiggle;
  // Brush streaks on the ice.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const ox = -uy * i * 6, oy = ux * i * 6;
    line(ctx, bx + ox - ux * 20, by + oy - uy * 20, bx + ox + ux * 8, by + oy + uy * 8);
  }
  // Handle up to the sweeper's hands, off the top of the sheet.
  ctx.strokeStyle = '#7a5326'; ctx.lineWidth = 5;
  line(ctx, bx, by, bx - ux * 46 - uy * 30, by - uy * 46 + ux * 30 - 58);
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = TEAMS[s.team].colour;
  roundRect(ctx, -7, -24, 14, 48, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -20; i <= 20; i += 5) ctx.fillRect(-7, i, 14, 2);
  ctx.restore();
  ctx.fillStyle = '#173a52'; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('SWEEP!', bx, by - 40);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function hammerIcon(ctx, x, y, colour) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-2, -2, 4, 20);
  ctx.fillStyle = colour; roundRect(ctx, -10, -11, 20, 10, 3); ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(9,24,38,0.92)';
  roundRect(ctx, 40, 14, VIEW.w - 80, 84, 12); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 25px Georgia, serif';
  ctx.fillText('BUTTON & BROOM', 62, 48);
  ctx.fillStyle = '#9fc3d8'; ctx.font = '13px Georgia, serif';
  ctx.fillText('Kestrel Rink Curling Club — you skip Kestrel (teal)', 62, 72);
  // End + hammer in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 30px Georgia, serif';
  ctx.fillText(`END ${Math.min(state.end, ENDS_IN_MATCH)} / ${ENDS_IN_MATCH}`, VIEW.w / 2, 50);
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = TEAMS[state.hammer].light;
  ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name}`, VIEW.w / 2 + 16, 78);
  hammerIcon(ctx, VIEW.w / 2 - 92, 66, '#e8b23a');
  // Team scores and stones remaining, right side.
  TEAMS.forEach((team, i) => {
    const x = 902 + i * 168;
    ctx.fillStyle = team.colour;
    roundRect(ctx, x, 26, 152, 60, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText(team.name + (state.hammer === i ? '  ⚒' : ''), x + 12, 48);
    ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(String(state.score[i]), x + 140, 56);
    for (let n = 0; n < STONES_PER_END; n++) {
      const thrown = n < state.thrown[i];
      ctx.fillStyle = thrown ? 'rgba(255,255,255,0.25)' : '#fff';
      ctx.beginPath(); ctx.arc(x + 16 + n * 17, 72, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = team.dark; ctx.lineWidth = 1.4; ctx.stroke();
    }
  });
  const standing = scoreEnd(state.stones);
  if (standing.points > 0 && state.phase !== 'endScore') {
    ctx.fillStyle = 'rgba(9,24,38,0.92)';
    roundRect(ctx, VIEW.w / 2 - 118, 140, 236, 20, 10); ctx.fill();
    ctx.textAlign = 'center'; ctx.font = '700 13px Georgia, serif';
    ctx.fillStyle = TEAMS[standing.team].light;
    ctx.fillText(`counting ${standing.points} for ${TEAMS[standing.team].name}`, VIEW.w / 2, 154);
  }
}

function drawControlBar(ctx, state, now) {
  const y = 622;
  ctx.fillStyle = 'rgba(9,24,38,0.92)';
  roundRect(ctx, 40, y, VIEW.w - 80, 84, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#f3e5c3';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText(state.message || '', 62, y + 24);
  ctx.fillStyle = '#9fc3d8'; ctx.font = '12px Georgia, serif';
  ctx.fillText(state.phase === 'aim'
    ? 'Mouse aim · ↑/↓ weight · ←/→ handle · click/Space deliver'
    : 'Hold mouse/Space to sweep your stone · M mute · R restart', 62, y + 44);
  SHOT_TYPES.forEach((shot, i) => {
    const x = 62 + i * 118;
    ctx.fillStyle = state.shotType === shot.id ? TEAMS[0].colour : 'rgba(255,255,255,0.10)';
    roundRect(ctx, x, y + 56, 106, 18, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(`${i + 1} ${shot.label}`, x + 53, y + 69);
  });
  const mx = 486, mw = 400, my = y + 38;
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`WEIGHT ${Math.round(state.power)}`, mx, y + 24);
  const zones = [[0, 55, '#3d6e8f', 'GUARD'], [55, 70, '#2e8f6e', 'DRAW'], [70, 100, '#b3402e', 'TAKE-OUT']];
  for (const [lo, hi, colour, label] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(mx + mw * lo / 100, my, mw * (hi - lo) / 100, 16);
    ctx.fillStyle = '#fff'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, mx + mw * (lo + hi) / 200, my + 12);
  }
  const px = mx + mw * state.power / 100;
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath(); ctx.moveTo(px, my - 3); ctx.lineTo(px - 7, my - 13); ctx.lineTo(px + 7, my - 13); ctx.closePath(); ctx.fill();
  ctx.fillRect(px - 1.6, my - 3, 3.2, 19);
  ctx.fillStyle = '#9fc3d8'; ctx.font = '12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('sweeping carries it farther', mx, y + 72);
  const hx = 952, hw = 240;
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 14px Georgia, serif';
  ctx.fillText('HANDLE (curl)', hx, y + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(hx, my, hw, 16);
  ctx.fillStyle = TEAMS[0].light;
  const mid = hx + hw / 2;
  ctx.fillRect(Math.min(mid, mid + state.spin * hw / 2), my, Math.abs(state.spin) * hw / 2, 16);
  ctx.fillStyle = '#fff'; ctx.fillRect(mid - 1, my - 3, 2, 22);
  ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(state.spin < -0.12 ? '◀ out-turn' : state.spin > 0.12 ? 'in-turn ▶' : 'straight', mid, y + 72);
}

function drawHouseInset(ctx, state) {
  // Magnified house, bottom-left of the sheet, so the count is always readable.
  const cx = 164, cy = 484, r = 82;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.fillStyle = '#e8f2f7'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  drawHouse(ctx, cx, cy, r / (HOUSE.rings[0] + 14));
  const scale = r / (HOUSE.rings[0] + 14);
  for (const s of state.stones) {
    if (s.removed) continue;
    const dx = (s.x - HOUSE.x) * scale, dy = (s.y - HOUSE.y) * scale;
    if (Math.hypot(dx, dy) > r + 12) continue;
    drawStone(ctx, { ...s, x: cx + dx, y: cy + dy, angle: s.angle }, null);
  }
  ctx.restore();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(9,24,38,0.88)';
  roundRect(ctx, cx - 46, cy + r - 24, 92, 18, 9); ctx.fill();
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('HOUSE CAM', cx, cy + r - 11);
}

function panel(ctx, w, h) {
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(7,18,29,0.88)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2; ctx.stroke();
  return { x, y };
}
function drawTitle(ctx, state) {
  const { x, y } = panel(ctx, 680, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 52px Georgia, serif';
  ctx.fillText('BUTTON & BROOM', VIEW.w / 2, y + 78);
  ctx.fillStyle = '#9fc3d8'; ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('six ends at the Kestrel Rink — out-skip the Ember skip', VIEW.w / 2, y + 112);
  ctx.fillStyle = '#e8f2f7'; ctx.font = '17px Georgia, serif';
  const lines = [
    'Aim with the mouse. Set the WEIGHT (↑/↓) and HANDLE (←/→):',
    'the handle curls your stone late, as it slows.',
    'Deliver with a click, then hold to SWEEP — the broom',
    'carries the stone farther and straightens its line.',
    'Closest stone to the button scores; the hammer throws last.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW.w / 2, y + 158 + i * 27));
  ctx.fillStyle = '#ffd75e'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`Opponent: ${state.difficulty.label}   (press D to change)`, VIEW.w / 2, y + 332);
  ctx.fillStyle = '#fff'; ctx.font = '700 22px Georgia, serif';
  ctx.fillText('Click or press Enter to take the ice', VIEW.w / 2, y + 382);
}
function scoreTable(ctx, state, topY) {
  ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc3d8';
  ctx.fillText('END', VIEW.w / 2 - 250, topY);
  for (let e = 0; e < ENDS_IN_MATCH; e++) ctx.fillText(String(e + 1), VIEW.w / 2 - 180 + e * 56, topY);
  ctx.fillText('TOTAL', VIEW.w / 2 + 190, topY);
  TEAMS.forEach((team, i) => {
    const y = topY + 34 + i * 34;
    ctx.fillStyle = team.light; ctx.textAlign = 'left';
    ctx.fillText(team.name, VIEW.w / 2 - 310, y);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    for (let e = 0; e < ENDS_IN_MATCH; e++) {
      const v = state.endScores[e] ? state.endScores[e][i] : null;
      ctx.fillText(v === null ? '·' : String(v), VIEW.w / 2 - 180 + e * 56, y);
    }
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText(String(state.score[i]), VIEW.w / 2 + 190, y);
    ctx.font = '700 16px Georgia, serif';
  });
}
function drawEndScore(ctx, state) {
  const { y } = panel(ctx, 720, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3e5c3'; ctx.font = '700 36px Georgia, serif';
  ctx.fillText(state.endMessage, VIEW.w / 2, y + 62);
  ctx.fillStyle = '#9fc3d8'; ctx.font = '17px Georgia, serif';
  ctx.fillText(`Hammer next end: ${TEAMS[state.hammer].name}`, VIEW.w / 2, y + 96);
  scoreTable(ctx, state, y + 150);
  ctx.fillStyle = '#fff'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Click or press Enter for the next end', VIEW.w / 2, y + 292);
}
function drawMatchEnd(ctx, state) {
  const { y } = panel(ctx, 760, 400);
  ctx.textAlign = 'center';
  const won = state.score[0] > state.score[1];
  ctx.fillStyle = won ? '#ffd75e' : '#f3e5c3'; ctx.font = '700 44px Georgia, serif';
  ctx.fillText(won ? 'KESTREL TAKES THE BONSPIEL!' : 'EMBER TAKES THE BONSPIEL', VIEW.w / 2, y + 72);
  ctx.fillStyle = '#e8f2f7'; ctx.font = '20px Georgia, serif';
  ctx.fillText(`Final score  Kestrel ${state.score[0]} — ${state.score[1]} Ember`, VIEW.w / 2, y + 114);
  scoreTable(ctx, state, y + 170);
  ctx.fillStyle = '#fff'; ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Press R or click to play another match', VIEW.w / 2, y + 348);
}
function drawFlash(ctx, state, now) {
  const left = (state.flash.until - now) / 1600;
  ctx.globalAlpha = Math.min(1, left * 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#173a52'; ctx.font = '700 34px Georgia, serif';
  ctx.fillText(state.flash.text, VIEW.w / 2, 196);
  ctx.globalAlpha = 1;
}
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
