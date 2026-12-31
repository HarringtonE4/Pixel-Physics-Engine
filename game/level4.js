// Level four: Pale Anchor, an asteroid of ice with an old ice mine on it. This file is joined between places4.js and sim.js in
// the worker (and in the tests), where it builds the map out of cubes. The page never loads it: it reads places4.js for where
// things are. The map is the size of level three's: 512 x 128 x 512.
// The asteroid itself is bedrock, which never falls: rock below BASE4.rock, glacier ice from there up. Here bedrock breaks, and
// the glacier also melts beside anything hot. Ice the material (clear, and it falls and floats) is kept for what should move:
// the lid of the lake, plugs, the blocks the sleepers stand in, the frozen joints of the pipe, and whatever water freezes into.

const MAPW = 512, MAPH = 128, MAPD = 512;
const LEVEL = LEVEL4;
// Names sim.js hands to level one's tests. There is nothing of the kind here.
const BORE = [], BORE2 = [], PLUGS = [], HANG = [], GIANTS = [], GORGE = {}, gorgeHalf = () => 0, streamX = () => 0, rimX = () => 0;
function lowerRamp() {} function openGate() {} function dropDome() {} function lightBeacon() {} function runBridge() {}

const B4 = BASE4, R4 = ROOMS4;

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
// All of the asteroid breaks but its lowest cubes and the ridges round the edge of the map.
// The walls of the sump shaft, of the passage at its foot and of the feed tank over it never break or melt either: one hole there
// and the shaft drains into the mine instead of filling. (A woken sleeper, hammering at the field after the marshal, made one.)
const KEEP_EDGE4 = 12, KEEP4 = [[R4.shaft.x0 - 8, R4.sump.z0 - 2, FEED4.hill[1], FEED4.hill[3], 4, MAPH], [STAIR4.x0 - 3, STAIR4.z0 - 3, STAIR4.x1 + 3, STAIR4.z1, 4, MAPH],
  ...PANS4.map(p => [p.x0 - 2, p.z0 - 2, p.x1 + 2, p.z1 + 2, 4, B4.hollow - 1])];      // and the floor round each pan: a pan that is cracked holds no water, and the cable is never bridged      // and the walls of the miners' stair, or its gate is dug round
