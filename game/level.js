// Level one: a ship down in a forest clearing. This file is joined to sim.js in the worker (and in the tests), where it
// builds the map out of cubes. The page loads it too, but only to read LEVEL: where things are.
// Everything is placed by rule from fixed numbers, so the map is the same every time.

// The map's size in cubes: east-west, up, north-south. Level three's map is twice as high as the others: the page sets TALL before
// this file when that level is the one to show (see index.html), and the page is loaded afresh to change between the two.
const TALL_MAP = typeof TALL !== 'undefined' && TALL;      // level three's page: a square map twice as high (512 x 128 x 512)
const MAPW = TALL_MAP ? 512 : 1024, MAPH = TALL_MAP ? 128 : 64, MAPD = TALL_MAP ? 512 : 256;
const SHIP = { x: 70, z: 172, y: 8, long: 35 };             // its middle, the ground it sits on, and half its length. The ramp faces north (smaller z)
const POND = [176, 112, 15];
// The three ridges that cross the valley, west to east. The first and the last have no gap: a worm bore runs under each. The second has the gate.
// bulge: between these z the ridge is a mountain, this much wider on each side and centred on x = mid: there is room in it for a bore to wind.
const PASS = { x: 290, z: 50, half: -20, wide: 25, bulge: { from: 58, to: 166, wide: 39, mid: 290 } }, GATE = { x: 702, z: 84, half: 8, wide: 5 },
  PASS2 = { x: 870, z: 200, half: -20, wide: 20, bulge: { from: 90, to: 238, wide: 37, mid: 866 } };
// The bores of the ancient worm: x, height of the floor, z. Each winds south or north through its mountain to a chamber, turns, and winds
// back on the other side of it, about 270 cubes from mouth to mouth. Two stretches side by side keep 36 or more between their lines.
// The first runs from the crash site to the Ironwood. The second runs from the boneyard to the beacon's hill, and has fallen in at two places.
const BORE_R = 12;                                          // how wide the worm was, from its middle to its skin
const BORE = [[242, 8, 50], [256, 6, 48], [268, 4, 55], [277, 3, 70], [266, 4, 86], [276, 6, 102], [265, 9, 118], [271, 7, 136], [289, 4, 149], [307, 5, 137], [303, 8, 119], [314, 6, 103], [304, 3, 87], [315, 4, 71], [310, 6, 56], [321, 7, 47], [336, 8, 47]], DEN = [289, 4, 149];
const BORE2 = [[826, 8, 200], [839, 6, 203], [851, 4, 198], [852, 4, 183], [841, 6, 168], [852, 9, 152], [842, 7, 136], [849, 5, 119], [866, 4, 107], [884, 5, 120], [879, 8, 136], [890, 6, 152], [879, 4, 168], [889, 6, 184], [898, 7, 196], [912, 8, 196]], DEN2 = [866, 4, 107];
const PLUGS = [[839, 203], [884, 144, 1]];                  // where it has fallen in: x, z, and 1 where the bore runs north to south
// The stronghold on the last hill: the dome's middle and its half sizes (east-west, up, north-south), the ground it stands on,
// the west wall's x, the first and last z of that wall, and how high the walls reach.
const FORT = { x: 964, z: 90, a: 32, b: 42, c: 60, y: 10, wall: 944, north: 43, south: 137, top: 20 };
const streamX = z => 540 + 9 * Math.sin(z / 28);            // the river runs north to south
// The gorge: the river has cut deep into a long rise of rock that crosses the valley. The far (east) rim stands higher than the near
// one, too high to jump to. bed: the river's floor. water: the first cube of air over the river. narrows: where it is thinnest (z).
// bridge: the drawbridge's first row (z) and how many rows wide. gully: the cut that leads down toward the water on each side (z).
const GORGE = { bed: 2, water: 9, west: 22, east: 34, narrows: 126, bridge: 187, wide: 7, gully: 226, winch: 62 };
const gorgeHalf = z => { const t = Math.min(1, Math.max(0, (Math.abs(z - GORGE.narrows) - 5) / 13)); return 11 + 10 * t * t * (3 - 2 * t); };       // half its width
const rimX = (z, side) => streamX(z) + side * gorgeHalf(z);                              // where the wall is: side -1 west, 1 east
// Where things are. The page reads this; heights are found from the cubes. The road crosses each area from one side to the far side:
// the ship is in the south-west of the crash site and the first bore in its north-east; the bore comes up in the north-west of the
// Ironwood and the pod is in its south-east; the camp's gate is in the north-east of its ground; the second bore is in the south-east
// of the boneyard; and the beacon is in the north-east of the last hill.
const LEVEL = {
  ship: SHIP,
  start: [SHIP.x, 15, 152],                                 // the player, inside the cargo bay
  panel: [SHIP.x + 10.5, 19, 140.5],                        // the switch that lowers the ramp
  ramp: [SHIP.x, 8, 126],                                   // the foot of the ramp
  log: [SHIP.x - 9.5, 14, 139],                             // the screen the ship's log is read from
  // The player's gear, in three containers thrown out of the hold: x, z, turn, pitch, roll. The door is at the end the turn points to.
  gear: [[46, 106, 1.25, .06, .16], [94, 90, -.75, .2, -.1], [62, 74, .35, -.15, .22]],
  wreck: [146, 128],                                        // the engine that tore off
  // Where the wreck still burns: x, height (found on the page), z, size, and where to look for the floor from. And where it sparks.
  fires: [[152, null, 133, 2], [52, null, 133, 1.4], [84, null, 212, 1.8], [112, null, 148, 1], [90, null, 100, 1.2], [70, null, 66, 1.3]],
  sparks: [[62, 27, 152], [79, 30, 160], [66, 29, 168], [74, 26, 182]],
  bore: [246, 50], den: [DEN[0], DEN[2]], out: [338, 47],    // the first worm bore: its mouth, the chamber in the middle, the far end
  pod: [470, 190], cell: [470.5, 0, 179.5],                 // the cargo pod under the landslide (its open side), and the power cell inside it
  // The nests: x, z, kind. 0 a mound (skitters), 1 an acid blister (spitters), 2 a hive on a spire of bone (flyers).
  // The last one stands by the crash site: it is the first thing the player is sent to destroy.
  nest: [[411, 118, 0], [431, 128, 0], [418, 144, 1], [374, 100, 2], [730, 160, 1], [800, 128, 2], [118, 112, 0]],
  // The gorge: the west end of the drawbridge, the winch that runs it out, the giants that can be felled across, and the gully to the water.
  span: [Math.floor(rimX(GORGE.bridge + 3, -1)) - 3, GORGE.bridge + 3], winch: [Math.floor(rimX(GORGE.winch, -1)) - 18.5, 0, GORGE.winch + .5],
  giants: [Math.floor(rimX(GORGE.narrows, -1)) - 6, GORGE.narrows], gully: [Math.floor(rimX(GORGE.gully, -1)) - 30, GORGE.gully],
  camp: [646, 85], shed: [671, 108], generator: [680.5, 0, 108.5], locker: [680, 0, 64],
  gate: [GATE.x, GATE.z],
  bore2: [830, 200], out2: [914, 196],                      // the second bore: its mouth and its far end
  beacon: [968, 90], console: [963.5, 0, 90.5],
  // The stronghold: three pylons feed the shield dome over it (x, height found while building, z): one on a tower in the boneyard,
  // one in an acid pond there, one in a cave off the second bore.
  pylons: [[783.5, 0, 64.5], [752.5, 0, 192.5], [852.5, 0, 226.5]],
  fort: [FORT.x, FORT.z], fortGate: [FORT.wall, FORT.z],
  alarm: [930.5, 0, 150.5],                                 // the mast on the way up to the stronghold
  landing: [960, 64],                                       // the pad the rescue ship comes down on
  pond: POND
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
// The line the ship slid along, and how the ground changes round it: up is the cubes to add, bare is where the turf was torn away.
const scarX = z => SHIP.x + (137 - z) * .22;
function scar(x, z) {
  if (z < 46 || z > 146) return null;
  const d = Math.abs(x - scarX(z)) + 2.5 * (hills(x, z, 6, 8) - .5), k = smooth(50, 68, z) * (1 - smooth(118, 134, z)), far = smooth(50, 62, z) * (1 - smooth(132, 144, z));
  if (d > 24) return null;
  const heap = smooth(10, 14, d) * (1 - smooth(16, 23, d)), dug = 1 - smooth(8, 12, d);
  return { up: k * (4.5 * heap * (.5 + hills(x, z, 7, 9)) - 3 * dug), bare: far > .3 && d < 17 };
}
const FLATS = [[666, 86, 36, 48, 8], [967, 90, 20, 44, 10], [LEVEL.winch[0], GORGE.winch, 10, 10, GORGE.west - 1]];      // level ground for the camp, the beacon and the winch house: x, z, half sizes, height
function lay(x, z) {
  let h = 5.5 + 3.5 * hills(x, z, 26, 1) + 1.2 * hills(x, z, 9, 2);
  // Level ground for the ship, round the pond, for the camp and the beacon, and along the stream.
  const pad = 1 - smooth(.8, 1.35, Math.hypot((x - SHIP.x) / 34, (z - SHIP.z + 6) / 52));
  const [px, pz, pr] = POND, shore = 1 - smooth(pr + 1, pr + 10, Math.hypot(x - px, z - pz));
  h += (SHIP.y - h) * Math.max(pad, shore);
  // The land climbs to the gorge from both sides, higher on the far one.
  const gd = x - streamX(z), sd = Math.abs(gd), half = gorgeHalf(z);
  h += ((gd < 0 ? GORGE.west : GORGE.east) - h) * (1 - smooth(half + 5, half + (gd < 0 ? 36 : 42), sd));
  for (const [fx, fz, hx, hz, fh] of FLATS) h += (fh - h) * (1 - smooth(.85, 1.25, Math.max(Math.abs(x - fx) / hx, Math.abs(z - fz) / hz)));
  // The ridge round the map.
  // A cliff with nothing to climb by: it goes straight up, thirty cubes and more, along a line that wanders in and out. At its foot lies
  // a little of what has fallen from it. Behind the ship's nose the line comes forward: that is what stopped the ship.
  const e = Math.min(x, z, W - 1 - x, D - 1 - z), brow = 12 + 9 * hills(x, z, 19, 5) + 4 * hills(x, z, 7, 6) + (z > D / 2 ? 20 * (1 - smooth(10, 30, Math.abs(x - SHIP.x))) : 0);
  let wall = e - brow;                                       // how far it is to the nearest cliff: under 0 is inside it
  // The scar the ship cut on its way in: a trench from the north up to its ramp, with what it threw up heaped along both sides.
  const sc = scar(x, z);
  if (sc) h += sc.up;
  // The ridges across the valley: cliffs too high to climb, each with one way through.
  for (const R of [PASS, GATE, PASS2]) {
    const B = R.bulge, b = B ? smooth(B.from - 18, B.from, z) * (1 - smooth(B.to, B.to + 18, z)) : 0, line = R.x + 7 * Math.sin(z / 21 + R.x), wide = b ? R.wide + (B.wide - R.wide) * b : R.wide;
    const across = Math.abs(x - (b ? line + (B.mid - line) * b : line)) + 5 * (hills(x, z, 9, 9) - .5);
    wall = Math.min(wall, Math.max(across - wide - 4, R.half + 7 - Math.abs(z - R.z)));
  }
  // At a cliff's foot lies a little of what has fallen from it.
  if (wall < 0) h += 31 + 16 * hills(x, z, 11, 3); else if (wall < 4) h += (1 - wall / 4) * 3 * hills(x, z, 5, 7);
  let soil = wall < 0 ? 0 : wall < 3 ? 2 : 4;
  const pond = Math.hypot(x - px, z - pz);
  if (pond < pr) { h = SHIP.y - 1 - 4.5 * (1 - (pond / pr) ** 2); soil = 0; }
  else if (pond < pr + 2.5) soil = 1;
  if (sd < half) { h = GORGE.bed; soil = 0; }                                       // the river's bed, between sheer walls of rock
  else if (sd < half + 3) soil = 0;
  if (Math.abs(z - GORGE.gully) < 5) {
    // The gully. On the near side a ramp runs from the rim down into the water, the way back out for anyone who falls in.
    // On the far side it stops at a ledge five cubes over the water: too high to climb to from the river, but not from ice.
    const u = sd - half, f = gd < 0 ? GORGE.bed + (u + 8) * .5 : GORGE.water + 5 + Math.max(0, u - 5) * .5;
    if (u >= 0) { h = Math.min(h, f); soil = 0; } else if (gd < 0) h = Math.max(h, f);
  }
  const top = Math.max(2, Math.min(H - 12 - LIFT, Math.round(h)));      // the ridges' flat tops, low enough that what stands on them clears the roof of the map once the land is lifted
  return [top, Math.max(1, top - soil)];
}
const tops = new Uint8Array(MAPW * MAPD), beds = new Uint8Array(MAPW * MAPD), used = new Uint8Array(MAPW * MAPD);       // used: something stands here already
const topAt = (x, z) => tops[x + z * MAPW];
// ---- What breaks ----
// The bedrock has a skin that breaks: the top SKIN cubes of the rock the land was laid with, on hills, ridges and the gorge's rims.
// Not where something was built on it or dug into it (those stand on rock that holds), not under the gate or the drawbridge's ends,
// not the map's edge and not the lowest cubes. So a hillside craters and a cliff's top crumbles, but no ridge is tunnelled through.
const SKIN = 8, bed0 = new Uint8Array(MAPW * MAPD), skin = new Uint8Array(MAPW * MAPD);
function softWall1(i) { const c = (i & XM) + (i >> XB & ZM) * MAPW, y = i >> YS; return skin[c] === 1 && y >= 3 && y < bed0[c] && y >= bed0[c] - SKIN; }
function setSkin() {
  for (let z = 0; z < MAPD; z++) for (let x = 0; x < MAPW; x++) {
    const c = x + z * MAPW, gd = Math.abs(x - streamX(z));
    const kept = x < 6 || z < 6 || x > MAPW - 7 || z > MAPD - 7 || used[c] || beds[c] !== bed0[c]
      || (Math.abs(x - GATE.x) <= 4 && Math.abs(z - GATE.z) <= 24)
      || (z >= GORGE.bridge - 8 && z <= GORGE.bridge + GORGE.wide + 8 && gd < gorgeHalf(z) + 14);
    skin[c] = kept ? 0 : 1;
  }
  softWall = softWall1; SOFT_HARD = .55; SOFT_TOUGH = 1.6;      // a little softer than stone
}

// ---- Raising the land ----
// Level one is built as it always was, with only a few cubes of ground over the floor of the map, and then lifted: every cube
// goes up LIFT cubes, rock fills in underneath, and the earth is made twice as deep. So there is ground to dig and blast into,
// and nothing of the level changes shape. Every height written as a number in this file is the height before the lift.
// The page, which only reads where things are, lifts the numbers when it loads this file (see the end of it).
const LIFT = TALL_MAP ? 0 : 8;
let landUp = false;
function liftHeights(d) {
  SHIP.y += d; DEN[1] += d; DEN2[1] += d; for (const p of BORE) p[1] += d; for (const p of BORE2) p[1] += d;
  FORT.y += d; FORT.top += d; GORGE.bed += d; GORGE.water += d; GORGE.west += d; GORGE.east += d;
  LEVEL.start[1] += d; LEVEL.panel[1] += d; LEVEL.ramp[1] += d; LEVEL.log[1] += d; for (const p of LEVEL.sparks) p[1] += d; DOOR.low += d; DOOR.high += d;
  landUp = d > 0;
}
function raiseLand() {
  if (!LIFT || landUp) return;
  const up = LIFT * UP, most = (H - 1) * UP, raised = list => list.map(i => i + up).filter(i => i < most);
  // What would pass the roof of the map is lost: the tips of the tallest trees on the highest ground.
  if (typeof LAND_LOST !== 'undefined') for (let i = (H - 1 - LIFT) * UP; i < most; i++) if ((cell[i] & 255) > WALL) LAND_LOST[cell[i] & 255] = (LAND_LOST[cell[i] & 255] || 0) + 1;
  cell.copyWithin(UP + up, UP, (H - 1 - LIFT) * UP);
  cell.fill(WALL, UP, UP + up);
  for (let c = 0; c < MAPW * MAPD; c++) { tops[c] += LIFT; beds[c] += LIFT; bed0[c] += LIFT; }
  // Earth twice as deep, wherever nothing was built on the rock or dug into it.
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const c = x + z * MAPW, soil = tops[c] - beds[c], t = typeAt(at(x, beds[c], z));
    if (soil < 2 || beds[c] !== bed0[c] || (t !== EARTH && t !== TURF)) continue;
    let k = 0;
    while (k < soil && beds[c] - k - 1 > 2 && typeAt(at(x, beds[c] - k - 1, z)) === WALL) { cell[at(x, beds[c] - k - 1, z)] = EMPTY; put(at(x, beds[c] - k - 1, z), EARTH); k++; }
    beds[c] -= k; bed0[c] = beds[c];
  }
  count.fill(0);
  for (let i = 0; i < N; i++) count[cell[i] & 255]++;
  // Everything that was noted by its place while building.
  doorCells = raised(doorCells); gearDoors = gearDoors.map(raised); gateCells = raised(gateCells); domeCells = raised(domeCells);
  spanCols = spanCols.map(col => col.map(([i, t]) => [i + up, t]));
  for (const g of GIANTS) { g.base += LIFT; g.py += LIFT; g.ey += LIFT; g.cells = raised(g.cells); }
  for (const l of LOADS) l[1] += LIFT;
  for (const t of TARGETS) { t[1] += LIFT; t[4] += LIFT; }
  for (const p of [LEVEL.cell, LEVEL.generator, LEVEL.console, LEVEL.winch, LEVEL.alarm, ...LEVEL.pylons]) p[1] += LIFT;
  liftHeights(LIFT);
  recount.fill(1); awake.fill(1); next.fill(1); solidsChanged = true;
}

