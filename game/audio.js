// Every sound is made here from noise and simple tones: there are no sound files.
// Nothing plays until start() has been called from a click, which is when browsers allow sound.
const Sound = (() => {
let ctx = null, out = null, hiss = null, volume = .7, wind = null, beat = { on: false, next: 0, step: 0, level: 0 }, beam = null;
const near = far => 1 / (1 + (far || 0) / 45);

function start() {
  if (ctx) { ctx.resume?.(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor();
    out = ctx.createGain(); out.gain.value = volume;
    out.connect(squash); squash.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Wind in the trees, all the time.
    wind = noise(0, { freq: 420, q: .6, gain: .05, hold: true });
    const sway = ctx.createOscillator(), depth = ctx.createGain(); sway.frequency.value = .13; depth.gain.value = 160; sway.connect(depth); depth.connect(wind.filter.frequency); sway.start();
    setInterval(music, 60);
  } catch { ctx = null; }
}
// A burst of filtered noise. hold: keeps going until stopped.
function noise(dur, { freq = 1000, q = 1, type = 'bandpass', gain = .3, attack = .003, slide = 0, hold = false, when = 0 }) {
  if (!ctx) return null;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; src.loop = true; src.playbackRate.value = .7 + Math.random() * .6;
  filter.type = type; filter.frequency.setValueAtTime(freq, t); filter.Q.value = q;
  if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack);
  if (!hold) g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  src.connect(filter); filter.connect(g); g.connect(out);
  src.start(t, Math.random()); if (!hold) src.stop(t + dur + .05);
  return { src, filter, g };
}
function tone(freq, dur, { type = 'sine', gain = .2, slide = 0, attack = .003, when = 0, hold = false } = {}) {
  if (!ctx) return null;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack);
  if (!hold) g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g); g.connect(out); o.start(t); if (!hold) o.stop(t + dur + .05);
  return { o, g };
}

// A low pulse that gets busier as the fight does. level: 0 quiet to 1 everything at once.
const BASS = [55, 55, 65.4, 55, 49, 55, 82.4, 73.4];
function music() {
  if (!ctx || !beat.on) return;
  while (beat.next < ctx.currentTime + .15) {
    const when = Math.max(0, beat.next - ctx.currentTime), s = beat.step++, L = beat.level;
    if (s % 2 === 0) tone(BASS[(s >> 1) % 8], .22, { type: 'sawtooth', gain: .035 + .05 * L, when, slide: .98 });
    if (L > .25 && s % 4 === 0) tone(110, .16, { gain: .16 * L, slide: .35, when });
    if (L > .5 && s % 4 === 2) noise(.05, { freq: 6000, q: 2, gain: .05 * L, when });
    if (L > .8 && s % 8 === 6) tone(BASS[(s >> 1) % 8] * 4, .12, { type: 'square', gain: .02, when });
    beat.next = Math.max(beat.next, ctx.currentTime) + .15 - .04 * L;
  }
}

