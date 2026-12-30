// Level one: a ship down in a forest clearing. This file is joined to sim.js in the worker (and in the tests), where it
// builds the map out of cubes. The page loads it too, but only to read LEVEL: where things are.
// Everything is placed by rule from fixed numbers, so the map is the same every time.

const SHIP = { x: 128, z: 172, y: 8, long: 35 };            // its middle, the ground it sits on, and half its length. The ramp faces north (smaller z)
const LEVEL = {
  ship: SHIP,
  start: [128, 10, 150],                                    // the player, inside the cargo bay
  panel: [138.5, 13, 140.5],                                // the switch that lowers the ramp
  ramp: [128, 8, 132],                                      // the foot of the ramp
  core: [128, 16, 181],                                     // the reactor
  drop: [[128, 8, 118], [110, 8, 126], [146, 8, 126]],      // where supplies land
  spawns: [[128, 6], [44, 6], [212, 6], [6, 96], [249, 96]],        // x and z of the five ways in, through the ridge
  pond: [198, 130, 15]
};

// ---- Numbers that look random but never change ----
function hash2(x, z, s) {
  let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B) ^ Math.imul(s | 0, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hash3 = (x, y, z, s) => hash2(x + y * 977, z - y * 331, s);
function hills(x, z, size, s) {                             // smooth bumps, 0 to 1
  const X = Math.floor(x / size), Z = Math.floor(z / size), u = x / size - X, v = z / size - Z, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash2(X, Z, s) * (1 - a) + hash2(X + 1, Z, s) * a) * (1 - b) + (hash2(X, Z + 1, s) * (1 - a) + hash2(X + 1, Z + 1, s) * a) * b;
}
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- The ground ----
// top: the first cube of air in each column. bed: the first cube above bedrock. Between them is dirt with turf on top.
const GAPS = [[2, 128, 9], [2, 44, 7], [2, 212, 7], [0, 96, 8], [1, 96, 8]];     // side (0 west, 1 east, 2 north), place along it, half width
function lay(x, z) {
  let h = 5.5 + 3.5 * hills(x, z, 26, 1) + 1.2 * hills(x, z, 9, 2);
  // Level ground for the ship and round the pond.
  const pad = 1 - smooth(.8, 1.35, Math.hypot((x - SHIP.x) / 34, (z - SHIP.z + 6) / 52));
  const [px, pz, pr] = LEVEL.pond, shore = 1 - smooth(pr + 1, pr + 10, Math.hypot(x - px, z - pz));
  h += (SHIP.y - h) * Math.max(pad, shore);
  // The ridge round the map, cut through where the enemies come in.
  const e = Math.min(x, z, W - 1 - x, D - 1 - z);
  let rim = Math.max(0, (36 - e) / 36), way = 1;
  for (const [side, where, half] of GAPS) {
    const along = side === 2 ? x : z, near = side === 0 ? x : side === 1 ? W - 1 - x : z;
    if (near < 50) way = Math.min(way, smooth(half, half + 9, Math.abs(along - where)));
  }
  if (z > D - 40) way = Math.min(way, .45 + .55 * smooth(9, 20, Math.abs(x - SHIP.x)));        // the notch the ship cut on its way down
  rim *= way;
  h += rim * rim * (30 + 14 * hills(x, z, 11, 3));
  let soil = rim > .5 ? 0 : rim > .22 ? 2 : 4;
  const pond = Math.hypot(x - px, z - pz);
  if (pond < pr) { h = SHIP.y - 1 - 4.5 * (1 - (pond / pr) ** 2); soil = 0; }
  else if (pond < pr + 2.5) soil = 1;
  const top = Math.max(2, Math.min(H - 8, Math.round(h)));
  return [top, Math.max(1, top - soil)];
}
const tops = new Uint8Array(256 * 256), beds = new Uint8Array(256 * 256), used = new Uint8Array(256 * 256);       // used: something stands here already
const topAt = (x, z) => tops[x + z * 256];