function ground() {
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const [top, bed] = lay(x, z), sc = scar(x, z), bare = (sc && sc.bare && hash2(x, z, 81) < .9) || (Math.hypot((x - SHIP.x) / 21, (z - SHIP.z) / 43) < 1 + .2 * hash2(x, z, 82));
    tops[x + z * MAPW] = top; beds[x + z * MAPW] = bed;
    for (let y = 1; y < top; y++) {
      const i = at(x, y, z);
      if (y < bed) { cell[i] = WALL; count[WALL]++; count[EMPTY]--; }
      else put(i, y === top - 1 && !bare ? TURF : EARTH);
    }
  }
  const [px, pz, pr] = POND;
  for (let z = pz - pr; z <= pz + pr; z++) for (let x = px - pr; x <= px + pr; x++)
    for (let y = topAt(x, z); y < SHIP.y - 1; y++) if (Math.hypot(x - px, z - pz) < pr) put(at(x, y, z), WATER);
  for (let z = 1; z < D - 1; z++) for (let x = Math.floor(streamX(z)) - 32; x <= streamX(z) + 22; x++) {
    const gd = x - streamX(z), half = gorgeHalf(z);
    if (Math.abs(gd) < half || (Math.abs(z - GORGE.gully) < 5 && gd < 0 && gd > -half - 9)) for (let y = topAt(x, z); y < GORGE.water; y++) put(at(x, y, z), WATER);
  }
}
// Turns the dirt under something heavy into bedrock, so that it stands on firm ground.
function firm(x, z) {
  for (let y = beds[x + z * MAPW]; y < topAt(x, z); y++) { const i = at(x, y, z); put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; }
  beds[x + z * MAPW] = topAt(x, z);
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

// She did not land, she hit the ground: her nose is down against the cliff and she lies over on her port side. The ship is drawn
// level and every column of it is then lifted by this much, so the decks climb toward the stern and the starboard side.
const tiltOf = (x, z) => Math.round(.13 * (x + 13) + .05 * (35 - z));
// Where the hull is torn open, in the ship's own measure: middle and half sizes. The ribs stay, bare. None of them is low enough to step out by.
const TEARS = [[-5, 24, -19, 8, 5, 9], [13, 22, -3, 5, 5, 6], [-13, 22, 8, 5, 6, 6], [4, 23, 9, 6, 5, 4], [9, 19, 27, 6, 6, 6], [-6, 21, 31, 5, 4, 5]];
const torn = (x, y, z) => TEARS.some(([cx, cy, cz, a, b, c]) => Math.hypot((x - cx) / a, (y - cy) / b, (z - cz) / c) < .85 + .4 * hash3(x, y, z, 83) && !((z + 70) % 9 === 0 && hash2(z, x > 0 ? 1 : 0, 84) < .75 && y > 12));
function ship() {
  const S = (x, y, z, t) => put(at(SHIP.x + x, y + tiltOf(x, z), SHIP.z + z), t), L = SHIP.long;
  // The ground is pushed up under her to meet the keel: bedrock in the middle, which holds her, and earth along the sides.
  for (let z = -L - 1; z <= L + 1; z++) for (let x = -15; x <= 15; x++) if (inHull(x, SHIP.y, Math.max(-L, Math.min(L, z)))) {
    const X = SHIP.x + x, Z = SHIP.z + z, y1 = SHIP.y + tiltOf(x, z), side = Math.abs(x) > halfWide(Math.max(-L, Math.min(L, z))) - 5;
    firm(X, Z);
    for (let y = topAt(X, Z); y < y1; y++) { const i = at(X, y, Z); if (side) put(i, EARTH); else bedrock(i); }
    if (y1 > topAt(X, Z)) tops[X + Z * MAPW] = y1;
  }
  for (let z = -L; z <= L; z++) for (let x = -14; x <= 14; x++) for (let y = SHIP.y; y <= 24; y++) {
    if (!inHull(x, y, z)) continue;
    const skin = !inHull(x, y, z, 2) || y < SHIP.y + 2, a = Math.abs(x);
    if (!skin || torn(x, y, z)) continue;
    let t = HULL;
    if (y === SHIP.y) t = METAL;
    else if ((z + 70) % 9 === 0 && y > SHIP.y + 1) t = DARK;                                          // ribs
    else if (z >= 22 && y >= 15) { if (hash3(x >> 1, y >> 1, z >> 1, 85) < .4) continue; t = GLASS; }   // the cockpit: half its panes are gone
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
    if (!frame) doorCells.push(at(SHIP.x + x, y + tiltOf(x, z), SHIP.z + z));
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
  for (let z = -8; z <= 14; z++) for (let x = 13; x <= 27 - Math.max(0, z - 2) * .6; x++) for (const y of [15, 16]) for (const s of [-1, 1]) if (s < 0 || x < 17 + 3 * hash2(z, y, 86)) S(s * x, y, z, x > 24 - Math.max(0, z - 2) * .6 ? DARK : HULL);      // the starboard wing broke off near the root
  for (let z = -L; z <= -14; z++) for (let x = 14; x <= 20; x++) for (let y = 10; y <= 16; y++) {
    const shell = x === 14 || x === 20 || y === 10 || y === 16 || z === -14;
    if (shell || z <= -L + 1) S(-x, y, z, z <= -L + 1 ? (shell ? DARK : EMBER) : HULL);
    if (z > -20 && (shell || z === -19) && x < 18) S(x, y, z, z === -19 ? DARK : HULL);
  }
  for (let z = -14; z <= -8; z++) for (let x = 14; x <= 19; x++) for (const s of [-1, 1]) S(s * x, 14, z, DARK);     // what holds the engines to the wings
  // The stump of the mast on the roof.
  for (let y = 24; y <= 28; y++) S(8, y, -27, METAL);
  // The screen beside the door that the ship's log is read from.
  for (let x = -12; x <= -7; x++) for (let y = 11; y <= 17; y++) S(x, y, -L + 2, y > 12 && y < 17 && x > -12 && x < -7 ? CORE : DARK);
  // Her nose ploughed the ground up in front of it: a bank of earth and broken rock.
  for (let z = 22; z <= 46; z++) for (let x = -24; x <= 24; x++) {
    const X = SHIP.x + x, Z = SHIP.z + z, out = Math.hypot(x / 1.3, z - 31) - 7, high = Math.round((1 - Math.abs(out - 3) / 8) * (6 + 4 * hash2(x >> 1, z >> 1, 87)));
    if (out < 0 || beds[X + Z * MAPW] > 20) continue;
    for (let k = 0, y = topAt(X, Z); k < high; k++, y++) { const i = at(X, y, Z); if (typeAt(i) === EMPTY) put(i, hash3(X >> 1, y >> 1, Z >> 1, 88) < .22 ? STONE : EARTH); }
  }
  settle(SHIP.x - 30, SHIP.x + 30, SHIP.z - L - 2, SHIP.z + L + 2, SHIP.y, 44);
}
// Takes away whatever in this box hangs on nothing: the crumbs that tearing a hull open leaves in the air.
function settle(x0, x1, z0, z1, y0, y1) {
  const seen = new Set(), list = [], built = t => SOLID[t] && t !== WALL;
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = at(x, y, z); if (built(typeAt(i)) && D6.some(d => typeAt(i + d) === WALL)) { seen.add(i); list.push(i); } }
  for (let h = 0; h < list.length; h++) for (const d of D6) { const n = list[h] + d; if (!seen.has(n) && built(typeAt(n))) { seen.add(n); list.push(n); } }
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = at(x, y, z); if (built(typeAt(i)) && !seen.has(i)) put(i, EMPTY); }
}

