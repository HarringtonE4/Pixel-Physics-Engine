// Level three: what stands about in the raiders' base. Each room has its own few kinds of thing, and crates, containers and
// barrels turn up everywhere. All of it can be hidden behind and all of it can be destroyed: wood burns, plastic goes at once,
// stone and metal take a blast, glass lets out whatever it held. This file is joined between places3.js and level3.js for the
// worker; the page never loads it.
// A piece is drawn in its own small space: x across, y up from the floor, z deep. b(x0, y0, z0, x1, y1, z1, material) fills a
// box of it; the material may be a rule (x, y, z) => material, and 0 leaves a cube empty. s is a number from 0 to 1 that is
// different for every piece put down, for the ones that vary.
const round3 = (a, b, ca, cb, r) => Math.hypot(a - ca, b - cb) < r;
const crate3 = (b, x, y, z, n = 4) => b(x, y, z, x + n - 1, y + n - 1, z + n - 1, (X, Y, Z) => ((X - x) % (n - 1) === 0) + ((Y - y) % (n - 1) === 0) + ((Z - z) % (n - 1) === 0) >= 2 ? DARK : WOOD);
const PROPS3 = {
  // ---- Everywhere ----
  crate: { w: 4, d: 4, f: (b, s) => crate3(b, 0, 0, 0, s > .6 ? 5 : 4) },
  crates: { w: 9, d: 5, f: (b, s) => { crate3(b, 0, 0, 0); crate3(b, 5, 0, 1); if (s > .35) crate3(b, 2, 4, 0); if (s > .8) crate3(b, 5, 4, 1); } },
  // A freight container: a metal box open at one end, big enough to stand in.
  container: { w: 16, d: 8, f: (b, s) => b(0, 0, 0, 15, 7, 7, (x, y, z) => !(y === 0 || y === 7 || z === 0 || z === 7 || x === 0) ? 0 : x % 4 === 0 ? DARK : y === 3 || y === 4 ? (s < .5 ? REDP : PLASTIC) : METAL) },
  // A red drum with a charge in it: fire or a blast sets it off.
  drum: { w: 3, d: 3, f: b => b(0, 0, 0, 2, 4, 2, (x, y, z) => x === 1 && z === 1 && y > 0 && y < 4 ? TNT : y === 2 ? DARK : REDP) },
  wbarrel: { w: 3, d: 3, f: b => b(0, 0, 0, 2, 3, 2, (x, y, z) => x === 1 && z === 1 && y > 0 ? (y < 3 ? WATER : 0) : PLASTIC) },
  // ---- The Lantern Hall: an old hall of columns, the raiders' market and muster ground ----
  stump: { w: 8, d: 8, f: (b, s) => { const h = 4 + Math.floor(s * 6); b(0, 0, 0, 7, h - 1, 7, (x, y, z) => round3(x, z, 3.5, 3.5, y === 0 ? 4.3 : y === h - 1 ? 2.4 + ((x * 3 + z) % 3) * .5 : 3.3) ? STONE : 0); } },
  fallen: { w: 20, d: 6, f: (b, s) => b(0, 0, 0, 19, 5, 5, (x, y, z) => x >= 9 + Math.floor(s * 3) && x <= 10 + Math.floor(s * 3) ? 0 : round3(y, z, 2.5, 2.5, x % 6 === 0 ? 3.3 : 2.9) ? STONE : 0) },
  statue: { w: 6, d: 6, f: (b, s) => { b(0, 0, 0, 5, 2, 5, STONE); b(1, 3, 1, 4, 9, 4, STONE); if (s > .35) { b(0, 8, 1, 5, 10, 4, STONE); b(2, 11, 2, 3, 13, 3, STONE); } } },
  stall: { w: 10, d: 8, f: (b, s) => { for (const x of [0, 9]) for (const z of [0, 7]) b(x, 0, z, x, 8, z, WOOD); b(0, 9, 0, 9, 9, 7, x => x % 4 < 2 ? REDP : PLASTIC); b(0, 0, 0, 9, 3, 1, WOOD); crate3(b, 3, 0, 3); } },
  barricade: { w: 12, d: 3, f: b => { b(0, 0, 1, 11, 5, 1, (x, y) => y === 3 && x % 4 === 2 ? 0 : x % 4 === 0 ? DARK : METAL); for (const x of [0, 6, 11]) b(x, 0, 0, x, 1, 2, DARK); } },
  // ---- The barracks terrace ----
  bunk: { w: 8, d: 4, f: b => { for (const x of [0, 7]) for (const z of [0, 3]) b(x, 0, z, x, 8, z, WOOD); for (const y of [1, 5]) { b(0, y, 0, 7, y, 3, WOOD); b(1, y + 1, 0, 6, y + 1, 3, PLASTIC); } } },
  lockers: { w: 10, d: 3, f: b => b(0, 0, 0, 9, 7, 2, (x, y, z) => z === 0 && x % 2 === 0 ? DARK : z === 0 && y === 4 ? REDP : METAL) },
  table: { w: 10, d: 9, f: b => { b(0, 3, 2, 9, 3, 6, WOOD); for (const x of [0, 9]) for (const z of [2, 6]) b(x, 0, z, x, 2, z, WOOD); for (const z of [0, 8]) { b(0, 1, z, 9, 1, z, WOOD); b(0, 0, z, 0, 0, z, WOOD); b(9, 0, z, 9, 0, z, WOOD); } } },
  rack: { w: 8, d: 2, f: b => { b(0, 0, 0, 7, 0, 1, DARK); b(0, 1, 0, 0, 6, 0, DARK); b(7, 1, 0, 7, 6, 0, DARK); b(0, 6, 0, 7, 6, 0, DARK); b(1, 2, 0, 6, 5, 0, (x, y) => x % 2 ? (y < 4 ? METAL : REDP) : 0); } },
  // ---- The Cistern: the base's water ----
  // A glass tank on legs: break the glass and the water comes out.
  tank: { w: 10, d: 10, f: b => { for (const x of [0, 8]) for (const z of [0, 8]) b(x, 0, z, x + 1, 2, z + 1, METAL); b(0, 3, 0, 9, 3, 9, METAL); b(0, 4, 0, 9, 10, 9, (x, y, z) => x === 0 || x === 9 || z === 0 || z === 9 ? (x % 9 === 0 && z % 9 === 0 ? DARK : GLASS) : y < 10 ? WATER : 0); b(0, 11, 0, 9, 11, 9, (x, y, z) => x === 4 || z === 4 ? DARK : METAL); } },
  pipe: { w: 20, d: 3, f: b => { for (const x of [1, 7, 13, 18]) b(x, 0, 0, x, 0, 2, DARK); b(0, 1, 0, 19, 3, 2, (x, y, z) => y === 2 && z === 1 && x > 0 && x < 19 ? WATER : x % 5 === 0 ? DARK : METAL); b(9, 4, 1, 10, 5, 1, REDP); } },
  pump: { w: 6, d: 6, f: b => { b(0, 0, 0, 5, 4, 5, (x, y, z) => (x + z) % 3 === 0 ? DARK : METAL); b(1, 5, 1, 4, 6, 4, DARK); b(2, 7, 2, 3, 7, 3, REDP); } },
  basin: { w: 14, d: 14, f: b => b(0, 0, 0, 13, 2, 13, (x, y, z) => x < 2 || x > 11 || z < 2 || z > 11 ? STONE : y < 2 ? WATER : 0) },
  // ---- The Engine Deep: the machine hall ----
  generator: { w: 10, d: 6, f: b => { b(0, 0, 0, 9, 6, 5, (x, y, z) => y >= 2 && y <= 4 && x >= 2 && x <= 7 && z < 2 ? (z ? CORE : GLASS) : x % 3 === 0 ? DARK : METAL); b(8, 7, 2, 9, 11, 3, DARK); } },
  // A tank of oil on legs: holed, it spills, and the spill burns.
  fueltank: { w: 12, d: 6, f: b => { for (const x of [1, 10]) b(x, 0, 1, x, 1, 4, DARK); b(0, 2, 0, 11, 7, 5, (x, y, z) => !round3(y, z, 4.5, 2.5, 3.2) ? 0 : x > 0 && x < 11 && round3(y, z, 4.5, 2.5, 2) ? OIL : x === 5 || x === 6 ? REDP : METAL); } },
  cable: { w: 6, d: 4, f: b => b(0, 0, 0, 5, 5, 3, (x, y, z) => round3(x, y, 2.5, 2.5, z === 0 || z === 3 ? 3.3 : 1.7) ? WOOD : 0) },
  // A gantry with a crate hung from it: shoot the chain and the crate comes down.
  gantry: { w: 4, d: 16, f: b => { for (const z of [0, 14]) b(1, 0, z, 2, 17, z + 1, DARK); b(1, 16, 0, 2, 17, 15, (x, y, z) => z % 4 === 0 ? METAL : DARK); b(1, 11, 7, 1, 15, 7, METAL); crate3(b, 0, 7, 6); } },
  // A glass-sided hopper of sand: break the glass and it makes a heap to stand behind.
  hopper: { w: 8, d: 8, f: b => { for (const x of [0, 6]) for (const z of [0, 6]) b(x, 0, z, x + 1, 3, z + 1, METAL); b(0, 4, 0, 7, 4, 7, METAL); b(0, 5, 0, 7, 11, 7, (x, y, z) => x === 0 || x === 7 || z === 0 || z === 7 ? (x % 7 === 0 && z % 7 === 0 ? DARK : GLASS) : y < 11 ? SAND : 0); } },
  // ---- The control room ----
  console: { w: 8, d: 3, f: b => { b(0, 0, 0, 7, 3, 2, (x, y) => y === 3 ? DARK : METAL); b(0, 4, 2, 7, 6, 2, (x, y) => (x + y) % 3 === 0 ? CORE : GLASS); } },
  server: { w: 3, d: 6, f: b => b(0, 0, 0, 2, 8, 5, (x, y, z) => x === 0 && y % 2 === 1 && z % 2 === 1 ? CORE : DARK) },
  maptable: { w: 8, d: 8, f: b => { b(1, 0, 1, 6, 2, 6, PLASTIC); b(0, 3, 0, 7, 3, 7, GLASS); } },
  // ---- The salvage vault ----
  shelf: { w: 12, d: 4, f: (b, s) => { for (const x of [0, 11]) for (const z of [0, 3]) b(x, 0, z, x, 9, z, METAL); for (const y of [3, 6, 9]) { b(0, y, 0, 11, y, 3, METAL); b(1, y + 1, 1, 10, y + 2, 2, (x, Y) => { const h = (x * 7 + y * 3 + Math.floor(s * 9)) % 5; return h === 0 || (Y > y + 1 && h < 3) ? 0 : [PLASTIC, HULL, REDP, DARK, METAL][h]; }); } } },
  engine: { w: 10, d: 6, f: b => b(0, 0, 0, 9, 5, 5, (x, y, z) => !round3(y, z, 2.5, 2.5, 3.1) ? 0 : x < 2 ? (round3(y, z, 2.5, 2.5, 1.6) ? 0 : DARK) : x % 3 === 0 ? METAL : HULL) },
  // ---- The dunes ----
  plate: { w: 10, d: 2, f: b => b(0, 0, 0, 9, 8, 1, (x, y) => y > 5 + (x * 7 + 3) % 4 ? 0 : x % 5 === 0 ? DARK : HULL) },
  ribs: { w: 14, d: 11, f: b => { for (const z of [0, 4, 8]) b(0, 0, z, 13, 8, z + 1, (x, y) => { const r = Math.hypot(x - 6.5, y); return r > 5.6 && r < 7.2 ? BONE : 0; }); } },
  fence: { w: 14, d: 1, f: b => b(0, 0, 0, 13, 6, 0, (x, y) => x % 4 === 1 || y === 3 || y === 5 ? WOOD : 0) }
};