function ground() {
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const [top, bed] = lay(x, z);
    tops[x + z * 256] = top; beds[x + z * 256] = bed;
    for (let y = 1; y < top; y++) {
      const i = at(x, y, z);
      if (y < bed) { cell[i] = WALL; count[WALL]++; count[EMPTY]--; }
      else put(i, y === top - 1 ? TURF : EARTH);
    }
  }
  const [px, pz, pr] = LEVEL.pond;
  for (let z = pz - pr; z <= pz + pr; z++) for (let x = px - pr; x <= px + pr; x++)
    for (let y = topAt(x, z); y < SHIP.y - 1; y++) if (Math.hypot(x - px, z - pz) < pr) put(at(x, y, z), WATER);
}
// Turns the dirt under something heavy into bedrock, so that it stands on firm ground.
function firm(x, z) {
  for (let y = beds[x + z * 256]; y < topAt(x, z); y++) { const i = at(x, y, z); put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; }
  beds[x + z * 256] = topAt(x, z);
}

// ---- The ship ----
// Positions are measured from its middle: x across, z along (the ramp is at -35, the nose at +35), y from the map's floor.
const halfWide = z => z <= 10 ? 13 : 13 - (z - 10) * 7 / 25;
const roof = z => z <= 10 ? 23 : 23 - Math.floor((z - 10) / 5);
function inHull(x, y, z, thin = 0) {
  const hw = halfWide(z) - thin, a = Math.abs(x);
  if (z < -SHIP.long + thin || z > SHIP.long - thin || a > hw) return false;
  return y >= SHIP.y + thin + Math.max(0, a - (hw - 3)) && y <= roof(z) - thin - Math.max(0, a - (hw - 4));
}
const DOOR = { half: 7, low: 10, high: 20 };
let doorCells = [], rampStage = -1;

