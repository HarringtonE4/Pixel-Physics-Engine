// The light in the air: how much of the open sky each place can see, and the coloured light thrown by whatever glows or lies in the sun.
// It is worked out in boxes four cubes wide, for 256 cubes round the player, and passes from box to box through the gaps between cubes:
// so walls stop it, it bends round corners, and a lamp that is shot out takes its light with it.
// This one file is both halves. On the page it is `Lights`, which hands over the blocks that changed and passes the answer on to be
// drawn. In its own worker it does the sums, so that the game never waits for them; the light follows the map a moment later.
const LightSums = (() => {
// What glows: colour, and how strongly. By number of material, as in MATS in game.js.
const GLOWS = { 10: [1, .36, .06, 1], 11: [.45, 1, .1, .22], 12: [1, .25, .05, .7], 13: [1, .55, .15, .9], 16: [1, .5, .1, .9], 18: [1, .4, .3, .7], 26: [.25, .85, 1, .8], 33: [.25, .9, 1, .2], 34: [.9, .9, .2, .32], 38: [.5, 1, .2, .12] };
const LANTERN = [1, .62, .25, 1.2];                            // the desert's cores are lanterns
const NX = 64, NZ = 64, FULL = 30, SHUT = 60, SWEEPS = 6, PUSH = 1.7;                  // FULL: cubes of 64 from which a box counts as wall. SHUT: no light goes in at all
const S = (v => { const l = Math.hypot(...v); return v.map(a => a / l); })([.42, .7, .58]);      // where the sun is, as in render.js

return function (W, H, D, pal, space) {
  const CX = W >> 2, CY = H >> 2, CZ = D >> 2, CL = CX * CZ, NY = CY, n = NX * NZ * NY, layer = NX * NZ, step = [1, layer, NX];
  const desert = space < -.5 && space > -1.5, sun = space < -1.5 ? [1.3, 1.27, 1.2] : desert ? [1.4, 1.22, .95] : [1.05, .88, .66];
  const mat = new Uint8Array(W * H * D), wall = new Uint8Array(256), glows = new Array(256).fill(null);
  for (let m = 1; m < 40; m++) { glows[m] = m === 26 && desert ? LANTERN : GLOWS[m] || null; wall[m] = pal[m * 4 + 3] === 0 && m !== 10 && m !== 26 ? 1 : 0; }
  // Of every box of the map: cubes in it, how many of its 16 lanes are open along x, y and z, its colour, and its glow (0 to 12, kept as 0 to 255).
  const fill = new Uint8Array(CL * CY), open = new Uint8Array(CL * CY * 3).fill(16), tint = new Uint8Array(CL * CY * 3), glow = new Uint8Array(CL * CY * 3);
  const T = new Float32Array(n * 3), E = new Float32Array(n * 4), L = new Float32Array(n * 4), F = new Uint8Array(n), lanes = new Uint8Array(48), tally = new Uint8Array(40), v = [0, 0, 0, 0];
  let ox = 0, oz = 0, stale = false;
  // Sums up one box again. True when it has changed enough to be seen.
  function box(cx, cy, cz) {
    const i = cx + cz * CX + cy * CL; lanes.fill(0); tally.fill(0);
    let s = 0, r = 0, g = 0, b = 0, lit = false;
    for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) {
      let k = cx * 4 + (cz * 4 + z) * W + (cy * 4 + y) * W * D;
      for (let x = 0; x < 4; x++, k++) {
        const m = mat[k]; if (!m) continue;
        if (glows[m]) { tally[m]++; lit = true; }
        if (wall[m]) { s++; r += pal[m * 4]; g += pal[m * 4 + 1]; b += pal[m * 4 + 2]; lanes[y * 4 + z] = lanes[16 + x * 4 + z] = lanes[32 + y * 4 + x] = 1; }
      }
    }
    let er = 0, eg = 0, eb = 0;
    if (lit) for (const m in GLOWS) if (tally[m]) { const q = glows[m], k = q[3] * tally[m] ** .7 * 9; er += q[0] * k; eg += q[1] * k; eb += q[2] * k; }
    const most = Math.max(er, eg, eb, 255) / 255; er = er / most | 0; eg = eg / most | 0; eb = eb / most | 0;
    let seen = Math.abs(s - fill[i]) > 3 || Math.abs(er - glow[i * 3]) + Math.abs(eg - glow[i * 3 + 1]) + Math.abs(eb - glow[i * 3 + 2]) > 9;
    fill[i] = s; glow[i * 3] = er; glow[i * 3 + 1] = eg; glow[i * 3 + 2] = eb;
    for (let a = 0; a < 3; a++) { let c = 0; for (let q = 0; q < 16; q++) c += lanes[a * 16 + q]; c = 16 - c; if (Math.abs(c - open[i * 3 + a]) > 2) seen = true; open[i * 3 + a] = c; }
    if (s) { tint[i * 3] = r / s * 255; tint[i * 3 + 1] = g / s * 255; tint[i * 3 + 2] = b / s * 255; }
    return seen;
  }
  // The blocks of 16 cubes that changed, two bytes a cube, as the map's own worker sends them.
  function take(list, blocks) {
    const BW = W >> 4, BD = D >> 4; let o = 0;
    for (const k of list) {
      const bx = k % BW, bz = (k / BW | 0) % BD, by = k / (BW * BD) | 0;
      for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) { let to = bx * 16 + (bz * 16 + z) * W + (by * 16 + y) * W * D; for (let x = 0; x < 16; x++, o += 2) mat[to++] = blocks[o]; }
      const near = bx * 16 + 16 > ox && bx * 16 < ox + 256 && bz * 16 + 16 > oz && bz * 16 < oz + 256;
      for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) for (let x = 0; x < 4; x++) if (box(bx * 4 + x, by * 4 + y, bz * 4 + z) && near) stale = true;
    }
  }
  // Round which place to work. Moves in steps, and only once the player has gone some way from the middle.
  function go(x, z) {
    const nx = Math.max(0, Math.min(W - 256, Math.round((x - 128) / 16) * 16)), nz = Math.max(0, Math.min(D - 256, Math.round((z - 128) / 16) * 16));
    if (Math.abs(nx - ox) < 32 && Math.abs(nz - oz) < 32 && go.been) return;
    if (nx !== ox || nz !== oz || !go.been) stale = true;
    ox = nx; oz = nz; go.been = true;
  }
  // Is this place in the sun? Passes over empty boxes whole.
  function sunny(x, y, z) {
    for (let k = 0; k < 160; k++) {
      if (y >= H - 1 || x >= W - 1 || z >= D - 1) return true;
      if (fill[(x >> 2) + (z >> 2) * CX + (y >> 2) * CL] === 0) { const t = Math.min((((x >> 2) + 1) * 4 - x) / S[0], (((y >> 2) + 1) * 4 - y) / S[1], (((z >> 2) + 1) * 4 - z) / S[2]) + .02; x += S[0] * t; y += S[1] * t; z += S[2] * t; continue; }
      if (wall[mat[(x | 0) + (z | 0) * W + (y | 0) * W * D]]) return false;
      x += S[0]; y += S[1]; z += S[2];
    }
    return true;
  }
  function work() {
    stale = false; E.fill(0); L.fill(0);
    const X0 = ox >> 2, Z0 = oz >> 2;
    for (let y = 0, i = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++, i++) {
      const c = X0 + x + (Z0 + z) * CX + y * CL; F[i] = fill[c];
      for (let a = 0; a < 3; a++) { T[i * 3 + a] = open[c * 3 + a] / 16; E[i * 4 + a] = glow[c * 3 + a] * (12 / 255); }
    }
    // Sunlit ground throws its own colour back.
    for (let i = 0; i < n; i++) {
      if (F[i] > 52) continue;
      const j = F[i] > 3 ? i : i >= layer && F[i - layer] > 15 ? i - layer : -1; if (j < 0) continue;
      const x = i % NX, z = (i / NX | 0) % NZ, y = i / layer | 0;
      if (!sunny(ox + x * 4 + 2, y * 4 + 3.9, oz + z * 4 + 2)) continue;
      const c = X0 + x + (Z0 + z) * CX + (j / layer | 0) * CL;
      for (let a = 0; a < 3; a++) E[i * 4 + a] += tint[c * 3 + a] / 255 * sun[a] * .05;
    }
    // Open sky, straight down.
    for (let c = 0; c < layer; c++) { let s = 1; for (let y = NY - 1; y >= 0; y--) { const i = c + y * layer; s *= T[i * 3 + 1]; if (s < .05) break; E[i * 4 + 3] = L[i * 4 + 3] = s; } }
    // A few sweeps, each the other way from the last, carry the light across. Each goes further than it is asked to (PUSH), which gets there sooner.
    for (let pass = 0; pass < SWEEPS; pass++) {
      const on = !(pass & 1);
      for (let q = 0; q < n; q++) {
        const i = on ? q : n - 1 - q; if (F[i] > SHUT) continue;
        const x = i % NX, z = (i / NX | 0) % NZ, y = i / layer | 0, i4 = i * 4;
        let r = 0, g = 0, b = 0, s = 0, back = 0;
        for (let a = 0; a < 3; a++) {
          const at = a === 0 ? x : a === 1 ? y : z, top = a === 1 ? NY : NX, half = T[i * 3 + a] * .5 + .5;
          for (let d = -1; d < 2; d += 2) {
            const e = at + d; if (e < 0 || e >= top) { if (a === 1 && d > 0) s++; continue; }
            const j = i + step[a] * d, t = F[j] > SHUT ? 0 : half * T[j * 3 + a], j4 = j * 4;
            r += L[j4] * t; g += L[j4 + 1] * t; b += L[j4 + 2] * t; s += L[j4 + 3] * t; back += 1 - t;
          }
        }
        back *= .55;
        const lr = L[i4], lg = L[i4 + 1], lb = L[i4 + 2], ls = L[i4 + 3];
        r = lr + PUSH * (E[i4] + (r + lr * back) * .1642 - lr); g = lg + PUSH * (E[i4 + 1] + (g + lg * back) * .1642 - lg); b = lb + PUSH * (E[i4 + 2] + (b + lb * back) * .1642 - lb);
        L[i4] = r > 0 ? r : 0; L[i4 + 1] = g > 0 ? g : 0; L[i4 + 2] = b > 0 ? b : 0;
        L[i4 + 3] = Math.min(1, Math.max(E[i4 + 3], ls + PUSH * ((s + ls * back * .9) * .165 - ls)));
      }
    }
    // A box of wall takes the light beside it, so that a wall's face isn't darkened by the inside of the wall.
    const out = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 4; c++) v[c] = L[i * 4 + c];
      if (F[i] > FULL) {
        const x = i % NX, z = (i / NX | 0) % NZ, y = i / layer | 0; let w = 0; v[0] = v[1] = v[2] = v[3] = 0;
        for (let a = 0; a < 3; a++) for (let d = -1; d < 2; d += 2) { const e = (a === 0 ? x : a === 1 ? y : z) + d; if (e < 0 || e >= (a === 1 ? NY : NX)) continue; const j = i + step[a] * d; if (F[j] > FULL) continue; w++; for (let c = 0; c < 4; c++) v[c] += L[j * 4 + c]; }
        if (w) for (let c = 0; c < 4; c++) v[c] /= w;
      }
      for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.min(255, Math.sqrt(v[c] / 4) * 255);
      out[i * 4 + 3] = Math.min(255, v[3] * 255);
    }
    return { out, ox, oz };
  }
  return { take, go, work, get stale() { return stale; }, NX, NY, NZ };
};
})();