// Where nothing may be put down: the ways through, the levers, and where somebody is posted or something lies (mission3.js).
// Each is x, z and how far round it to keep clear, by deck: up (the upper deck and the gallery), low (the lower deck), out (the dunes).
const CLEAR3 = {
  up: [[148, 128, 22], [480, 128, 30], [552, 128, 22], [438, 128, 12], [352, 86, 9], [240, 150, 9], [404, 170, 9], [240, 128, 9], [420, 170, 9], [340, 71, 9], [990, 128, 10], [972, 128, 10], [646, 66, 12],
    [430, 108, 6], [424, 150, 6], [400, 128, 6], [292, 128, 7], [300, 100, 6], [282, 160, 6], [172, 118, 6], [178, 142, 6], [800, 50, 6], [900, 52, 6], [948, 128, 7], [976, 114, 6], [976, 142, 6], [452, 92, 5], [202, 162, 5], [196, 100, 5], [980, 110, 5], [986, 146, 5], [340, 52, 5], [318, 56, 5], [362, 56, 5], [306, 48, 6], [332, 50, 4]],
  low: [[148, 128, 22], [120, 128, 34], [446, 124, 14], [640, 128, 9], [840, 100, 9], [660, 128, 10], [860, 90, 10], [600, 66, 14], [736, 128, 14], [147, 47, 8], [944, 206, 8], [436, 112, 10], [618, 128, 12], [80, 128, 10], [52, 128, 8], [36, 128, 9],
    [200, 110, 6], [232, 150, 6], [330, 128, 6], [384, 128, 7], [400, 152, 6], [700, 128, 10], [642, 108, 6], [652, 150, 6], [724, 96, 7], [160, 152, 5], [432, 142, 5], [436, 104, 5], [612, 150, 5], [700, 62, 5], [60, 128, 5], [30, 110, 5], [62, 110, 6], [62, 146, 6], [44, 128, 6], [684, 100, 9], [684, 156, 9], [700, 84, 10], [700, 172, 10], [330, 46, 11], [330, 209, 11], [236, 46, 11]],
  out: [[252, 118, 6], [246, 112, 6], [422, 122, 6], [416, 116, 6], [340, 138, 5], [722, 128, 12], [318, 162, 7], [600, 150, 7], [205, 140, 5], [300, 112, 5], [384, 146, 5], [610, 108, 5], [500, 150, 5]]
};
// The lanes that stay open on each deck: x from, to, z from, to.
const LANES3 = { up: [[136, 560, 124, 132]], low: [[136, 600, 124, 132], [600, 746, 124, 132]], out: [] };