function ship() {
  const S = (x, y, z, t) => put(at(SHIP.x + x, y, SHIP.z + z), t), L = SHIP.long;
  for (let z = -L - 1; z <= L + 1; z++) for (let x = -15; x <= 15; x++) if (inHull(x, SHIP.y, Math.max(-L, Math.min(L, z)))) firm(SHIP.x + x, SHIP.z + z);
  for (let z = -L; z <= L; z++) for (let x = -14; x <= 14; x++) for (let y = SHIP.y; y <= 24; y++) {
    if (!inHull(x, y, z)) continue;
    const skin = !inHull(x, y, z, 2) || y < SHIP.y + 2, a = Math.abs(x);
    if (!skin) continue;
    let t = HULL;
    if (y === SHIP.y) t = METAL;
    else if ((z + 70) % 9 === 0 && y > SHIP.y + 1) t = DARK;                                          // ribs
    else if (z >= 22 && y >= 15) t = GLASS;                                                           // the cockpit
    else if (z >= -29 && z <= -9 && y >= 15 && y <= 18 && a >= halfWide(z) - 2 && (z + 70) % 9 > 1) t = GLASS;     // side windows
    else if (a <= 3 && y > 20 && z >= -29 && z <= -5 && (z + 70) % 9 > 1) t = GLASS;                  // skylights
    else if (y === 13 || y === 14) t = a >= halfWide(z) - 2 && z < 22 ? DARK : t;                     // a dark band along each side
    S(x, y, z, t);
  }
  // Walls across the inside, each with a doorway.
  for (const [z, half] of [[0, 4], [18, 3]]) for (let d = 0; d < 2; d++) for (let x = -13; x <= 13; x++) for (let y = SHIP.y + 2; y <= 22; y++)
    if (inHull(x, y, z + d, 2) && !(Math.abs(x) <= half && y <= 19)) S(x, y, z + d, Math.abs(x) <= half + 1 || y === 20 ? DARK : METAL);
  // The door in the back wall. It is listed so that it can be used away row by row.
  doorCells = []; rampStage = -1;
  for (let z = -L; z <= -L + 1; z++) for (let x = -DOOR.half - 1; x <= DOOR.half + 1; x++) for (let y = DOOR.low; y <= DOOR.high + 1; y++) {
    const frame = Math.abs(x) > DOOR.half || y > DOOR.high;
    S(x, y, z, frame ? DARK : HULL);
    if (!frame) doorCells.push(at(SHIP.x + x, y, SHIP.z + z));
  }
  for (const y of [14, 15]) for (let x = -DOOR.half; x <= DOOR.half; x++) S(x, y, -L, x % 4 === 0 ? REDP : DARK);     // warning stripe
  // The reactor: a glowing core on a metal foot, held from above.
  for (let x = -4; x <= 4; x++) for (let z = 5; z <= 13; z++) for (const y of [10, 11]) S(x, y, z, Math.abs(x) === 4 || z === 5 || z === 13 ? DARK : METAL);
  for (let x = -2; x <= 2; x++) for (let z = 7; z <= 11; z++) for (let y = 12; y <= 19; y++) if (Math.abs(x) + Math.abs(z - 9) < 4) S(x, y, z, CORE);
  for (let x = -3; x <= 3; x++) for (let z = 6; z <= 12; z++) for (const y of [20, 21]) S(x, y, z, METAL);
  for (const [x, z] of [[-4, 5], [4, 5], [-4, 13], [4, 13]]) for (let y = 12; y <= 21; y++) S(x, y, z, DARK);
  // Cockpit: two seats and a desk under the glass.
  for (const x of [-4, 3]) { for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { S(x + a, 10, 25 + b, DARK); S(x + a, 11, 25 + b, DARK); } for (let y = 12; y <= 15; y++) for (let a = 0; a < 2; a++) S(x + a, y, 25, DARK); }
  for (let x = -5; x <= 5; x++) for (let y = 10; y <= 12; y++) for (const z of [29, 30]) if (inHull(x, y, z, 2)) S(x, y, z, y === 12 ? PLASTIC : METAL);
  // Lockers along the cargo bay, and the switch by the door.
  for (const x of [-11, 10]) for (let z = -22; z <= -12; z++) for (let y = 10; y <= 13; y++) for (let a = 0; a < 2; a++) S(x + a, y, z, z % 4 === 0 ? DARK : METAL);
  for (let y = 10; y <= 14; y++) for (const [x, z] of [[10, -32], [11, -32], [10, -31], [11, -31]]) S(x, y, z, y === 14 ? REDP : y === 13 ? CORE : DARK);
  // Wings, the engine that is left, and the stump of the one that tore off.
  for (let z = -8; z <= 14; z++) for (let x = 13; x <= 27 - Math.max(0, z - 2) * .6; x++) for (const y of [15, 16]) for (const s of [-1, 1]) S(s * x, y, z, x > 24 - Math.max(0, z - 2) * .6 ? DARK : HULL);
  for (let z = -L; z <= -14; z++) for (let x = 14; x <= 20; x++) for (let y = 10; y <= 16; y++) {
    const shell = x === 14 || x === 20 || y === 10 || y === 16 || z === -14;
    if (shell || z <= -L + 1) S(-x, y, z, z <= -L + 1 ? (shell ? DARK : EMBER) : HULL);
    if (z > -20 && (shell || z === -19) && x < 18) S(x, y, z, z === -19 ? DARK : HULL);
  }
  for (let z = -14; z <= -8; z++) for (let x = 14; x <= 19; x++) for (const s of [-1, 1]) S(s * x, 14, z, DARK);     // what holds the engines to the wings
  // A mast on the roof.
  for (let y = 24; y <= 33; y++) S(8, y, -20, METAL);
  for (let x = 6; x <= 10; x++) for (let z = -22; z <= -18; z++) if (Math.abs(x - 8) + Math.abs(z + 20) === 2) S(x, 34, z, DARK); else if (Math.abs(x - 8) + Math.abs(z + 20) < 2) S(x, 33, z, METAL);
}

// The door comes down a row at a time and the ramp grows out in front of it.
function lowerRamp() { if (rampStage < 0) rampStage = 0; }
function levelTick() {
  if (rampStage < 0 || rampStage > 72 || tick % 2) return;
  const row = DOOR.high - Math.floor(rampStage / 6);
  if (rampStage % 6 === 0 && row >= DOOR.low) for (const i of doorCells) if (i >> YS === row) put(i, EMPTY);
  const k = Math.floor(rampStage / 8) + 1, z = SHIP.z - SHIP.long - k;                               // one more strip of ramp
  if (rampStage % 8 === 0 && k <= 8) for (let x = -DOOR.half; x <= DOOR.half; x++) {
    firm(SHIP.x + x, z);
    for (let y = SHIP.y; y < SHIP.y + 2 - Math.floor((k - 1) / 4); y++) { const i = at(SHIP.x + x, y, z); if (passable(i) || KIND[typeAt(i)] === POWDER || typeAt(i) === TURF || typeAt(i) === EARTH) put(i, Math.abs(x) === DOOR.half ? DARK : HULL); }
  }
  rampStage++;
}

