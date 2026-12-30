// Building blocks. Each has a name, a material (2 stone, 3 wood, 19 glass), a size in cubes (across, up, deep) and, unless it is a
// plain box, a rule that says which cubes of that box are filled. Turning a block goes through its `ways`.
const KIT = (() => {
  const STONE = 2, WOOD = 3, GLASS = 19;
  const disc = (x, z, size) => Math.hypot(x + .5 - size / 2, z + .5 - size / 2);
  const opening = (x, y) => x > 3 && x < 12 && (y < 5 || Math.hypot(x - 7.5, y - 4.5) < 4.2);      // the gateway: 8 wide, 9 high, round at the top
  const list = [
    ['Stone block', STONE, [8, 4, 4]],
    ['Wood plank', WOOD, [16, 1, 4]],
    ['Wood beam', WOOD, [2, 16, 2]],
    ['Glass pane', GLASS, [8, 8, 1]],
    ['Castle wall', STONE, [16, 12, 4]],
    ['Slit wall', STONE, [16, 12, 4], (x, y) => !((x === 3 || x === 4 || x === 11 || x === 12) && y > 3 && y < 9)],
    ['Battlement', STONE, [16, 4, 2], (x, y) => y < 2 || x % 4 < 2],
    ['Gate arch', STONE, [16, 12, 4], (x, y) => !opening(x, y)],
    ['Wood gate', WOOD, [8, 9, 1], (x, y) => opening(x + 4, y)],
    ['Round tower', STONE, [16, 8, 16], (x, y, z) => disc(x, z, 16) < 8 && disc(x, z, 16) > 5.7],
    ['Tower top', STONE, [18, 6, 18], (x, y, z) => { const r = disc(x, z, 18); return r < 9 && (y < 2 || (r > 7 && (y < 4 || Math.floor((Math.atan2(z - 8.5, x - 8.5) / Math.PI + 1) * 8 + .25) % 2 === 0))); }],
    ['Cone roof', WOOD, [18, 14, 18], (x, y, z) => { const r = disc(x, z, 18), at = 9 - y * .62; return r < at && (r > at - 2.6 || y > 11); }],
    ['Stone pillar', STONE, [4, 16, 4], (x, y, z) => !((x === 0 || x === 3) && (z === 0 || z === 3))],
    ['Stone slab', STONE, [16, 2, 8]],
    ['Stairs', STONE, [6, 12, 12], (x, y, z) => y <= (z | 1)],
    ['Roof wedge', WOOD, [16, 8, 8], (x, y, z) => y <= z]
  ];
  const blocks = list.map(([name, t, d, rule]) => {
    const ways = [], add = (dims, get) => {
      const [w, h, e] = dims, mask = new Uint8Array(w * h * e);
      for (let y = 0; y < h; y++) for (let z = 0; z < e; z++) for (let x = 0; x < w; x++) mask[x + w * (z + e * y)] = get(x, y, z) ? 1 : 0;
      if (!ways.some(v => v.dims.join() === dims.join() && v.mask.every((m, i) => m === mask[i]))) ways.push({ dims, mask });
    };
    if (!rule) for (const o of [[0, 1, 2], [2, 1, 0], [1, 0, 2], [1, 2, 0], [0, 2, 1], [2, 0, 1]]) add(o.map(k => d[k]), () => true);
    else {                                                               // shaped blocks stay upright and turn a quarter at a time
      const [w, h, e] = d;
      add([w, h, e], rule);
      add([e, h, w], (x, y, z) => rule(z, y, e - 1 - x));
      add([w, h, e], (x, y, z) => rule(w - 1 - x, y, e - 1 - z));
      add([e, h, w], (x, y, z) => rule(w - 1 - z, y, x));
    }
    return { name, t, ways, middle: /tower|Tower|Cone|gate|pillar/.test(name) };     // middle: goes in the middle of what you point at
  });

  // What sim.js needs to set one down.
  const piece = (block, turn, [x, y, z], loose) => {
    const b = blocks[block], { dims: [w, h, d], mask } = b.ways[turn % b.ways.length];
    return { x, y, z, w, h, d, t: b.t, mask, loose };
  };

  // A sample castle: four round towers, walls with battlements, a gateway, and a keep in the middle.
  const castle = () => {
    const out = [], id = n => blocks.findIndex(b => b.name === n);
    const put = (n, turn, x, y, z, loose = true) => out.push({ ...piece(id(n), turn, [x, y, z], loose), block: id(n) });
    for (const x of [9, 105]) for (const z of [9, 105]) {
      const front = z > 60;
      for (let k = 0; k < 3; k++) put('Round tower', 0, x, 1 + 8 * k, z);
      put('Tower top', 0, x - 1, 25, z - 1);
      if (!front) put('Cone roof', 0, x - 1, 31, z - 1);
    }
    for (let k = 0; k < 5; k++) {
      const a = 25 + 16 * k, kind = k % 4 ? 'Castle wall' : 'Slit wall';
      put(kind, 0, a, 1, 15); put('Battlement', 0, a, 13, 15);
      put(k === 2 ? 'Gate arch' : kind, 0, a, 1, 111); put('Battlement', 0, a, 13, 113);
      put(kind, 1, 15, 1, a); put('Battlement', 1, 15, 13, a);
      put(kind, 1, 111, 1, a); put('Battlement', 1, 113, 13, a);
    }
    put('Wood gate', 0, 61, 1, 113);
    put('Stairs', 0, 41, 1, 99); put('Stairs', 0, 81, 1, 99);
    // The keep is glued into one piece, because its floor hangs between the walls.
    for (let s = 0; s < 2; s++) {
      const y = 1 + 14 * s;
      for (const x of [49, 65]) { put('Slit wall', 0, x, y, 37, false); if (s) put('Slit wall', 0, x, y, 73, false); }
      for (const z of [41, 57]) { put('Castle wall', 1, 49, y, z, false); put('Castle wall', 1, 77, y, z, false); }
      for (const x of [49, 65]) for (let k = 0; k < 5; k++) put('Stone slab', 0, x, y + 12, 37 + 8 * k, false);
    }
    put('Gate arch', 0, 57, 1, 73, false);
    for (const x of [49, 73]) for (let k = 0; k < 3; k++) put('Stone block', 0, x, 1 + 4 * k, 73, false);
    for (const x of [49, 65]) { put('Battlement', 0, x, 29, 37, false); put('Battlement', 0, x, 29, 75, false); }
    for (const z of [41, 57]) { put('Battlement', 1, 49, 29, z, false); put('Battlement', 1, 79, 29, z, false); }
    for (const x of [53, 73]) put('Stone pillar', 0, x, 1, 88);
    return out;
  };
  return { blocks, piece, castle };
})();
if (typeof module !== 'undefined') module.exports = KIT;