function softWall4(i) {
  const x = i & XM, z = i >> XB & ZM, y = i >> YS;
  for (const [x0, z0, x1, z1, y0, y1] of KEEP4) if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= y0 && y <= y1) return false;
  return y >= 4 && x >= KEEP_EDGE4 && z >= KEEP_EDGE4 && x < MAPW - KEEP_EDGE4 && z < MAPD - KEEP_EDGE4;
}
// Where water may freeze (1, or 2 for quickly): everywhere but round something that keeps it warm (0). The fallen rock warms its crater until its core is
// taken, and the furnace warms its hearth once it is lit.
const state4 = { lit: false, core: false, struck: false, breached: false, wall: false, feed: false, plug: false, fuse: 0, hit: 0, burst: [], cores: [] };
function coldAt4(i) {
  const x = i & XM, z = i >> XB & ZM;
  if (!state4.core && Math.hypot(x - FALL4.x, z - FALL4.z) < FALL4.pool + 4) return 0;
  if (state4.lit && Math.abs(x - 226) < 12 && Math.abs(z - 214) < 12) return 0;
  return x >= R4.shaft.x0 && x <= R4.shaft.x1 && z >= R4.shaft.z0 && z <= R4.shaft.z1 ? 2 : 1;      // the sump shaft is the coldest place on the rock
}
// Which of the ice a flame melts: the top three cubes of the ground, and all of a wall that stands over it (the Curtain,
// the ridges) down to the level of the plain. Under that the ice is old and hard and only breaks. Melted all the way down to the rock, a
// tunnel through the Curtain sank into a trench ten deep under a low roof, and a marshal with the ember in his hands could not jump out.
let FLOOR4 = null;
function glacier4(i) {
  const y = i >> YS; if (y < B4.rock) return false;
  if (FLOOR4 === null) FLOOR4 = new Uint8Array(1 << YS);
  const c = i & (1 << YS) - 1;
  if (!FLOOR4[c]) { const t = top4(c & XM, c >> XB & ZM); FLOOR4[c] = Math.max(B4.rock, (t > B4.high + 4 ? B4.ground : t) - 2); }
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
// The lake: water under two cubes of old ice, which rest on a shelf all round the shore. The intake tower stands in the middle.
function lake4() {
  const L = LAKE4, T = TOWER4;
  for (let z = L.z - L.r - 2; z <= L.z + L.r + 2; z++) for (let x = L.x - L.r - 2; x <= L.x + L.r + 2; x++) {
    const far = Math.hypot(x - L.x, z - L.z);
    if (far >= L.r + 2) continue;
    if (far < L.r) for (let y = B4.lakeBed; y < B4.lakeIce; y++) put(at(x, y, z), WATER);
    put(at(x, B4.lakeIce, z), ICE); put(at(x, B4.lakeIce + 1, z), ICE);
  }
  fill4(T.x - T.half, B4.lakeBed - 2, T.z - T.half, T.x + T.half, T.top, T.z + T.half, (x, y, z) => y === T.top ? DARK : (y & 3) === 3 ? DARK : METAL);
  fill4(T.x - 1, T.top + 1, T.z + 2, T.x, T.top + 4, T.z + 3, DARK);            // the valve: a post with a red wheel
  fill4(T.x - 2, T.top + 5, T.z + 2, T.x + 1, T.top + 6, T.z + 3, REDP);
  for (const [x, z] of LAKE_BLOCKS4) {                                        // shelves on the tower's four sides, a block of frozen acid on each
    fill4(x - 1, LAKE_BLOCK_Y4 - 1, z - 1, x + BLOCK4, LAKE_BLOCK_Y4 - 1, z + BLOCK4, (X, Y, Z) => (X + Z) & 1 ? METAL : DARK);
    fill4(x, LAKE_BLOCK_Y4, z, x + BLOCK4 - 1, LAKE_BLOCK_Y4 + BLOCK4 - 1, z + BLOCK4 - 1, ACIDICE);
  }
}
// The Fall: a rock from the sky in a pool of its own meltwater, with its core still burning in a hollow on top.
function fall4() {
  const F = FALL4, y0 = B4.rock;
  for (let z = F.z - F.pool; z <= F.z + F.pool; z++) for (let x = F.x - F.pool; x <= F.x + F.pool; x++) {
    const far = Math.hypot(x - F.x, z - F.z);
    if (far < F.pool && far >= F.isle) for (let y = y0; y <= y0 + 2; y++) if (typeAt(at(x, y, z)) === EMPTY) put(at(x, y, z), WATER);
  }
  fill4(F.x - 3, y0 + 5, F.z - 3, F.x + 3, y0 + 8, F.z + 3, (x, y, z) => Math.abs(x - F.x) <= 1 && Math.abs(z - F.z) <= 1 && y >= y0 + 7 ? LAVA : STONE);
}
// The Header: a tank of water cut into its hill, and a plug of clear ice in the south wall, over the canyon.
function header4() {
  const T = TANK4, P = PLUG4;
  fill4(T.x0, B4.tank, T.z0, T.x1, T.top, T.z1, WATER);
  rock4(T.x0, T.top + 1, T.z0, T.x1, T.top + 1, T.z1);                          // frozen over
  fill4(P.x0, P.y0, P.z0, P.x1, P.y1, P.z1, ICE);
  // The ice fuse: a groove of old pump oil along the top of the dam from the plateau, and a trough of it lying on the plug.
  const U = FUSE4, [u0, u1, v0, v1] = U.pan;
  fill4(U.x0 - 1, U.y - 1, U.z - 1, U.x1, U.y, U.z + 1, (x, y, z) => y === U.y && z === U.z && x >= U.x0 ? OIL : (x & 7) === 0 ? DARK : METAL);      // in a metal channel, or the ice it melts puts it out
  fill4(u0, U.y - 1, v0, u1, U.y, v1, OIL);                      // brim-full, level with the channel, or the channel drains into it
  // The nests in the canyon: mounds of husk over brood. And a wall of the same across the way out to the lake.
  for (const [nx, nz] of NESTS4) fill4(nx - 6, B4.canyon, nz - 6, nx + 6, B4.canyon + 7, nz + 6, (x, y, z) => { const r = Math.hypot(x - nx, (y - B4.canyon) * .9, z - nz); return r > 6.2 ? -1 : r > 4.6 ? HUSK : COMB; });
  const C = CHANNEL4;
  fill4(C.x0, B4.canyon, C.wall[0], C.x1, B4.canyon + 15, C.wall[1], (x, y, z) => (x + y + z) % 5 === 0 ? COMB : HUSK);
}
// The Hollows.
function hollows4() {
  const G = R4.gallery, S = R4.store, K = BULKHEAD4, F = FEED4, T = R4.tank;
  room4(G); room4(S); room4(R4.sump); room4(R4.shaft);
  air4(350, B4.hollow, S.z1 + 1, 360, B4.hollow + 13, G.z0 - 1);                // the cold store's doorway
  air4(K.x0, B4.hollow, K.z0, K.x1, K.y1, K.z1);                                // the doorway to the sump, and the stone across it
  fill4(K.x0, B4.hollow, K.wall[0], K.x1, K.y1, K.wall[1], STONE);
  // The cable in the floor, with three breaks. At each break a pan two cubes deep, and a block of clear ice lying in it.
  fill4(G.x0, B4.hollow - 1, 188, G.x1, B4.hollow - 1, 188, METAL);
  for (const p of PANS4) { air4(p.x0, B4.hollow - 2, p.z0, p.x1, B4.hollow - 1, p.z1); fill4(p.x - 4, B4.hollow - 2, p.z - 3, p.x + 4, B4.hollow + 3, p.z + 3, ICE); }
  const [bx, by, bz] = LEVEL4.breaker;
  fill4(bx, by - 2, bz, bx + 1, by + 5, bz + 1, (x, y) => y >= by + 4 ? REDP : DARK);
  for (const [x, z] of RACKS4) fill4(x, B4.hollow, z, x + BLOCK4 - 1, B4.hollow + BLOCK4 - 1, z + BLOCK4 - 1, ACIDICE);
  // The feed tank in its block on the plateau, the well down from its floor, and the mouth high in the shaft's wall with its plug.
  // (Water let in at the foot of a shaft cannot lift what is frozen over it. It has to come in at the top.)
  fill4(T.x0, T.y0, T.z0, T.x1, T.y1, T.z1, WATER);
  fill4(F.x0, F.y, F.z0, F.x1, F.top, F.z1, WATER);
  fill4(F.plug[0], F.y, F.z0, F.plug[1], F.y + 1, F.z1, ICE);
  const [vx, vy, vz] = LEVEL4.feed;
  fill4(vx - 1, vy - 2, vz, vx, vy + 4, vz + 1, DARK); fill4(vx - 2, vy + 5, vz, vx + 1, vy + 6, vz + 1, REDP);      // the feed valve: a post with a red wheel
}
// The strike: the big rock goes through the yard and the mine's roof. What it leaves is a pit with sloping sides down to the gallery.
function strike4() {
  const S = STRIKE4, deep = B4.hollow;
  for (let y = B4.roof - 1; y <= B4.ground + 22; y++) {
    const r = S.r + Math.max(0, y - (B4.rock + 4)) * .45, R = Math.ceil(r);
    for (let z = S.z - R; z <= S.z + R; z++) for (let x = S.x - R; x <= S.x + R; x++) {
      const far = Math.hypot(x - S.x, z - S.z), i = at(x, y, z), t = typeAt(i);
      if (far > r + (rnd(i, 44) % 100) * .012 || t === EMPTY) continue;
      const q = rnd(i, 45) % 40;
      if (t === WALL) { const ice = COLD4.ice(i); unwall(i); if (q === 0) fling(i, ice ? ICE : STONE, (x - S.x) * .02, .25 + (q & 7) * .03, (z - S.z) * .02); }
      else put(i, EMPTY);
    }
  }
  // A cone of rubble on the gallery floor under the hole, to land on and to walk off.
  for (let z = S.z - 13; z <= S.z + 13; z++) for (let x = S.x - 13; x <= S.x + 13; x++) {
    const high = Math.round(16 - Math.hypot(x - S.x, z - S.z) * 1.25);      // high enough to jump back out from its top
    for (let y = deep; y < deep + high; y++) { const i = at(x, y, z); if (typeAt(i) === EMPTY) put(i, rnd(i, 46) % 3 ? STONE : ICE); }
  }
  solidsChanged = true;
}

// ---- The Ice Works ----
function house4(h) {
  const y0 = B4.ground, y1 = y0 + h.high, [side, d0, d1] = h.door;
  fill4(h.x0, y0 - 2, h.z0, h.x1, y1 + 1, h.z1, (x, y, z) => {
    const wall = x - h.x0 < 2 || h.x1 - x < 2 || z - h.z0 < 2 || h.z1 - z < 2;
    if (y > y1 - 1) return DARK;                                             // the roof
    if (!wall) return -1;
    if (x >= d0 && x <= d1 && y >= y0 && y < y0 + 13 && (side === 's' ? h.z1 - z < 2 : z - h.z0 < 2)) return EMPTY;
    return (y - y0) % 6 === 5 ? DARK : y > y0 + 4 && y < y0 + 9 && ((x + z) >> 2) % 4 === 1 ? GLASS : METAL;
  });
}
function works4() {
  const y = B4.ground, E = HEARTH4, [f0, f1, g0, g1] = E.fire;
  for (const k in HOUSES4) house4(HOUSES4[k]);
  // The furnace: a block of stone with a hollow in its south face. The fire lies in the hollow, behind a lip.
  fill4(E.x0, y - 1, E.z0, E.x1, y + 11, E.z1, STONE);
  fill4(f0, y + 2, g0, f1, y + 8, E.z1, (X, Y, Z) => Z > g1 && Y < y + 4 ? -1 : EMPTY);
  fill4(E.x0 + 4, y + 12, E.z0 + 2, E.x1 - 4, y + 15, E.z0 + 6, STONE);          // its flue, up to the roof
  // The board in the yard, the cage's stand in the furnace hall, the pump lever.
  const [bx, , bz] = LEVEL4.board, [cx, , cz] = LEVEL4.cage, [px, , pz] = LEVEL4.pumps;
  fill4(bx - 3, y - 2, bz, bx + 3, y + 9, bz + 1, (X, Y) => Y < y + 4 ? (Math.abs(X - bx) === 3 ? DARK : -1) : Y === y + 9 || Math.abs(X - bx) === 3 ? DARK : CORE);
  fill4(cx - 1, y - 1, cz - 1, cx + 1, y + 2, cz + 1, DARK);
  fill4(px, y - 2, pz, px + 1, y + 5, pz + 1, (X, Y) => Y >= y + 4 ? REDP : DARK);
  for (const [dx, dy, dz] of [LEVEL4.fuel, LEVEL4.fuel2]) fill4(dx - 2, dy - 1, dz - 2, dx + 2, dy + 7, dz + 2, (X, Y, Z) => Math.hypot(X - dx, Z - dz) > 2.3 ? -1 : Y === dy + 3 || Y === dy + 7 ? DARK : REDP);      // the fuel drums: one here, one in the mine
  // The supply pipe down the Run on its pylons, with a collar of ice round each joint.
  const P = PIPE4;
  fill4(P.x, P.y, P.z0, P.x + 1, P.y + 1, P.z1, METAL);
  for (let z = P.z0 + 1; z <= P.z1; z += P.pylons) fill4(P.x, top4(P.x, z) - 3, z, P.x + 1, P.y - 1, z + 1, DARK);      // each pylon is set into the ice, or the pipe counts as top-heavy and falls
  for (const z of P.joints) fill4(P.x - 2, P.y - 2, z - 2, P.x + 3, P.y + 3, z + 3, (X, Y, Z) => typeAt(at(X, Y, Z)) === EMPTY ? ICE : -1);
}
// The Meridian: a hull on the Bowl's floor with a doorway in her north side and the helm inside.
function ship4() {
  const S = SHIP4, [hx, hy, hz] = LEVEL4.ramp;
  fill4(S.x0, S.y0, S.z0, S.x1, S.y1, S.z1, (x, y, z) => {
    const shell = x - S.x0 < 2 || S.x1 - x < 2 || z - S.z0 < 2 || S.z1 - z < 2 || y - S.y0 < 2 || S.y1 - y < 2;
    if (!shell) return EMPTY;
    if (z - S.z0 < 2 && x >= S.door[0] && x <= S.door[1] && y >= S.y0 + 2 && y <= S.y0 + 14) return EMPTY;
    return (x + (y >> 2)) % 8 === 0 || y === S.y0 + 1 ? DARK : HULL;
  });
  fill4(hx - 2, hy, hz + 4, hx + 2, hy + 3, hz + 5, (x, y) => y === hy + 3 ? CORE : DARK);
}
// A sleeper's block: clear ice round a hollow just big enough to stand in.
function pod4([x, y, z]) {
  const h = POD4.half;
  fill4(x - h, y - 1, z - h, x + h, y + POD4.high - 1, z + h, (X, Y, Z) => Y < y ? (Math.abs(X - x) === h || Math.abs(Z - z) === h ? ICE : -1) : Math.abs(X - x) <= 2 && Math.abs(Z - z) <= 2 && Y <= y + 10 ? EMPTY : ICE);
}
const POD_ICE4 = (2 * POD4.half + 1) ** 2 * POD4.high - 25 * 11;
const podLeft4 = ([x, y, z]) => count4(x - POD4.half, y, z - POD4.half, x + POD4.half, y + POD4.high - 1, z + POD4.half, ICE) / POD_ICE4;
function burrow4([x, z, group]) {
  const top = group === 'mine' ? B4.hollow : top4(x, z);
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dz) < 3.4) air4(x + dx, top - 4, z + dz, x + dx, top + 2, z + dz);
}

