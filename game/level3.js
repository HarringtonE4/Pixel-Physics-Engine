// Level three: the raiders' base, buried under the dunes of a desert world. This file is joined between places3.js and sim.js in
// the worker (and in the tests), where it builds the map out of cubes. The page never loads it: it reads places3.js for where
// things are. The map is twice as high as the other levels': two decks under one bedrock roof, with the desert lying on the roof.
// The rock the base is cut from is bedrock, which never falls. In this level it breaks, about as hard as the builders' stone
// used to be, except what the level cannot do without (KEEP3 in places3.js). What the raiders put into it can be shot apart,
// and the sand above comes down wherever the roof is opened.

const MAPW = 512, MAPH = 128, MAPD = 512;
const LEVEL = LEVEL3;
// Names sim.js hands to level one's tests. There is nothing of the kind here.
const BORE = [], BORE2 = [], PLUGS = [], HANG = [], GIANTS = [], GORGE = {}, gorgeHalf = () => 0, streamX = () => 0, rimX = () => 0;
function lowerRamp() {} function openGate() {} function dropDome() {} function lightBeacon() {} function runBridge() {}

const B3 = BASE3, R3 = ROOMS3;

// The simulation's test for a standing piece that is top-heavy looks at every height down to the bottom of the map, so anything
// standing on bedrock counted as toppling. This is the same test, stopped at the piece's own foot (as level two does).
function weakSpot3(cells, n, id) {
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

// ---- What breaks ----
// May this cube of bedrock break? Not the bottom of the map, not the cliffs round it, and not what is listed in KEEP3.
function softWall3(i) {
  const x = i & XM, z = i >> XB & ZM, y = i >> YS;
  if (y < 4 || x < KEEP_EDGE3 || z < KEEP_EDGE3 || x >= MAPW - KEEP_EDGE3 || z >= MAPD - KEEP_EDGE3) return false;
  for (let k = 0; k < KEEP3.length; k++) { const b = KEEP3[k]; if (x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5] && y >= b[1] && y <= b[4]) return false; }
  return true;
}

// ---- Putting cubes down ----
// All boxes here run from the first corner to the last, both included.
// rock: bedrock, written straight in. air: cuts a room out of it. Neither wakes anything: they are for building, when all is awake.
function rock3(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let i = at(x0, y, z), e = at(x1, y, z); i <= e; i++) {
    const t = cell[i] & 255;
    if (t === WALL) continue;
    if (t !== EMPTY) put(i, EMPTY);
    cell[i] = WALL; count[WALL]++; count[EMPTY]--;
  }
}
function air3(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let i = at(x0, y, z), e = at(x1, y, z); i <= e; i++) {
    const t = cell[i] & 255;
    if (t === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; } else if (t !== EMPTY) put(i, EMPTY);
  }
}
const room3 = r => air3(r.x0, r.y0, r.z0, r.x1, r.y1, r.z1);
// fill: any other material. t may be a rule: (x, y, z) => material.
function fill3(x0, y0, z0, x1, y1, z1, t) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(at(x, y, z), typeof t === 'function' ? t(x, y, z) : t);
}
// The same on a map that is running: bedrock taken out or put in wakes what is round it, and the search for loose pieces runs again.
function airLive3(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const i = at(x, y, z), t = cell[i] & 255;
    if (t === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; piece[i] = 0; wake(i); } else if (t !== EMPTY) put(i, EMPTY);
  }
  solidsChanged = true;
}
function hash3(x, z, s) {
  let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B) ^ Math.imul(s | 0, 0xC2B2AE35);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); h = Math.imul(h ^ (h >>> 13), 0x297A2D39);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- The desert ----
// The first cube of air over the sand at x, z: low waves, level round the ship, and the heaps and long dunes of DUNES3.
function duneTop3(x, z) {
  const wave = 2.4 * Math.sin(x * .031 + 1.3) * Math.cos(z * .043 + .4) + 1.6 * Math.sin(x * .013 + z * .021) + 1.1 * Math.sin(z * .09 - x * .05);
  const flat = Math.min(1, Math.max(0, (x - 90) / 60));          // nothing but level sand round the ship
  let top = B3.dune + Math.max(-3, Math.min(4, wave * flat));
  for (const [dx, dz, h, k] of DUNES3) top = Math.max(top, B3.dune + h - Math.hypot(x - dx, z - dz) * k);
  top = Math.max(top, B3.dune + 6 - Math.hypot(x - LEVEL3.tower[0], z - LEVEL3.tower[2]) * .1);      // the tower stands on a swell: more sand over the silo
  return Math.round(top);
}
function desert3() {
  for (let z = 1; z < MAPD - 1; z++) for (let x = 1; x < MAPW - 1; x++) {
    if (x >= SKY3.x0 && x <= SKY3.x1 && z >= SKY3.z0 && z <= SKY3.z1) continue;      // nothing inside the oculus's glass
    if (inShip3(x, z)) continue;                                                    // nor in the Meridian
    const top = duneTop3(x, z), bunker = z >= FREIGHT3.z0 - 2 && z <= FREIGHT3.z1 + 2 && x >= FREIGHT3.x0 - FREIGHT3.steps - 12 && x <= bunkerEast3;      // over the freight stairs the sand lies on the bunker's roof
    const house = z >= EXIT3.way[0] - 2 && z <= EXIT3.way[1] + 2 && x >= EXIT3.x0 - EXIT3.steps - 12 && x <= EXIT3.x0;                                    // and over the Stair of the Sun on its stair house
    for (let y = bunker ? bunkerTop3(x) + 1 : house ? houseTop3(x) + 1 : B3.sand; y < top; y++) { const i = at(x, y, z); if ((cell[i] & 255) === EMPTY) put(i, SAND); }
  }
}

// ---- Pieces ----
// A lantern: a metal post with a lit core in a glass case. It stands on the floor, so it stays up until somebody shoots the post
// away. The glass breaks like any glass; the page puts the light out and sets the sparks flying once enough of it has gone.
function lantern3(x, y, z) {
  fill3(x, y, z, x + 1, y + 11, z + 1, (a, b) => b % 4 === 3 ? DARK : METAL);
  fill3(x - 1, y + 12, z - 1, x + 2, y + 15, z + 2, (a, b, c) => a >= x && a <= x + 1 && c >= z && c <= z + 1 ? CORE : GLASS);
  fill3(x - 1, y + 16, z - 1, x + 2, y + 16, z + 2, DARK);
}
const LANTERN_GLASS3 = 48;                                    // cubes of glass in a whole case
function lanternLeft3([x, y, z]) {
  let n = 0;
  for (let b = y + 12; b <= y + 15; b++) for (let c = z - 1; c <= z + 2; c++) for (let i = at(x - 1, b, c), e = i + 3; i <= e; i++) if ((cell[i] & 255) === GLASS) n++;
  return n / LANTERN_GLASS3;
}
// A lever: a short post with a red knob.
function lever3(x, y, z) {
  fill3(x, y, z, x + 1, y + 3, z + 1, DARK);
  fill3(x, y + 4, z, x + 1, y + 5, z + 1, REDP);
}
// A guard room: a room in the rock behind a shutter of metal, with a dark frame and a red lamp over the door on the room's side.
function door3(d) {
  const w = doorWall3(d), s = d.side, far = w + s * 12, y = d.y;
  air3(d.x - 7, y, Math.min(w + s, far), d.x + 6, y + 13, Math.max(w + s, far));
  air3(d.x - 5, y, w, d.x + 4, y + 12, w);
  air3(d.x + 7, y, Math.min(w + s * 6, far), d.x + 24, y + 13, Math.max(w + s * 6, far));      // the passage round the corner, where they wait
  fill3(d.x - 5, y, w, d.x + 4, y + 12, w, (x, Y) => (Y - y) % 4 === 3 || x === d.x - 5 || x === d.x + 4 ? DARK : METAL);
  for (const x of [d.x - 6, d.x + 5]) fill3(x, y, w - s, x, y + 13, w - s, DARK);
  fill3(d.x - 6, y + 13, w - s, d.x + 5, y + 14, w - s, (x, Y) => Y === y + 14 ? (Math.abs(x - d.x + .5) < 2 ? REDP : EMPTY) : DARK);
}
function openDoor3(d) { const w = doorWall3(d); for (let y = d.y; y <= d.y + 12; y++) for (let x = d.x - 5; x <= d.x + 4; x++) { const i = at(x, y, w); if (typeAt(i) !== EMPTY && typeAt(i) !== WALL) put(i, EMPTY); } }
// A weak point in the roof: a hole with a glass pane over it, and the desert on the pane. The pane rests on a ledge all round.
function leak3(l) {
  const r = l.r, top = B3.sand - 1;
  air3(l.x - r, B3.roof - 2, l.z - r, l.x + r, top - 2, l.z + r);      // from under any beam up to the pane
  air3(l.x - r - 1, top - 1, l.z - r - 1, l.x + r + 1, top, l.z + r + 1);
  fill3(l.x - r - 1, top - 1, l.z - r - 1, l.x + r + 1, top, l.z + r + 1, (x, y, z) => (x - l.x) % 4 === 0 || (z - l.z) % 4 === 0 ? DARK : GLASS);
  lever3(...l.lever);
}
function openLeak3(l) {
  const r = l.r + 1, top = B3.sand - 1;
  for (let y = top - 1; y <= top; y++) for (let z = l.z - r; z <= l.z + r; z++) for (let x = l.x - r; x <= l.x + r; x++) { const i = at(x, y, z), t = typeAt(i); if (t === GLASS || t === DARK) put(i, EMPTY); }
}
// Stairs of bedrock, one cube up for one along. They start level with y0 at x0 and go down (dir -1) or up (dir 1) eastwards for n steps.
function stairs3(x0, y0, z0, z1, n, dir, base) {
  for (let k = 0; k < n; k++) {
    const top = y0 + dir * k;                                  // the first cube of air over this step
    if (top - 1 >= base) rock3(x0 + k, base, z0, x0 + k, top - 1, z1);
  }
}

