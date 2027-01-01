// The simulation. Runs in a worker in the page, or in node for the tests.
// One cube = one 32-bit number: material | life | shade | tick it last moved (8 bits each).
// Position of a cube in the array: x + z * W + y * W * D (y is up). W and D are powers of 2.
// This is the shooter's copy of the test map's sim.js: the same rules on a map four times the floor area, with more materials and "The shooter" section.
const W = MAPW, H = MAPH, D = MAPD, N = W * H * D, UP = W * D;
const XB = Math.log2(W), YS = XB + Math.log2(D), XM = W - 1, ZM = D - 1;          // x = i & XM, z = i >> XB & ZM, y = i >> YS
const NAMES = ['empty', 'wall', 'stone', 'wood', 'sand', 'gunpowder', 'ice', 'plant', 'water', 'oil',
  'lava', 'acid', 'ember', 'fire', 'smoke', 'steam', 'burning oil', 'TNT', 'lit TNT', 'glass', 'dirt', 'mud', 'wet sand',
  'metal', 'plastic', 'hull', 'core', 'turf', 'gore', 'red plastic', 'dark metal', 'earth', 'leaf', 'field', 'brood', 'husk', 'bone', 'crust', 'acid ice', 'snow'];
const [EMPTY, WALL, STONE, WOOD, SAND, GUN, ICE, PLANT, WATER, OIL, LAVA, ACID, EMBER, FIRE, SMOKE, STEAM, BURNOIL, TNT, LIT, GLASS, DIRT, MUD, WETSAND, METAL, PLASTIC, HULL, CORE, TURF, GORE, REDP, DARK, EARTH, LEAF, FIELD, COMB, HUSK, BONE, CRUST, ACIDICE, SNOW] = NAMES.keys();
// Field is the energy gate: nothing marks it. Brood is the inside of a nest mound: it burns. Husk is the dry skin of one: it burns faster still.
// Bone is what the worm left: it stands like stone, but breaks, chips and dissolves more easily.
// Turf and earth are the ground: they stay where they are, like the wall, but can be dug, blasted and dissolved. Leaves are a plant that does not grow.

// One entry per material, in the order above.
const FIXED = 100;
const DENSITY = Int8Array.of(0, FIXED, FIXED, FIXED, 6, 5, FIXED, FIXED, 3, 2, 4, 3, FIXED, -1, -2, -2, 2, FIXED, FIXED, FIXED, 6, 5, 6, FIXED, FIXED, FIXED, FIXED, FIXED, 5, FIXED, FIXED, FIXED, FIXED, FIXED, FIXED, FIXED, FIXED, FIXED, FIXED, 6);
const STILL = 0, POWDER = 1, LIQUID = 2, TIMED = 3, GROWS = 4;
const KIND = Uint8Array.of(0, 0, 0, 0, 1, 1, 0, 4, 2, 2, 2, 2, 3, 3, 3, 3, 3, 0, 3, 0, 1, 2, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1);
const BURN = Uint8Array.of(0, 0, 0, 5, 0, 60, 0, 10, 0, 20, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 0, 10, 0, 25, 30, 0, 0, 0, 0);     // % per tick beside heat
const MELT = Uint8Array.of(0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 30);
const DISSOLVE = Uint8Array.of(0, 0, 6, 12, 8, 8, 6, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 8, 8, 8, 3, 0, 3, 2, 8, 12, 0, 3, 8, 15, 0, 12, 12, 10, 0, 0, 8);
const GLOW = Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 1, 6, 12, 0, 0, 10, 0, 6, 0, 0, 0, 0, 0, 0, 0, 9, 0, 0, 0, 0, 0, 0, 9, 3, 0, 0, 0, 1, 0);

const REACH = 8;      // how far a liquid looks sideways for a drop
const BUDGET = 20;    // sideways wandering moves a liquid gets after each fall
const COHESIVE = t => t === WATER || t === ACID || t === LAVA || t === MUD;   // these gather into puddles
const DEEP = t => t === LAVA ? 2 : t === MUD ? 3 : 1;      // how many cubes deep a puddle of it can stand
const SLOW = t => t === LAVA ? 4 : t === MUD ? 6 : 1;      // it moves one tick in this many
// How strongly they hold together. Both are read from a cube's random tint, so a cube never changes its mind.
const LOOSE_ONE_IN = 8;    // one cube in this many is a loose drop (a power of 2; higher = tidier puddles)
const LOOSE_ROLLS = 5;     // sideways moves a loose drop makes before it stops
const GLIDES = 64;         // moves a cube on top of its own liquid makes while looking for the edge
const isLoose = i => (cell[i] >>> 16 & (DEEP(cell[i] & 255) > 1 ? 63 : LOOSE_ONE_IN - 1)) === 0;   // sticky ones hardly drip
const CW = W >> 4, CH = H >> 4, CD = D >> 4, CHUNKS = CW * CH * CD;   // blocks of 16 cubes
const BW = W >> 3, BD = D >> 3;                         // bricks of 8 cubes, for the picture
const D8 = [1, 1 + W, W, W - 1, -1, -1 - W, -W, 1 - W];
const D6 = [UP, -UP, 1, -1, W, -W];

const cell = new Uint32Array(N);
const count = new Int32Array(NAMES.length);
let awake = new Uint8Array(CHUNKS), next = new Uint8Array(CHUNKS);
// For the search for loose pieces: which blocks hold a solid cube at all (the rest are passed over), and which have been woken
// since they were last looked through.
const solidIn = new Uint8Array(CHUNKS), recount = new Uint8Array(CHUNKS).fill(1);
let tick = 0, now = 0, skipResting = true;
let cold = null;                                           // a frozen level sets this: { at(i): may water freeze here, ice(i): is this cube of bedrock glacier ice, melts(i): does a flame melt it, melt: % a tick beside heat }
let epoch = 0;                                             // which building of the level this is, as the page counts them
const stamped = new Int32Array(BW * BD * CH * 3);

const at = (x, y, z) => x + z * W + y * UP;
const typeAt = i => cell[i] & 255;

// Depends only on place, tick and decision, so every run can be repeated.
function rnd(i, salt) {
  let h = Math.imul(i, 0x9E3779B1) ^ Math.imul(tick, 0xC2B2AE3D) ^ Math.imul(salt, 0x27D4EB2F);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
  h = Math.imul(h ^ (h >>> 12), 0x297A2D39);
  return (h ^ (h >>> 15)) >>> 0;
}

// Wakes every block near enough to be affected by a change at i.
function wake(i) {
  const x = i & XM, z = (i >> XB) & ZM, y = i >> YS, low = y & 15;
  const part = low < 2 ? 0 : low > 13 ? 2 : 1;
  const key = (x >> 3) + (z >> 3) * BW + ((y >> 4) * 3 + part) * BW * BD;
  if (stamped[key] === tick) return;
  stamped[key] = tick;
  const x0 = Math.max(0, x - REACH) >> 4, x1 = Math.min(W - 1, x + REACH) >> 4;
  const z0 = Math.max(0, z - REACH) >> 4, z1 = Math.min(D - 1, z + REACH) >> 4;
  const y0 = Math.max(0, y - 2) >> 4, y1 = Math.min(H - 1, y + 2) >> 4;
  for (let b = y0; b <= y1; b++) for (let c = z0; c <= z1; c++) for (let a = x0; a <= x1; a++) {
    const k = a + c * CW + b * CW * CD;
    next[k] = 1; awake[k] = 1; recount[k] = 1;
  }
}

function startLife(t, r) {
  switch (t) {
    case EMBER: return 60 + r % 190;
    case FIRE: return 8 + r % 22;
    case BURNOIL: return 30 + r % 50;
    case SMOKE: return 60 + r % 160;
    case STEAM: return cold !== null ? 10 + r % 14 : 120 + r % 130;      // in the cold it is water again almost at once, close to where it rose
    default: return COHESIVE(t) ? GLIDES : KIND[t] === LIQUID ? BUDGET : 0;
  }
}

function put(i, t, life = -1) {
  const old = cell[i] & 255;
  if (old === WALL) return;
  if (SOLID[old] !== SOLID[t]) { solidsChanged = true; piece[i] = 0; }
  const r = rnd(i, 99);
  if (life < 0) life = startLife(t, r);
  count[old]--; count[t]++;
  cell[i] = (t | life << 8 | ((r >>> 8) & 255) << 16 | now << 24) >>> 0;
  wake(i);
}

function swap(a, b) {
  const stamp = now << 24, ca = cell[a], cb = cell[b];
  cell[a] = (cb & 0xFFFFFF | stamp) >>> 0;
  cell[b] = (ca & 0xFFFFFF | stamp) >>> 0;
  wake(a); wake(b);
}

const lighter = (i, den) => DENSITY[cell[i] & 255] < den;
const fresh = i => cell[i] >>> 24 === now;       // already moved this tick
const open = (i, den) => lighter(i, den) && !fresh(i);
const blocked = (i, den) => lighter(i, den) && fresh(i);  // open again next tick

// The stamp of a cube counts 0 to 254 and starts over, so old stamps are set to 255, "long ago", before they can repeat.
function retireStamps() {
  const part = N / 64, from = (tick & 63) * part;
  for (let i = from; i < from + part; i++) {
    const st = cell[i] >>> 24;
    if (st !== 255 && (now - st + 255) % 255 > 50) cell[i] = (cell[i] | 0xFF000000) >>> 0;
  }
}

// ---- Falling chunks ----
// Solid cubes that share a face are one piece. A piece with no cube standing on the floor is a chunk:
// it drops one cube a tick until something solid or a powder stops it, and floats if it is light enough.

const SOLID = Uint8Array.of(0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0);
const WEIGHT = Float32Array.of(0, 0, 7, 2, 0, 0, 2.6, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 5, 5, 6, 0, 0, 0, 9, .9, 7, 8, 0, 0, .9, 9, 0, .5, 0, .8, .6, 4, 0, 2.6, 0);   // compare with DENSITY of the liquids
const WELD = 30;                       // ticks a landed chunk rests before it joins what it touches
const piece = new Uint16Array(N);      // 0 = at rest; a moving chunk has its own number, so it slides past walls instead of sticking
const seen = new Uint32Array(N), queue = new Int32Array(N);
let chunks = [], solidsChanged = true, holdStill = false, lastSearch = -100, searchGap = 4, pass = 0, nextPiece = 0;

const belongs = (i, id) => SOLID[cell[i] & 255] && piece[i] === id;
const passable = i => { const t = cell[i] & 255; return t === EMPTY || KIND[t] === LIQUID || (KIND[t] === TIMED && !SOLID[t]); };

function findChunks() {
  const rested = new Map(chunks.map(c => [c.id, c]));
  chunks = []; pass++;
  let solids = 0, groups = 0;
  // Most of a map holds no solid cube at all: look again only through the blocks something has woken since the last search.
  // A block that is awake now stays marked, because more may change in it before this tick is over.
  for (let k = 0; k < CHUNKS; k++) {
    if (!recount[k]) continue;
    recount[k] = next[k] | awake[k];
    const x0 = k % CW * 16, z0 = (k / CW | 0) % CD * 16, y0 = (k / (CW * CD) | 0) * 16;
    let any = 0;
    for (let y = y0; y < y0 + 16 && !any; y++) for (let z = z0; z < z0 + 16 && !any; z++) for (let i = at(x0, y, z), e = i + 16; i < e; i++) if (SOLID[cell[i] & 255]) { any = 1; break; }
    solidIn[k] = any;
  }
  // The same order as cube after cube through the whole map, a row of sixteen at a time.
  for (let y = 1; y < H - 1; y++) for (let z = 0; z < D; z++) for (let cx = 0, row = (z >> 4) * CW + (y >> 4) * CW * CD, base = at(0, y, z); cx < CW; cx++) if (solidIn[row + cx]) for (let from = base + cx * 16, end = from + 16; from < end; from++) {
    if (!SOLID[cell[from] & 255] || seen[from] === pass) continue;
    const id = piece[from];
    if (id && bodyById.has(id)) continue;                      // already tumbling
    const near = calm.has(id) ? D26 : D6;                      // a tilted thin piece hangs together by its corners
    let head = 0, tail = 0, standing = false;
    queue[tail++] = from; seen[from] = pass;
    while (head < tail) {
      const i = queue[head++];
      if ((cell[i - UP] & 255) === WALL) standing = true;
      for (let j = 0; j < near.length; j++) {
        const n = i + near[j];
        if (seen[n] !== pass && SOLID[cell[n] & 255] && piece[n] === id) { seen[n] = pass; queue[tail++] = n; }
      }
    }
    solids += tail;
    groups++;
    for (let k = 0; k < tail; k++) group[queue[k]] = groups;
    let part = null;
    if (standing && !id) {
      if (tail < SMALLEST || tail > LARGEST) continue;
      if (!tips(queue, tail, id)) {
        const y = weakSpot(queue, tail, id);
        if (!y) continue;
        part = queue.slice(0, tail).filter(i => i >> YS > y);                 // it breaks off there
        if (part.length < SMALLEST) continue;
      }
    }
    const was = (id && rested.get(id)) || { rest: 0, afloat: false, last: 0, hold: 0 };
    chunks.push({ id, group: groups, loose: false, standing, rest: was.rest, afloat: was.afloat, last: was.last, hold: was.hold, looked: 0, tip: standing && !id, blocks: null, cells: (part || queue.slice(0, tail)).sort() });
  }
  findLoose();
  searchGap = 5 + (solids / 12000 | 0);     // search less often when there is a lot to search
  lastSearch = tick; solidsChanged = false;
}

// Pieces that only lean on each other, with nothing in the end standing on the ground, are loose.
const group = new Uint16Array(N);
function findLoose() {
  const byGroup = new Map(), next = [];
  for (const c of chunks) { c.touches = new Set(); if (c.standing) next.push(c); else byGroup.set(c.group, c); }
  if (!byGroup.size) return;
  const firm = new Set();
  for (const c of byGroup.values()) for (const i of c.cells) for (let j = 0; j < 6; j++) {
    const n = i + D6[j], t = typeAt(n);
    if (passable(n) || (SOLID[t] && piece[n] === c.id && group[n] === c.group)) continue;
    if (!SOLID[t] || (piece[n] && bodyById.has(piece[n])) || !byGroup.has(group[n])) firm.add(c); else c.touches.add(group[n]);
  }
  next.push(...firm);
  const users = new Map();
  for (const c of byGroup.values()) for (const g of c.touches) { if (!users.has(g)) users.set(g, []); users.get(g).push(c); }
  while (next.length) for (const c of users.get(next.pop().group) || []) if (!firm.has(c)) { firm.add(c); next.push(c); }
  for (const c of byGroup.values()) c.loose = !firm.has(c) && c.touches.size > 0;
}

function moveChunks() {
  if (solidsChanged && !holdStill && tick - lastSearch >= searchGap) findChunks();
  let welded = false, left = false;
  for (const c of chunks) {
    if (!c.id && solidsChanged) continue;             // wait for a fresh look before setting something in motion
    if (c.id && c.rest > WELD && !c.loose && !stirred(c)) continue;
    const roomy = c.cells.length >= SMALLEST && c.cells.length <= LARGEST && bodies.length < MOST_BODIES;
    if (roomy && kicks.has(c.id)) { makeBody(c); left = true; continue; }
    if (c.tip) { if (roomy) { makeBody(c); left = solidsChanged = true; } continue; }
    if (c.loose && c.cells.length > 3 && c.cells.length <= LARGEST && bodies.length < MOST_BODIES && !c.afloat) { makeBody(c); left = true; continue; }
    const dir = direction(c);
    if (roomy && !c.afloat && !c.wet) {
      if (dir ? !propped(c) : c.rest >= 2 && (c.looked === 0 || tick - c.looked >= 16) && (c.looked = tick) && tips(c.cells, c.cells.length, c.id) && !propped(c)) { makeBody(c); left = true; continue; }
      if (dir && calm.has(c.id)) { c.rest++; continue; }
    }
    if (!dir) {
      if (!c.afloat && ++c.rest >= WELD && c.id && !calm.has(c.id)) { for (const i of c.cells) if (belongs(i, c.id)) piece[i] = 0; c.id = 0; c.rest = 0; welded = true; }
      continue;
    }
    c.rest = 0; c.blocks = null;
    const old = c.id;
    if (!old) c.id = nextPiece = nextPiece % 65535 + 1;
    shift(c, old, dir);
  }
  if (left) chunks = chunks.filter(c => !c.gone);
  if (welded) solidsChanged = true;
}