// A hailer's perch: a ledge of the glacier itself (of rock, down in the mine), standing out from the face or down from the roof.
// It is bedrock, so it hangs there until it is melted or shot away. (A bracket of clear ice frozen on by one side falls off.)
function perch4([x, y, z]) { rock4(x - 1, y, z - 1, x + 1, y + 1, z + 1); }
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
// Three places off the way. A cairn with a flag on top of the Curtain: only a steam pocket throws anyone that high. A hut the
// glacier closed over, inside the Curtain: its cable still comes out of the east face with a lamp on the end, and the way in is
// melted. A lookout on the canyon's east rim, round the back of the Header.
function secrets4() {
  const [[cx, , cz], [hx, hy, hz], [lx, ly, lz]] = SECRETS4;
  const top = Math.max(top4(cx - 2, cz - 2), top4(cx + 2, cz + 2), top4(cx - 2, cz + 2), top4(cx + 2, cz - 2));
  rock4(cx - 3, top - 5, cz - 3, cx + 3, top - 1, cz + 3);
  fill4(cx - 2, top, cz - 2, cx + 2, top + 2, cz + 2, (X, Y, Z) => Math.abs(X - cx) + Math.abs(Z - cz) + (Y - top) * 2 <= 3 ? STONE : -1);
  fill4(cx, top + 2, cz, cx, top + 10, cz, DARK); fill4(cx + 1, top + 8, cz, cx + 3, top + 10, cz, REDP);
  air4(hx - 4, hy, hz - 4, hx + 4, hy + 12, hz + 4);
  fill4(hx - 4, hy, hz - 4, hx + 4, hy + 12, hz + 4, (X, Y, Z) => (Math.abs(X - hx) === 4 && Math.abs(Z - hz) === 4) || (Y === hy + 12 && (Math.abs(X - hx) === 4 || Math.abs(Z - hz) === 4)) ? DARK : -1);
  PROPS4.crate(hx - 3, hz + 0, hy);
  fill4(hx + 4, hy + 4, hz, CURTAIN4.x1 + 2, hy + 4, hz, METAL); fill4(CURTAIN4.x1 + 2, hy + 3, hz - 1, CURTAIN4.x1 + 3, hy + 5, hz + 1, (X, Y, Z) => Y === hy + 4 && Z === hz ? CORE : DARK);
  rock4(lx - 5, ly - 4, lz - 5, lx + 5, ly - 1, lz + 5);
  fill4(lx - 4, ly, lz - 4, lx + 4, ly + 12, lz + 4, (X, Y, Z) => Y === ly + 12 ? METAL : Math.abs(X - lx) === 4 && Math.abs(Z - lz) === 4 ? DARK : X === lx - 4 && Y > ly + 1 && Y < ly + 5 && Math.abs(Z - lz) < 4 ? GLASS : -1);
}
// The miners' stair: thirty steps up through the plateau from the plain south of it, coming out in a slot in the high ice. A metal
// door frame at its foot, and a field in the frame until the marshal has been on top.
function stair4() {
  const S = STAIR4, G = B4.ground;
  for (let z = S.z1; z >= S.z0; z--) { const f = G + (S.z1 - z); air4(S.x0, f, z, S.x1, Math.min(MAPH - 2, f + S.high), z); }
  rock4(S.x0 - 2, G - 6, S.z1 + 1, S.x1 + 2, G - 1, S.z1 + 6); air4(S.x0 - 2, G, S.z1 + 1, S.x1 + 2, G + S.high + 3, S.z1 + 6);      // level ground before the door
  fill4(S.x0 - 1, G, S.z1, S.x1 + 1, G + S.high + 1, S.z1, (x, y) => x < S.x0 || x > S.x1 || y > G + S.high ? ((x + y) % 5 ? METAL : DARK) : FIELD);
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
  // The core is lifted out of the fallen rock, and the crater starts to freeze. The furnace is lit: lava in its hearth.
  if (m.what === 'core' && !state4.core) { state4.core = true; const F = FALL4; for (let Y = B4.rock + 7; Y <= B4.rock + 9; Y++) for (let Z = F.z - 1; Z <= F.z + 1; Z++) for (let X = F.x - 1; X <= F.x + 1; X++) if (typeAt(at(X, Y, Z)) === LAVA) put(at(X, Y, Z), EMPTY); }
  if (m.what === 'furnace' && !state4.lit) { state4.lit = true; fill4(f0, y + 2, g0, f1, y + 3, g1, LAVA); }
  if (m.what === 'strike' && !state4.struck) { state4.struck = true; strike4(); }
  // The bulkhead, eaten thin, gives way. A block of frozen acid is lifted off its rack, or set down somewhere.
  if (m.what === 'breach' && !state4.breached) { state4.breached = true; const K = BULKHEAD4; for (let Y = B4.hollow; Y <= K.y1; Y++) for (let Z = K.wall[0]; Z <= K.wall[1]; Z++) for (let X = K.x0; X <= K.x1; X++) { const i = at(X, Y, Z); if (typeAt(i) === STONE) { if (rnd(i, 47) % 5) put(i, SMOKE); else fling(i, STONE, 0, .1, .2 + (rnd(i, 48) % 10) * .02); } } }
  if (m.what === 'take' && RACKS4[m.n]) { const [x, z] = RACKS4[m.n]; for (let Y = B4.hollow; Y < B4.hollow + BLOCK4; Y++) for (let Z = z; Z < z + BLOCK4; Z++) for (let X = x; X < x + BLOCK4; X++) if (typeAt(at(X, Y, Z)) === ACIDICE) put(at(X, Y, Z), EMPTY); }
  if (m.what === 'takeL' && LAKE_BLOCKS4[m.n]) { const [x, z] = LAKE_BLOCKS4[m.n]; for (let Y = LAKE_BLOCK_Y4; Y < LAKE_BLOCK_Y4 + BLOCK4; Y++) for (let Z = z; Z < z + BLOCK4; Z++) for (let X = x; X < x + BLOCK4; X++) if (typeAt(at(X, Y, Z)) === ACIDICE) put(at(X, Y, Z), EMPTY); }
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
  // The water round the queen freezes: a collar of ice up to the level of the lid, with her standing in the hole in the middle.
  if (m.what === 'collar') {
    const X0 = Math.floor(m.x), Z0 = Math.floor(m.z), R = Math.ceil(m.r1), y = B4.lakeIce;
    for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
      const far = Math.hypot(X, Z);
      if (far < m.r0 || far > m.r1 || !inside(X0 + X, y, Z0 + Z) || typeAt(at(X0 + X, y - 3, Z0 + Z)) !== WATER) continue;
      for (let Y = y - 2; Y <= y + 1; Y++) { const i = at(X0 + X, Y, Z0 + Z), t = typeAt(i); if (t === WATER || t === EMPTY || t === STEAM) put(i, ICE); }
    }
  }
  if (m.what === 'set') { const X0 = Math.floor(m.x), Y0 = Math.floor(m.y), Z0 = Math.floor(m.z); for (let Y = Y0; Y < Y0 + BLOCK4; Y++) for (let Z = Z0; Z < Z0 + BLOCK4; Z++) for (let X = X0; X < X0 + BLOCK4; X++) if (inside(X, Y, Z) && airy(at(X, Y, Z))) put(at(X, Y, Z), ACIDICE); }
  // The feed valve: a field snaps across the foot of the shaft, and the plug high in its wall is drawn. The shaft fills from the top.
  if (m.what === 'feed' && !state4.feed) {
    state4.feed = true;
    const F = FEED4, S = R4.sump;
    for (let Y = F.y; Y <= F.y + 1; Y++) for (let Z = F.z0; Z <= F.z1; Z++) for (let X = F.plug[0]; X <= F.plug[1]; X++) put(at(X, Y, Z), EMPTY);
    for (let Y = S.y0; Y <= S.y1; Y++) for (let X = S.x0; X <= S.x1; X++) { const i = at(X, Y, F.gate); if (typeAt(i) !== WALL) put(i, FIELD); }      // a field, which nothing marks: acid from the bulkhead would eat a shutter, and any gap here empties the shaft into the mine
  }
  // The fuse is lit at its near end. The plug, melted thin, goes all at once.
  if (m.what === 'fuse' && !state4.fuse) { const U = FUSE4; state4.fuse = tick; put(at(U.x0, U.y, U.z), BURNOIL); put(at(U.x0 + 1, U.y, U.z), BURNOIL); if (airy(at(U.x0, U.y + 1, U.z))) put(at(U.x0, U.y + 1, U.z), FIRE); }
  if (m.what === 'plug') blow4();
  // The flood tears out the wall of nest across the channel.
  if (m.what === 'stair' && !state4.stair) { state4.stair = true; const S = STAIR4; for (let Y = B4.ground; Y <= B4.ground + S.high; Y++) for (let X = S.x0; X <= S.x1; X++) { const i = at(X, Y, S.z1); if (typeAt(i) === FIELD) put(i, EMPTY); } }
  if (m.what === 'wall' && !state4.wall) { state4.wall = true; const C = CHANNEL4; for (let Y = B4.canyon; Y <= B4.canyon + 15; Y++) for (let Z = C.wall[0]; Z <= C.wall[1]; Z++) for (let X = C.x0; X <= C.x1; X++) { const i = at(X, Y, Z), t = typeAt(i); if (t === HUSK || t === COMB) { if (rnd(i, 49) % 6) put(i, EMPTY); else fling(i, HUSK, 0, .15, .3); } } }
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