// ---- The base ----
function base3() {
  // Everything under the sand is rock until a room is cut out of it.
  for (let y = 1; y < B3.sand; y++) { cell.fill(WALL, at(0, y, 0), at(0, y + 1, 0)); }
  count[WALL] += (MAPW - 2) * (MAPD - 2) * (B3.sand - 1); count[EMPTY] -= (MAPW - 2) * (MAPD - 2) * (B3.sand - 1);
  for (const k in R3) room3(R3[k]);
  beams3();
  for (const w of WAYS3) air3(...w);
  const S3 = R3.shaft, D3 = R3.deep;

  // The terrace along the north wall of the Great Court.
  rock3(TERRACE3.x0, B3.up, TERRACE3.z0, TERRACE3.x1, TERRACE3.top - 1, TERRACE3.z1);

  buildLift3();

  // The Sanctum: a gallery all round it at the height of the upper deck, and stairs up to it along the north side.
  const g = GALLERY3, rise = B3.up - B3.low;
  rock3(D3.x0, B3.mid, D3.z0, D3.x1, B3.up - 1, D3.z0 + g - 1); rock3(D3.x0, B3.mid, D3.z1 - g + 1, D3.x1, B3.up - 1, D3.z1);
  rock3(D3.x0, B3.mid, D3.z0, D3.x0 + g - 1, B3.up - 1, D3.z1); rock3(D3.x1 - g + 1, B3.mid, D3.z0, D3.x1, B3.up - 1, D3.z1);
  for (let z = D3.z0 + 40; z < D3.z1; z += 60) for (const x of [D3.x0 + g - 4, D3.x1 - g + 1]) rock3(x, B3.low, z, x + 3, B3.mid - 1, z + 3);      // posts under its edge
  stairs3(STAIRS3B.x0, B3.low, STAIRS3B.z0, STAIRS3B.z1, rise + 1, 1, B3.low);
  rock3(STAIRS3B.x0 + rise + 1, B3.mid, STAIRS3B.z0, STAIRS3B.x0 + rise + 12, B3.up - 1, STAIRS3B.z1);      // a landing at their head, level with the gallery

  // The silo: a square tower from the floor to the roof, with a door at its foot.
  const s = SILO3, w = s.wall, top = B3.sand - 1;
  rock3(s.x0 - w, B3.low, s.z0 - w, s.x1 + w, B3.roof - 1, s.z1 + w);
  air3(s.x0, B3.low, s.z0, s.x1, top - 2, s.z1);
  air3(s.x0 - w, B3.low, s.door[0], s.x0 - 1, s.door[2], s.door[1]);
  rock3(s.x0, B3.roof - 2, s.z0, s.x1, top, s.z1);                                         // its roof is shut for good: the way out is the Stair of the Sun
  stair3();
  strong3();

  // The plug: the passage east out of the Cistern, full of sand that has slid out into the rooms at both ends.
  const p = R3.plug;
  for (let y = p.y0; y <= p.y1; y++) {
    const out = p.y1 - y;                                      // how far the foot of the heap reaches at this height
    for (let z = p.z0 - out; z <= p.z1 + out; z++) for (let x = p.x0 - out; x <= p.x1 + out; x++) {
      const i = at(x, y, z);
      if ((cell[i] & 255) === EMPTY) put(i, SAND);
    }
  }

  // The oculus over the Hall of the Sun: a hole in the roof with a glass box standing over it, up through the sand into the
  // daylight. The raiders have put a field round the box: it stands until every relay is broken.
  const k = SKY3;
  air3(k.x0, B3.roof - 2, k.z0, k.x1, top, k.z1);
  fill3(k.x0 - 2, B3.sand, k.z0 - 2, k.x1 + 2, k.top, k.z1 + 2, (x, y, z) => {
    const edge = x < k.x0 || x > k.x1 || z < k.z0 || z > k.z1, lid = y >= k.top - 1;
    if (!edge && !lid) return EMPTY;
    const ax = x - k.x0 + 2, az = z - k.z0 + 2, post = (v, n) => v % 8 === 0 || v === n, px = post(ax, k.x1 - k.x0 + 4), pz = post(az, k.z1 - k.z0 + 4);
    if (lid) return px || pz ? DARK : GLASS;
    const onX = x < k.x0 || x > k.x1, onZ = z < k.z0 || z > k.z1;
    return (onX && onZ) || (onX && pz) || (onZ && px) || y % 8 === 0 ? DARK : GLASS;      // panes of glass in a dark frame
  });
  // A collar of rock round the box under the sand: only the sand that lies above its top can follow the glass in, which is
  // enough for a heap to land on and not enough to choke the hall.
  for (let z = k.z0 - 4; z <= k.z1 + 4; z++) for (let x = k.x0 - 4; x <= k.x1 + 4; x++) if (x < k.x0 - 2 || x > k.x1 + 2 || z < k.z0 - 2 || z > k.z1 + 2) rock3(x, B3.sand, z, x, B3.dune - SKY3.deep - 1, z);
  oculus3.length = 0;
  for (let y = B3.dune - 7; y <= k.top + 3; y++) for (let z = k.z0 - 5; z <= k.z1 + 5; z++) for (let x = k.x0 - 5; x <= k.x1 + 5; x++) {
    if (y < k.top + 3 && x > k.x0 - 5 && x < k.x1 + 5 && z > k.z0 - 5 && z < k.z1 + 5) continue;
    const i = at(x, y, z); put(i, FIELD); oculus3.push(i);
  }

  for (const l of LEAKS3) leak3(l);
  for (const d of DOORS3) door3(d);
  for (const l of LANTERNS3) lantern3(...l);
  RELAYS3.forEach((r, n) => relay3(...r, n));

  // The mining laser: a block of machinery on the Cistern's floor with its barrel toward the plug, and the lever that starts it.
  const [gx, gy, gz] = TUBE3.gun;
  fill3(gx - 4, gy, gz - 4, gx + 3, gy + 3, gz + 3, (x, y, z) => (x + z) % 4 === 0 ? DARK : METAL);
  fill3(gx - 2, gy + 4, gz - 2, gx + 1, gy + 8, gz + 1, () => DARK);
  fill3(gx + 2, gy + 5, gz - 1, gx + 9, gy + 7, gz, (x, y, z) => x % 3 === 0 ? METAL : DARK);
  fill3(gx + 10, gy + 5, gz - 1, gx + 11, gy + 7, gz, () => GLASS);
  fill3(gx - 3, gy + 4, gz - 4, gx - 3, gy + 9, gz - 4, DARK); fill3(gx - 3, gy + 4, gz + 3, gx - 3, gy + 9, gz + 3, DARK); fill3(gx - 3, gy + 10, gz - 4, gx - 3, gy + 10, gz + 3, DARK);      // the empty frame the core hangs in
  lever3(...LEVEL3.laser);
  // The salvage vault: what the raiders have stripped from ships, in crates and heaps, and the Meridian's drive coil on a stand.
  const V3 = R3.vault, [cx, cy, cz] = LEVEL3.coil;
  for (const [x, z, w, d, h] of [[28, 100, 8, 6, 6], [40, 98, 6, 6, 4], [56, 102, 10, 5, 7], [70, 99, 5, 8, 5], [27, 148, 9, 7, 5], [44, 151, 6, 6, 8], [60, 147, 8, 8, 4], [72, 150, 5, 5, 6], [26, 118, 5, 5, 3], [26, 136, 5, 5, 4]].map(q => [q[0], q[1] + cz - 128, q[2], q[3], q[4]]))
    fill3(x, V3.y0, z, x + w - 1, V3.y0 + h - 1, z + d - 1, (a, y, b) => a === x || a === x + w - 1 || b === z || b === z + d - 1 || y === V3.y0 + h - 1 ? ((a + b + y) % 4 === 0 ? DARK : METAL) : PLASTIC);
  fill3(cx - 2, cy, cz - 2, cx + 1, cy + 1, cz + 1, (x, y, z) => y === cy + 1 ? DARK : METAL);
  fill3(cx - 1, cy + 2, cz - 1, cx, cy + 6, cz, (x, y) => (y - cy) % 2 ? DARK : CORE);
  // The heart of the snare stands in the silo: a column of lit core in a glass case, on a plinth.
  const [hx, hy, hz] = HEART3;
  fill3(hx, hy, hz, hx + 5, hy + 3, hz + 5, (x, y, z) => y === hy + 3 ? DARK : METAL);
  fill3(hx, hy + 4, hz, hx + 5, hy + 13, hz + 5, (x, y, z) => x > hx && x < hx + 5 && z > hz && z < hz + 5 && y < hy + 12 ? CORE : y === hy + 13 ? DARK : GLASS);
  lever3(...LEVEL3.control);
  // A field shuts the silo's door until the control room lets it go.
  for (let y = B3.low; y <= s.door[2]; y++) for (let z = s.door[0]; z <= s.door[1]; z++) for (let x = s.x0 - 3; x <= s.x0 - 2; x++) { const i = at(x, y, z); put(i, FIELD); shield3.push(i); }

  // What the centuries have done: old masonry with the desert behind it, doorways the builders walled up, and the sand that
  // has already found its way in.
  for (const q of SANDWALLS3) sandwall3(q);
  // Where the roof cracked long ago: the crack, full of sand from the dunes, and the heap under it up to the roof.
  for (const [x, z] of FALLS3) { air3(x, B3.roof, z, x + 1, top, z + 1); fill3(x, B3.roof, z, x + 1, top, z + 1, SAND); }
  // The shrine's trap: a hatch like any other in the roof, with no lever. And the idol on its stand.
  { const t = IDOL3.trap, r = t.r; air3(t.x - r, B3.roof - 2, t.z - r, t.x + r, top - 2, t.z + r); air3(t.x - r - 1, top - 1, t.z - r - 1, t.x + r + 1, top, t.z + r + 1);
    fill3(t.x - r - 1, top - 1, t.z - r - 1, t.x + r + 1, top, t.z + r + 1, (x, y, z) => (x - t.x) % 4 === 0 || (z - t.z) % 4 === 0 ? DARK : STONE); }
  for (const [x0, y0, z0, x1, y1, z1] of BLOCKED3) { air3(x0, y0, z0, x1, y1, z1); if (x1 - x0 < z1 - z0) fill3(x0 + 1, y0, z0, x1 - 1, y1, z1, STONE); else fill3(x0, y0, z0 + 1, x1, y1, z1 - 1, STONE); }
}
// What the builders put up to hold the roof: beams of rock across every room of the temple, and a pilaster against the wall
// under each end of a beam, except where a doorway, old masonry or a guard room is in that stretch of wall.
function beams3() {
  const T = TERRACE3;
  for (const k of ['sun', 'kings', 'court', 'cells', 'foot', 'crypt', 'cistern', 'stores']) {
    const r = R3[k], xs = [];
    if (k === 'sun') xs.push(...new Set(PILLARS3.map(q => q[0] + 1))); else for (let x = r.x0 + 10; x + 2 <= r.x1 - 6; x += 24) xs.push(x);
    for (const x of xs) {
      const z0 = k === 'court' && x + 2 >= T.x0 && x <= T.x1 ? T.z1 + 1 : r.z0;      // nobody could stand upright on the terrace under one
      rock3(x, r.y1 - 1, z0, x + 2, r.y1, r.z1);
      for (const [z, side] of [[r.z0, -1], [r.z1, 1]]) {
        const busy = WAYS3.concat(BLOCKED3).some(w => w[1] === r.y0 && x + 7 >= w[0] && x - 5 <= w[3] && z + side * 5 >= w[2] - 1 && z + side * 5 <= w[5] + 1 || (w[1] === r.y0 && x + 7 >= w[0] && x - 5 <= w[3] && Math.abs((side < 0 ? w[5] : w[2]) - z) < 4))
          || SANDWALLS3.some(q => q.along === 'x' && q.at === z && x + 5 >= q.from && x - 3 <= q.to) || DOORS3.some(d => Math.abs(d.wall - z) < 3 && Math.abs(d.x - x) < 14);
        if (!busy && z0 === r.z0 || !busy && side > 0) rock3(x - 1, r.y0, Math.min(z, z - side), x + 3, r.y1, Math.max(z, z - side));
      }
    }
  }
}
// Old masonry in an outer wall, one block thick, with a pocket of sand behind it that reaches up through the roof to the dunes.
// It is cracked already: a block or two is out of it, and a little sand has run in through the gaps.
function sandwall3(q) {
  const lowest = q.decks.includes('low') ? B3.low : B3.up, s = q.side;
  const box = (a0, a1, b0, b1, y0, y1, f) => { const lo = Math.min(b0, b1), hi = Math.max(b0, b1); if (q.along === 'x') f(a0, y0, lo, a1, y1, hi); else f(lo, y0, a0, hi, y1, a1); };
  box(q.from, q.to, q.at + s * 2, q.at + s * 12, lowest, B3.roof - 1, air3);
  box(q.from, q.to, q.at + s * 2, q.at + s * 12, lowest, B3.roof - 1, (...b) => fill3(...b, SAND));
  box(q.from + 2, q.to - 2, q.at + s * 5, q.at + s * 10, B3.roof, B3.sand - 1, air3);
  box(q.from + 2, q.to - 2, q.at + s * 5, q.at + s * 10, B3.roof, B3.sand - 1, (...b) => fill3(...b, SAND));
  for (const deck of q.decks) {
    const y0 = deck === 'low' ? B3.low : B3.up, y1 = deck === 'low' ? B3.mid - 1 : B3.roof - 1;
    box(q.from, q.to, q.at + s, q.at + s, y0, y1, air3);
    box(q.from, q.to, q.at + s, q.at + s, y0, y1, (...b) => fill3(...b, (x, y, z) => {
      const a = q.along === 'x' ? x : z, k = a - q.from;
      return (k === 6 && y >= y0 + 3 && y <= y0 + 4) || (k === 16 && y === y0 + 8) || (k === 17 && y === y0 + 9) ? SAND : STONE;      // the gaps, with sand in them
    }));
  }
}
// A heap of sand that was there already: as steep as sand lies, on the floor at y.
function drift3(x, z, y, h) {
  for (let dz = -h; dz <= h; dz++) for (let dx = -h; dx <= h; dx++) {
    const top = y + Math.round(h - Math.hypot(dx, dz));
    for (let Y = y; Y < top; Y++) { const i = at(x + dx, Y, z + dz); if ((cell[i] & 255) === EMPTY) put(i, SAND); }
  }
}
// A field relay: a short mast on a foot of rock, with a lit head in a glass case. It stands in a blockhouse of rock with one
// doorway (RELAY_DOORS3 says in which side), so that it has to be gone in for.
const RELAY_GLASS3 = 152, RELAY_UP3 = RELAY_HIGH3 - 7;       // how many cubes of glass its case has, and how high the case starts
function relay3(x, y, z, n) {
  const h = HOUSE3.half, w = HOUSE3.wall, top = y + HOUSE3.high, side = RELAY_DOORS3[n];
  rock3(x - h - w + 1, B3.sand, z - h - w + 1, x + h + w, top + w - 1, z + h + w);
  air3(x - h + 1, y, z - h + 1, x + h, top - 1, z + h);
  for (let k = 0; k < w + 6; k++) {                            // the doorway, six wide and ten high, and a step or two of open ground before it
    const d = h + k + 1;
    if (side === 'n') air3(x - 2, y, z - d + 1, x + 3, y + 9, z - d + 1); else if (side === 's') air3(x - 2, y, z + d, x + 3, y + 9, z + d);
    else if (side === 'e') air3(x + d, y, z - 2, x + d, y + 9, z + 3); else air3(x - d + 1, y, z - 2, x - d + 1, y + 9, z + 3);
  }
  for (const [a, c] of [[x - h + 1, z - h + 1], [x + h, z - h + 1], [x - h + 1, z + h], [x + h, z + h]]) rock3(a, y, c, a, top - 1, c);      // a pilaster in each corner
  // A blast wall stands inside the doorway, so that nothing can be seen of the relay from outside: the way in is round either end.
  if (side === 'n') rock3(x - 5, y, z - 7, x + 6, top - 1, z - 6); else if (side === 's') rock3(x - 5, y, z + 7, x + 6, top - 1, z + 8);
  else if (side === 'e') rock3(x + 7, y, z - 5, x + 8, top - 1, z + 6); else rock3(x - 7, y, z - 5, x - 6, top - 1, z + 6);
  // The raiders have plated it: bands of dark metal let into the rock, which say that this rock does not break.
  const o0 = x - h - w + 1, o1 = x + h + w, p0 = z - h - w + 1, p1 = z + h + w;
  for (let b = y; b <= top + w - 1; b++) for (let c = p0; c <= p1; c++) for (let a = o0; a <= o1; a++) {
    if (a !== o0 && a !== o1 && c !== p0 && c !== p1) continue;
    const i = at(a, b, c), edge = (a === o0 || a === o1) && (c === p0 || c === p1);
    if (typeAt(i) === WALL && typeAt(i - (1 << YS)) === WALL && (edge || b === y + 3 || b === top + w - 2)) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; put(i, DARK); }
  }
  rock3(x - 2, B3.sand, z - 2, x + 3, y - 1, z + 3);
  fill3(x, y, z, x + 1, y + RELAY_UP3 - 1, z + 1, (a, b) => (b - y) % 4 === 3 ? DARK : METAL);
  fill3(x - 2, y + RELAY_UP3, z - 2, x + 3, y + RELAY_UP3 + 5, z + 3, (a, b, c) => a >= x - 1 && a <= x + 2 && c >= z - 1 && c <= z + 2 && b > y + RELAY_UP3 && b < y + RELAY_UP3 + 5 ? CORE : GLASS);
  fill3(x - 2, y + RELAY_UP3 + 6, z - 2, x + 3, y + RELAY_UP3 + 6, z + 3, DARK);
}
function relayLeft3([x, y, z]) {
  let n = 0;
  for (let b = y + RELAY_UP3; b <= y + RELAY_UP3 + 5; b++) for (let c = z - 2; c <= z + 3; c++) for (let i = at(x - 2, b, c), e = i + 5; i <= e; i++) if ((cell[i] & 255) === GLASS) n++;
  return n / RELAY_GLASS3;
}
// ---- The Stair of the Sun ----
// A hall off the south side of the Sanctum's gallery. The great door in its roof holds the dunes up; opened, the sand lies in
// the hall as a ramp, from the floor up to the roof. Part way up it a doorway in the west wall leads to what is left of the
// stair: a passage, and then steps west inside the rock, up through the sand in a stair house to a door on the dunes.
const houseTop3 = x => Math.min(EXIT3.top + 14, EXIT3.way[2] + Math.max(0, EXIT3.x0 - x) + 19);
function stair3() {
  const E = EXIT3, R = R3.stair, [dx0, dx1, dz0, dz1] = E.door, [wz0, wz1, wy] = E.way, top = B3.sand - 1;
  air3(dx0, B3.roof, dz0, dx1, top - 2, dz1);                                             // the hole, and the door lying on a ledge round it
  air3(dx0 - 1, top - 1, dz0 - 1, dx1 + 1, top, dz1 + 1);
  fill3(dx0 - 1, top - 1, dz0 - 1, dx1 + 1, top, dz1 + 1, (x, y, z) => x % 6 === 0 || z % 6 === 0 ? DARK : METAL);
  for (let k = 0; k < 6; k++) rock3(R.x0, R.y0, R.z0 + 6 + k * 3, R.x1, R.y0 + (k % 2 ? 0 : 1) - (k > 3 ? 1 : 0), R.z0 + 7 + k * 3);      // the stumps of the fallen flight
  air3(E.x0 + 1, wy, wz0, R.x0 - 1, R.y1, wz1);                                           // the passage from the doorway
  for (let x = E.x0 - E.steps - 12; x <= E.x0; x++) rock3(x, B3.sand, wz0 - 2, x, houseTop3(x), wz1 + 2);      // the stair house, solid for now
  for (let k = 0; k <= E.steps; k++) {
    const x = E.x0 - k, y = wy + k;                              // y: the first cube of air over this step
    air3(x, y, wz0, x, Math.min(y + 15, E.top + 12), wz1);
  }
  air3(E.x0 - E.steps - 10, E.top, wz0, E.x0 - E.steps - 1, E.top + 12, wz1);             // the room behind the door on the dunes
  lever3(...E.lever);
}
// The great door goes, and the stair house's door with it.
function openExit3() {
  const [dx0, dx1, dz0, dz1] = EXIT3.door, top = B3.sand - 1;
  for (let y = top - 1; y <= top; y++) for (let z = dz0 - 1; z <= dz1 + 1; z++) for (let x = dx0 - 1; x <= dx1 + 1; x++) { const i = at(x, y, z), t = typeAt(i); if (t === METAL || t === DARK) put(i, EMPTY); }
  for (let y = EXIT3.top; y < EXIT3.top + 12; y++) for (let x = EXIT3.out[0]; x <= EXIT3.out[1]; x++) { emptyLive3(at(x, y, EXIT3.way[1] + 1)); emptyLive3(at(x, y, EXIT3.way[1] + 2)); }
  solidsChanged = true;
}
// ---- The strongroom ----
// A room in the rock off the Weighing Hall, where the raiders lock up their power cores. Its door is a metal shutter with a
// field behind it: the field goes when the quartermaster's key is used. The cores stand on a rack: lit columns, like a lantern's.
const strongField3 = [];
function strong3() {
  const R = R3.strong, S = STRONG3, [z0, z1] = S.door, y = R.y0, [cx, cy, cz] = S.core;
  air3(S.x - 1, y, z0, S.x, y + 12, z1);
  strongField3.length = 0;
  for (let Y = y; Y <= y + 12; Y++) for (let z = z0; z <= z1; z++) { put(at(S.x, Y, z), (Y - y) % 4 === 3 || z === z0 || z === z1 ? DARK : METAL); const i = at(S.x - 1, Y, z); put(i, FIELD); strongField3.push(i); }
  for (const z of [z0 - 1, z1 + 1]) fill3(S.x + 1, y, z, S.x + 1, y + 13, z, DARK);                                                                // its frame, and a red lamp over it
  fill3(S.x + 1, y + 13, z0 - 1, S.x + 1, y + 14, z1 + 1, (x, Y, z) => Y === y + 14 ? (Math.abs(z - (z0 + z1) / 2) < 2 ? REDP : EMPTY) : DARK);
  fill3(cx - 2, cy, cz - 5, cx + 3, cy + 1, cz + 6, (x, Y) => Y === cy + 1 ? DARK : METAL);                                                        // the rack
  for (const c of [cz - 4, cz, cz + 4]) fill3(cx, cy + 2, c, cx + 1, cy + 7, c + 1, (x, Y) => Y === cy + 7 ? DARK : CORE);
  for (const [x, z, w, d, h] of [[R.x0 + 1, R.z0 + 1, 6, 5, 5], [R.x0 + 1, R.z1 - 6, 5, 6, 4], [R.x1 - 7, R.z0 + 1, 6, 4, 6]])
    fill3(x, y, z, x + w - 1, y + h - 1, z + d - 1, (a, Y, b) => a === x || a === x + w - 1 || b === z || b === z + d - 1 || Y === y + h - 1 ? ((a + b + Y) % 4 === 0 ? DARK : METAL) : PLASTIC);
}
const oculus3 = [];                                           // every cube of the field round the oculus