const put3 = [];                                               // what has been put down so far: x0, z0, x1, z1, and the height it stands at
// Puts one piece down with its low corner at x, z and its foot at y. turned: its x and z changed over.
function prop3(kind, x, y, z, turned, s) {
  const b = (x0, y0, z0, x1, y1, z1, t) => {
    for (let dy = y0; dy <= y1; dy++) for (let dz = z0; dz <= z1; dz++) for (let dx = x0; dx <= x1; dx++) {
      const m = typeof t === 'function' ? t(dx, dy, dz) : t;
      if (m) put(at(x + (turned ? dz : dx), y + dy, z + (turned ? dx : dz)), m);
    }
  };
  PROPS3[kind].f(b, s);
}
// Scatters n pieces of the kinds named over the floor at height y inside x0..x1, z0..z1. A kind named twice turns up twice as often.
// deck: which list of clear places applies. On the dunes (out) a piece stands at the sand's surface on a foot of rock under the sand.
function scatter3(kinds, n, x0, x1, z0, z1, y, deck, seed) {
  const clear = CLEAR3[deck], lanes = LANES3[deck], out = deck === 'out';
  let done = 0;
  for (let k = 0; done < n && k < n * 40; k++) {
    const kind = kinds[Math.floor(hash3(k, seed, 1) * kinds.length)], P = PROPS3[kind], turned = hash3(k, seed, 2) > .5, w = turned ? P.d : P.w, d = turned ? P.w : P.d;
    const x = x0 + 2 + Math.floor(hash3(k, seed, 3) * (x1 - x0 - w - 3)), z = z0 + 2 + Math.floor(hash3(k, seed, 4) * (z1 - z0 - d - 3));
    if (x < x0 || z < z0 || x + w > x1 + 1 || z + d > z1 + 1) continue;
    const mx = x + w / 2, mz = z + d / 2, far = Math.max(w, d) / 2;
    if (clear.some(c => Math.hypot(c[0] - mx, c[1] - mz) < c[2] + far)) continue;
    if (lanes.some(l => x + w > l[0] && x <= l[1] && z + d > l[2] && z <= l[3])) continue;
    let Y = y;
    if (out) { Y = 999; for (const [a, c] of [[x, z], [x + w - 1, z], [x, z + d - 1], [x + w - 1, z + d - 1]]) Y = Math.min(Y, duneTop3(a, c)); Y -= 1; }
    if (put3.some(p => Math.abs(p[4] - Y) < 30 && x + w + 3 > p[0] && x - 3 <= p[2] && z + d + 3 > p[1] && z - 3 <= p[3])) continue;
    // The whole foot must be on rock with air over it (on the dunes: nothing but air, or sand to come, where it will stand).
    let ok = true;
    for (let c = z - 1; c <= z + d && ok; c++) for (let a = x - 1; a <= x + w && ok; a++) {
      if (typeAt(at(a, Y, c)) !== EMPTY || typeAt(at(a, Y + 6, c)) !== EMPTY) ok = false;
      else if (out ? typeAt(at(a, Y - 1, c)) !== EMPTY : typeAt(at(a, Y - 1, c)) !== WALL) ok = false;
    }
    if (!ok) continue;
    if (out) rock3(x, B3.sand, z, x + w - 1, Y - 1, z + d - 1);
    prop3(kind, x, Y, z, turned, hash3(k, seed, 5));
    put3.push([x, z, x + w - 1, z + d - 1, Y]);
    done++;
  }
  return done;
}
// Everything that stands about, room by room.
function props3() {
  put3.length = 0;
  const H = R3.hall, C = R3.cistern, D = R3.deep, V = R3.vault, K = R3.control, S = R3.shaft, T = TERRACE3, g = GALLERY3;
  const n = [];
  n.push(scatter3(['stump', 'stump', 'fallen', 'statue', 'statue', 'stall', 'stall', 'barricade', 'barricade', 'crates', 'crates', 'crate', 'container', 'drum', 'wbarrel'], 54, H.x0, H.x1, H.z0, H.z1, B3.up, 'up', 11));
  n.push(scatter3(['bunk', 'bunk', 'bunk', 'lockers', 'table', 'rack', 'crate'], 11, T.x0, T.x1, H.z0, T.z1, T.top, 'up', 12));
  n.push(scatter3(['tank', 'tank', 'pipe', 'pipe', 'pump', 'basin', 'crates', 'crates', 'crate', 'container', 'drum', 'wbarrel', 'wbarrel'], 50, C.x0, C.x1, C.z0, C.z1, B3.low, 'low', 13));
  n.push(scatter3(['generator', 'generator', 'fueltank', 'fueltank', 'cable', 'cable', 'gantry', 'hopper', 'hopper', 'crates', 'crate', 'container', 'drum'], 50, D.x0, D.x1, D.z0 + g, D.z1 - g, B3.low, 'low', 14));
  n.push(scatter3(['crate', 'crates', 'drum', 'barricade', 'cable'], 9, D.x0, D.x1, D.z0, D.z0 + g - 1, B3.low, 'low', 15) + scatter3(['crate', 'crates', 'drum', 'barricade', 'cable'], 9, D.x0, D.x1, D.z1 - g + 1, D.z1, B3.low, 'low', 16));
  n.push(scatter3(['crate', 'crates', 'barricade', 'drum', 'lockers'], 22, D.x0, D.x1, D.z0, D.z1, B3.up, 'up', 17));
  n.push(scatter3(['console', 'console', 'console', 'server', 'server', 'maptable', 'crate'], 9, K.x0, K.x1, K.z0, K.z1, B3.up, 'up', 18));
  n.push(scatter3(['shelf', 'shelf', 'engine', 'crate'], 6, V.x0, V.x1, V.z0, V.z1, B3.low, 'low', 19));
  n.push(scatter3(['crate', 'crates', 'drum'], 4, S.x0, S.x1, S.z0, S.z1, B3.low, 'low', 20));
  return n;
}
// The same on the dunes, before the sand is laid: wreckage, bones, windbreaks and what the raiders have left lying.
function propsOut3() {
  const c = CLEAR3.out;
  if (!c.shade) { c.shade = true; for (const [x, z] of SHADE3) c.push([x, z, 14]); for (const l of LEAKS3) c.push([l.x, l.z, 16]); c.push([LEVEL3.skylight[0], LEVEL3.skylight[2], 26], [LEVEL3.tower[0], LEVEL3.tower[2], 48], [BIN3.chute[0], BIN3.chute[1], 30]); }
  return scatter3(['plate', 'plate', 'ribs', 'fence', 'fence', 'crates', 'crate', 'container', 'drum'], 34, 140, 985, 46, 210, 0, 'out', 21);
}