// ---- Trees, rocks and ruins ----
function clearOf(x, z, r) {                                  // is this spot free of the ship, the pond, the ways in and the open ground by the ramp?
  if (Math.hypot((x - SHIP.x) / (30 + r), (z - SHIP.z) / (46 + r)) < 1) return false;
  if (Math.abs(x - SHIP.x) < 15 + r && z > 92 && z < 140) return false;
  if (Math.hypot(x - LEVEL.pond[0], z - LEVEL.pond[1]) < LEVEL.pond[2] + 4 + r) return false;
  for (const [side, where, half] of GAPS) { const along = side === 2 ? x : z, near = side === 0 ? x : side === 1 ? W - 1 - x : z; if (near < 56 && Math.abs(along - where) < half + r) return false; }
  return x > 8 && z > 8 && x < W - 9 && z < D - 9;
}
function tree(x, z, k) {
  const wide = hash2(x, z, 11) < .3 ? 3 : 2, base = topAt(x, z), tall = Math.min(56 - base, Math.round(18 + 13 * hash2(x, z, 12))), round = hash2(x, z, 13) < .28;
  for (let a = -1; a <= wide; a++) for (let b = -1; b <= wide; b++) firm(x + a, z + b);
  for (let a = 0; a < wide; a++) for (let b = 0; b < wide; b++)                                    // rooted two cubes deep in bedrock, so only cutting it fells it
    for (let y = Math.max(1, topAt(x + a, z + b) - 2); y < base + tall; y++) hollow(at(x + a, y, z + b), WOOD);
  // Leaves grow outward from the trunk, so every one of them hangs on to the tree.
  const from = base + (round ? Math.round(tall * .5) : 6 + Math.round(4 * hash2(x, z, 14))), to = base + tall + 2, cx = x + wide / 2 - .5, cz = z + wide / 2 - .5;
  const reach = y => round ? Math.sqrt(Math.max(0, 1 - ((y - (from + to) / 2) / ((to - from) / 2)) ** 2)) * (tall * .28 + 2) : (1 - (y - from) / (to - from)) * (4.2 + wide) * ((y - from) % 5 < 3 ? 1 : .7) + .9;
  const list = [];
  for (let y = from; y < base + tall; y++) list.push(at(x, y, z));
  for (let h = 0; h < list.length; h++) for (let j = 0; j < 6; j++) {
    const n = list[h] + D6[j], X = n & XM, Z = n >> XB & ZM, Y = n >> YS;
    if (Y < from || Y > to || typeAt(n) !== EMPTY || Math.hypot(X - cx, Z - cz) > reach(Y) || hash3(X, Y, Z, 15 + k) > .66) continue;
    put(n, LEAF); list.push(n);
  }
}
function boulder(x, z, k) {
  const rx = 3.5 + 4.5 * hash2(x, z, 21), ry = 3 + 3 * hash2(x, z, 22), rz = 3.5 + 4.5 * hash2(x, z, 23), cy = topAt(x, z) + ry * .35;
  for (let Z = Math.floor(-rz); Z <= rz; Z++) for (let X = Math.floor(-rx); X <= rx; X++) {
    const flat = (X / rx) ** 2 + (Z / rz) ** 2;
    if (flat > 1 || x + X < 2 || z + Z < 2 || x + X > W - 3 || z + Z > D - 3) continue;
    if (flat < .3) firm(x + X, z + Z);
    for (let y = Math.max(1, Math.floor(cy - ry)); y <= cy + ry; y++) {
      const i = at(x + X, y, z + Z), t = typeAt(i);
      if (flat + ((y - cy) / ry) ** 2 + .25 * (hash3(X, y, Z, 24 + k) - .5) < 1 && (t === EMPTY || t === EARTH || t === TURF)) put(i, STONE);
    }
  }
}
function ruins(x, z) {
  for (let a = -20; a <= 20; a++) for (let b = -20; b <= 20; b++) used[x + a + (z + b) * 256] = 1;
  const post = (px, pz, tall) => {                           // set two cubes into the bedrock, like the trees
    for (let a = -1; a <= 3; a++) for (let b = -1; b <= 3; b++) firm(px + a, pz + b);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let y = Math.max(1, topAt(px + a, pz + b) - 2); y < topAt(px, pz) + tall; y++) hollow(at(px + a, y, pz + b), STONE);
    return topAt(px, pz) + tall;
  };
  const spots = [];
  for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 + .3, px = Math.round(x + Math.cos(a) * 14), pz = Math.round(z + Math.sin(a) * 14); spots.push([px, pz, post(px, pz, k === 3 ? 7 : k === 5 ? 11 : 15)]); }
  for (const k of [0, 6]) {                                  // two lintels still lie across the tops
    const [ax, az, ya] = spots[k], [bx, bz, yb] = spots[k + 1 === 7 ? 0 : k + 1], n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)), ay = Math.max(ya, yb);
    for (const [px, pz, from] of [[ax, az, ya], [bx, bz, yb]]) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let y = from; y < ay; y++) put(at(px + a, y, pz + b), STONE);
    for (let s = 0; s <= n; s++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (const y of [ay, ay + 1]) { const i = at(Math.round(ax + (bx - ax) * s / n) + a, y, Math.round(az + (bz - az) * s / n) + b); if (typeAt(i) === EMPTY) put(i, STONE); }
  }
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { firm(x + a, z + b); for (let y = topAt(x + a, z + b); y < topAt(x, z) + (Math.abs(a) < 3 && Math.abs(b) < 3 ? 3 : 1); y++) put(at(x + a, y, z + b), STONE); }
}

