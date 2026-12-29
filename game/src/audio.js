// WebAudio rink sounds, all synthesised: slide rumble, granite clack, broom swish.
let ctx = null, slideGain = null, sweepGain = null, muted = false;

function noiseBuffer() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {           // pinkish rumble
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  return buf;
}
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const mkLoop = (freq, type) => {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination); src.start();
      return gain;
    };
    slideGain = mkLoop(420, 'lowpass');
    sweepGain = mkLoop(2600, 'bandpass');
  } catch (e) { ctx = null; }
}
export function setMuted(m) { muted = m; if (m) { setSlide(0); setSweep(false); } }
export function isMuted() { return muted; }
export function setSlide(speedNorm) {
  if (!ctx || !slideGain) return;
  slideGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.22, speedNorm * 0.22), ctx.currentTime, 0.08);
}
export function setSweep(on) {
  if (!ctx || !sweepGain) return;
  sweepGain.gain.setTargetAtTime(muted || !on ? 0 : 0.10, ctx.currentTime, 0.05);
}
export function clack(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  for (const [freq, gain, decay] of [[1900, 0.5, 0.05], [3100, 0.3, 0.03], [720, 0.35, 0.09]]) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq * (0.94 + Math.random() * 0.12);
    g.gain.setValueAtTime(gain * Math.max(0.08, strength), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + decay + 0.02);
  }
}
export function chime(good) {
  if (!ctx || muted) return;
  const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.value = freq;
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.55);
  });
}
export function click() {
  if (!ctx || muted) return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'square'; osc.frequency.value = 880;
  g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.08);
}
