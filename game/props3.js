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
  fence: { w: 14, d: 1, f: b => b(0, 0, 0, 13, 6, 0, (x, y) => x % 4 === 1 || y === 3 || y === 5 ? WOOD : 0) },
  // ---- What the builders left ----
  urn: { w: 4, d: 4, f: (b, s) => b(0, 0, 0, 3, 4 + (s > .5 ? 1 : 0), 3, (x, y, z) => { const edge = (x === 0 || x === 3) + (z === 0 || z === 3), top = 4 + (s > .5 ? 1 : 0); return edge === 2 ? 0 : edge === 0 ? (y === 0 ? STONE : y < top ? SAND : 0) : (y === 0 || y === top) && edge === 1 && s < .2 ? 0 : STONE; }) },
  sarcophagus: { w: 12, d: 6, f: b => { b(0, 0, 0, 11, 3, 5, (x, y, z) => x > 0 && x < 11 && z > 0 && z < 5 && y > 0 ? (y === 1 && z > 1 && z < 4 && x % 3 ? BONE : 0) : STONE); b(0, 4, 0, 11, 4, 5, STONE); b(2, 5, 1, 9, 5, 4, STONE); } },
  brazier: { w: 4, d: 4, f: b => { b(1, 0, 1, 2, 4, 2, STONE); b(0, 5, 0, 3, 5, 3, STONE); b(0, 6, 0, 3, 6, 3, (x, y, z) => x > 0 && x < 3 && z > 0 && z < 3 ? CORE : STONE); } },
  slab: { w: 14, d: 10, f: (b, s) => { b(0, 0, 0, 13, 2, 9, STONE); b(1, 3, 1, 12, 5 + Math.floor(s * 3), 8, (x, y, z) => (x * 5 + z * 3 + y) % 11 === 0 ? 0 : STONE); } }
};