// ---- Props ----
// A loose thing made of several materials. what(x, y, z) says which material each cube of its box is, or 0 for none.
// It becomes one piece that only rests where it is, so bullets and blasts can knock it about.
function prop(x, z, w, h, d, what, liquid) {
  let y = 0;
  for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) y = Math.max(y, topAt(x + a, z + b));
  for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) {   // level ground under it
    for (let Y = topAt(x + a, z + b); Y < y; Y++) { const i = at(x + a, Y, z + b); if (typeAt(i) === EMPTY) put(i, Y === y - 1 ? TURF : EARTH); }
    tops[x + a + (z + b) * 256] = Math.max(y, topAt(x + a, z + b));
  }
  while (y < H - h - 2) {                                    // on top of whatever is already there
    let free = true;
    for (let Y = 0; Y < h && free; Y++) for (let b = 0; b < d && free; b++) for (let a = 0; a < w; a++) if (what(a, Y, b) && typeAt(at(x + a, y + Y, z + b)) !== EMPTY) { free = false; break; }
    if (free) break;
    y++;
  }
  for (let a = -5; a < w + 5; a++) for (let b = -5; b < d + 5; b++) used[x + a + (z + b) * 256] = 1;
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
const shell = (a, y, b, w, h, d) => a === 0 || b === 0 || a === w - 1 || b === d - 1 || y === 0 || y === h - 1;
const PROPS = {
  crate: (x, z) => prop(x, z, 5, 5, 5, (a, y, b) => (a === 0 || a === 4) && (b === 0 || b === 4) || ((y === 0 || y === 4) && (a === 0 || a === 4 || b === 0 || b === 4)) ? DARK : PLASTIC),
  woodCrate: (x, z) => prop(x, z, 6, 5, 6, (a, y, b) => shell(a, y, b, 6, 5, 6) ? WOOD : 0),
  pallet: (x, z) => prop(x, z, 8, 3, 8, (a, y, b) => y === 1 ? (a % 7 === 0 || a === 3 || a === 4 ? WOOD : 0) : (b % 2 === 0 || y === 0 && b % 7 === 0 ? WOOD : 0)),
  barrel: (x, z) => prop(x, z, 4, 6, 4, (a, y, b) => { const corner = (a === 0 || a === 3) && (b === 0 || b === 3), mid = a > 0 && a < 3 && b > 0 && b < 3; return corner ? 0 : mid ? (y === 2 ? TNT : y === 0 || y === 5 ? REDP : y < 5 ? OIL : REDP) : y === 1 || y === 4 ? DARK : REDP; }),
  drum: (x, z) => prop(x, z, 4, 6, 4, (a, y, b) => { const corner = (a === 0 || a === 3) && (b === 0 || b === 3), mid = a > 0 && a < 3 && b > 0 && b < 3; return corner ? 0 : mid && y > 0 && y < 5 ? OIL : PLASTIC; }),
  tank: (x, z, t) => prop(x, z, 6, 8, 6, (a, y, b) => y === 0 || y === 7 ? PLASTIC : shell(a, y, b, 6, 8, 6) ? GLASS : y < 6 ? t : 0),
  container: (x, z, turned) => { const w = turned ? 9 : 18, d = turned ? 18 : 9; return prop(x, z, w, 9, d, (a, y, b) => { const u = turned ? b : a, v = turned ? a : b; return u === 17 ? 0 : !shell(u, y, v, 18, 9, 9) ? 0 : u % 4 === 0 && y > 0 && y < 8 ? DARK : METAL; }); },
  barrier: (x, z, turned) => { const w = turned ? 3 : 11, d = turned ? 11 : 3; return prop(x, z, w, 5, d, (a, y, b) => { const v = turned ? a : b; return y === 0 || v === 1 ? (y === 4 ? DARK : METAL) : 0; }); },
  log: (x, z, turned) => prop(x, z, turned ? 3 : 15, 3, turned ? 15 : 3, () => WOOD),
  // A stone wall with a toothed top: the cover that lasts longest.
  wall: (x, z, turned) => prop(x, z, turned ? 3 : 15, 7, turned ? 15 : 3, (a, y, b) => y < 5 || (turned ? b : a) % 4 < 2 ? STONE : 0),
  // A wooden watchtower: four legs, a deck to stand on, a rail. Shoot the legs out and it comes down.
  tower: (x, z) => prop(x, z, 9, 16, 9, (a, y, b) => {
    const side = a < 2 || a > 6, end = b < 2 || b > 6, rim = a === 0 || a === 8 || b === 0 || b === 8;
    if (y < 11) return (side && end) || (y === 5 && (side || end)) ? WOOD : 0;
    if (y < 13) return WOOD;
    return rim && (y === 15 || (a + b) % 4 === 0) ? WOOD : 0;
  }),
  // A sheet of glass tilted at the sun on a metal post.
  solar: (x, z) => prop(x, z, 12, 10, 8, (a, y, b) => {
    const h = 5 + Math.floor(b / 2);
    if (y === h || (b % 2 === 1 && y === h + 1)) return a === 0 || a === 11 || b === 0 || b === 7 ? DARK : GLASS;
    return a >= 5 && a <= 6 && b >= 3 && b <= 4 && y < h ? METAL : 0;
  }),
  // A plastic tent, open at one end. It melts.
  tent: (x, z) => prop(x, z, 12, 8, 9, (a, y, b) => {
    const h = 7 - Math.floor(Math.abs(a - 5.5) * 1.2);
    if (y > h) return 0;
    return y >= h - 1 || (b === 8 && y < h) ? (a === 0 || a === 11 || (b % 4 === 0 && y >= h - 1) ? DARK : PLASTIC) : 0;
  })
};
const LAYOUT = [
  // Inside the cargo bay.
  ['crate', 120, 146], ['crate', 120, 152], ['crate', 121, 147], ['crate', 131, 158], ['woodCrate', 130, 147], ['drum', 121, 164], ['crate', 131, 165],
  // The line in front of the ramp.
  ['barrier', 108, 124], ['barrier', 137, 124], ['barrier', 122, 112], ['barrier', 98, 132, 1], ['barrier', 158, 132, 1],
  ['container', 88, 138, 1], ['container', 144, 96], ['crate', 114, 128], ['crate', 110, 131], ['crate', 143, 129], ['woodCrate', 146, 136], ['pallet', 102, 118],
  ['barrel', 150, 116], ['barrel', 84, 132], ['barrel', 128, 96], ['barrel', 60, 112], ['barrel', 186, 104], ['barrel', 132, 62], ['barrel', 100, 70], ['barrel', 168, 152],
  ['drum', 154, 116], ['drum', 92, 126], ['drum', 176, 122],
  ['tank', 140, 112, 11], ['tank', 104, 104, 8], ['tank', 64, 84, 11], ['tank', 176, 74, 11],
  ['log', 112, 84], ['log', 150, 78, 1], ['log', 80, 100, 1], ['log', 176, 90], ['woodCrate', 120, 100], ['pallet', 140, 92], ['crate', 160, 124], ['crate', 96, 110],
  // Stone walls, watchtowers, solar sheets and tents: something of every material in every direction.
  ['wall', 112, 108], ['wall', 132, 106], ['wall', 84, 116, 1], ['wall', 170, 130, 1], ['wall', 120, 74], ['wall', 196, 96, 1], ['wall', 52, 100, 1],
  ['tower', 96, 84], ['tower', 160, 84], ['solar', 156, 142], ['solar', 70, 140], ['solar', 118, 58], ['solar', 200, 70],
  ['tent', 60, 120], ['tent', 182, 56], ['tent', 34, 70],
  ['barrel', 128, 40], ['barrel', 70, 60], ['barrel', 190, 46], ['barrel', 30, 96], ['barrel', 222, 100], ['barrel', 110, 92], ['drum', 146, 108], ['drum', 76, 96]
];