if (typeof document === 'undefined' && typeof module === 'undefined') {       // in the worker
  let sums = null, ready = 0, timer = 0, idle = false;
  const REST = 140;                                            // ms between one answer and the next sum, so that a big fire leaves the processor some air
  const look = () => {
    timer = 0;
    if (idle || !sums || !sums.stale || !sums.go.been) return;
    const t = performance.now(), a = sums.work(); ready = performance.now() + REST;
    postMessage({ ...a, ms: performance.now() - t }, [a.out.buffer]);
  };
  onmessage = ({ data: m }) => {
    if (m.start) sums = LightSums(...m.start);
    if (m.list) sums.take(m.list, m.blocks);
    if ('idle' in m) idle = m.idle;                              // switched off in Settings: keep up with the map, but do no sums
    if (m.at) sums.go(m.at[0], m.at[1]);
    if (!timer) timer = setTimeout(look, Math.max(0, ready - performance.now()));
  };
} else if (typeof module !== 'undefined') module.exports = LightSums;

// The page's half. If the worker can't start, the map is drawn with the plain light it had before.
const Lights = typeof document === 'undefined' ? null : (() => {
  let code = null, w = null, on = true, ms = 0, at = null, held = [];
  const stop = () => { if (w) w.terminate(); w = null; at = null; held = []; Render.noLight(); };
  return {
    get ms() { return ms; }, stop,
    // A new map is about to come: begin again with nothing.
    start(pal, space) {
      stop();
      const mine = held = [];                                  // what comes before the worker is there waits here
      code = code || fetch('light.js').then(r => { if (!r.ok) throw new Error('light.js did not load'); return r.text(); }).then(t => URL.createObjectURL(new Blob([t], { type: 'text/javascript' })));
      code.then(url => {
        if (held !== mine) return;
        w = new Worker(url); const me = w;
        w.onerror = e => { console.warn('The room light stopped: ' + e.message); if (me === w) stop(); };
        w.onmessage = ({ data: m }) => { if (me === w) { ms = m.ms; Render.light(m.out, m.ox, m.oz); } };
        w.postMessage({ start: [MAPW, MAPH, MAPD, pal, space], idle: !on });
        for (const m of mine) w.postMessage(m, [m.blocks.buffer]);
        held = null;
      }).catch(e => { console.warn('No room light: ' + e.message); code = null; held = null; });
    },
    // The blocks that changed. Their memory goes to the worker: the page must be done with them.
    take(list, blocks) { if (!list.length) return; const m = { list, blocks }; if (w) w.postMessage(m, [blocks.buffer]); else if (held) held.push(m); },
    set on(v) { on = v; if (w) w.postMessage({ idle: !v }); },
    near(eye) { if (w && (!at || Math.hypot(eye[0] - at[0], eye[2] - at[1]) > 12)) w.postMessage({ at: at = [eye[0], eye[2]] }); }
  };
})();