// ---- The big pieces ----
// What lies across the rooms (BARS3 in places3.js). Each is too high to jump and reaches from a wall most of the way across the
// room, so the way through a room bends round the end of one and back round the end of the next.
function bar3([kind, x0, z0, x1, z1, deck]) {
  const y = deck === 'low' ? B3.low : B3.up, alongX = x1 - x0 > z1 - z0;
  if (kind === 'column') {                                     // a fallen column: drums of stone lying end to end
    const w = (alongX ? z1 - z0 : x1 - x0) + 1, r = w / 2, n = alongX ? x1 - x0 : z1 - z0;
    for (let k = 0; k <= n; k++) {
      const rr = k % 12 === 11 ? r - 1 : k % 12 === 0 || k % 12 === 10 ? r + .4 : r;      // a groove where two drums meet
      for (let dy = 0; dy < w; dy++) for (let dc = 0; dc < w; dc++) if (Math.hypot(dy + .5 - r, dc + .5 - r) <= rr) put(at(alongX ? x0 + k : x0 + dc, y + dy, alongX ? z0 + dc : z0 + k), STONE);
    }
  } else if (kind === 'rubble') {                              // a fall of the roof: rock, steep sided, with the hole it left overhead
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, hx = (x1 - x0) / 2 + 1, hz = (z1 - z0) / 2 + 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const e = alongX ? Math.abs(z - mz) / hz : Math.abs(x - mx) / hx;      // 0 on the ridge, 1 at the foot
      const h = Math.max(8, Math.min(16, Math.round((e < .7 ? 14 : 14 - (e - .7) * 12) * (.82 + .3 * hash3(x >> 1, z >> 1, 51)) + 2 * hash3(x, z, 52) - 1)));
      rock3(x, y, z, x, y + h - 1, z);
      if (deck === 'up' && e < .6 && hash3(x >> 1, z >> 1, 53) > .35) air3(x, B3.roof, z, x, B3.roof + (hash3(x >> 2, z >> 2, 54) > .5 ? 1 : 0), z);
    }
  } else if (kind === 'tomb') {                                // a long tomb of stone, with the dead in it
    fill3(x0, y, z0, x1, y + 7, z1, (x, Y, z) => {
      const a = alongX ? z - z0 : x - x0, w = alongX ? z1 - z0 : x1 - x0, k = alongX ? x - x0 : z - z0, n = alongX ? x1 - x0 : z1 - z0;
      if (a < 1 || a > w - 1) return Y < y + 2 ? STONE : EMPTY;                                  // a step along each side
      if (a > 2 && a < w - 2 && k > 1 && k < n - 1 && k % 16 > 1 && Y > y + 1) return Y === y + 2 && a > 3 && a < w - 3 && k % 16 > 3 && k % 16 < 14 && (k + a) % 3 ? BONE : EMPTY;      // the chambers
      return STONE;
    });
    fill3(x0, y + 8, z0, x1, y + 9, z1, (x, Y, z) => { const a = alongX ? z - z0 : x - x0, w = alongX ? z1 - z0 : x1 - x0; return Y === y + 9 && (a < 2 || a > w - 2) ? EMPTY : STONE; });
  } else if (kind === 'tank') {                                // a settling tank: stone walls with water in them, and steps out at both ends of each basin
    const n = alongX ? x1 - x0 : z1 - z0;
    fill3(x0, y, z0, x1, y + 8, z1, (x, Y, z) => {
      const k = alongX ? x - x0 : z - z0, m = k % 32;
      if (x < x0 + 2 || x > x1 - 2 || z < z0 + 2 || z > z1 - 2 || m < 2) return STONE;
      const end = Math.min(m - 2, 31 - m, n - 2 - k);          // how far along the basin from its nearer end wall
      const step = end < 2 ? 6 : end < 4 ? 3 : 0;              // two steps, each three high: the rim is three above the upper one
      return Y < y + step ? STONE : Y < y + 7 ? WATER : EMPTY;
    });
  } else if (kind === 'bins') {                                // a row of grain bins, full of what the grain has turned to
    fill3(x0, y, z0, x1, y + 11, z1, (x, Y, z) => {
      const k = alongX ? x - x0 : z - z0, n = alongX ? x1 - x0 : z1 - z0;
      return x < x0 + 2 || x > x1 - 2 || z < z0 + 2 || z > z1 - 2 || k % 16 < 2 || k > n - 2 ? (Y > y + 10 && (x + z) % 4 < 2 ? EMPTY : STONE) : Y < y + 9 ? SAND : EMPTY;
    });
  } else if (kind === 'wall') fill3(x0, y, z0, x1, y + 13, z1, (x, Y, z) => Y > y + 11 && ((alongX ? x : z) >> 1) % 3 === 0 ? EMPTY : STONE);
  put3.push([x0, z0, x1, z1, y]);
}
// One of the kings: a seated figure of stone on a plinth, eight cubes square and eighteen high.
function king3(x, z) {
  const y = B3.up;
  fill3(x, y, z, x + 7, y + 2, z + 7, STONE); fill3(x + 1, y + 3, z + 1, x + 6, y + 10, z + 6, STONE); fill3(x, y + 9, z + 2, x + 7, y + 11, z + 5, STONE);
  fill3(x + 2, y + 12, z + 2, x + 5, y + 15, z + 5, STONE); fill3(x + 1, y + 16, z + 1, x + 6, y + 16, z + 6, STONE); fill3(x + 3, y + 17, z + 3, x + 4, y + 17, z + 4, STONE);
  put3.push([x, z, x + 7, z + 7, y]);
}
// The cells: the wall along the passage, the wall between the two rows, and the walls between cells, with their doorways.
function cells3() {
  const R = R3.cells, C = CELLS3, y0 = B3.up, y1 = B3.roof - 1, top = y0 + 12;
  const open = (v, list) => list.some(d => v >= d && v < d + C.door);
  fill3(R.x0, y0, C.wall, R.x1, y1, C.wall + 2, (x, y) => y <= top && open(x, C.front) ? EMPTY : STONE);
  fill3(R.x0, y0, C.mid, R.x1, y1, C.mid + 2, (x, y) => y <= top && open(x, C.back) ? EMPTY : STONE);
  for (const x of C.split) fill3(x, y0, C.wall + 3, x + 2, y1, R.z1, (X, y, z) => (z >= C.mid && z <= C.mid + 2) || (y <= top && open(z, [C.side, C.sideBack])) ? (z >= C.mid && z <= C.mid + 2 ? STONE : EMPTY) : STONE);
}
// The scales of the Weighing Hall: a post, a beam, and two pans on chains. One pan still has its load.
function scales3(x, z) {
  const y = B3.low;
  fill3(x - 2, y, z - 2, x + 3, y + 1, z + 3, STONE); fill3(x, y + 2, z, x + 1, y + 13, z + 1, STONE);
  fill3(x, y + 14, z - 14, x + 1, y + 15, z + 15, DARK);
  for (const c of [z - 13, z + 13]) {
    fill3(x - 4, y + 14, c, x + 5, y + 14, c + 1, DARK);
    for (const a of [x - 4, x + 5]) fill3(a, y + 6, c, a, y + 13, c, DARK);
    fill3(x - 5, y + 5, c - 4, x + 6, y + 5, c + 5, STONE);
  }
  fill3(x - 3, y + 6, z - 16, x + 4, y + 8, z - 10, (a, b, c) => Math.abs(a - x - .5) + Math.abs(c - z + 13) + (b - y - 6) * 2 < 7 && !((a === x - 4 || a === x + 5) && c === z - 13) ? SAND : EMPTY);
  put3.push([x - 5, z - 17, x + 6, z + 18, y]);
}

