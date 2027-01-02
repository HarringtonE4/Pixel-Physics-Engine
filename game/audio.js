// Every sound is made here from noise and simple tones: there are no sound files.
// Nothing plays until start() has been called from a click or a key, which is when browsers allow sound.
//
// A LEVEL'S OWN SOUND. A mission names it with `sound:` and game.js hands that to Sound.scene() when the level is set up:
//   sound: 'ship'                                   one of the scenes below: forest, ship, desert, ice
//   sound: { like: 'ship', theme: { ... } }         a scene of its own; whatever it leaves out is taken from `like`
// A scene says how the place sounds (SCENES: its echo, its air, its small noises) and which music goes with it (THEMES).
// A theme is a few bars written as data: a scale, a chord for each bar, and lines that play more of themselves as the
// fight grows. Its `boss` is a second theme for the level's big fight. Nothing else in the game needs to change.
const Sound = (() => {
let ctx = null, master = null, sfx = null, muffle = null, wet = null, mus = null, amb = null, verbIn = null, verb = null, hiss = null, meter = null;
let volume = .7, musicVol = .7, beam = null, scene = null, airs = [], lives = [], inside = 0, vital = 1, heartAt = 0;
let layer = null, stings = null, playing = null, titleOn = false, bossOn = false, lastSting = '', stingCount = 0;
const beat = { on: false, next: 0, step: 0, level: 0, want: 0, L: 0 };
const MUSIC = .55, _ = null;
const near = far => 1 / (1 + (far || 0) / 45), rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k;

function gain(v, to) { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
function start() {
  if (ctx) { ctx.resume?.(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16; squash.knee.value = 12; squash.ratio.value = 5; squash.attack.value = .004; squash.release.value = .2;
    master = gain(volume, squash); squash.connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; squash.connect(meter);
    // Three roads to the speakers: what happens in the world (which a place can muffle), the air of the place, and the music.
    // Each sends a share of itself through the room's echo.
    verbIn = gain(1);
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = .5; muffle.connect(master);
    sfx = gain(1, muffle); wet = gain(.1, verbIn); muffle.connect(wet);
    amb = gain(1, master); amb.connect(gain(.25, verbIn));
    mus = gain(musicVol * MUSIC, master); mus.connect(gain(.3, verbIn)); stings = gain(2, mus);       // the short pieces stand out over the rest
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setScene();
    setInterval(tick, 50);
  } catch { ctx = null; }
}
function send(node, o) {
  const to = o.to || sfx;
  if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; node.connect(p); p.connect(to); } else node.connect(to);
}
// A burst of filtered noise. hold: keeps going until stopped. to: which road it takes (the world's, unless said). pan: -1 left to 1 right.
function noise(dur, o) {
  if (!ctx) return null;
  const { freq = 1000, q = 1, type = 'bandpass', gain: vol = .3, attack = .003, slide = 0, hold = false, when = 0 } = o;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; src.loop = true; src.playbackRate.value = .7 + Math.random() * .6;
  filter.type = type; filter.frequency.setValueAtTime(freq, t); filter.Q.value = q;
  if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  if (!hold) g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  src.connect(filter); filter.connect(g); send(g, o);
  src.start(t, Math.random()); if (!hold) src.stop(t + dur + .05);
  return { src, filter, g };
}
function tone(freq, dur, o = {}) {
  if (!ctx) return null;
  const { type = 'sine', gain: vol = .2, slide = 0, attack = .003, when = 0, hold = false } = o;
  const t = ctx.currentTime + when, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  if (!hold) g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  osc.connect(g); send(g, o); osc.start(t); if (!hold) osc.stop(t + dur + .05);
  return { o: osc, g };
}

// ---- The instruments of the music ----
// osc: [wave, cents out of tune, how loud, times the note's pitch]. a: seconds to swell. r: seconds to die away after the note.
// decay: the note dies from its start, like something struck. cut, cutTo, cutT: a filter that closes (or opens) over the note.
const VOICES = {
  warm: { osc: [['sawtooth', -7, .5], ['sawtooth', 7, .5]], a: .5, r: 1.4, cut: 700, q: .5 },
  strings: { osc: [['sawtooth', -11, .33], ['sawtooth', 0, .33], ['sawtooth', 11, .33]], a: .7, r: 1.6, cut: 1400, q: .4 },
  glass: { osc: [['triangle', 0, .7], ['sine', 4, .3, 2], ['sine', -3, .12, 3]], a: .35, r: 1.3 },
  drone: { osc: [['sawtooth', -4, .5], ['sawtooth', 4, .5], ['sine', 0, .5, .5]], a: 1.2, r: 2, cut: 420, q: .6 },
  bell: { osc: [['sine', 0, 1], ['sine', 0, .35, 2.76], ['sine', 0, .14, 5.4]], a: .004, r: 2.2, decay: true },
  pluck: { osc: [['triangle', 0, .8], ['square', 0, .2]], a: .004, r: .35, decay: true, cut: 3200, cutTo: 700, cutT: .2 },
  lead: { osc: [['square', 0, .5], ['square', 7, .3]], a: .005, r: .22, decay: true, cut: 2600, cutTo: 900, cutT: .15 },
  reed: { osc: [['sawtooth', 0, .7], ['square', 0, .25]], a: .05, r: .14, cut: 1500, q: 2.5, vib: 14 },
  brass: { osc: [['sawtooth', -9, .34], ['sawtooth', 0, .34], ['sawtooth', 9, .34]], a: .05, r: .22, cut: 500, cutTo: 2200, cutT: .14, q: 1 },
  swell: { osc: [['sawtooth', -12, .34], ['sawtooth', 0, .34], ['sawtooth', 12, .34]], a: .9, r: .5, cut: 300, cutTo: 1800, cutT: 1.2, q: 1 },
  bass: { osc: [['sawtooth', 0, .6], ['sine', 0, .8]], a: .006, r: .08, cut: 900, cutTo: 260, cutT: .18, q: 1.2 },
  sub: { osc: [['sine', 0, 1]], a: .03, r: .3 }
};
function voice(to, t, f, dur, peak, S) {
  const g = ctx.createGain(), a = S.a, end = t + dur + S.r;
  let head = g, lfo = null;
  if (S.cut) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = S.q || .7; lp.frequency.setValueAtTime(S.cut, t);
    if (S.cutTo) lp.frequency.exponentialRampToValueAtTime(S.cutTo, t + S.cutT);
    lp.connect(g); head = lp;
  }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
  if (S.decay) g.gain.exponentialRampToValueAtTime(.0008, end);
  else { g.gain.setValueAtTime(peak, Math.max(t + a, t + dur)); g.gain.linearRampToValueAtTime(0, end); }
  if (S.vib) { lfo = ctx.createGain(); lfo.gain.setValueAtTime(0, t); lfo.gain.linearRampToValueAtTime(S.vib, t + .3); const w = ctx.createOscillator(); w.frequency.value = 5.5; w.connect(lfo); w.start(t); w.stop(end + .05); }
  for (const [type, cents = 0, level = 1, ratio = 1] of S.osc) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * ratio; o.detune.value = cents;
    if (lfo) lfo.connect(o.detune);
    if (level === 1) o.connect(head); else { const og = ctx.createGain(); og.gain.value = level; o.connect(og); og.connect(head); }
    o.start(t); o.stop(end + .05);
  }
  g.connect(to);
}
function hitTone(to, t, f0, f1, dur, vol, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + .05);
}
function hitNoise(to, t, dur, type, freq, q, vol, attack = .002) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(to); src.start(t, Math.random()); src.stop(t + dur + .05);
}
// The drums. Each takes: where it goes, when, how loud, and the pitch of the theme's key note (for the ones that are tuned).
const DRUMS = {
  kick: (to, t, v) => hitTone(to, t, 150, 45, .26, v),
  thud: (to, t, v) => { hitTone(to, t, 92, 38, .42, v); hitNoise(to, t, .05, 'lowpass', 260, .5, v * .3); },
  snare: (to, t, v) => { hitNoise(to, t, .16, 'bandpass', 1900, .8, v); hitTone(to, t, 200, 140, .09, v * .6); },
  hat: (to, t, v) => hitNoise(to, t, .035, 'highpass', 7500, .7, v),
  shake: (to, t, v) => hitNoise(to, t, .07, 'bandpass', 5200, 1.5, v, .015),
  tom: (to, t, v) => hitTone(to, t, 130, 75, .24, v),
  tomHi: (to, t, v) => hitTone(to, t, 190, 112, .2, v),
  doum: (to, t, v) => { hitTone(to, t, 96, 54, .34, v); hitNoise(to, t, .05, 'lowpass', 320, .5, v * .4); },
  tek: (to, t, v) => { hitNoise(to, t, .05, 'bandpass', 2600, 3, v); hitTone(to, t, 430, 380, .03, v * .5); },
  clank: (to, t, v) => { hitTone(to, t, 820, 800, .07, v * .5, 'square'); hitTone(to, t, 1337, 1300, .06, v * .4, 'square'); hitNoise(to, t, .04, 'bandpass', 4200, 3, v * .6); },
  timp: (to, t, v, key) => { hitTone(to, t, key * 2.1, key * 1.9, .9, v); hitNoise(to, t, .14, 'lowpass', 220, .5, v * .5); },
  cym: (to, t, v) => hitNoise(to, t, 1.8, 'highpass', 4500, .5, v, .01)
};

