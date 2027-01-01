// Level two: the Meridian, a carrier in low orbit, overrun by machines. This file is joined between places2.js and sim.js in the
// worker (and in the tests), where it builds the ship out of cubes. The page never loads it: it reads places2.js for where things are.
// Only the outer shell is bedrock, which nothing breaks and which never falls: the keel under the deck, the ribs and the bands of
// the side walls, the roof, the stern and the bow. Everything inside it is metal or plastic and can be shot, blown or cut apart:
// the deck plating, the walls across the ship, galleries, stairs, cranes, cargo, machinery. What is cut off from the deck falls.

const MAPW = 1024, MAPH = 64, MAPD = 256;
const LEVEL = LEVEL2;
// Names sim.js hands to level one's tests. There is nothing of the kind aboard.
const BORE = [], BORE2 = [], PLUGS = [], HANG = [], GIANTS = [], GORGE = {}, gorgeHalf = () => 0, streamX = () => 0, rimX = () => 0;

const S2 = SHIP2, FL = S2.floor, RF = S2.roof;
function hash2(x, z, s) {
  let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B) ^ Math.imul(s | 0, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The keel is bedrock, and some things aboard stand straight on it. The simulation's test for a standing piece that is top-heavy
// looks at every height down to the bottom of the map, so anything standing on bedrock counted as toppling.
// This is the same test, stopped at the piece's own foot. buildLevel puts it in place of the simulation's.
function weakSpot2(cells, n, id) {
  above.fill(0); rims.fill(-1e9);
  let low = H;
  for (let k = 0; k < n; k++) {
    const i = cells[k], x = i & XM, z = i >> XB & ZM, y = i >> YS, w = WEIGHT[typeAt(i)];
    if (typeAt(i + 1) === WALL || typeAt(i - 1) === WALL || typeAt(i + W) === WALL || typeAt(i - W) === WALL || typeAt(i + UP) === WALL) return 0;
    if (y < low) low = y;
    above[y * 3] += w; above[y * 3 + 1] += w * x; above[y * 3 + 2] += w * z;
    if (!belongs(i + UP, id)) continue;
    for (let j = 0; j < 16; j++) { const e = LEAN[j][0] * x + LEAN[j][1] * z; if (e > rims[y * 16 + j]) rims[y * 16 + j] = e; }
  }
  let m = 0, mx = 0, mz = 0, weak = 0;
  for (let y = H - 2; y >= low; y--) {
    if (m) for (let j = 0; j < 16; j++) if ((LEAN[j][0] * mx + LEAN[j][1] * mz) / m > rims[y * 16 + j] + .8) { weak = y; break; }
    m += above[y * 3]; mx += above[y * 3 + 1]; mz += above[y * 3 + 2];
  }
  return weak;
}

// ---- Putting cubes down ----
// frame: bedrock. While the ship is being built it is written straight in; frameLive does the same on a ship that is running.
const frame = (x, y, z) => { const i = at(x, y, z); if (typeAt(i) === WALL) return; if (typeAt(i) !== EMPTY) put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; };
const frameLive = (x, y, z) => { const i = at(x, y, z); if (typeAt(i) === WALL) return; put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; piece[i] = 0; wake(i); solidsChanged = true; };
const frameBox = (x0, y0, z0, x1, y1, z1) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) frame(x, y, z); };
const carve = (x0, y0, z0, x1, y1, z1) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) hollow(at(x, y, z), EMPTY); };
const set = (x, y, z, t) => put(at(x, y, z), t);                // never changes the frame
const fillBox = (x0, y0, z0, x1, y1, z1, t) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(at(x, y, z), typeof t === 'function' ? t(x, y, z) : t); };
// What the inside of the ship is built of: metal plate with a dark seam every eight cubes. It breaks like anything else.
const DECK = FL - 4;                                            // the deck plating is four cubes of it, over the keel
const plate = (x, y, z) => x % 8 === 0 || z % 8 === 0 ? DARK : METAL;
const girder = (x, y, z) => y % 6 === 0 ? DARK : METAL;
// A raised deck: two cubes of plate on a body of plastic panels between metal posts.
const raised = top => (x, y, z) => y >= top - 1 ? plate(x, y, z) : x % 6 === 0 || z % 6 === 0 ? METAL : PLASTIC;
const build = (x0, y0, z0, x1, y1, z1, t = plate) => fillBox(x0, y0, z0, x1, y1, z1, t);
const onShell = (a, y, b, w, h, d) => a === 0 || b === 0 || a === w - 1 || b === d - 1 || y === 0 || y === h - 1;

// A loose thing: one piece that only rests where it is, so bullets and blasts can knock it about. what(a, y, b): the material of
// each cube of its box, or 0. It is put down at height y, or on top of whatever is already there.
const CLIMBED = [];                                           // for the tests: things that were put down on top of something else
function loose(x, y, z, w, h, d, what) {
  const asked = y;
  while (y < MAPH - h - 2) {
    let free = true;
    for (let Y = 0; Y < h && free; Y++) for (let b = 0; b < d && free; b++) for (let a = 0; a < w; a++) if (what(a, Y, b) && typeAt(at(x + a, y + Y, z + b)) !== EMPTY) { free = false; break; }
    if (free) break;
    y++;
  }
  if (y !== asked) CLIMBED.push([x, asked, z, y]);
  const id = nextPiece = nextPiece % 65535 + 1;
  let n = 0;
  for (let Y = 0; Y < h; Y++) for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) {
    const t = what(a, Y, b), i = at(x + a, y + Y, z + b);
    if (!t) continue;
    put(i, t);
    if (SOLID[t]) { piece[i] = id; n++; }
  }
  calm.set(id, { n, touches: 1e9 });
  solidsChanged = true;
  return y;
}
const THINGS = {
  crate: (x, z, o, y = FL) => loose(x, y, z, 5, 5, 5, (a, Y, b) => (a === 0 || a === 4) && (b === 0 || b === 4) || ((Y === 0 || Y === 4) && (a === 0 || a === 4 || b === 0 || b === 4)) ? DARK : PLASTIC),
  woodCrate: (x, z, o, y = FL) => loose(x, y, z, 6, 5, 6, (a, Y, b) => onShell(a, Y, b, 6, 5, 6) ? WOOD : 0),
  barrel: (x, z, o, y = FL) => loose(x, y, z, 4, 6, 4, (a, Y, b) => { const corner = (a === 0 || a === 3) && (b === 0 || b === 3), mid = a > 0 && a < 3 && b > 0 && b < 3; return corner ? 0 : mid ? (Y === 2 ? TNT : Y === 0 || Y === 5 ? REDP : Y < 5 ? OIL : REDP) : Y === 1 || Y === 4 ? DARK : REDP; }),
  drum: (x, z, o, y = FL) => loose(x, y, z, 4, 6, 4, (a, Y, b) => { const corner = (a === 0 || a === 3) && (b === 0 || b === 3), mid = a > 0 && a < 3 && b > 0 && b < 3; return corner ? 0 : mid && Y > 0 && Y < 5 ? OIL : PLASTIC; }),
  // A glass tank of something on a plastic foot: coolant, acid or fuel.
  tank: (x, z, t, y = FL) => loose(x, y, z, 6, 8, 6, (a, Y, b) => Y === 0 || Y === 7 ? PLASTIC : onShell(a, Y, b, 6, 8, 6) ? GLASS : Y < 6 ? t : 0),
  container: (x, z, turned, y = FL) => { const w = turned ? 9 : 18, d = turned ? 18 : 9; return loose(x, y, z, w, 9, d, (a, Y, b) => { const u = turned ? b : a, v = turned ? a : b; return u === 17 ? 0 : !onShell(u, Y, v, 18, 9, 9) ? 0 : u % 4 === 0 && Y > 0 && Y < 8 ? DARK : METAL; }); },
  barrier: (x, z, turned, y = FL) => { const w = turned ? 3 : 11, d = turned ? 11 : 3; return loose(x, y, z, w, 5, d, (a, Y, b) => { const v = turned ? a : b; return Y === 0 || v === 1 ? (Y === 4 ? DARK : METAL) : 0; }); },
  // A glass pipe full of fuel, lying on the deck: break it and the fuel runs out along its length.
  pipe: (x, z, turned, y = FL) => loose(x, y, z, turned ? 3 : 20, 3, turned ? 20 : 3, (a, Y, b) => { const u = turned ? b : a, v = turned ? a : b; return u === 0 || u === 19 || u % 7 === 3 ? (v === 1 && Y === 1 && u > 0 && u < 19 ? OIL : DARK) : v === 1 && Y === 1 ? OIL : GLASS; }),
  // A bank of ship's instruments: dark metal with a lit face.
  desk: (x, z, turned, y = FL) => { const w = turned ? 4 : 10, d = turned ? 10 : 4; return loose(x, y, z, w, 5, d, (a, Y, b) => Y === 4 && (turned ? a : b) > 0 && (turned ? a : b) < 3 && (turned ? b : a) % 3 !== 0 ? CORE : Y === 4 ? PLASTIC : DARK); }
};
// A light: a column of lit core on a dark foot. It can be shot out.
function lightPost(x, z, y = FL, high = 10) {
  fillBox(x - 1, y, z - 1, x + 3, y, z + 3, DARK);
  fillBox(x, y + 1, z, x + 2, y + high, z + 2, CORE);
  LIGHTS.push([x, y + 1, z, x + 2, y + high, z + 2]);
  fillBox(x, y + high + 1, z, x + 2, y + high + 1, z + 2, DARK);
}
// Things the game watches: boxes of one material, and how much of it is left. [x0, y0, z0, x1, y1, z1, material, cubes at the start]
const TARGETS = [];
const watch = (x0, y0, z0, x1, y1, z1, t) => TARGETS.push([x0, y0, z0, x1, y1, z1, t, 0]) - 1;
// Things built of lit core: the lights, the relays, the emitters, the reactor. One that is badly damaged but not yet dead is live:
// the page is told which (see marks), and makes it arc. LIGHTS: the boxes of the lights, watched last of all. CORES: what is watched.
const LIGHTS = [], CORES = [], LIVE_UNDER = .72, DEAD_UNDER = .12;
const held = ([x0, y0, z0, x1, y1, z1, t]) => { let n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (typeAt(at(x, y, z)) === t) n++; return n; };