// ---- What the crash left about ----
// A box set down at any slant: its middle, its half sizes, its turn about the upright, its pitch and its roll. what(u, v, w) says what each
// cube of it is made of, from the box's own middle, or 0. Where it goes into the ground, the ground under it is made firm, so it stands.
function slab(cx, cy, cz, hw, hh, hd, yaw, pitch, roll, what) {
  const R = Math.ceil(Math.hypot(hw, hh, hd)) + 1, sy = Math.sin(yaw), ky = Math.cos(yaw), sp = Math.sin(pitch), kp = Math.cos(pitch), sr = Math.sin(roll), kr = Math.cos(roll), cells = [], feet = [];
  for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
    const a = x * ky - z * sy, c0 = x * sy + z * ky, b0 = y * kp + c0 * sp, w = c0 * kp - y * sp, u = a * kr + b0 * sr, v = b0 * kr - a * sr;
    if (Math.abs(u) > hw || Math.abs(v) > hh || Math.abs(w) > hd) continue;
    const t = what(u, v, w), X = Math.floor(cx) + x, Y = Math.floor(cy) + y, Z = Math.floor(cz) + z;
    if (!inside(X, Y, Z) || Y < 2) continue;
    if (Y <= topAt(X, Z)) feet.push([X, Z]);
    if (Y >= topAt(X, Z)) cells.push([at(X, Y, Z), t, u, v, w]);
  }
  for (const [X, Z] of feet) if (beds[X + Z * MAPW] < topAt(X, Z)) firm(X, Z);
  for (const [i, t] of cells) if (soft(i)) put(i, t);
  for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) used[Math.floor(cx) + x + (Math.floor(cz) + z) * MAPW] = 1;
  return cells;
}
// A cargo container from the hold, thrown clear: a metal box with a red door at one end and a lamp inside. open: the door is gone.
// Returns the cubes of its door. The player's own gear is in three of these (see LEVEL.gear).
function cargoBox(x, z, yaw, pitch, roll, open, deep = 0) {
  const hw = 5, hh = 5, hd = 9, doors = [], y = topAt(x, z) + 4 - deep;
  const cells = slab(x, y, z, hw, hh, hd, yaw, pitch, roll, (u, v, w) => {
    const edge = (Math.abs(u) > hw - 1.1) + (Math.abs(v) > hh - 1.1) + (Math.abs(w) > hd - 1.1);
    if (!edge) return v > hh - 2.2 && Math.abs(u) < 1.2 && w < hd - 4 ? CORE : 0;
    if (w > hd - 1.1 && Math.abs(u) <= hw - 1.1 && Math.abs(v) <= hh - 1.1) return open ? 0 : Math.abs(u) < .6 ? DARK : REDP;
    return edge > 1 ? DARK : Math.abs(w + 1) % 5 < 1 ? DARK : Math.abs(v) < .6 ? REDP : METAL;
  });
  for (const [i, , u, v, w] of cells) if (!open && w > hd - 1.1 && Math.abs(u) <= hw - 1.1 && Math.abs(v) <= hh - 1.1) doors.push(i);
  return doors;
}
let gearDoors = [];
function openGear(n) {
  const door = gearDoors[n];
  if (!door) return;
  gearDoors[n] = null;
  let x = 0, y = 0, z = 0, k = 0;
  for (const i of door) if (typeAt(i) === REDP || typeAt(i) === DARK) { x += i & XM; z += i >> XB & ZM; y += i >> YS; k++; put(i, EMPTY); }
  if (k) events.push({ gear: n, x: x / k, y: y / k, z: z / k });
}
// The trunk of a tree the ship took the top off.
function stump(x, z, tall) {
  for (let a = -1; a <= 3; a++) for (let b = -1; b <= 3; b++) firm(x + a, z + b);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let y = Math.max(1, topAt(x + a, z + b) - 2); y < topAt(x + a, z + b) + tall + Math.floor(5 * hash2(x + a, z + b, 89)); y++) hollow(at(x + a, y, z + b), WOOD);
  for (let a = -2; a <= 4; a++) for (let b = -2; b <= 4; b++) used[x + a + (z + b) * MAPW] = 1;
}
function crashSite() {
  const plate = (u, v, w) => Math.abs(v) > 1 ? 0 : Math.abs(w) % 5 < 1 ? DARK : HULL, jag = f => (u, v, w) => hash2(Math.round(u), Math.round(w), 90) < .12 + .5 * Math.max(0, Math.hypot(u, w) / f - .7) ? 0 : plate(u, v, w);
  gearDoors = LEVEL.gear.map(([x, z, yaw, pitch, roll]) => cargoBox(x, z, yaw, pitch, roll, false));
  cargoBox(108, 74, 2.3, .5, .2, true, 2); cargoBox(38, 128, .7, -.12, .45, true, 1);                       // two more, burst open and empty
  // The starboard wing, standing on its broken end, and plates off her belly along the trench.
  slab(112, topAt(112, 156) + 7, 156, 7, 1, 12, .5, .25, 1.05, plate);
  for (const [x, z, a, b, yaw, pitch, roll] of [[90, 108, 4, 6, .6, .7, .2], [68, 88, 3, 5, 2.1, -.5, .4], [100, 62, 5, 4, 1.2, .3, -.8], [72, 58, 3, 6, .2, .9, .1], [42, 96, 4, 4, 1.7, .5, .6], [34, 146, 3, 5, .9, -.8, .3], [94, 132, 3, 4, 2.6, .4, -.6]])
    slab(x, topAt(x, z) + 1, z, a, 1, b, yaw, pitch, roll, jag(Math.hypot(a, b)));
  for (const [x, z, tall] of [[58, 60, 7], [106, 92, 9], [104, 54, 6], [48, 74, 8], [98, 118, 5]]) stump(x, z, tall);
}

const RAMP = 12;                                             // how many cubes out the ramp reaches
// The door comes down a row at a time and the ramp grows out in front of it.
function lowerRamp() { if (rampStage < 0) rampStage = 0; }
function levelTick() {
  giantsTick();
  domeTick();
  if (spanStage >= 0 && spanStage < spanCols.length * 5) {                                           // the deck runs out, a row from each end at a time
    if (spanStage % 5 === 0) for (const [i, t] of spanCols[spanStage / 5]) if (typeAt(i) !== WALL && !SOLID[typeAt(i)]) put(i, t);
    spanStage++;
  }
  if (gateStage >= 0 && gateCells.length && tick % 2 === 0) {                                       // the field dies from the top down
    let top = 0;
    for (const i of gateCells) top = Math.max(top, i >> YS);
    gateCells = gateCells.filter(i => { if (i >> YS < top) return true; if (typeAt(i) === FIELD) put(i, EMPTY); return false; });
  }
  if (rampStage < 0 || rampStage > 8 * RAMP || tick % 2) return;
  const row = DOOR.high - Math.floor(rampStage / 6), rowOf = i => (i >> YS) - tiltOf((i & XM) - SHIP.x, (i >> XB & ZM) - SHIP.z);
  if (rampStage % 6 === 0 && row >= DOOR.low) for (const i of doorCells) if (rowOf(i) === row) put(i, EMPTY);
  const k = Math.floor(rampStage / 8) + 1, z = SHIP.z - SHIP.long - k;                               // one more strip of ramp
  if (rampStage % 8 === 0 && k <= RAMP) for (let x = -DOOR.half; x <= DOOR.half; x++) {
    firm(SHIP.x + x, z);
    const top = SHIP.y + Math.max(1, Math.round((2 + tiltOf(x, -SHIP.long)) * (1 - k / (RAMP + 1))));      // from the tilted deck down to the ground
    for (let y = Math.max(SHIP.y, Math.abs(x) === DOOR.half ? 0 : top - 2); y < top; y++) { const i = at(SHIP.x + x, y, z); if (passable(i) || KIND[typeAt(i)] === POWDER || typeAt(i) === TURF || typeAt(i) === EARTH) put(i, Math.abs(x) === DOOR.half ? DARK : HULL); }
  }
  rampStage++;
}