// ---- The music, written down ----
// root: the key note, as a piano key number (38 is the D below the bass clef). scale: the seven steps of the key, in semitones.
// chords: for each bar, which step of the scale its chord stands on. Notes are counted in steps of the scale from the key note,
// seven to the octave, so 14 is the key note two octaves up.
// A line plays while the fight's level is between `from` and `to` (0 nobody about, 1 everything at once), on its voice:
//   pat: sixteen notes to the bar, counted from the bar's chord (0 its root, 2 its third, 4 its fifth, 7 its octave), _ a rest
//   notes: a written tune, as [bar, sixteenth, note, length in sixteenths]
//   oct: octaves up. len: sixteenths each note of a pat lasts. stack: extra notes sounded with each one.
//   every, at: plays only on every n-th time round the bars (the at-th of them).
// drums: which drum, a bar of x and ., and from which level. rise: a theme that swells by itself, one level per time round.
const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10], HIJAZ = [0, 1, 4, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const SIXTEENTHS = 'xxxxxxxxxxxxxxxx', EIGHTHS = 'x.x.x.x.x.x.x.x.', FOUR = 'x...x...x...x...', BACK = '....x.......x...';
// The game's own tune: eight bars, first heard on the title screen. Level one and its boss borrow its opening.
const MAIN = [[0, 0, 14, 4], [0, 4, 16, 4], [0, 8, 18, 8], [1, 0, 17, 4], [1, 4, 16, 4], [1, 8, 14, 8], [2, 0, 16, 4], [2, 4, 18, 4], [2, 8, 20, 8], [3, 0, 19, 2], [3, 2, 18, 2], [3, 4, 17, 4], [3, 8, 15, 8],
  [4, 0, 14, 4], [4, 4, 16, 4], [4, 8, 18, 4], [4, 12, 21, 4], [5, 0, 23, 6], [5, 6, 22, 2], [5, 8, 21, 8], [6, 0, 21, 4], [6, 4, 19, 4], [6, 8, 17, 8], [7, 0, 15, 4], [7, 4, 18, 12]];
const THEMES = {
  // The title screen: slow and wide. Bells first, then the brass takes the tune, then everything.
  title: { bpm: 76, root: 38, scale: MINOR, chords: [0, 5, 2, 6, 0, 5, 3, 4], rise: [.1, .55, .9],
    pad: { voice: 'strings', tones: [0, 2, 4, 7], oct: 1, gain: .03 },
    lines: [
      { voice: 'bell', gain: .07, to: .5, notes: MAIN },
      { voice: 'brass', gain: .05, from: .5, notes: MAIN },
      { voice: 'brass', gain: .03, from: .8, notes: MAIN, oct: -1 },
      { voice: 'bass', gain: .12, from: .3, len: 13, pat: [0, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _] },
      { voice: 'pluck', gain: .04, from: .5, oct: 2, pat: [0, _, 2, _, 4, _, 7, _, 4, _, 2, _, 4, _, 2, _] }
    ],
    drums: [{ kind: 'timp', pat: 'x...............', from: .5, gain: .3 }, { kind: 'tom', pat: '..........x.x.x.', from: .8, gain: .16 }, { kind: 'cym', pat: 'x' + '.'.repeat(127), from: .8, gain: .06 }] },

  // Level one, the forest: warm, a little old, hand drums when something wakes.
  forest: { bpm: 100, root: 38, scale: DORIAN, chords: [0, 6, 3, 0],
    pad: { voice: 'warm', tones: [0, 2, 4], oct: 1, gain: .06 },
    lines: [
      { voice: 'pluck', gain: .1, to: .3, every: 3, notes: [[0, 0, 14, 3], [0, 4, 16, 3], [0, 8, 18, 6], [1, 0, 17, 3], [1, 4, 15, 3], [1, 8, 13, 6], [2, 0, 14, 3], [2, 4, 17, 3], [2, 8, 19, 6], [3, 0, 18, 4], [3, 6, 16, 2], [3, 8, 14, 8]] },
      { voice: 'bass', gain: .13, from: .12, len: 2.5, pat: [0, _, _, _, _, _, 0, _, _, _, 0, _, 4, _, _, _] },
      { voice: 'pluck', gain: .045, from: .6, oct: 2, pat: [0, _, 2, _, 4, _, 2, _, 7, _, 4, _, 2, _, 4, _] },
      { voice: 'brass', gain: .04, from: .85, every: 2, notes: [[0, 0, 14, 4], [0, 4, 16, 4], [0, 8, 18, 8], [2, 0, 17, 4], [2, 4, 19, 4], [2, 8, 21, 8]] }
    ],
    drums: [{ kind: 'tom', pat: 'x..x..x...x.x...', from: .18, gain: .16 }, { kind: 'tomHi', pat: '......x.......x.', from: .18, gain: .1 }, { kind: 'kick', pat: 'x.......x.......', from: .35, gain: .26 },
      { kind: 'shake', pat: '..x...x...x...x.', from: .5, gain: .05 }, { kind: 'snare', pat: BACK, from: .75, gain: .12 }],
    // The siege mech: the title's tune, driven hard.
    boss: { bpm: 126, root: 38, scale: MINOR, chords: [0, 0, 5, 6],
      pad: { voice: 'warm', tones: [0, 4, 7], oct: 1, gain: .03 },
      lines: [
        { voice: 'bass', gain: .14, len: 1.6, pat: [0, _, 0, _, 0, _, 0, 0, _, 0, 0, _, 0, _, 7, _] },
        { voice: 'brass', gain: .04, oct: 1, len: 3, stack: [4], pat: [0, _, _, _, _, _, 0, _, _, _, _, _, 2, _, 4, _] },
        { voice: 'brass', gain: .05, every: 2, at: 1, notes: [[0, 0, 14, 4], [0, 4, 16, 4], [0, 8, 18, 8], [1, 0, 18, 4], [1, 4, 17, 4], [1, 8, 16, 8], [2, 0, 19, 8], [2, 8, 18, 4], [2, 12, 16, 4], [3, 0, 17, 8], [3, 8, 20, 8]] },
        { voice: 'pluck', gain: .035, oct: 2, len: 1, pat: [0, 2, 4, 7, 4, 2, 4, 2, 0, 2, 4, 7, 4, 2, 7, 4] }
      ],
      drums: [{ kind: 'kick', pat: FOUR, gain: .28 }, { kind: 'snare', pat: '....x.......x..x', gain: .13 }, { kind: 'hat', pat: EIGHTHS, gain: .035 }, { kind: 'tom', pat: '.'.repeat(60) + 'xxxx', gain: .15 }, { kind: 'cym', pat: 'x' + '.'.repeat(127), gain: .05 }] } },

  // Level two, the carrier: cold and exact. A ping in the quiet, then machines keeping time.
  ship: { bpm: 112, root: 40, scale: PHRYGIAN, chords: [0, 0, 1, 6],
    pad: { voice: 'glass', tones: [0, 2, 4], oct: 1, gain: .035 },
    lines: [
      { voice: 'bell', gain: .04, to: .3, every: 2, notes: [[0, 0, 25, 2], [0, 8, 25, 2], [2, 0, 26, 2], [2, 8, 25, 2]] },
      { voice: 'sub', gain: .06, to: .12, len: 6, pat: [0, _, _, _, _, _, _, _, _, _, _, _, _, _, _, _] },
      { voice: 'bass', gain: .12, from: .12, len: 1.2, pat: [0, _, _, 0, _, _, 0, _, 0, _, _, 0, _, _, 7, _] },
      { voice: 'lead', gain: .035, from: .45, oct: 2, len: 1.2, pat: [0, _, 4, _, 7, _, 4, _, 0, _, 4, _, 8, _, 7, _] },
      { voice: 'lead', gain: .03, from: .8, oct: 3, len: 1, pat: [7, _, _, 7, _, _, 6, _, _, _, 4, _, _, _, _, _] }
    ],
    drums: [{ kind: 'clank', pat: '..x...x...x...x.', from: .18, gain: .05 }, { kind: 'kick', pat: 'x.....x...x.....', from: .3, gain: .26 }, { kind: 'snare', pat: BACK, from: .55, gain: .12 }, { kind: 'hat', pat: SIXTEENTHS, from: .75, gain: .025 }],
    // The overseer.
    boss: { bpm: 132, root: 40, scale: PHRYGIAN, chords: [0, 0, 1, 0, 0, 0, 3, 1],
      pad: { voice: 'glass', tones: [0, 4, 7], oct: 1, gain: .03 },
      lines: [
        { voice: 'bass', gain: .14, len: 1.1, pat: [0, _, 0, 0, _, 0, _, 0, 0, _, 0, 0, _, 0, 7, _] },
        { voice: 'lead', gain: .04, oct: 2, len: 1.2, pat: [0, _, 7, _, 6, _, 4, _, 0, _, 7, _, 8, _, 7, _] },
        { voice: 'brass', gain: .045, oct: 1, len: 4, stack: [4], pat: [0, _, _, _, _, _, _, _, _, _, 0, _, _, _, _, _] }
      ],
      drums: [{ kind: 'kick', pat: FOUR, gain: .28 }, { kind: 'snare', pat: BACK, gain: .13 }, { kind: 'hat', pat: 'x.xxx.xxx.xxx.xx', gain: .03 }, { kind: 'clank', pat: '..x...x...x...x.', gain: .05 }] } },

  // Level three, the desert and the temple under it: one long low note, a reed over it, a hand drum.
  desert: { bpm: 92, root: 38, scale: HIJAZ, chords: [0, 0, 0, 0, 0, 0, 1, 0],
    pad: { voice: 'drone', tones: [0, 4], oct: 1, gain: .03, bars: 2 },
    lines: [
      { voice: 'reed', gain: .05, to: .45, every: 2, notes: [[0, 0, 18, 4], [0, 4, 19, 2], [0, 6, 18, 2], [0, 8, 17, 2], [0, 10, 16, 2], [0, 12, 15, 2], [0, 14, 14, 2], [1, 0, 14, 10],
        [4, 0, 14, 2], [4, 2, 16, 2], [4, 4, 17, 2], [4, 6, 18, 6], [4, 12, 19, 2], [4, 14, 18, 2], [5, 0, 17, 2], [5, 2, 16, 2], [5, 4, 17, 4], [5, 8, 16, 2], [5, 10, 15, 2], [5, 12, 14, 4]] },
      { voice: 'bass', gain: .12, from: .12, len: 3, pat: [0, _, _, _, _, _, 0, _, 4, _, _, _, _, _, 0, _] },
      { voice: 'pluck', gain: .05, from: .5, oct: 1, len: 1.5, pat: [0, _, 7, _, 8, _, 7, _, 4, _, 7, _, 6, _, 4, _] },
      { voice: 'reed', gain: .04, from: .8, every: 2, at: 1, notes: [[0, 0, 21, 6], [0, 6, 22, 2], [0, 8, 21, 4], [0, 12, 20, 4], [1, 0, 18, 8], [2, 0, 21, 6], [2, 6, 22, 2], [2, 8, 23, 4], [2, 12, 22, 4], [3, 0, 21, 12]] }
    ],
    drums: [{ kind: 'doum', pat: 'x.......x.x.....', from: .18, gain: .24 }, { kind: 'tek', pat: '....x.x.....x.x.', from: .18, gain: .08 }, { kind: 'shake', pat: EIGHTHS, from: .55, gain: .035 }, { kind: 'kick', pat: 'x.......x.......', from: .7, gain: .2 }],
    // The Dredge.
    boss: { bpm: 118, root: 38, scale: HIJAZ, chords: [0, 0, 1, 0],
      pad: { voice: 'drone', tones: [0, 4, 7], oct: 1, gain: .035 },
      lines: [
        { voice: 'bass', gain: .14, len: 1.3, pat: [0, _, 0, _, 0, _, 1, 0, _, 0, 0, _, -1, _, 1, _] },
        { voice: 'brass', gain: .045, oct: 1, len: 5, stack: [4], pat: [0, _, _, _, _, _, _, _, 1, _, _, _, 0, _, _, _] },
        { voice: 'pluck', gain: .035, oct: 2, len: 1, pat: [0, 1, 0, -1, 0, 1, 2, 1, 0, 1, 0, -1, 0, 4, 2, 1] }
      ],
      drums: [{ kind: 'doum', pat: FOUR, gain: .26 }, { kind: 'tek', pat: '..x...xx..x...xx', gain: .08 }, { kind: 'snare', pat: BACK, gain: .1 }, { kind: 'shake', pat: SIXTEENTHS, gain: .03 }] } },

  // Level four, the ice: bells a long way apart, and hardly anything under them.
  ice: { bpm: 72, root: 33, scale: LYDIAN, chords: [0, 1, 0, 1],
    pad: { voice: 'glass', tones: [0, 2, 4], oct: 2, gain: .025 },
    lines: [
      { voice: 'bell', gain: .045, to: .5, notes: [[0, 0, 28, 4], [0, 6, 32, 4], [0, 12, 30, 4], [1, 4, 29, 4], [1, 10, 32, 4], [2, 0, 31, 4], [2, 8, 28, 4], [2, 14, 30, 2], [3, 6, 27, 4], [3, 12, 25, 4]] },
      { voice: 'sub', gain: .12, from: .12, oct: 1, len: 5, pat: [0, _, _, _, _, _, _, _, 0, _, _, _, _, _, 0, _] },
      { voice: 'bell', gain: .035, from: .45, oct: 3, len: 1, pat: [0, _, 4, _, 7, _, 4, _, 9, _, 7, _, 4, _, 7, _] },
      { voice: 'glass', gain: .04, from: .8, oct: 3, len: 6, pat: [7, _, _, _, _, _, _, _, 6, _, _, _, _, _, _, _, 4, _, _, _, _, _, _, _, 5, _, _, _, _, _, _, _] }
    ],
    drums: [{ kind: 'thud', pat: 'x.....x.....x...', from: .3, gain: .3 }, { kind: 'hat', pat: EIGHTHS, from: .5, gain: .02 }, { kind: 'snare', pat: '........x.......', from: .7, gain: .09 }],
    // The rime queen.
    boss: { bpm: 108, root: 33, scale: MINOR, chords: [0, 5, 0, 4],
      pad: { voice: 'glass', tones: [0, 2, 4], oct: 2, gain: .035 },
      lines: [
        { voice: 'bass', gain: .13, oct: 1, len: 1.4, pat: [0, _, 0, _, 0, _, 0, _, 0, _, 0, _, 0, _, 7, _] },
        { voice: 'bell', gain: .03, oct: 3, len: 1, pat: [0, 2, 4, 7, 4, 2, 4, 2, 0, 2, 4, 7, 9, 7, 4, 2] },
        { voice: 'brass', gain: .04, oct: 2, len: 6, stack: [4], pat: [0, _, _, _, _, _, _, _, _, _, _, _, 2, _, _, _] }
      ],
      drums: [{ kind: 'thud', pat: FOUR, gain: .3 }, { kind: 'tom', pat: 'x..x..x...x.x...', gain: .14 }, { kind: 'snare', pat: BACK, gain: .11 }, { kind: 'hat', pat: SIXTEENTHS, gain: .02 }] } }
};
// A written tune is looked up by where in the theme it falls.
function ready(T) {
  if (!T || T.set) return T;
  T.set = true; T.lines = T.lines || []; T.drums = T.drums || [];
  for (const l of T.lines) if (l.notes) { l.map = {}; for (const [bar, at, note, len] of l.notes) l.map[bar * 16 + at] = [note, len]; }
  ready(T.boss);
  return T;
}
const hz = (T, d) => { const n = T.scale.length, o = Math.floor(d / n); return 440 * 2 ** ((T.root + 12 * o + T.scale[d - o * n] - 69) / 12); };
function stepOf(T, s, t, sd) {
  const i = s & 15, bar = s >> 4, form = T.chords.length, b = bar % form, rep = Math.floor(bar / form);
  if (i === 0) beat.L = T.rise ? T.rise[rep % T.rise.length] : beat.level;      // what plays is settled once a bar, so nothing drops out half-way through one
  const L = beat.L, c = T.chords[b], ch = c > 3 ? c - 7 : c;                    // a chord high in the scale is played below the key note, not above
  if (T.pad && i === 0 && bar % (T.pad.bars || 1) === 0) for (const n of T.pad.tones) voice(layer, t, hz(T, ch + n + 7 * T.pad.oct), sd * 16 * (T.pad.bars || 1) - .05, T.pad.gain, VOICES[T.pad.voice]);
  for (const l of T.lines) {
    if (L < (l.from || 0) || L >= (l.to || 9) || (l.every && rep % l.every !== (l.at || 0))) continue;
    const up = 7 * (l.oct || 0), V = VOICES[l.voice] || VOICES.pluck;
    if (l.map) { const n = l.map[b * 16 + i]; if (n) voice(layer, t, hz(T, n[0] + up), n[1] * sd, l.gain, V); continue; }
    const v = l.pat[(bar * 16 + i) % l.pat.length];
    if (v === null || v === undefined) continue;
    const loud = l.gain * (i % 4 === 0 ? 1 : .8);
    voice(layer, t, hz(T, ch + v + up), (l.len || 1.5) * sd, loud, V);
    if (l.stack) for (const more of l.stack) voice(layer, t, hz(T, ch + v + more + up), (l.len || 1.5) * sd, loud * .8, V);
  }
  for (const d of T.drums) if (L >= (d.from || 0) && L < (d.to || 9) && d.pat[(bar * 16 + i) % d.pat.length] === 'x') (DRUMS[d.kind] || DRUMS.kick)(layer, t, d.gain, hz(T, 0));
}
function music(now) {
  const T = titleOn ? THEMES.title : beat.on ? (bossOn && scene.theme.boss || scene.theme) : null;
  if (T !== playing) {
    if (layer) { const old = layer; old.gain.setTargetAtTime(0, now, T && playing ? .25 : .1); setTimeout(() => { try { old.disconnect(); } catch { /* gone already */ } }, 2500); layer = null; }
    playing = T;
    if (T) { layer = gain(1, mus); beat.step = 0; beat.next = now + .06; }
  }
  if (!T) return;
  const sd = 15 / T.bpm;
  if (beat.next < now - .3) beat.next = now + .02;            // the page was asleep: pick up from here, not from where it stopped
  while (beat.next < now + .2) { stepOf(T, beat.step++, beat.next, sd); beat.next += sd; }
}
// Short pieces of music for a moment in the game. They are played in the key of the level's theme.
const STINGS = {
  objective(t, h, key) { [14, 18, 21].forEach((d, k) => voice(stings, t + k * .09, h(d), .1, .07, VOICES.bell)); for (const d of [7, 11, 14]) voice(stings, t + .18, h(d), .6, .03, VOICES.brass); DRUMS.timp(stings, t + .18, .16, key); },
  secret(t, h) { [21, 25, 28, 29, 32].forEach((d, k) => voice(stings, t + k * .07, h(d), .08, .05, VOICES.bell)); },
  boss(t, h, key) {
    voice(stings, t, h(0), 1.5, .07, VOICES.swell); voice(stings, t, h(0) * 1.0595, 1.5, .055, VOICES.swell); voice(stings, t, h(-7), 1.9, .14, VOICES.sub);
    hitNoise(stings, t, 1.5, 'bandpass', 700, .8, .05, 1.3); DRUMS.timp(stings, t + 1.45, .34, key); DRUMS.cym(stings, t + 1.45, .07);
  },
  bossDown(t, h, key) {
    for (const d of [7, 11, 14, 18]) voice(stings, t + .36, h(d), 2.2, .045, VOICES.brass);
    [14, 18, 21].forEach((d, k) => voice(stings, t + k * .12, h(d), .14, .055, VOICES.brass));
    for (let k = 0; k < 4; k++) DRUMS.timp(stings, t + k * .12, .2 + k * .04, key);
    DRUMS.cym(stings, t + .36, .08); voice(stings, t + .36, h(28), .2, .05, VOICES.bell);
  },
  wave(t, h, key) { voice(stings, t, h(7), .8, .06, VOICES.swell); voice(stings, t + .05, h(11), .8, .045, VOICES.swell); DRUMS.timp(stings, t, .22, key); DRUMS.timp(stings, t + .3, .26, key); },
  win(t, h, key) {
    [14, 16, 18].forEach((d, k) => voice(stings, t + k * .2, h(d), .16, .06, VOICES.brass));
    for (const d of [7, 14, 18, 21]) voice(stings, t + .6, h(d), 2.4, .045, VOICES.brass);
    for (const d of [0, 7]) voice(stings, t + .6, h(d), 2.6, .03, VOICES.strings);
    DRUMS.timp(stings, t + .6, .3, key); DRUMS.cym(stings, t + .6, .08); [28, 32, 35].forEach((d, k) => voice(stings, t + .9 + k * .12, h(d), .1, .04, VOICES.bell));
  },
  lose(t, h, key) {
    [21, 20, 18, 14].forEach((d, k) => voice(stings, t + k * .5, h(d), .45, .035, VOICES.strings));
    voice(stings, t, h(0), 2.6, .05, VOICES.drone); voice(stings, t, h(-7), 2.6, .07, VOICES.sub); DRUMS.timp(stings, t + 1.5, .2, key * .5);
  }
};
function sting(kind) {
  lastSting = kind; stingCount++;
  if (!ctx || !STINGS[kind]) return;
  const T = scene.theme;
  STINGS[kind](ctx.currentTime + .02, d => hz(T, d), hz(T, 0));
}

// ---- The sound of a place ----
// room: its echo (secs long; dark: 1 bright, near 0 dull; how much of it out of doors and under a roof).
// muffle: [in the open, under a roof] a ceiling in Hz on everything that happens in the world, for where there is no air to carry it.
// air: what is always there. where: 'out', 'in' (under a roof) or both.
//   breeze: a soft wind. Noise with its hiss taken off twice over, and a loudness that swells and sinks over some twenty seconds, never at a beat.
//   wind: noise through a moving filter, harder. hum: one or two steady tones. breath: the marshal's own, inside a helmet.
// life: small sounds now and then: [which, least and most seconds apart, where].
const SCENES = {
  forest: { theme: 'forest', room: { secs: 1.6, dark: .5, out: .08, in: .3 },
    air: [{ kind: 'breeze', freq: 480, gain: .075, sway: .043, where: 'out' }, { kind: 'breeze', freq: 1000, gain: .022, sway: .067, where: 'out' },
      { kind: 'breeze', freq: 220, gain: .08, sway: .037, where: 'in' }, { kind: 'hum', freq: 52, beat: .4, gain: .025, where: 'in' }],
    life: [['bird', 4, 11, 'out'], ['insects', 9, 22, 'out'], ['creak', 12, 30, 'out'], ['drip', 2, 7, 'in'], ['rumble', 15, 35, 'in']] },
  // Aboard a ship: engines through the deck, air in the ducts. Out on the hull there is no air, and nothing carries.
  ship: { theme: 'ship', room: { secs: 1.8, dark: .8, out: .05, in: .28 }, muffle: [1100, 0],
    air: [{ kind: 'hum', freq: 48, beat: .7, type: 'sawtooth', cut: 140, gain: .03 }, { kind: 'hum', freq: 96, gain: .012 }, { kind: 'wind', freq: 1800, q: .5, gain: .013, sway: .05, depth: 300, where: 'in' }],
    life: [['groan', 14, 34], ['clank', 6, 18, 'in'], ['beep', 8, 20, 'in'], ['steam', 16, 40, 'in']] },
  desert: { theme: 'desert', room: { secs: 3, dark: .4, out: .04, in: .38 },
    air: [{ kind: 'wind', freq: 620, q: .5, gain: .06, sway: .09, depth: 260, where: 'out' }, { kind: 'wind', freq: 3400, q: .7, gain: .012, sway: .21, depth: 1200, where: 'out' },
      { kind: 'hum', freq: 44, beat: .3, gain: .03, where: 'in' }, { kind: 'wind', freq: 240, q: 1.2, gain: .03, sway: .05, depth: 70, where: 'in' }],
    life: [['gust', 7, 18, 'out'], ['trickle', 5, 14, 'in'], ['rumble', 14, 32, 'in'], ['drip', 6, 16, 'in']] },
  // No air at all: the world comes through the suit and the ground, dull. What is heard clearly is the suit itself.
  ice: { theme: 'ice', room: { secs: 1.2, dark: .25, out: .03, in: .12 }, muffle: [1100, 1100],
    air: [{ kind: 'breath', rate: .24, gain: .035 }, { kind: 'hum', freq: 118, beat: 1.1, gain: .012 }, { kind: 'hum', freq: 38, beat: .2, gain: .025, where: 'in' }],
    life: [['icegroan', 8, 22], ['crack', 6, 18], ['suit', 11, 26]] }
};
const away = () => ({ to: amb, pan: rnd(-.8, .8) });      // somewhere off to one side, in the air of the place
const LIFE = {
  bird() { const f = rnd(2200, 4200), n = 2 + Math.floor(Math.random() * 4), o = away(); for (let k = 0; k < n; k++) tone(f * rnd(.9, 1.1), rnd(.07, .14), { gain: .022, slide: Math.random() < .5 ? 1.3 : .75, when: k * rnd(.1, .16), ...o }); },
  insects() { const o = away(), f = rnd(5600, 7400), n = 8 + Math.floor(Math.random() * 8); for (let k = 0; k < n; k++) noise(.03, { freq: f, q: 12, gain: .014, when: k * .05, ...o }); },
  creak() { const o = away(); tone(rnd(110, 160), .5, { type: 'triangle', gain: .02, slide: .8, ...o }); noise(.4, { freq: 400, q: 8, gain: .03, ...o }); },
  drip() { tone(rnd(1300, 1900), .05, { gain: .03, slide: 1.5, ...away() }); },
  rumble() { noise(3, { freq: 90, type: 'lowpass', gain: .09, attack: 1, ...away() }); },
  groan() { const o = away(); tone(rnd(55, 80), 2.5, { gain: .06, slide: .85, attack: .8, ...o }); tone(rnd(160, 220), 1.6, { type: 'triangle', gain: .012, slide: .9, attack: .5, ...o }); },
  clank() { const o = away(); tone(rnd(600, 1400), .3, { type: 'triangle', gain: .025, ...o }); noise(.05, { freq: 3000, gain: .02, ...o }); },
  beep() { const o = away(); tone(1320, .06, { gain: .012, ...o }); tone(1320, .06, { gain: .012, when: .12, ...o }); },
  steam() { noise(1.2, { freq: 3800, q: .8, gain: .02, attack: .2, ...away() }); },
  gust() { noise(3.5, { freq: rnd(450, 700), q: .7, gain: .07, attack: 1.5, slide: 1.5, ...away() }); },
  trickle() { noise(1.5, { freq: 5200, type: 'highpass', gain: .012, attack: .5, ...away() }); },
  icegroan() { const o = away(); tone(rnd(42, 56), 3, { gain: .1, slide: 1.4, attack: 1, ...o }); },
  crack() { const o = away(); for (let k = 0; k < 4; k++) noise(.08, { freq: 900, type: 'lowpass', gain: .1 * rnd(.3, 1), when: k ? rnd(.05, .5) : 0, ...o }); },
  suit() { tone(880, .05, { gain: .009, to: amb }); }
};
function room(secs, dark) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) * (1 - i / n) ** 2.6 - low) * dark; d[i] = low; } }
  return b;
}
// Twelve seconds of noise that is darker than hiss (it falls off toward the high end, as wind does), its end faded into its start so that it loops unheard.
let soft = null;
function softNoise() {
  const rate = ctx.sampleRate, n = rate * 12, over = rate * 2, all = new Float32Array(n + over), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
  let low = 0, mid = 0;
  for (let i = 0; i < n + over; i++) { const w = Math.random() * 2 - 1; low += (w - low) * .012; mid += (w - mid) * .09; all[i] = low * .8 + mid * 1.25; }
  for (let i = 0; i < n; i++) { const k = i / over; d[i] = k < 1 ? all[i] * Math.sin(k * Math.PI / 2) + all[n + i] * Math.cos(k * Math.PI / 2) : all[i]; }
  return b;
}
function makeAir(a) {
  const g = gain(0, amb), stop = [];
  if (a.kind === 'hum') {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = a.cut || 20000; f.connect(g);
    for (const off of a.beat ? [0, a.beat] : [0]) { const o = ctx.createOscillator(); o.type = a.type || 'sine'; o.frequency.value = a.freq + off; o.connect(f); o.start(); stop.push(o); }
  } else if (a.kind === 'breeze') {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), swell = gain(.62, g);
    src.buffer = soft ||= softNoise(); src.loop = true; f.type = f2.type = 'lowpass'; low.type = 'highpass'; low.frequency.value = 170; low.Q.value = .3;
    for (const q of [f, f2]) { q.frequency.value = a.freq; q.Q.value = .3; }
    src.connect(low); low.connect(f); f.connect(f2); f2.connect(swell); src.start(0, Math.random() * 8); stop.push(src);
    for (const [rate, loud, open] of [[a.sway, .15, .2], [a.sway * 1.618, .08, .1], [a.sway * 2.71, .03, .04]]) {      // three slow waves that never fall in step
      const o = ctx.createOscillator(); o.frequency.value = rate; o.start(); stop.push(o);
      o.connect(gain(loud, swell.gain)); for (const q of [f, f2]) o.connect(gain(a.freq * open, q.frequency));
    }
  } else {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator();
    src.buffer = hiss; src.loop = true; f.type = 'bandpass'; src.connect(f); src.start(0, Math.random()); lfo.start(); stop.push(src, lfo);
    if (a.kind === 'breath') {                               // in and out: the same slow wave opens the filter and raises the sound, so breathing in is brighter than out
      const inner = gain(0, g), swing = gain(1, inner.gain);
      f.frequency.value = 650; f.Q.value = .9; f.connect(inner); lfo.frequency.value = a.rate / 2; lfo.connect(swing); lfo.connect(gain(220, f.frequency));
    } else { f.frequency.value = a.freq; f.Q.value = a.q || .6; f.connect(g); lfo.frequency.value = a.sway || .1; lfo.connect(gain(a.depth || a.freq * .3, f.frequency)); }
  }
  return { g, stop, gain: a.gain, where: a.where || 'both' };
}
// Where the listener stands in the scene: the air, the echo and the muffling follow.
function place() {
  if (!ctx || !scene) return;
  const now = ctx.currentTime, k = inside;
  for (const a of airs) a.g.gain.setTargetAtTime(a.gain * (a.where === 'in' ? k : a.where === 'out' ? 1 - k * .85 : 1), now, .6);
  wet.gain.setTargetAtTime(mix(scene.room.out, scene.room.in, k), now, .4);
  muffle.frequency.setTargetAtTime((scene.muffle && scene.muffle[k > .5 ? 1 : 0]) || 20000, now, .2);
}
function setScene() {
  if (!scene) scene = build('forest');
  if (!ctx) return;
  const now = ctx.currentTime;
  if (verb) { const old = verb; try { verbIn.disconnect(old); } catch { /* not joined */ } setTimeout(() => { try { old.disconnect(); } catch { /* gone already */ } }, 4000); }
  verb = ctx.createConvolver(); verb.buffer = room(scene.room.secs, scene.room.dark); verbIn.connect(verb); verb.connect(master);
  for (const a of airs) { a.g.gain.cancelScheduledValues(now); a.g.gain.setTargetAtTime(0, now, .3); for (const n of a.stop) n.stop(now + 2); }
  airs = scene.air.map(makeAir);
  lives = scene.life.map(([what, min, max, where]) => ({ what, min, max, where, next: now + rnd(min, max) * .5 }));
  place();
}
// A scene from its name, or from a level's own description laid over the scene it says it is like.
function build(spec) {
  const base = SCENES[typeof spec === 'string' ? spec : spec && spec.like] || SCENES.forest, s = { ...base, ...(spec && typeof spec === 'object' ? spec : null) };
  s.theme = ready(typeof s.theme === 'string' ? THEMES[s.theme] || THEMES.forest : s.theme);
  return s;
}
function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (!document.hidden) for (const l of lives) if (now > l.next) { l.next = now + rnd(l.min, l.max); if (!l.where || (l.where === 'in') === (inside > .5)) LIFE[l.what]?.(); }
  // Badly hurt: the marshal's own heart, faster the nearer the end.
  if (vital < .34 && beat.on && now > heartAt) { heartAt = now + .5 + vital * 1.3; tone(60, .13, { gain: .3, slide: .7, to: amb }); tone(54, .12, { gain: .2, slide: .7, when: .17, to: amb }); }
  // The music follows the fight up quickly and comes down slowly, so it does not stop the moment the last one falls.
  beat.level += (beat.want - beat.level) * (beat.want > beat.level ? .07 : .012);
  music(now);
}
ready(THEMES.title);