// ---- The hull ----
// What fills the bay between two ribs of the side wall at x: windows where the crew wanted to look out, plate elsewhere.
function bayOf(x) {
  const bay = x >> 4;
  if (x < 158) return bay % 3 === 1 ? GLASS : HULL;             // hangar
  if (x < 308) return bay % 4 === 2 ? GLASS : HULL;             // cargo: few windows
  if (x < 456) return GLASS;                                    // the garden: all glass
  if (x < 580) return HULL;                                     // the locks either side of the Cut
  if (x < 736) return bay % 4 === 0 ? GLASS : HULL;             // engineering
  if (x < 876) return bay % 2 === 0 ? GLASS : HULL;             // the foundry, once the crew deck
  return GLASS;                                                 // the bridge
}
const torn = x => x >= 480 && x <= 555;                         // no roof and no walls here: only what is left of the deck
function hullShell() {
  for (let x = S2.x0; x < S2.x1; x++) {
    if (x >= S2.cut[0] && x <= S2.cut[1]) continue;
    const hw = shipHalf2(x), zA = S2.zc - hw, zB = S2.zc + hw - 1, rib = x % 16 < 2, fill = bayOf(x);
    for (let z = zA; z <= zB; z++) {
      if (torn(x) && Math.min(Math.abs(x - 479), Math.abs(x - 556)) > hash2(x < 518 ? 1 : 2, z, 71) * 2.6) continue;      // torn off close to the wall (the stubs under the doors: see cut)
      const inner = !torn(x) && z >= zA + 2 && z <= zB - 2 && x >= S2.x0 + 2 && x < S2.x1 - 2;      // under the walls, and where the ship is torn open, the keel comes right up
      for (let y = S2.keel; y < FL; y++) { if (inner && y >= DECK) set(x, y, z, plate(x, y, z)); else frame(x, y, z); }
      if (torn(x)) continue;
      for (let y = RF; y < RF + 2; y++) frame(x, y, z);
      // The side walls are two cubes thick.
      const side = z < zA + 2 || z > zB - 2;
      if (!side) continue;
      for (let y = FL; y < RF; y++) { if (rib || y < FL + 4 || y > RF - 5) frame(x, y, z); else set(x, y, z, fill); }
    }
  }
  // The stern wall, with the hangar's mouth in it: open to space, held shut to air by a field.
  const m = LEVEL.mouth;
  for (let z = S2.zc - S2.half; z < S2.zc + S2.half; z++) for (let y = FL; y < RF; y++) for (const x of [S2.x0, S2.x0 + 1]) {
    if (z >= m.z0 && z <= m.z1 && y <= m.top) FIELDS.mouth.push(at(x, y, z)); else frame(x, y, z);
  }
  // The bow: the bridge's front window.
  const hb = shipHalf2(S2.x1 - 1);
  for (let z = S2.zc - hb; z < S2.zc + hb; z++) for (let y = FL; y < RF; y++) for (const x of [S2.x1 - 2, S2.x1 - 1]) { if (y < FL + 2 || y > RF - 3 || z < S2.zc - hb + 2 || z >= S2.zc + hb - 2) frame(x, y, z); else { hollow(at(x, y, z), EMPTY); set(x, y, z, GLASS); } }
}
// The walls across the ship, each with one doorway: four cubes of metal. Some doorways are shut by a field until the game opens them.
const FIELDS = { mouth: [] }, opening = [];             // FIELDS: every cube of each field, by name. opening: the ones going down
function crossWalls() {
  WALLS2.forEach(([x, shut], n) => {
    const hw = shipHalf2(x);
    build(x, FL, S2.zc - hw + 2, x + 3, RF - 1, S2.zc + hw - 3, (X, Y, Z) => Z % 8 === 0 || Y === FL + 15 || (Y <= DOOR2.top + 1 && (Z === DOOR2.z0 - 1 || Z === DOOR2.z1 + 1)) || (Y === DOOR2.top + 1 && Z >= DOOR2.z0 && Z <= DOOR2.z1) ? DARK : METAL);
    carve(x, FL, DOOR2.z0, x + 3, DOOR2.top, DOOR2.z1);
    const list = FIELDS['door' + n] = [];
    for (let y = FL; y <= DOOR2.top; y++) for (let z = DOOR2.z0; z <= DOOR2.z1; z++) for (const X of [x + 1, x + 2]) list.push(at(X, y, z));
    if (shut) raiseField('door' + n);
  });
}
// A field dies from the top down, a row at a time. It comes back all at once, wherever nothing solid stands in its way.
function dropField(name) { const f = FIELDS[name]; if (!f) return; raiseField(name, true); opening.push({ name, cells: f.filter(i => typeAt(i) === FIELD) }); }
function raiseField(name, only) {
  for (let k = opening.length - 1; k >= 0; k--) if (opening[k].name === name) opening.splice(k, 1);
  if (!only) for (const i of FIELDS[name] || []) if (passable(i)) put(i, FIELD);
}

// ---- The hangar ----
let rampCells = [], rampStage = -1;
function rescueShip() {
  const { x0, x1, z0, z1, y } = LEVEL.pod, top = y + 12;                        // y: the first cube of air over its floor
  for (const [x, z] of [[x0 + 3, z0 + 2], [x0 + 3, z1 - 5], [x1 - 9, z0 + 2], [x1 - 9, z1 - 5]]) build(x, FL, z, x + 3, y - 3, z + 3, girder);      // the skids it stands on
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const nose = Math.max(0, x - (x1 - 8)), lo = z0 + nose, hi = z1 - nose;      // the nose draws in
    if (z < lo || z > hi) continue;
    for (let Y = y - 2; Y <= top; Y++) {
      const wall = x < x0 + 2 || x > x1 - 2 || z < lo + 2 || z > hi - 2, slab = Y < y || Y > top - 2;
      if (!wall && !slab) continue;
      let t = HULL;
      if (slab && Y < y) t = METAL;
      else if (!slab && (x - x0) % 9 === 4) t = DARK;
      else if (!slab && Y >= y + 4 && Y <= y + 7 && (nose > 0 || (x > x0 + 8 && x < x1 - 12))) t = GLASS;
      else if (!slab && (Y === y + 2 || Y === y + 3)) t = DARK;
      set(x, Y, z, t);
    }
  }
  // The door in the tail, which faces the open stern. It is listed so that it can be taken away row by row.
  rampCells = []; rampStage = -1;
  const mid = (z0 + z1) >> 1;
  for (const x of [x0, x0 + 1]) for (let z = mid - 7; z <= mid + 7; z++) for (let Y = y; Y <= y + 10; Y++) {
    const edge = Math.abs(z - mid) === 7 || Y === y + 10;
    set(x, Y, z, edge ? DARK : Y === y + 4 || Y === y + 5 ? (z % 4 === 0 ? REDP : DARK) : HULL);
    if (!edge) rampCells.push(at(x, Y, z));
  }
  // Seats along the sides, the switch by the door, and a little cargo.
  for (const z of [z0 + 2, z1 - 3]) for (let x = x0 + 10; x <= x1 - 14; x++) for (let Y = y; Y <= y + 1; Y++) for (const b of [0, 1]) set(x, Y, z + b, x % 5 === 0 ? 0 : DARK);
  const p = LEVEL.panel;
  fillBox(Math.floor(p[0]) - 1, y, Math.floor(p[2]) - 1, Math.floor(p[0]), y + 4, Math.floor(p[2]), (X, Y) => Y === y + 4 ? REDP : Y === y + 3 ? CORE : DARK);
}
function lowerRamp() { if (rampStage < 0) rampStage = 0; }
function rampTick() {
  if (rampStage < 0 || rampStage > 72 || tick % 2) return;
  const { x0, z0, z1, y } = LEVEL.pod, mid = (z0 + z1) >> 1, row = y + 9 - Math.floor(rampStage / 6);
  if (rampStage % 6 === 0 && row >= y) for (const i of rampCells) if (i >> YS === row && typeAt(i) !== EMPTY) put(i, EMPTY);
  const k = Math.floor(rampStage / 8) + 1, x = x0 - k, high = y - 1 - Math.floor(k / 2);         // one more strip of ramp, each a little lower
  if (rampStage % 8 === 0 && k <= 8) for (let z = mid - 6; z <= mid + 6; z++) for (let Y = FL; Y <= high; Y++) { const i = at(x, Y, z); if (passable(i)) put(i, Math.abs(z - mid) === 6 ? DARK : HULL); }
  rampStage++;
}
// A shuttle the machines have been taking apart: the plating is gone from one side and from the roof.
function hulk(x0, z0, long, wide, seed) {
  const y = FL + 2, top = y + 9;
  for (const [x, z] of [[x0 + 3, z0 + 2], [x0 + 3, z0 + wide - 6], [x0 + long - 8, z0 + 2], [x0 + long - 8, z0 + wide - 6]]) build(x, FL, z, x + 3, y - 1, z + 3, girder);
  for (let x = x0; x < x0 + long; x++) for (let z = z0; z < z0 + wide; z++) for (let Y = y; Y <= top; Y++) {
    const wall = x < x0 + 2 || x >= x0 + long - 2 || z < z0 + 2 || z >= z0 + wide - 2, slab = Y < y + 2 || Y > top - 2;
    if (!wall && !slab) continue;
    const rib = (x - x0) % 8 === 0;
    if (!rib && Y > y + 1 && (z >= z0 + wide - 2 || (slab && Y > top - 2 && hash2(x >> 2, z >> 2, seed) < .7))) continue;      // stripped: one side, most of the roof
    set(x, Y, z, slab && Y < y + 2 ? METAL : rib ? DARK : HULL);
  }
}
function hangar() {
  rescueShip();
  hulk(96, 136, 40, 22, 7);
  // The gallery along the north wall, the stairs up to it, and the control booth at its far end.
  const [gx0, gx1, gz0, gz1, gy] = LEVEL.gallery;
  build(gx0, FL, gz0, gx1, gy - 1, gz1, raised(gy - 1));
  for (let x = gx0; x <= gx1; x++) for (let Y = FL; Y < gy; Y++) set(x, Y, gz1 + 1, x % 6 === 0 || Y === gy - 1 ? DARK : (x % 6 === 3 && Y === FL + 3) ? REDP : PLASTIC);      // lockers along its face
  for (let i = 0; i < gy - FL; i++) build(gx0 - 2 * (gy - FL) + i * 2, FL, gz0 + 2, gx0 - 2 * (gy - FL) + i * 2 + 1, FL + i, gz0 + 9);
  for (let x = gx0; x <= gx1; x++) if (x < 138) for (let Y = gy; Y <= gy + 2; Y++) if (Y === gy + 2 || x % 4 === 0) set(x, Y, gz1, METAL);      // the rail
  for (let z = gz0; z <= gz1; z++) for (let Y = gy; Y < RF; Y++) if (!(z >= gz0 + 8 && z <= gz0 + 14 && Y < gy + 12)) set(138, Y, z, Y < gy + 3 ? METAL : GLASS);   // the booth's front, with a doorway
  for (let x = 139; x <= gx1; x++) for (let Y = gy; Y < RF; Y++) set(x, Y, gz1, Y < gy + 3 ? METAL : GLASS);
  const b = LEVEL.booth;
  fillBox(Math.floor(b[0]) - 2, gy, Math.floor(b[2]) - 3, Math.floor(b[0]) + 2, gy + 3, Math.floor(b[2]) - 2, (X, Y) => Y === gy + 3 ? CORE : DARK);
  // The two emitters that hold the air field across the mouth.
  const m = LEVEL.mouth;
  for (const z of [m.z0 - 7, m.z1 + 3]) {
    fillBox(27, FL, z, 31, FL + 1, z + 4, DARK); fillBox(28, FL + 2, z + 1, 30, FL + 8, z + 3, CORE); fillBox(27, FL + 9, z, 31, FL + 9, z + 4, DARK);
    watch(28, FL + 2, z + 1, 30, FL + 8, z + 3, CORE);
  }
  for (const [name, x, z, more] of [['crate', 60, 100], ['barrel', 92, 122], ['barrier', 134, 112], ['barrier', 146, 122, 1], ['pipe', 100, 168], ['crate', 122, 90], ['tank', 72, 86, WATER], ['container', 60, 152], ['desk', 153, 88, 1]])
    THINGS[name](x, z, more);
  for (const [x, z] of [[40, 92], [40, 162], [88, 110], [128, 150], [150, 108], [112, 170]]) lightPost(x, z);
  lightPost(120, 92, LEVEL.gallery[4], 5);
}