// Is anything moving near this resting piece?
function stirred(c) {
  if (!c.blocks) c.blocks = [...new Set(c.cells.map ? Array.from(c.cells, i => ((i & XM) >> 4) + ((i >> XB & ZM) >> 4) * CW + (i >> YS >> 4) * CW * CD) : [])];
  for (const k of c.blocks) if (awake[k]) return true;
  return false;
}

// 1 = drop, -1 = float up, 0 = stay.
function direction(c) {
  const { cells, id } = c;
  let clear = true, wet = false;
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k];
    if (!belongs(i, id)) continue;
    const b = i - UP;
    if (belongs(b, id)) continue;
    if (!passable(b)) { clear = false; if (!c.afloat) { c.wet = wet; return 0; } }
    else if (KIND[typeAt(b)] === LIQUID || typeAt(b) === BURNOIL) wet = true;
  }
  c.wet = wet;
  if (!wet && !c.afloat) return clear ? 1 : 0;
  // In a liquid it moves at half speed, and waits a second before turning around.
  if (tick & 1 || tick < c.hold) return 0;
  const want = buoyancy(c, clear);
  if (want && c.last && want !== c.last && c.afloat) { c.hold = tick + 60; c.last = 0; return 0; }
  if (want) c.last = want;
  return want;
}

// Weighs the chunk against the liquid below the waterline. The waterline is read a little way out from the chunk,
// because the water right beside it is stirred up by the chunk's own movement.
const depths = new Int32Array(H);
function buoyancy(c, clear) {
  const { cells, id } = c;
  let mass = 0, x0 = W, x1 = 0, z0 = D, z1 = 0, y0 = H, y1 = 0;
  depths.fill(0);
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k];
    if (!belongs(i, id)) continue;
    const x = i & XM, z = i >> XB & ZM, y = i >> YS;
    mass += WEIGHT[typeAt(i)]; depths[y]++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const { line, den } = waterline(x0, x1, y0, y1, z0, z1);
  c.afloat = line >= 0;
  if (!c.afloat) return clear ? 1 : 0;
  let lift = 0;
  for (let y = y0; y <= Math.min(line, y1); y++) lift += depths[y] * den;
  if (lift < mass) return clear ? 1 : 0;
  if (line > y1 ? false : lift - depths[line] * den < mass) return 0;
  for (let k = 0; k < cells.length; k++) { const i = cells[k]; if (belongs(i, id) && !belongs(i + UP, id) && !passable(i + UP)) return 0; }
  return -1;
}
const isLiquid = t => KIND[t] === LIQUID || t === BURNOIL;

// The height of the liquid around a box, read two and four cubes away from it. -1 = it is not in a liquid.
function waterline(x0, x1, y0, y1, z0, z1) {
  const levels = [];
  let den = 0, looked = 0;
  const probe = (x, z) => {
    if (x < 1 || z < 1 || x > W - 2 || z > D - 2) return;
    let y = Math.min(H - 2, y1 + 2);
    while (y >= y0 - 1 && y > 0 && typeAt(at(x, y, z)) !== WALL && passable(at(x, y, z)) && !isLiquid(typeAt(at(x, y, z)))) y--;
    const t = typeAt(at(x, Math.max(y, 0), z));
    if (y >= y0 - 1 && y > 0 && !passable(at(x, y, z))) return;      // a wall or another chunk says nothing about the water
    looked++;
    if (y >= y0 - 1 && y > 0) { levels.push(y); den = Math.max(den, DENSITY[t]); }
  };
  const sx = Math.max(1, x1 - x0 >> 3), sz = Math.max(1, z1 - z0 >> 3);
  for (const g of [2, 4]) {
    for (let x = x0 - g; x <= x1 + g; x += sx) { probe(x, z0 - g); probe(x, z1 + g); }
    for (let z = z0 - g; z <= z1 + g; z += sz) { probe(x0 - g, z); probe(x1 + g, z); }
  }
  if (levels.length * 4 <= looked) return { line: -1, den: 0 };
  return { line: levels.sort((a, b) => a - b)[levels.length >> 1], den };
}

// Moves every cube of the chunk one step. What was in the way ends up on the other side of it.
function shift(c, old, dir) {
  const { cells, id } = c, step = dir > 0 ? -UP : UP, stamp = now << 24;
  let kept = 0;
  const n = cells.length;
  for (let k = 0; k < n; k++) {
    const at = dir > 0 ? k : n - 1 - k, i = cells[at];
    if (!belongs(i, old)) { cells[at] = -1; continue; }
    const to = i + step, mine = cell[i], other = cell[to];
    cell[to] = (mine | 0xFF000000) >>> 0;
    cell[i] = (other & 0xFFFFFF | stamp) >>> 0;
    piece[to] = id; piece[i] = 0;
    wake(i); wake(to);
    cells[at] = to; kept++;
  }
  if (kept < n) c.cells = cells.filter(i => i >= 0);
}

// ---- Tumbling ----
// A piece that falls, tips over or is thrown becomes a body: it leaves the rules above and moves by its own speed and spin.
// Every tick it is lifted out of the grid, moved, and drawn back into the grid in its new position, so sand, water, fire and
// acid still meet ordinary cubes. When it comes to rest, its cubes simply stay where they are.

const SMALLEST = 8, LARGEST = 9000;    // cubes in a body; anything else drops straight down
const MOST_BODIES = 80;
const GRAVITY = .045;                  // cubes per tick, per tick
const BREAKS_AT = Float32Array.of(0, 0, 1.25, 2.1, 0, 0, .7, 9, 0, 0, 0, 0, 1.2, 0, 0, 0, 0, 9, 9, .6, 0, 0, 0, 9, 3.5, 9, 9, 0, 0, 3.5, 9, 0, 9, 0, .6, .6, .8, 0, .7, 0);   // landing speed that shatters it
const D26 = []; for (const y of [-UP, 0, UP]) for (const z of [-W, 0, W]) for (const x of [-1, 0, 1]) if (x || y || z) D26.push(x + y + z);
let bodies = [];
const bodyById = new Map(), calm = new Map(), kicks = new Map();   // calm: pieces that tumbled and came to rest

const foreign = (i, id) => !passable(i) && !(SOLID[cell[i] & 255] && piece[i] === id);

// Does it lean out over what it stands on?
const LEAN = Array.from({ length: 16 }, (_, k) => [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)]), edge = new Float64Array(16);
function tips(cells, n, id) {
  let m = 0, mx = 0, mz = 0, held = 0;
  edge.fill(-1e9);
  for (let k = 0; k < n; k++) {
    const i = cells[k];
    if (!belongs(i, id)) continue;
    const x = i & XM, z = i >> XB & ZM, w = WEIGHT[typeAt(i)];
    m += w; mx += w * x; mz += w * z;
    if (typeAt(i + 1) === WALL || typeAt(i - 1) === WALL || typeAt(i + W) === WALL || typeAt(i - W) === WALL || typeAt(i + UP) === WALL) return false;   // fixed to a wall
    if (!foreign(i - UP, id)) continue;
    held++;
    for (let j = 0; j < 16; j++) { const e = LEAN[j][0] * x + LEAN[j][1] * z; if (e > edge[j]) edge[j] = e; }
  }
  if (!held) return false;
  mx /= m; mz /= m;
  for (let j = 0; j < 16; j++) if (LEAN[j][0] * mx + LEAN[j][1] * mz > edge[j] + .8) return true;
  return false;
}

// The same question for every storey of a standing piece: is what is above it balanced on what carries it there?
// Returns the lowest height at which it would topple, or 0.
const above = new Float64Array(H * 3), rims = new Float64Array(H * 16);
function weakSpot(cells, n, id) {
  above.fill(0); rims.fill(-1e9);
  for (let k = 0; k < n; k++) {
    const i = cells[k], x = i & XM, z = i >> XB & ZM, y = i >> YS, w = WEIGHT[typeAt(i)];
    if (typeAt(i + 1) === WALL || typeAt(i - 1) === WALL || typeAt(i + W) === WALL || typeAt(i - W) === WALL || typeAt(i + UP) === WALL) return 0;
    above[y * 3] += w; above[y * 3 + 1] += w * x; above[y * 3 + 2] += w * z;
    if (!belongs(i + UP, id)) continue;
    for (let j = 0; j < 16; j++) { const e = LEAN[j][0] * x + LEAN[j][1] * z; if (e > rims[y * 16 + j]) rims[y * 16 + j] = e; }
  }
  let m = 0, mx = 0, mz = 0, weak = 0;
  for (let y = H - 2; y > 0; y--) {
    if (m) for (let j = 0; j < 16; j++) if ((LEAN[j][0] * mx + LEAN[j][1] * mz) / m > rims[y * 16 + j] + .8) { weak = y; break; }
    m += above[y * 3]; mx += above[y * 3 + 1]; mz += above[y * 3 + 2];
  }
  return weak;
}

// How much a piece touches other things. While that stays the same, a piece that came to rest is left alone.
function touching(cells, id) {
  let k = 0;
  for (const i of cells) if (belongs(i, id)) for (let j = 0; j < 6; j++) if (foreign(i + D6[j], id)) k++;
  return k;
}
function propped(c) {
  const was = calm.get(c.id);
  if (!was) return false;
  const now = touching(c.cells, c.id);
  return now > 0 && was.n === c.cells.length && now >= was.touches * .8;
}

