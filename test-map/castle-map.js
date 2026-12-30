// The castle map: a lawn with a moat and trees, and a castle the wizard can walk around, through and on top of.
// Everything is sized for him: doorways 6 or more wide and 9 high, stair steps 2 high, walkways 6 wide.
const CASTLE_MAP = (() => {
  const WALL = 1, STONE = 2, WOOD = 3, PLANT = 7, WATER = 8, GLASS = 19, DIRT = 20;
  const G = 6;                             // the height of the lawn; the ground below it cannot be broken
  const START = [64, G + 1, 122];
  function pieces(kit = KIT) {
    const out = [];
    // A box, of which the rule keeps only some cubes. The rule gets places on the map.
    const box = (t, x0, y0, z0, x1, y1, z1, rule, loose = false) => {
      const w = x1 - x0, h = y1 - y0, d = z1 - z0, mask = rule && new Uint8Array(w * h * d);
      if (rule) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) mask[x + w * (z + d * y)] = rule(x + x0, y + y0, z + z0) ? 1 : 0;
      out.push({ x: x0, y: y0, z: z0, w, h, d, t, mask, loose });
    };
    // A building block from the kit; `cut` says which cubes to leave out.
    const put = (name, turn, x, y, z, loose = true, cut) => {
      const b = kit.blocks.findIndex(k => k.name === name), p = { ...kit.piece(b, turn, [x, y, z], loose), block: b };
      if (cut) p.mask = p.mask.map((m, i) => m && !cut(x + i % p.w, y + Math.floor(i / (p.w * p.d)), z + Math.floor(i / p.w) % p.d) ? 1 : 0);
      out.push(p);
    };
    const moat = (x, z) => { const r = Math.max(Math.abs(x - 63.5), Math.abs(z - 63.5)); return r > 45 && r < 52; };
    const path = (x, z) => (Math.abs(x - 63.5) < 5 && (z > 91 || z < 36)) || (z > 116 && Math.abs(x - 63.5) < 9);
    const inside = (x, z) => x > 33 && x < 94 && z > 33 && z < 94;
    const bridge = (x, z) => Math.abs(x - 63.5) < 6 && Math.abs(z - 63.5) > 43 && Math.abs(z - 63.5) < 54;
    const castle = (x, z) => x >= 24 && x < 104 && z >= 24 && z < 104;

    box(WALL, 1, 1, 1, 127, G, 127, (x, y, z) => y < 2 || !moat(x, z));
    box(WATER, 1, 2, 1, 127, G - 1, 127, (x, y, z) => moat(x, z));

    // Four round towers with a room at wall height. Its two doors open onto the walls.
    const walk = G + 12;                   // the walls are this high, and so are the walkways and tower floors
    for (const x of [24, 88]) for (const z of [24, 88]) {
      const sx = x < 64 ? 1 : -1, sz = z < 64 ? 1 : -1, cx = x + 7.5, cz = z + 7.5;
      const door = (X, Y, Z) => Y >= walk && Y < walk + 9 && (((X - cx) * sx > 3 && Math.abs(Z - cz - sz) < 3.6) || ((Z - cz) * sz > 3 && Math.abs(X - cx - sx) < 3.6));
      for (let k = 0; k < 4; k++) put('Round tower', 0, x, G + 8 * k, z, false, door);
      box(WOOD, x, walk - 1, z, x + 16, walk, z + 16, (X, Y, Z) => Math.hypot(X - cx, Z - cz) <= 5.7);
      put('Tower top', 0, x - 1, G + 32, z - 1);
      if (z < 64) put('Cone roof', 0, x - 1, G + 38, z - 1);
    }
    // Walls, 4 thick, with a wooden walkway along the inside and stairs up to it.
    for (let k = 0; k < 3; k++) {
      const a = 40 + 16 * k, kind = k === 1 ? 'Gate arch' : 'Slit wall';
      put(kind, 0, a, G, 30, false); put('Battlement', 0, a, walk, 30);
      put(kind, 0, a, G, 94, false); put('Battlement', 0, a, walk, 96);
      put(k === 1 ? 'Castle wall' : 'Slit wall', 1, 30, G, a, false); put('Battlement', 1, 30, walk, a);
      put(k === 1 ? 'Castle wall' : 'Slit wall', 1, 94, G, a, false); put('Battlement', 1, 96, walk, a);
    }
    const stairs = x => x >= 42 && x < 48;
    box(WOOD, 40, walk - 1, 34, 88, walk, 38); box(WOOD, 40, walk - 1, 90, 88, walk, 94, x => !stairs(x) && !stairs(127 - x));
    box(WOOD, 34, walk - 1, 40, 38, walk, 88); box(WOOD, 90, walk - 1, 40, 94, walk, 88);
    for (const x of [42, 80]) put('Stairs', 0, x, G, 82, false);
    for (const x of [52, 74]) for (const z of [37, 90]) box(WOOD, x, G, z, x + 1, walk - 1, z + 1);          // posts under the walkways
    for (const x of [37, 90]) for (const z of [50, 77]) box(WOOD, x, G, z, x + 1, walk - 1, z + 1);

    // The keep: two rooms with stairs between them and a roof to stand on. All one piece.
    const X0 = 48, Z0 = 44, X1 = 80, Z1 = 72, gap = (a, b) => (x, y, z) => !(x >= a[0] && x < a[1] && z >= b[0] && z < b[1]);
    const window = (x, y) => (y - G) % 14 > 3 && (y - G) % 14 < 9 && [54, 55, 72, 73].includes(x);
    const windowZ = (z, y) => (y - G) % 14 > 3 && (y - G) % 14 < 9 && [52, 53, 62, 63].includes(z);
    const doorway = (x, y) => y < G + 10 && Math.abs(x - 63.5) < (y < G + 7 ? 4 : 11.5 - (y - G));
    box(STONE, X0, G, Z0, X1, G + 28, Z1, (x, y, z) => {
      const sideX = x < X0 + 2 || x >= X1 - 2, sideZ = z < Z0 + 2 || z >= Z1 - 2;
      if (!sideX && !sideZ) return false;
      if (sideZ && !sideX && (window(x, y) || (z > 60 && doorway(x, y)))) return false;
      return !(sideX && !sideZ && windowZ(z, y));
    });
    box(WOOD, X0 + 2, G + 12, Z0 + 2, X1 - 2, G + 14, Z1 - 2, gap([X0 + 2, X0 + 8], [Z0 + 6, Z0 + 20]));
    box(STONE, X0 + 2, G + 26, Z0 + 2, X1 - 2, G + 28, Z1 - 2, gap([X1 - 8, X1 - 2], [Z0 + 6, Z0 + 20]));
    // Stairs that go up towards the front, solid underneath.
    const flight = (x, y) => box(STONE, x, y, Z0 + 6, x + 6, y + 14, Z0 + 20, (X, Y, Z) => Y - y <= (Z - Z0 - 6 | 1));
    flight(X0 + 2, G); flight(X1 - 8, G + 14);
    box(STONE, X0, G + 28, Z0, X1, G + 32, Z1, (x, y, z) => {
      const edge = x < X0 + 2 || x >= X1 - 2 || z < Z0 + 2 || z >= Z1 - 2;
      return edge && (y < G + 30 || (x + 1 >> 1 & 1) !== (z + 1 >> 1 & 1));
    });

    // Bridges over the moat, front and back.
    for (const z of [10, 107]) box(WOOD, 58, G, z, 70, G + 1, z + 10);
    // Trees on the lawn.
    for (const [x, z] of [[6, 7], [6, 64], [6, 119], [121, 7], [121, 64], [121, 119], [36, 6], [92, 6], [34, 121], [94, 121]]) {
      box(WOOD, x - 1, G, z - 1, x + 1, G + 11, z + 1);
      box(PLANT, x - 5, G + 8, z - 5, x + 5, G + 17, z + 5, (X, Y, Z) => Math.hypot(X + .5 - x, (Y - G - 12) * 1.1, Z + .5 - z) < 4.7 && !(Math.abs(X + .5 - x) < 1 && Math.abs(Z + .5 - z) < 1 && Y < G + 11));
    }
    // Last the ground, in whatever is still free: dirt in the yard and on the path, grass elsewhere.
    const taken = new Uint8Array(128 * 128);
    for (const p of out) if (p.y <= G && p.y + p.h > G) for (let z = 0; z < p.d; z++) for (let x = 0; x < p.w; x++) if (!p.mask || p.mask[x + p.w * (z + p.d * (G - p.y))]) taken[p.x + x + (p.z + z) * 128] = 1;
    const free = (x, z) => !taken[x + z * 128] && !moat(x, z), dirt = (x, z) => (inside(x, z) || path(x, z) || (castle(x, z) && Math.abs(x - 63.5) < 8)) && !bridge(x, z);
    box(DIRT, 1, G, 1, 127, G + 1, 127, (x, y, z) => free(x, z) && dirt(x, z));
    box(PLANT, 1, G, 1, 127, G + 1, 127, (x, y, z) => free(x, z) && !dirt(x, z));
    return out;
  }
  return { pieces, START, G };
})();
if (typeof module !== 'undefined') module.exports = CASTLE_MAP;