// ---- The cargo spine ----
// Two storeys. The doors at either end open on landings at deck height. Between the landings the middle of the hold is a pit, cut
// down to the last plate of the keel, and a gallery runs along each wall four cubes above the landings: from a door the way on is
// either down or up. The key is up on the north gallery, at its far end, and the machines have cut a stretch out of that gallery.
function cargo() {
  const H = LEVEL.hold, LOW = H.low, UPY = H.up, [n0, n1] = H.notch, [b0, b1] = H.bridge;
  build(H.x0, FL, 82, H.x1, UPY - 1, H.z0 - 1, raised(UPY - 1)); build(H.x0, FL, H.z1 + 1, H.x1, UPY - 1, 173, raised(UPY - 1));
  carve(H.x0, LOW, H.z0, H.x1, FL - 1, H.z1);
  carve(n0, LOW, 82, n1, UPY - 1, H.z0 - 1);
  // Steps: down from each landing into the pit, as wide as the doorways; and up from the landings to the
  // galleries. Nothing leads up to the far end of the north gallery, where the key is, but the footbridge.
  for (let i = 0; i < FL - LOW - 1; i++) { build(H.x0 + 2 * i, LOW, DOOR2.z0, H.x0 + 2 * i + 1, FL - 2 - i, DOOR2.z1); build(H.x1 - 2 * i - 1, LOW, DOOR2.z0, H.x1 - 2 * i, FL - 2 - i, DOOR2.z1); }
  for (let i = 0; i < UPY - FL; i++) {
    for (const [z0, z1] of [[88, 99], [156, 167]]) build(H.x0 - 8 + 2 * i, FL, z0, H.x0 - 7 + 2 * i, FL + i, z1);
    build(H.x1 + 7 - 2 * i, FL, 150, H.x1 + 8 - 2 * i, FL + i, 153);
  }
  // Rails: along the galleries over the pit, and along the landings either side of their steps.
  const rail = (x, y, z, post) => { for (let Y = y; Y <= y + 2; Y++) if (Y === y + 2 || post) set(x, Y, z, METAL); };
  for (let x = H.x0; x <= H.x1; x++) for (const z of [H.z0 - 1, H.z1 + 1]) if (!(x >= b0 && x <= b1) && !(z < 128 && x >= n0 && x <= n1)) rail(x, UPY, z, x % 4 === 0);
  for (let z = H.z0; z <= H.z1; z++) if (z < DOOR2.z0 || z > DOOR2.z1) for (const x of [H.x0 - 1, H.x1 + 1]) rail(x, FL, z, z % 4 === 0);
  // The footbridge: metal plate between the galleries, which a blast can hole. Two beams of frame run under it, so there is always a way over.
  fillBox(b0, UPY - 2, H.z0, b1, UPY - 1, H.z1, (X, Y, Z) => Z % 6 === 0 || X === b0 || X === b1 ? DARK : METAL);
  for (const x of [b0 + 2, b1 - 3]) for (let z = H.z0 - 1; z <= H.z1 + 1; z++) for (const X of [x, x + 1]) { hollow(at(X, UPY - 2, z), EMPTY); frame(X, UPY - 2, z); }
  for (let z = H.z0; z <= H.z1; z++) for (const x of [b0, b1]) for (let Y = UPY; Y <= UPY + 2; Y++) if (Y === UPY + 2 || z % 4 === 0) set(x, Y, z, Y === UPY + 2 ? REDP : DARK);
  // Crane frames across the pit. A cargo pod hangs beside each cross beam from two red clamps: shoot them away and it comes down.
  for (const x of [196, 236, 276]) {
    build(x, LOW, 108, x + 3, RF - 1, 111, girder); build(x, LOW, 144, x + 3, RF - 1, 147, girder);
    build(x, 27, 112, x + 3, RF - 1, 143, (X, Y, Z) => Z % 6 === 0 ? DARK : METAL);
    hungPod(x);
  }
  // The cargo master's cage, across the far end of the north gallery: bars, a plastic door, a desk, and the command key on the desk.
  const [x0, x1, z0, z1] = LEVEL.cage, bars = (x, Y, z) => (x + z) % 2 === 0 || Y === UPY + 6 || Y === UPY + 12 ? DARK : 0;
  for (let Y = UPY; Y <= UPY + 12; Y++) {
    for (let z = z0; z <= z1; z++) { set(x0, Y, z, z >= 90 && z <= 97 && Y < UPY + 11 ? PLASTIC : bars(x0, Y, z)); set(x1, Y, z, plate(x1, Y, z)); }
    for (let x = x0; x <= x1; x++) set(x, Y, z1, bars(x, Y, z1));
  }
  const k = LEVEL.key.map(Math.floor);
  fillBox(k[0] - 4, UPY, k[2] - 2, k[0] + 4, UPY + 2, k[2] + 2, (x, Y) => Y === UPY + 2 || x === k[0] - 4 || x === k[0] + 4 ? WOOD : 0);
  fillBox(k[0], UPY + 3, k[2], k[0] + 1, UPY + 4, k[2] + 1, CORE);
  watch(k[0], UPY + 3, k[2], k[0] + 1, UPY + 4, k[2] + 1, CORE);
  // The sump: the lowest corner of the pit, behind a kerb, a cube deep in water.
  const [s0, s1, sz0, sz1] = H.sump;
  for (let x = s0; x <= s1; x++) for (let z = sz0; z <= sz1; z++) { if (x === s0 || x === s1 || z === sz0 || z === sz1) set(x, LOW, z, DARK); else set(x, LOW, z, WATER); }
  { const [cx, , cz] = LEVEL.cells[9]; build(cx - 1, LOW, cz - 1, cx + 3, LOW, cz + 3, () => DARK); }                   // a foot for the cell that stands in it
  for (const [name, x, z, more, y] of [
    ['barrier', 168, 112], ['tank', 164, 84, OIL],                                                                                                       // the near landing
    ['container', 184, 112, 0, LOW], ['container', 206, 138, 0, LOW], ['barrel', 232, 138, 0, LOW], ['crate', 278, 112, 0, LOW],
    ['barrier', 186, 100, 0, UPY], ['crate', 254, 84, 0, UPY],                                                                                            // the north gallery
    ['desk', 284, 84, 1, UPY],                                                                                                                           // in the cage
    ['container', 190, 160, 0, UPY], ['barrier', 224, 158, 1, UPY], ['tank', 254, 166, WATER, UPY],                                                       // the south gallery
    ['barrier', 292, 112]])                                                                                                                              // the far landing
    THINGS[name](x, z, more, y);
  for (const [x, z, y, high] of [[166, 116], [166, 138], [300, 114], [300, 142], [222, 128, LOW], [248, 108, LOW], [186, 84, UPY, 8], [242, 86, UPY, 8], [200, 152, UPY, 8], [250, 168, UPY, 8]]) lightPost(x, z, y, high);
  // The ballast hopper: an open-topped glass bin of sand on a block of plate too high to climb, with a pier either side of
  // the ground in front of it. Break the glass front and the sand runs out between the piers into a slope that can be walked up,
  // into the bin, where the cargo master kept what was not on the manifest.
  const [lx0, lx1, lz0, lz1, ly] = LEVEL.loft;
  build(lx0, FL, lz0, lx1, ly - 1, lz1);
  for (const x of [lx0 + 2, lx1 - 3]) build(x, FL, lz0 - 12, x + 1, ly - 1, lz0 - 1, girder);
  fillBox(lx0 + 3, ly, lz0, lx1 - 3, ly + 8, lz1, (X, Y, Z) => X === lx0 + 3 || X === lx1 - 3 || Z === lz0 || Z === lz1 || Y === ly ? ((X - lx0) % 4 === 3 && Z !== lz0 ? DARK : GLASS) : SAND);
}

// A cargo pod under a crane's beam. A hook comes down from the beam past each end of it, and the pod's only hold is the red clamp
// between each hook and its end: shoot both clamps away and it comes down on whatever is underneath.
function hungPod(x) {
  for (const [zh, zt] of [[117, 119], [137, 136]]) { build(x + 1, 22, zh, x + 2, 26, zh + 1, () => DARK); fillBox(x + 1, 23, zt, x + 2, 24, zt, REDP); }
  fillBox(x - 3, 21, 120, x + 6, 25, 135, (X, Y, Z) => onShell(X - x + 3, Y - 21, Z - 120, 10, 5, 16) ? ((Z - 120) % 5 === 0 || Y === 21 ? DARK : METAL) : 0);      // a cube clear of the beam
}

