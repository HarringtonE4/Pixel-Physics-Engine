// Level four: Pale Anchor, an asteroid of ice with an old ice mine on it. This file is joined between places4.js and sim.js in
// the worker (and in the tests), where it builds the map out of cubes. The page never loads it: it reads places4.js for where
// things are. The map is the size of level three's: 512 x 128 x 512.
// The asteroid itself is bedrock, which never falls: rock below BASE4.rock, glacier ice from there up. Here bedrock breaks, and
// the glacier also melts beside anything hot. Ice the material (clear, and it falls and floats) is kept for what should move:
// the lid of the Well, the blocks the sleepers stand in, the ice over the furnace and the joints of the pipe, and whatever water freezes into.

const MAPW = 512, MAPH = 128, MAPD = 512;
const LEVEL = LEVEL4;
// Names sim.js hands to level one's tests. There is nothing of the kind here.
const BORE = [], BORE2 = [], PLUGS = [], HANG = [], GIANTS = [], GORGE = {}, gorgeHalf = () => 0, streamX = () => 0, rimX = () => 0;
function lowerRamp() {} function openGate() {} function dropDome() {} function lightBeacon() {} function runBridge() {}

const B4 = BASE4;

// The simulation's test for a standing piece that is top-heavy looks at every height down to the bottom of the map, so anything
// standing on bedrock counted as toppling. This is the same test, stopped at the piece's own foot (as levels two and three do).
function weakSpot4(cells, n, id) {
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

// ---- What breaks, melts and freezes ----
// All of the asteroid breaks but its lowest cubes, the ridges round the edge of the map and the ground right under the pumps (or a
// stray grenade would drop one into a pit).
const KEEP_EDGE4 = 12, KEEP4 = PUMPS4.map(([x, z]) => [x - 6, z - 6, x + 6, z + 6, 4, B4.ground - 1]);
function softWall4(i) {
  const x = i & XM, z = i >> XB & ZM, y = i >> YS;
  for (const [x0, z0, x1, z1, y0, y1] of KEEP4) if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= y0 && y <= y1) return false;
  return y >= 4 && x >= KEEP_EDGE4 && z >= KEEP_EDGE4 && x < MAPW - KEEP_EDGE4 && z < MAPD - KEEP_EDGE4;
}
// Where water may freeze (1) and where something keeps it from freezing (0): round the drill's core tray until the ember is taken,
// round the furnace once it is lit, and in the Well while the pumps are drawing it down.
const state4 = { lit: false, core: false, drain: 0, fallen: false, nests: [], burst: [], cores: [] };
function coldAt4(i) {
  const x = i & XM, z = i >> XB & ZM;
  if (!state4.core && Math.hypot(x - TRAY4.x, z - TRAY4.z) < 14) return 0;
  if (state4.lit && Math.abs(x - 80) < 16 && Math.abs(z - 186) < 16) return 0;
  if (state4.drain && Math.hypot(x - LAKE4.x, z - LAKE4.z) < LAKE4.r + 2) return 0;
  return 1;
}
// Which of the ice a flame melts: the top three cubes of the ground, and all of whatever stands over the plain (the spokes, the
// bergs, the avalanche, the ridges) down to the level of the plain. Under that the ice is old and hard and only breaks: melted all
// the way down to the rock, a tunnel sank into a trench ten deep that nobody with the ember in hand could jump out of.
let FLOOR4 = null;
function glacier4(i) {
  const y = i >> YS; if (y < B4.rock) return false;
  if (FLOOR4 === null) FLOOR4 = new Uint8Array(1 << YS);
  const c = i & (1 << YS) - 1;
  if (!FLOOR4[c]) { const t = top4(c & XM, c >> XB & ZM); FLOOR4[c] = Math.max(B4.rock, (t > B4.ground + 4 ? B4.ground : t) - 2); }
  return y >= FLOOR4[c] && softWall4(i);
}
const COLD4 = { at: coldAt4, ice: i => (i >> YS) >= B4.rock && softWall4(i), melts: glacier4, melt: 35 };

// ---- Putting cubes down ----
// All boxes here run from the first corner to the last, both included.
// rock: bedrock, written straight in. air: cuts a hollow out of it. Neither wakes anything: they are for building, when all is awake.
function rock4(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let i = at(x0, y, z), e = at(x1, y, z); i <= e; i++) {
    const t = cell[i] & 255;
    if (t === WALL) continue;
    if (t !== EMPTY) put(i, EMPTY);
    cell[i] = WALL; count[WALL]++; count[EMPTY]--;
  }
}
function air4(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let i = at(x0, y, z), e = at(x1, y, z); i <= e; i++) {
    const t = cell[i] & 255;
    if (t === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; } else if (t !== EMPTY) put(i, EMPTY);
  }
}
const room4 = r => air4(r.x0, r.y0, r.z0, r.x1, r.y1, r.z1);
// fill: any other material, through bedrock too. t may be a rule: (x, y, z) => material, or -1 to leave the cube as it is.
function fill4(x0, y0, z0, x1, y1, z1, t) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const i = at(x, y, z), want = typeof t === 'function' ? t(x, y, z) : t;
    if (want < 0) continue;
    if ((cell[i] & 255) === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; }
    if (want !== EMPTY || (cell[i] & 255) !== EMPTY) put(i, want);
  }
}
// The same on a running map: bedrock that goes takes whatever stood on it into account.
function clear4(i) { const t = typeAt(i); if (t === WALL) unwall(i); else if (t !== EMPTY) put(i, EMPTY); }
const count4 = (x0, y0, z0, x1, y1, z1, t) => { let n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let i = at(x0, y, z), e = at(x1, y, z); i <= e; i++) if ((cell[i] & 255) === t) n++; return n; };

// ---- The asteroid ----
function ground4() {
  for (let z = 1; z < MAPD - 1; z++) for (let x = 1; x < MAPW - 1; x++) {
    const top = Math.min(MAPH - 2, top4(x, z));
    for (let y = 1, i = at(x, 1, z); y < top; y++, i += UP) cell[i] = WALL;
    count[WALL] += top - 1; count[EMPTY] -= top - 1;
  }
}
// The Well: water under two cubes of old ice, which rest on a shelf all round the shore.
function lake4() {
  const L = LAKE4;
  for (let z = L.z - L.r - 2; z <= L.z + L.r + 2; z++) for (let x = L.x - L.r - 2; x <= L.x + L.r + 2; x++) {
    const far = Math.hypot(x - L.x, z - L.z);
    if (far >= L.r + 2) continue;
    if (far < L.r) for (let y = B4.lakeBed; y < B4.lakeIce; y++) put(at(x, y, z), WATER);
    put(at(x, B4.lakeIce, z), ICE); put(at(x, B4.lakeIce + 1, z), ICE);
  }
}
// The pumps draw the Well down: everything wet over y goes.
function drain4(y) {
  const L = LAKE4; state4.drain = Math.max(1, state4.drain);
  for (let Y = Math.max(B4.lakeBed, y); Y < B4.lakeIce; Y++) for (let z = L.z - L.r; z <= L.z + L.r; z++) for (let x = L.x - L.r; x <= L.x + L.r; x++) { const i = at(x, Y, z), t = typeAt(i); if (t === WATER || t === STEAM) put(i, EMPTY); }
}
// With nothing under it the lid comes down: most of it is gone in the fall, the rest lies on the floor of the Well.
function lid4() {
  if (state4.fallen) return;
  state4.fallen = true; drain4(B4.lakeBed);
  const L = LAKE4;
  for (let z = L.z - L.r - 2; z <= L.z + L.r + 2; z++) for (let x = L.x - L.r - 2; x <= L.x + L.r + 2; x++) {
    let n = 0;
    for (let y = B4.lakeBed; y <= B4.lakeIce + 1; y++) { const i = at(x, y, z); if (typeAt(i) === ICE) { put(i, EMPTY); n++; } }
    if (!n) continue;
    const q = swell4(x * 5, z * 5), high = Math.hypot(x - L.x, z - L.z) < L.r ? Math.round((q - .45) * 6) : 0;
    for (let y = 0; y < high; y++) put(at(x, B4.lakeBed + y, z), ICE);
  }
  solidsChanged = true;
}
// A nest: a mound of husk over brood, on the shore of the Well.
function nestAt4(n, dx, dy, dz) { const r = Math.hypot(dx, dy * .9, dz); return r > NEST4.r ? 0 : r > NEST4.core ? HUSK : COMB; }
function nest4(n) {
  const [x, z] = NESTS4[n], y = top4(x, z) - 1, R = Math.ceil(NEST4.r);
  state4.nests[n] = true;
  for (let dy = 0; dy <= R + 1; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const t = nestAt4(n, dx, dy, dz), i = at(x + dx, y + dy, z + dz); if (t && typeAt(i) !== WALL && !HARD4(typeAt(i))) put(i, t); }
}
function nestLeft4([x, z], n) {
  if (!state4.nests[n]) return 0;
  const y = top4(x, z), R = Math.ceil(NEST4.r), a = [x - R, y, z - R, x + R, y + R, z + R];
  return Math.min(1, (count4(...a, HUSK) + count4(...a, COMB)) / 620);
}