// A tall thin piece that has been cut loose (a tree off its stump, a pillar off its base) does not sit back down: it goes over.
// It falls away from the last shot or blast near its foot, or any way at all if there was none.
const blows = [];
const blow = (x, y, z, dx, dz) => { blows.push({ x, y, z, dx, dz, tick }); if (blows.length > 12) blows.shift(); };
function felled(cells) {
  const n = cells.length;
  if (n < 20) return null;
  let y0 = H, y1 = 0;
  for (let k = 0; k < n; k++) { const y = cells[k] >> YS; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const tall = y1 - y0 + 1;
  if (tall < 10) return null;
  let x0 = W, x1 = 0, z0 = D, z1 = 0;
  for (let k = 0; k < n; k++) { const i = cells[k]; if (i >> YS > y0) continue; const x = i & XM, z = i >> XB & ZM; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  if (tall < 3 * (Math.max(x1 - x0, z1 - z0) + 1)) return null;
  const cx = (x0 + x1) / 2 + .5, cz = (z0 + z1) / 2 + .5;
  let dx = 0, dz = 0;
  for (let k = blows.length - 1; k >= 0 && !dx && !dz; k--) {
    const b = blows[k];
    if (tick - b.tick > 300 || Math.hypot(b.x - cx, b.z - cz) > 9 || b.y < y0 - 8 || b.y > y0 + 8) continue;
    if (b.dx || b.dz) { dx = b.dx; dz = b.dz; } else { dx = cx - b.x; dz = cz - b.z; }
  }
  if (!dx && !dz) { const a = (rnd(cells[0], 90) & 1023) / 1023 * 6.283; dx = Math.cos(a); dz = Math.sin(a); }
  const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  return { v: [dx * .05, 0, dz * .05], w: [dz * .022, 0, -dx * .022] };
}

function makeBody(c) {
  const old = c.id, cells = c.cells.filter(i => belongs(i, old)), n = cells.length;
  c.gone = true;
  const kick = kicks.get(old) || felled(cells); kicks.delete(old); calm.delete(old);
  if (n < 1) return;
  const id = nextPiece = nextPiece % 65535 + 1;
  const lx = new Int16Array(n), ly = new Int16Array(n), lz = new Int16Array(n), word = new Uint32Array(n);
  for (let k = 0; k < n; k++) { const i = cells[k]; lx[k] = i & XM; lz[k] = i >> XB & ZM; ly[k] = i >> YS; word[k] = cell[i]; piece[i] = id; }
  const b = shape({ id, q: [0, 0, 0, 1], v: kick ? kick.v : [0, 0, 0], w: kick ? kick.w : [0, 0, 0], still: false, age: 0, lost: false, checked: tick }, lx, ly, lz, word);
  b.p = [b.cx + .5, b.cy + .5, b.cz + .5]; b.R = matrix(b.q);
  b.box = [b.x0, b.x0 + b.sx - 3, b.y0, b.y0 + b.sy - 3, b.z0, b.z0 + b.sz - 3];
  b.cells = Int32Array.from(cells); b.who = Int32Array.from(cells, (_, k) => k); b.drawn = n;
  b.real = new Uint8Array(n).fill(1); b.wrote = Uint8Array.from(word, w => w & 255);
  bodies.push(b); bodyById.set(id, b);
}

// Works out the weight, balance and surface of a body from its cubes. Positions are in the body's own, unturned grid.
function shape(b, lx, ly, lz, word) {
  const n = word.length;
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, m = 0, cx = 0, cy = 0, cz = 0;
  for (let k = 0; k < n; k++) {
    const x = lx[k], y = ly[k], z = lz[k], w = WEIGHT[word[k] & 255];
    m += w; cx += w * x; cy += w * y; cz += w * z;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  cx /= m; cy /= m; cz /= m;
  const sx = x1 - x0 + 3, sy = y1 - y0 + 3, sz = z1 - z0 + 3, map = new Int32Array(sx * sy * sz);     // which cube is where, with an empty rim
  const key = k => lx[k] - x0 + 1 + sx * (lz[k] - z0 + 1 + sz * (ly[k] - y0 + 1));
  let a = 0, e = 0, f = 0, ab = 0, ac = 0, bc = 0, r2 = 0;
  for (let k = 0; k < n; k++) {
    map[key(k)] = k + 1;
    const x = lx[k] - cx, y = ly[k] - cy, z = lz[k] - cz, w = WEIGHT[word[k] & 255];
    a += w * (y * y + z * z + 1 / 6); e += w * (x * x + z * z + 1 / 6); f += w * (x * x + y * y + 1 / 6);
    ab -= w * x * y; ac -= w * x * z; bc -= w * y * z;
    r2 = Math.max(r2, x * x + y * y + z * z);
  }
  const det = a * (e * f - bc * bc) - ab * (ab * f - bc * ac) + ac * (ab * bc - e * ac);
  const inv = [(e * f - bc * bc) / det, (ac * bc - ab * f) / det, (ab * bc - ac * e) / det, (a * f - ac * ac) / det, (ab * ac - a * bc) / det, (a * e - ab * ab) / det];
  const skin = [];
  for (let k = 0; k < n; k++) { const j = key(k); if (!map[j - 1] || !map[j + 1] || !map[j - sx] || !map[j + sx] || !map[j - sx * sz] || !map[j + sx * sz]) skin.push(k); }
  return Object.assign(b, { n, lx, ly, lz, word, m, cx, cy, cz, x0, y0, z0, sx, sy, sz, map, inv, skin, far: Math.sqrt(r2) + 1 });
}

function matrix([x, y, z, w]) {
  return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
}
// The change in spin that a push of turning force t gives, in world directions.
function turned(b, x, y, z) {
  const R = b.R, I = b.inv, a = R[0] * x + R[3] * y + R[6] * z, e = R[1] * x + R[4] * y + R[7] * z, f = R[2] * x + R[5] * y + R[8] * z;
  const p = I[0] * a + I[1] * e + I[2] * f, q = I[1] * a + I[3] * e + I[4] * f, s = I[2] * a + I[4] * e + I[5] * f;
  return [R[0] * p + R[1] * q + R[2] * s, R[3] * p + R[4] * q + R[5] * s, R[6] * p + R[7] * q + R[8] * s];
}

// Takes the body's cubes out of the grid, and notices which ones have burned, dissolved or been erased since the last tick.
function lift(b) {
  for (let k = 0; k < b.drawn; k++) {
    const i = b.cells[k], j = b.who[k], t = cell[i] & 255;
    if (piece[i] === b.id && SOLID[t]) {
      if (b.real[k]) b.word[j] = cell[i];
      else if (t !== b.wrote[k]) { count[b.wrote[k]]++; count[t]--; }
      cell[i] = EMPTY; piece[i] = 0; count[EMPTY]++;
    } else if (b.real[k]) { b.word[j] = 0; b.lost = true; }
    else count[b.wrote[k]]++;                                // only a second copy of a cube was hit
  }
}

// Draws the body into the grid. Every grid square asks which cube of the body it falls in, so there are no holes. A few cubes get
// two squares and a few get none; `real` marks one square per cube, so nothing is counted twice.
let taken = new Int32Array(1024), pushed = [];
function draw(b) {
  const R = b.R = matrix(b.q), [px, py, pz] = b.p, { map, sx, sy, sz, x0, y0, z0, id, word } = b;
  const old = b.cells, oldDrawn = b.drawn, cells = [], who = [], real = [], wrote = [];
  if (taken.length < b.n) taken = new Int32Array(b.n * 2);
  taken.fill(0, 0, b.n); pushed.length = 0;
  // The turned box that holds it.
  let hx = 0, hy = 0, hz = 0;
  const ox = b.cx - x0 + 1, oy = b.cy - y0 + 1, oz = b.cz - z0 + 1, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let c = 0; c < 8; c++) {
    const x = (c & 1 ? sx - 1.5 : .5) - ox, y = (c & 2 ? sy - 1.5 : .5) - oy, z = (c & 4 ? sz - 1.5 : .5) - oz;
    for (let k = 0; k < 3; k++) { const v = b.p[k] + R[k * 3] * x + R[k * 3 + 1] * y + R[k * 3 + 2] * z; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  }
  const X0 = Math.max(1, Math.floor(lo[0])), X1 = Math.min(W - 2, Math.floor(hi[0])), Y0 = Math.max(1, Math.floor(lo[1])), Y1 = Math.min(H - 2, Math.floor(hi[1])), Z0 = Math.max(1, Math.floor(lo[2])), Z1 = Math.min(D - 2, Math.floor(hi[2]));
  b.box = [X0, X1, Y0, Y1, Z0, Z1];
  for (let y = Y0; y <= Y1; y++) for (let z = Z0; z <= Z1; z++) {
    const dx = X0 + .5 - px, dy = y + .5 - py, dz = z + .5 - pz;
    let u = R[0] * dx + R[3] * dy + R[6] * dz + ox + .5, v = R[1] * dx + R[4] * dy + R[7] * dz + oy + .5, w = R[2] * dx + R[5] * dy + R[8] * dz + oz + .5;
    for (let x = X0; x <= X1; x++, u += R[0], v += R[1], w += R[2]) {
      if (u < 1 || v < 1 || w < 1 || u >= sx - 1 || v >= sy - 1 || w >= sz - 1) continue;
      const j = map[(u | 0) + sx * ((w | 0) + sz * (v | 0))] - 1;
      if (j < 0 || !word[j]) continue;
      const i = at(x, y, z), t = cell[i] & 255;
      if (!passable(i) && KIND[t] !== POWDER) continue;        // something solid is there: this cube is hidden for now
      if (t) pushed.push(cell[i]), pushed.push(i);
      cell[i] = (word[j] | 0xFF000000) >>> 0; piece[i] = id; count[EMPTY]--;
      cells.push(i); who.push(j); real.push(taken[j] ? 0 : 1); wrote.push(word[j] & 255); taken[j] = 1;
      wake(i);
    }
  }
  b.cells = cells; b.who = who; b.real = real; b.wrote = wrote; b.drawn = cells.length;
  // What was in the way goes where the body has just been, or on top.
  let free = 0;
  for (let k = 0; k < oldDrawn; k++) wake(old[k]);
  for (let k = 0; k < pushed.length; k += 2) {
    const what = pushed[k], from = pushed[k + 1], t = what & 255;
    let to = -1;
    if (KIND[t] === POWDER) { let i = from; for (let y = 0; y < 14 && i < N - UP; y++, i += UP) if (typeAt(i) === EMPTY) { to = i; break; } }
    while (to < 0 && free < oldDrawn) { const i = old[free++]; if (typeAt(i) === EMPTY) to = i; }
    if (to < 0) for (let i = from; i < N - UP; i += UP) if (typeAt(i) === EMPTY) { to = i; break; }
    if (to < 0) { count[t]--; count[EMPTY]++; continue; }
    cell[to] = (what & 0xFFFFFF | now << 24) >>> 0; wake(to);
    if (KIND[t] === LIQUID) setLife(to, COHESIVE(t) ? GLIDES : BUDGET);
  }
}

// Leaves the body in the grid as an ordinary piece with exactly as many cubes as it had.
function freeze(b, moving) {
  const shown = new Uint8Array(b.n), spare = [];
  for (let k = 0; k < b.drawn; k++) {
    const i = b.cells[k], j = b.who[k], t = cell[i] & 255;
    if (piece[i] !== b.id || !SOLID[t]) { if (b.real[k]) b.word[j] = 0; else count[b.wrote[k]]++; continue; }
    if (b.real[k]) { shown[j] = 1; continue; }
    if (t !== b.wrote[k]) { count[b.wrote[k]]++; count[t]--; }
    let bare = 0; for (let d = 0; d < 6; d++) if (airy(i + D6[d])) bare++;
    spare.push([bare, i]);
  }
  spare.sort((p, q) => p[0] - q[0] || p[1] - q[1]);           // squares deep inside are filled first
  const show = (i, w) => { cell[i] = (w | 0xFF000000) >>> 0; piece[i] = b.id; wake(i); };
  let used = 0, look = 0, side = 0;
  for (let j = 0; j < b.n; j++) {
    if (shown[j] || !b.word[j]) continue;
    if (used < spare.length) { show(spare[used++][1], b.word[j]); continue; }
    let to = -1;
    while (look < b.drawn && to < 0) {
      const i = b.cells[look] + D6[side];
      if (piece[b.cells[look]] === b.id && typeAt(i) === EMPTY) to = i;
      if (++side > 5) { side = 0; look++; }
    }
    if (to >= 0) { count[EMPTY]--; show(to, b.word[j]); }
    else { const t = b.word[j] & 255; debris.push({ t, x: b.p[0], y: b.p[1], z: b.p[2], vx: 0, vy: 0, vz: 0 }); }
  }
  for (; used < spare.length; used++) { const i = spare[used][1]; cell[i] = EMPTY; piece[i] = 0; count[EMPTY]++; wake(i); }
  if (moving) kicks.set(b.id, { v: b.v, w: b.w });
  else {
    const cells = []; const [X0, X1, Y0, Y1, Z0, Z1] = b.box;
    for (let y = Math.max(1, Y0 - 1); y <= Math.min(H - 2, Y1 + 1); y++) for (let z = Math.max(1, Z0 - 1); z <= Math.min(D - 2, Z1 + 1); z++) for (let x = Math.max(1, X0 - 1); x <= Math.min(W - 2, X1 + 1); x++) { const i = at(x, y, z); if (belongs(i, b.id)) cells.push(i); }
    calm.set(b.id, { n: cells.length, touches: touching(cells, b.id) });
  }
  solidsChanged = true;
}

// Cuts a lifted body into parts. `part` gives each cube a number; joined cubes with the same number stay together.
function split(b, part) {
  const { map, sx, sz, word } = b, done = new Uint8Array(b.n), parts = [], near = [1, -1, sx, -sx, sx * sz, -sx * sz];
  for (let s = 0; s < b.n; s++) {
    if (done[s] || !word[s]) continue;
    const list = [s]; done[s] = 1;
    for (let h = 0; h < list.length; h++) {
      const k = list[h], at = b.lx[k] - b.x0 + 1 + sx * (b.lz[k] - b.z0 + 1 + sz * (b.ly[k] - b.y0 + 1));
      for (const o of near) { const j = map[at + o] - 1; if (j >= 0 && !done[j] && word[j] && (!part || part[j] === part[k])) { done[j] = 1; list.push(j); } }
    }
    parts.push(list);
  }
  const out = [];
  for (const list of parts) {
    const pick = (T, a) => T.from(list, k => a[k]);
    const id = parts.length === 1 ? b.id : (nextPiece = nextPiece % 65535 + 1);
    const c = shape({ id, q: [...b.q], v: null, w: [...b.w], still: false, age: b.age, lost: false, checked: tick, cells: [], who: [], real: [], wrote: [], drawn: 0, R: b.R },
      pick(Int16Array, b.lx), pick(Int16Array, b.ly), pick(Int16Array, b.lz), pick(Uint32Array, b.word));
    const x = c.cx - b.cx, y = c.cy - b.cy, z = c.cz - b.cz, R = b.R, r = [0, 3, 6].map(k => R[k] * x + R[k + 1] * y + R[k + 2] * z);
    c.p = b.p.map((v, k) => v + r[k]);
    c.v = [b.v[0] + b.w[1] * r[2] - b.w[2] * r[1], b.v[1] + b.w[2] * r[0] - b.w[0] * r[2], b.v[2] + b.w[0] * r[1] - b.w[1] * r[0]];
    c.out = r;
    out.push(c);
  }
  if (out.length) { out[0].cells = b.cells; out[0].oldDrawn = b.drawn; }
  return out;
}

const shatters = b => {
  const c = new Map(); let best = 0;
  for (let k = 0; k < b.n; k += 7) { const t = b.word[k] & 255; c.set(t, (c.get(t) || 0) + 1); if (c.get(t) > (c.get(best) || 0)) best = t; }
  return BREAKS_AT[best] || 9;
};
function shatter(b) {
  const s = Math.max(4, Math.min(11, Math.cbrt(b.n) / 1.7)), part = new Int32Array(b.n), o = rnd(b.id, 53) % 100;
  for (let k = 0; k < b.n; k++) {
    const x = b.lx[k] + o, y = b.ly[k], z = b.lz[k];
    part[k] = Math.floor((x + 1.5 * Math.sin(y * .7 + z * .4)) / s) + 512 * (Math.floor((y + 1.5 * Math.sin(x * .6 + z * .5)) / s) + 64 * Math.floor((z + 1.5 * Math.sin(x * .5 + y * .7)) / s));
  }
  const out = split(b, part);
  for (const c of out) {
    const d = Math.hypot(...c.out) || 1, k = .12 + (rnd(c.id, 54) & 63) / 500;
    for (let a = 0; a < 3; a++) { c.v[a] = c.v[a] * .55 + c.out[a] / d * k; c.w[a] = c.w[a] * .6 + ((rnd(c.id, 55 + a) & 255) - 127.5) / 2500; }
    c.age = 0; c.whole = c.n < 60;
  }
  return out;
}

// How full the grid is around a point, blended between the eight nearest cubes. For a flat floor this is exactly how deep a cube is in it.
const full = i => i < 0 || i >= N ? 1 : passable(i) ? 0 : 1;
const hits = [];
function collide(b) {
  const R = b.R, [px, py, pz] = b.p;
  hits.length = 0;
  for (const k of b.skin) {
    if (!b.word[k]) continue;
    const x = b.lx[k] - b.cx, y = b.ly[k] - b.cy, z = b.lz[k] - b.cz;
    const rx = R[0] * x + R[1] * y + R[2] * z, ry = R[3] * x + R[4] * y + R[5] * z, rz = R[6] * x + R[7] * y + R[8] * z;
    const gx = Math.min(W - 1.01, Math.max(0, px + rx - .5)), gy = Math.min(H - 1.01, Math.max(0, py + ry - .5)), gz = Math.min(D - 1.01, Math.max(0, pz + rz - .5));
    const X = gx | 0, Y = gy | 0, Z = gz | 0, i = at(X, Y, Z);
    const a = full(i), c = full(i + 1), d = full(i + W), e = full(i + W + 1), f = full(i + UP), g = full(i + UP + 1), h = full(i + UP + W), l = full(i + UP + W + 1);
    if (!(a + c + d + e + f + g + h + l)) continue;
    const u = gx - X, v = gy - Y, w = gz - Z, U = 1 - u, V = 1 - v, Q = 1 - w;
    const deep = V * (Q * (U * a + u * c) + w * (U * d + u * e)) + v * (Q * (U * f + u * g) + w * (U * h + u * l));
    if (deep < .02) continue;
    let nx = -(V * (Q * (c - a) + w * (e - d)) + v * (Q * (g - f) + w * (l - h))), ny = -(Q * (U * (f - a) + u * (g - c)) + w * (U * (h - d) + u * (l - e))), nz = -(V * (U * (d - a) + u * (e - c)) + v * (U * (h - f) + u * (l - g)));
    let s = Math.hypot(nx, ny, nz);
    if (s < .15) { nx = -rx; ny = -ry + .5; nz = -rz; s = Math.hypot(nx, ny, nz) || 1; }     // stuck deep inside: back towards its middle
    nx /= s; ny /= s; nz /= s;
    // The cube it leans on most: a powder gives way, another body is pushed back.
    const n = i + (u > .5 ? 1 : 0) + (w > .5 ? W : 0) + (v > .5 ? UP : 0);
    let on = n; if (!full(on)) for (const o of [0, 1, W, W + 1, UP, UP + 1, UP + W, UP + W + 1]) if (full(i + o)) { on = i + o; break; }
    const soft = KIND[cell[on] & 255] === POWDER, other = soft || !piece[on] ? null : bodyById.get(piece[on]) || null;
    hits.push({ rx, ry, rz, nx, ny, nz, deep, max: soft ? (ny > .5 ? 12 : .15) : 1e9, soft, other: other === b ? null : other, sum: 0, fx: 0, fy: 0, fz: 0, ox: 0, oy: 0, oz: 0, eff: 0 });
  }
  if (hits.length > 260) { const keep = Math.ceil(hits.length / 260); let n = 0; for (let k = 0; k < hits.length; k += keep) { hits[k].max *= keep; hits[n++] = hits[k]; } hits.length = n; }
}

const nudge = (b, x, y, z, rx, ry, rz) => {
  b.v[0] += x / b.m; b.v[1] += y / b.m; b.v[2] += z / b.m;
  const w = turned(b, ry * z - rz * y, rz * x - rx * z, rx * y - ry * x);
  b.w[0] += w[0]; b.w[1] += w[1]; b.w[2] += w[2];
};
const ease = (b, rx, ry, rz, nx, ny, nz) => {                 // how easily a push at r in direction n moves it
  const w = turned(b, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx);
  return 1 / b.m + nx * (w[1] * rz - w[2] * ry) + ny * (w[2] * rx - w[0] * rz) + nz * (w[0] * ry - w[1] * rx);
};

// Returns the hardest knock of this step.
function respond(b, weight) {
  let knock = 0;
  const { v, w } = b;
  for (const h of hits) {
    h.eff = ease(b, h.rx, h.ry, h.rz, h.nx, h.ny, h.nz);
    if (h.other) {
      const o = h.other; h.ox = b.p[0] + h.rx - o.p[0]; h.oy = b.p[1] + h.ry - o.p[1]; h.oz = b.p[2] + h.rz - o.p[2];
      h.eff += ease(o, h.ox, h.oy, h.oz, h.nx, h.ny, h.nz);
    }
    const s = slip(b, h), into = -(s[0] * h.nx + s[1] * h.ny + s[2] * h.nz);
    h.into = Math.max(0, into);
    if (!h.soft && into > knock) knock = into;
    h.goal = Math.min(.25, .2 * Math.max(0, h.deep - .06)) + (into > .5 ? into * .15 : 0);
  }
  // Start from an even share of its weight on everything below it, so a resting body does not rock.
  const under = hits.reduce((k, h) => k + (h.ny > .5), 0), flat = under > 11 && hits.reduce((k, h) => k + (h.ny > .5 ? h.into : 0), 0) / under, carry = Math.max(weight, flat || 0) * b.m / (under || 1);
  if (carry) for (const h of hits) if (h.ny > .5) { h.sum = Math.min(h.max, carry); both(b, h, h.nx * h.sum, h.ny * h.sum, h.nz * h.sum); }
  const share = 1 / Math.max(1, Math.min(4, hits.length / 24));
  for (let round = 0; round < 8; round++) for (let k = 0; k < hits.length; k++) {
    const h = hits[round & 1 ? hits.length - 1 - k : k];
    let s = slip(b, h);
    let push = (h.goal - (s[0] * h.nx + s[1] * h.ny + s[2] * h.nz)) / h.eff * (share < 1 ? Math.max(share, .5) : 1);
    const sum = Math.min(h.max, Math.max(0, h.sum + push)); push = sum - h.sum; h.sum = sum;
    if (push) both(b, h, h.nx * push, h.ny * push, h.nz * push);
    s = slip(b, h);
    const along = s[0] * h.nx + s[1] * h.ny + s[2] * h.nz, tx = s[0] - along * h.nx, ty = s[1] - along * h.ny, tz = s[2] - along * h.nz;
    let gx = h.fx - tx / h.eff * .6, gy = h.fy - ty / h.eff * .6, gz = h.fz - tz / h.eff * .6;
    const g = Math.hypot(gx, gy, gz), most = .6 * h.sum, scale = g > most ? most / g : 1;
    gx *= scale; gy *= scale; gz *= scale;
    both(b, h, gx - h.fx, gy - h.fy, gz - h.fz); h.fx = gx; h.fy = gy; h.fz = gz;
  }
  return knock;
}
function slip(b, h) {
  const { v, w } = b;
  let x = v[0] + w[1] * h.rz - w[2] * h.ry, y = v[1] + w[2] * h.rx - w[0] * h.rz, z = v[2] + w[0] * h.ry - w[1] * h.rx;
  if (h.other) { const { v, w } = h.other; x -= v[0] + w[1] * h.oz - w[2] * h.oy; y -= v[1] + w[2] * h.ox - w[0] * h.oz; z -= v[2] + w[0] * h.oy - w[1] * h.ox; }
  return [x, y, z];
}
function both(b, h, x, y, z) { nudge(b, x, y, z, h.rx, h.ry, h.rz); if (h.other) nudge(h.other, -x, -y, -z, h.ox, h.oy, h.oz); }

// In a liquid, every cube below the waterline is pushed up, which also turns the body the right way.
function swim(b) {
  const [X0, X1, Y0, Y1, Z0, Z1] = b.box, { line, den } = waterline(X0, X1, Y0, Y1, Z0, Z1);
  b.wet = line >= Y0 && line > 0;
  if (!b.wet) return;
  const R = b.R, step = Math.ceil(b.n / 600);
  let under = 0, sx = 0, sz = 0;
  for (let k = 0; k < b.n; k += step) {
    const x = b.lx[k] - b.cx, y = b.ly[k] - b.cy, z = b.lz[k] - b.cz, h = b.p[1] + R[3] * x + R[4] * y + R[5] * z, part = Math.min(1, Math.max(0, line + 1.5 - h));
    if (!part) continue;
    under += part; sx += part * (R[0] * x + R[1] * y + R[2] * z); sz += part * (R[6] * x + R[7] * y + R[8] * z);
  }
  const f = den * GRAVITY * step, w = turned(b, -sz * f, 0, sx * f), drag = 1 - .12 * under * step / b.n;
  b.v[1] += under * f / b.m;
  for (let k = 0; k < 3; k++) { b.v[k] *= drag; b.w[k] = (b.w[k] + w[k]) * drag * (2 * drag - 1); }
}

function moveBodies() {
  if (!bodies.length) { if (kicks.size && !solidsChanged) kicks.clear(); return; }
  const list = bodies, stay = [];
  let room = MOST_BODIES + 40 - list.length;
  for (const b of list) {
    lift(b);
    bodyById.delete(b.id);
    let mine = [b];
    if (b.lost && tick - b.checked >= 5) mine = split(b, null);
    for (const c of mine) c.R = matrix(c.q);
    const next = [];
    for (const c of mine) {
      if (!c.word.some(w => w)) continue;
      const parts = c.n >= SMALLEST || mine.length === 1 ? go(c, room) : [c];
      room -= parts.length - 1;
      next.push(...parts);
    }
    const old = b.cells, drawn = b.drawn;
    next.forEach((c, k) => {
      if (k) { c.cells = []; c.drawn = 0; } else { c.cells = old; c.drawn = drawn; }
      draw(c);
      if (c.n < 4 || c.still || c.age > 1500) { bodyById.set(c.id, c); freeze(c, false); bodyById.delete(c.id); if (c.n < 4) calm.delete(c.id); } else { stay.push(c); bodyById.set(c.id, c); }
    });
    if (!next.length) for (let k = 0; k < drawn; k++) wake(old[k]);
  }
  bodies = stay;
  if (kicks.size && !solidsChanged) kicks.clear();
}

// Moves one lifted body by one tick. Returns it, or the parts it broke into.
function go(b, room) {
  b.age++;
  if (!b.box) b.box = [b.p[0] | 0, b.p[0] | 0, b.p[1] | 0, b.p[1] | 0, b.p[2] | 0, b.p[2] | 0];
  b.v[1] -= GRAVITY;
  swim(b);
  let speed = Math.hypot(...b.v), spin = Math.hypot(...b.w);
  if (speed > 2.6) { for (let k = 0; k < 3; k++) b.v[k] *= 2.6 / speed; speed = 2.6; }
  const most = Math.min(.35, 3 / b.far);
  if (spin > most) { for (let k = 0; k < 3; k++) b.w[k] *= most / spin; spin = most; }
  const steps = Math.max(1, Math.ceil((speed + spin * b.far) / .6)), dt = 1 / steps;
  let touched = 0, knock = 0;
  for (let s = 0; s < steps; s++) {
    b.R = matrix(b.q);
    collide(b);
    if (hits.length) { touched = hits.length; knock = Math.max(knock, respond(b, s ? 0 : GRAVITY)); }
    for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt;
    b.p[0] = Math.min(W - 1.2, Math.max(1.2, b.p[0])); b.p[1] = Math.min(H - 1.2, Math.max(1.2, b.p[1])); b.p[2] = Math.min(D - 1.2, Math.max(1.2, b.p[2]));
    const [x, y, z, w] = b.q, h = dt / 2, [a, e, f] = b.w;
    const q = [x + h * (a * w + e * z - f * y), y + h * (e * w + f * x - a * z), z + h * (f * w + a * y - e * x), w - h * (a * x + e * y + f * z)], l = Math.hypot(...q);
    b.q = q.map(v => v / l);
  }
  b.R = matrix(b.q);
  if (!b.whole && knock > shatters(b) && b.n >= 40 && room > 0) return shatter(b);
  speed = Math.hypot(...b.v); spin = Math.hypot(...b.w) * b.far;
  if (touched || b.wet) {
    const calmer = speed + spin < .2 ? .95 : .99;
    for (let k = 0; k < 3; k++) { b.v[k] *= calmer; b.w[k] *= calmer; }
  }
  // At rest = it has hardly moved in 20 ticks. A tall piece starts to tip very slowly, so its speed alone doesn't tell.
  if (b.age % 20 === 1) {
    const { p, q } = b, was = b.was;
    b.still = was && (touched || b.wet) && Math.hypot(p[0] - was[0], p[1] - was[1], p[2] - was[2]) + 2 * b.far * Math.hypot(q[0] - was[3], q[1] - was[4], q[2] - was[5], q[3] - was[6]) < .16 * (1 + b.age / 300);   // the longer it wobbles, the less it takes
    if (b.still) straighten(b);
    b.was = [...p, ...q];
  }
  return [b];
}

// A body that comes to rest almost level is set exactly level, so it fills the grid neatly.
function straighten(b) {
  const R = b.R, S = R.map(v => Math.abs(v) > .995 ? Math.sign(v) : 0);
  if (S.reduce((a, v) => a + Math.abs(v), 0) !== 3) return;
  const tr = S[0] + S[4] + S[8];
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(S[7] - S[5]) / s, (S[2] - S[6]) / s, (S[3] - S[1]) / s, s / 4]; }
  else if (S[0] >= S[4] && S[0] >= S[8]) { const s = Math.sqrt(1 + S[0] - S[4] - S[8]) * 2; q = [s / 4, (S[1] + S[3]) / s, (S[2] + S[6]) / s, (S[7] - S[5]) / s]; }
  else if (S[4] >= S[8]) { const s = Math.sqrt(1 + S[4] - S[0] - S[8]) * 2; q = [(S[1] + S[3]) / s, s / 4, (S[5] + S[7]) / s, (S[2] - S[6]) / s]; }
  else { const s = Math.sqrt(1 + S[8] - S[0] - S[4]) * 2; q = [(S[2] + S[6]) / s, (S[5] + S[7]) / s, s / 4, (S[3] - S[1]) / s]; }
  b.q = q; b.R = matrix(q);
  // Put cube number one in the middle of a grid square; the rest follow.
  const x = b.lx[0] - b.cx, y = b.ly[0] - b.cy, z = b.lz[0] - b.cz;
  for (let k = 0; k < 3; k++) { const c = b.p[k] + b.R[k * 3] * x + b.R[k * 3 + 1] * y + b.R[k * 3 + 2] * z; b.p[k] += Math.round(c - .5) + .5 - c; }
  b.v = [0, 0, 0]; b.w = [0, 0, 0];
}

// ---- Pressure ----
// Water, oil and acid that are joined up stand equally high. Every few ticks, cubes from the highest still surface of a body
// of liquid are pushed out where it is open lower down. Only still liquid passes pressure on, so a falling stream does not.

const PRESSES = t => t === WATER || t === ACID || t === OIL || t === LAVA;
const STILL_FOR = 4;                  // ticks a cube must not have moved to count as still
const MOST_PUSHED = 60;               // cubes pushed at a time in one body of liquid
const met = new Uint32Array(N), lastAwake = new Int32Array(CHUNKS);
let round = 0, lastPress = 0, pressGap = 4;
const isStill = i => { const st = cell[i] >>> 24; return st === 255 || (now - st + 255) % 255 >= STILL_FOR; };

function press() {
  for (let k = 0; k < CHUNKS; k++) if (awake[k]) lastAwake[k] = tick;
  if (tick - lastPress < pressGap) return;
  const since = tick - pressGap - STILL_FOR - 1;             // a block may fall asleep before its last cube counts as still
  lastPress = tick;
  let looked = 0;
  round++;
  for (let k = 0; k < CHUNKS; k++) {
    if (lastAwake[k] < since) continue;                        // nothing changes in a body of liquid that is all asleep
    const base = at(k % CW * 16, (k / (CW * CD) | 0) * 16, (k / CW | 0) % CD * 16);
    for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) {
      const row = base + y * UP + z * W;
      for (let i = row; i < row + 16; i++) if (met[i] !== round && PRESSES(cell[i] & 255) && isStill(i)) looked += pressBody(i);
    }
  }
  pressGap = 4 + (looked / 15000 | 0);
}