// The plug goes all at once: most of it is gone, the rest flies out over the canyon ahead of the water.
function blow4() {
  if (state4.plug) return;
  state4.plug = true;
  const P = PLUG4;
  for (let Y = P.y0; Y <= P.y1; Y++) for (let Z = P.z0; Z <= P.z1; Z++) for (let X = P.x0; X <= P.x1; X++) { const i = at(X, Y, Z); if (typeAt(i) === ICE) { if (rnd(i, 50) % 9) put(i, EMPTY); else fling(i, ICE, 0, .1, .25 + (rnd(i, 51) % 10) * .03); } }
}
// The fuse: once the fire has run the channel and stands in the trough over the plug, the plug has two seconds. (And if the
// fire dies on the way, the plug goes anyway after a while: nobody is left on the dam with no way on.)
function fuse4() {
  if (!state4.fuse || state4.plug) return;
  const [u0, u1, v0, v1] = FUSE4.pan, y = FUSE4.y;
  if (!state4.hit && count4(u0, y - 2, v0, u1, y + 1, v1, BURNOIL) + count4(u0, y - 2, v0, u1, y + 1, v1, FIRE) > 3) state4.hit = tick;
  if ((state4.hit && tick - state4.hit > 120) || tick - state4.fuse > 1500) blow4();
}
// What the page is told with every picture. Counted every few ticks, not for every picture.
//  0 the furnace is lit   1 the core is taken   2 the strike has landed
//  3 to 5 how much of each pan's floor is under water (0 to 1)   6 to 8 how much of each pan's ice is left
//  9 how much of the bulkhead's stone is left   10 the bulkhead has gone
//  11 the feed is open   12 how high the water or ice in the shaft stands (cubes over its floor)
//  13 how much of the Header's plug is left   14 how much of the canyon's floor is under water or new ice (0 to 1)   15 the wall of nest is gone
//  16 to 18 how much ice is left on each joint of the pipe   then how much is left of each sleeper's block
//  then how much is left of each steam pocket's dome (0 once it has gone off)
const PAN_ICE4 = 9 * 7 * 6, JOINT_ICE4 = 6 * 6 * 6 - 24, PLUG_ICE4 = (PLUG4.x1 - PLUG4.x0 + 1) * (PLUG4.y1 - PLUG4.y0 + 1) * (PLUG4.z1 - PLUG4.z0 + 1);
let BULK_STONE4 = 1, told4 = [];
function tell4() {
  const K = BULKHEAD4, F = FEED4, S = R4.shaft, P = PLUG4, C = CANYON4, sx = (S.x0 + S.x1) >> 1, sz = (S.z0 + S.z1) >> 1;
  let high = 0;
  for (let y = S.y1; y >= S.y0; y--) { const t = typeAt(at(sx, y, sz)); if (t === WATER || t === ICE || t === WALL) { high = y + 1 - S.y0; break; } }
  let wet = 0, spots = 0;
  for (let z = C.z0 + 6; z <= C.z1; z += 12) for (let x = C.x0 + 6; x <= C.x1; x += 12) { const t = typeAt(at(x, B4.canyon, z)), u = typeAt(at(x, B4.canyon + 1, z)); spots++; if (t === WATER || t === ICE || t === WALL || u === WATER) wet++; }
  told4 = [state4.lit ? 1 : 0, state4.core ? 1 : 0, state4.struck ? 1 : 0,
    ...PANS4.map(p => Math.min(1, count4(p.x0, B4.hollow - 2, p.z0, p.x1, B4.hollow - 2, p.z1, WATER) / 99)),
    ...PANS4.map(p => count4(p.x - 4, B4.hollow - 2, p.z - 3, p.x + 4, B4.hollow + 3, p.z + 3, ICE) / PAN_ICE4),
    count4(K.x0, B4.hollow, K.wall[0], K.x1, K.y1, K.wall[1], STONE) / BULK_STONE4, state4.breached ? 1 : 0,
    state4.feed ? 1 : 0, high,
    count4(P.x0, P.y0, P.z0, P.x1, P.y1, P.z1, ICE) / PLUG_ICE4, wet / spots, state4.wall ? 1 : 0,
    ...PIPE4.joints.map(z => count4(PIPE4.x - 2, PIPE4.y - 2, z - 2, PIPE4.x + 3, PIPE4.y + 3, z + 3, ICE) / JOINT_ICE4),
    ...SLEEP4.map(podLeft4),
    ...POCKETS4.map((p, n) => state4.burst[n] ? 0 : pocketIce4(p) / (POCKET_ICE4[n] || 1))];
}
function levelTick() { if (tick % 8 === 0) { fuse4(); cool4(); tell4(); } }
function marks() { return told4; }