// ---- On the sand ----
// ---- The Meridian ----
// Her bow as level two built it: the bridge, from the cross wall behind it to the front window. There the shell was the ship's
// frame; here it is hull plate standing on a shelf of rock, so that it looks like a ship and not like the base. Ribs every 16,
// glass between them, the deck plating, the helm on its dais, the stations, the captain's chair and the lights are all where they
// were. Two things are new: a breach in her north side, and a hole in the front window where the desert has come in.
function ship3() {
  const S = SHIP3, FL = S.floor, RF = S.roof, zc = S.zc;
  const plate = (x, y, z) => (x - S.dx) % 8 === 0 || (z - S.dz) % 8 === 0 ? DARK : METAL;
  const skin = (x, y, z) => ((x - S.dx) & 7) === 0 || ((y - S.dy) & 7) === 0 ? DARK : HULL;
  for (let x = S.x0; x < S.x1; x++) {
    const hw = shipHalf3(x), zA = zc - hw, zB = zc + hw - 1, rib = (x - S.dx) % 16 < 2;
    for (let z = zA; z <= zB; z++) {
      const side = z < zA + 2 || z > zB - 2, inner = !side && x < S.x1 - 2;
      rock3(x, B3.sand, z, x, inner ? FL - 5 : FL - 1, z);                  // the shelf: it comes right up under the walls
      if (inner) fill3(x, FL - 4, z, x, FL - 1, z, plate);
      fill3(x, RF, z, x, RF + 1, z, skin);
      if (side) fill3(x, FL, z, x, RF - 1, z, (X, y) => rib || y < FL + 4 || y > RF - 5 ? skin(X, y, z) : GLASS);
    }
  }
  // The front window, with the hole in it.
  const hb = shipHalf3(S.x1 - 1);
  fill3(S.x1 - 2, FL, zc - hb, S.x1 - 1, RF - 1, zc + hb - 1, (x, y, z) => {
    if (y < FL + 2 || y > RF - 3 || z < zc - hb + 2 || z >= zc + hb - 2) return skin(x, y, z);
    const edge = Math.min(z - S.gap[0], S.gap[1] - z);
    return edge >= 0 && y < FL + 9 + Math.min(4, edge) + Math.round(hash3(z, y, 9) * 2) ? EMPTY : GLASS;
  });
  // The cross wall behind the bridge. Its door is shut for good: the rest of her is under the cliff.
  fill3(S.x0, FL, zc - 46, S.x0 + 3, RF - 1, zc + 45, (x, y, z) => {
    const door = z >= zc - 5 && z <= zc + 4 && y <= FL + 13;
    return door ? (x === S.x0 + 3 ? (y === FL + 7 ? REDP : (z - zc + 5) % 5 === 0 ? METAL : DARK) : METAL) : (z - S.dz) % 8 === 0 || y === FL + 15 || (door || (z >= zc - 6 && z <= zc + 5 && y <= FL + 14)) ? DARK : METAL;
  });
  // The breach in her north side, with a dark frame round it.
  for (let x = S.door[0] - 1; x <= S.door[1] + 1; x++) {
    const zA = zc - shipHalf3(x), frame = x < S.door[0] || x > S.door[1];
    fill3(x, FL, zA, x, FL + 13, zA + 1, (X, y) => frame || y === FL + 13 ? DARK : EMPTY);
  }
  // The bridge. The helm stands on a dais in the bow, under the front window.
  const X = x => x + S.dx, Z = z => z + S.dz;
  fill3(X(960), FL, Z(114), X(992), FL + 2, Z(142), plate);
  for (let i = 0; i < 3; i++) fill3(X(954) + i * 2, FL, Z(114), X(955) + i * 2, FL + i, Z(142), plate);
  fill3(X(979), FL + 3, Z(124), X(981), FL + 7, Z(132), (x, y, z) => y === FL + 7 ? CORE : y === FL + 6 && (z - S.dz) % 2 === 0 ? REDP : DARK);
  // Rows of stations facing the bow, two barriers, and the captain's chair.
  for (const [x, z] of [[896, 100], [896, 150], [936, 110], [936, 142]]) fill3(X(x), FL, Z(z), X(x) + 9, FL + 4, Z(z) + 3, (a, y, b) => y === FL + 4 && b > Z(z) && b < Z(z) + 3 && (a - X(x)) % 3 !== 0 ? CORE : y === FL + 4 ? PLASTIC : DARK);
  for (const [x, z] of [[900, 122], [926, 136]]) fill3(X(x), FL, Z(z), X(x) + 2, FL + 4, Z(z) + 10, (a, y) => y === FL || a === X(x) + 1 ? (y === FL + 4 ? DARK : METAL) : EMPTY);
  fill3(X(966), FL + 3, Z(126), X(969), FL + 8, Z(130), (x, y) => y < FL + 5 ? DARK : x === X(966) ? PLASTIC : EMPTY);
  for (const [x, z] of [[884, 108], [884, 146], [920, 126], [950, 104], [950, 150]]) {
    fill3(X(x) - 1, FL, Z(z) - 1, X(x) + 3, FL, Z(z) + 3, DARK); fill3(X(x), FL + 1, Z(z), X(x) + 2, FL + 10, Z(z) + 2, CORE); fill3(X(x), FL + 11, Z(z), X(x) + 2, FL + 11, Z(z) + 2, DARK);
  }
}