function pressBody(from) {
  const t = typeAt(from), tops = [], outlets = [], used = new Set();
  let head = 0, tail = 0, highest = 0, lowest = H;
  queue[tail++] = from; met[from] = round;
  while (head < tail) {
    const i = queue[head++], y = i >> YS;
    for (let j = 0; j < 6; j++) {
      const n = i + D6[j], u = cell[n] & 255;
      if (u === t) { if (met[n] !== round && isStill(n)) { met[n] = round; queue[tail++] = n; } continue; }
      if (j === 1 || !airy(n)) continue;
      if (j === 0) { tops.push(i); if (y > highest) highest = y; }
      // Above liquid it rises to one below the highest surface. Sideways, onto open ground, it needs a cube more, so puddles stay calm.
      const need = (n >> YS) + (j === 0 ? 1 : 2);
      if (need < lowest) lowest = need;
      if (!used.has(n)) { used.add(n); outlets.push(n); }
    }
  }
  if (highest < lowest) return tail;
  const above = (a, b) => (b >> YS) - (a >> YS) || rnd(a, 70) - rnd(b, 70);
  tops.sort(above); outlets.sort((a, b) => above(b, a));
  const most = Math.min(t === LAVA ? 12 : MOST_PUSHED, tops.length, outlets.length);
  for (let k = 0; k < most; k++) {
    const a = tops[k], b = outlets[k], need = (b >> YS) + (typeAt(b - UP) === t ? 1 : 2);
    if (a >> YS < need) break;
    if (typeAt(a) !== t || !airy(b)) continue;
    swap(a, b);
    setLife(b, COHESIVE(t) ? GLIDES : BUDGET);
  }
  return tail;
}

// ---- Explosions ----

const FUSE = 45;                      // ticks from lighting TNT to the bang
const MAX_DEBRIS = 5000;
// How much of a blast's strength each cube it passes through uses up.
const TOUGH = Float32Array.of(0, 1e9, 1.1, .8, 1, 0, 1, .3, .9, .8, 1, .9, .6, 0, 0, 0, .5, 0, 0, .7, 1, 1, 1, 2.6, .4, 2, 3, 1, .3, .4, 2.6, 1, .3, 1e9, .5, .4, .75, 1, 1, 1);
let booms = [], debris = [], bangs = 0;

// Gunpowder in the open burns like a fuse. Packed on nearly all sides, it goes off.
function heaped(i) {
  let k = 0;
  for (let y = -UP; y <= UP; y += UP) for (let z = -W; z <= W; z += W) for (let x = -1; x <= 1; x++) if (typeAt(i + x + y + z) === GUN) k++;
  return k >= 18;
}

// Collects the charge that starts at i and removes it. Returns where its middle is and how strong it is.
function takeCharge(i, gun) {
  const same = gun ? t => t === GUN : t => t === LIT || t === TNT;
  const found = new Set([i]), list = [i], X = i & XM, Z = i >> XB & ZM, Y = i >> YS;
  let x = 0, y = 0, z = 0;
  for (let h = 0; h < list.length && list.length < 6000; h++) {
    const c = list[h];
    x += c & XM; z += c >> XB & ZM; y += c >> YS;
    for (let j = 0; j < 6; j++) {
      const n = c + D6[j];
      if (found.has(n) || !same(typeAt(n))) continue;
      if (gun && Math.max(Math.abs((n & XM) - X), Math.abs((n >> XB & ZM) - Z), Math.abs((n >> YS) - Y)) > 6) continue;
      found.add(n); list.push(n);
    }
  }
  const n = list.length;
  for (const c of list) put(c, FIRE);
  return { x: x / n + .5, y: y / n + .5, z: z / n + .5, gun, r: Math.min(30, gun ? 3 + 1.2 * Math.cbrt(n) : 7 + 2.6 * Math.cbrt(n)) };
}

let direct = [];                       // blasts the game asked for: grenades, bombs, dying machines
const BLAST_SCALE = 1.38;              // each of them is this much wider than the game's number for it, unless it says `exact`. r0 is the game's number
function explode() {
  if (!booms.length && !direct.length) return;
  for (const b of bodies) freeze(b, true);                    // back into the grid, so the blast can break them
  bodies = []; bodyById.clear();
  const now = booms; booms = [];
  for (const { i, gun } of now) {
    const t = typeAt(i);
    if (gun ? t !== EMBER && t !== GUN : t !== LIT) continue;       // already used up by another blast
    if (gun) { let near = 0; for (let j = 0; j < 6; j++) if (typeAt(i + D6[j]) === GUN) near++; if (near < 3) continue; }
    blast(takeCharge(i, gun));
  }
  for (const b of direct) if (inside(Math.floor(b.x), Math.floor(b.y), Math.floor(b.z))) blast(b);
  direct = [];
}