// ---- Trees, rocks and ruins ----
const KEEP = [];                                             // round places where nothing grows: x, z, radius
function clearOf(x, z, r) {                                  // is this spot free of the ship, the water, the ways through and everything built?
  if (Math.hypot((x - SHIP.x) / (30 + r), (z - SHIP.z) / (46 + r)) < 1) return false;
  if (Math.abs(x - SHIP.x) < 15 + r && z > 92 && z < 140) return false;
  if (z > 48 - r && z < 140 && Math.abs(x - scarX(z)) < 18 + r) return false;
  if (Math.hypot(x - POND[0], z - POND[1]) < POND[2] + 4 + r) return false;
  const gd = Math.abs(x - streamX(z));
  if (gd < gorgeHalf(z) + 6 + r) return false;
  if (gd < 64 && (Math.abs(z - GORGE.gully) < 7 + r || Math.abs(z - GORGE.bridge - 3) < 7 + r)) return false;       // the gullies, and the road to the bridge
  if (Math.abs(x - GATE.x) < 34 && Math.abs(z - GATE.z) < GATE.half + 3 + r) return false;
  for (const line of [BORE, BORE2]) for (const [bx, , bz] of line) if (Math.hypot(x - bx, z - bz) < BORE_R + 5 + r) return false;
  for (const [fx, fz, hx, hz] of FLATS) if (Math.abs(x - fx) < hx + r && Math.abs(z - fz) < hz + r) return false;
  for (const [kx, kz, kr] of KEEP) if (Math.hypot(x - kx, z - kz) < kr + r) return false;
  return x > 8 && z > 8 && x < W - 9 && z < D - 9;
}
function tree(x, z, k, sap = false, need = 0) {
  const wide = sap || hash2(x, z, 11) < .3 ? 3 : 2, base = topAt(x, z), tall = Math.min(H - 4 - LIFT - base, Math.max(need, Math.round(27 + 15 * hash2(x, z, 12)))), round = hash2(x, z, 13) < .28;
  const mine = new Set();
  for (let a = -1; a <= wide; a++) for (let b = -1; b <= wide; b++) firm(x + a, z + b);
  for (let a = 0; a < wide; a++) for (let b = 0; b < wide; b++)                                    // rooted two cubes deep in bedrock, so only cutting it fells it
    for (let y = Math.max(1, topAt(x + a, z + b) - 2); y < base + tall; y++) { hollow(at(x + a, y, z + b), WOOD); mine.add(at(x + a, y, z + b)); }
  if (sap) {                                                 // a sap tree: fuel up the middle of the trunk, and two collars of leaves just over head height to know it by
    for (let y = base + 1; y < base + 11; y++) put(at(x + 1, y, z + 1), OIL);
    for (let a = -1; a <= 3; a++) for (let b = -1; b <= 3; b++) if ((a < 0 || a > 2) !== (b < 0 || b > 2)) for (const y of [base + 12, base + 15]) { const i = at(x + a, y, z + b); if (typeAt(i) === EMPTY) { put(i, LEAF); mine.add(i); } }
  }
  // Leaves grow outward from the trunk, so every one of them hangs on to the tree.
  // The crown starts well above head height (the player stands 9 tall, and the camera looks from a little higher): there is room to
  // walk and to see under every tree, and the trunks are the only cover.
  const from = base + Math.min(tall - 9, round ? Math.max(16, tall - 13) : 15 + Math.round(4 * hash2(x, z, 14))), to = base + tall + 2, cx = x + wide / 2 - .5, cz = z + wide / 2 - .5;
  const reach = y => round ? Math.sqrt(Math.max(0, 1 - ((y - (from + to) / 2) / ((to - from) / 2)) ** 2)) * Math.min(9.4, tall * .2 + 2.6) : (1 - (y - from) / (to - from)) * (4.2 + wide) * ((y - from) % 5 < 3 ? 1 : .7) + .9;
  const list = [];
  for (let y = from; y < base + tall; y++) list.push(at(x, y, z));
  for (let h = 0; h < list.length; h++) for (let j = 0; j < 6; j++) {
    const n = list[h] + D6[j], X = n & XM, Z = n >> XB & ZM, Y = n >> YS;
    if (Y < from || Y > to || typeAt(n) !== EMPTY || Math.hypot(X - cx, Z - cz) > reach(Y) || hash3(X, Y, Z, 15 + k) > .66) continue;
    let other = false;                                         // crowns of two trees never touch, or a cut tree would hang from its neighbour
    for (let q = 0; q < 6 && !other; q++) { const m = n + D6[q], t = typeAt(m); other = (t === LEAF || t === WOOD) && !mine.has(m); }
    if (other) continue;
    put(n, LEAF); list.push(n); mine.add(n);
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
  for (let a = -20; a <= 20; a++) for (let b = -20; b <= 20; b++) used[x + a + (z + b) * MAPW] = 1;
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
    tops[x + a + (z + b) * MAPW] = Math.max(y, topAt(x + a, z + b));
  }
  while (y < H - h - 2) {                                    // on top of whatever is already there
    let free = true;
    for (let Y = 0; Y < h && free; Y++) for (let b = 0; b < d && free; b++) for (let a = 0; a < w; a++) if (what(a, Y, b) && typeAt(at(x + a, y + Y, z + b)) !== EMPTY) { free = false; break; }
    if (free) break;
    y++;
  }
  for (let a = -5; a < w + 5; a++) for (let b = -5; b < d + 5; b++) used[x + a + (z + b) * MAPW] = 1;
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
  // A glass pipe full of fuel, lying on the ground: break it and the fuel runs out along its length.
  pipe: (x, z, turned) => prop(x, z, turned ? 3 : 20, 3, turned ? 20 : 3, (a, y, b) => { const u = turned ? b : a, v = turned ? a : b; return u === 0 || u === 19 || u % 7 === 3 ? (v === 1 && y === 1 && u > 0 && u < 19 ? OIL : DARK) : v === 1 && y === 1 ? OIL : GLASS; }),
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
  // The tower a shield pylon stands on: taller than the watchtower, with the pylon on its deck.
  pylonTower: (x, z) => prop(x, z, 9, 24, 9, (a, y, b) => {
    const side = a < 2 || a > 6, end = b < 2 || b > 6, mid = a >= 3 && a <= 5 && b >= 3 && b <= 5;
    if (y < 15) return (side && end) || (y % 7 === 5 && (side || end)) ? WOOD : 0;
    if (y < 17) return y === 16 && mid ? DARK : WOOD;
    if (y < 24) return mid ? (y === 23 || y === 17 || ((a - 4) && (b - 4)) ? DARK : CORE) : 0;
    return 0;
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
  ['crate', 62, 146], ['woodCrate', 72, 147], ['drum', 63, 164], ['crate', 73, 165],
  // The crash site.
  ['barrier', 50, 124], ['barrier', 86, 120], ['crate', 54, 132], ['woodCrate', 82, 104], ['crate', 76, 84], ['pallet', 88, 76], ['woodCrate', 58, 92], ['crate', 30, 112], ['log', 88, 62], ['log', 50, 64, 1],
  ['barrel', 100, 112], ['barrel', 140, 150], ['tank', 120, 84, 11], ['log', 130, 110],
  ['wall', 110, 132, 1], ['wall', 196, 86, 1], ['tower', 150, 80], ['solar', 190, 176], ['tent', 190, 150], ['pallet', 164, 96],
  ['drum', 214, 120], ['barrel', 226, 76],
  // By the mouth of the bore.
  ['crate', 252, 32], ['woodCrate', 226, 70], ['barrel', 226, 40],
  // The Ironwood.
  ['crate', 346, 70], ['barrel', 450, 150], ['log', 390, 100], ['woodCrate', 500, 80], ['log', 440, 206], ['crate', 490, 204],
  // The open ground between the stream and the camp.
  ['wall', 590, 170, 1], ['crate', 580, 150], ['barrel', 610, 190], ['log', 570, 110], ['container', 600, 96],
  // The raider camp: a fuel dump, stores, tents, two watchtowers behind the palisade.
  ['tower', 642, 62], ['tower', 642, 103],
  ['tent', 654, 52], ['tent', 670, 48], ['tent', 656, 116],
  ['container', 672, 58], ['container', 650, 74, 1], ['crate', 662, 88], ['crate', 668, 92], ['woodCrate', 660, 100], ['pallet', 674, 80],
  ['barrel', 690, 78], ['barrel', 695, 80], ['barrel', 691, 84], ['drum', 696, 86], ['drum', 690, 90], ['tank', 664, 68, 11],
  ['wall', 670, 119], ['solar', 668, 126], ['pipe', 670, 84], ['pipe', 685, 78, 1],
  // The boneyard.
  ['wall', 760, 100, 1], ['crate', 740, 130], ['barrel', 780, 160], ['container', 800, 110], ['log', 770, 60], ['tent', 812, 170], ['tower', 790, 140],
  // The beacon and its hill.
  ['crate', 950, 76], ['wall', 976, 58, 1], ['crate', 974, 78], ['barrel', 946, 50], ['crate', 978, 84], ['wall', 950, 98, 1], ['barrel', 976, 102],
  ['log', 930, 170], ['crate', 950, 160]
];

// ---- The places on the way ----
const TARGETS = [];                                          // boxes of one material that the game watches: [x0, y0, z0, x1, y1, z1, material, cubes at the start]
const watch = (x0, y0, z0, x1, y1, z1, t) => TARGETS.push([x0, y0, z0, x1, y1, z1, t, 0]);
const soft = i => { const t = typeAt(i); return t === EMPTY || t === TURF || t === EARTH || t === LEAF; };
const claim = (x, z, r) => { KEEP.push([x, z, r]); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) used[x + a + (z + b) * MAPW] = 1; };

// A skitter mound: a dome of earth with a vent in the top and the brood inside. Burn the brood and the mound is dead.
function mound(x, z) {
  const y0 = topAt(x, z);
  for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) for (let y = 0; y <= 9; y++) {
    const far = Math.hypot(a, y * 1.05, b) + 1.2 * (hash3(x + a, y, z + b, 51) - .5), i = at(x + a, y0 + y - 1, z + b);
    if (far > 8 || !soft(i)) continue;
    const vent = Math.hypot(a, b) < 1.6 && y > 3, core = Math.hypot(a, (y - 2) * 1.2, b);
    // A dry husk over all of it, round the brood and down the vent, and four wicks of it through the earth: fire anywhere on the outside finds its way in.
    const wick = (a === 0 || b === 0) && y >= 1 && y <= 3, lining = core < 4.7 || (Math.hypot(a, b) < 3 && y > 3);
    put(i, vent ? EMPTY : core < 3.4 ? COMB : core < 4.3 && y > 4 ? EMPTY : far > 6.3 || wick || lining ? HUSK : EARTH);
  }
  for (let k = 0; k < 14; k++) { const a = Math.round(9 * Math.cos(k * 2.4)), b = Math.round(9 * Math.sin(k * 2.4)), i = at(x + a, topAt(x + a, z + b), z + b); if (typeAt(i) === EMPTY && k % 3) put(i, GORE); }
  watch(x - 4, y0 - 1, z - 4, x + 4, y0 + 5, z + 4, COMB);
}

// Turns a cube to bedrock, whatever it was.
const bedrock = i => { put(i, EMPTY); if (typeAt(i) !== WALL) { cell[i] = WALL; count[WALL]++; count[EMPTY]--; } };
// A spitters' nest: a blister. A pool of acid in a saucer of bedrock, a rim of husk round it, and the brood on an island in the
// middle under its own skin of husk. Four ribs of husk cross the pool from the rim, so a fire on the rim finds the brood.
function blister(x, z) {
  let y0 = 99;
  for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) if (Math.hypot(a, b) <= 8) y0 = Math.min(y0, topAt(x + a, z + b));
  for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) {
    const r = Math.hypot(a, b), X = x + a, Z = z + b;
    if (r > 8) continue;
    for (let y = y0; y < y0 + 12; y++) { const i = at(X, y, Z); if (typeAt(i) !== EMPTY && soft(i)) put(i, EMPTY); }        // the ground round it is level
    if (r <= 6.6) bedrock(at(X, y0 - 2, Z));
    if (r <= 2.2 || (r > 5.5 && r <= 6.6)) bedrock(at(X, y0 - 1, Z)); else if (r <= 5.5) put(at(X, y0 - 1, Z), ACID);
    if (r > 5.5 && r <= 7.7) for (let y = y0; y <= y0 + 1 + (hash2(X, Z, 57) < .45 ? 1 : 0); y++) { const i = at(X, y, Z); if (typeAt(i) === EMPTY) put(i, HUSK); }
    if ((a === 0 || b === 0) && r > 2.2 && r <= 5.5) put(at(X, y0 + 1, Z), HUSK);
    for (let y = y0; y <= y0 + 5; y++) {
      const far = Math.hypot(a, y - y0 - 1.5, b);
      if (far < 3.7 && (y > y0 || r <= 2.2)) put(at(X, y, Z), far < 2.5 ? COMB : HUSK);            // nothing hangs low over the acid, which would eat it
    }
  }
  watch(x - 3, y0, z - 3, x + 3, y0 + 5, z + 3, COMB);
}
// A flyers' nest: a hive of husk with the brood inside it, on top of a spire of bone. A fuse of husk runs up the middle of the spire and shows
// at its foot, so a fire there climbs to it. Bone breaks: with the spire shot through, the hive comes down and that ends it too.
function hive(x, z) {
  const y0 = topAt(x, z), cy = y0 + 15;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) firm(x + a, z + b);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
    for (let y = Math.max(1, topAt(x + a, z + b) - 2); y < y0 + 12; y++) {
      const core = !a && !b && y >= y0, notch = y >= y0 && y <= y0 + 1 && a * b === 0 && !core;        // the fuse shows at the foot, on all four sides
      if (notch) hollow(at(x + a, y, z + b), EMPTY); else if (a * b === 0 || y < y0 + 7) hollow(at(x + a, y, z + b), core ? HUSK : BONE);
    }
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) for (let y = y0 + 10; y <= y0 + 20; y++) {
    const far = Math.hypot(a / 4.3, (y - cy) / 4.8, b / 4.3), i = at(x + a, y, z + b);
    if (far > 1 || typeAt(i) !== EMPTY || (far > .8 && hash3(x + a, y, z + b, 58) < .07)) continue;
    put(i, far < .58 ? COMB : HUSK);
  }
  watch(x - 3, cy - 3, z - 3, x + 3, cy + 3, z + 3, COMB);
}