// ---- The garden ----
function tree2(x, z, k) {
  const high = 8 + Math.floor(hash2(x, z, 3) * 4), r = 4 + Math.floor(hash2(x, z, 4) * 2);
  fillBox(x, FL, z, x + 1, FL + high, z + 1, WOOD);
  const cy = FL + high + 1;
  for (let Y = -r; Y <= r; Y++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    if (a * a + Y * Y * 1.6 + b * b > r * r + hash2(x + a, z + b, 5 + Y) * 5 || cy + Y >= RF - 1) continue;
    const i = at(x + a, cy + Y, z + b);
    if (typeAt(i) === EMPTY) put(i, LEAF);
  }
}
function garden() {
  const x0 = 312, x1 = 455;
  // The roof is glass here: panes that rest on a lip of the frame, between beams.
  for (let x = x0 + 8; x < x1 - 8; x++) for (let z = 88; z < 168; z++) {
    if (x % 16 < 2 || z % 16 < 2) continue;
    const lip = x % 16 === 2 || x % 16 === 15 || z % 16 === 2 || z % 16 === 15;
    for (let y = RF; y < RF + 2; y++) { hollow(at(x, y, z), EMPTY); if (lip && y === RF) frame(x, y, z); else if (!lip || y > RF) set(x, y, z, GLASS); }
  }
  // Two channels and a pond of water, sunk into the deck.
  for (const z of [100, 150]) { carve(x0 + 8, FL - 2, z, x1 - 8, FL - 1, z + 5); fillBox(x0 + 8, FL - 2, z, x1 - 8, FL - 1, z + 5, WATER); }
  carve(372, FL - 3, 116, 396, FL - 1, 140); fillBox(372, FL - 3, 116, 396, FL - 1, 140, WATER);
  // Turf on the beds, and bare deck on the paths between them.
  const path = (x, z) => Math.abs(z - 128) < 6 || (z >= 99 && z <= 106) || (z >= 149 && z <= 156) || x % 48 < 6 || (x >= 370 && x <= 398 && z >= 114 && z <= 142);
  for (let x = x0 + 4; x <= x1 - 4; x++) for (let z = 84; z <= 171; z++) if (!path(x, z)) set(x, FL, z, TURF);
  let k = 0;
  for (let gx = 0; gx < 9; gx++) for (let gz = 0; gz < 6; gz++) {
    const x = x0 + 10 + gx * 15 + Math.floor(hash2(gx, gz, 61) * 7), z = 86 + gz * 14 + Math.floor(hash2(gx, gz, 62) * 6);
    if (path(x, z) || path(x + 1, z + 1) || path(x - 3, z) || path(x + 4, z) || hash2(gx, gz, 63) < .45 || x > x1 - 12) continue;
    set(x, FL, z, EMPTY); set(x + 1, FL, z, EMPTY); set(x, FL, z + 1, EMPTY); set(x + 1, FL, z + 1, EMPTY);
    tree2(x, z, k++);
  }
  // Benches, planters, and the stores of whoever kept the place.
  for (const [x, z] of [[340, 122], [432, 133]]) fillBox(x, FL, z, x + 7, FL + 2, z + 1, (X, Y) => Y === FL + 2 || X === x || X === x + 7 ? WOOD : 0);
  for (const [name, x, z, more] of [['woodCrate', 322, 134], ['tank', 336, 86, WATER], ['barrel', 364, 90], ['crate', 444, 118], ['barrier', 440, 134, 1]])
    THINGS[name](x, z, more);
  for (const [x, z] of [[316, 110], [316, 144], [360, 128], [408, 128], [450, 110], [450, 144]]) lightPost(x, z, FL, 7);
}

// ---- The Cut ----
// The machines have sawn the ship through, and the saw is still jammed in the gap. Nothing joins the halves. What floats between
// them is a stepping stone: its core is ship's frame, so it is always there, and its deck and what stands on it can be broken.
function floater([x0, x1, z0, z1, top, kind]) {
  const w = x1 - x0, d = z1 - z0;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const a = Math.min(x - x0, x1 - x), b = Math.min(z - z0, z1 - z);
    if (a + b < 1 + hash2(x >> 1, z >> 1, 81) * 3) continue;                                     // torn corners
    const deep = 2 + Math.floor(Math.min(a, b, 4) * (.5 + hash2(x >> 1, z >> 1, 82) * .6));        // thicker in the middle
    for (let k = 2; k <= deep + 1; k++) frame(x, top - k, z);
    set(x, top - 1, z, kind === 'hold' ? ((x + z) % 6 < 2 ? REDP : METAL) : plate(x, top, z));
  }
  // A lamp let into the deck at two corners, so that the piece shows against the dark.
  for (const [x, z] of [[x0 + 3, z0 + 3], [x1 - 4, z1 - 4]]) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(x + a, top - 1, z + b, CORE);
  if (kind === 'deck') for (let x = x0 + 3; x <= x1 - 3; x++) if (x % 4 === 0) fillBox(x, top, z0 + 1, x, top + 2, z0 + 1, (X, Y) => Y === top + 2 ? REDP : DARK);      // rail posts
  if (kind === 'engine') for (let x = x0 + 2; x <= x0 + 4; x++) for (let z = z0 + 3; z <= z1 - 3; z++) fillBox(x, top, z, x, top + 2 + (x === x0 + 3 ? 1 : 0), z, () => z % 3 === 0 ? DARK : HULL);      // a run of its casing
  if (kind === 'hold') fillBox(x0 + 2, top, z0 + 2, x0 + 4, top + 2, z0 + 5, (X, Y) => Y === top + 2 ? DARK : PLASTIC);                                                     // a case still strapped down
  if (kind === 'cabin') {                                                                          // two of its walls, and a bunk
    for (let x = x0 + 1; x <= x1 - 1; x++) for (let z = z0 + 1; z <= z1 - 1; z++) { if (z < z1 - 1 && x < x1 - 1 || x + z < x0 + z0 + d + 3) continue; for (let y = top; y < top + 3 + Math.floor(hash2(x, z, 78) * 7); y++) set(x, y, z, (x + z) % 5 === 0 ? DARK : HULL); }
    fillBox(x1 - 9, top, z1 - 5, x1 - 4, top + 1, z1 - 3, (X, Y) => Y === top + 1 ? PLASTIC : DARK);
  }
  if (kind === 'tank') {                                                                           // an air tank on its cradle, along the far edge
    const cx = Math.floor(LEVEL.tank[0]), cz = Math.floor(LEVEL.tank[2]);
    for (let x = cx - 7; x <= cx + 7; x++) for (let y = 0; y <= 6; y++) for (let b = -3; b <= 3; b++) if ((y - 3) ** 2 + b * b <= 11 - (Math.abs(x - cx) > 6 ? 5 : 0)) set(x, top + y, cz + b, Math.abs(x - cx) === 4 ? REDP : Math.abs(x - cx) > 6 ? DARK : HULL);
  }
}
// The saw: a disc of frame seven cubes thick, plated on both faces with spokes, rings and a lit band, and toothed round the rim.
function saw() {
  const { x0, x1, cz, cy, r } = LEVEL.saw;
  for (let y = 1; y < 62; y++) for (let z = cz - r - 6; z <= cz + r + 6; z++) {
    const dy = y - cy, dz = z - cz, far = Math.hypot(dy, dz), turn = Math.atan2(dz, dy) / 6.2832 * 46, tooth = turn - Math.floor(turn);
    if (far > r + tooth * 5) continue;
    const rim = far > r - 3;
    for (let x = x0; x <= x1; x++) {
      const face = x < x0 + 2 || x > x1 - 2;
      if (rim && (x < x0 + 2 || x > x1 - 2)) continue;                                             // the cutting edge is thinner than the plate
      if (!face || y < 5 || (y % 6 === 0 && z % 6 === 0)) { frame(x, y, z); continue; }
      const spoke = Math.abs(turn / 46 * 12 - Math.round(turn / 46 * 12)) * far < 1.4;
      set(x, y, z, Math.abs(far - r + 9) < 1 ? CORE : spoke || Math.abs(far - r + 24) < 1.5 ? DARK : METAL);
    }
  }
}
function cut() {
  for (const [x0, x1, z0, z1] of LEVEL.lips) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    const out = x1 < 518 ? x - 483 : 552 - x;                                                      // how far past the ship's own deck
    if (out > 3 + hash2(x < 518 ? 1 : 2, z >> 1, 83) * 5) continue;
    for (let y = FL - 4; y < FL - 1; y++) frame(x, y, z);
    set(x, FL - 1, z, z === z0 + 2 || z === z1 - 2 ? CORE : plate(x, FL, z));
  }
  for (const p of LEVEL.debris) floater(p);
  saw();
  // Scraps too small to stand on, well over and well under the way across.
  for (let k = 0; k < 26; k++) {
    const x = 486 + Math.floor(hash2(k, 1, 91) * 62), z = 14 + Math.floor(hash2(k, 2, 91) * 228), y = k % 2 ? 40 + Math.floor(hash2(k, 3, 91) * 18) : 1, n = 1 + Math.floor(hash2(k, 4, 91) * 3);
    if (Math.abs(x - 518) < 9) continue;
    frameBox(x, y, z, x + n, y, z + Math.floor(hash2(k, 5, 91) * 4));
  }
  // The ship's armoury, in the north end of the lock. The raiders got as far as setting a charge on its wall and laying a powder
  // trail back to cover. Nobody lit it. A spark or a blast on the powder will.
  const A = LEVEL.armoury;
  for (let x = 460; x <= 475; x++) for (let y = FL; y < RF; y++) for (const z of [A.wall, A.wall + 1]) set(x, y, z, x % 5 === 0 || y === FL + 9 ? DARK : METAL);
  fillBox(A.x - 1, FL + 1, A.wall + 2, A.x + 1, FL + 3, A.wall + 2, TNT);
  for (let z = A.wall + 3; z <= A.fuse; z++) { set(A.x, FL, z, GUN); if (z % 3 === 0) set(A.x + 1, FL, z, GUN); }
  fillBox(A.x - 1, FL, A.fuse + 1, A.x + 1, FL + 1, A.fuse + 2, (X, Y) => Y === FL + 1 ? REDP : DARK);              // the raiders' plunger box
  for (const z of [84, 85]) fillBox(462, FL, z, 473, FL + 7, z, (X, Y) => Y % 4 === 3 ? DARK : X % 4 === 2 ? 0 : METAL);    // racks along the back wall
  for (const [name, x, z, more] of [['crate', 462, 88], ['barrier', 464, 114, 1], ['crate', 562, 96], ['barrier', 566, 138, 1]])
    THINGS[name](x, z, more);
  for (const [x, z] of [[471, 88], [460, 168], [562, 86], [562, 168]]) lightPost(x, z, FL, 7);
}
function runBridge() {}                                         // level one's: there is no bridge to run out here