// ---- The buildings ----
function house4(h) {
  const y0 = B4.ground, y1 = y0 + h.high, [side, d0, d1] = h.door;
  air4(h.x0, y0, h.z0, h.x1, y1 - 1, h.z1);                                  // (the drill house stands inside the slide)
  fill4(h.x0, y0 - 2, h.z0, h.x1, y1 + 1, h.z1, (x, y, z) => {
    const wall = x - h.x0 < 2 || h.x1 - x < 2 || z - h.z0 < 2 || h.z1 - z < 2;
    if (y > y1 - 1) return DARK;                                             // the roof
    if (!wall) return -1;
    const along = side === 'n' || side === 's' ? x : z, there = side === 's' ? h.z1 - z < 2 : side === 'n' ? z - h.z0 < 2 : side === 'e' ? h.x1 - x < 2 : x - h.x0 < 2;
    if (there && y >= y0 && y < y0 + 13 && along >= d0 && along <= d1) return EMPTY;
    return (y - y0) % 6 === 5 ? DARK : y > y0 + 4 && y < y0 + 9 && ((x + z) >> 2) % 4 === 1 ? GLASS : METAL;
  });
}
// A pump: a fat cylinder on a foot, dark bands, a ring of lamps that light while it runs, a red head. how: 0 standing, 1 running,
// 2 knocked about (plates gone), 3 broken down. Built again from the same rule when it is mended.
function pumpAt4(a, y, b, how) {
  const r = Math.hypot(a, b), H = PUMP4.high;
  if (r > 4.3) return 0;
  if (how === 3 && y > 5 + ((a * 7 + b * 13 + 50) % 3)) return 0;
  if (how >= 2 && y > 1 && r > 2.6 && (a * 5 + b * 3 + y * 7 + 99) % (how === 3 ? 2 : 4) === 0) return 0;
  if (y === 0) return DARK;
  if (y >= H - 2) return r > 2.4 ? 0 : how === 3 ? 0 : REDP;
  if (y === 5) return r > 3.4 ? (how === 1 || how === 2 ? CORE : DARK) : METAL;
  return y === 3 || y === 8 ? DARK : r > 3.4 && y > 8 ? 0 : METAL;
}
function pump4(n, how) {
  const [x, z] = PUMPS4[n], y = B4.ground;
  for (let dy = 0; dy < PUMP4.high; dy++) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) {
    const i = at(x + a, y + dy, z + b), want = pumpAt4(a, dy, b, how), t = typeAt(i);
    if (t === want || t === WALL) continue;
    if (want === 0) { if (HARD4(t)) { if (how >= 2 && rnd(i, 71) % 3 === 0) fling(i, t, a * .05, .3, b * .05); else put(i, EMPTY); } }
    else put(i, want);
  }
}
function joint4(n) {                                                         // the collar of ice round a joint of the pipe
  const [x, y, z] = JOINTS4[n];
  for (let Y = y - 2; Y <= y + 3; Y++) for (let Z = z - 2; Z <= z + 3; Z++) for (let X = x - 2; X <= x + 3; X++) { const i = at(X, Y, Z), t = typeAt(i); if (t === EMPTY || t === WATER || t === STEAM || t === FIRE || t === SMOKE) put(i, ICE); }
}
let JOINT_ICE4 = [];
const jointIce4 = ([x, y, z]) => count4(x - 2, y - 2, z - 2, x + 3, y + 3, z + 3, ICE), jointLeft4 = (j, n) => Math.min(1, jointIce4(j) / (JOINT_ICE4[n] || 1));
function pipes4() {
  for (const [axis, x, y, z, n] of PIPES4) {
    fill4(x, y, z, x + (axis === 'x' ? n - 1 : 1), y + (axis === 'y' ? n - 1 : 1), z + (axis === 'z' ? n - 1 : 1), METAL);
    if (axis !== 'y') for (let k = 4; k < n - 3; k += 20) { const X = x + (axis === 'x' ? k : 0), Z = z + (axis === 'z' ? k : 0), g = top4(X, Z); if (Math.hypot(X - LAKE4.x, Z - LAKE4.z) > LAKE4.r + 3 && g < y) fill4(X, g - 3, Z, X + 1, y - 1, Z + 1, DARK); }      // pylons, set into the ice
  }
  JOINTS4.forEach((j, n) => joint4(n));
}
// A lying cylinder along x (a boiler, a tank, the lathe's work), and a standing one.
const roll4 = (x0, x1, y, z, r, t) => fill4(x0, Math.floor(y - r), Math.floor(z - r), x1, Math.ceil(y + r), Math.ceil(z + r), (X, Y, Z) => { const d = Math.hypot(Y - y, Z - z); return d > r + .3 ? -1 : t(X, d > r - .8); });
const post4 = (x, z, y0, y1, r, t) => fill4(Math.floor(x - r), y0, Math.floor(z - r), Math.ceil(x + r), y1, Math.ceil(z + r), (X, Y, Z) => { const d = Math.hypot(X - x, Z - z); return d > r + .3 ? -1 : t(Y, d > r - .8); });
const wheel4 = (x, y, z, dz) => fill4(x - 2, y - 2, z, x + 2, y + 2, z, (X, Y) => { const d = Math.hypot(X - x, Y - y); return d < .5 || (d > 1.4 && d < 2.5) ? REDP : -1; });      // a valve's hand wheel on a wall
const lamps4 = [];                                                            // the heat pipes' lamps: [cube, how far along from the plant]
function heatPipes4() {
  let far = 0; lamps4.length = 0;
  HEAT4.forEach(([axis, x, y, z, n], k) => {
    if (k === 4) far = 340; if (k === 6) far = 330;
    fill4(x, y, z, x + (axis === 'x' ? n - 1 : 1), y + 1, z + (axis === 'z' ? n - 1 : 1), (X, Y, Z) => (axis === 'x' ? X - x : Z - z) % 10 < 2 ? REDP : METAL);
    for (let q = 5; q < n - 2; q += 10) { const X = x + (axis === 'x' ? q : 0), Z = z + (axis === 'z' ? q : 0); for (const [a, b] of [[0, 0], [1, 1]]) { const i = at(axis === 'x' ? X + a : X + b, y + 2, axis === 'x' ? Z + b : Z + a); if (typeAt(i) === EMPTY) { put(i, DARK); lamps4.push([i, far + q]); } } }
    for (let q = 7; q < n - 3; q += 24) { const X = x + (axis === 'x' ? q : 0), Z = z + (axis === 'z' ? q : 0), g = top4(X, Z); if (g < y && typeAt(at(X, g, Z)) === EMPTY && typeAt(at(X, g + 8, Z)) === EMPTY) fill4(X, g - 3, Z, X + 1, y - 1, Z + 1, DARK); }
    far += n;
  });
}
// The engineer's shop: where the miners made and mended everything. Benches with a vice and parts on them, a lathe with a piece of
// work in it, racks of pipe, shelves of boxes, a board of drawings, and a travelling crane whose hook hangs over the jig in the
// middle of the floor. The cage stands in the jig.
function shop4() {
  const H = HOUSES4.shop, y = B4.ground, [cx, , cz] = LEVEL4.cage, x0 = H.x0 + 2, x1 = H.x1 - 2, z0 = H.z0 + 2, z1 = H.z1 - 2;
  fill4(x0, y - 1, z0, x1, y - 1, z1, (X, Y, Z) => X % 8 === 0 || Z % 8 === 0 ? DARK : METAL);
  fill4(x0, y + 11, z0 + 4, x1, y + 11, z0 + 4, DARK); fill4(x0, y + 11, z1 - 4, x1, y + 11, z1 - 4, DARK);      // the crane: two rails, a beam, a trolley, a hook
  fill4(cx - 1, y + 12, z0, cx + 1, y + 13, z1, REDP); fill4(cx - 2, y + 10, cz - 2, cx + 2, y + 11, cz + 2, DARK); fill4(cx, y + 9, cz, cx, y + 9, cz, METAL);
  fill4(cx - 3, y, cz - 3, cx + 3, y, cz + 3, DARK); fill4(cx - 1, y - 1, cz - 1, cx + 1, y + 2, cz + 1, DARK);      // the jig, with a lamp at each corner
  for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { fill4(cx + a, y + 1, cz + b, cx + a, y + 4, cz + b, METAL); put(at(cx + a, y + 5, cz + b), CORE); }
  const bench = (ax, az, bx, bz) => fill4(ax, y, az, bx, y + 3, bz, (X, Y, Z) => Y === y + 3 ? PLASTIC : (X === ax || X === bx) && (Z === az || Z === bz) ? DARK : Y === y + 1 ? DARK : -1);
  bench(x0, z1 - 3, x0 + 15, z1); bench(x0 + 18, z1 - 3, x1 - 2, z1); bench(x0, z0 + 12, x0 + 3, z1 - 8);
  for (const [a, h, t] of [[2, 2, REDP], [5, 1, METAL], [8, 2, DARK], [11, 1, CORE], [13, 2, METAL], [20, 1, REDP], [24, 2, METAL], [28, 1, METAL]]) fill4(x0 + a, y + 4, z1 - 2, x0 + a + 1, y + 3 + h, z1 - 1, t);
  fill4(x0 + 4, y + 6, z1, x0 + 16, y + 11, z1, (X, Y) => X === x0 + 4 || X === x0 + 16 || Y === y + 6 || Y === y + 11 ? DARK : (X * 3 + Y * 5) % 7 < 2 ? CORE : PLASTIC);      // the drawings
  fill4(x0 + 14, y, z0, x0 + 30, y + 3, z0 + 3, (X, Y) => Y < y + 2 && X > x0 + 17 && X < x0 + 27 ? -1 : Y === y + 3 ? METAL : DARK);      // the lathe
  fill4(x0 + 14, y + 4, z0, x0 + 17, y + 7, z0 + 3, REDP); roll4(x0 + 18, x0 + 27, y + 5.5, z0 + 1.5, 1.2, () => METAL); fill4(x0 + 28, y + 4, z0, x0 + 30, y + 6, z0 + 3, DARK);
  for (let k = 0; k < 3; k++) fill4(x1 - 1, y + 1 + k * 4, z0, x1, y + 1 + k * 4, z0 + 9, DARK), fill4(x1 - 1, y + 2 + k * 4, z0 + 1, x1, y + 3 + k * 4, z0 + 8, (X, Y, Z) => (Z + k) % 4 === 0 ? -1 : (Z + k) % 3 ? PLASTIC : REDP);      // shelves of boxes
  fill4(x1 - 1, y, z0, x1, y + 11, z0, DARK); fill4(x1 - 1, y, z0 + 9, x1, y + 11, z0 + 9, DARK);
  for (let k = 0; k < 4; k++) fill4(x1 - 4 + k, y, cz + 7, x1 - 4 + k, y + 8 + k, cz + 7, k % 2 ? METAL : DARK);      // lengths of pipe leaning in the corner
}
// The bunkhouse: four bunks, a table, lockers.
function bunks4() {
  const H = HOUSES4.bunks, y = B4.ground, x0 = H.x0 + 2, z1 = H.z1 - 2;
  for (let k = 0; k < 4; k++) fill4(x0 + k * 8, y, z1 - 8, x0 + k * 8 + 4, y + 7, z1, (X, Y, Z) => { const a = X - x0 - k * 8, leg = (a === 0 || a === 4) && (Z === z1 || Z === z1 - 8); return leg ? DARK : Y === y + 1 || Y === y + 6 ? METAL : Y === y + 2 || Y === y + 7 ? (Z > z1 - 2 ? GLASS : REDP) : -1; });
  fill4(x0 + 1, y, H.z0 + 4, x0 + 8, y + 3, H.z0 + 8, (X, Y, Z) => Y === y + 3 ? PLASTIC : (X === x0 + 1 || X === x0 + 8) && (Z === H.z0 + 4 || Z === H.z0 + 8) ? DARK : -1);
  fill4(H.x1 - 4, y, H.z0 + 3, H.x1 - 2, y + 8, H.z0 + 12, (X, Y, Z) => Z % 3 === 0 ? DARK : METAL);
}
// The lava core drill, under the slide. A derrick of dark beams stands over a bore that goes down to molten rock, with the drill's
// stem in it, and comes out through the roof and the ice. The bore has a collar round it that nobody steps over by mistake. What the
// drill brought up last lies in the core tray between it and the door, still alight: the ember. Cold cores lie in racks by the walls.
function drill4() {
  const H = HOUSES4.drill, D = DERRICK4, T = TRAY4, y = B4.ground, x0 = H.x0 + 2, x1 = H.x1 - 2, z0 = H.z0 + 2, z1 = H.z1 - 2, high = y + H.high;
  fill4(x0, y - 1, z0, x1, y - 1, z1, (X, Y, Z) => (X + Z) % 6 === 0 ? DARK : METAL);
  rock4(D.x - 7, D.lava - 4, D.z - 7, D.x + 7, y - 2, D.z + 7);
  fill4(D.x - 7, D.lava - 2, D.z - 7, D.x + 7, y + 3, D.z + 7, (X, Y, Z) => {
    const r = Math.hypot(X - D.x, Z - D.z);
    if (Y >= y) return r > 5.4 || r < 3.6 ? (r < 3.6 && r > 1.5 ? EMPTY : -1) : Y === y + 3 ? ((X + Z) % 3 === 0 ? CORE : REDP) : DARK;      // the collar
    return r > 4.8 ? -1 : r > D.bore + .5 ? STONE : Y <= D.lava ? LAVA : EMPTY;
  });
  post4(D.x, D.z, D.lava + 2, D.top - 8, 1, (Y) => Y % 9 === 0 ? REDP : METAL);      // the stem
  fill4(D.x - 2, y + 9, D.z - 2, D.x + 2, y + 13, D.z + 2, (X, Y) => Y === y + 11 ? CORE : DARK);      // the drive that turned it
  for (let Y = y; Y <= D.top; Y++) {                                          // the derrick: four legs leaning in, a ring of beams every eight, crossed braces between
    const w = Math.round(8 - 5 * (Y - y) / (D.top - y)), ring = (Y - y) % 9 === 8 || Y === D.top, u = (Y - y) % 9 / 8 * 2 * w - w;
    for (let a = -w; a <= w; a++) for (const [X, Z] of [[D.x + a, D.z - w], [D.x + a, D.z + w], [D.x - w, D.z + a], [D.x + w, D.z + a]]) {
      const leg = Math.abs(a) === w, brace = Math.abs(a - u) < .8 && Y > y + 8;
      if (leg || ring || brace) { const i = at(X, Y, Z); if (typeAt(i) === WALL) fill4(X, Y, Z, X, Y, Z, DARK); else put(i, leg && Y % 12 === 0 ? REDP : DARK); }
    }
  }
  fill4(T.x - 4, y, T.z - 4, T.x + 4, y + 2, T.z + 4, (X, Y, Z) => { const a = Math.abs(X - T.x), b = Math.abs(Z - T.z); return a <= 1 && b <= 1 && Y > y ? LAVA : a <= 2 && b <= 2 ? STONE : Y === y || (Y === y + 1 && a < 4 && b < 4) ? DARK : -1; });
  fill4(T.x + 5, y + 2, T.z - 1, D.x - 9, y + 2, T.z + 1, (X, Y, Z) => Z === T.z ? METAL : DARK);      // the rails the tray ran out on, from the bore
  for (const X of [T.x + 6, D.x - 9]) fill4(X, y, T.z - 1, X, y + 1, T.z + 1, DARK);
  for (const Z of [z0 + 1, z1 - 4]) for (let k = 0; k < 4; k++) { const X = D.x - 16 + k * 7; fill4(X, y, Z, X + 5, y + 1, Z + 3, DARK); roll4(X, X + 5, y + 3, Z + 1.5, 1.4, (a) => a % 3 === 0 ? DARK : STONE); }      // cores gone cold, on their racks
  fill4(x1 - 1, y, D.z - 8, x1, y + 8, D.z + 8, (X, Y, Z) => Y > y + 3 && Y < y + 7 && Z % 3 === 0 ? CORE : Y === y + 8 || Z % 6 === 0 ? DARK : METAL);      // the driller's board
}
// The heating plant: one big furnace in stone, with two boilers beside it, a manifold of pipes over them, a gauge board, and two
// stacks out through the roof. All of it lies under ice.
function plant4() {
  const H = HOUSES4.plant, E = HEARTH4, [f0, f1, g0, g1] = E.fire, y = B4.ground, x0 = H.x0 + 2, x1 = H.x1 - 2, z0 = H.z0 + 2, z1 = H.z1 - 2, high = H.high;
  fill4(x0, y - 1, z0, x1, y - 1, z1, (X, Y, Z) => X % 10 === 0 || Z % 10 === 0 ? DARK : STONE);
  fill4(E.x0, y - 1, E.z0, E.x1, y + 14, E.z1, (X, Y, Z) => (X === E.x0 || X === E.x1) && Y % 5 === 4 ? DARK : Z === E.z1 && (X === f0 - 1 || X === f1 + 1 || Y === y + 11) && Y >= y && Y <= y + 11 && X >= f0 - 1 && X <= f1 + 1 ? DARK : STONE);
  fill4(f0, y + 2, g0, f1, y + 10, E.z1, (X, Y, Z) => Z > g1 && Y < y + 4 ? -1 : EMPTY);
  for (const X of [E.x0 + 4, E.x1 - 4]) post4(X, E.z0 + 4, y + 15, y + high + 16, 2.4, (Y, rim) => rim ? (Y % 7 === 0 ? REDP : DARK) : EMPTY);      // the stacks
  for (const Z of [z1 - 5, z1 - 17]) {                                        // the boilers, lying on cradles, a pipe from each up to the manifold
    for (const X of [x0 + 7, x0 + 15, x0 + 23]) fill4(X, y, Z - 4, X + 1, y + 2, Z + 4, DARK);
    roll4(x0 + 5, x0 + 26, y + 5, Z, 4, (X, rim) => !rim ? WATER : (X - x0) % 7 === 5 ? DARK : METAL);
    fill4(x0 + 5, y + 1, Z - 4, x0 + 5, y + 9, Z + 4, (X, Y, W) => Math.hypot(Y - y - 5, W - Z) > 4.3 ? -1 : Math.hypot(Y - y - 5, W - Z) < 1.6 ? CORE : DARK); fill4(x0 + 26, y + 1, Z - 4, x0 + 26, y + 9, Z + 4, (X, Y, W) => Math.hypot(Y - y - 5, W - Z) > 4.3 ? -1 : DARK);
    fill4(x0 + 15, y + 10, Z, x0 + 16, y + 16, Z + 1, METAL);
  }
  fill4(x0 + 15, y + 15, E.z1 - 6, x0 + 16, y + 16, z1 - 4, (X, Y, Z) => Z % 8 === 0 ? REDP : METAL);      // the manifold, and the main out through the east wall
  fill4(x0 + 17, y + 14, 214, H.x1 + 1, y + 15, 215, (X) => X % 8 === 0 ? REDP : METAL);
  fill4(x1 - 1, y, z0 + 16, x1, y + 9, z0 + 24, (X, Y, Z) => Y > y + 3 && Y < y + 8 && Z % 3 === 1 ? CORE : Y === y + 9 || Z === z0 + 16 || Z === z0 + 24 ? DARK : METAL);      // the gauge board
  for (const k of [0, 1, 2]) wheel4(x0 + 34 + k * 6, y + 8, z1, 0);
  // The ice: over the furnace's face, in the doorway, on the walls outside.
  const I = E.ice, D = DOOR_ICE4;
  fill4(I[0], y, I[2], I[1], y + I[4] - 1, I[3], (X, Y, Z) => typeAt(at(X, Y, Z)) === EMPTY && Z - I[2] < 5 - Math.max(0, Y - y - 7) ? ICE : -1);
  fill4(D.x0, y, D.z0, D.x1, y + D.high, D.z1, (X, Y, Z) => typeAt(at(X, Y, Z)) === EMPTY ? ICE : -1);
  for (let Y = y; Y < y + H.high; Y++) for (let k = 0; k < 64; k++) for (const [X, Z] of [[H.x0 - 1, H.z0 + k], [H.x1 + 1, H.z0 + k], [H.x0 + k, H.z0 - 1], [H.x0 + k, H.z1 + 1]]) {
    if (X > H.x1 + 1 || Z > H.z1 + 1 || typeAt(at(X, Y, Z)) !== EMPTY || swell4(X * 2.5 + Y, Z * 2.5 + Y * 2) + (y + 10 - Y) * .03 < .42) continue;
    put(at(X, Y, Z), ICE);
  }
}
// The pump house: the switch on its south wall, the big manifold the heat pipes meet in, valve wheels, and mains along the walls.
function pumpHouse4() {
  const H = HOUSES4.pumps, y = B4.ground, x0 = H.x0 + 2, x1 = H.x1 - 2, z0 = H.z0 + 2, z1 = H.z1 - 2, [px, , pz] = LEVEL4.lever;
  fill4(x0, y - 1, z0, x1, y - 1, z1, (X, Y, Z) => X % 8 === 0 || Z % 8 === 0 ? DARK : METAL);
  for (const X of [x0 + 3, x0 + 9, x1 - 9, x1 - 3]) { post4(X, z1 - 2, y, y + 12, 1.6, (Y) => Y % 5 === 2 ? REDP : METAL); wheel4(X, y + 6, z1 - 5, 0); }      // four risers, a wheel on each
  fill4(x0, y + 11, z1 - 3, x1, y + 13, z1 - 1, (X) => X % 9 === 0 ? REDP : METAL);      // the main they feed
  roll4(x0, x0 + 13, y + 3.5, z0 + 12, 3, (X, rim) => !rim ? WATER : (X - x0) % 6 === 0 ? DARK : METAL); roll4(x1 - 13, x1, y + 3.5, z0 + 12, 3, (X, rim) => !rim ? WATER : (X - x0) % 6 === 0 ? DARK : METAL);      // two header tanks
  for (const X of [x0, x1 - 1]) fill4(X, y + 9, z0, X + 1, y + 10, z1, (a, b, Z) => Z % 8 === 0 ? REDP : METAL);
  fill4(px - 3, y - 2, pz + 1, px + 4, y + 8, pz + 2, (X, Y) => Y === y + 8 || X === px - 3 || X === px + 4 ? DARK : Y > y + 4 && X % 2 === 0 ? CORE : Y >= y + 2 && Y <= y + 4 && (X === px || X === px + 1) ? REDP : DARK);      // the switch
}
function works4() {
  const y = B4.ground, H = HOUSES4;
  for (const k in H) house4(H[k]);
  for (const k in H) for (let z = H[k].z0; z <= H[k].z1; z++) for (let x = H[k].x0; x <= H[k].x1; x++) if (k !== 'drill' && typeAt(at(x, y + H[k].high + 2, z)) === EMPTY && swell4(x * 3, z * 3) > .62) put(at(x, y + H[k].high + 2, z), ICE);      // ice lying on the roofs
  shop4(); bunks4(); drill4(); plant4(); pumpHouse4();
  // Something to see from outside: the gate of the drill's road, with its lamps, standing out of the foot of the slide.
  const [dx, , dz] = LEVEL4.dig;
  fill4(dx + 1, y - 2, dz - 6, dx + 1, y + 11, dz - 6, DARK); fill4(dx + 1, y - 2, dz + 6, dx + 1, y + 11, dz + 6, DARK); fill4(dx + 1, y + 11, dz - 6, dx + 1, y + 11, dz + 6, (X, Y, Z) => (Z - dz) % 4 === 0 ? CORE : DARK);
  for (const [ux, uy, uz] of LEVEL4.fuels) fill4(ux - 2, uy - 1, uz - 2, ux + 2, uy + 7, uz + 2, (X, Y, Z) => Math.hypot(X - ux, Z - uz) > 2.3 ? -1 : Y === uy + 3 || Y === uy + 7 ? DARK : REDP);
  pipes4(); heatPipes4();
  PUMPS4.forEach((p, n) => { rock4(p[0] - 5, y - 4, p[1] - 5, p[0] + 5, y - 1, p[1] + 5); air4(p[0] - 5, y, p[1] - 5, p[0] + 5, y + 3, p[1] + 5); pump4(n, 0); });
}
// The Meridian, the same ship that stood on the dunes of level three: level3.js's ship3(), cube for cube, turned half round:
// her bow is to the west. Hull plate on a foot of rock, ribs every 16 with glass between them, the deck plating, the helm on its dais
// under the front window, the stations, the captain's chair and the lights. The breach that was in her north side is in her south side here and is her door, and the
// hole in her front window is still there. The ridge behind her is cut back to make room.
function hashShip4(x, z, s) {                                   // level three's hash3, so that the hole in her window has the edge it had there
  let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B) ^ Math.imul(s | 0, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const turned4 = f => (x0, y0, z0, x1, y1, z1, t) => { const X = SHIP4.turnX, Z = SHIP4.turnZ; f(X - x1, y0, Z - z1, X - x0, y1, Z - z0, typeof t === 'function' ? (x, y, z) => t(X - x, y, Z - z) : t); };      // everything below is in her own numbers: these turn it into the map's
function ship4() {
  const air = turned4(air4), rock = turned4(rock4), fill = turned4(fill4);
  const S = SHIP4, FL = S.floor, RF = S.roof, zc = S.zc;
  const plate = (x, y, z) => (x - S.dx) % 8 === 0 || (z - S.dz) % 8 === 0 ? DARK : METAL;
  const skin = (x, y, z) => ((x - S.dx) & 7) === 0 || ((y - S.dy) & 7) === 0 ? DARK : HULL;
  for (let x = S.x0 - 3; x < S.x1 + 3; x++) air(x, B4.bowl, zc - 51, x, MAPH - 2, Math.min(MAPD - 4, zc + 50));      // room for her, up to the sky
  for (let x = S.x0; x < S.x1; x++) {
    const hw = shipHalf4(x), zA = zc - hw, zB = zc + hw - 1, rib = (x - S.dx) % 16 < 2;
    for (let z = zA; z <= zB; z++) {
      const side = z < zA + 2 || z > zB - 2, inner = !side && x < S.x1 - 2;
      rock(x, FL - 8, z, x, inner ? FL - 5 : FL - 1, z);                   // the foot she stands on: it comes right up under the walls
      if (inner) fill(x, FL - 4, z, x, FL - 1, z, plate);
      fill(x, RF, z, x, RF + 1, z, skin);
      if (side) fill(x, FL, z, x, RF - 1, z, (X, y) => rib || y < FL + 4 || y > RF - 5 ? skin(X, y, z) : GLASS);
    }
  }
  // The front window, with the hole in it.
  const hb = shipHalf4(S.x1 - 1);
  fill(S.x1 - 2, FL, zc - hb, S.x1 - 1, RF - 1, zc + hb - 1, (x, y, z) => {
    if (y < FL + 2 || y > RF - 3 || z < zc - hb + 2 || z >= zc + hb - 2) return skin(x, y, z);
    const edge = Math.min(z - S.gap[0], S.gap[1] - z);
    return edge >= 0 && y < FL + 9 + Math.min(4, edge) + Math.round(hashShip4(z - S.dz + 202, y - S.dy + 62, 9) * 2) ? EMPTY : GLASS;      // the same jagged edge as on the dunes: level three's own numbers
  });
  // The cross wall behind the bridge. Its door is shut for good.
  fill(S.x0, FL, zc - 46, S.x0 + 3, RF - 1, zc + 45, (x, y, z) => {
    const door = z >= zc - 5 && z <= zc + 4 && y <= FL + 13;
    return door ? (x === S.x0 + 3 ? (y === FL + 7 ? REDP : (z - zc + 5) % 5 === 0 ? METAL : DARK) : METAL) : (z - S.dz) % 8 === 0 || y === FL + 15 || (door || (z >= zc - 6 && z <= zc + 5 && y <= FL + 14)) ? DARK : METAL;
  });
  // The breach in her north side, with a dark frame round it: the way out.
  for (let x = S.door[0] - 1; x <= S.door[1] + 1; x++) {
    const zA = zc - shipHalf4(x), frame = x < S.door[0] || x > S.door[1];
    fill(x, FL, zA, x, FL + 13, zA + 1, (X, y) => frame || y === FL + 13 ? DARK : EMPTY);
  }
  // The bridge. The helm stands on a dais in the bow, under the front window.
  const X = x => x + S.dx, Z = z => z + S.dz;
  fill(X(960), FL, Z(114), X(992), FL + 2, Z(142), plate);
  for (let i = 0; i < 3; i++) fill(X(954) + i * 2, FL, Z(114), X(955) + i * 2, FL + i, Z(142), plate);
  fill(X(979), FL + 3, Z(124), X(981), FL + 7, Z(132), (x, y, z) => y === FL + 7 ? CORE : y === FL + 6 && (z - S.dz) % 2 === 0 ? REDP : DARK);
  // Rows of stations facing the bow, two barriers, and the captain's chair.
  for (const [x, z] of [[896, 100], [896, 150], [936, 110], [936, 142]]) fill(X(x), FL, Z(z), X(x) + 9, FL + 4, Z(z) + 3, (a, y, b) => y === FL + 4 && b > Z(z) && b < Z(z) + 3 && (a - X(x)) % 3 !== 0 ? CORE : y === FL + 4 ? PLASTIC : DARK);
  for (const [x, z] of [[900, 122], [926, 136]]) fill(X(x), FL, Z(z), X(x) + 2, FL + 4, Z(z) + 10, (a, y) => y === FL || a === X(x) + 1 ? (y === FL + 4 ? DARK : METAL) : EMPTY);
  fill(X(966), FL + 3, Z(126), X(969), FL + 8, Z(130), (x, y) => y < FL + 5 ? DARK : x === X(966) ? PLASTIC : EMPTY);
  for (const [x, z] of [[884, 108], [884, 146], [920, 126], [950, 104], [950, 150]]) {
    fill(X(x) - 1, FL, Z(z) - 1, X(x) + 3, FL, Z(z) + 3, DARK); fill(X(x), FL + 1, Z(z), X(x) + 2, FL + 10, Z(z) + 2, CORE); fill(X(x), FL + 11, Z(z), X(x) + 2, FL + 11, Z(z) + 2, DARK);
  }
}
// A sleeper's block: clear ice round a hollow just big enough to stand in.
function pod4([x, y, z]) {
  const h = POD4.half;
  fill4(x - h, y - 1, z - h, x + h, y + POD4.high - 1, z + h, (X, Y, Z) => Y < y ? (Math.abs(X - x) === h || Math.abs(Z - z) === h ? ICE : -1) : Math.abs(X - x) <= 2 && Math.abs(Z - z) <= 2 && Y <= y + 10 ? EMPTY : ICE);
}
const POD_ICE4 = (2 * POD4.half + 1) ** 2 * POD4.high - 25 * 11;
const podLeft4 = ([x, y, z]) => count4(x - POD4.half, y, z - POD4.half, x + POD4.half, y + POD4.high - 1, z + POD4.half, ICE) / POD_ICE4;
function burrow4([x, z, group]) {
  const top = top4(x, z);
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dz) < 3.4) air4(x + dx, top - 4, z + dz, x + dx, top + 2, z + dz);
}