const HITS = {
  stone: () => noise(.07, { freq: 2600, q: 3, gain: .12 }), metal: f => { tone(1700 + Math.random() * 900, .12, { type: 'triangle', gain: .09 * f }); noise(.03, { freq: 5000, gain: .08 * f }); },
  glass: f => { for (let k = 0; k < 4; k++) tone(2500 + Math.random() * 3500, .1, { gain: .05 * f, when: k * .03 }); noise(.15, { freq: 7000, q: 1, gain: .1 * f }); },
  wood: f => noise(.06, { freq: 700, q: 2, gain: .16 * f }), plastic: f => tone(420, .05, { type: 'square', gain: .05 * f, slide: .5 }),
  flesh: f => noise(.07, { freq: 380, q: 1.2, gain: .2 * f, slide: .5 }), dirt: f => noise(.05, { freq: 300, q: .8, gain: .12 * f }),
  shield: f => tone(900, .09, { type: 'sine', gain: .1 * f, slide: 1.6 })
};
return {
  start, get ready() { return !!ctx; },
  set volume(v) { volume = v; if (out) out.gain.value = v; }, get volume() { return volume; },
  music(on, level = 0) { beat.on = on; beat.level = level; },
  shot() { noise(.09, { freq: 1500, q: .7, gain: .2, slide: .3 }); tone(150, .07, { type: 'square', gain: .1, slide: .4 }); },
  hit(what, far) { (HITS[what] || HITS.dirt)(near(far) * 1.2); },
  boom(size, far) { const k = near(far) * Math.min(1.4, size / 7); noise(.9, { freq: 900, type: 'lowpass', gain: .9 * k, slide: .08 }); tone(70, .7, { gain: .7 * k, slide: .3 }); noise(.25, { freq: 3000, q: .5, gain: .25 * k }); },
  vent() { noise(.5, { freq: 3800, q: .8, gain: .12, slide: .5 }); },
  hot() { tone(880, .08, { type: 'square', gain: .05 }); tone(660, .12, { type: 'square', gain: .05, when: .09 }); },
  hurt() { noise(.12, { freq: 500, q: .9, gain: .3, slide: .4 }); tone(90, .15, { gain: .3, slide: .6 }); },
  shieldDown() { tone(520, .35, { type: 'sawtooth', gain: .1, slide: .25 }); },
  shieldUp() { tone(300, .3, { gain: .08, slide: 2.4 }); },
  step(what) { what === 'metal' ? noise(.05, { freq: 900, q: 3, gain: .07 }) : what === 'wood' ? noise(.05, { freq: 500, q: 2, gain: .07 }) : noise(.06, { freq: 260, q: .9, gain: .06 }); },
  ui() { tone(700, .05, { type: 'triangle', gain: .07 }); },
  pickup() { tone(520, .09, { type: 'triangle', gain: .1 }); tone(780, .14, { type: 'triangle', gain: .1, when: .08 }); },
  alarm() { for (let k = 0; k < 4; k++) tone(520, .28, { type: 'square', gain: .05, slide: 1.5, when: k * .4 }); },
  wave() { tone(110, .9, { type: 'sawtooth', gain: .14, slide: .5 }); tone(165, .9, { type: 'sawtooth', gain: .09, slide: .5, when: .05 }); },
  win() { [392, 494, 587, 784].forEach((f, k) => tone(f, .5, { type: 'triangle', gain: .12, when: k * .16 })); },
  lose() { [220, 185, 147, 110].forEach((f, k) => tone(f, .7, { type: 'sawtooth', gain: .12, when: k * .25 })); },
  door() { noise(1.4, { freq: 240, q: 2, gain: .25 }); tone(60, 1.4, { type: 'sawtooth', gain: .12, slide: .8 }); },
  throwIt() { noise(.12, { freq: 900, q: .6, gain: .1, slide: 2 }); },
  pulse() { tone(240, .4, { gain: .35, slide: .2 }); noise(.35, { freq: 500, type: 'lowpass', gain: .4, slide: 3 }); },
  screech(far) { const k = near(far); tone(1300 + Math.random() * 500, .16, { type: 'sawtooth', gain: .06 * k, slide: .55 }); },
  growl(far) { const k = near(far); tone(75, .7, { type: 'sawtooth', gain: .3 * k, slide: .6 }); noise(.6, { freq: 200, q: 1, gain: .2 * k }); },
  stomp(far) { const k = near(far); tone(48, .25, { gain: .5 * k, slide: .5 }); noise(.1, { freq: 180, type: 'lowpass', gain: .25 * k }); },
  zap(far) { const k = near(far); tone(1900, .12, { type: 'square', gain: .05 * k, slide: .3 }); },
  spit(far) { const k = near(far); noise(.4, { freq: 1200, q: 1.5, gain: .2 * k, slide: .3 }); tone(210, .3, { type: 'sawtooth', gain: .1 * k, slide: .5 }); },
  thump(far) { const k = near(far); tone(120, .15, { type: 'square', gain: .1 * k, slide: .5 }); noise(.08, { freq: 800, gain: .12 * k }); },
  whoosh(far) { const k = near(far); noise(.5, { freq: 1600, q: .7, gain: .12 * k, slide: .4 }); },
  charge(far) { const k = near(far); tone(160, .8, { type: 'sawtooth', gain: .08 * k, slide: 4 }); },
  // The lancer's beam hums for as long as one is burning. on: the nearest one's distance, or -1 for none.
  beam(far) {
    if (!ctx) return;
    if (far < 0) { if (beam) { beam.g.gain.setTargetAtTime(0, ctx.currentTime, .05); beam.o.stop(ctx.currentTime + .3); beam = null; } return; }
    if (!beam) beam = tone(95, 0, { type: 'sawtooth', gain: 0, hold: true });
    beam.g.gain.setTargetAtTime(.12 * near(far), ctx.currentTime, .05); beam.o.frequency.value = 95 + Math.random() * 6;
  }
};
})();