// ---- Engineering ----
// A relay the machines built to feed the field across the bow: a lit core on a dark foot. cy: the middle of its core.
function relay(n, tall) {
  const [x, cy, z] = LEVEL.relays[n].map(Math.floor), y0 = cy - (tall >> 1);
  fillBox(x - 2, y0 - 1, z - 2, x + 2, y0 - 1, z + 2, DARK);
  fillBox(x - 1, y0, z - 1, x + 1, y0 + tall - 1, z + 1, (X, Y, Z) => X === x && Z === z || (X - x) && (Z - z) ? CORE : DARK);
  fillBox(x - 1, y0 + tall, z - 1, x + 1, y0 + tall, z + 1, DARK);
  set(x, y0 + tall + 1, z, REDP);
  watch(x - 1, y0, z - 1, x + 1, y0 + tall - 1, z + 1, CORE);
}
function engineering() {
  // The coolant pool, with the first relay on an island in the middle of it.
  carve(600, FL - 3, 90, 632, FL - 1, 122); fillBox(600, FL - 3, 90, 632, FL - 1, 122, WATER);
  { const [x, , z] = LEVEL.relays[0].map(Math.floor); build(x - 2, FL - 3, z - 2, x + 2, FL - 1, z + 2, () => DARK); }
  relay(0, 5);
  { const [x, , z] = LEVEL.cells[2]; build(x - 1, FL - 3, z - 1, x + 3, FL - 1, z + 3, () => DARK); }              // a foot in the pool for the cracked cell
  // The reactor well: a pit with the reactor standing in it behind glass, steps down into it, and a catwalk across on four legs.
  const w = { x0: 640, x1: 680, z0: 106, z1: 150, y: 5 };
  carve(w.x0, w.y, w.z0, w.x1, FL - 1, w.z1);
  for (let i = 0; i < 7; i++) build(w.x0 + i * 2, w.y, w.z1 - 7, w.x0 + i * 2 + 1, FL - 1 - i, w.z1);
  fillBox(655, w.y, 124, 664, RF - 3, 133, (X, Y, Z) => X < 657 || X > 662 || Z < 126 || Z > 131 ? (X === 655 || X === 664 || Z === 124 || Z === 133 ? GLASS : 0) : CORE);
  for (const x of [646, 672]) for (const z of [113, 118]) fillBox(x, w.y, z, x + 1, FL - 3, z + 1, METAL);
  fillBox(w.x0, FL - 2, 112, w.x1, FL - 1, 120, METAL);
  for (let x = w.x0; x <= w.x1; x++) if (x % 3 === 0) for (const z of [112, 120]) set(x, FL, z, DARK);
  relay(1, 5);
  // Rails round the well, so that nobody walks into it by accident.
  for (let x = w.x0 - 1; x <= w.x1 + 1; x++) for (const z of [w.z0 - 1, w.z1 + 1]) for (let Y = FL; Y <= FL + 3; Y++) if (Y === FL + 3 || x % 6 === 0) set(x, Y, z, METAL);
  for (let z = w.z0; z <= w.z1; z++) for (const x of [w.x0 - 1, w.x1 + 1]) if (!(z >= 111 && z <= 121) && !(x < w.x0 && z > w.z1 - 9)) for (let Y = FL; Y <= FL + 3; Y++) if (Y === FL + 3 || z % 6 === 0) set(x, Y, z, METAL);
  // The crawlway under the deck in the south, with the third relay at its far end, and the steps down to it.
  const [hx, hz] = LEVEL.hatch;
  carve(hx, 4, hz, 728, 10, hz + 20);
  carve(hx, 4, hz, hx + 13, FL - 1, hz + 5);
  for (let i = 0; i < 7; i++) build(hx + i * 2, 4, hz, hx + i * 2 + 1, 10 - i, hz + 5);
  relay(2, 3);
  // Machinery: turbine blocks, coolant in glass, batteries of acid, fuel.
  for (const [x, z] of [[590, 158], [700, 88]]) fillBox(x, FL, z, x + 11, FL + 9, z + 9, (X, Y, Z) => onShell(X - x, Y - FL, Z - z, 12, 10, 10) ? ((X + Y) % 4 === 0 ? DARK : METAL) : 0);
  for (const [name, x, z, more, y] of [['tank', 586, 92, WATER], ['tank', 640, 90, ACID], ['tank', 690, 126, ACID], ['barrel', 612, 140], ['barrier', 628, 128, 1], ['pipe', 600, 168], ['barrier', 724, 120, 1], ['desk', 584, 110, 1], ['crate', 704, 164, 0, 4]])
    THINGS[name](x, z, more, y);
  for (const [x, z] of [[584, 124], [636, 100], [636, 156], [686, 100], [686, 156], [730, 112], [730, 142]]) lightPost(x, z);
  lightPost(722, 166, 4, 3);
}

// ---- The foundry ----
// A fabricator: a dark housing with a glass port in two sides and a vent in its top. Inside stands a ceramic crucible of molten
// metal, which is what it builds scrappers out of, and what lights it from within. It dies when the crucible has run out:
// cracked by bullets through a port, burst by a blast down the vent, or quenched to stone with water.
function fabricator(n) {
  const [x, z] = LEVEL.fabs[n];
  fillBox(x - 5, FL, z - 5, x + 5, FL + 11, z + 5, (X, Y, Z) => {
    const a = X - x + 5, b = Z - z + 5, y = Y - FL;
    if (onShell(a, y, b, 11, 12, 11)) {
      if (y > 1 && y < 8 && (b === 10 || b === 0) && a > 2 && a < 8) return GLASS;       // ports, north and south
      if (y === 11 && a > 3 && a < 7 && b > 3 && b < 7) return 0;                       // the vent
      return y === 9 && (a + b) % 2 === 0 ? CORE : (a + y + b) % 5 === 0 ? METAL : DARK;
    }
    if (a < 2 || a > 8 || b < 2 || b > 8 || y > 6) return 0;
    if (a === 2 || a === 8 || b === 2 || b === 8 || y === 1) return y === 6 ? DARK : BONE;      // the crucible, with a dark rim
    return y < 5 ? LAVA : 0;
  });
  watch(x - 2, FL + 2, z - 2, x + 2, FL + 4, z + 2, LAVA);
}
function foundry() {
  // What is left of the crew's cabins along both sides: thin plastic walls on dark posts.
  for (let x = 752; x <= 860; x += 36) for (const [za, zb] of [[82, 104], [152, 173]]) {
    for (let z = za; z <= zb; z++) for (let Y = FL; Y <= FL + 11; Y++) set(x, Y, z, Y === FL + 6 || z % 6 === 0 ? DARK : PLASTIC);
    const zf = za === 82 ? zb : za;
    for (let X = x + 1; X < x + 18 && X < 872; X++) if ((X - x) > 7) for (let Y = FL; Y <= FL + 11; Y++) set(X, Y, zf, Y === FL + 6 || X % 6 === 0 ? DARK : PLASTIC);
  }
  for (let n = 0; n < 3; n++) fabricator(n);
  // The melt: down the middle of the deck the machines have cut a trench to the keel plates, where what they strip from the ship
  // is brought to be dissolved. Steps go down into it at both ends. A causeway crosses its middle, with steps down either side,
  // and on the causeway stands the vat of acid they work with: glass, like everything that holds acid.
  const T = LEVEL.melt, [c0, c1] = T.cause;
  carve(T.x0, T.low, T.z0, T.x1, FL - 1, T.z1);
  build(c0, T.low, T.z0, c1, FL - 1, T.z1);
  for (let i = 0; i < FL - T.low - 1; i++) for (const x of [T.x0 + 2 * i, T.x1 - 2 * i - 1, c0 - 2 - 2 * i, c1 + 1 + 2 * i]) build(x, T.low, DOOR2.z0, x + 1, FL - 2 - i, DOOR2.z1);
  for (let x = T.x0; x <= T.x1; x++) for (const z of [T.z0 - 1, T.z1 + 1]) for (let Y = FL; Y <= FL + 2; Y++) if ((Y === FL + 2 || x % 4 === 0) && typeAt(at(x, Y, z)) === EMPTY) set(x, Y, z, METAL);
  { const [x0, z0, x1, z1] = T.vat; fillBox(x0, FL, z0, x1, FL + 12, z1, (X, Y, Z) => Y === FL || Y === FL + 12 ? PLASTIC : (X === x0 || X === x1) && (Z === z0 || Z === z1) ? DARK : X === x0 || X === x1 || Z === z0 || Z === z1 ? GLASS : Y < FL + 11 ? ACID : 0); }
  // The acid line under the roof down the middle, on hangers. It can be shot open over whatever is below.
  for (let x = 746; x <= 870; x++) {
    if (x % 16 === 8) { frameBox(x, 25, 126, x, RF - 1, 126); frameBox(x, 25, 130, x, RF - 1, 130); frameBox(x, 25, 126, x, 25, 130); }
    for (let Y = 26; Y <= 28; Y++) for (let z = 127; z <= 129; z++) set(x, Y, z, x > 746 && x < 870 && Y === 27 && z === 128 ? ACID : GLASS);
  }
  for (const [x, z] of [[788, 136], [828, 114]]) { build(x, T.low, z, x + 5, T.low + 3, z + 5, girder); THINGS.tank(x, z, ACID, T.low + 4); }
  // Coolant: a glass pipe of water runs in from the hull over each fabricator's vent. Shot open above the vent, it quenches the crucible.
  for (const [x, z] of LEVEL.fabs) {
    const z0 = z < 128 ? 82 : z - 3, z1 = z < 128 ? z + 3 : 173;
    for (let Z = z0; Z <= z1; Z++) {
      if (Z % 8 === 4) frameBox(x - 3, 25, Z, x + 2, 25, Z);
      for (let Y = 26; Y <= 29; Y++) for (let X = x - 2; X <= x + 1; X++) set(X, Y, Z, (Y === 27 || Y === 28) && (X === x - 1 || X === x) && Z > z0 && Z < z1 ? WATER : (Z - z0) % 6 === 0 ? DARK : GLASS);
    }
  }
  for (const [name, x, z, more, y] of [['barrier', 768, 114, 1, T.low], ['crate', 780, 120, 0, T.low], ['barrel', 830, 126, 0, T.low], ['barrier', 836, 114, 1, T.low], ['crate', 869, 138], ['desk', 760, 90], ['desk', 792, 164]])
    THINGS[name](x, z, more, y);
  for (const [x, z, y] of [[744, 104], [744, 150], [776, 138, T.low], [822, 138, T.low], [856, 116, T.low], [870, 148]]) lightPost(x, z, y);
}

