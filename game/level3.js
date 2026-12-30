// Level three: the raiders' base, buried under the dunes of a desert world. This file is joined between places3.js and sim.js in
// the worker (and in the tests), where it builds the map out of cubes. The page never loads it: it reads places3.js for where
// things are. The map is twice as high as the other levels': two decks under one bedrock roof, with the desert lying on the roof.
// The rock the base is cut from is bedrock, which nothing breaks and which never falls. What the raiders put into it can be
// shot apart, and the sand above comes down wherever the roof is opened.

const MAPW = 1024, MAPH = 128, MAPD = 256;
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
// The first cube of air over the sand at x, z: long low dunes, level round the ship.
function duneTop3(x, z) {
  const wave = 2.6 * Math.sin(x * .031 + 1.3) * Math.cos(z * .043 + .4) + 1.6 * Math.sin(x * .013 + z * .021) + 1.1 * Math.sin(z * .09 - x * .05);
  const flat = Math.min(1, Math.max(0, (x - 90) / 60));          // nothing but level sand round the ship
  const crest = 5 * Math.max(0, 1 - Math.hypot(x - LEVEL3.tower[0], z - LEVEL3.tower[2]) / 70);      // the tower stands on the highest dune: more sand over the silo
  return Math.round(B3.dune + Math.max(-3, Math.min(4, wave * flat + crest)));
}
function desert3() {
  for (let z = 1; z < MAPD - 1; z++) for (let x = 1; x < MAPW - 1; x++) {
    if (x >= SKY3.x0 && x <= SKY3.x1 && z >= SKY3.z0 && z <= SKY3.z1) continue;      // nothing inside the skylight's glass
    const top = duneTop3(x, z);
    for (let y = B3.sand; y < top; y++) { const i = at(x, y, z); if ((cell[i] & 255) === EMPTY) put(i, SAND); }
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
// A weak point in the roof: a hole with a glass pane over it, and the desert on the pane. The pane rests on a ledge all round.
function leak3(l) {
  const r = l.r, top = B3.sand - 1;
  air3(l.x - r, B3.roof, l.z - r, l.x + r, top - 2, l.z + r);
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
  const H3 = R3.hall, C3 = R3.cistern, S3 = R3.shaft, D3 = R3.deep;

  // Doorways. The shaft opens east into both decks, and west into the vault.
  air3(S3.x1 + 1, B3.up, 112, H3.x0 - 1, B3.up + 19, 143);
  air3(S3.x1 + 1, B3.low, 112, C3.x0 - 1, B3.low + 19, 143);
  air3(R3.vault.x1 + 1, B3.low, 120, S3.x0 - 1, B3.low + 15, 135);
  // The upper deck goes on east from the Lantern Hall to the gallery of the Engine Deep.
  air3(H3.x1 + 1, B3.up, 120, D3.x0 - 1, B3.up + 15, 135);

  // Pillars hold the roof of each deck up, two rows of them.
  for (let x = 190; x <= 490; x += 100) for (const z of [100, 148]) { rock3(x, B3.low, z, x + 7, B3.mid - 1, z + 7); rock3(x, B3.up, z, x + 7, B3.roof - 1, z + 7); }

  // The barracks terrace along the north wall of the hall.
  rock3(TERRACE3.x0, B3.up, H3.z0, TERRACE3.x1, TERRACE3.top - 1, TERRACE3.z1);

  // Stairs between the decks: an opening in the slab, and steps going down eastwards under it.
  air3(STAIRS3.x0, B3.low, STAIRS3.z0, STAIRS3.x0 + 47, B3.up - 1, STAIRS3.z1);
  stairs3(STAIRS3.x0, B3.up, STAIRS3.z0, STAIRS3.z1, 40, -1, B3.low);

  // The Engine Deep: a gallery all round it at the height of the upper deck, and stairs up to it along the north side.
  const g = GALLERY3;
  rock3(D3.x0, B3.mid, D3.z0, D3.x1, B3.up - 1, D3.z0 + g - 1); rock3(D3.x0, B3.mid, D3.z1 - g + 1, D3.x1, B3.up - 1, D3.z1);
  rock3(D3.x0, B3.mid, D3.z0, D3.x0 + g - 1, B3.up - 1, D3.z1); rock3(D3.x1 - g + 1, B3.mid, D3.z0, D3.x1, B3.up - 1, D3.z1);
  for (let x = D3.x0 + 40; x < D3.x1; x += 80) for (const z of [D3.z0 + g - 4, D3.z1 - g + 1]) rock3(x, B3.low, z, x + 3, B3.mid - 1, z + 3);      // posts under its edge
  stairs3(STAIRS3B.x0, B3.low, STAIRS3B.z0, STAIRS3B.z1, 41, 1, B3.low);

  // The silo: a square tower from the floor to the roof, with a door at its foot. Its roof is a metal hatch with the dunes on it.
  const s = SILO3, w = s.wall, top = B3.sand - 1;
  rock3(s.x0 - w, B3.low, s.z0 - w, s.x1 + w, B3.roof - 1, s.z1 + w);
  air3(s.x0, B3.low, s.z0, s.x1, top - 2, s.z1);
  air3(s.x0 - w, B3.low, s.door[0], s.x0 - 1, s.door[2], s.door[1]);
  air3(s.x0 - 1, top - 1, s.z0 - 1, s.x1 + 1, top, s.z1 + 1);
  fill3(s.x0 - 1, top - 1, s.z0 - 1, s.x1 + 1, top, s.z1 + 1, (x, y, z) => x % 6 === 0 || z % 6 === 0 ? DARK : METAL);
  lever3(...LEVEL3.siloLever);

  // The plug: the passage east out of the Cistern, full of sand that has slid out into the rooms at both ends.
  const p = R3.plug;
  for (let y = p.y0; y <= p.y1; y++) {
    const out = p.y1 - y;                                      // how far the foot of the heap reaches at this height
    for (let z = p.z0 - out; z <= p.z1 + out; z++) for (let x = p.x0 - out; x <= p.x1 + out; x++) {
      if (z < B3.z0 || z > B3.z1) continue;
      const i = at(x, y, z);
      if ((cell[i] & 255) === EMPTY) put(i, SAND);
    }
  }

  // The skylight over the hall: a hole in the roof with a glass box standing over it, up through the sand into the daylight.
  const k = SKY3;
  air3(k.x0, B3.roof, k.z0, k.x1, top, k.z1);
  fill3(k.x0 - 2, B3.sand, k.z0 - 2, k.x1 + 2, k.top, k.z1 + 2, (x, y, z) => {
    const edge = x < k.x0 || x > k.x1 || z < k.z0 || z > k.z1, lid = y >= k.top - 1;
    if (!edge && !lid) return EMPTY;
    return (x - k.x0 + 2) % 8 === 0 || (z - k.z0 + 2) % 8 === 0 || (edge && y % 8 === 0) ? DARK : GLASS;      // glass in a dark frame
  });

  for (const l of LEAKS3) leak3(l);
  for (const l of LANTERNS3) lantern3(...l);
}

// ---- On the sand ----
function surface3() {
  // What shows of the Meridian: her bow, on a shelf of rock.
  const sh = LEVEL3.ship;
  rock3(sh.x0, B3.sand, sh.z0, sh.x1, sh.y - 1, sh.z1);
  fill3(sh.x0, sh.y, sh.z0, sh.x1, sh.y + 13, sh.z1, (x, y, z) => {
    const in2 = Math.min(z - sh.z0, sh.z1 - z), cut = Math.max(0, x - (sh.x1 - 16)) + Math.max(0, y - (sh.y + 9)) * 2;
    return in2 < cut * .7 ? EMPTY : y % 5 === 0 ? DARK : HULL;
  });
  // The tower of the snare stands over the silo on four legs of rock, joined at the top.
  const s = SILO3, a = s.x0 - 12, b = s.x1 + 7, c = s.z0 - 12, d = s.z1 + 7;
  for (const [x, z] of [[a, c], [b, c], [a, d], [b, d]]) rock3(x, B3.sand, z, x + 5, 123, z + 5);
  rock3(a, 120, c, b + 5, 123, c + 5); rock3(a, 120, d, b + 5, 123, d + 5); rock3(a, 120, c, a + 5, 123, d + 5); rock3(b, 120, c, b + 5, 123, d + 5);
  // Sun shelters: the only shade wide enough to stand in. The sun is high, so a rock shades little more than its own foot.
  for (const [x, z] of SHADE3) {
    const r = SHADE3_HALF;
    for (const [px, pz] of [[x - r, z - r], [x + r - 2, z - r], [x - r, z + r - 2], [x + r - 2, z + r - 2]]) rock3(px, B3.sand, pz, px + 1, SHADE3_Y - 1, pz + 1);
    fill3(x - r, SHADE3_Y, z - r, x + r - 1, SHADE3_Y + 1, z + r - 1, (a, y, b) => (a - x + r) % 6 === 0 || (b - z + r) % 6 === 0 ? DARK : METAL);
  }
  // Rocks that stand out of the dunes.
  for (const [x, z, r, h] of [[190, 96, 7, 9], [300, 168, 9, 12], [395, 104, 6, 8], [585, 150, 8, 11], [640, 84, 6, 9], [890, 160, 9, 12]]) {
    for (let y = B3.sand; y < B3.dune + h; y++) {
      const up = Math.max(0, y - B3.dune) / h, rr = r * (1 - up * up * .7) + 1.5 * Math.sin(y * .9);
      for (let dz = -r - 2; dz <= r + 2; dz++) for (let dx = -r - 2; dx <= r + 2; dx++) if (Math.hypot(dx, dz * 1.2) + hash3(x + dx, z + dz, y >> 2) * 1.5 < rr) rock3(x + dx, y, z + dz, x + dx, y, z + dz);
    }
  }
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
    if (rnd(i, 61) % 9 === 0) fling(i, t, (mx - x) * .02, y > B3.dune ? .3 : -.1, (mz - z) * .02); else put(i, EMPTY);      // most of it is gone at once: a few shards fall in
  }
}

// ---- What the page asks for ----
const opened3 = { leaks: [], silo: false };
function act3(m) {
  if (m.what === 'leak' && LEAKS3[m.n] && !opened3.leaks[m.n]) { opened3.leaks[m.n] = true; openLeak3(LEAKS3[m.n]); }
  if (m.what === 'silo' && !opened3.silo) {
    opened3.silo = true;
    const s = SILO3, top = B3.sand - 1;
    for (let y = top - 1; y <= top; y++) for (let z = s.z0 - 1; z <= s.z1 + 1; z++) for (let x = s.x0 - 1; x <= s.x1 + 1; x++) { const i = at(x, y, z), t = typeAt(i); if (t === METAL || t === DARK) put(i, EMPTY); }
  }
}
function levelTick() {
  if (!sky3.gone && tick % 6 === 0 && skyGlass3() < sky3.glass - 50) shatterSky3();
}
// What the page is told with every picture: which weak points are open, then the silo's hatch, whether the skylight has gone,
// and how much of each lantern's glass is left (0 to 1).
function marks() { return [LEAKS3.length, ...LEAKS3.map((l, n) => opened3.leaks[n] ? 1 : 0), opened3.silo ? 1 : 0, sky3.gone ? 1 : 0, LANTERNS3.length, ...LANTERNS3.map(lanternLeft3)]; }

function buildLevel() {
  clear();
  weakSpot = weakSpot3;
  opened3.leaks.length = 0; opened3.silo = false;
  COMMANDS.act = act3;
  base3();
  surface3();
  desert3();
  sky3.glass = skyGlass3(); sky3.gone = false;
  solidsChanged = true;
}