const reach3 = new Float32Array(63 ** 3);      // room for a blast of 31 cubes
function blast({ x: X, y: Y, z: Z, r: R, gun, who = 0, r0 = R / BLAST_SCALE }) {
  bangs++;
  events.push({ x: X, y: Y, z: Z, r: R, who, r0 });
  const B = Math.ceil(R), S = 2 * B + 1, bx = Math.floor(X) - B, by = Math.floor(Y) - B, bz = Math.floor(Z) - B;
  reach3.fill(0, 0, S * S * S);
  // Rays go out evenly in all directions and lose strength in what they pass, so walls give shelter.
  const rays = Math.ceil(20 * R * R);
  for (let k = 0; k < rays; k++) {
    const dy = 1 - 2 * (k + .5) / rays, s = Math.sqrt(1 - dy * dy), a = k * 2.399963, dx = Math.cos(a) * s, dz = Math.sin(a) * s;
    let power = R * (.85 + (rnd(k, 40) & 255) / 850), px = X, py = Y, pz = Z, last = -1;
    while (power > 0) {
      const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      if (cx < 1 || cy < 1 || cz < 1 || cx > W - 2 || cy > H - 2 || cz > D - 2) break;
      const i = at(cx, cy, cz);
      if (i !== last) {
        last = i;
        const t = typeAt(i);
        power -= t === WALL && crumbles(i) ? SOFT_TOUGH : TOUGH[t];
        if (power <= 0) break;
        const j = cx - bx + S * (cz - bz + S * (cy - by));
        if (j >= 0 && j < S * S * S && reach3[j] < power) reach3[j] = power;
      }
      px += dx; py += dy; pz += dz; power--;
    }
  }
  let broke = false;
  for (let y = 0; y < S; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const e = reach3[x + S * (z + S * y)] / R;
    if (!e) continue;
    const i = at(bx + x, by + y, bz + z), r = rnd(i, 41 + bangs % 7), chance = r % 100;
    let t = typeAt(i);
    if (t === WALL) { if (!crumbles(i)) continue; unwall(i); t = cold !== null && cold.ice(i) ? ICE : STONE; broke = true; if (chance >= 25) { put(i, chance < 60 ? SMOKE : EMPTY); continue; } }      // bedrock that can break: a quarter of it flies as stone
    if (SOLID[t]) broke = true;
    let after = e > .3 && chance < (gun ? 6 : 45) ? FIRE : chance < 60 ? SMOKE : EMPTY, thrown = 0;
    switch (t) {
      case WALL: continue;
      case EMPTY: case FIRE: case SMOKE: case STEAM: if (after !== EMPTY) put(i, after); continue;
      case TNT: put(i, LIT, 2 + r % 8); continue;                    // sets off the next charge
      case LIT: setLife(i, Math.min(lifeOf(i), 2 + r % 8)); continue;
      case GUN: put(i, FIRE); continue;
      case STONE: if (chance < 40) thrown = STONE; break;
      case BONE: if (chance < 55) thrown = BONE; break;              // splinters
      case WOOD: thrown = chance < 35 ? WOOD : chance < (gun ? 37 : 55) ? EMBER : 0; break;
      case ICE: case GLASS: if (chance < 40) thrown = t; break;
      case METAL: case DARK: case HULL: if (chance < 50) thrown = t; break;
      case PLASTIC: case REDP: if (chance < 70) thrown = t; break;
      case CORE: break;
      case PLANT: case LEAF: case OIL: thrown = t === OIL && chance < 60 ? BURNOIL : 0; break;
      case EARTH: case TURF: thrown = chance < 55 ? DIRT : 0; after = after === FIRE ? SMOKE : after; break;        // the ground comes up as loose dirt
      case WATER: if (e > .6) { put(i, STEAM); continue; } thrown = WATER; after = EMPTY; break;
      default: thrown = t; after = EMPTY;                            // sand, lava, acid, embers and burning oil
    }
    put(i, after);
    if (!thrown || debris.length >= MAX_DEBRIS) continue;
    const dx = bx + x + .5 - X, dy = by + y + .5 - Y, dz = bz + z + .5 - Z, d = Math.hypot(dx, dy, dz) || 1;
    const v = (.35 + 1.5 * e) * (.6 + (r >>> 8 & 255) / 400), wild = (k => ((r >>> k & 63) - 31.5) / 130);
    debris.push({ t: thrown, x: bx + x + .5, y: by + y + .5, z: bz + z + .5, vx: dx / d * v + wild(8), vy: dy / d * v + .3 + wild(14), vz: dz / d * v + wild(20) });
    count[thrown]++;
  }
  if (broke) crack(X, Y, Z, R);
}

// Solids just outside the hole break into shards. Shards with something under them stay and join up again, the rest fall.
function crack(X, Y, Z, R) {
  const far = R * 1.6, shards = new Map(), from = v => Math.max(1, Math.floor(v - far));
  for (let y = from(Y); y <= Math.min(H - 2, Y + far); y++) for (let z = from(Z); z <= Math.min(D - 2, Z + far); z++) for (let x = from(X); x <= Math.min(W - 2, X + far); x++) {
    const i = at(x, y, z);
    if (!SOLID[typeAt(i)] || Math.hypot(x - X, y - Y, z - Z) > far) continue;
    const key = Math.floor((x + 1.3 * Math.sin(y * .9 + z * .5)) / 5) + 64 * (Math.floor((y + 1.3 * Math.sin(x * .8 + z * .7)) / 5) + 64 * Math.floor((z + 1.3 * Math.sin(x * .6 + y * .8)) / 5));
    if (!shards.has(key)) shards.set(key, nextPiece = nextPiece % 65535 + 1);
    const id = shards.get(key), d = Math.hypot(x - X, y - Y, z - Z), t = typeAt(i);
    const fate = rnd(id, 45) % 100;
    if (d < R * 1.4 && t !== TNT && t !== LIT && fate < 25 && debris.length < MAX_DEBRIS) {     // some shards crumble
      const r = rnd(i, 46), v = .35 + (rnd(id, 47) & 63) / 160;
      put(i, EMPTY); count[t]++;
      debris.push({ t, x: x + .5, y: y + .5, z: z + .5, vx: (x - X) / d * v + (r & 31) / 200 - .08, vy: .1 + (r >>> 5 & 31) / 150, vz: (z - Z) / d * v + (r >>> 10 & 31) / 200 - .08 });
      continue;
    }
    if (d < R * 1.4 && fate < 65 && !kicks.has(id)) {           // and some are thrown whole, spinning
      const v = .45 + (rnd(id, 47) & 63) / 110, spin = k => ((rnd(id, k) & 255) - 127.5) / 1300;
      kicks.set(id, { v: [(x - X) / d * v, .25 + Math.max(0, (y - Y) / d) * v, (z - Z) / d * v], w: [spin(48), spin(49), spin(52)] });
    }
    piece[i] = id;
  }
  solidsChanged = true; lastSearch = -100;
}

// Thrown cubes fly on their own, outside the grid, until they hit something. Then they are ordinary cubes again.
function moveDebris() {
  if (!debris.length) return;
  let kept = 0;
  const landed = [];                       // a stream from the wand lands all at once and flies through its own falling drops, or it would jam in the air
  for (const p of debris) {
    touch(p);
    p.vy -= .045;
    const steps = Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz), .01));
    let hit = false;
    for (let k = 0; k < steps && !hit; k++) {
      const x = p.x + p.vx / steps, y = p.y + p.vy / steps, z = p.z + p.vz / steps;
      const i = at(Math.floor(x), Math.floor(y), Math.floor(z));
      if (airy(i) || (p.jet && typeAt(i) === p.t && airy(i - UP))) { p.x = x; p.y = y; p.z = z; } else hit = true;
    }
    if (hit && p.jet) landed.push(p); else if (hit) land(p); else { touch(p); debris[kept++] = p; }
  }
  debris.length = kept;
  for (const p of landed) land(p);
}
const airy = i => { const t = typeAt(i); return t === EMPTY || t === FIRE || t === SMOKE || t === STEAM; };
const touch = p => { dirty[(p.x >> 4) + (p.z >> 4) * CW + (p.y >> 4) * CW * CD] = 1; };
function land(p) {
  let i = at(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
  count[p.t]--;
  if (p.jet && !airy(i)) {                                             // a stream spreads out where it lands instead of stacking up
    const from = rnd(i, 72);
    spread: for (let up = 0; up < 5; up++) for (let k = 0; k < 16; k++) { const j = i + up * UP + D8[from + k & 7] * (k < 8 ? 1 : 2); if (j > 0 && j < N && airy(j)) { i = j; break spread; } }
  }
  for (let k = 0; k < 12 && !airy(i); k++) i += UP;                    // the spot was taken meanwhile: go on top
  if (!airy(i)) return;
  put(i, p.t);
  if (SOLID[p.t]) { piece[i] = nextPiece = nextPiece % 65535 + 1; solidsChanged = true; }   // so it doesn't stick to a wall it hits
}

function step() {
  tick++; now = tick % 255;
  retireStamps();
  const t = awake; awake = next; next = t; next.fill(0);
  explode();
  moveDebris();
  moveChunks();
  moveBodies();
  press();
  levelTick(); poolTick(); vesselTick();
  for (let y = 1; y < H - 1; y++) {
    const r = rnd(y, 7), flipX = r & 1, flipZ = r & 2;
    for (let a = 0; a < CD; a++) {
      const c = flipZ ? CD - 1 - a : a;
      for (let b = 0; b < CW; b++) {
        const e = flipX ? CW - 1 - b : b;
        if (skipResting && !awake[e + c * CW + (y >> 4) * CW * CD]) continue;
        for (let p = 0; p < 16; p++) {
          const row = (c * 16 + (flipZ ? 15 - p : p)) * W + y * UP + e * 16;
          for (let q = 0; q < 16; q++) {
            const i = row + (flipX ? 15 - q : q), m = cell[i] & 255;
            if (KIND[m]) update(i, m);
          }
        }
      }
    }
  }
}

function update(i, t) {
  if (fresh(i)) return;
  switch (KIND[t]) {
    case POWDER: if ((t === DIRT || t === SAND) && soak(i, t)) return; if (t === WETSAND) seep(i, t); fall(i, t); break;
    case GROWS: grow(i); break;
    case TIMED: timed(i, t); break;
    case LIQUID:
      if (t === LAVA) {
        if (heat(i, t)) return;
      }
      if (SLOW(t) > 1) {
        if (t === MUD) seep(i, t);
        const below = i - UP;
        if (airy(below)) {                                                    // through the air it falls as fast as anything else
          if (fresh(below)) wake(i); else { setLife(i, GLIDES); swap(i, below); }
          return;
        }
        if (t === MUD && !lighter(below, DENSITY[MUD]) && clings(i)) return;
      }
      if (SLOW(t) > 1 && rnd(i, 1) % SLOW(t)) {
        if (canFlow(i, t)) wake(i);
        return;
      }
      if (t === ACID && dissolve(i)) return;
      if (cold !== null && t === WATER && chills(i)) return;
      flow(i, t);
  }
}

// In the cold (a level says where) open water freezes from its edges inward: a cube with air over it and ice beside it turns to ice
// in a second or two, and one lying on ice in a quarter of a minute. Water under a lid of ice stays water.
function chills(i) {
  const up = cell[i + UP] & 255;
  if (up !== EMPTY && up !== STEAM && up !== SMOKE) return false;
  if (lighter(i - UP, DENSITY[WATER]) || roomBeside(i, DENSITY[WATER])) return false;      // running water does not freeze
  const icy = n => { const u = cell[n] & 255; return u === ICE || (u === WALL && cold.ice(n)); };
  if (!(icy(i - UP) || icy(i + 1) || icy(i - 1) || icy(i + W) || icy(i - W))) return false;
  const fast = cold.at(i);                                      // 0: too warm here. 1: it freezes. 2: it freezes quickly
  if (!fast) return false;
  wake(i);
  const r = rnd(i, 71), j = 1 + r % 5;
  const n = i + D6[j];
  if (!icy(n) || (r >>> 8) % ((j === 1 ? 10 : 1) * (fast > 1 ? 18 : 60))) return false;
  // Against the glacier it becomes part of the glacier, which never falls or floats away. Against clear ice it is clear ice.
  if ((cell[n] & 255) === WALL) { count[WATER]--; count[WALL]++; cell[i] = WALL; wake(i); } else put(i, ICE);
  return true;
}

// Mud sticks to dirt it touches. Half of the next layer of mud sticks too, and the rest slides on.
function clings(i) {
  for (let j = 0; j < 6; j++) if (typeAt(i + D6[j]) === DIRT) return true;
  return typeAt(i - UP) === MUD && typeAt(i - 2 * UP) === DIRT && (cell[i] >>> 18 & 1) === 1;
}

// Dirt beside water turns to mud, and sand to wet sand. One cube of water wets about three of dirt or four of sand.
function soak(i, t) {
  for (let j = 0; j < 6; j++) {
    const n = i + D6[j];
    if (typeAt(n) !== WATER) continue;
    wake(i);
    if (rnd(i, 60) % 6) return false;
    if (rnd(i, 61) % (t === DIRT ? 3 : 4) === 0) put(n, EMPTY);
    put(i, t === DIRT ? MUD : WETSAND);
    return true;
  }
  return false;
}
// Water standing on something wet soaks through to what is still dry underneath.
function seep(i, t) {
  if (typeAt(i + UP) !== WATER) return;
  const dry = t === MUD ? DIRT : SAND;
  let n = i - UP;
  for (let k = 0; k < 12 && typeAt(n) === t; k++) n -= UP;
  if (typeAt(n) !== dry) return;
  wake(i);
  if (rnd(i, 62) % 10) return;
  if (rnd(i, 63) % (t === MUD ? 3 : 4) === 0) put(i + UP, EMPTY);
  put(n, t);
}

// Down, or else diagonally down. Only half the powder grains use the corners, which rounds the piles.
function fall(i, t) {
  const den = DENSITY[t], below = i - UP;
  if (open(below, den)) { swap(i, below); return true; }
  // Every other move needs a lighter cube beside this one, so deep inside a pile there is nothing to try.
  if (!lighter(below, den) && !roomBeside(i, den)) return false;
  let wait = blocked(below, den);
  const s = rnd(i, 2) & 7, corners = KIND[t] !== POWDER || cell[i] >>> 16 & 1, sticks = t === DIRT && (cell[i] >>> 17 & 3) > 0;
  for (let j = 0; j < 8; j++) {
    const q = (s + j) & 7;
    if (q & 1 && !corners) continue;
    const o = D8[q];
    if (t === WETSAND && !(lighter(below + o - UP, den) && lighter(below + o - 2 * UP, den))) continue;     // stands steep, like a sandcastle
    if (sticks && !lighter(below + o - UP, den)) continue;               // dirt only slides down a steep drop, so it piles high
    if (open(i + o, den) && open(below + o, den) && !holds(i, below + o, t)) { swap(i, below + o); return true; }
    if (blocked(i + o, den) || blocked(below + o, den)) wait = true;
  }
  if (wait) wake(i);
  return false;
}

// Cohesion: the top cube of a puddle's edge does not roll down onto dry ground unless more liquid presses on it.
function holds(i, landing, t) {
  const deep = DEEP(t);
  if (deep < 2 || typeAt(i - UP) !== t) return false;
  for (let k = 1, n = i + UP; typeAt(n) === t; k++, n += UP) if (k > deep - 2) return false;     // too much on top of it
  const ground = typeAt(landing - UP);
  return ground !== t && DENSITY[ground] >= DENSITY[t];
}

// How many of the 8 cubes around n (leaving out i itself) are the same liquid.
function company(n, i, t) {
  let k = 0;
  for (let j = 0; j < 8; j++) if (n + D8[j] !== i && typeAt(n + D8[j]) === t) k++;
  return k;
}

// One step towards where more of the same liquid is. Loose drops do the opposite.
function gather(i, t, den, s) {
  const here = company(i, i, t);
  if (isLoose(i)) {                     // a loose drop: rolls just clear of the puddle and stays there
    if (!here || typeAt(i - UP) === t) return 0;
    let out = 0, fewest = here;
    for (let j = 0; j < 8; j++) {
      const o = D8[(s + j) & 7];
      if (!open(i + o, den) || lighter(i + o - UP, den)) continue;
      const k = company(i + o, i, t);
      if (k < fewest) { fewest = k; out = o; }
    }
    return out;
  }
  let best = 0, most = here;
  for (let j = 0; j < 8; j++) {
    const o = D8[(s + j) & 7];
    if (!open(i + o, den) || lighter(i + o - UP, den)) continue;
    const k = company(i + o, i, t);
    if (k > most) { most = k; best = o; }
  }
  if (best || here) return best;
  let near = REACH + 1;                                  // alone: look further for a puddle to join
  for (let j = 0; j < 8; j++) {
    const o = D8[(s + j) & 7];
    let n = 1;
    while (n < near && open(i + o * n, den) && !lighter(i + o * n - UP, den)) n++;
    if (n > 1 && n < near && typeAt(i + o * n) === t) { near = n; best = o; }
  }
  return best;
}

function roomBeside(i, den) {
  for (let j = 0; j < 8; j++) if (lighter(i + D8[j], den)) return true;
  return false;
}

const lifeOf = i => cell[i] >>> 8 & 255;
const setLife = (i, v) => { cell[i] = (cell[i] & 0xFFFF00FF | v << 8) >>> 0; };

function flow(i, t) {
  const d = DENSITY[t];
  if (t === OIL) {                                              // oil clings: the cube that touches the ground stays there, and only what lies on top runs on. So a slick stays where it was spilt, on a slope too
    const u = typeAt(i - UP);
    if (u !== EMPTY && u !== OIL && KIND[u] <= 1) return;
  }
  if (!lighter(i - UP, d) && !roomBeside(i, d)) return;
  const onTop = COHESIVE(t) && typeAt(i - UP) === t;
  const left = COHESIVE(t) && !onTop ? Math.min(lifeOf(i), BUDGET) : lifeOf(i);
  setLife(i, COHESIVE(t) ? GLIDES : BUDGET);
  if (fall(i, t)) return;
  setLife(i, left);
  const den = DENSITY[t], s = rnd(i, 3) & 7;
  let wait = false;
  for (let j = 0; j < 8; j++) {
    const o = D8[(s + j) & 7];
    let n = 1;
    for (; n <= REACH && open(i + o * n, den); n++) {
      if (open(i + o * n - UP, den)) {
        if (holds(i, i + o * n - UP, t)) break;
        swap(i, i + o * n); return;
      }
      if (blocked(i + o * n - UP, den)) wait = true;
    }
    if (n <= REACH && blocked(i + o * n, den)) wait = true;
  }
  const rolling = COHESIVE(t) && left > BUDGET - LOOSE_ROLLS && isLoose(i);
  if (left && !rolling && COHESIVE(t) && !onTop) {
    const o = gather(i, t, den, s);
    setLife(i, left - 1);
    if (o) swap(i, i + o); else wake(i);
    return;
  }
  if (left) {
    // On top of its own liquid a cube keeps one heading for 16 moves, so it crosses even a wide puddle.
    const first = onTop ? (cell[i] >>> 16 & 255) + (left >> 4) * 3 : s;
    for (let j = 0; j < 8; j++) {
      const o = D8[(first + j) & 7];
      if (!open(i + o, den) || (!rolling && COHESIVE(t) && typeAt(i + o - UP) !== t)) continue;
      const far = onTop ? REACH : 1 + rnd(i, 12) % REACH;
      let n = 1;
      while (n < far && open(i + o * (n + 1), den) && (rolling || !COHESIVE(t) || typeAt(i + o * (n + 1) - UP) === t)) n++;
      setLife(i, left - 1);
      swap(i, i + o * n);
      return;
    }
  }
  if (wait) wake(i);
}

// Would a slow liquid move if it were its turn? If not, it can go to sleep.
function canFlow(i, t) {
  const den = DENSITY[t];
  if (lighter(i - UP, den)) return true;
  if (!roomBeside(i, den)) return false;
  const onTop = typeAt(i - UP) === t, left = lifeOf(i);
  if (left && !onTop) return true;
  for (let j = 0; j < 8; j++) {
    const o = D8[j];
    if (left && lighter(i + o, den) && typeAt(i + o - UP) === t) return true;
    for (let n = 1; n <= REACH && lighter(i + o * n, den); n++) if (lighter(i + o * n - UP, den)) { if (holds(i, i + o * n - UP, t)) break; return true; }
  }
  return false;
}

// A cube of glacier melts: one in five leaves water. What it leaves hanging in the air by one face or none goes with it. Bedrock
// does not fall, so without this a melted tunnel is strung with single cubes of ice that stop whoever walks through it.
function thaw(n) {
  unwall(n); if (rnd(n, 77) % 5 === 0) put(n, WATER);
  for (let j = 0; j < 6; j++) {
    const m = n + D6[j]; if ((cell[m] & 255) !== WALL || !cold.ice(m)) continue;
    let held = 0; for (let k = 0; k < 6; k++) { const u = cell[m + D6[k]] & 255; if (u === WALL || SOLID[u]) held++; }
    if (held < 2) thaw(m);
  }
}

// Lights, melts or boils what it touches. Returns true if water put this cube out.
function heat(i, t) {
  for (let j = 0; j < 6; j++) {
    const n = i + D6[j], u = typeAt(n);
    if (u === WATER && t !== BURNOIL) { put(n, STEAM); put(i, t === LAVA ? STONE : SMOKE); return true; }
    if (u === MUD || u === WETSAND) { wake(i); if (rnd(n, 64) % 100 < 3) put(n, u === MUD ? DIRT : SAND); continue; }        // heat dries it
    if (u === WALL && cold !== null && cold.melts(n)) { wake(i); if (rnd(n, 10 + j) % 100 < cold.melt) thaw(n); continue; }      // glacier ice
    if (!BURN[u] && !MELT[u]) continue;
    wake(i);
    const r = rnd(n, 10 + j);
    if (r % 100 < MELT[u]) put(n, u === ACIDICE ? ACID : WATER);
    else if (r % 100 < BURN[u]) {
      if (u === OIL || u === PLASTIC || u === REDP) put(n, BURNOIL);
      else if (u === LEAF) put(n, FIRE);                     // leaves flare up and are gone
      else if (u === TNT) put(n, LIT, FUSE);
      else if (u === GUN && heaped(n)) { put(n, EMBER, 6); booms.push({ i: n, gun: true }); }
      else put(n, EMBER, u === GUN ? 6 + (r >>> 8) % 6 : u === PLANT ? 15 + (r >>> 8) % 20 : -1);
    }
  }
  return false;
}

const ACID_BITES = 5;                 // a cube of acid is spent after this many cubes eaten, on average
function dissolve(i) {
  for (let j = 0; j < 6; j++) {
    const n = i + D6[j], p = DISSOLVE[typeAt(n)];
    if (!p) continue;
    wake(i);
    if (rnd(n, 20 + j) % 100 >= p) continue;
    put(n, EMPTY);
    if (rnd(i, 30) % ACID_BITES === 0) put(i, SMOKE);
    return true;
  }
  return false;
}

function timed(i, t) {
  wake(i);
  const life = lifeOf(i);
  if (t === LIT) {
    if (!life) { booms.push({ i, gun: false }); setLife(i, 255); return; }
    setLife(i, life - 1);
    for (let j = 0; j < 6; j++) if (typeAt(i + D6[j]) === TNT) put(i + D6[j], LIT, life - 1);   // the whole charge goes off together
    return;
  }
  if (!life) {
    put(i, t === STEAM ? WATER : t === EMBER || t === BURNOIL ? FIRE : t === FIRE && rnd(i, 4) % 4 === 0 ? SMOKE : EMPTY);
    return;
  }
  if (t !== EMBER || life < 35 || tick % 9 > 4) setLife(i, life - 1);        // wood glows on for a long time; plants and gunpowder start below 35
  if (t !== SMOKE && t !== STEAM && heat(i, t)) return;
  const above = i + UP;
  if (t === EMBER || t === BURNOIL) {
    if (typeAt(above) === EMPTY && rnd(i, 5) % 100 < (t === BURNOIL ? 15 : 35)) put(above, FIRE);
    if (t === BURNOIL) fall(i, t);
    return;
  }
  const r = rnd(i, 6), o = D8[r & 7];
  if (r & 8 ? rise(i, above + o) || rise(i, above) : rise(i, above) || rise(i, above + o)) return;
  rise(i, above - o) || rise(i, i + o);
}

function rise(i, n) {
  const u = typeAt(n);
  if ((u !== EMPTY && u !== WATER && u !== OIL && u !== ACID) || fresh(n)) return false;
  swap(i, n);
  return true;
}

function grow(i) {
  let wet = false;
  for (let j = 0; j < 6; j++) if (typeAt(i + D6[j]) === WATER) wet = true;
  if (!wet) return;
  wake(i);
  const n = i + D6[rnd(i, 8) % 6];
  if (typeAt(n) === WATER && rnd(i, 9) % 4 === 0) put(n, PLANT);
}

// ---- Building the map ----

function clear() {
  cell.fill(0); count.fill(0); stamped.fill(-1); tick = now = 0; recount.fill(1);
  vessels.length = 0; piece.fill(0); chunks = []; bodies = []; bodyById.clear(); calm.clear(); kicks.clear(); booms = []; debris = []; bangs = nextPiece = 0; lastPress = 0; pressGap = 4; lastAwake.fill(0); solidsChanged = true; lastSearch = -100;
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++)
    if (!x || !y || !z || x === W - 1 || y === H - 1 || z === D - 1) cell[at(x, y, z)] = WALL;
  count[EMPTY] = (W - 2) * (H - 2) * (D - 2); count[WALL] = N - count[EMPTY];
  awake.fill(1); next.fill(1);
}