// ---- The bridge ----
function bridge() {
  // The helm stands on a dais in the bow, under the front window.
  const h = LEVEL.helm.map(Math.floor);
  build(960, FL, 114, 992, FL + 2, 142);
  for (let i = 0; i < 3; i++) build(954 + i * 2, FL, 114, 955 + i * 2, FL + i, 142);
  fillBox(h[0] + 3, FL + 3, h[2] - 4, h[0] + 5, FL + 7, h[2] + 4, (X, Y, Z) => Y === FL + 7 ? CORE : Y === FL + 6 && Z % 2 === 0 ? REDP : DARK);
  watch(h[0] + 3, FL + 7, h[2] - 4, h[0] + 5, FL + 7, h[2] + 4, CORE);
  // Rows of stations facing the bow, and the captain's chair.
  for (const [name, x, z, more] of [['desk', 896, 100], ['desk', 896, 150], ['desk', 936, 110], ['desk', 936, 142], ['barrier', 900, 122, 1], ['barrier', 926, 136, 1]])
    THINGS[name](x, z, more);
  fillBox(966, FL + 3, 126, 969, FL + 8, 130, (X, Y, Z) => Y < FL + 5 ? DARK : X === 966 ? PLASTIC : 0);
  for (const [x, z] of [[884, 108], [884, 146], [920, 126], [950, 104], [950, 150]]) lightPost(x, z);
}

// ---- The crown ----
// The round room over the bridge, where the overseer stands. Its floor slab is the ship's roof, carried out past the sides; its wall,
// ribs and roof are ship's frame, with windows all round and a great round one overhead. Inside: a plinth in the middle, a
// terrace round the edge in two steps (the ring of current runs underneath it), cover, and four power cells close to the plinth.
const pane2 = (x, z) => { const far = crownFar2(x, z); return far < CROWN2.oculus && Math.abs(x - CROWN2.x) > 1 && Math.abs(z - CROWN2.z) > 1 && (far < 11.5 || far > 13.5); };
function crown() {
  const C = CROWN2, CF = C.y;
  for (let x = C.x - C.r; x <= C.x + C.r; x++) for (let z = C.z - C.r; z <= C.z + C.r; z++) {
    const far = crownFar2(x, z);
    if (far >= C.r) continue;
    frame(x, RF, z); frame(x, RF + 1, z);
    const turn = (Math.atan2(z - C.z, x - C.x) / 6.28319 + 1) * 24 % 1, arc = Math.min(turn, 1 - turn) * 6.28319 / 24 * far;      // arc: how far from the nearest rib
    // The roof, and the round window in the middle of it, in four quarters.
    const pane = pane2(x, z), lip = pane && !(pane2(x - 1, z) && pane2(x + 1, z) && pane2(x, z - 1) && pane2(x, z + 1));      // it rests on a lip of the frame all round
    for (let y = C.roof; y < C.roof + 2; y++) if (pane && !(lip && y === C.roof)) set(x, y, z, GLASS); else frame(x, y, z);
    if (far >= C.r - 3) { for (let y = CF - 1; y < C.roof; y++) if (far > C.r - 2.8 && arc > 1.6 && y >= CF + 7 && y <= CF + 18) { if (far >= C.r - 2.5) set(x, y, z, GLASS); } else frame(x, y, z); continue; }
    set(x, CF - 1, z, far < C.r - 4 && Math.abs(far - 48) < .7 ? CORE : plate(x, CF, z));
    if (far >= 50) { const top = CF + (far < 54 ? 2 : 5); for (let y = CF; y <= top; y++) set(x, y, z, y === top ? plate(x, y, z) : Math.round(arc) % 6 === 0 ? METAL : PLASTIC); }
    if (far < 7.5) for (let y = CF; y < CF + 3; y++) set(x, y, z, far > 6.5 && y === CF + 1 ? REDP : DARK);      // the plinth
  }
  // The stairs up from the bridge, and the openings they come up through, railed on three sides.
  for (const [x0, z0, z1] of LEVEL.stairs) {
    const last = CF - 1 - FL;
    carve(x0 + 10, RF, z0, x0 + 2 * last + 1, CF - 1, z1);
    for (let i = 0; i <= last; i++) build(x0 + 2 * i, FL, z0, x0 + 2 * i + 1, FL + i, z1);
    const rail = (x, y, z, along) => { if (y === CF + 4 || y === CF + 2 || along % 4 === 0) set(x, y, z, y === CF + 4 ? REDP : DARK); };      // five high: no machine steps over it
    for (let y = CF; y <= CF + 4; y++) {
      for (let x = x0 + 9; x <= x0 + 2 * last + 1; x++) for (const z of [z0 - 2, z0 - 1, z1 + 1, z1 + 2]) rail(x, y, z, x);
      for (let z = z0 - 2; z <= z1 + 2; z++) for (const x of [x0 + 8, x0 + 9]) rail(x, y, z, z);
    }
  }
  for (const [x, z] of [[866, 110], [866, 143], [936, 104], [936, 149]]) lightPost(x, z, CF, 9);
  for (const [name, x, z, more] of [['container', 874, 92], ['container', 872, 156], ['barrier', 876, 122, 1], ['barrier', 924, 124, 1], ['desk', 932, 124, 1], ['barrier', 893, 170], ['barrier', 893, 84], ['crate', 941, 126]])
    THINGS[name](x, z, more, CF);
}

// ---- Power cells and steam ----
// A power cell: a lit rod in a glass jar between two dark caps, with a red terminal on top. The jar is all that keeps it in.
// The page watches the jar: once it is broken the cell lets go of everything it holds (see mission2.js).
function powerCell([x, y, z, cracked]) {
  fillBox(x, y, z, x + 2, y, z + 2, DARK);
  fillBox(x, y + 1, z, x + 2, y + 4, z + 2, (X, Y, Z) => X === x + 1 && Z === z + 1 ? CORE : cracked && X === x && Y > y + 2 && Z < z + 2 ? 0 : GLASS);
  fillBox(x, y + 5, z, x + 2, y + 5, z + 2, DARK);
  set(x + 1, y + 6, z + 1, REDP);
  watch(x, y + 1, z, x + 2, y + 4, z + 2, GLASS);
}
// A steam pipe: a metal shell three cubes across with water under pressure down its middle. Where it has a sight glass, the shell
// is glass for three cubes and a red wheel sits on the side the room is on. Break the glass and the pipe blows steam into the
// room for a few seconds: it rises, hangs under the roof, and comes down again as water.
const JETS = [];
function steamPipe([x0, y0, z0, x1, y1, z1]) {
  // A pipe that runs level stands on legs, or it would simply fall: cut the legs and it does.
  if (y0 === y1) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if ((x0 === x1 ? z : x) % 8 === 4) for (let k = -1; k <= 1; k++) for (let y = y0 - 2; y > S2.keel; y--) {
    const i = at(x0 === x1 ? x + k : x, y, x0 === x1 ? z : z + k);
    if (typeAt(i) !== EMPTY) break;
    put(i, DARK);
  }
  for (let y = y0 - (y0 === y1 ? 1 : 0); y <= y1 + (y0 === y1 ? 1 : 0); y++) for (let z = z0 - (z0 === z1 ? 1 : 0); z <= z1 + (z0 === z1 ? 1 : 0); z++) for (let x = x0 - (x0 === x1 ? 1 : 0); x <= x1 + (x0 === x1 ? 1 : 0); x++) {
    const mid = (x0 !== x1 || x === x0) && (y0 !== y1 || y === y0) && (z0 !== z1 || z === z0), i = at(x, y, z);
    if (typeAt(i) === WALL) continue;
    put(i, mid ? WATER : (x + y + z) % 7 === 0 ? DARK : METAL);
  }
}
function sightGlass([x, y, z, dx, dz, axis]) {
  const a = axis === 0 ? [1, 0, 0] : axis === 1 ? [0, 1, 0] : [0, 0, 1];
  let lo = [x, y, z], hi = [x, y, z];
  for (let k = -1; k <= 1; k++) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
    const p = axis === 0 ? [x + k, y + u, z + v] : axis === 1 ? [x + u, y + k, z + v] : [x + u, y + v, z + k];
    lo = lo.map((q, n) => Math.min(q, p[n])); hi = hi.map((q, n) => Math.max(q, p[n]));
    if ((u || v) && typeAt(at(...p)) !== WALL) set(...p, GLASS);
  }
  for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {            // the wheel, on the face the room is on
    const p = axis === 1 ? [x + dx * 2 + (dx ? 0 : u), y + v, z + dz * 2 + (dz ? 0 : u)] : [x + dx * 2 + (axis === 0 ? u : 0), y + v, z + dz * 2 + (axis === 2 ? u : 0)];
    if (typeAt(at(...p)) === EMPTY) set(...p, REDP);
  }
  JETS.push({ n: watch(...lo, ...hi, GLASS), p: [x, y, z], d: [dx, dz], left: 0, done: false });
}
const JET_TICKS = 400;
function steamTick() {
  for (const j of JETS) {
    if (!j.done && tick % 8 === 0 && held(TARGETS[j.n]) < TARGETS[j.n][7] * .7) { j.done = true; j.left = JET_TICKS; }
    if (j.left <= 0) continue;
    j.left--;
    for (let k = 0; k < 4; k++) {                                           // a cone out of the break, into the room
      const r = rnd(j.n * 8 + k, 40 + (tick & 1023)), out = 2 + (r & 15) * .6, side = ((r >>> 4 & 31) - 15.5) * out / 22, up = ((r >>> 9 & 31) - 9) * out / 30;
      const x = Math.round(j.p[0] + j.d[0] * out + j.d[1] * side), y = Math.round(j.p[1] + up), z = Math.round(j.p[2] + j.d[1] * out + j.d[0] * side);
      if (y < 2 || y > MAPH - 2 || x < 2 || z < 2 || x > MAPW - 3 || z > MAPD - 3) continue;
      const i = at(x, y, z);
      if (typeAt(i) === EMPTY) put(i, STEAM);
    }
  }
}
function power() {
  JETS.length = 0;
  for (const c of LEVEL.cells) powerCell(c);
  for (const p of LEVEL.pipes) steamPipe(p);
  for (const s of LEVEL.steam) sightGlass(s);
}