// The engine that tore off: a broken shell lying in the clearing with burning fuel round it.
function wreck(x, z) {
  const y0 = topAt(x, z);
  for (let a = -6; a < 30; a++) for (let b = -8; b < 18; b++) used[x + a + (z + b) * 256] = 1;
  for (let a = 0; a < 20; a++) for (let b = 0; b < 8; b++) for (let y = 0; y < 8; y++) {
    const ring = b === 0 || b === 7 || y === 0 || y === 7, torn = hash3(a, y, b, 31) < .12 + a * .03;
    if (!ring || torn) continue;
    const i = at(x + a, y0 + y - 1, z + b + Math.floor(a / 6));
    if (typeAt(i) === EMPTY || typeAt(i) === TURF || typeAt(i) === EARTH) put(i, a < 3 ? DARK : HULL);
  }
  for (let k = 0; k < 40; k++) { const px = x + 4 + Math.floor(hash2(k, 1, 32) * 22), pz = z - 4 + Math.floor(hash2(k, 2, 32) * 16), i = at(px, topAt(px, pz), pz); if (typeAt(i) === EMPTY) put(i, k % 3 ? OIL : EMBER); }
}

function buildLevel() {
  clear();
  used.fill(0);
  ground();
  ship();
  ruins(66, 86);
  wreck(170, 112);
  for (const [name, x, z, extra] of LAYOUT) PROPS[name](x, z, extra);
  let k = 0;
  for (let gz = 0; gz < 16; gz++) for (let gx = 0; gx < 16; gx++) {
    const x = gx * 16 + 2 + Math.floor(hash2(gx, gz, 41) * 11), z = gz * 16 + 2 + Math.floor(hash2(gx, gz, 42) * 11), far = Math.hypot(x - 128, z - 112);
    if (!clearOf(x, z, 3) || used[x + z * 256] || topAt(x, z) > 24 || hash2(gx, gz, 43) > (far < 34 ? .2 : .8)) continue;
    tree(x, z, k++);
  }
  for (let n = 0; n < 22; n++) {
    const x = 16 + Math.floor(hash2(n, 3, 44) * 224), z = 16 + Math.floor(hash2(n, 4, 44) * 190);
    if (clearOf(x, z, 8) && !used[x + z * 256] && topAt(x, z) < 16 && typeAt(at(x, topAt(x, z) + 3, z)) === EMPTY) boulder(x, z, n);
  }
  // Fire in the notch behind the nose, where the ship came down.
  for (let n = 0; n < 60; n++) { const x = 114 + Math.floor(hash2(n, 5, 45) * 28), z = 214 + Math.floor(hash2(n, 6, 45) * 26), i = at(x, topAt(x, z), z); if (typeAt(i) === EMPTY) put(i, n % 4 ? EMBER : DARK); }
  LEVEL.coreCubes = coreLeft();
}
// How much of the reactor is still where it was built. Pieces knocked out of it do not count.
function coreLeft() {
  let n = 0;
  for (let y = 12; y <= 19; y++) for (let z = 7; z <= 11; z++) for (let x = -2; x <= 2; x++) if (typeAt(at(SHIP.x + x, y, SHIP.z + z)) === CORE) n++;
  return n;
}