// ---- The cliffs ----
// The dunes lie in a basin of rock: a cliff runs round the edge of the map, too high to jump and with no ledge to climb by. Sand
// is always for walking on, so the edge of the world is rock. How far inside the cliff x, z lies: nothing or less is open sand.
function cliffIn3(x, z) {
  const e = Math.min(x - 1, MAPW - 2 - x, z - 1, MAPD - 2 - z);
  if (e > 36) return 0;
  return 22 + 6 * Math.sin(x * .037 + z * .029) + 3.5 * Math.sin(x * .11 - z * .09 + 2) + 2 * hash3(x >> 1, z >> 1, 77) - e;
}
function cliffs3() {
  for (let z = 1; z < MAPD - 1; z++) for (let x = 1; x < MAPW - 1; x++) {
    const d = cliffIn3(x, z);
    if (d <= 0 || inShip3(x, z)) continue;
    rock3(x, B3.sand, z, x, d < 3 ? 92 : d < 6 ? 100 : d < 10 ? 108 : 113 + (hash3(x >> 2, z >> 2, 5) > .5 ? 3 : 0), z);
  }
}
// Rock that stands out of the basin: flat-topped mesas with sheer sides, the temple's gate and the tops of its columns.
function rocks3() {
  for (const [mx, mz, rx, rz, top] of MESAS3) for (let z = mz - rz - 3; z <= mz + rz + 3; z++) for (let x = mx - rx - 3; x <= mx + rx + 3; x++) {
    const e = Math.max(Math.abs(x - mx) / rx, Math.abs(z - mz) / rz) * .75 + Math.hypot((x - mx) / rx, (z - mz) / rz) * .25;
    if (e + hash3(x >> 1, z >> 1, 31) * .1 + .05 * Math.sin(x * .4 + z * .3) < 1) rock3(x, B3.sand, z, x, top - 1 - (e > .8 && hash3(x >> 2, z >> 2, 32) > .6 ? 2 : 0), z);
  }
  const G = GATE3;
  for (const x of [G.x - 22, G.x + 8]) { rock3(x, B3.sand, G.z, x + 13, G.top - 5, G.z + 9); rock3(x + 2, G.top - 4, G.z + 2, x + 11, G.top - 1, G.z + 7); }
  rock3(G.x - 8, B3.dune + 14, G.z + 2, G.x + 7, B3.dune + 19, G.z + 7);
  for (const z of [400, 364, 328, 292, 220, 184]) for (const x of [G.x - 16, G.x + 12]) rock3(x, B3.sand, z, x + 4, B3.dune + 3 + Math.floor(hash3(x, z, 41) * 11), z + 4);
  const k = SKY3;                                              // four needles round the oculus
  for (const [x, z] of [[k.x0 - 16, k.z0 - 16], [k.x1 + 13, k.z0 - 16], [k.x0 - 16, k.z1 + 13], [k.x1 + 13, k.z1 + 13]]) { rock3(x, B3.sand, z, x + 3, B3.dune + 14, z + 3); rock3(x + 1, B3.dune + 15, z + 1, x + 2, B3.dune + 20, z + 2); }
}