function buildLevel() {
  clear();
  weakSpot = weakSpot4;
  softWall = softWall4; SOFT_HARD = .42; SOFT_TOUGH = 1.4;      // the asteroid breaks: a little harder than clear ice
  HARD[STONE] = .97; DISSOLVE[STONE] = 8;                       // the miners' stone: bullets do not mark it, and acid eats it fast
  cold = COLD4;
  Object.assign(state4, { lit: false, core: false, struck: false, breached: false, wall: false, feed: false, plug: false, fuse: 0, hit: 0, burst: [], cores: [], stair: false });
  COMMANDS.act = act4;
  ground4();
  lake4(); fall4(); header4(); hollows4(); works4(); ship4();
  for (const p of SLEEP4) pod4(p);
  for (const b of BURROWS4) burrow4(b);
  for (const h of HAIL4) perch4(h);
  for (const p of POCKETS4) pocket4(p);
  stair4();
  for (const [kind, x, z, y, turned] of COVER4) PROPS4[kind](x, z, y, turned);
  secrets4();
  POCKET_ICE4 = POCKETS4.map(pocketIce4);
  // A crack in the Curtain's east face, to show where a tunnel might start.
  air4(CURTAIN4.x1 - 9, B4.ground, 242, CURTAIN4.x1 + 1, B4.ground + 13, 245);
  BULK_STONE4 = count4(BULKHEAD4.x0, B4.hollow, BULKHEAD4.wall[0], BULKHEAD4.x1, BULKHEAD4.y1, BULKHEAD4.wall[1], STONE);
  recount.fill(1);
  tell4();
  solidsChanged = true;
}