// ---- Breaches ----
// The outer wall is cut into bays, between the ribs. A hole right through a bay lets the room's air out: for a few seconds everything
// loose in the room is dragged to the hole and through it, fire and smoke go out, and then an emergency field closes the hole.
// kind 0: a side wall (side -1 north, 1 south). kind 1: a pane of the roof. kind 2: the bridge's front window.
const BAYS = [], VENTS = [], VENT_TICKS = 165;      // how long a hole stays open: 2.75 seconds
function findBays() {
  BAYS.length = 0;
  for (let x = S2.x0; x < S2.x1 - 2; x = (x >> 4) + 1 << 4) {
    const room = ROOMS2[roomAt2(x + 8)];
    if (!room || torn(x)) continue;
    const x0 = Math.max(room[1], x + (x % 16 < 2 ? 2 - x % 16 : 0)), x1 = Math.min(room[2], S2.x1 - 3, x | 15);
    if (x1 - x0 >= 3) for (const side of [-1, 1]) BAYS.push({ kind: 0, side, x0, x1 });
  }
  for (let x = 320; x < 448; x += 16) for (let z = 96; z < 160; z += 16) BAYS.push({ kind: 1, x0: x + 3, x1: x + 14, z0: z + 3, z1: z + 14 });
  BAYS.push({ kind: 2 });
  // The crown: its round wall's windows, in sectors, and the glass in the middle of its roof, in quarters. Each is a list of pairs, inner cube and outer.
  const C = CROWN2, sectors = Array.from({ length: 24 }, () => []), panes = [[], [], [], []];
  for (let x = C.x - C.r; x <= C.x + C.r; x++) for (let z = C.z - C.r; z <= C.z + C.r; z++) {
    const far = crownFar2(x, z);
    if (far >= C.r - 2.5 && far < C.r - 1.5) { const X = Math.round(C.x + (x - C.x) / far * (far + 1)), Z = Math.round(C.z + (z - C.z) / far * (far + 1)), k = Math.floor((Math.atan2(z - C.z, x - C.x) / 6.28319 + 1) * 24) % 24; for (let y = C.y + 7; y <= C.y + 18; y++) if (typeAt(at(x, y, z)) === GLASS && typeAt(at(X, y, Z)) === GLASS) sectors[k].push([x, y, z, at(x, y, z), at(X, y, Z)]); }
    if (far < C.oculus && typeAt(at(x, C.roof, z)) === GLASS) panes[(x < C.x ? 0 : 1) + (z < C.z ? 0 : 2)].push([x, C.roof, z, at(x, C.roof, z), at(x, C.roof + 1, z)]);
  }
  for (const cells of [...sectors, ...panes]) if (cells.length) BAYS.push({ kind: 4, room: 6, cells });
}
const sideZ = (x, side, k) => side < 0 ? S2.zc - shipHalf2(x) + k : S2.zc + shipHalf2(x) - 1 - k;      // the k-th cube of the side wall, counted from outside
// The cubes of a bay, as lists that run from the inside face to the outside face. each(cells, x, y, z of the inner cube)
function bayHoles(b, each) {
  if (b.kind === 0) { for (let x = b.x0; x <= b.x1; x++) for (let y = FL + 4; y <= RF - 5; y++) each([at(x, y, sideZ(x, b.side, 1)), at(x, y, sideZ(x, b.side, 0))], x, y, sideZ(x, b.side, 1)); }
  else if (b.kind === 1) { for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) each([at(x, RF, z), at(x, RF + 1, z)], x, RF, z); }
  else if (b.kind === 4) for (const [x, y, z, i, j] of b.cells) each([i, j], x, y, z);
  else if (b.kind === 3) { for (const i of FIELDS.mouth) each([i, i], i & XM, i >> YS, i >> XB & ZM); }
  else { const hb = shipHalf2(S2.x1 - 1); for (let z = S2.zc - hb + 2; z < S2.zc + hb - 2; z++) for (let y = FL + 2; y <= RF - 3; y++) each([at(S2.x1 - 2, y, z), at(S2.x1 - 1, y, z)], S2.x1 - 2, y, z); }
}
let bayAt = 0, mouthOpen = false;
function breachTick() {
  // The hangar's mouth: with both emitters shot out the field drops, and stays down until the backup cuts in.
  if (!mouthOpen && tick % 16 === 0 && TARGETS.length > 1 && held(TARGETS[0]) < .3 * TARGETS[0][7] && held(TARGETS[1]) < .3 * TARGETS[1][7] && !VENTS.some(v => v.room === 0)) {
    mouthOpen = true;
    for (const i of FIELDS.mouth) if (typeAt(i) === FIELD) put(i, EMPTY);
    VENTS.push({ room: 0, x: S2.x0 + 1, y: FL + 8, z: S2.zc, out: [-1, 0, 0], left: VENT_TICKS * 2, bay: { kind: 3 } });
  }
  // A few bays are looked at each tick. Six cubes of hole, right through, is a breach.
  for (let n = 0; n < 6 && BAYS.length; n++) {
    const b = BAYS[bayAt = (bayAt + 1) % BAYS.length];
    if (b.vent || b.docked) continue;
    let holes = 0, sx = 0, sy = 0, sz = 0;
    bayHoles(b, (cells, x, y, z) => { if (passable(cells[0]) && passable(cells[1])) { holes++; sx += x; sy += y; sz += z; } });
    if (holes < 6) continue;
    const x = sx / holes, y = sy / holes, z = sz / holes, room = b.room || roomAt2(Math.round(x));
    if (room < 0 || VENTS.some(v => v.room === room)) continue;            // one hole at a time empties a room
    const out = b.kind === 0 ? [0, 0, b.side] : b.kind === 1 || (b.kind === 4 && y >= CROWN2.roof - 1) ? [0, 1, 0] : b.kind === 4 ? [(x - CROWN2.x) / CROWN2.r, 0, (z - CROWN2.z) / CROWN2.r] : [1, 0, 0];
    b.vent = { room, x, y, z, out, left: VENT_TICKS, bay: b };
    VENTS.push(b.vent);
  }
  for (let k = VENTS.length - 1; k >= 0; k--) {
    const v = VENTS[k], [, rx0, rx1] = ROOMS2[v.room];
    if (--v.left <= 0) {                                                  // the emergency field
      bayHoles(v.bay, cells => { if (passable(cells[0]) && passable(cells[1])) for (const i of cells) put(i, FIELD); });
      v.bay.vent = null; VENTS.splice(k, 1);
      continue;
    }
    const pull = Math.min(1, v.left / 45);
    // Loose cubes near the hole fly at it. Farther off, fire, smoke and steam simply go out.
    for (let n = 0; n < 1100; n++) {
      const r = rnd(n, 60 + (tick & 255)), near = n < 820, reach = near ? 22 : 70;
      const x = Math.round(v.x + ((r & 255) / 127.5 - 1) * reach), y = Math.round(v.y + ((r >>> 8 & 255) / 127.5 - 1) * (near ? 14 : 18)), z = Math.round(v.z + ((r >>> 16 & 255) / 127.5 - 1) * reach);
      if (x < rx0 || x > rx1 || !inShip2(x, y, z) || y < 1 || y > MAPH - 2 || (v.room === 6) !== (y > S2.top - 2)) continue;
      const i = at(x, y, z), t = typeAt(i);
      if (t === EMPTY || t === WALL || t === FIELD) continue;
      if (t === FIRE || t === SMOKE || t === STEAM || t === BURNOIL || t === EMBER) { put(i, t === BURNOIL ? OIL : EMPTY); continue; }
      if (!near || !(KIND[t] === POWDER || KIND[t] === LIQUID || t === LEAF || t === PLANT)) continue;      // and the leaves off the trees
      const dx = v.x - x, dy = v.y - y, dz = v.z - z, far = Math.hypot(dx, dy, dz) || 1, s = (.55 + (r >>> 24) / 600) * pull;
      fling(i, t, dx / far * s + v.out[0] * .25, dy / far * s + .12 + v.out[1] * .25, dz / far * s + v.out[2] * .25);
    }
    // Loose pieces: a tumbling body is tugged, and a resting one within reach is set going.
    if (tick % 4 === 0) {
      const tug = (px, py, pz) => { const dx = v.x - px, dy = v.y - py, dz = v.z - pz, far = Math.hypot(dx, dy, dz) || 1; return far > 60 || px < rx0 - 2 || px > rx1 + 2 ? null : [dx / far, dy / far, dz / far, (1 - far / 62) * pull]; };
      for (const b of bodies) { const a = tug(b.p[0], b.p[1], b.p[2]); if (a) { b.v[0] += a[0] * .1 * a[3]; b.v[1] += (a[1] * .1 + .02) * a[3]; b.v[2] += a[2] * .1 * a[3]; b.still = false; } }
      if (tick % 20 === 0) for (const c of chunks) {
        if (!c.id || c.cells.length < SMALLEST || c.cells.length > 1500 || kicks.has(c.id)) continue;
        const i = c.cells[c.cells.length >> 1], a = tug((i & XM) + .5, (i >> YS) + .5, (i >> XB & ZM) + .5);
        if (!a || a[3] < .25) continue;
        let m = 0; const skip = Math.max(1, c.cells.length >> 6);
        for (let q = 0; q < c.cells.length; q += skip) m += WEIGHT[typeAt(c.cells[q])] * skip;
        const f = Math.min(.5, 160 / m) * a[3];
        kicks.set(c.id, { v: [a[0] * f, a[1] * f + .12, a[2] * f], w: [a[2] * .03, 0, -a[0] * .03] });
        wake(i); c.rest = 0;
      }
    }
  }
}