function surface3() {
  ship3();
  cliffs3();
  rocks3();
  // The tower of the snare stands over the silo on four legs of rock, joined at the top.
  const s = SILO3, a = s.x0 - 12, b = s.x1 + 7, c = s.z0 - 12, d = s.z1 + 7, T = LEVEL3.tower[1];
  for (const [x, z] of [[a, c], [b, c], [a, d], [b, d]]) rock3(x, B3.sand, z, x + 5, T - 1, z + 5);
  rock3(a, T - 4, c, b + 5, T - 1, c + 5); rock3(a, T - 4, d, b + 5, T - 1, d + 5); rock3(a, T - 4, c, a + 5, T - 1, d + 5); rock3(b, T - 4, c, b + 5, T - 1, d + 5);
  // Sun shelters: the only shade wide enough to stand in. The sun is high, so a rock shades little more than its own foot.
  for (const [x, z] of SHADE3) {
    const r = SHADE3_HALF;
    for (const [px, pz] of [[x - r, z - r], [x + r - 2, z - r], [x - r, z + r - 2], [x + r - 2, z + r - 2]]) rock3(px, B3.sand, pz, px + 1, SHADE3_Y - 1, pz + 1);
    fill3(x - r, SHADE3_Y, z - r, x + r - 1, SHADE3_Y + 1, z + r - 1, (a, y, b) => (a - x + r) % 6 === 0 || (b - z + r) % 6 === 0 ? DARK : METAL);
  }
  // Hoodoos: thin rocks that stand out of the dunes.
  for (const [x, z, r, h] of HOODOOS3) {
    for (let y = B3.sand; y < B3.dune + h; y++) {
      const up = Math.max(0, y - B3.dune) / h, rr = r * (1 - up * up * .7) + 1.5 * Math.sin(y * .9);
      for (let dz = -r - 2; dz <= r + 2; dz++) for (let dx = -r - 2; dx <= r + 2; dx++) if (Math.hypot(dx, dz * 1.2) + hash3(x + dx, z + dz, y >> 2) * 1.5 < rr) rock3(x + dx, y, z + dz, x + dx, y, z + dz);
    }
  }
  // Arches: two legs and a stone across them. The sun is high, so the strip under the stone is shade.
  for (const [x, z, way, long, h] of ARCHES3) {
    const half = long >> 1, top = B3.dune + h;
    for (const e of [-half - 5, half + 1]) way === 'x' ? rock3(x + e, B3.sand, z - 3, x + e + 4, top + 4, z + 3) : rock3(x - 3, B3.sand, z + e, x + 3, top + 4, z + e + 4);
    way === 'x' ? rock3(x - half - 7, top, z - 4, x + half + 7, top + 4, z + 4) : rock3(x - 4, top, z - half - 7, x + 4, top + 4, z + half + 7);
    for (let k = -half - 7; k <= half + 7; k++) if (hash3(x + k, z, 91) > .6) way === 'x' ? rock3(x + k, top + 5, z - 3, x + k, top + 5, z + 3) : rock3(x - 3, top + 5, z + k, x + 3, top + 5, z + k);      // a ragged top
  }
}