// A hailer's perch: a ledge of the glacier itself, standing out from the face. It is bedrock, so it hangs there until it is melted or
// shot away. (A bracket of clear ice frozen on by one side falls off.) Behind it the face is made good, so that no gap is left.
function perch4([x, y, z, nx, nz]) { rock4(Math.min(x - 1, Math.round(x - nx * 3)), y, Math.min(z - 1, Math.round(z - nz * 3)), Math.max(x + 1, Math.round(x - nx * 3)), y + 1, Math.max(z + 1, Math.round(z - nz * 3))); }
// A steam pocket: a pit full of water under a low dome of clear ice, with water to the top of the dome (an air space would let it
// freeze). The lid is all that holds it: see burst4.
const POCKET4 = { r: 4.2, shell: 6, deep: 5 };
const domed4 = (dx, dy, dz) => Math.hypot(dx, dy * 1.5, dz);
// ---- Things to hide behind and break ----
// Each stands on a level footing of ice (or on the floor it is given), corner at x, z. fn says what each cube is, 0 for none.
function prop4(x, z, w, h, d, fn, y) {
  let base = y;
  if (!base) { base = Math.max(top4(x, z), top4(x + w - 1, z), top4(x, z + d - 1), top4(x + w - 1, z + d - 1)); rock4(x, base - 4, z, x + w - 1, base - 1, z + d - 1); }
  fill4(x, base, z, x + w - 1, base + h - 1, z + d - 1, (X, Y, Z) => fn(X - x, Y - base, Z - z) || -1);
}
const PROPS4 = {
  crate: (x, z, y) => prop4(x, z, 5, 5, 5, (a, y, b) => (a === 0 || a === 4) && (b === 0 || b === 4) || ((y === 0 || y === 4) && (a === 0 || a === 4 || b === 0 || b === 4)) ? DARK : PLASTIC, y),
  barrel: (x, z, y) => prop4(x, z, 4, 6, 4, (a, y, b) => { const corner = (a === 0 || a === 3) && (b === 0 || b === 3), mid = a > 0 && a < 3 && b > 0 && b < 3; return corner ? 0 : mid ? (y === 2 ? TNT : y === 0 || y === 5 ? REDP : OIL) : y === 1 || y === 4 ? DARK : REDP; }, y),
  // A sled of the miners': two runners, a deck, two boxes lashed on it.
  sled: (x, z, y, turned) => prop4(x, z, turned ? 5 : 12, 4, turned ? 12 : 5, (a, y, b) => { const u = turned ? b : a, v = turned ? a : b; return y === 0 ? (v === 0 || v === 4 ? DARK : 0) : y === 1 ? METAL : v > 0 && v < 4 && u > 0 && u < 5 ? PLASTIC : v > 0 && v < 4 && u > 6 && u < 11 ? REDP : 0; }, y),
  // A stack of pipe: five lengths, three, one.
  pipes: (x, z, y, turned) => prop4(x, z, turned ? 5 : 14, 3, turned ? 14 : 5, (a, y, b) => { const u = turned ? b : a, v = turned ? a : b; return Math.abs(v - 2) > 2 - y ? 0 : u === 0 || u === 13 ? DARK : METAL; }, y),
  // A pillar of glacier ice, left standing by the wind: bedrock, so it breaks and melts like the ground.
  serac: (x, z) => {
    const base = top4(x, z) - 2, h = 9 + Math.round(3 * hash4(x, z));
    for (let k = 0; k <= h + 2; k++) { const r = k < h - 2 ? 2 : k < h + 1 ? 1 : 0; rock4(x - r, base + k, z - r + (r > 1 ? 1 : 0), x + r, base + k, z + r - (r > 1 ? 1 : 0)); if (r > 1) rock4(x - r + 1, base + k, z - r, x + r - 1, base + k, z + r); }
  }
};
// Three places off the way. A cairn with a flag on top of the south wall: only a steam pocket throws anyone that high. A hut the
// glacier closed over, inside the west wall: its cable still comes out of the north face with a lamp on the end, and the way in is
// melted. A lookout on a shelf in the north-east corner.
function secrets4() {
  const [[cx, , cz], [hx, hy, hz], [lx, ly, lz]] = SECRETS4;
  const top = Math.max(top4(cx - 2, cz - 2), top4(cx + 2, cz + 2), top4(cx - 2, cz + 2), top4(cx + 2, cz - 2));
  rock4(cx - 3, top - 5, cz - 3, cx + 3, top - 1, cz + 3);
  fill4(cx - 2, top, cz - 2, cx + 2, top + 2, cz + 2, (X, Y, Z) => Math.abs(X - cx) + Math.abs(Z - cz) + (Y - top) * 2 <= 3 ? STONE : -1);
  fill4(cx, top + 2, cz, cx, top + 10, cz, DARK); fill4(cx + 1, top + 8, cz, cx + 3, top + 10, cz, REDP);
  air4(hx - 4, hy, hz - 4, hx + 4, hy + 12, hz + 4);
  fill4(hx - 4, hy, hz - 4, hx + 4, hy + 12, hz + 4, (X, Y, Z) => (Math.abs(X - hx) === 4 && Math.abs(Z - hz) === 4) || (Y === hy + 12 && (Math.abs(X - hx) === 4 || Math.abs(Z - hz) === 4)) ? DARK : -1);
  PROPS4.crate(hx - 3, hz, hy);
  let fz = hz - 5; while (fz > hz - 40 && top4(hx, fz) > hy + 6) fz--;      // out to the north face
  fill4(hx, hy + 4, fz - 1, hx, hy + 4, hz - 4, METAL); fill4(hx - 1, hy + 3, fz - 2, hx + 1, hy + 5, fz - 1, (X, Y, Z) => Y === hy + 4 && X === hx ? CORE : DARK);
  fill4(lx - 4, ly, lz - 4, lx + 4, ly + 12, lz + 4, (X, Y, Z) => Y === ly + 12 ? METAL : Math.abs(X - lx) === 4 && Math.abs(Z - lz) === 4 ? DARK : X === lx - 4 && Y > ly + 1 && Y < ly + 5 && Math.abs(Z - lz) < 4 ? GLASS : -1);
}
function pocket4([x, z]) {
  const K = POCKET4, y = top4(x, z);
  for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
    const flat = Math.hypot(dx, dz);
    if (flat < K.r) fill4(x + dx, y - K.deep, z + dz, x + dx, y - 1, z + dz, WATER);
    else if (flat < K.shell + 1) rock4(x + dx, y - K.deep, z + dz, x + dx, y - 1, z + dz);      // a level rim for the dome to stand on, where the ground slopes
    for (let dy = 0; dy <= 4; dy++) { const r = domed4(dx, dy, dz); if (r <= K.shell) fill4(x + dx, y + dy, z + dz, x + dx, y + dy, z + dz, r <= K.r ? WATER : ICE); }
  }
}
const pocketIce4 = ([x, z]) => { const y = top4(x, z); return count4(x - 7, y, z - 7, x + 7, y + 4, z + 7, ICE); };
let POCKET_ICE4 = [];
// The lid is holed and the pocket goes off: what is left of the dome flies, and the water goes up as steam.
function burst4(n) {
  if (state4.burst[n] || !POCKETS4[n]) return;
  state4.burst[n] = true;
  const [x, z] = POCKETS4[n], y = top4(x, z);
  for (let Y = y - POCKET4.deep; Y <= y + 5; Y++) for (let Z = z - 7; Z <= z + 7; Z++) for (let X = x - 7; X <= x + 7; X++) {
    const i = at(X, Y, Z), t = typeAt(i), q = rnd(i, 52);
    if (t === ICE && Y >= y) { if (q % 3) put(i, EMPTY); else fling(i, ICE, (X - x) * .03, .5 + (q >> 4) % 8 * .05, (Z - z) * .03); }
    else if (t === WATER) put(i, q % 4 ? STEAM : EMPTY);
  }
  for (let Y = y + 1; Y <= y + 26; Y++) for (let Z = z - 2; Z <= z + 2; Z++) for (let X = x - 2; X <= x + 2; X++) { const i = at(X, Y, Z); if (typeAt(i) === EMPTY && rnd(i, 53) % 3 === 0) put(i, STEAM); }      // the plume
  solidsChanged = true;
}
// A rock from the field comes down. It leaves a crater in whatever it lands on. A cold one leaves a boulder of clear ice in the
// crater; a hot one leaves a pool of meltwater with its core in the middle, burning for half a minute. One that lands on the
// lake goes through the lid and leaves open water. Nothing of metal is harmed: no rock is sent at the machines.
const HARD4 = t => t === METAL || t === DARK || t === HULL || t === CORE || t === REDP || t === FIELD || t === GLASS;
function fallen4(x, z, hot) {
  if (!inside(x - 8, 6, z - 8) || !inside(x + 8, 6, z + 8)) return;
  let y = MAPH - 3;
  while (y > 8 && airy(at(x, y, z))) y--;                                   // the cube it lands on
  const lake = typeAt(at(x, y, z)) === ICE && (typeAt(at(x, y - 2, z)) === WATER || typeAt(at(x, y - 3, z)) === WATER);
  const R = 6, cy = y + (lake ? 0 : hot ? 2 : 3);
  for (let Y = cy - R; Y <= cy + R; Y++) for (let Z = z - R; Z <= z + R; Z++) for (let X = x - R; X <= x + R; X++) {
    const far = Math.hypot(X - x, Y - cy, Z - z), i = at(X, Y, Z), t = typeAt(i), q = rnd(i, 54);
    if (far > R - (q % 100) * .008 || t === EMPTY || t === WATER || HARD4(t)) continue;
    if (t === WALL) { if (!softWall4(i)) continue; const ice = COLD4.ice(i); unwall(i); if (q % 24 === 0) fling(i, ice ? ICE : STONE, (X - x) * .04, .3 + (q >> 5) % 8 * .04, (Z - z) * .04); }
    else if (q % 6 === 0 && SOLID[t]) fling(i, t, (X - x) * .04, .3, (Z - z) * .04);
    else put(i, EMPTY);
  }
  if (lake) { if (hot) for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) { const i = at(X, y + 1, Z); if (typeAt(i) === EMPTY && rnd(i, 55) % 2) put(i, STEAM); } }
  else if (hot) {
    const low = cy - R + 1, my = low + 2;
    for (let Y = low; Y <= low + 1; Y++) for (let Z = z - R; Z <= z + R; Z++) for (let X = x - R; X <= x + R; X++) { const i = at(X, Y, Z); if (typeAt(i) === EMPTY && Math.hypot(X - x, Y - cy, Z - z) <= R) put(i, WATER); }
    for (let Y = low; Y <= my + 2; Y++) for (let Z = z - 2; Z <= z + 2; Z++) for (let X = x - 2; X <= x + 2; X++) {
      if (Math.hypot(X - x, Y - my, Z - z) > 2.4) continue;
      const i = at(X, Y, Z), t = typeAt(i);
      if (t !== WALL && !HARD4(t)) put(i, X === x && Z === z && Y >= my ? LAVA : STONE);      // the fire is a well down the middle of it: lava on the outside would run off into the pool and go out
    }
    state4.cores.push({ x, y: my, z, until: tick + 1800 });
  } else {
    const r = 4.5, my = cy - R + 1 + r;
    for (let Y = Math.floor(my - r); Y <= my + r; Y++) for (let Z = z - 5; Z <= z + 5; Z++) for (let X = x - 5; X <= x + 5; X++) { const i = at(X, Y, Z); if (Math.hypot(X - x, Y - my, Z - z) <= r - (rnd(i, 56) % 100) * .006 && typeAt(i) === EMPTY) put(i, ICE); }
  }
  solidsChanged = true;
}
// A core that has burned its half minute goes dark.
function cool4() {
  for (let k = state4.cores.length - 1; k >= 0; k--) {
    const c = state4.cores[k];
    if (tick < c.until) continue;
    state4.cores.splice(k, 1);
    for (let Y = c.y - 3; Y <= c.y + 3; Y++) for (let Z = c.z - 3; Z <= c.z + 3; Z++) for (let X = c.x - 3; X <= c.x + 3; X++) { const i = at(X, Y, Z); if (typeAt(i) === LAVA) put(i, STONE); }
  }
}

