// Button & Broom — sheet geometry, teams and tuning for Kestrel Rink.
export const VIEW = { w: 1280, h: 720 };
export const SHEET = { x: 56, y: 132, w: 1168, h: 472 };
export const CENTRE_Y = SHEET.y + SHEET.h / 2;          // 368
export const HOUSE = { x: 1034, y: CENTRE_Y, rings: [118, 80, 44, 16] };
export const HACK = { x: 152, y: CENTRE_Y };
export const HOG_X = 742;                               // far hog line
export const TEE_X = HOUSE.x;
export const BACK_X = HOUSE.x + HOUSE.rings[0] + 6;
export const STONE_R = 15;
export const STONES_PER_END = 6;
export const ENDS_IN_MATCH = 6;
export const FRICTION = 78;                             // px/s^2 on unswept ice
export const SWEPT_FRICTION = 0.84;                     // sweeping keeps the stone running
export const CURL = 13;                                 // lateral accel at full handle, late in the slide
export const POWER_MIN_SPEED = 110;
export const POWER_MAX_SPEED = 545;
export const TEAMS = [
  { id: 'kestrel', name: 'KESTREL', short: 'KES', colour: '#0e7c86', dark: '#084e55', light: '#37c4cf', human: true },
  { id: 'ember',   name: 'EMBER',   short: 'EMB', colour: '#d95d28', dark: '#8f3510', light: '#ffb37e', human: false },
];
export const SHOT_TYPES = [
  { id: 'guard',   label: 'GUARD',   power: 50 },
  { id: 'draw',    label: 'DRAW',    power: 60 },
  { id: 'takeout', label: 'TAKEOUT', power: 84 },
];
export const DIFFICULTIES = [
  { id: 'club',     label: 'Club skip',     aimError: 0.020, powerError: 7 },
  { id: 'skip',     label: 'League skip',   aimError: 0.011, powerError: 4 },
  { id: 'champion', label: 'Champion skip', aimError: 0.005, powerError: 2 },
];
export function speedForPower(power) {
  return POWER_MIN_SPEED + (POWER_MAX_SPEED - POWER_MIN_SPEED) * (power / 100);
}
export function powerForSpeed(speed) {
  return ((speed - POWER_MIN_SPEED) / (POWER_MAX_SPEED - POWER_MIN_SPEED)) * 100;
}
// Power whose unswept slide stops after travelling `distance` px.
export function powerToReach(distance) {
  return powerForSpeed(Math.sqrt(2 * FRICTION * Math.max(distance, 1)));
}