// The cargo pod that came down in the Ironwood: a hull box, open to the south, with the hillside it brought down heaped over the opening.
function pod(x, z) {
  const y0 = Math.max(topAt(x, z), topAt(x - 5, z - 5), topAt(x + 5, z - 5));
  for (let a = -6; a <= 6; a++) for (let b = -12; b <= 1; b++) firm(x + a, z + b);
  for (let a = -6; a <= 6; a++) for (let b = -12; b <= 0; b++) for (let y = 0; y <= 15; y++) {
    const wall = Math.abs(a) === 6 || b === -12 || b === 0 || y === 0 || y === 15, door = b === 0 && Math.abs(a) <= 3 && y > 0 && y < 14, i = at(x + a, y0 + y - 1, z + b);
    if (wall && !door) hollow(i, (Math.abs(a) === 6 && (b === -12 || b === 0)) || (y === 15 && (a + 60) % 4 === 0) ? DARK : y === 7 && b !== 0 ? REDP : HULL);
    else if (typeAt(i) !== EMPTY) put(i, EMPTY);
  }
  // The cell on its stand, and a couple of crates that were stowed with it.
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(at(x + a, y0, z - 10 + b), DARK);
  for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) for (let y = 1; y <= 3; y++) put(at(x + a, y0 + y, z - 11 + b), CORE);
  // The slide: earth and rock from the ridge, heaped over the roof and round the sides. The ground in front of the opening is clear,
  // and the opening itself is plugged with earth to the lintel: the place to dig.
  for (let a = -18; a <= 18; a++) for (let b = -16; b <= 9; b++) {
    const X = x + a, Z = z + b, far = Math.hypot(a * .75, b + 7), front = b > 0 && Math.abs(a) < 8;
    const tall = front ? 0 : Math.round((16 - far) * 1.05 + 2 * hash2(X, Z, 52));
    for (let y = topAt(X, Z); y < Math.min(H - 10, y0 + tall); y++) { const i = at(X, y, Z); if (typeAt(i) === EMPTY && !(Math.abs(a) < 6 && b <= 0 && b > -12 && y < y0 + 14)) put(i, hash3(X, y, Z, 53) < .12 ? STONE : y === y0 + tall - 1 ? TURF : EARTH); }
  }
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 0; b++) for (let y = 1; y < 14; y++) { const i = at(x + a, y0 + y - 1, z + b); if (typeAt(i) === EMPTY) put(i, EARTH); }
  LEVEL.cell[1] = y0 + 2;
}

// A wall of pointed logs set in the ground.
function palisade(x, z0, z1) {
  for (let z = z0; z <= z1; z++) for (let a = 0; a < 2; a++) {
    firm(x + a, z);
    for (let y = Math.max(1, topAt(x + a, z) - 2); y < topAt(x, z) + 11 + (z % 3 === 0 ? 2 : z % 3 === 1 ? 1 : 0) - a; y++) hollow(at(x + a, y, z), WOOD);
  }
}

// The generator shed: metal walls, a wooden door, a window. What is inside feeds the gate.
function shed(x, z) {
  const y0 = topAt(x + 6, z + 6);
  for (let a = -1; a <= 13; a++) for (let b = -1; b <= 13; b++) firm(x + a, z + b);
  for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12; b++) for (let y = -1; y <= 13; y++) {
    const edge = (a === 0 || a === 12) + (b === 0 || b === 12) + (y === 13), wall = edge > 0 || y === -1, i = at(x + a, y0 + y, z + b);
    const door = a === 0 && b >= 4 && b <= 8 && y >= 0 && y <= 10, win = b === 12 && a >= 3 && a <= 9 && y >= 5 && y <= 7;
    if (!wall) { if (typeAt(i) !== EMPTY) put(i, EMPTY); continue; }
    hollow(i, door ? WOOD : win ? GLASS : edge > 1 ? DARK : y === -1 ? DARK : (a + b) % 6 === 0 ? DARK : METAL);
  }
  // The generator: a glowing core in a dark frame.
  for (let a = 4; a <= 8; a++) for (let b = 4; b <= 8; b++) for (let y = 0; y <= 8; y++) {
    const rim = (a === 4 || a === 8) && (b === 4 || b === 8), mid = a > 4 && a < 8 && b > 4 && b < 8;
    if (y === 0 || y === 8 || rim) put(at(x + a, y0 + y, z + b), DARK); else if (mid) put(at(x + a, y0 + y, z + b), CORE);
  }
  for (let y = 9; y <= 12; y++) put(at(x + 6, y0 + y, z + 6), DARK);
  LEVEL.generator[1] = y0 + 4;
}
// The cable from the shed to the gate, laid in the ground: something to follow.
function cable(x0, z0, x1, z1) {
  let x = x0, z = z0;
  while (x !== x1 || z !== z1) { if (x !== x1) x += Math.sign(x1 - x); else z += Math.sign(z1 - z); const i = at(x, topAt(x, z) - 1, z); if (typeAt(i) === TURF || typeAt(i) === EARTH) put(i, REDP); }
}

// The energy gate across the second pass: two pylons and the field between them.
let gateCells = [], gateStage = -1;
function gate() {
  gateCells = []; gateStage = -1;
  const x = GATE.x, y0 = topAt(x, GATE.z);
  for (const s of [-1, 1]) for (let a = -1; a <= 2; a++) for (let b = 0; b <= 2; b++) {
    const X = x + a, Z = GATE.z + s * (GATE.half + 4 + b);
    firm(X, Z);
    for (let y = Math.max(1, topAt(X, Z) - 2); y < y0 + 22; y++) hollow(at(X, y, Z), y > y0 + 19 ? CORE : (y + 3) % 6 === 0 ? REDP : DARK);
  }
  for (let z = GATE.z - 20; z <= GATE.z + 20; z++) for (let a = 0; a <= 1; a++) for (let y = topAt(x + a, z); y < y0 + 20; y++) { const i = at(x + a, y, z); if (typeAt(i) === EMPTY) { put(i, FIELD); gateCells.push(i); } }
}
function openGate() { if (gateStage < 0) gateStage = 0; }

// The rescue beacon: a mast with a dish on a stone foot, and the console that wants a power cell.
function beacon(x, z) {
  const y0 = topAt(x, z);
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { firm(x + a, z + b); for (let y = topAt(x + a, z + b); y < y0 + (Math.abs(a) < 4 && Math.abs(b) < 4 ? 2 : 1); y++) hollow(at(x + a, y, z + b), STONE); }
  for (let y = y0 + 2; y < y0 + 30; y++) for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) put(at(x + a, y, z + b), y % 7 === 0 ? REDP : METAL);
  for (let a = -4; a <= 5; a++) for (let b = -4; b <= 5; b++) { const far = Math.hypot(a - .5, b - .5); if (far < 5) for (let t = 0; t < 2; t++) put(at(x + a, y0 + 24 + Math.round(far * .6) + t, z + b), far > 3.8 ? DARK : HULL); }
  for (let a = -5; a <= -4; a++) for (let b = -1; b <= 2; b++) for (let y = 1; y <= 4; y++) hollow(at(x + a, y0 + y, z + b), y === 4 ? PLASTIC : DARK);      // the console, on the side the player comes from
  LEVEL.console[1] = y0 + 3;
}
// A landing pad: a round plate set flush in the ground, with a red rim and a pale cross to come down on.
function landing(x, z, r) {
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    const far = Math.hypot(a, b);
    if (far > r + .3) continue;
    firm(x + a, z + b);
    put(at(x + a, topAt(x + a, z + b) - 1, z + b), far > r - 1.6 ? REDP : (Math.abs(a) <= 1 || Math.abs(b) <= 1) && far < r - 4 ? HULL : DARK);
  }
}
// The beacon lit: a light at the top of the mast.
function lightBeacon() { const [x, z] = LEVEL.beacon; for (let y = topAt(x, z) + 30; y < topAt(x, z) + 34; y++) for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) put(at(x + a, y, z + b), CORE); }