// ---- Where nothing may stand ----
// Circles kept clear on each deck (x, z, radius): doorways, levers, lanterns, wherever somebody is posted or something lies,
// and the gap at the free end of every big piece. All of it is worked out from places3.js, so moving a thing there moves its clearing.
const CLEAR3 = { up: [], low: [], out: [] };
// The lanes that stay open on each deck: x from, to, z from, to.
const LANES3 = { up: [], low: [], out: [] };
function clear3() {
  for (const k in CLEAR3) { CLEAR3[k].length = 0; LANES3[k].length = 0; }
  const byY = y => y >= B3.sand ? 'out' : y >= B3.mid ? 'up' : 'low', byDeck = { out: 'out', sun: 'out', up: 'up', ctl: 'up', low: 'low', vault: 'low' };
  const add = (deck, x, z, r) => { if (CLEAR3[deck]) CLEAR3[deck].push([x, z, r]); };
  for (const [x0, y0, z0, x1, , z1] of [...WAYS3, ...BLOCKED3]) add(byY(y0), (x0 + x1 + 1) / 2, (z0 + z1 + 1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 9);
  for (const l of LEAKS3) { add(byY(l.lever[1]), l.lever[0] + 1, l.lever[2] + 1, 6); add(byY(l.lever[1]), l.x, l.z, 6); add('out', l.x, l.z, 16); }
  for (const p of [...LIFTPOSTS3, LEVEL3.laser, LEVEL3.control]) add(byY(p[1]), p[0] + 1, p[2] + 1, 7);
  add('low', TUBE3.gun[0], TUBE3.gun[2], 14); add('low', LEVEL3.coil[0], LEVEL3.coil[2], 9); add('up', STAIRS3B.x0 + 30, (STAIRS3B.z0 + STAIRS3B.z1) / 2, 10);
  for (const d of DOORS3) add('low', d.x, d.wall - d.side * 7, 12);
  for (const l of LANTERNS3) add(byY(l[1]), l[0] + 1, l[2] + 1, 4);
  for (const [what, x, z, , deck] of POSTS3) add(byDeck[deck], x, z, what === 'dredge' ? 14 : 6);
  for (const [, x, z, deck] of CACHES3) add(byDeck[deck], x, z, 5);
  for (const [x, y, z] of SECRETS3) add(byY(y), x, z, 6);
  for (const [, x0, z0, x1, z1, deck] of BARS3) {             // the gap between the free end of a big piece and the wall it does not reach
    const R = Object.values(R3).find(r => (r.y0 === B3.up) === (deck === 'up') && r.y1 < B3.roof && x0 >= r.x0 && x1 <= r.x1 && z0 >= r.z0 && z1 <= r.z1 && (r.y0 === B3.up || r.y0 === B3.low));
    if (!R) continue;
    const alongX = x1 - x0 > z1 - z0, mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    for (const [from, to] of alongX ? [[R.x0, x0 - 1], [x1 + 1, R.x1]] : [[R.z0, z0 - 1], [z1 + 1, R.z1]]) if (to - from >= 7) { const m = (from + to) / 2, r = Math.min(22, (to - from) / 2 + 5); alongX ? add(deck, m, mid, r) : add(deck, mid, m, r); }
  }
  const C = CELLS3;
  for (const x of C.front) add('up', x + C.door / 2, C.wall + 1, 8);
  for (const x of C.back) add('up', x + C.door / 2, C.mid + 1, 8);
  for (const x of C.split) for (const z of [C.side, C.sideBack]) add('up', x + 1, z + C.door / 2, 8);
  LANES3.low.push([TUBE3.gun[0] + 8, TUBE3.x1 + 14, TUBE3.z0 - 2, TUBE3.z1 + 2], [TUBE3.x1, SILO3.x0, SILO3.door[0] - 2, SILO3.door[1] + 2], [STAIRS3B.x0 - 10, STAIRS3B.x0 + 26, STAIRS3B.z0 - 2, STAIRS3B.z1 + 2]);
  for (const [x, z] of SHADE3) add('out', x, z, 14);
  for (const r of RELAYS3) add('out', r[0] + 1, r[2] + 1, 30);
  add('up', EXIT3.lever[0], EXIT3.lever[2], 7); add('low', LEVEL3.strong[0] + 4, LEVEL3.strong[2], 12); add('out', EXIT3.out[0] + 4, EXIT3.way[1] + 8, 14);
  add('out', IDOL3.trap.x, IDOL3.trap.z, 18);
  for (const q of SANDWALLS3) for (const a of [q.from + 3, (q.from + q.to) / 2, q.to - 3]) q.along === 'x' ? add('out', a, q.at + q.side * 7, 14) : add('out', q.at + q.side * 7, a, 14);    // nothing stands in the sand that feeds old masonry
  add('up', IDOL3.trap.x, IDOL3.trap.z, 9); add('up', IDOL3.x, IDOL3.z - 6, 8); for (const [x, z] of FALLS3) add('out', x, z, 10);
  add('out', LEVEL3.skylight[0], LEVEL3.skylight[2], 26); add('out', LEVEL3.tower[0], LEVEL3.tower[2], 40); add('out', BIN3.chute[0], BIN3.chute[1], 30);
  add('out', (FREIGHT3.door[0] + FREIGHT3.door[1]) / 2, FREIGHT3.door[2] + 8, 14); add('out', GATE3.x, GATE3.z + 4, 16);
}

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
// Everything that stands about, room by room: first the big pieces, then what is scattered among them.
function props3() {
  put3.length = 0;
  clear3();
  const D = R3.deep, V = R3.vault, K = R3.control, S = R3.shaft, T = TERRACE3, g = GALLERY3, C = CELLS3, up = B3.up, low = B3.low;
  for (const [x, z] of PILLARS3) { rock3(x, up, z, x + 4, B3.roof - 1, z + 4); rock3(x - 1, up, z - 1, x + 5, up + 1, z + 5); rock3(x - 1, B3.roof - 2, z - 1, x + 5, B3.roof - 1, z + 5); put3.push([x - 1, z - 1, x + 5, z + 5, up]); }
  for (const b of BARS3) bar3(b);
  for (const k of KINGS3) king3(...k);
  cells3();
  scales3(186, 248);
  // The idol of the sun on its stand, in the shrine at the back of the cells.
  { const x = IDOL3.x, z = IDOL3.z; fill3(x - 2, up, z - 2, x + 3, up + 1, z + 3, STONE); fill3(x - 1, up + 2, z - 1, x + 2, up + 4, z + 2, STONE); fill3(x, up + 5, z, x + 1, up + 7, z + 1, CORE); fill3(x, up + 8, z, x + 1, up + 8, z + 1, STONE); put3.push([x - 2, z - 2, x + 3, z + 3, up]); }
  const n = [], room = (kinds, count, r, y, deck, seed) => scatter3(kinds, count, r.x0, r.x1, r.z0, r.z1, y, deck, seed);
  n.push(room(['stump', 'stump', 'fallen', 'statue', 'statue', 'urn', 'urn', 'brazier', 'slab', 'crate', 'crates', 'barricade'], 18, R3.sun, up, 'up', 11));
  n.push(room(['statue', 'urn', 'urn', 'stump', 'fallen', 'sarcophagus', 'slab', 'crate', 'barricade'], 13, R3.kings, up, 'up', 12));
  n.push(scatter3(['stall', 'stall', 'stall', 'barricade', 'barricade', 'crates', 'crates', 'crate', 'container', 'drum', 'wbarrel', 'basin', 'table', 'slab'], 24, 209, 339, 194, 300, up, 'up', 13)
    + scatter3(['crates', 'container', 'barricade', 'crate', 'drum', 'lockers', 'slab'], 9, 140, 195, 194, 300, up, 'up', 14));
  n.push(scatter3(['bunk', 'bunk', 'lockers', 'table', 'rack', 'crate'], 6, T.x0, T.x1, T.z0, T.z1, T.top, 'up', 15));
  n.push(scatter3(['crate', 'crates', 'barricade', 'lockers', 'drum'], 8, 140, 339, 305, C.wall - 1, up, 'up', 16) + scatter3(['bunk', 'bunk', 'bunk', 'lockers', 'table', 'rack', 'crate'], 24, 140, 339, C.wall + 3, C.mid - 1, up, 'up', 17)
    + scatter3(['urn', 'urn', 'sarcophagus', 'statue', 'shelf', 'crates', 'bunk', 'table'], 20, 140, 339, C.mid + 3, 430, up, 'up', 18));
  n.push(room(['crates', 'crates', 'container', 'crate', 'drum', 'barricade', 'urn'], 10, R3.foot, low, 'low', 19));
  n.push(room(['sarcophagus', 'sarcophagus', 'sarcophagus', 'urn', 'urn', 'statue', 'brazier', 'slab', 'crate', 'barricade'], 30, R3.crypt, low, 'low', 20));
  n.push(room(['pipe', 'pipe', 'pump', 'basin', 'crates', 'crate', 'wbarrel', 'wbarrel', 'barricade', 'container'], 16, R3.cistern, low, 'low', 21));
  n.push(room(['container', 'container', 'crates', 'crates', 'crate', 'drum', 'drum', 'fueltank', 'shelf', 'shelf', 'wbarrel', 'hopper'], 30, R3.stores, low, 'low', 22));
  n.push(room(['generator', 'generator', 'fueltank', 'cable', 'cable', 'gantry', 'hopper', 'crates', 'crate', 'container', 'drum', 'statue', 'brazier', 'slab'], 34, D, low, 'low', 23));
  n.push(room(['crate', 'crates', 'barricade', 'drum', 'lockers'], 16, D, up, 'up', 24));
  n.push(room(['console', 'console', 'console', 'server', 'server', 'maptable', 'crate'], 8, K, up, 'up', 25));
  n.push(room(['shelf', 'shelf', 'engine', 'crate'], 6, V, low, 'low', 26));
  n.push(room(['crate', 'crates', 'drum'], 4, S, low, 'low', 27));
  return n;
}
// The same on the dunes, before the sand is laid: wreckage, bones, windbreaks and what the raiders have left lying.
function propsOut3() {
  return scatter3(['plate', 'plate', 'ribs', 'ribs', 'fence', 'fence', 'crates', 'crate', 'container', 'drum', 'slab', 'stump'], 44, 132, 470, 40, 470, 0, 'out', 28);
}