// The bunker over the freight stairs: rock round the stairwell from where it comes through the roof, up to a flat top over
// the door at the west end. East of the door its roof goes down with the stairs, under the sand.
const bunkerEast3 = FREIGHT3.x0 - (B3.sand - 15 - B3.up) + 3;
const bunkerTop3 = x => Math.min(B3.up + FREIGHT3.steps + 14, B3.up + Math.max(0, FREIGHT3.x0 - x) + 18);

// ---- The lift ----
// The platform is bedrock, so it hangs where it is put. It is moved a cube at a time toward the height the sand in the hopper
// calls for. Whatever lies on it going up is pushed up with it; whatever it comes down on is gone.
const lift3 = { at: LIFT3.high, binOpen: false, chuteOpen: false, sand: 0 };
const wallLive3 = i => { const t = cell[i] & 255; if (t === WALL) return; if (t !== EMPTY) put(i, EMPTY); cell[i] = WALL; count[WALL]++; count[EMPTY]--; piece[i] = 0; wake(i); };
const emptyLive3 = i => { const t = cell[i] & 255; if (t === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; piece[i] = 0; wake(i); } else if (t !== EMPTY) put(i, EMPTY); };
function liftStep3(dir) {
  const l = LIFT3, top = lift3.at;                             // top: the first cube of air over the platform now
  for (let z = l.z0; z <= l.z1; z++) for (let x = l.x0; x <= l.x1; x++) {
    if (dir > 0) {
      const i = at(x, top, z);
      if ((cell[i] & 255) !== EMPTY && (cell[i] & 255) !== WALL) {     // something lies on it: move the whole column up one
        let y = top; while (y < B3.roof - 1 && (cell[at(x, y, z)] & 255) !== EMPTY && (cell[at(x, y, z)] & 255) !== WALL) y++;
        if ((cell[at(x, y, z)] & 255) === EMPTY) for (; y > top; y--) swap(at(x, y, z), at(x, y - 1, z));
      }
      wallLive3(i);
      if (top - 2 >= l.low) emptyLive3(at(x, top - 2, z));
    } else {
      emptyLive3(at(x, top - 1, z));
      if (top - 3 >= l.low) wallLive3(at(x, top - 3, z));
    }
  }
  lift3.at += dir;
  solidsChanged = true;
}
function binSand3() {
  const b = BIN3;
  let n = 0;
  for (let y = b.y0; y <= b.y1; y++) for (let z = b.z0; z <= b.z1; z++) for (let i = at(b.x0, y, z), e = at(b.x1, y, z); i <= e; i++) if ((cell[i] & 255) === SAND) n++;
  return n;
}
function setHatch3(open) {
  const [x0, x1, z0, z1] = BIN3.hatch;
  for (let y = BIN3.y0 - 2; y < BIN3.y0; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) (open ? emptyLive3 : wallLive3)(at(x, y, z));
  lift3.binOpen = open;
}
function setChute3(open) {
  const [cx, cz, r] = BIN3.chute;
  for (let y = B3.roof; y < B3.sand; y++) for (let z = Math.ceil(cz - r); z < cz + r; z++) for (let x = Math.ceil(cx - r); x < cx + r; x++) (open ? emptyLive3 : wallLive3)(at(x, y, z));
  lift3.chuteOpen = open;
}
function liftTick3() {
  if (tick % 4) return;
  lift3.sand = binSand3();
  // What lies on the hopper's floor round the hatch never runs out: a fifth of a load counts as empty.
  const fill = Math.max(0, Math.min(1, (lift3.sand / BIN3.full - .2) / .8));
  if (lift3.chuteOpen && fill >= 1) setChute3(false);            // full: the chute shuts by itself
  const want = LIFT3.low + Math.round((LIFT3.high - LIFT3.low) * fill);
  if (want > lift3.at) liftStep3(1); else if (want < lift3.at) liftStep3(-1);
}
function buildLift3() {
  const l = LIFT3, b = BIN3, S3 = R3.shaft;
  rock3(l.x0, l.high - 2, l.z0, l.x1, l.high - 1, l.z1);                                  // the platform, at the top
  // The hopper: a bin of rock on four legs, full of sand.
  rock3(b.x0 - 2, b.y0 - 2, b.z0 - 2, b.x1 + 2, b.y1, b.z1 + 2);
  air3(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1);
  for (const [x, z] of [[b.x0 - 2, b.z0 - 2], [b.x1 + 1, b.z0 - 2], [b.x0 - 2, b.z1 + 1], [b.x1 + 1, b.z1 + 1]]) rock3(x, B3.low, z, x + 1, b.y0 - 3, z + 1);
  for (let y = b.y0; y <= b.y1 - 2; y++) for (let z = b.z0; z <= b.z1; z++) for (let x = b.x0; x <= b.x1; x++) put(at(x, y, z), SAND);
  // A landing by the upper door, and the freight stairs from it: up the north wall of the shaft, on west into the rock, and
  // through the sand inside a bunker of rock to a door on the dunes.
  const f = FREIGHT3, top = B3.up + f.steps, xe = f.x0 - f.steps;      // top: the first cube of air at the head of the stairs, at xe
  rock3(l.x0 + 16, l.high - 4, S3.z0, S3.x1, l.high - 1, l.z0 - 1);
  for (let x = xe - 12; x <= bunkerEast3; x++) rock3(x, B3.sand, f.z0 - 2, x, bunkerTop3(x), f.z1 + 2);      // the bunker, solid for now
  for (let k = 0; k <= f.steps; k++) {
    const x = f.x0 - k, y = B3.up + k;                           // y: the first cube of air over this step
    if (x >= S3.x0) rock3(x, y - 3, f.z0, x, y - 1, f.z1); else rock3(x, y - 1, f.z0, x, y - 1, f.z1);
    air3(x, y, f.z0, x, Math.min(y + 15, top + 12), f.z1);      // room for a head that is a step or two behind its feet
  }
  air3(xe - 10, top, f.z0, xe - 1, top + 12, f.z1);                                          // the room behind the door
  rock3(xe - 10, B3.sand, f.z0, xe - 1, top - 1, f.z1);
  bunkerDoor3();
  for (const p of LIFTPOSTS3) lever3(...p);
  lift3.at = l.high; lift3.binOpen = false; lift3.chuteOpen = false;
}
// The bunker's door, in its south wall, made to be seen from across the dunes: a ribbed metal shutter in a dark frame with a
// lit strip up each side, a canopy over it, and a mast on the roof above with a lamp at its head. The shutter is only the face:
// the rock behind it goes with it when the door opens, and does not break before.
function bunkerDoor3() {
  const [x0, x1, z] = FREIGHT3.door, y0 = B3.up + FREIGHT3.steps, plate = (x, y, c, t) => { const i = at(x, y, c); if (typeAt(i) === WALL) { cell[i] = EMPTY; count[WALL]--; count[EMPTY]++; } put(i, t); };
  for (let y = y0; y <= y0 + 13; y++) for (let x = x0 - 2; x <= x1 + 2; x++) {
    const inDoor = x >= x0 && x <= x1 && y < y0 + 12;
    plate(x, y, z, inDoor ? ((y - y0) % 3 === 2 ? DARK : METAL) : (x === x0 - 1 || x === x1 + 1) && y >= y0 + 2 && y <= y0 + 10 ? CORE : DARK);
  }
  fill3(x0 - 2, y0 + 12, z + 1, x1 + 2, y0 + 13, z + 3, (x, y, c) => y === y0 + 12 && c === z + 3 && x % 2 === 0 ? REDP : DARK);      // the canopy
  const mx = (x0 + x1) >> 1, top = bunkerTop3(mx) + 1;
  fill3(mx, top, z - 2, mx + 1, top + 11, z - 1, (x, y) => (y - top) % 4 === 3 ? METAL : DARK);                                       // the mast
  fill3(mx - 1, top + 12, z - 3, mx + 2, top + 15, z, (x, y, c) => x > mx - 1 && x < mx + 2 && c > z - 3 && c < z && y < top + 15 ? CORE : y === top + 15 ? DARK : GLASS);
}
function openFreight3() { const [x0, x1, z] = FREIGHT3.door, y0 = B3.up + FREIGHT3.steps; for (let y = y0; y < y0 + 12; y++) for (let x = x0; x <= x1; x++) { emptyLive3(at(x, y, z)); emptyLive3(at(x, y, z - 1)); } }