// ---- More pieces to build with ----
// A bore: a round tunnel through anything, bedrock included, along a line of points [x, floor, z]. Ribs of bone ring it every few steps,
// the way the worm left them, and glowing crystal grows on the walls to see by.
function bore(points, r, room) {
  const mid = [];
  for (let k = 0; k + 1 < points.length; k++) {
    const [ax, ay, az] = points[k], [bx, by, bz] = points[k + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az));
    for (let j = 0; j < n; j++) mid.push([ax + (bx - ax) * j / n, ay + (by - ay) * j / n, az + (bz - az) * j / n, (bx - ax) / n, (bz - az) / n]);
  }
  const R = Math.ceil(r);
  for (const [cx, fy, cz] of mid) {
    const X0 = Math.round(cx), Z0 = Math.round(cz), floor = Math.round(fy), cy = floor + r * .62;
    for (let y = floor; y <= cy + r; y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      if (Math.hypot(X, y - cy, Z) > r + .6 * (hash3(X0 + X, y, Z0 + Z, 61) - .5) || !inside(X0 + X, y, Z0 + Z) || y < 1) continue;
      const i = at(X0 + X, y, Z0 + Z);
      if (typeAt(i) !== EMPTY) hollow(i, EMPTY);
    }
    for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) used[X0 + X + (Z0 + Z) * MAPW] = 1;
  }
  mid.forEach(([cx, fy, cz, dx, dz], k) => {
    const X0 = Math.round(cx), Z0 = Math.round(cz), floor = Math.round(fy), cy = floor + r * .62;
    if (k % 9 === 4) for (let y = floor; y <= cy + r + 1; y++) for (let Z = -R - 1; Z <= R + 1; Z++) for (let X = -R - 1; X <= R + 1; X++) {       // a rib
      const far = Math.hypot(X, y - cy, Z), along = X * dx + Z * dz, i = at(X0 + X, y, Z0 + Z);
      if (Math.abs(along) >= .8 || far <= r - 1.6 || far >= r + 1 || !inside(X0 + X, y, Z0 + Z) || typeAt(i) !== EMPTY || Math.hypot(X0 + X - room[0], Z0 + Z - room[2]) < room[3] + 2) continue;
      let clear = true;                                    // a rib never sticks out into the next stretch of the bore, where it bends
      for (let j = Math.max(0, k - 8); j <= Math.min(mid.length - 1, k + 8) && clear; j++) clear = Math.hypot(X0 + X - mid[j][0], y - (Math.round(mid[j][1]) + r * .62), Z0 + Z - mid[j][2]) > r - 1.9;
      if (clear) put(i, BONE);
    }
    if (k % 13 === 7) crystals(Math.round(cx - dz * (r - 1.5) * (k % 2 ? 1 : -1)), Math.round(cz + dx * (r - 1.5) * (k % 2 ? 1 : -1)), floor, 3 + k % 3);
  });
}
// A round chamber on a bore, with a pool in its floor. flat: how much lower it is than a ball would be.
function den(x, fy, z, r, flat = 1.25) {
  for (let y = fy - 1; y <= fy + r; y++) for (let Z = -r; Z <= r; Z++) for (let X = -r; X <= r; X++) {
    const far = Math.hypot(X, (y - fy) * flat, Z) + (hash3(x + X, y, z + Z, 62) - .5), i = at(x + X, y, z + Z);
    if (far > r || y < 1) continue;
    if (y >= fy) { if (typeAt(i) !== EMPTY) hollow(i, EMPTY); }
    else if (Math.hypot(X - 4, Z + 3) < 5) hollow(i, WATER);
  }
  for (let k = 0; k < 7; k++) { const a = k * .9 + .4; crystals(Math.round(x + Math.cos(a) * (r - 2.5)), Math.round(z + Math.sin(a) * (r - 2.5)), fy, 3 + k % 4); }
  for (let k = 0; k < 30; k++) { const X = x + Math.round((hash2(k, 1, 63) - .5) * r * 1.5), Z = z + Math.round((hash2(k, 2, 63) - .5) * r * 1.5), i = at(X, fy, Z); if (typeAt(i) === EMPTY && typeAt(i - UP) !== EMPTY && typeAt(i - UP) !== WATER) put(i, k % 4 ? GORE : COMB); }
}
// Glowing crystal: a few spikes of different heights, standing on the floor at height y.
function crystals(x, z, y, n) {
  for (let k = 0; k < n; k++) {
    const X = x + Math.round((hash2(x + k, z, 64) - .5) * 4), Z = z + Math.round((hash2(x, z + k, 65) - .5) * 4), tall = 2 + Math.floor(hash2(X, Z, 66) * 5);
    let Y = y;
    while (Y < H - 12 && typeAt(at(X, Y, Z)) !== EMPTY) Y++;
    while (Y > 2 && typeAt(at(X, Y - 1, Z)) === EMPTY) Y--;
    for (let j = 0; j < tall; j++) { const i = at(X, Y + j, Z); if (typeAt(i) === EMPTY) put(i, j === tall - 1 ? GLASS : CORE); }
  }
}
// The worm's ribs: arches of bone in a row, left lying where it died. They mark the mouth of the bore.
function ribs(x, z, dx, dz, n, r) {
  for (let k = 0; k < n; k++) {
    const cx = Math.round(x + dx * k * 8), cz = Math.round(z + dz * k * 8), y0 = Math.min(topAt(cx, cz), topAt(Math.round(cx - dz * r), Math.round(cz + dx * r)), topAt(Math.round(cx + dz * r), Math.round(cz - dx * r))), R = r - k % 2;
    for (let a = -R - 1; a <= R + 1; a++) for (let t = 0; t < 2; t++) {
      const X = Math.round(cx - dz * a + dx * t), Z = Math.round(cz + dx * a + dz * t), foot = Math.abs(a) >= R - 1 && Math.abs(a) <= R;
      if (!inside(X, 2, Z)) continue;
      if (foot) { firm(X, Z); for (let Y = Math.max(1, topAt(X, Z) - 2); Y < y0; Y++) hollow(at(X, Y, Z), BONE); }      // each end is set in the bedrock
      for (let y = 0; y <= R + 1; y++) { const far = Math.hypot(a, y), i = at(X, y0 + y, Z); if (far >= R - 1 && far <= R + .7 && typeAt(i) === EMPTY) put(i, BONE); }
      used[X + Z * MAPW] = 1;
    }
  }
}
// ---- The gorge ----
// The drawbridge: two pairs of pylons, a stub of deck on each rim, and the rest of the deck, which runs out from both ends
// when the winch is turned. The far rim is higher, so the deck climbs a cube every few steps.
let spanCols = [], spanStage = -1;
function drawbridge() {
  spanCols = []; spanStage = -1;
  const z0 = GORGE.bridge, z1 = z0 + GORGE.wide - 1;
  let xa = 1e9, xb = 0;
  for (let z = z0; z <= z1; z++) { xa = Math.min(xa, Math.floor(rimX(z, -1)) - 3); xb = Math.max(xb, Math.ceil(rimX(z, 1)) + 3); }
  const deckY = x => Math.round(GORGE.west - 1 + (GORGE.east - GORGE.west) * Math.min(1, Math.max(0, (x - xa - 3) / (xb - xa - 6))));
  const column = x => { const list = [], y = deckY(x); for (let z = z0; z <= z1; z++) { list.push([at(x, y, z), (x + z) % 5 === 0 ? METAL : DARK], [at(x, y - 1, z), DARK]); if (z === z0 || z === z1) list.push([at(x, y + 1, z), x % 6 === 0 ? REDP : DARK]); } return list; };
  const n = xb - xa + 1;
  for (let k = 0; k < Math.ceil(n / 2); k++) { const cells = column(xa + k); if (xb - k !== xa + k) cells.push(...column(xb - k)); spanCols.push(cells); }
  for (let k = 0; k < 6; k++) for (const [i, t] of spanCols[k]) if (typeAt(i) === EMPTY) put(i, t);                  // the stubs
  for (const [x, top] of [[xa - 1, GORGE.west], [xb + 1, GORGE.east]]) for (const z of [z0 - 3, z1 + 2]) {             // the pylons
    for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) { firm(x + a, z + b); for (let y = Math.max(1, topAt(x + a, z + b) - 2); y < top + 13; y++) hollow(at(x + a, y, z + b), y > top + 10 ? CORE : (y + 2) % 5 === 0 ? REDP : DARK); }
  }
  for (let x = xa - 8; x <= xb + 8; x++) for (let z = z0 - 4; z <= z1 + 4; z++) used[x + z * MAPW] = 1;
}
function runBridge() { if (spanStage < 0) spanStage = 0; }
// The winch house: a stone hut open to the south, with the drum of the winch inside and a red lamp on a mast over the roof.
function winchHouse(x, z) {
  const y0 = topAt(x, z);
  for (let a = -7; a <= 7; a++) for (let b = -6; b <= 6; b++) {
    firm(x + a, z + b);
    for (let y = -1; y <= 10; y++) {
      const side = Math.abs(a) === 7, back = b === -6, front = b === 6, roof = y === 10, floor = y === -1, i = at(x + a, y0 + y, z + b);
      const door = front && Math.abs(a) <= 4 && y >= 0 && y <= 8, slit = side && Math.abs(b) <= 2 && y >= 4 && y <= 6;
      if ((side || back || front || roof || floor) && !door && !slit) hollow(i, roof ? DARK : floor ? STONE : (a + b + y) % 7 === 0 ? DARK : STONE);
      else if (typeAt(i) !== EMPTY) { if (typeAt(i) === WALL) { count[WALL]--; count[EMPTY]++; cell[i] = EMPTY; } else put(i, EMPTY); }
    }
  }
  // The drum, on its side between two cheeks, and the lever in front of it.
  for (let a = -3; a <= 3; a++) for (let y = 0; y <= 5; y++) for (let b = -4; b <= -1; b++) {
    const cheek = Math.abs(a) === 3, round = Math.hypot(y - 2.5, b + 2.5) < 2.4;
    if (cheek) put(at(x + a, y0 + y, z + b), DARK); else if (round) put(at(x + a, y0 + y, z + b), (a + y) % 2 ? METAL : REDP);
  }
  for (let y = 0; y <= 3; y++) put(at(x, y0 + y, z + 1), y === 3 ? CORE : DARK);
  for (let y = 11; y < 22; y++) put(at(x - 6, y0 + y, z - 5), y > 19 ? CORE : DARK);
  LEVEL.winch[1] = y0 + 2;
  for (let a = -9; a <= 9; a++) for (let b = -8; b <= 12; b++) used[x + a + (z + b) * MAPW] = 1;
}
// A giant of the old forest, dead and bare but for a tuft at its top: four cubes thick, taller than the gorge is wide, and leaning
// out over it. Cut half way through anywhere near the foot and it goes over, always the way it leans, and comes to rest as a
// log from its own stump up to the far rim. The fall is drawn by the level, not left to chance: the giant swings down about its foot.
const GIANTS = [];
const leanOf = (g, y) => Math.floor((y - g.base) / 8);
function giant(x, z) {
  const base = topAt(x, z), tall = Math.min(H - 3 - LIFT - base, 40), g = { x, z, base, tall, cells: [], drawn: [], step: -1 };
  for (let a = -1; a <= 8; a++) for (let b = -1; b <= 4; b++) firm(x + a, z + b);
  for (let y = Math.max(1, base - 2); y < base + tall; y++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const i = at(x + a + (y < base ? 0 : leanOf(g, y)), y, z + b);
    hollow(i, WOOD); if (y >= base + 3) g.cells.push(i);
  }
  for (let a = -1; a <= 4; a++) for (let b = -1; b <= 4; b++) if ((a < 0 || a > 3) !== (b < 0 || b > 3)) { const i = at(x + a, base, z + b); if (typeAt(i) === EMPTY) put(i, WOOD); }      // roots
  const top = leanOf(g, base + tall - 1);
  for (let a = -1; a <= 4; a++) for (let b = -1; b <= 4; b++) for (let y = base + tall - 5; y < base + tall + 1; y++) {
    const i = at(x + top + a, y, z + b);
    if (typeAt(i) === EMPTY && y < H - 2 && hash3(x + a, y, z + b, 71) < .7 && (y < base + tall || (a >= 0 && a < 4 && b >= 0 && b < 4))) { put(i, LEAF); g.cells.push(i); }
  }
  // Where it will lie: from the ground just east of its foot to a few cubes on to the far rim.
  g.px = x + 4.5; g.py = base + 1.5; g.ex = Math.ceil(rimX(z + 2, 1)) + 7; g.ey = GORGE.east + 1.5;
  g.long = Math.hypot(g.ex - g.px, g.ey - g.py); g.from = Math.atan2(tall, 5); g.to = Math.atan2(g.ey - g.py, g.ex - g.px);
  GIANTS.push(g);
}
const FALL_TICKS = 44;
function giantsTick() {
  for (const g of GIANTS) {
    if (g.step < 0) {
      if (g.step === -2 || tick % 2) continue;
      // Is it cut most of the way through at any height a gun or a blast could reach?
      for (let y = g.base + 3; y < g.base + 16 && g.step < 0; y++) {
        let n = 0;
        for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (typeAt(at(g.x + a + leanOf(g, y), y, g.z + b)) === WOOD) n++;
        if (n <= 8) g.step = 0;                                  // half way through is enough: the lean does the rest
      }
      if (g.step < 0) continue;
      for (const i of g.cells) if (typeAt(i) === WOOD || typeAt(i) === LEAF) put(i, EMPTY);
      solidsChanged = true;
    }
    // One more step of the swing: what was drawn last time is taken away and the trunk is drawn again, a little lower.
    const k = Math.min(1, ++g.step / FALL_TICKS), turn = g.from + (g.to - g.from) * k * k, cx = Math.cos(turn), cy = Math.sin(turn);
    for (const i of g.drawn) if (typeAt(i) === WOOD) put(i, EMPTY);
    g.drawn = [];
    const seen = new Set();
    for (let t = 0; t <= g.long; t += .5) for (const s of [-1.2, -.4, .4, 1.2]) {
      const X = Math.floor(g.px + cx * t - cy * s), Y = Math.floor(g.py + cy * t + cx * s);
      if (seen.has(X + Y * 4096) || !inside(X, Y, g.z)) continue;
      seen.add(X + Y * 4096);
      for (let b = 0; b < 4; b++) { const i = at(X, Y, g.z + b), m = typeAt(i); if (m === EMPTY || m === LEAF || KIND[m] === TIMED || KIND[m] === LIQUID) { put(i, WOOD); g.drawn.push(i); } }
    }
    solidsChanged = true;
    if (g.step >= FALL_TICKS) { g.step = -2; g.drawn = []; events.push({ fell: 1, x: (g.px + g.ex) / 2, y: g.ey, z: g.z + 2 }); }
    else if (g.step === 1) events.push({ fell: 0, x: g.px, y: g.py + 6, z: g.z + 2 });
  }
}