const HITS = {
  stone: () => noise(.07, { freq: 2600, q: 3, gain: .12 }), metal: f => { tone(1700 + Math.random() * 900, .12, { type: 'triangle', gain: .09 * f }); noise(.03, { freq: 5000, gain: .08 * f }); },
  glass: f => { for (let k = 0; k < 4; k++) tone(2500 + Math.random() * 3500, .1, { gain: .05 * f, when: k * .03 }); noise(.15, { freq: 7000, q: 1, gain: .1 * f }); },
  wood: f => noise(.06, { freq: 700, q: 2, gain: .16 * f }), plastic: f => tone(420, .05, { type: 'square', gain: .05 * f, slide: .5 }),
  flesh: f => noise(.07, { freq: 380, q: 1.2, gain: .2 * f, slide: .5 }), dirt: f => noise(.05, { freq: 300, q: .8, gain: .12 * f }),
  shield: f => tone(900, .09, { type: 'sine', gain: .1 * f, slide: 1.6 })
};
return {
  start, get ready() { return !!ctx; },
  set volume(v) { volume = v; if (master) master.gain.value = v; }, get volume() { return volume; },
  // How loud the music is beside everything else: 0 none, 1 as written.
  set musicVolume(v) { musicVol = v; if (mus) mus.gain.value = v * MUSIC; }, get musicVolume() { return musicVol; },
  // The level's sound: a scene's name, or a level's own (see the top of this file).
  scene(spec) { scene = build(spec); inside = 0; bossOn = false; setScene(); },
  // on: a game is being played. level: how much of a fight it is, 0 to 1.
  music(on, level = 0) { beat.on = on; beat.want = on ? level : 0; },
  title(on) { titleOn = on; },                       // the title screen and the briefings have the game's own tune
  boss(on) { bossOn = on; },                         // the level's big fight has music of its own
  sting,
  inside(k) { if (k !== inside) { inside = k; place(); } },       // 1 under a roof, 0 in the open
  vital(k) { vital = k; },                           // how much health is left, 0 to 1
  // What comes out, for tests: the loudest sample and the average of the last moment.
  level() { if (!meter) return null; const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d); let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } return { peak, rms: Math.sqrt(sum / d.length) }; },
  get state() { return { scene: scene && Object.keys(SCENES).find(k => SCENES[k].air === scene.air), theme: playing && (playing === THEMES.title ? 'title' : playing === scene.theme.boss ? 'boss' : 'level'), level: beat.level, inside, boss: bossOn, vital, sting: lastSting, stings: stingCount, muffled: !!muffle && muffle.frequency.value < 10000, running: !!ctx && ctx.state === 'running', bar: beat.step >> 4 }; },
  shot(heavy) {
    const p = rnd(.94, 1.06) * (heavy ? .8 : 1);
    noise(.07, { freq: 2400 * p, q: .6, gain: .2, slide: .35 });                 // the crack
    tone(160 * p, .09, { type: 'square', gain: .11, slide: .35 });               // the body
    tone(95 * p, .14, { gain: heavy ? .3 : .2, slide: .45 });                    // the thump
    noise(.22, { freq: 900, type: 'lowpass', gain: .05, slide: .5 });            // what is left of it
  },
  // The plasma cutter: a short hot hiss over a falling hum, soft enough to hear eleven times a second.
  cutter(heavy) {
    const p = rnd(.95, 1.05) * (heavy ? .85 : 1);
    tone(620 * p, .1, { type: 'sawtooth', gain: .05, slide: .45 });
    tone(150 * p, .12, { gain: .15, slide: .6 });
    noise(.09, { freq: 3400 * p, q: .8, gain: .09, slide: .5 });
  },
  // The rescue ship's heavy gun, from where it is.
  heavyGun(far) { const k = near(far) * rnd(.85, 1), p = rnd(.94, 1.06); noise(.08, { freq: 1500 * p, q: .6, gain: .26 * k, slide: .3 }); tone(120 * p, .1, { type: 'square', gain: .12 * k, slide: .35 }); tone(62 * p, .18, { gain: .36 * k, slide: .45 }); },
  hit(what, far) { (HITS[what] || HITS.dirt)(near(far) * 1.2); },
  boom(size, far) {
    const k = near(far) * Math.min(1.4, size / 7);
    noise(1.1, { freq: 900, type: 'lowpass', gain: .9 * k, slide: .08 }); tone(70, .7, { gain: .7 * k, slide: .3 }); noise(.25, { freq: 3000, q: .5, gain: .25 * k });
    tone(42, 1.3, { gain: .45 * k, slide: .6 });                                 // through the ground
    for (let n = 0; n < 5; n++) noise(.06, { freq: rnd(500, 2200), q: 2, gain: .1 * k * rnd(.4, 1), when: .25 + n * rnd(.08, .16), pan: rnd(-.7, .7) });      // what it threw coming down
  },
  kill(far, big) { const k = near(far); tone(big ? 110 : 190, .1, { type: 'triangle', gain: .09 * k, slide: .5 }); noise(.04, { freq: 3200, q: 2, gain: .04 * k }); },
  vent() { noise(.5, { freq: 3800, q: .8, gain: .12, slide: .5 }); },
  hot() { tone(880, .08, { type: 'square', gain: .05 }); tone(660, .12, { type: 'square', gain: .05, when: .09 }); },
  hurt() { noise(.12, { freq: 500, q: .9, gain: .3, slide: .4 }); tone(90, .15, { gain: .3, slide: .6 }); },
  shieldDown() { tone(520, .35, { type: 'sawtooth', gain: .1, slide: .25 }); },
  shieldUp() { tone(300, .3, { gain: .08, slide: 2.4 }); },
  step(what) { what === 'metal' ? noise(.05, { freq: 900, q: 3, gain: .07 }) : what === 'wood' ? noise(.05, { freq: 500, q: 2, gain: .07 }) : noise(.06, { freq: 260, q: .9, gain: .06 }); },
  ui() { tone(700, .05, { type: 'triangle', gain: .07, to: amb }); },
  pickup() { tone(520, .09, { type: 'triangle', gain: .1, to: amb }); tone(780, .14, { type: 'triangle', gain: .1, when: .08, to: amb }); },
  alarm() { for (let k = 0; k < 4; k++) tone(520, .28, { type: 'square', gain: .05, slide: 1.5, when: k * .4 }); },
  wave() { tone(110, .9, { type: 'sawtooth', gain: .1, slide: .5 }); sting('wave'); },
  win() { sting('win'); },
  lose() { sting('lose'); },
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
  // A machine's sounds, for the sleepers of level four: about half as loud as a brute's. Kept low, because that level muffles all over 1100 Hz.
  clank(far) { const k = near(far); noise(.09, { freq: 750, q: 2, gain: .3 * k }); tone(185, .11, { type: 'square', gain: .1 * k, slide: .6 }); tone(70, .14, { gain: .2 * k, slide: .6 }); },
  servo(far) { const k = near(far); tone(170, .55, { type: 'sawtooth', gain: .17 * k, slide: 2.1 }); tone(85, .55, { type: 'square', gain: .07 * k, slide: 2.1 }); },
  // The lancer's beam hums for as long as one is burning. on: the nearest one's distance, or -1 for none.
  beam(far) {
    if (!ctx) return;
    if (far < 0) { if (beam) { beam.g.gain.setTargetAtTime(0, ctx.currentTime, .05); beam.o.stop(ctx.currentTime + .3); beam = null; } return; }
    if (!beam) beam = tone(95, 0, { type: 'sawtooth', gain: 0, hold: true });
    beam.g.gain.setTargetAtTime(.12 * near(far), ctx.currentTime, .05); beam.o.frequency.value = 95 + Math.random() * 6;
  }
};
})();