// Fills from the first corner up to, but not including, the second.
function box(x0, y0, z0, x1, y1, z1, t) {
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) put(at(x, y, z), t);
}

const hollow = (i, t) => { if (typeAt(i) === WALL) { count[WALL]--; count[EMPTY]++; cell[i] = EMPTY; } put(i, t); };

// ---- The brush ----

const LOOSE = t => KIND[t] === POWDER || KIND[t] === LIQUID;
function stroke(b) {
  const r = b.r, r2 = (r + 0.3) ** 2;
  for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y + z * z > r2) continue;
    const X = b.x + x, Y = b.y + y, Z = b.z + z;
    if (X < 1 || Y < 1 || Z < 1 || X > W - 2 || Y > H - 2 || Z > D - 2) continue;
    const i = at(X, Y, Z), u = typeAt(i);
    if (b.erase) { if (u !== EMPTY) put(i, EMPTY); continue; }
    if (u === b.t || (u !== EMPTY && u !== SMOKE && u !== STEAM && u !== FIRE)) continue;
    // Loose things pour as a sprinkle, solids are laid down whole.
    if (!SOLID[b.t] && rnd(i, 60 + b.n % 97) % 100 >= (LOOSE(b.t) ? 25 : 50)) continue;
    put(i, b.t);
  }
}

// ---- Building blocks ----
// Lays down a whole shape of one material. `mask` says which cubes of the box are filled; without it, all are.
// It needs room: gases and liquids make way, anything else stops it.
// Glued blocks join what they touch, as anything you draw does. Loose ones stay separate pieces, held only by their weight.
function place({ x, y, z, w, h, d, t, mask, loose }) {
  if (x < 1 || y < 1 || z < 1 || x + w > W - 1 || y + h > H - 1 || z + d > D - 1) return false;
  const cells = [], wet = [];
  for (let Y = y; Y < y + h; Y++) for (let Z = z; Z < z + d; Z++) for (let X = x; X < x + w; X++) {
    if (mask && !mask[X - x + w * (Z - z + d * (Y - y))]) continue;
    const i = at(X, Y, Z);
    if (!passable(i)) return false;
    cells.push(i); if (isLiquid(typeAt(i))) wet.push(i, cell[i]);
  }
  const id = loose ? (nextPiece = nextPiece % 65535 + 1) : 0;
  for (const i of cells) { put(i, t); piece[i] = id; }
  if (loose) calm.set(id, { n: cells.length, touches: 1e9 });              // never welds, and is weighed like any other piece
  for (let k = 0; k < wet.length; k += 2) {                                 // the liquid that was there goes on top
    let i = wet[k];
    while (i < N - UP && typeAt(i) !== EMPTY && typeAt(i) !== WALL) i += UP;
    if (typeAt(i) === EMPTY) put(i, wet[k + 1] & 255);
  }
  solidsChanged = true;
  return true;
}

// ---- Streams ----
// Used for acid spit, burning oil and anything else that is thrown as a stream of cubes.

// Throws n cubes from its tip in an arc that comes down at the target. arc: 0 = nearly straight, higher = a lob.
const jetRoom = 1500;                    // cubes from the wand in the air at a time, so a blast still has room for its own
function spray({ from, to, t, n, arc = 0, seed = 0 }) {
  const [x, y, z] = from;
  if (x < 1 || y < 1 || z < 1 || x >= W - 1 || y >= H - 1 || z >= D - 1 || !airy(at(Math.floor(x), Math.floor(y), Math.floor(z)))) return;
  const dx = to[0] - x, dy = to[1] - y, dz = to[2] - z, far = Math.hypot(dx, dy, dz), g = .045;
  const top = Math.max(dy, 0) + .5 + far * (.04 + arc * .012), T = Math.max(3, Math.round(Math.sqrt(2 * top / g) + Math.sqrt(2 * (top - dy) / g)));
  const vx = dx / T, vy = dy / T + g * (T + 1) / 2, vz = dz / T;
  if (t === ACID) spilt(to[0], to[1], to[2], 11);
  for (let k = 0; k < n && debris.length < jetRoom; k++) {
    const r = rnd(k + seed * 131, 71), s = (r >>> 24) / 256, wild = b => ((r >>> b & 63) - 31.5) / 32 * (.012 + .45 / T);
    const p = { t, jet: true, x: x + vx * s, y: y + vy * s, z: z + vz * s, vx: vx + wild(0), vy: vy + wild(6), vz: vz + wild(12) };
    if (!airy(at(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))) continue;
    count[t]++; debris.push(p);
  }
}
// Grains that land on him slide off to the side instead of filling him up. Nothing happens, and nothing wakes, when he stands clear.
function shove([X, Y, Z, half = 1.9, tall = 8]) {
  for (let y = Math.max(1, Math.floor(Y)); y < Math.min(H - 1, Y + tall); y++) for (let z = Math.floor(Z - half); z <= Z + half; z++) for (let x = Math.floor(X - half); x <= X + half; x++) {
    if (x < 1 || z < 1 || x > W - 2 || z > D - 2) continue;
    const i = at(x, y, z);
    if (KIND[typeAt(i)] !== POWDER) continue;
    const turn = Math.atan2(z + .5 - Z, x + .5 - X);
    look: for (const a of [0, .6, -.6, 1.3, -1.3, 2.2, -2.2, 3.1]) for (let d = 3; d < 5; d++) {
      const u = Math.floor(X + Math.cos(turn + a) * d), v = Math.floor(Z + Math.sin(turn + a) * d);
      if (u < 1 || v < 1 || u > W - 2 || v > D - 2) continue;
      const j = at(u, y, v);
      if (typeAt(j) === EMPTY) { swap(i, j); break look; }
    }
  }
}

// ---- The shooter ----
// What the game (game.js) asks of the cubes: bullets, blows, blasts, beams, ice and gore. All of it happens between two ticks.

let events = [];                       // blasts since the page last heard, so it can hurt, shake and sound
// How well a material stands up to a hit: 1 never breaks, 0 always does.
const HARD = Float32Array.of(0, 1, .62, .3, 0, 0, .35, 0, 0, 0, 0, 0, .2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .95, 0, .9, .93, .25, 0, 0, .95, .25, 0, 1, .2, .2, .4, .25, .35, 0);
const inside = (x, y, z) => x >= 1 && y >= 1 && z >= 1 && x < W - 1 && y < H - 1 && z < D - 1;
// Bedrock never breaks, unless a level says that some of it can (level three's temple is cut from it). softWall(i): may this
// cube of bedrock break? It is then as hard as SOFT_HARD to a blow and as SOFT_TOUGH to a blast. It still never falls.
let softWall = null, SOFT_HARD = .62, SOFT_TOUGH = 2;
const crumbles = i => softWall !== null && softWall(i);
function unwall(i) { count[WALL]--; count[EMPTY]++; cell[i] = EMPTY; piece[i] = 0; if (SOLID[cell[i + (1 << YS)] & 255]) solidsChanged = true; wake(i); }      // whatever stood on it may stand on nothing now

// A cube leaves the grid and flies.
function fling(i, t, vx, vy, vz) {
  put(i, EMPTY);
  if (debris.length >= MAX_DEBRIS) return;
  count[t]++;
  debris.push({ t, x: (i & XM) + .5, y: (i >> YS) + .5, z: (i >> XB & ZM) + .5, vx, vy, vz });
}

// A shove on whatever piece owns cube i: a tumbling body is nudged, a loose piece at rest is set going.
function shoveOn(i, d, force) {
  const id = piece[i];
  if (!id) return;
  const b = bodyById.get(id);
  if (b) { nudge(b, d[0] * force, d[1] * force, d[2] * force, (i & XM) + .5 - b.p[0], (i >> YS) + .5 - b.p[1], (i >> XB & ZM) + .5 - b.p[2]); b.still = false; return; }
  const c = chunks.find(c => c.id === id);
  if (!c || c.cells.length < SMALLEST || c.cells.length > LARGEST) return;
  let m = 0; const skip = Math.max(1, c.cells.length >> 6);
  for (let k = 0; k < c.cells.length; k += skip) m += WEIGHT[typeAt(c.cells[k])] * skip;
  const k = Math.min(.7, force / Math.max(1, m)), old = kicks.get(id), r = rnd(i, 80), spin = b => ((r >>> b & 255) - 127.5) / 2200;
  const v = old ? old.v : [0, 0, 0];
  v[0] += d[0] * k; v[1] += d[1] * k + k * .35; v[2] += d[2] * k;
  kicks.set(id, { v, w: old ? old.w : [spin(0), spin(8), spin(16)] });
  wake(i); c.rest = 0;
}