// A plank bridge on posts, east to west across water. It burns, and it can be shot out from under whoever is on it.
function bridge(x0, x1, z, wide) {
  const y = Math.max(topAt(x0, z), topAt(x1, z));
  for (let x = x0; x <= x1; x++) for (let b = 0; b < wide; b++) {
    const post = (x - x0) % 7 === 3 && (b === 0 || b === wide - 1), i = at(x, y, z + b);
    if (typeAt(i) === EMPTY || typeAt(i) === WATER) put(i, WOOD);
    if (post) { for (let Y = y - 1; Y > 0 && typeAt(at(x, Y, z + b)) !== WALL; Y--) put(at(x, Y, z + b), WOOD); hollow(at(x, Math.max(1, topAt(x, z + b) - 1), z + b), WOOD); put(at(x, y + 1, z + b), WOOD); put(at(x, y + 2, z + b), WOOD); }
    else if ((b === 0 || b === wide - 1) && (x - x0) % 7 !== 0) { const j = at(x, y + 2, z + b); if (typeAt(j) === EMPTY) put(j, WOOD); }      // a rail
    used[x + (z + b) * MAPW] = 1;
  }
}
// A stone pillbox: thick walls, a slit to shoot from on three sides, open at the back (the east).
function bunker(x, z) {
  const y0 = topAt(x + 5, z + 5);
  for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) {
    firm(x + a, z + b);
    for (let y = topAt(x + a, z + b); y <= y0 + 12; y++) {
      const edge = a === 0 || a === 10 || b === 0 || b === 10, top = y >= y0 + 11, slit = y >= y0 + 6 && y <= y0 + 7 && a < 9 && (a > 1 || (b > 1 && b < 9)), back = a === 10 && b > 2 && b < 8 && y <= y0 + 10;
      if ((edge && !slit && !back) || top || y < y0) hollow(at(x + a, y, z + b), STONE);
    }
    used[x + a + (z + b) * MAPW] = 1;
  }
}

// ---- Things to use ----
// A load caught in a tree: a crate hanging by a red strap from a branch. Cut the strap, the branch or the tree and it comes down on
// whatever is under it. Leaves are cleared from round it, so that nothing else holds it up and it can be seen from the ground.
function hang(x, z, side, high, heavy) {
  const y = topAt(x, z) + high, dx = side[0], dz = side[1], w = heavy ? 7 : 5, h = w >> 1, out = 4 + h;
  const cx = x + dx * out + (dx < 0 ? 0 : 1), cz = z + dz * out + (dz < 0 ? 0 : 1), by = y + w + 3;        // the crate's middle column, and the branch's height
  for (let a = -h - 2; a <= h + 2; a++) for (let b = -h - 2; b <= h + 2; b++) for (let Y = topAt(cx + a, cz + b); Y <= by + 2; Y++) { const i = at(cx + a, Y, cz + b); if (typeAt(i) === LEAF) put(i, EMPTY); }
  for (let k = 1; k <= out; k++) for (let t = 0; t < 2; t++) { const i = at(x + dx * k + (dx < 0 ? 0 : 1) + (dz ? t : 0), by, z + dz * k + (dz < 0 ? 0 : 1) + (dx ? t : 0)); if (typeAt(i) === EMPTY || typeAt(i) === LEAF) put(i, WOOD); }     // the branch
  for (let Y = y + w; Y < by; Y++) put(at(cx, Y, cz), REDP);                                             // the strap
  for (let a = -h; a <= h; a++) for (let b = -h; b <= h; b++) for (let Y = 0; Y < w; Y++) {
    const edge = (Math.abs(a) === h) + (Math.abs(b) === h) + (Y === 0 || Y === w - 1);
    put(at(cx + a, y + Y, cz + b), heavy ? (edge > 1 ? DARK : STONE) : edge > 1 ? DARK : PLASTIC);
  }
  LOADS.push([cx, y, cz]);
}
// A blast pod: a red bulb on a stalk that goes off like a small charge.
function blastPod(x, z) {
  const y = topAt(x, z);
  if (typeAt(at(x, y, z)) !== EMPTY) return;
  firm(x, z);
  for (let k = 0; k < 3; k++) hollow(at(x, y - 2 + k + 1, z), WOOD);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let Y = 2; Y <= 4; Y++) { const i = at(x + a, y + Y, z + b); if (typeAt(i) === EMPTY) put(i, a || b || Y !== 3 ? REDP : TNT); }
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a === 0) !== (b === 0)) { const i = at(x + a, y + 3, z + b); put(i, TNT); }
  used[x + z * MAPW] = 1;
}
// A water bulb: a skin of leaf full of water on a short stump. Bullets burst it.
function waterBulb(x, z) {
  const y = topAt(x, z);
  if (typeAt(at(x, y + 1, z)) !== EMPTY || y > 20) return;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) firm(x + a, z + b);
  for (let k = -2; k < 2; k++) hollow(at(x, y + k, z), WOOD);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let Y = 0; Y <= 6; Y++) {              // a rounded box: every cube of the skin shares a face with the next
    const out = (Math.abs(a) === 3) + (Math.abs(b) === 3) + (Y === 0 || Y === 6), i = at(x + a, y + 2 + Y, z + b);
    if (out < 3 && typeAt(i) === EMPTY) put(i, out ? LEAF : WATER);
  }
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) used[x + a + (z + b) * MAPW] = 1;
}

// The engine that tore off: a broken shell lying in the clearing with burning fuel round it.
function wreck(x, z) {
  const y0 = topAt(x, z);
  for (let a = -6; a < 30; a++) for (let b = -8; b < 18; b++) used[x + a + (z + b) * MAPW] = 1;
  for (let a = 0; a < 20; a++) for (let b = 0; b < 8; b++) for (let y = 0; y < 8; y++) {
    const ring = b === 0 || b === 7 || y === 0 || y === 7, torn = hash3(a, y, b, 31) < .12 + a * .03;
    if (!ring || torn) continue;
    const i = at(x + a, y0 + y - 1, z + b + Math.floor(a / 6));
    if (typeAt(i) === EMPTY || typeAt(i) === TURF || typeAt(i) === EARTH) put(i, a < 3 ? DARK : HULL);
  }
  for (let k = 0; k < 16; k++) { const px = x + 4 + Math.floor(hash2(k, 1, 32) * 22), pz = z - 4 + Math.floor(hash2(k, 2, 32) * 16), i = at(px, topAt(px, pz), pz); if (typeAt(i) === EMPTY) put(i, k % 3 ? OIL : EMBER); }
}

const SAP = new Set(), LOADS = [], HANG = [[362, 76, [1, 0], 14, 1], [386, 120, [0, 1], 13, 0], [452, 108, [-1, 0], 15, 1], [400, 170, [0, -1], 13, 0], [476, 150, [1, 0], 14, 1], [350, 150, [1, 0], 14, 0], [236, 76, [0, 1], 13, 0]];
const BLAST = [[340, 100], [380, 60], [424, 96], [446, 170], [404, 206], [490, 128], [366, 190], [510, 180], [586, 130], [620, 170], [232, 62], [760, 150], [800, 80], [940, 120]];
const BULBS = [[350, 120], [396, 150], [452, 190], [380, 90], [472, 84], [508, 124], [236, 40]];
// ---- The stronghold ----
// A shield pylon: a glowing core in a dark frame, three cubes square and seven high. The game watches the core.
function pylonAt(n, x, y0, z) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 0; y < 7; y++) hollow(at(x + a, y0 + y, z + b), y === 0 || y === 6 || (a && b) ? DARK : CORE);
  LEVEL.pylons[n][1] = y0 + 3;
  watch(x - 1, y0 + 1, z - 1, x + 1, y0 + 5, z + 1, CORE);
}
// The first pylon stands on a wooden tower: four legs, a deck, the pylon on the deck. Cut the legs and it comes down.
function pylonTower(x, z) {
  claim(x + 4, z + 4, 12);
  PROPS.pylonTower(x, z);
  let y = H - 2; while (y > 2 && typeAt(at(x + 4, y, z + 4)) === EMPTY) y--;        // the top of what was built
  LEVEL.pylons[0][1] = y - 3;
  watch(x + 3, y - 5, z + 3, x + 5, y - 1, z + 5, CORE);
}
// The second stands in a pond of acid, in a basin of bedrock that the acid cannot eat.
function pylonPond(x, z) {
  const R = 12, y0 = Math.max(4, topAt(x, z) - 1);              // the acid's surface is one cube under the ground round it
  claim(x, z, R + 4);
  for (let a = -R - 3; a <= R + 3; a++) for (let b = -R - 3; b <= R + 3; b++) {
    const far = Math.hypot(a, b) + 1.5 * (hash2(x + a, z + b, 71) - .5), X = x + a, Z = z + b;
    if (far > R + 3) continue;
    const deep = far < R ? Math.min(3, 1 + Math.floor((R - far) * .8)) : 0;        // how far the basin goes down here
    for (let y = 1; y < H - 2; y++) {
      const i = at(X, y, Z);
      if (y < y0 - deep || (far >= R && y < y0 + 1)) { if (typeAt(i) !== WALL) { put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; } }
      else if (y < y0) hollow(i, ACID);
      else if (far < R + 1.5 && typeAt(i) !== EMPTY) hollow(i, EMPTY);
    }
    tops[X + Z * MAPW] = far < R ? y0 - deep : y0 + 1; beds[X + Z * MAPW] = tops[X + Z * MAPW];
  }
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {                // the plinth: bedrock in the acid, a red cap a cube over it
    for (let y = y0 - 3; y < y0; y++) { const i = at(x + a, y, z + b); if (typeAt(i) !== WALL) { put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; } }
    hollow(at(x + a, y0, z + b), REDP);
  }
  pylonAt(1, x, y0 + 1, z);
}
// The third is in a chamber off the second bore, between its two falls of earth.
function pylonCave(x, fy, z0, z1) {
  for (let z = z0; z <= z1 - 6; z++) for (let a = -6; a <= 6; a++) for (let y = fy; y <= fy + 11; y++) {
    const i = at(x + a, y, z);
    if (Math.hypot(a, (y - fy - 4) * .9) < 6 + .8 * (hash3(x + a, y, z, 72) - .5) && typeAt(i) !== EMPTY) hollow(i, EMPTY);
  }
  den(x, fy, z1, 10);
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) hollow(at(x + a, fy - 1, z1 + b), DARK);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = fy; y < fy + 8; y++) hollow(at(x + a, y, z1 + b), EMPTY);
  pylonAt(2, x, fy, z1);
  for (let z = z0; z < z1 - 2; z++) { const i = at(x - 2, fy - 1, z); if (typeAt(i) !== EMPTY && typeAt(i) !== WATER) hollow(i, REDP); }   // the cable shows the way in
}
// The alarm mast on the way up to the stronghold: a pole with a red lamp. While the lamp is whole it can call the fort.
function alarmMast(x, z) {
  claim(x, z, 4);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) firm(x + a, z + b);       // bedrock all round its foot, or it tips
  const y0 = topAt(x, z);
  for (let y = y0 - 2; y < y0 + 15; y++) hollow(at(x, y, z), y % 5 === 0 ? REDP : DARK);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = y0 + 15; y < y0 + 18; y++) hollow(at(x + a, y, z + b), REDP);
  LEVEL.alarm[1] = y0 + 16;
  watch(x - 1, y0 + 15, z - 1, x + 1, y0 + 17, z + 1, REDP);
}
// The fort: stone walls on three sides of the beacon's ground (the cliff is the fourth), a wooden gate between two gate towers in
// the west wall, and a stretch of the south wall that was patched with earth.
function fort() {
  const F = FORT, wallAt = (X, Z, top, what) => { firm(X, Z); for (let y = Math.max(1, topAt(X, Z) - 2); y <= top; y++) { const i = at(X, y, Z); if (typeAt(i) === EMPTY || typeAt(i) === WALL || typeAt(i) === TURF || typeAt(i) === EARTH) hollow(i, what(y)); } };
  const stone = (X, Z) => y => y === F.top ? DARK : (X * 3 + y * 5 + Z * 7) % 11 === 0 ? DARK : STONE;
  for (let z = F.north; z <= F.south + 1; z++) for (let a = 0; a < 2; a++) {
    const X = F.wall + a, gateway = Math.abs(z - F.z) <= 3;
    // The gate is all wood, so it can be shot, burned or broken through, and stops short of the beam over it, so nothing is left hanging in the way.
    if (gateway) { hollow(at(X, F.top, z), DARK); if (!a) for (let y = topAt(X, z); y <= F.y + 6; y++) hollow(at(X, y, z), WOOD); continue; }
    wallAt(X, z, F.top + (a === 0 && z % 4 < 2 ? 2 : 0), stone(X, z));
  }
  for (const Z0 of [F.north, F.south]) for (let x = F.wall; x <= W - 4; x++) for (let b = 0; b < 2; b++) {
    const Z = Z0 + b, patch = Z0 === F.south && x >= 968 && x <= 973;
    if (topAt(x, Z) > F.top) continue;
    wallAt(x, Z, F.top + (b === (Z0 === F.north ? 0 : 1) && x % 4 < 2 ? 2 : 0), patch ? y => (y > F.y + 8 ? STONE : EARTH) : stone(x, Z));
  }
  // The gate towers: solid, with a flat top a turret stands on.
  for (const s of [-1, 1]) for (let a = -2; a <= 3; a++) for (let b = 4; b <= 8; b++) wallAt(F.wall + a, F.z + s * b, F.top, y => y === F.top ? DARK : (y % 6 === 0 ? REDP : STONE));
}
// The shield dome: a shell of the same field as the gate, over the whole fort, on a footing of bedrock so that nobody digs under it.
let domeCells = [], domeStage = -1;
function dome() {
  domeCells = []; domeStage = -1;
  const F = FORT;
  for (let x = F.x - F.a - 3; x <= Math.min(W - 2, F.x + F.a + 3); x++) for (let z = F.z - F.c - 3; z <= F.z + F.c + 3; z++) {
    const flat = ((x - F.x) / F.a) ** 2 + ((z - F.z) / F.c) ** 2;
    if (flat >= 1.1) continue;
    if (flat >= 1) { for (let y = 1; y < topAt(x, z); y++) { const i = at(x, y, z); if (typeAt(i) !== WALL) { put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; } } used[x + z * MAPW] = 1; }
    for (let y = topAt(x, z); y < H - 2; y++) {
      const f = flat + (Math.max(0, y - F.y) / F.b) ** 2, i = at(x, y, z);
      if (f >= 1 && f < 1.1 && typeAt(i) === EMPTY) { put(i, FIELD); domeCells.push(i); }
    }
  }
}
function dropDome() { if (domeStage < 0) domeStage = 0; }
function domeTick() {
  if (domeStage < 0 || !domeCells.length) return;
  let top = 0;                                                // it dies from the top down, a layer a tick
  for (const i of domeCells) top = Math.max(top, i >> YS);
  domeCells = domeCells.filter(i => { if (i >> YS < top) return true; if (typeAt(i) === FIELD) put(i, EMPTY); return false; });
}