// ---- What the page asks for ----
function act4(m) {
  const y = B4.ground, [f0, f1, g0, g1] = HEARTH4.fire;
  // The ember is lifted out of the core tray, and the drill house starts to freeze. The furnace is lit: lava in its hearth.
  if (m.what === 'core' && !state4.core) { state4.core = true; const C = TRAY4; for (let Y = y; Y <= y + 3; Y++) for (let Z = C.z - 2; Z <= C.z + 2; Z++) for (let X = C.x - 2; X <= C.x + 2; X++) if (typeAt(at(X, Y, Z)) === LAVA) put(at(X, Y, Z), EMPTY); }
  if (m.what === 'furnace' && !state4.lit) { state4.lit = true; fill4(f0, y + 2, g0, f1, y + 3, g1, LAVA); }
  if (m.what === 'heat') for (const [i, far] of lamps4) if (far <= m.far && typeAt(i) === DARK) put(i, CORE);      // the heat gets further along its pipes
  // The lit furnace warms its own hall first: what is left of the ice in the doorway goes within a few seconds, so nobody is shut in by it.
  if (m.what === 'heat' && state4.lit && (state4.doorway = (state4.doorway || 0) + 1) < 16) {
    const D = DOOR_ICE4;
    for (let Y = y; Y < y + D.high + 2; Y++) for (let Z = D.z0 - 1; Z <= D.z1 + 1; Z++) for (let X = D.x0 - 3; X <= D.x1 + 6; X++) { const i = at(X, Y, Z); if (typeAt(i) === ICE && (state4.doorway > 11 || rnd(i, 83 + state4.doorway) % 5 === 0)) put(i, rnd(i, 84) % 7 ? EMPTY : STEAM); }
    solidsChanged = true;
  }
  if (m.what === 'drain') drain4(m.y);
  if (m.what === 'lid') lid4();
  if (m.what === 'nest' && NESTS4[m.n]) { nest4(m.n); solidsChanged = true; }
  if (m.what === 'pump' && PUMPS4[m.n]) pump4(m.n, m.how);
  if (m.what === 'joint' && JOINTS4[m.n]) joint4(m.n);
  // A sleeper breaks out of its block.
  if (m.what === 'pod' && SLEEP4[m.n]) {
    const [px, py, pz] = SLEEP4[m.n], h = POD4.half;
    for (let Y = py; Y < py + POD4.high; Y++) for (let Z = pz - h; Z <= pz + h; Z++) for (let X = px - h; X <= px + h; X++) { const i = at(X, Y, Z); if (typeAt(i) !== ICE) continue; if (rnd(i, 72) % 5) put(i, EMPTY); else fling(i, ICE, (X - px) * .05, .2, (Z - pz) * .05); }
    solidsChanged = true;
  }
  // The queen's charge scores the Lake: along the line the old ice loses its upper cube. What is left carries the marshal and not her.
  if (m.what === 'score') {
    const y = B4.lakeIce, n = Math.hypot(m.dx, m.dz) || 1, ux = m.dx / n, uz = m.dz / n;
    for (let s = 0; s <= m.len; s += .5) for (let w = -m.w; w <= m.w; w++) {
      const X = Math.floor(m.x + ux * s - uz * w), Z = Math.floor(m.z + uz * s + ux * w);
      if (!inside(X, y + 1, Z)) continue;
      const i = at(X, y + 1, Z);
      if (typeAt(i) === ICE && typeAt(i - UP) === ICE && typeAt(i - 2 * UP) === WATER && rnd(i, 61) % 6) put(i, EMPTY);
    }
  }
  // A rock from the field lands. A steam pocket goes off.
  if (m.what === 'rock') fallen4(Math.floor(m.x), Math.floor(m.z), !!m.hot);
  if (m.what === 'burst') burst4(m.n);
  // Heat: what a cinder mite does to what it walks through. Glacier and ice at its own height run to water, oil catches, frozen
  // acid thaws. Clear ice under its feet goes too (so it puts holes in a floor of ice), but the glacier under it holds.
  if (m.what === 'melt') {
    const R = Math.ceil(m.r), X0 = Math.floor(m.x), Y0 = Math.floor(m.y), Z0 = Math.floor(m.z);
    for (let Y = -2; Y <= 3; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      if (X * X + Z * Z > m.r * m.r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
      const i = at(X0 + X, Y0 + Y, Z0 + Z), t = typeAt(i), q = rnd(i, 57 + (tick & 7));
      if (t === WALL) { if (Y >= 0 && COLD4.melts(i) && q % 3 === 0) thaw(i); }
      else if (t === ICE || t === SNOW) { if (Y < 0) put(i, WATER); else if (q % 2) put(i, q % 3 ? WATER : EMPTY); }
      else if (t === ACIDICE) put(i, ACID);
      else if (t === OIL) put(i, BURNOIL);
    }
  }
  // The burner's flame on ice: a round hole, most of it gone to steam and the rest to water.
  if (m.what === 'torch') {
    const R = Math.ceil(m.r), X0 = Math.floor(m.x), Y0 = Math.floor(m.y), Z0 = Math.floor(m.z);
    for (let Y = -R; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      if (X * X + Y * Y + Z * Z > m.r * m.r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
      const i = at(X0 + X, Y0 + Y, Z0 + Z), t = typeAt(i), q = rnd(i, 59 + (tick & 15));
      if (t === WALL) { if (q % 6 === 0 && COLD4.melts(i)) { thaw(i); if (q % 4) put(i, EMPTY); } }
      else if ((t === ICE || t === SNOW) && q % 5 < 2) put(i, q % 7 === 0 ? WATER : q % 7 === 1 ? STEAM : EMPTY);
    }
  }
  // Thin ice: the lid of the lake gives way under something that lands on it hard.
  if (m.what === 'crack') {
    const R = Math.ceil(m.r), X0 = Math.floor(m.x), Y0 = Math.floor(m.y), Z0 = Math.floor(m.z);
    for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      if (!inside(X0 + X, Y0, Z0 + Z)) continue;
      const far = Math.hypot(X, Z), q = rnd(at(X0 + X, Y0, Z0 + Z), 58);
      if (far > m.r - (q % 100) * .008) continue;
      let wet = false;
      for (let Y = -5; Y <= -1; Y++) if (typeAt(at(X0 + X, Y0 + Y, Z0 + Z)) === WATER) wet = true;
      if (wet) for (let Y = -3; Y <= 0; Y++) { const i = at(X0 + X, Y0 + Y, Z0 + Z); if (typeAt(i) === ICE) { if (q % 7 || m.clean) put(i, EMPTY); else fling(i, ICE, X * .03, .25, Z * .03); } }      // clean: no lumps left floating in the hole (the queen stood on one)
    }
    solidsChanged = true;
  }
  // Frost: what a rime crawler does to the ground it walks on. Open water freezes, and acid freezes too.
  if (m.what === 'frost') {
    const R = Math.ceil(m.r), X0 = Math.floor(m.x), Y0 = Math.floor(m.y), Z0 = Math.floor(m.z);
    for (let Y = -2; Y <= 1; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      if (X * X + Z * Z > m.r * m.r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
      const i = at(X0 + X, Y0 + Y, Z0 + Z), t = typeAt(i), up = typeAt(i + UP);
      if ((t === WATER || t === ACID) && up !== WATER && up !== ACID) put(i, t === WATER ? ICE : ACIDICE);
    }
  }
}

// What the page is told with every picture. Counted every few ticks, not for every picture.
//  0 the furnace is lit   1 the ember is taken   2 how much of the ice over the furnace's face is left (0 to 1)
//  3 how much water is left in the Well (0 to 1)   4 its lid has come down
//  5 to 7 how much ice is left on each joint of the pipe   then how much is left of each nest (0 where none stands), of each
//  sleeper's block, and of each steam pocket's dome (0 once it has gone off)
let FACE_ICE4 = 1, told4 = [];
const faceIce4 = () => { const I = HEARTH4.ice; return count4(I[0], B4.ground, I[2], I[1], B4.ground + I[4] - 1, I[3], ICE); };
function tell4() {
  const L = LAKE4;
  let wet = 0, spots = 0;
  for (let z = L.z - 36; z <= L.z + 36; z += 12) for (let x = L.x - 36; x <= L.x + 36; x += 12) for (let y = B4.lakeBed; y < B4.lakeIce; y += 2) { if (Math.hypot(x - L.x, z - L.z) > L.r - 3) continue; spots++; if (typeAt(at(x, y, z)) === WATER) wet++; }
  told4 = [state4.lit ? 1 : 0, state4.core ? 1 : 0, faceIce4() / (FACE_ICE4 || 1), wet / spots, state4.fallen ? 1 : 0,
    ...JOINTS4.map(jointLeft4), ...NESTS4.map(nestLeft4), ...SLEEP4.map(podLeft4),
    ...POCKETS4.map((p, n) => state4.burst[n] ? 0 : pocketIce4(p) / (POCKET_ICE4[n] || 1))];
}
function levelTick() { if (tick % 8 === 0) { cool4(); tell4(); } }
function marks() { return told4; }

function buildLevel() {
  clear();
  weakSpot = weakSpot4;
  softWall = softWall4; SOFT_HARD = .42; SOFT_TOUGH = 1.4;      // the asteroid breaks: a little harder than clear ice
  HARD[STONE] = .97; DISSOLVE[STONE] = 8;                       // the miners' stone: bullets do not mark it, and acid eats it fast
  cold = COLD4;
  Object.assign(state4, { lit: false, core: false, drain: 0, fallen: false, nests: [], burst: [], cores: [] });
  COMMANDS.act = act4;
  ground4();
  lake4(); works4(); ship4();
  for (const p of SLEEP4) pod4(p);
  for (const b of BURROWS4) burrow4(b);
  for (const h of HAIL4) perch4(h);
  for (const p of POCKETS4) pocket4(p);
  for (const [kind, x, z, y, turned] of COVER4) PROPS4[kind](x, z, y, turned);
  secrets4();
  for (let n = 0; n < 3; n++) nest4(n);
  POCKET_ICE4 = POCKETS4.map(pocketIce4); FACE_ICE4 = faceIce4(); JOINT_ICE4 = JOINTS4.map(jointIce4);
  // A notch in the foot of the slide, in line with the drill house's door, to show where to dig.
  air4(LEVEL4.dig[0], y4, LEVEL4.dig[2] - 5, LEVEL4.dig[0] + 9, y4 + 10, LEVEL4.dig[2] + 5);
  recount.fill(1);
  tell4();
  solidsChanged = true;
}
const y4 = B4.ground;