// ---- The raiders' cutter ----
// A small ship that sets down on the garden's glass roof, on the beams round one pane, and docks: a collar under its belly seals
// against the glass, and the raiders cut the glass out inside the collar. The hole opens into the cutter, not into space, so the
// garden keeps its air. While it comes down it is drawn as bedrock (nothing falls, nothing can hit it); landed, it is hull plate.
// Every cube of it, as [x, y, z, material], h cubes above where it lands.
function cutterCells(h) {
  const [bx, bz] = LEVEL.cutter, out = [], y0 = RF + 2 + h;
  const x0 = bx - 2, x1 = bx + 19, z0 = bz + 2, z1 = bz + 15, hx0 = bx + 6, hx1 = bx + 11, hz0 = bz + 6, hz1 = bz + 11;
  for (const x of [bx, bx + 1, bx + 16, bx + 17]) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y0 + 1; y++) out.push([x, y, z, DARK]);       // skids, on the roof beams
  for (let x = hx0 - 1; x <= hx1 + 1; x++) for (let z = hz0 - 1; z <= hz1 + 1; z++) if (x < hx0 || x > hx1 || z < hz0 || z > hz1) for (let y = y0; y <= y0 + 1; y++) out.push([x, y, z, DARK]);   // the collar
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0 + 2; y <= y0 + 9; y++) {
    const a = x - x0, b = z - z0, c = y - y0 - 2, nose = Math.max(0, a - 17);                  // the nose draws in
    if (b < nose || b > 13 - nose) continue;
    const skin = a === 0 || a === 21 || b === nose || b === 13 - nose || c === 0 || c === 7;
    if (!skin) { if (c === 6 && a % 7 === 3 && (b === 6 || b === 7)) out.push([x, y, z, CORE]); continue; }      // lamps under its roof
    if (c === 0 && x >= hx0 && x <= hx1 && z >= hz0 && z <= hz1) continue;                      // the hatch in its floor
    let t = HULL;
    if (a === 0 && c > 1 && c < 6 && b > 2 && b < 11 && (b + c) % 2 === 0) t = CORE;              // engines, in the stern
    else if (a > 16 && c > 2 && c < 6) t = GLASS;                                               // the cockpit
    else if (a % 5 === 0 || c === 7 && (b === 0 || b === 13)) t = DARK;
    else if (c === 4) t = REDP;                                                                 // the raiders' stripe
    out.push([x, y, z, t]);
  }
  return out;
}
let cutterStage = -1, cutterAt = null, hatchWanted = false;
const CUTTER_HIGH = 20;                                         // how far up it first shows (the map's lid is not far above that)
function cutterTick() {
  if (cutterStage < 0 || tick % 8) return;
  if (cutterAt) for (const i of cutterAt) hollow(i, EMPTY);                                      // only what it drew itself
  const h = CUTTER_HIGH - cutterStage, cells = cutterCells(Math.max(0, h));
  if (h > 0) {
    cutterAt = [];
    for (const [x, y, z] of cells) { const i = at(x, y, z); if (typeAt(i) === EMPTY) { cell[i] = WALL; count[WALL]++; count[EMPTY]--; wake(i); cutterAt.push(i); } }      // nothing rests on it, so no search for loose pieces
    cutterStage++; return;
  }
  for (const [x, y, z, t] of cells) if (passable(at(x, y, z))) put(at(x, y, z), t);              // down: now it is a thing of plate, standing on the beams
  cutterStage = -1; cutterAt = null; solidsChanged = true;
  const [bx, bz] = LEVEL.cutter;
  for (const b of BAYS) if (b.kind === 1 && b.x0 === bx + 3 && b.z0 === bz + 3) b.docked = true;      // this pane no longer opens on space
  if (hatchWanted) cutterHatch();
}
// The glass inside the collar is cut out, and falls into the garden.
function cutterHatch() {
  const [bx, bz] = LEVEL.cutter;
  if (!BAYS.some(b => b.docked)) { hatchWanted = true; return; }                                 // not down yet: it is done the moment it docks
  hatchWanted = false;
  for (let x = bx + 6; x <= bx + 11; x++) for (let z = bz + 6; z <= bz + 11; z++) for (let y = RF; y <= RF + 1; y++) {
    const i = at(x, y, z);
    if (typeAt(i) !== GLASS) continue;
    if ((x + z) % 2 === 0) fling(i, GLASS, 0, -.3, 0); else put(i, EMPTY);
  }
}

// ---- What the ship does as time passes ----
let sweepAt = 0;
function levelTick() {
  rampTick(); breachTick(); steamTick(); cutterTick();
  for (let k = opening.length - 1; k >= 0; k--) {                           // fields that are going down, a row every other tick
    if (tick % 2) break;
    const f = opening[k].cells;
    let top = 0;
    for (const i of f) top = Math.max(top, i >> YS);
    for (let n = f.length - 1; n >= 0; n--) if (f[n] >> YS === top) { if (typeAt(f[n]) === FIELD) put(f[n], EMPTY); f.splice(n, 1); }
    if (!f.length) opening.splice(k, 1);
  }
  // Whatever has fallen off the ship is gone: the lowest two layers of the map are emptied a strip at a time.
  const strip = MAPW >> 5;
  for (let y = 1; y <= 2; y++) for (let z = 1; z < MAPD - 1; z++) { const row = at(sweepAt * strip, y, z); for (let i = Math.max(row, at(1, y, z)); i < row + strip && (i & XM) < MAPW - 1; i++) if (cell[i] & 255) put(i, EMPTY); }
  sweepAt = (sweepAt + 1) % 32;
  for (let k = debris.length - 1; k >= 0; k--) if (debris[k].y < 2.5) { count[debris[k].t]--; debris[k] = debris[debris.length - 1]; debris.pop(); }
}
function openGate() { dropField('door0'); }                                 // the hangar's inner door
function dropDome() { dropField('door6'); }                                 // the field across the bow, when the last relay dies
function lightBeacon() { }
// Is this cube part of the outer shell (the side walls, the roof, the stern and the bow), or outside the ship altogether?
const shellAt = (x, y, z) => inCrown2(x, y, z) ? y < CROWN2.y - 1 || y >= CROWN2.roof || crownFar2(x, z) > CROWN2.r - 3 : y >= RF || x < S2.x0 + 2 || x >= S2.x1 - 2 || z < S2.zc - shipHalf2(x) + 2 || z > S2.zc + shipHalf2(x) - 3;
// A cutting beam stands on cube c: it burns out that cube and the ones round it, whatever they are made of. Plastic, wood and glass
// go at once; metal takes a moment longer. It leaves the outer shell alone (a beam does not let the air out), and the two things
// the player cannot do without: the command key and the helm.
function beamCut({ c: [X, Y, Z], d = [0, 0, 0], r = 1.2 }) {
  const R = Math.ceil(r), keep = [TARGETS[WATCH2.key], TARGETS[WATCH2.helm]];
  for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) for (let a = -R; a <= R; a++) {
    const x = X + a, y = Y + b, z = Z + c;
    if (Math.hypot(a, b, c) > r || !inside(x, y, z) || shellAt(x, y, z)) continue;
    const i = at(x, y, z), t = typeAt(i);
    if (t === EMPTY || t === WALL || t === FIELD || KIND[t] === TIMED || KIND[t] === LIQUID) continue;
    if (keep.some(k => k && x >= k[0] && x <= k[3] && y >= k[1] && y <= k[4] && z >= k[2] && z <= k[5])) continue;
    const q = rnd(i, 70 + tick % 13);
    if (HARD[t] > .8 && q % 3) continue;
    if (t === TNT) { put(i, LIT, 3 + q % 5); continue; }
    put(i, q % 5 === 0 ? FIRE : EMPTY, q % 5 === 0 ? 4 : -1);                    // a glowing edge where it went through
  }
  blow(X, Y, Z, d[0], d[2]);                                                   // what it cuts loose falls away from it
}
// Things the page asks for by name: { k: 'act', what, ... }.
function levelAct(m) {
  if (m.what === 'cut') beamCut(m);
  if (m.what === 'dock' && cutterStage < 0 && !BAYS.some(b => b.docked)) cutterStage = 0;
  if (m.what === 'hatch') cutterHatch();
  if (m.what === 'field') (m.up ? raiseField : dropField)(m.name);
  if (m.what === 'take') { const [x0, y0, z0, x1, y1, z1, t] = TARGETS[m.n]; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (typeAt(at(x, y, z)) === t) put(at(x, y, z), EMPTY); }
}

function buildLevel() {
  clear();
  weakSpot = weakSpot2;
  CLIMBED.length = 0; TARGETS.length = 0; LIGHTS.length = 0; VENTS.length = 0; opening.length = 0; sweepAt = 0; bayAt = 0; mouthOpen = false; cutterStage = -1; cutterAt = null; hatchWanted = false;
  for (const k in FIELDS) delete FIELDS[k];
  FIELDS.mouth = [];
  COMMANDS.act = levelAct;
  hullShell(); crossWalls(); raiseField('mouth');
  hangar(); cargo(); garden(); cut(); engineering(); foundry(); bridge(); crown();
  power();                                                                  // after everything else: the page counts on the order of what is watched
  for (const [x, y, z] of LEVEL.cells) watch(x + 1, y + 1, z + 1, x + 1, y + 4, z + 1, CORE);          // the rod in each cell (WATCH2.rods)
  CORES.length = 0;
  for (const n of [...WATCH2.emitters, ...WATCH2.relays]) CORES.push(n);
  CORES.push(watch(657, 5, 126, 662, RF - 3, 131, CORE));                                             // the reactor
  for (const b of LIGHTS) CORES.push(watch(...b, CORE));
  findBays();
  for (const t of TARGETS) t[7] = Math.max(1, held(t));
  solidsChanged = true;
}
// What the page is told with every picture: how much is left of each thing watched (0 to 1), then every hole the ship is losing
// air through: room, x, y, z, and how much longer (0 to 1). Then the live cores.
function marks() {
  const out = [TARGETS.length];
  for (const t of TARGETS) out.push(held(t) / t[7]);
  out.push(VENTS.length);
  for (const v of VENTS) out.push(v.room, v.x, v.y, v.z, v.left / VENT_TICKS);
  // Then the cores that are live: which one (its place among the things watched), its middle, its top, its foot, half its width, how much is left.
  const live = [];
  for (const n of CORES) {
    const left = out[1 + n];
    if (left >= LIVE_UNDER || left < DEAD_UNDER) continue;
    const [x0, y0, z0, x1, y1, z1] = TARGETS[n];
    live.push(n, (x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, (z0 + z1 + 1) / 2, y1 + 1, y0, (x1 - x0 + 1) / 2, left);
  }
  out.push(live.length / 8, ...live);
  return out;
}