// Breaks cubes within r of a point and throws them along d. The chance for each falls with its distance and its hardness.
// only: the hardest material this blow can break (teeth only break soft things).
function smash({ x, y, z, r = 1.3, d = [0, 1, 0], force = .4, chance = 1, only = 1, push = 0 }) {
  const R = Math.ceil(r), X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z);
  let broke = 0;
  for (let Y = -R; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    const far = Math.hypot(X, Y, Z);
    if (far > r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
    const i = at(X0 + X, Y0 + Y, Z0 + Z);
    let t = typeAt(i);
    const rock = t === WALL;
    if (t === EMPTY || (rock && !crumbles(i)) || (KIND[t] === TIMED && t !== EMBER)) continue;
    if (push && piece[i]) shoveOn(i, d, push);
    if (t === TNT) { put(i, LIT, 4 + rnd(i, 82) % 6); continue; }
    if (t === GLASS) { shatterGlass(X0 + X, Y0 + Y, Z0 + Z, 3, d); continue; }
    const hard = rock ? SOFT_HARD : HARD[t];
    if (hard > only) continue;
    const q = rnd(i, 83 + tick % 17);
    if (q % 1000 >= chance * (1 - far / (r + .5)) * (1 - hard) * 1000) continue;
    broke++;
    if (rock) { unwall(i); if (q >>> 26 & 1) { put(i, SMOKE); continue; } t = cold !== null && cold.ice(i) ? ICE : STONE; }      // bedrock: half goes to dust, the rest flies as stone
    const wild = b => ((q >>> b & 63) - 31.5) / 110;
    if ((q >>> 26 & 3) === 0 && KIND[t] !== LIQUID) put(i, t === STONE || t === BONE ? SMOKE : EMPTY);       // some just crumble to dust
    else fling(i, t === EARTH || t === TURF ? DIRT : t, d[0] * force + wild(8), Math.abs(d[1] * force) * .5 + .12 + Math.abs(wild(14)), d[2] * force + wild(20));
  }
  return broke;
}

// What a bullet goes straight through, a few cubes of it (world.js has the same list for the page).
const PIERCED = new Uint8Array(NAMES.length); for (const t of [WOOD, ICE, PLANT, GLASS, DIRT, PLASTIC, TURF, REDP, EARTH, LEAF, COMB, HUSK, BONE, SNOW]) PIERCED[t] = 1;
// One bullet. c: the cube it hit, d: its direction, n: the side it hit.
function shoot({ c: [x, y, z], d, n, power = 1, deep = 0 }) {
  if (!inside(x, y, z)) return;
  const i = at(x, y, z), t = typeAt(i), out = [n[0] * .8 - d[0] * .2, n[1] * .8 - d[1] * .2, n[2] * .8 - d[2] * .2];
  blow(x, y, z, d[0], d[2]);
  shoveOn(i, d, 24 * power);
  if (t === PLASTIC || t === REDP) {                            // straight through plastic, and on into what is behind it
    let px = x + .5, py = y + .5, pz = z + .5, j = i;
    for (let k = 0; k < 5; k++) {
      const u = typeAt(j);
      if (u === PLASTIC || u === REDP) rnd(j, 86) & 1 ? put(j, EMPTY) : fling(j, u, d[0] * .5, .2, d[2] * .5);
      else if (u !== EMPTY) { if (u !== WALL) smash({ x: px, y: py, z: pz, r: 1.3, d: out, chance: power * .7 }); break; }
      px += d[0]; py += d[1]; pz += d[2];
      if (!inside(Math.floor(px), Math.floor(py), Math.floor(pz))) break;
      j = at(Math.floor(px), Math.floor(py), Math.floor(pz));
    }
    return;
  }
  const broke = t === WALL && !crumbles(i) ? 0 : smash({ x: x + .5, y: y + .5, z: z + .5, r: 1.3 + .4 * power, d: out, force: .35, chance: power });
  // deep: the bullet went on through this many cubes of something soft (the page found the way out): they go with it.
  for (let k = 0; k <= deep; k++) {
    const X = Math.floor(x + .5 + d[0] * k), Y = Math.floor(y + .5 + d[1] * k), Z = Math.floor(z + .5 + d[2] * k);
    if (!inside(X, Y, Z)) break;
    const j = at(X, Y, Z), u = typeAt(j);
    if (PIERCED[u]) fling(j, u === EARTH || u === TURF ? DIRT : u, d[0] * .3 + out[0] * .1, .15, d[2] * .3 + out[2] * .1);
  }
  const f = at(x + n[0], y + n[1], z + n[2]);
  if (inside(x + n[0], y + n[1], z + n[2]) && typeAt(f) === EMPTY) {
    if (HARD[t] > .8 && !broke) put(f, FIRE, 2);                // a spark
    else if ((t === STONE || t === WALL || t === BONE) && rnd(i, 87 + tick) % 3 === 0) put(f, SMOKE, 20);     // dust
  }
}

// Glass does not chip: the pane around the hit breaks up and falls.
function shatterGlass(x, y, z, r, d) {
  const R = Math.ceil(r);
  for (let Y = -R; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    if (X * X + Y * Y + Z * Z > r * r || !inside(x + X, y + Y, z + Z)) continue;
    const i = at(x + X, y + Y, z + Z);
    if (typeAt(i) !== GLASS) continue;
    const q = rnd(i, 88 + tick % 5), wild = b => ((q >>> b & 63) - 31.5) / 140;
    if (q % 10 < 4) put(i, EMPTY); else fling(i, GLASS, d[0] * .25 + wild(8), .05 + wild(14), d[2] * .25 + wild(20));
  }
}

// The hot end of a beam: lights what burns, melts ice, boils water, and leaves a flame in the open.
function burn({ c: [x, y, z], n = [0, 1, 0] }) {
  if (!inside(x, y, z)) return;
  const i = at(x, y, z), t = typeAt(i), r = rnd(i, 84 + tick % 11);
  if (t === WALL && cold !== null && cold.melts(i)) thaw(i);
  else if (t === ICE || t === SNOW) put(i, WATER);
  else if (t === ACIDICE) put(i, ACID);
  else if (t === WATER) put(i, STEAM);
  else if (t === OIL || t === PLASTIC || t === REDP) put(i, BURNOIL);
  else if (t === TNT) put(i, LIT, FUSE);
  else if (t === LEAF) put(i, FIRE);
  else if (t === HUSK) put(i, EMBER);                      // dry husk catches every time
  else if (BURN[t] && r % 100 < 30) put(i, EMBER, t === PLANT ? 15 + (r >>> 8) % 20 : -1);
  const f = [x + n[0], y + n[1], z + n[2]];
  if (inside(...f) && typeAt(at(...f)) === EMPTY) put(at(...f), FIRE);
}

// A ball of one material in whatever room there is: ice from the ice gun. Water it touches freezes too.
// Digging: loose ground in an upright drum (r round, h high, from y up) is simply gone. Nothing else is touched. (The page shows the dirt flying.)
function dig({ x, y, z, r, h, d = [0, 0, 0] }) {
  const R = Math.ceil(r), X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z);
  for (let Y = 0; Y < h; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    if (Math.hypot(X, Z) > r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
    const i = at(X0 + X, Y0 + Y, Z0 + Z), t = typeAt(i);
    if (t === EARTH || t === TURF || t === DIRT || t === MUD || t === SAND || t === WETSAND || t === LEAF || t === GORE || t === COMB || t === HUSK) put(i, EMPTY);
  }
}
// Plasma is hotter than fire. The sand or glass it strikes is gone, and what is left in the hole burns for a moment; the sand
// touching the hole fuses into glass. So a second shot goes through the glass the first one made, and glazes the sand behind it.
// r: how far round the cube struck is burnt away (0: that cube alone).
function plasma({ c: [x, y, z], r = 0 }) {
  if (!inside(x, y, z)) return;
  const R = r + 1, gone = [];
  for (let Y = -R; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    if (!inside(x + X, y + Y, z + Z)) continue;
    const i = at(x + X, y + Y, z + Z), t = typeAt(i), d = X * X + Y * Y + Z * Z;
    if (d <= r * r) { if (t === SAND || t === WETSAND || t === GLASS) gone.push(i); }
    else if (t === SAND || t === WETSAND) put(i, GLASS);
  }
  for (const i of gone) put(i, FIRE);
}
function fill({ x, y, z, r, t, only }) {
  if (t === ACID && only === undefined) spilt(x, y, z, Math.ceil(r) + 7);
  const R = Math.ceil(r), X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z);
  for (let Y = -R; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    const far = Math.hypot(X, Y, Z);
    if (far > r || !inside(X0 + X, Y0 + Y, Z0 + Z)) continue;
    const i = at(X0 + X, Y0 + Y, Z0 + Z), u = typeAt(i);
    if (only !== undefined) { if (u === only) put(i, t); continue; }      // swap one material for another
    if (u === WATER || u === FIRE || u === STEAM || u === SMOKE || (u === EMPTY && rnd(i, 89) % 100 < 100 - 60 * far / r)) put(i, t);
    else if (t === ICE && (u === LAVA || u === BURNOIL || u === EMBER)) put(i, u === LAVA ? STONE : SMOKE);
  }
}

// What a spitter or a flyer carried spills where it dies. It eats a shallow dish into the ground under the spot and bakes the dish
// to a crust that acid cannot eat, so the pool stands in it. After a quarter of a minute or so the acid has boiled away; the
// crust stays. air: it died on the wing, and the pool is on the ground under where it flew.
const pools = [];
function pool({ x, y, z, r = 4.2, air }) {
  const X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z), cols = [], baked = t => t === TURF || t === EARTH || t === DIRT || t === SAND || t === MUD || t === WETSAND || t === CRUST;
  let floor = 99;
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
    const far = Math.hypot(a, b);
    if (far > r) continue;
    for (let Y = Math.min(H - 3, Y0 + 3); Y >= Math.max(2, Y0 - (air ? 44 : 6)); Y--) {
      if (!inside(X0 + a, Y, Z0 + b)) break;
      const t = typeAt(at(X0 + a, Y, Z0 + b));
      if (t === EMPTY || KIND[t] > 1 || t === LEAF) continue;
      if (baked(t)) { cols.push([X0 + a, Y, Z0 + b, far]); if (far <= r - 1.2) floor = Math.min(floor, Y - 1); }
      break;
    }
  }
  if (floor > 90) { if (air) fill({ x, y, z, r: 2.1, t: ACID }); return; }       // nothing under it that acid can pool on
  for (const [X, top, Z, far] of cols) {
    const rim = far > r - 1.2;
    for (let Y = Math.max(1, floor); Y <= top; Y++) {
      const i = at(X, Y, Z), t = typeAt(i);
      if (!baked(t)) continue;
      put(i, rim || Y === floor ? CRUST : Y === floor + 1 ? ACID : EMPTY);
    }
  }
  if (air) fill({ x, y, z, r: 1.4, t: ACID });                                    // a little of it is seen to fall; leaves in the way eat that
  pools.push({ x: X0, y: floor, z: Z0, born: tick });
}
// The dish holds for a few seconds and then gives way: its crust is earth again, and the acid eats down through it.
const DISH_HOLDS = 240;
function poolTick() {
  for (let k = pools.length - 1; k >= 0; k--) {
    const p = pools[k];
    if (p.born > tick) { pools.splice(k, 1); continue; }           // left over from a map that has been built again
    if (tick < p.born + DISH_HOLDS) continue;
    for (let Y = Math.max(1, p.y); Y <= p.y + 6; Y++) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      if (!inside(p.x + a, Y, p.z + b)) continue;
      const i = at(p.x + a, Y, p.z + b);
      if (typeAt(i) === CRUST) put(i, EARTH);
    }
    spilt(p.x, p.y, p.z, 10);
    pools.splice(k, 1);
  }
  spillTick();
}
// Acid that was thrown, spat or spilt eats what it can reach. What is then left lying a cube deep on something it cannot eat
// boils off, ten seconds after it landed, a few cubes a tick. A pond deeper than that keeps all but its shallow edge.
const spills = [], SPILL_LASTS = 600, SPILL_BOILS = 240;
function spilt(x, y, z, r) {
  x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
  for (const q of spills) if (Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5 && Math.abs(q.y - y) < 6 && q.r >= r) { q.at = tick + SPILL_LASTS; return; }      // the same puddle, topped up
  if (spills.length < 60) spills.push({ x, y, z, r, born: tick, at: tick + SPILL_LASTS });
}
function spillTick() {
  for (let k = spills.length - 1; k >= 0; k--) {
    const p = spills[k];
    if (p.born > tick) { spills.splice(k, 1); continue; }
    if (tick < p.at) continue;
    let gone = 0;
    for (let Y = Math.min(H - 3, p.y + 4); Y >= Math.max(2, p.y - 14) && gone < 4; Y--) for (let a = -p.r; a <= p.r && gone < 4; a++) for (let b = -p.r; b <= p.r && gone < 4; b++) {
      if (!inside(p.x + a, Y, p.z + b)) continue;
      const i = at(p.x + a, Y, p.z + b);
      if (typeAt(i) === ACID && typeAt(i - UP) !== ACID && airy(i + UP)) { put(i, rnd(i, 62) % 3 ? EMPTY : SMOKE); gone++; }
    }
    if (!gone || tick > p.at + SPILL_BOILS) spills.splice(k, 1);
  }
}

// ---- Drums and tanks ----
// Things that stand about near the fights with something in them. oil: a drum with a strip of glass, its spill burns. acid: a
// glass carboy. cold: a coolant tank, which freezes what it spills on. power: a stack of batteries, which arcs. water: a tower of
// water on legs. urn: a smaller tank of water, for decks where a tower has no room.
// Each has a size, the cube that belongs at (a, y, b), and how many cubes of its casing must go before it counts as broken.
// The page is told when one breaks (see onVessel in game.js): what is in the cubes spills by itself, and the page does the rest.
const edge5 = (a, b) => (a === 0 || a === 4) && (b === 0 || b === 4), side5 = (a, b) => a === 0 || a === 4 || b === 0 || b === 4;
const VESSELS = {
  oil: { w: 5, h: 7, d: 5, breaks: 3, cube: (a, y, b) => edge5(a, b) ? 0 : side5(a, b) ? (y === 1 || y === 5 ? DARK : y === 3 ? GLASS : PLASTIC) : y === 0 || y === 6 ? PLASTIC : OIL },
  acid: { w: 5, h: 6, d: 5, breaks: 3, cube: (a, y, b) => y === 0 || y === 5 ? (edge5(a, b) ? 0 : PLASTIC) : side5(a, b) ? GLASS : ACID },
  cold: { w: 5, h: 8, d: 5, breaks: 4, cube: (a, y, b) => y === 0 || y === 7 ? METAL : edge5(a, b) ? METAL : side5(a, b) ? GLASS : ICE },
  power: { w: 5, h: 6, d: 5, breaks: 4, cube: (a, y, b) => y === 0 || y === 5 || edge5(a, b) ? DARK : side5(a, b) ? (y === 3 ? DARK : GLASS) : CORE },
  urn: { w: 6, h: 8, d: 6, breaks: 4, cube: (a, y, b) => y === 0 || y === 7 ? PLASTIC : a === 0 || a === 5 || b === 0 || b === 5 ? GLASS : y < 6 ? WATER : 0 },
  water: { w: 9, h: 15, d: 9, breaks: 4, cube: (a, y, b) => {
    if (y < 8) return (a === 1 || a === 2 || a === 6 || a === 7) && (b === 1 || b === 2 || b === 6 || b === 7) ? WOOD : 0;
    const out = Math.max(Math.abs(a - 4), Math.abs(b - 4)), cut = Math.abs(a - 4) + Math.abs(b - 4);
    return cut > 6 ? 0 : y === 8 || y === 14 ? WOOD : out === 4 || cut === 6 ? (y === 9 || y === 13 ? DARK : WOOD) : y < 13 ? WATER : 0;
  } }
};
const vessels = [];
// Stands one on the ground at x, z (its corner), looking for that ground from just over y downward. A gap under it is made up with
// what the ground is made of. Returns false, and stands nothing, where there is no room.
function vessel(kind, x, z, y) {
  const V = VESSELS[kind], tops = [];
  let base = 0;
  for (let b = 0; b < V.d; b++) for (let a = 0; a < V.w; a++) {
    let Y = y + 3;
    while (Y > y - 5 && typeAt(at(x + a, Y, z + b)) === EMPTY) Y--;
    if (Y === y + 3 || Y === y - 5) return false;                // something in the way, or no ground
    tops.push(Y + 1); base = Math.max(base, Y + 1);
  }
  for (let Y = base; Y < base + V.h + 1; Y++) for (let b = 0; b < V.d; b++) for (let a = 0; a < V.w; a++) if (!inside(x + a, Y, z + b) || typeAt(at(x + a, Y, z + b)) !== EMPTY) return false;
  for (let b = 0, k = 0; b < V.d; b++) for (let a = 0; a < V.w; a++, k++) if (V.cube(a, 0, b)) for (let Y = tops[k]; Y < base; Y++) { const u = typeAt(at(x + a, tops[k] - 1, z + b)); put(at(x + a, Y, z + b), u === WALL || KIND[u] > 1 ? STONE : u); }
  const id = nextPiece = nextPiece % 65535 + 1, shell = [];
  let n = 0;
  for (let Y = 0; Y < V.h; Y++) for (let b = 0; b < V.d; b++) for (let a = 0; a < V.w; a++) {
    const t = V.cube(a, Y, b), i = at(x + a, base + Y, z + b);
    if (!t) continue;
    put(i, t);
    if (SOLID[t]) { piece[i] = id; n++; if (t !== ICE && t !== CORE && (kind !== 'water' || Y >= 8)) shell.push(i, t); }
  }
  calm.set(id, { n, touches: 1e9 });
  vessels.push({ kind, x: x + V.w / 2, y: base + (kind === 'water' ? 10 : V.h / 2), z: z + V.d / 2, base, shell, breaks: V.breaks });
  solidsChanged = true;
  return true;
}
// A level's whole list: [kind, x, z, y]. Returns those that found no room.
function standVessels(list) { return list.filter(v => !vessel(...v)); }
function vesselTick() {
  if (tick % 6) return;
  for (let k = vessels.length - 1; k >= 0; k--) {
    const v = vessels[k];
    let gone = 0;
    for (let n = 0; n < v.shell.length && gone < v.breaks; n += 2) if (typeAt(v.shell[n]) !== v.shell[n + 1]) gone++;
    if (gone < v.breaks) continue;
    vessels.splice(k, 1);
    const X = Math.floor(v.x), Y = Math.floor(v.base), Z = Math.floor(v.z);
    if (v.kind === 'acid') spilt(v.x, v.y, v.z, 14);
    else if (v.kind === 'power') { for (let y = Y; y < Y + 6; y++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (typeAt(at(X + a, y, Z + b)) === CORE) put(at(X + a, y, Z + b), DARK); }      // the glow goes out of it
    else if (v.kind === 'cold') {                                // flames go out, water turns to ice, and the floor round it gets a skin of ice
      for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) {
        const far = Math.hypot(a, b);
        if (far > 7) continue;
        let skin = far < 5.5 || rnd(a * 31 + b, 64) % 100 < 50;
        for (let y = Y + 7; y > Y - 4; y--) {
          if (!inside(X + a, y, Z + b)) break;
          const i = at(X + a, y, Z + b), t = typeAt(i);
          if (t === FIRE || t === EMBER || t === BURNOIL) put(i, SMOKE);
          else if (t === WATER) { put(i, ICE); skin = false; }
          else if (t !== EMPTY && KIND[t] < 2) { if (skin && y < Y + 2 && typeAt(i + UP) === EMPTY) put(i + UP, ICE); break; }
        }
      }
    }
    events.push({ vessel: v.kind, x: v.x, y: v.y, z: v.z });
  }
}