// ---- Drop pods ----
// What a raider drop pod is made of, cube by cube: a, b from its middle, y up from its floor plate. 0 nothing, 1 dark metal, 2 red
// plastic, 3 hull. Four legs, a doorway in each side and a roof. shut: with its doors on, as it is on the way down.
function podShape(a, y, b, shut) {
  const r2 = a * a + b * b;
  if (y === 0) return r2 <= 13 ? 1 : 0;
  if (y <= 10) {
    if (r2 > 13 || r2 <= 6) return 0;
    if ((Math.abs(a) <= 1 || Math.abs(b) <= 1) && y <= 8) return shut ? 3 : 0;
    return y === 9 ? 2 : (a + b + y) % 4 === 0 ? 3 : 1;
  }
  return y === 11 ? (r2 <= 13 ? 3 : 0) : y === 12 ? (r2 <= 5 ? 1 : 0) : y === 13 ? (r2 <= 1 ? 2 : 0) : 0;
}
// A pod has come down at x, z with its floor at height y: it is stood there, cube by cube, and whatever was in its way is gone.
// big: the siege mech's pod, which bursts on landing. All that is left of it is a broken rim.
function standPod({ x, y, z, big }) {
  x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
  const set = (X, Y, Z, t) => { if (!inside(X, Y, Z)) return; const i = at(X, Y, Z); if (typeAt(i) !== WALL) put(i, t); };
  if (big) {
    for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) {
      const r = Math.hypot(a, b), h = Math.floor(hash2(x + a, z + b, 77) * 7) - 2;
      if (r > 6.6 && r <= 8.4) for (let k = 0; k < h; k++) set(x + a, y + k, z + b, (a + b + k) % 3 ? DARK : HULL);
    }
    return;
  }
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let k = 0; k <= 13; k++) {
    const t = podShape(a, k, b);
    if (t || (k > 0 && k <= 11 && a * a + b * b <= 13)) set(x + a, y + k, z + b, [EMPTY, DARK, REDP, HULL][t]);
  }
}

// An earth fall across a bore: it has to be dug through.
function plug(x, z, turned) {
  for (let a = -3; a <= 3; a++) for (let b = -BORE_R - 3; b <= BORE_R + 3; b++) for (let y = 1; y < 32; y++) { const i = turned ? at(x + b, y, z + a) : at(x + a, y, z + b); if (typeAt(i) === EMPTY) put(i, EARTH); }
}
function buildLevel() {
  if (landUp) liftHeights(-LIFT);
  clear();
  used.fill(0); KEEP.length = 0; TARGETS.length = 0; LOADS.length = 0; GIANTS.length = 0;
  ground(); bed0.set(beds);
  ship();
  crashSite();
  ruins(184, 58);
  wreck(140, 130);
  // Everything built, before the forest grows round it.
  bore(BORE, BORE_R, [...DEN, 20]); den(DEN[0], DEN[1], DEN[2], 20, 1.05);
  ribs(222, 50, 1, 0, 3, 15);
  // The gorge: the drawbridge on the road, the winch house upstream with its cable along the rim, and the giants at the narrows.
  drawbridge();
  winchHouse(Math.floor(LEVEL.winch[0]), GORGE.winch - 3);
  cable(Math.floor(LEVEL.winch[0]) + 9, GORGE.winch + 6, Math.floor(LEVEL.winch[0]) + 9, GORGE.bridge - 6); cable(Math.floor(LEVEL.winch[0]) + 9, GORGE.bridge - 6, LEVEL.span[0] - 2, GORGE.bridge - 6);
  claim(LEVEL.giants[0], GORGE.narrows, 16);
  for (const b of [-9, -1, 7]) giant(Math.floor(rimX(GORGE.narrows + b + 2, -1)) - 7, GORGE.narrows + b);
  bunker(604, 128);
  // The boneyard: what is left of the worm lies in a line from the gate to where it went under the last ridge.
  bore(BORE2, BORE_R, [...DEN2, 18]); den(DEN2[0], DEN2[1], DEN2[2], 18, 1.05);
  for (const [x, z, turned] of PLUGS) plug(x, z, turned);
  ribs(736, 100, 1, 0, 3, 12); ribs(776, 128, 0, 1, 3, 11); ribs(796, 176, 1, 0, 3, 12); ribs(806, 200, 1, 0, 2, 15);
  for (const [x, z] of LEVEL.nest) claim(x, z, 12);
  claim(LEVEL.pod[0], LEVEL.pod[1] - 6, 20);
  for (const [x, z, kind] of LEVEL.nest) [mound, blister, hive][kind](x, z);
  pod(LEVEL.pod[0], LEVEL.pod[1]);
  palisade(636, 54, 77); palisade(636, 93, 116);
  shed(674, 102);
  cable(687, 108, 700, 108); cable(700, 108, 700, 93);
  gate();
  // The stronghold: the pylons with their cables, then the fort round the beacon and the dome over it.
  pylonTower(779, 60); pylonPond(752, 192); pylonCave(852, 4, 207, 226);
  cable(788, 69, 788, 196); cable(766, 196, 830, 196); cable(830, 196, 832, 200);
  fort(); alarmMast(930, 150);
  beacon(LEVEL.beacon[0], LEVEL.beacon[1]);
  claim(LEVEL.landing[0], LEVEL.landing[1], 13); landing(LEVEL.landing[0], LEVEL.landing[1], 11);
  for (const [name, x, z, extra] of LAYOUT) PROPS[name](x, z, extra);
  dome();
  // Trees: thin round the ship, thick in the Ironwood, none in the camp. The ones that will carry a load are planted first, where they are wanted.
  let k = 0;
  for (const [x, z, , high, heavy] of HANG) if (clearOf(x, z, 2) && !used[x + z * MAPW]) { tree(x, z, k++, false, high + (heavy ? 7 : 5) + 6); used[x + z * MAPW] = 2; }
  // Half as many as the ground could carry: the forest is open enough to see a fight coming.
  for (let gz = 0; gz < 16; gz++) for (let gx = 0; gx < MAPW >> 4; gx++) {
    const x = gx * 16 + 2 + Math.floor(hash2(gx, gz, 41) * 11), z = gz * 16 + 2 + Math.floor(hash2(gx, gz, 42) * 11), far = Math.hypot(x - SHIP.x, z - 112);
    const wood = x > 322 && x < 528, much = far < 34 ? .1 : wood ? .55 : x > 528 ? .22 : .35;
    if (!clearOf(x, z, 3) || used[x + z * MAPW] || topAt(x, z) > 24 || hash2(gx, gz, 43) > much) continue;
    let close = false;
    for (const [hx, hz] of HANG) if (Math.hypot(x - hx, z - hz) < 14) close = true;
    if (close) continue;
    const sap = (wood || x > 528) && hash2(gx, gz, 46) < .22;
    tree(x, z, k++, sap);
    if (sap) SAP.add(x + z * MAPW);
  }
  for (const [x, z, side, high, heavy] of HANG) if (used[x + z * MAPW] === 2) hang(x, z, side, high, heavy);
  for (let n = 0; n < 40; n++) {
    const x = 16 + Math.floor(hash2(n, 3, 44) * (W - 60)), z = 16 + Math.floor(hash2(n, 4, 44) * 224);
    if (clearOf(x, z, 8) && !used[x + z * MAPW] && topAt(x, z) < 16 && typeAt(at(x, topAt(x, z) + 3, z)) === EMPTY) boulder(x, z, n);
  }
  for (const [x, z] of BLAST) if (clearOf(x, z, 1)) blastPod(x, z);
  for (const [x, z] of BULBS) if (clearOf(x, z, 2)) waterBulb(x, z);
  raiseLand();
  for (const t of TARGETS) t[7] = Math.max(1, held(t));
  setSkin();
  solidsChanged = true;
}
// How much is left of each thing the game watches, 0 to 1.
const held = ([x0, y0, z0, x1, y1, z1, t]) => { let n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (typeAt(at(x, y, z)) === t) n++; return n; };
const marks = () => TARGETS.map(t => held(t) / t[7]);
// On the page nothing is built: the heights are lifted here, to where the worker will have put the land.
if (typeof document !== 'undefined' && LIFT) liftHeights(LIFT);