// ---- The mining laser ----
// Its beam fuses the sand it meets into glass and burns out what is inside: a tube of glass through the plug. The glass is
// fused all at once in sand that has not moved yet, which is what keeps it whole; the bore then follows the beam's tip.
const tube3 = { on: false, t: 0, head: TUBE3.x0 - 1, glazed: false, done: false };
function tubeGlaze3() {
  const T = TUBE3;
  for (let x = T.x0; x <= T.x1; x++) for (let y = T.y0; y < T.y0 + T.high + 2; y++) for (let z = T.z0 - 2; z <= T.z1 + 2; z++) {
    const i = at(x, y, z);
    if ((y >= T.y0 + T.high || z < T.z0 || z > T.z1) && typeAt(i) === SAND) put(i, GLASS);
  }
}
function tubeClear3(x0, x1) {
  const T = TUBE3;
  for (let x = x0; x <= x1; x++) for (let y = T.y0; y < T.y0 + T.high; y++) for (let i = at(x, y, T.z0), e = at(x, y, T.z1); i <= e; i += MAPW) if ((cell[i] & 255) === SAND) put(i, EMPTY);
}
function tubeTick3() {
  if (!tube3.on || tube3.done) return;
  const T = TUBE3;
  if (!tube3.glazed) { tube3.glazed = true; tubeGlaze3(); }
  tube3.t++;
  tube3.head = Math.min(T.x1, T.x0 + Math.floor(tube3.t / T.per));
  if (tick % 4 === 0) tubeClear3(T.x0, tube3.head);
  if (tube3.t > (T.x1 - T.x0) * T.per + 120) tube3.done = true;      // through, and what slid in behind the tip is burnt out too
}
// ---- The heart of the snare, and the field over the silo's door ----
const shield3 = [];
function heartLeft3() {
  const [hx, hy, hz] = HEART3;
  let n = 0;
  for (let y = hy + 4; y <= hy + 13; y++) for (let z = hz; z <= hz + 5; z++) for (let i = at(hx, y, z), e = at(hx + 5, y, z); i <= e; i++) if ((cell[i] & 255) === GLASS) n++;
  return n / 196;
}

// ---- The skylight ----
// The glass box holds the desert back on all four sides. It is one sheet in a frame: once enough of it has been shot out, the
// rest goes too, and the sand comes in from every side at once.
const sky3 = { glass: 0, gone: false };
function skyGlass3() {
  const k = SKY3;
  let n = 0;
  for (let y = B3.sand; y <= k.top; y++) for (let z = k.z0 - 2; z <= k.z1 + 2; z++) for (let i = at(k.x0 - 2, y, z), e = at(k.x1 + 2, y, z); i <= e; i++) if ((cell[i] & 255) === GLASS) n++;
  return n;
}
function shatterSky3() {
  const k = SKY3, mx = (k.x0 + k.x1 + 1) / 2, mz = (k.z0 + k.z1 + 1) / 2;
  sky3.gone = true;
  for (let y = B3.sand; y <= k.top; y++) for (let z = k.z0 - 2; z <= k.z1 + 2; z++) for (let x = k.x0 - 2; x <= k.x1 + 2; x++) {
    const i = at(x, y, z), t = typeAt(i);
    if (t !== GLASS && t !== DARK) continue;
    if (rnd(i, 61) % 12 === 0) fling(i, t, (mx - x) * .02 + (rnd(i, 62) % 100 - 50) * .012, y > B3.dune ? .3 : -.1, (mz - z) * .02 + (rnd(i, 63) % 100 - 50) * .012); else put(i, EMPTY);      // most of it is gone at once: a few shards fall in, scattered
  }
}

// ---- What the page asks for ----
const opened3 = { leaks: [], silo: false, freight: false, shield: false, oculus: false, trap: false, strong: false };      // silo: the great door of the Stair of the Sun (it was the silo's hatch once)
function act3(m) {
  if (m.what === 'leak' && LEAKS3[m.n] && !opened3.leaks[m.n]) { opened3.leaks[m.n] = true; openLeak3(LEAKS3[m.n]); }
  if (m.what === 'exit' && !opened3.silo) { opened3.silo = true; openExit3(); }
  // The strongroom: the key drops the field and the shutter goes up. A core is taken from the rack. A core is hung in the laser.
  if (m.what === 'strong' && !opened3.strong) { opened3.strong = true; for (const i of strongField3) { if (typeAt(i) === FIELD) put(i, EMPTY); if (typeAt(i + 1) === METAL || typeAt(i + 1) === DARK) put(i + 1, EMPTY); } }
  if (m.what === 'core') { const [cx, cy, cz] = STRONG3.core; for (let y = cy + 2; y <= cy + 7; y++) for (let x = cx; x <= cx + 1; x++) for (let z = cz; z <= cz + 1; z++) if (typeAt(at(x, y, z)) !== EMPTY) put(at(x, y, z), EMPTY); }
  if (m.what === 'plug') { const [gx, gy, gz] = TUBE3.gun; fill3(gx - 3, gy + 4, gz - 2, gx - 3, gy + 9, gz + 1, (x, y, z) => typeAt(at(x, y, z)) === EMPTY ? CORE : typeAt(at(x, y, z))); }
  // The lift: down lets the sand out of the hopper, up shuts the hopper and opens the chute in the roof over it.
  if (m.what === 'lift') { if (m.up) { setHatch3(false); setChute3(true); } else { setChute3(false); setHatch3(true); } }
  if (m.what === 'freight' && !opened3.freight) { opened3.freight = true; openFreight3(); }
  if (m.what === 'laser' && !tube3.done) tube3.on = !!m.on;
  if (m.what === 'door' && DOORS3[m.n]) openDoor3(DOORS3[m.n]);
  if (m.what === 'trap' && !opened3.trap) { opened3.trap = true; const t = IDOL3.trap, r = t.r + 1; for (let y = B3.sand - 2; y < B3.sand; y++) for (let z = t.z - r; z <= t.z + r; z++) for (let x = t.x - r; x <= t.x + r; x++) { const i = at(x, y, z), u = typeAt(i); if (u !== EMPTY && u !== WALL) put(i, EMPTY); } }
  if (m.what === 'oculus' && !opened3.oculus) { opened3.oculus = true; for (const i of oculus3) if (typeAt(i) === FIELD) put(i, EMPTY); }
  if (m.what === 'shield' && !opened3.shield) { opened3.shield = true; for (const i of shield3) if (typeAt(i) === FIELD) put(i, EMPTY); }
}
function levelTick() {
  liftTick3();
  tubeTick3();
  if (!sky3.gone && tick % 6 === 0 && skyGlass3() < sky3.glass - 12) shatterSky3();      // a few panes out and the whole box goes
}
// What the page is told with every picture: which weak points are open, then the great door of the Stair of the Sun, whether the skylight has gone,
// how much of each lantern's glass is left (0 to 1), then the lift: its height, how full the hopper is (0 to 1), whether the
// hopper's hatch and the chute over it are open, and whether the bunker's door is. Then the mining laser: whether it runs, how
// far its tube has got (0 to 1), whether it is through. Then how much of the heart's glass is left, and whether the silo's field is down.
// Last, how much glass is left on each field relay, and whether the field round the oculus is down.
function marks() { return [LEAKS3.length, ...LEAKS3.map((l, n) => opened3.leaks[n] ? 1 : 0), opened3.silo ? 1 : 0, sky3.gone ? 1 : 0, LANTERNS3.length, ...LANTERNS3.map(lanternLeft3),
  lift3.at, Math.max(0, Math.min(1, (lift3.sand / BIN3.full - .2) / .8)), lift3.binOpen ? 1 : 0, lift3.chuteOpen ? 1 : 0, opened3.freight ? 1 : 0,
  tube3.on ? 1 : 0, Math.max(0, tube3.head - TUBE3.x0) / (TUBE3.x1 - TUBE3.x0), tube3.done ? 1 : 0, heartLeft3(), opened3.shield ? 1 : 0, ...RELAYS3.map(relayLeft3), opened3.oculus ? 1 : 0]; }