// Cubes thrown out from a point: what is left of a creature, or sparks of metal from a machine.
function gibs({ x, y, z, n, t = GORE, v = [0, 0, 0], wide = .3, size = 1.5 }) {
  for (let k = 0; k < n && debris.length < MAX_DEBRIS; k++) {
    const r = rnd(k * 31 + n, 85 + tick % 251), q = rnd(k * 17 + n, 90 + tick % 241), u = b => (r >>> b & 255) / 127.5 - 1, w = b => (q >>> b & 255) / 127.5 - 1;
    const px = x + u(0) * size, py = y + u(8) * size, pz = z + u(16) * size;
    if (!inside(Math.floor(px), Math.floor(py), Math.floor(pz)) || !airy(at(Math.floor(px), Math.floor(py), Math.floor(pz)))) continue;
    count[t]++;
    debris.push({ t, x: px, y: py, z: pz, vx: v[0] + w(0) * wide, vy: v[1] + .1 + Math.abs(w(8)) * wide, vz: v[2] + w(16) * wide });
  }
}

// The marshal's blow through a puddle: the liquid in reach ahead of the feet is flung forward as a spray that comes down about
// fifteen cubes on. d: the way, level. hot: an overheated gun lights the oil it throws. The page is told what flew (see onSplash).
const SPLASH_MOST = 90, FLUID = new Uint8Array(NAMES.length); for (const t of [WATER, OIL, LAVA, ACID, BURNOIL]) FLUID[t] = 1;
function splash({ x, y, z, d, hot }) {
  const found = [], n = new Int32Array(NAMES.length);
  for (let Y = 5; Y >= -3; Y--) for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
    const px = Math.floor(x + d[0] * 4.5) + a, py = Math.floor(y) + Y, pz = Math.floor(z + d[2] * 4.5) + b;
    if (!inside(px, py, pz) || a * a + b * b > 27) continue;
    const i = at(px, py, pz);
    if (FLUID[typeAt(i)]) found.push(i);      // from the top down
  }
  if (found.length < 4) return;
  const lift = Math.floor(y) + 2;
  for (let k = 0; k < found.length && k < SPLASH_MOST && debris.length < jetRoom; k++) {
    const i = found[k], r = rnd(i, 63), u = (r & 255) / 127.5 - 1, v = (r >>> 8 & 255) / 255, w = (r >>> 16 & 255) / 127.5 - 1;
    let t = typeAt(i);
    const px = (i & XM) + .5, pz = (i >> XB & ZM) + .5; let py = (i >> YS) + .5;
    put(i, EMPTY);
    if (hot && t === OIL) t = BURNOIL;
    while (py < lift + 2 && !airy(at(Math.floor(px), Math.floor(py), Math.floor(pz)))) py++;      // out over the rim of the puddle
    if (!airy(at(Math.floor(px), Math.floor(py), Math.floor(pz)))) { put(i, t); continue; }
    n[t]++; count[t]++;
    debris.push({ t, jet: true, x: px, y: py, z: pz, vx: d[0] * (.42 + .24 * v) - d[2] * u * .14, vy: .42 + .14 * w, vz: d[2] * (.42 + .24 * v) + d[0] * u * .14 });
  }
  let most = 0; for (let t = 1; t < n.length; t++) if (n[t] > n[most]) most = t;
  if (!most) return;
  if (most === ACID) spilt(x + d[0] * 15, y, z + d[2] * 15, 12);
  events.push({ splash: most, n: n[most], x, y, z, dx: d[0], dz: d[2] });
}

// The kinetic pulse: throws loose pieces, rubble and grains away from a point. Nothing that is fixed breaks.
// d: if given, only what lies within a cone around that direction.
function pulse({ x, y, z, r, d, force = 1 }) {
  const within = (px, py, pz) => {
    const ax = px - x, ay = py - y, az = pz - z, far = Math.hypot(ax, ay, az) || 1;
    if (far > r || (d && far > 3 && (ax * d[0] + ay * d[1] + az * d[2]) / far < .45)) return null;
    return [ax / far, ay / far + .35, az / far, 1 - far / (r + 1)];
  };
  for (const b of bodies) {
    const a = within(b.p[0], b.p[1], b.p[2]);
    if (a) { const k = force * .9 * a[3]; b.v[0] += a[0] * k; b.v[1] += a[1] * k; b.v[2] += a[2] * k; b.still = false; }
  }
  for (const c of chunks) {
    if (!c.id || c.cells.length < SMALLEST || c.cells.length > 4000) continue;
    const i = c.cells[c.cells.length >> 1], a = within((i & XM) + .5, (i >> YS) + .5, (i >> XB & ZM) + .5);
    if (!a) continue;
    let m = 0; const skip = Math.max(1, c.cells.length >> 6);
    for (let k = 0; k < c.cells.length; k += skip) m += WEIGHT[typeAt(c.cells[k])] * skip;
    const k = force * Math.min(.9, 260 / m) * a[3];
    kicks.set(c.id, { v: [a[0] * k, a[1] * k, a[2] * k], w: [a[2] * .04, 0, -a[0] * .04] });
    wake(i); c.rest = 0;
  }
  const R = Math.ceil(r);                                       // grains and small rubble on the surface fly too
  for (let Y = -3; Y <= R; Y++) for (let Z = -R; Z <= R; Z++) for (let X = -R; X <= R; X++) {
    const px = Math.floor(x) + X, py = Math.floor(y) + Y, pz = Math.floor(z) + Z;
    if (!inside(px, py, pz)) continue;
    const i = at(px, py, pz), t = typeAt(i);
    if (!(KIND[t] === POWDER || (SOLID[t] && piece[i] && !bodyById.has(piece[i]))) || !airy(i + UP)) continue;
    const a = within(px + .5, py + .5, pz + .5);
    if (!a || rnd(i, 91 + tick % 7) % 100 > (KIND[t] === POWDER ? 22 : 70) * a[3]) continue;
    const k = force * (.5 + .6 * a[3]);
    fling(i, t, a[0] * k, a[1] * k * .8 + .15, a[2] * k);
  }
}

const COMMANDS = { shoot, smash, burn, plasma, fill, pool, dig, gibs, pulse, splash, spray, boom: b => { direct.push({ ...b, r0: b.r, r: b.exact ? b.r : Math.min(30, b.r * BLAST_SCALE) }); blow(b.x, b.y, b.z, 0, 0); }, door: () => { lowerRamp(); }, gate: () => { openGate(); }, bridge: () => { runBridge(); }, dome: () => { dropDome(); }, pod: m => { if (typeof standPod === 'function') standPod(m); }, beacon: () => { lightBeacon(); }, shove };
function command(m) { const f = COMMANDS[m.k]; if (f) f(m); }

// ---- Handing the picture to the page ----

// vox: material and shade of every cube. info: per 8-cube brick: something here, glow, awake, spare.
const vox = new Uint8Array(N * 2), info = new Uint8Array(BW * BD * (H >> 3) * 4), dirty = new Uint8Array(CHUNKS).fill(1);
let changed = [];                                        // blocks whose picture changed since the page last took it
const onGlass = i => { const x = i & XM, z = i >> XB & ZM, y = i >> YS; return !x || !y || !z || x === W - 1 || y === H - 1 || z === D - 1; };
function refresh() {
  for (let k = 0; k < CHUNKS; k++) {
    if (!dirty[k]) continue;
    changed.push(k);
    const cx = k % CW, cz = (k / CW | 0) % CD, cy = k / (CW * CD) | 0;
    for (let b = 0; b < 8; b++) {
      const bx = cx * 2 + (b & 1), bz = cz * 2 + (b >> 1 & 1), by = cy * 2 + (b >> 2);
      let some = 0, glow = 0;
      for (let y = by * 8; y < by * 8 + 8; y++) for (let z = bz * 8; z < bz * 8 + 8; z++) {
        const row = at(bx * 8, y, z);
        for (let i = row; i < row + 8; i++) {
          const c = cell[i];
          let t = c & 255;
          if (t === WALL && onGlass(i)) t = EMPTY;     // the glass box itself is not drawn
          vox[i * 2] = t;
          vox[i * 2 + 1] = Math.min(254, KIND[t] === TIMED ? (c >>> 8 & 255) * 2 : c >>> 16 & 255);      // 255 is kept for cubes in flight
          if (t) { some = 255; glow += GLOW[t]; }
        }
      }
      const j = (bx + bz * BW + by * BW * BD) * 4;
      info[j] = some; info[j + 1] = Math.min(255, glow / 3);
    }
  }
  for (const p of debris) {                      // thrown cubes are drawn in the grid square they are passing
    const i = at(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    if (!airy(i)) continue;
    vox[i * 2] = p.t; vox[i * 2 + 1] = 255;
    const j = ((p.x >> 3) + (p.z >> 3) * BW + (p.y >> 3) * BW * BD) * 4;
    info[j] = 255; info[j + 1] = Math.min(255, info[j + 1] + GLOW[p.t]);
  }
  dirty.fill(0);
  for (const p of debris) touch(p);
}
const markDirty = () => { for (let k = 0; k < CHUNKS; k++) if (next[k]) dirty[k] = 1; };

// ---- The worker loop ----

if (typeof WorkerGlobalScope !== 'undefined') {
  // The page keeps its own copy of the picture. Only the blocks that changed are sent, and no more than two messages wait at once.
  let waiting = 0;
  let paused = true, speed = 1, owed = 0, last = performance.now(), cost = 0, done = 0, since = last, rate = 0, stale = true, walkers = [];
  const once = () => {
    for (const w of walkers) shove(w);
    const s = performance.now();
    step();
    cost += (performance.now() - s - cost) * 0.1;
    markDirty(); done++; stale = true;
  };
  const send = () => {
    if (!stale || waiting >= 2) return;
    refresh(); stale = false;
    const list = Uint16Array.from(changed), moving = new Float32Array(Math.min(bodies.length, 40) * 8);
    changed = [];
    const blocks = new Uint8Array(list.length * 8192), f = info.slice();
    let o = 0;
    for (const k of list) {
      const x0 = k % CW * 16, z0 = (k / CW | 0) % CD * 16, y0 = (k / (CW * CD) | 0) * 16;
      for (let y = y0; y < y0 + 16; y++) for (let z = z0; z < z0 + 16; z++, o += 32) { const from = (x0 + z * W + y * UP) * 2; blocks.set(vox.subarray(from, from + 32), o); }
    }
    waiting++;
    // Each tumbling body as a rod along its longest side, for the page to hit things with: both ends, its thickness, its speed.
    for (let k = 0; k * 8 < moving.length; k++) {
      const m = bodies[k], R = m.R || matrix(m.q), ex = [m.sx - 2, m.sy - 2, m.sz - 2], j = ex[0] >= ex[1] && ex[0] >= ex[2] ? 0 : ex[1] >= ex[2] ? 1 : 2;
      const lo = [m.x0, m.y0, m.z0][j] - [m.cx, m.cy, m.cz][j] - .5, hi = lo + ex[j], thick = (ex[0] + ex[1] + ex[2] - ex[j]) * .25;
      const reach = Math.max(Math.abs(lo), Math.abs(hi)), speed = Math.hypot(m.v[0], m.v[1], m.v[2]) + Math.hypot(m.w[0], m.w[1], m.w[2]) * reach * .6;
      moving.set([m.p[0] + R[j] * lo, m.p[1] + R[3 + j] * lo, m.p[2] + R[6 + j] * lo, m.p[0] + R[j] * hi, m.p[1] + R[3 + j] * hi, m.p[2] + R[6 + j] * hi, thick, speed], k * 8);
    }
    postMessage({ blocks, f, changed: list, count: Array.from(count), cost, rate, tick, events, moving, flying: debris.length, epoch, marks: marks(), spots: [LEVEL.cell[1], LEVEL.generator[1], LEVEL.console[1], LEVEL.winch[1], LEVEL.pylons[0][1], LEVEL.pylons[1][1], LEVEL.pylons[2][1], LEVEL.alarm[1]] }, [blocks.buffer, f.buffer]);
    events = [];
  };
  const loop = () => {
    const now = performance.now();
    if (!paused) owed = Math.min(owed + (now - last) * 0.06 * speed, 3);
    last = now;
    if (!paused) {
      const until = now + 24;
      while (owed >= 1 && performance.now() < until) { owed--; once(); }
    }
    if (now - since > 500) { rate = done * 1000 / (now - since); done = 0; since = now; }
    send();
    setTimeout(loop, 4);
  };
  onmessage = ({ data: m }) => {
    if (m.got) { waiting = Math.max(0, waiting - m.got); return; }
    if ('paused' in m) paused = m.paused;
    if ('speed' in m) speed = m.speed;
    if (m.walkers) walkers = m.walkers;
    if (m.level) { buildLevel(); epoch = m.level; dirty.fill(1); stale = true; }
    if (m.cmds) { for (const c of m.cmds) command(c); markDirty(); stale = true; }
    if (m.once) once();
  };
  buildLevel();
  loop();
} else {
  module.exports = { vessel, vessels, VESSELS, W, H, D, N, NAMES, cell, count, at, typeAt, step, put, box, clear, stroke, place, spray, shove, refresh, vox, info, command, buildLevel, LEVEL, BORE, BORE2, PLUGS, HANG, GORGE, gorgeHalf, streamX, rimX, GIANTS,
    marks, awakeBlocks: () => next.reduce((a, b) => a + b, 0), setSkip: v => { skipResting = v; }, events: () => events, changed: () => changed,
    chunkList: () => chunks, piece, debrisList: () => debris, bodyList: () => bodies, bangs: () => bangs, tick: () => tick };
}