// ---- Drums and tanks (see "Drums and tanks" in sim.js) ----
// [what, x, z, the height of the floor there]: on clear flat ground close to where its monsters wait, off every
// door, marker and way through. They were found by a script that looked over the finished map; one that no longer has room is left out.
const VESSELS3 = [
  ['oil', 156, 87, 4], ['power', 152, 107, 28], ['cold', 129, 157, 77], ['power', 154, 159, 77], ['cold', 156, 159, 28], ['oil', 131, 174, 78],
  ['acid', 157, 181, 28], ['acid', 157, 217, 28], ['power', 124, 247, 79], ['oil', 135, 250, 28], ['cold', 155, 264, 28], ['oil', 158, 277, 79],
  ['oil', 123, 284, 78], ['oil', 159, 284, 28], ['cold', 133, 308, 79], ['cold', 150, 362, 79], ['oil', 143, 397, 77], ['power', 152, 399, 4],
  ['acid', 167, 119, 4], ['acid', 172, 121, 78], ['oil', 191, 128, 80], ['power', 170, 130, 28], ['power', 193, 145, 79], ['acid', 163, 200, 28],
  ['power', 190, 209, 4], ['oil', 166, 223, 4], ['cold', 185, 234, 78], ['oil', 176, 239, 28], ['power', 176, 267, 28], ['oil', 179, 276, 4],
  ['acid', 185, 291, 28], ['power', 165, 308, 80], ['oil', 191, 342, 28], ['oil', 193, 358, 75], ['cold', 192, 370, 28], ['acid', 189, 375, 75],
  ['power', 169, 376, 77], ['oil', 165, 387, 28], ['cold', 195, 394, 4], ['oil', 196, 403, 79], ['oil', 185, 410, 4], ['acid', 236, 98, 76],
  ['cold', 200, 100, 4], ['power', 216, 111, 78], ['acid', 210, 111, 28], ['oil', 238, 138, 28], ['oil', 205, 157, 28], ['oil', 214, 159, 4],
  ['acid', 219, 178, 4], ['cold', 216, 179, 77], ['acid', 234, 196, 78], ['oil', 203, 204, 40], ['acid', 215, 228, 78], ['oil', 214, 229, 4],
  ['power', 225, 242, 28], ['cold', 217, 249, 4], ['power', 216, 252, 80], ['power', 214, 271, 4], ['oil', 231, 273, 28], ['acid', 226, 305, 81],
  ['cold', 228, 317, 4], ['power', 230, 339, 28], ['oil', 226, 346, 4], ['acid', 208, 353, 28], ['oil', 228, 356, 28], ['power', 226, 386, 75],
  ['oil', 220, 402, 78], ['acid', 239, 417, 79], ['power', 271, 115, 4], ['cold', 249, 115, 4], ['acid', 247, 126, 78], ['oil', 272, 140, 4],
  ['acid', 272, 151, 28], ['acid', 250, 158, 80], ['acid', 250, 159, 28], ['oil', 262, 194, 79], ['cold', 275, 203, 4], ['oil', 244, 226, 28],
  ['acid', 243, 246, 4], ['power', 268, 251, 4], ['cold', 261, 267, 28], ['oil', 253, 280, 79], ['oil', 248, 287, 28], ['acid', 273, 289, 4],
  ['power', 259, 297, 79], ['water', 275, 309, 78], ['acid', 242, 333, 4], ['power', 274, 339, 28], ['oil', 260, 356, 77], ['cold', 244, 364, 28],
  ['power', 278, 372, 4], ['cold', 243, 386, 76], ['power', 266, 405, 4], ['acid', 261, 421, 78], ['power', 261, 456, 79], ['power', 306, 125, 28],
  ['power', 288, 179, 28], ['cold', 283, 199, 28], ['cold', 317, 203, 4], ['power', 307, 212, 28], ['acid', 287, 265, 28], ['cold', 295, 318, 78],
  ['oil', 310, 351, 28], ['acid', 307, 355, 78], ['power', 290, 358, 4], ['acid', 281, 360, 78], ['oil', 289, 360, 28], ['cold', 318, 360, 4],
  ['acid', 296, 383, 4], ['oil', 318, 385, 4], ['oil', 308, 386, 79], ['power', 285, 390, 78], ['acid', 308, 399, 4], ['oil', 285, 406, 4],
  ['oil', 294, 415, 76], ['acid', 316, 429, 76], ['power', 314, 453, 79], ['acid', 307, 473, 82], ['power', 337, 92, 78], ['oil', 339, 118, 78],
  ['oil', 330, 216, 28], ['acid', 350, 244, 77], ['acid', 329, 368, 28], ['acid', 337, 380, 77], ['cold', 332, 404, 78], ['power', 331, 462, 80],
  ['power', 377, 203, 4], ['power', 368, 223, 79], ['oil', 391, 233, 4], ['power', 384, 238, 80], ['acid', 386, 274, 80], ['power', 378, 292, 79],
  ['power', 363, 393, 78], ['oil', 434, 137, 28], ['acid', 412, 154, 28], ['oil', 433, 155, 28], ['oil', 400, 157, 81], ['cold', 421, 160, 80],
  ['acid', 410, 175, 80], ['cold', 413, 209, 4], ['power', 426, 283, 4], ['oil', 404, 297, 80], ['power', 409, 308, 4], ['power', 413, 349, 28],
  ['oil', 436, 361, 28], ['acid', 468, 163, 28], ['oil', 443, 198, 4], ['acid', 465, 215, 4], ['oil', 471, 277, 28], ['cold', 443, 299, 4]
];
function buildLevel() {
  clear();
  weakSpot = weakSpot3;
  opened3.leaks.length = 0; opened3.silo = false; opened3.freight = false; opened3.shield = false; opened3.oculus = false; opened3.trap = false; opened3.strong = false; shield3.length = 0;
  softWall = softWall3; HARD[STONE] = .24;                     // bedrock breaks here, and the builders' stone is half as hard as elsewhere
  Object.assign(tube3, { on: false, t: 0, head: TUBE3.x0 - 1, glazed: false, done: false });
  COMMANDS.act = act3;
  base3();
  const stood = props3();
  surface3();
  const lying = propsOut3();
  desert3();
  for (const [x, z, y, h] of DRIFTS3) drift3(x, z, y, h);
  for (const [x, z] of FALLS3) drift3(x + 1, z + 1, B3.up, B3.roof - B3.up);
  if (typeof process !== 'undefined' && process.env && process.env.PROPS3) console.log('pieces put down by room:', stood.join(', '), '| on the dunes:', lying);
  sky3.glass = skyGlass3(); sky3.gone = false;
  standVessels(VESSELS3);
  solidsChanged = true;
}
