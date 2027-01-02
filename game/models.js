// The characters: each is a few parts built from small cubes, and a rule for how the parts move.
// A model's own directions: x to its left, y up, z forward. Sizes are in model cubes; U says how big one is on the map.
const Models = (() => {
// made: what a colour is made of, for the wear drawn on it (see worn() in render.js). 0 plain, 1 painted metal, 2 cloth, 3 shell or hide, 4 bone and stone.
const made = new Map();
const rgb = (h, kind = 0) => { const c = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); made.set(c, kind); return c; };
const OF = { under: 2, maroon2: 2, khaki: 2, skin: 0, shell: 3, shell2: 3, gum: 3, eye: 3, pink: 3, hide: 3, hide2: 3, rust: 3, rust2: 3, bone: 4, pale: 4, plate: 4, stone: 4, ice: 3 };
const C = Object.fromEntries(Object.entries({
  armor: '#d5dae2', under: '#465064', dark: '#23272f', teal: '#22d3d8', orange: '#f08a24', skin: '#e2b08e',
  shell: '#3d2545', shell2: '#62386a', bone: '#d8cfb6', eye: '#ffb020', gum: '#8f3050',
  pale: '#d9d4c3', hide: '#2f6f76', hide2: '#245760', pink: '#ff48d8',
  olive: '#66753f', olive2: '#4c5a30', steel: '#30343c', steel2: '#4a505c', acid: '#a8ff3a',
  maroon: '#7a2c2c', maroon2: '#531d1f', red: '#ff3a2a', ice: '#a6e4ff', flame: '#ff9a20', stone: '#9a948f', khaki: '#7c7a4a',
  rust: '#84503c', rust2: '#55322a', plate: '#d2c7ab', yellow: '#ffe14a', white: '#f4f4f0', green: '#44e06a', blue: '#4aa8ff'
}).map(([k, v]) => [k, rgb(v, OF[k] ?? 1)]));

// ---- Building a model ----
// parts: [{ at: [x, y, z] where the part hinges, fill(set) }]. set(x, y, z, colour, glow) puts a cube, measured from the hinge.
function build(U, parts) {
  const out = [];
  parts.forEach((p, id) => {
    const m = new Map(), key = (x, y, z) => x + 60 + (y + 60) * 128 + (z + 60) * 16384;
    const set = (x, y, z, c, glow = 0) => m.set(key(x, y, z), { x, y, z, c, glow });
    set.box = (x0, y0, z0, x1, y1, z1, c, glow) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) set(x, y, z, typeof c === 'function' ? c(x, y, z) : c, glow); };
    set.ball = (cx, cy, cz, rx, ry, rz, c, glow) => { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) set(x, y, z, typeof c === 'function' ? c(x, y, z) : c, glow); };
    p.fill(set);
    for (const v of m.values()) for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = s;
      if (m.has(key(v.x + n[0], v.y + n[1], v.z + n[2]))) continue;
      const tint = .92 + .16 * ((v.x * 7 + v.y * 13 + v.z * 5 & 7) / 7);
      // Which of this face's four sides are bare edges, where paint wears off first.
      let bare = 0;
      for (let k = 0; k < 4; k++) { const e = [0, 0, 0]; e[(a + 1 + (k >> 1)) % 3] = k & 1 ? 1 : -1; if (!m.has(key(v.x + e[0], v.y + e[1], v.z + e[2])) && !m.has(key(v.x + e[0] + n[0], v.y + e[1] + n[1], v.z + e[2] + n[2]))) bare |= 1 << k; }
      face(out, [v.x, v.y + .5, v.z], .5, a, s, v.glow ? v.c : v.c.map(q => q * tint), id + 16 * (made.get(v.c) || 0) + 128 * bare, v.glow);
    }
  });
  return { U, data: new Float32Array(out), hinges: parts.map(p => p.at) };
}
function face(out, p, h, a, s, c, part, glow) {
  const b = (a + 1) % 3, d = (a + 2) % 3;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
    const v = [p[0], p[1], p[2]], n = [0, 0, 0]; v[a] += s * h; v[b] += i * h * s; v[d] += j * h; n[a] = s;
    out.push(v[0], v[1], v[2], n[0], n[1], n[2], c[0], c[1], c[2], part, glow);
  }
}

// ---- The models ----
const side = (s, f) => set => { const flip = (x, y, z, c, g) => set(x * s, y, z, c, g); flip.box = (x0, y0, z0, x1, y1, z1, c, g) => set.box(Math.min(x0 * s, x1 * s), y0, z0, Math.max(x0 * s, x1 * s), y1, z1, c, g); f(flip); };

// A person in armour: the marshal and the raiders. gun(set) builds what the right arm holds.
function person(k, gun, back) {
  const leg = s => ({ at: [2 * s, 9, 0], fill: set => { set.box(-1, -7, -1, 1, -1, 1, k.suit); set.box(-1, -4, 1, 1, -3, 2, k.plate); set.box(-1, -9, -1, 1, -8, 2, k.dark); set.box(-1, -1, -1, 1, 0, 1, k.plate); } });
  return build(.4, [
    { at: [0, 9, 0], fill: set => {
      set.box(-3, 1, -2, 3, 8, 2, (x, y) => y > 4 ? k.plate : k.suit); set.box(-3, 0, -2, 3, 0, 2, k.dark); set.box(-2, 4, -3, 2, 7, -3, k.dark); set.box(-1, 2, -3, 1, 3, -3, k.suit);
      set.box(-1, 5, 3, 1, 6, 3, k.trim, 1); set.box(-2, 6, -4, -2, 7, -4, k.trim, 1); set.box(2, 6, -4, 2, 7, -4, k.trim, 1); set.box(-4, 7, -2, -4, 8, 2, k.mark); set.box(4, 7, -2, 4, 8, 2, k.plate);
      if (back) back(set);
    } },
    { at: [0, 18, 0], fill: set => { set.box(-2, 0, -2, 2, 4, 2, k.plate); set.box(-2, 1, 3, 2, 3, 3, k.visor, 1); set.box(-1, 5, -2, 1, 5, 1, k.mark); set.box(-1, -1, -1, 1, -1, 1, k.dark); } },
    { at: [-4, 16, 0], fill: set => { set.box(-1, -1, 0, 0, 0, 5, k.suit); set.box(-1, -1, 5, 0, 0, 6, k.dark); gun(set); } },
    { at: [4, 16, 0], fill: set => { set.box(0, -1, 0, 1, 0, 3, k.suit); set.box(-1, -1, 3, 0, 0, 5, k.suit); set.box(-3, -1, 5, -1, 0, 7, k.dark); } },
    leg(1), leg(-1)
  ]);
}
const rifle = (body, glow, tip) => set => { set.box(1, -1, 3, 2, 1, 11, body); set.box(1, 2, 5, 2, 2, 8, body); set.box(1, -3, 5, 2, -2, 6, body); set.box(1, 0, 12, 2, 0, 14, body); set.box(1, 1, 9, 2, 1, 10, glow, 1); set.box(1, 0, 15, 2, 0, 15, tip || glow, 1); };
const raider = (glow, gun, back) => person({ suit: C.maroon2, plate: C.maroon, dark: C.dark, trim: glow, mark: C.dark, visor: C.red }, gun, back);

const MODELS = {
  hero: person({ suit: C.under, plate: C.armor, dark: C.dark, trim: C.teal, mark: C.orange, visor: C.teal }, rifle(C.dark, C.teal)),
  // With the plasma cutter: a heavier body, two glowing coils round it and two prongs the beam jumps between.
  herocut: person({ suit: C.under, plate: C.armor, dark: C.dark, trim: C.teal, mark: C.orange, visor: C.teal }, set => {
    set.box(0, -2, 3, 2, 1, 10, C.steel); set.box(0, -2, 5, 2, 2, 5, C.pink, 1); set.box(0, -2, 8, 2, 2, 8, C.pink, 1); set.box(1, -4, 4, 1, -3, 6, C.dark);
    set.box(0, 1, 11, 2, 1, 15, C.dark); set.box(0, -2, 11, 2, -2, 15, C.dark); set.box(1, 0, 11, 1, 0, 12, C.pink, 1);
  }),
  // The marshal before the gun is found: nothing in the hands.
  bare: person({ suit: C.under, plate: C.armor, dark: C.dark, trim: C.teal, mark: C.orange, visor: C.teal }, () => {}),
  // The flame thrower carries its fuel on its back: two tanks, which go up when it dies.
  pyro: raider(C.flame, set => { set.box(1, -2, 3, 2, 1, 6, C.flame); set.box(1, -1, 7, 2, 0, 13, C.steel); set.box(1, -1, 14, 2, 0, 14, C.flame, 1); },
    set => { for (const x of [-2, 1]) { set.box(x, 2, -6, x + 1, 8, -4, C.orange); set.box(x, 9, -6, x + 1, 9, -4, C.steel); set.box(x, 5, -7, x + 1, 5, -7, C.yellow, 1); } }),
  // The laser sniper: a long gun with a sight on it, and a hood.
  sniper: raider(C.yellow, set => { set.box(1, -1, 3, 2, 0, 18, C.steel); set.box(1, 1, 6, 2, 2, 10, C.dark); set.box(1, 2, 11, 2, 2, 11, C.yellow, 1); set.box(1, -3, 5, 2, -2, 6, C.steel2); set.box(1, -1, 19, 2, 0, 19, C.flame, 1); },
    set => { set.box(-3, 8, -3, 3, 9, -3, C.khaki); set.box(-2, 3, -4, 2, 7, -4, C.khaki); }),
  cryo: raider(C.ice, set => { set.box(0, -1, 3, 2, 1, 9, C.steel2); set.box(0, -1, 10, 2, 1, 12, C.ice, 1); set.box(1, 0, 13, 1, 0, 14, C.ice, 1); }),
  grenadier: raider(C.khaki, set => { set.box(0, -2, 2, 2, 1, 12, C.khaki); set.box(0, -2, 13, 2, 1, 13, C.dark); set.box(1, -1, 14, 1, -1, 14, C.red, 1); }),
  slinger: raider(C.stone, set => { set.box(0, -2, 3, 2, 1, 10, C.stone); set.box(0, -2, 11, 2, 1, 12, C.steel); set.box(1, 2, 4, 1, 3, 6, C.stone); }),

  skitter: (() => {
    const leg = (s, z) => ({ at: [3 * s, 4, z], fill: side(s, set => { set.box(0, 0, -1, 2, 1, 0, C.shell2); set.box(2, -1, -1, 3, 1, 0, C.shell); set.box(3, -4, -1, 3, -2, 0, C.bone); }) });
    const blade = s => ({ at: [2 * s, 6, 3], fill: side(s, set => { set.box(0, 0, 0, 0, 3, 1, C.shell2); set.box(0, 3, 1, 0, 4, 4, C.bone); set.box(0, 2, 4, 0, 3, 6, C.bone); set(0, 1, 6, C.bone); }) });
    return build(.5, [
      { at: [0, 4, 0], fill: set => {
        set.ball(0, .5, -.5, 2.6, 2.2, 5.2, (x, y, z) => (z + 20) % 3 === 0 ? C.shell2 : C.shell);
        for (let z = -4; z <= 3; z += 2) set(0, 3, z, C.bone);
        set.box(-1, 0, -8, 1, 1, -6, C.shell2); set.box(0, 0, -10, 0, 0, -9, C.bone); set.box(-1, -1, -3, 1, -1, 3, C.gum);
      } },
      { at: [0, 4, 5], fill: set => { set.box(-2, -1, 0, 2, 1, 3, C.shell2); set.box(-1, 2, 0, 1, 2, 2, C.shell); for (const x of [-2, 2]) { set.box(x, -1, 4, x, -1, 5, C.bone); set(x, 1, 3, C.eye, 1); } set.box(-1, -2, 1, 1, -2, 3, C.gum); } },
      leg(1, 3), leg(-1, 3), leg(1, -3), leg(-1, -3), blade(1), blade(-1)
    ]);
  })(),

  // The spitter of the skitters: the same frame, paler, no blades to speak of, and a sac of acid on its back.
  spit: (() => {
    const leg = (s, z) => ({ at: [3 * s, 4, z], fill: side(s, set => { set.box(0, 0, -1, 2, 1, 0, C.olive); set.box(2, -1, -1, 3, 1, 0, C.olive2); set.box(3, -4, -1, 3, -2, 0, C.bone); }) });
    const jaw = s => ({ at: [2 * s, 5, 4], fill: side(s, set => { set.box(0, 0, 0, 0, 1, 2, C.olive); set.box(0, 0, 3, 0, 0, 4, C.bone); }) });
    return build(.55, [
      { at: [0, 4, 0], fill: set => {
        set.ball(0, .5, -.5, 2.6, 2.2, 5, (x, y, z) => (z + 20) % 3 === 0 ? C.olive : C.olive2);
        set.ball(0, 3.5, -2, 2.4, 2.4, 3, C.acid, 1);                                                // the sac
        set.box(-1, -1, -3, 1, -1, 3, C.gum);
      } },
      { at: [0, 4, 5], fill: set => { set.box(-2, -1, 0, 2, 1, 3, C.olive); set.box(-1, 2, 0, 1, 2, 2, C.olive2); for (const x of [-2, 2]) set(x, 1, 3, C.eye, 1); set.box(-1, -1, 4, 1, 0, 5, C.acid, 1); set.box(-1, -2, 1, 1, -2, 3, C.gum); } },
      leg(1, 3), leg(-1, 3), leg(1, -3), leg(-1, -3), jaw(1), jaw(-1)
    ]);
  })(),
  // The flyer: a short body slung under two pairs of wings, with a sac of acid underneath.
  flyer: (() => {
    const wing = (s, z) => ({ at: [1 * s, 4, z], fill: side(s, set => { set.box(0, 0, -1, 6, 0, 1, C.pale); set.box(6, 0, 0, 8, 0, 0, C.pale); set.box(0, 0, 0, 1, 0, 0, C.shell2); }) });
    return build(.5, [
      { at: [0, 2, 0], fill: set => { set.ball(0, 1, -.5, 2, 1.8, 4.4, (x, y, z) => (z + 20) % 3 === 0 ? C.shell2 : C.shell); set.ball(0, -1.2, -1, 1.6, 1.6, 2.2, C.acid, 1); set.box(0, 1, -7, 0, 1, -5, C.bone); } },
      { at: [0, 3, 4], fill: set => { set.box(-1, -1, 0, 1, 1, 2, C.shell2); for (const x of [-1, 1]) set(x, 1, 2, C.eye, 1); set.box(0, -2, 1, 0, -2, 2, C.bone); } },
      wing(1, 1), wing(-1, 1), wing(1, -2), wing(-1, -2)
    ]);
  })(),

  lancer: (() => {
    const leg = s => ({ at: [2 * s, 12, 0], fill: set => { set.box(-1, -4, 0, 0, -1, 2, C.hide); set.box(-1, -8, -2, 0, -5, 0, C.hide2); set.box(-1, -12, -1, 0, -9, 0, C.pale); set.box(-1, -12, 1, 0, -12, 3, C.pale); } });
    return build(.45, [
      { at: [0, 12, 0], fill: set => { set.box(-2, 0, -1, 2, 7, 1, (x, y) => y % 2 ? C.hide : C.hide2); set.box(-3, 6, -1, 3, 7, 1, C.pale); set.box(-1, -1, -1, 1, -1, 1, C.pale); set.box(-1, 2, 2, 1, 4, 2, C.pink, 1); set.box(-1, 1, -2, 1, 6, -2, C.pale); } },
      { at: [0, 20, 0], fill: set => { set.box(-1, 0, -1, 1, 3, 2, C.pale); set.box(-1, 2, -5, 1, 4, -2, C.pale); set.box(0, 4, -7, 0, 5, -4, C.hide); set(0, 2, 3, C.pink, 1); set(-1, 1, 3, C.pink, 1); set(1, 1, 3, C.pink, 1); set.box(-1, -1, 0, 1, -1, 0, C.hide2); } },
      { at: [-3, 18, 0], fill: set => { set.box(-1, -1, 0, 0, 0, 5, C.hide); set.box(-1, -1, 4, 0, 0, 12, C.steel); set.box(-1, 1, 6, 0, 1, 8, C.pale); set.box(-1, -1, 13, 0, 0, 15, C.pink, 1); set.box(-2, -2, 11, 1, 1, 11, C.pale); } },
      { at: [3, 18, 0], fill: set => { set.box(0, -1, 0, 1, 0, 4, C.hide); set.box(0, -5, 3, 1, -1, 4, C.hide2); set.box(0, -6, 3, 1, -6, 5, C.pale); } },
      leg(1), leg(-1)
    ]);
  })(),

  spitter: (() => {
    const leg = s => ({ at: [5 * s, 10, 0], fill: side(s, set => { set.box(0, -1, -1, 1, 1, 1, C.steel2); set.box(0, -5, 0, 2, -1, 2, C.olive2); set.box(0, -9, -1, 2, -5, 1, C.olive); set.box(-1, -10, -3, 3, -9, 4, C.steel); set.box(0, -6, 2, 2, -5, 3, C.steel2); }) });
    return build(.8, [
      { at: [0, 10, 0], fill: set => {
        set.box(-4, 0, -4, 4, 6, 5, (x, y, z) => (x + z + 40) % 5 === 0 || y === 0 ? C.olive2 : C.olive); set.box(-3, 7, -2, 3, 7, 3, C.olive2); set.box(-2, 3, 6, 2, 4, 6, C.acid, 1);
        set.box(-5, 2, -2, -5, 5, 2, C.steel); set.box(5, 2, -2, 5, 5, 2, C.steel); set.box(-2, -1, -2, 2, -1, 2, C.steel);
      } },
      { at: [0, 17, -3], fill: set => { set.ball(0, 2.5, 0, 3.2, 3, 3.2, (x, y) => (y + 20) % 3 === 0 ? C.steel : C.acid, 0); set.ball(0, 2.5, 0, 2.6, 3.4, 2.6, C.acid, 1); for (const y of [0, 3]) set.box(-3, y, -3, 3, y, 3, C.steel); } },
      { at: [0, 11, 5], fill: set => { set.box(-1, -1, 0, 1, 1, 6, C.steel); set.box(-2, -2, 6, 2, 2, 7, C.steel2); set.box(-1, -1, 8, 1, 1, 8, C.acid, 1); } },
      leg(1), leg(-1)
    ]);
  })(),

  drone: (() => {
    const rotor = s => ({ at: [5 * s, 2, 0], fill: set => { set.box(-2, 0, 0, 2, 0, 0, C.white); set.box(0, 0, -2, 0, 0, 2, C.white); set(0, -1, 0, C.steel); } });
    return build(.45, [
      { at: [0, 2, 0], fill: set => { set.ball(0, 0, 0, 4.2, 1.6, 4.2, (x, y, z) => (x + z + 20) % 4 === 0 ? C.steel2 : C.steel); set.ball(0, 2, 0, 2, 1, 2, C.maroon); set.box(-1, 0, 4, 1, 0, 4, C.red, 1); set.box(-5, 0, -1, -4, 0, 1, C.steel2); set.box(4, 0, -1, 5, 0, 1, C.steel2); } },
      { at: [0, 0, 2], fill: set => { set.box(0, -1, 0, 0, -1, 4, C.dark); set(0, -1, 5, C.red, 1); set.box(-1, -1, -1, 1, 0, 0, C.dark); } },
      rotor(1), rotor(-1)
    ]);
  })(),

  // A gun turret: a tripod that does not move, and a head with two barrels that swings round and tips.
  turret: build(.5, [
    { at: [0, 0, 0], fill: set => { set.box(-1, 0, -1, 1, 5, 1, C.steel); set.box(-3, 0, -3, 3, 0, 3, C.steel2); for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) set.box(x, 0, z, x, 2, z, C.dark); set.box(-2, 5, -2, 2, 5, 2, C.maroon); } },
    { at: [0, 7, 0], fill: set => { set.box(-3, -1, -3, 3, 2, 2, (x, y, z) => (x + z + 20) % 4 === 0 ? C.steel2 : C.steel); set.box(-2, 3, -2, 2, 3, 1, C.maroon); for (const x of [-2, 2]) { set.box(x, 0, 3, x, 0, 9, C.dark); set(x, 0, 10, C.red, 1); } set.box(-1, 1, 3, 1, 1, 3, C.red, 1); } }
  ]),

  // The siege mech: two legs, a hull, a cockpit, a gun on each arm, and three armour plates that come off.
  mech: (() => {
    const leg = s => ({ at: [6 * s, 14, 0], fill: side(s, set => { set.box(-1, -2, -2, 2, 1, 2, C.steel2); set.box(0, -7, -1, 2, -2, 3, C.maroon2); set.box(0, -12, -2, 2, -7, 1, C.maroon); set.box(-2, -14, -4, 4, -12, 5, C.steel); set.box(-1, -9, 2, 3, -8, 3, C.steel2); }) });
    const arm = s => ({ at: [9 * s, 22, 1], fill: side(s, set => { set.box(-1, -2, -3, 2, 2, 3, C.steel2); set.box(0, -1, 3, 1, 1, 12, C.steel); set.box(-1, -2, 12, 2, 2, 14, C.dark); set.box(0, -1, 15, 1, 1, 15, C.flame, 1); }) });
    const shoulder = s => ({ at: [9 * s, 25, 0], fill: side(s, set => { set.box(-2, 0, -5, 4, 1, 5, C.plate); set.box(3, -5, -5, 4, 0, 5, C.plate); set.box(-2, 2, -3, 2, 2, 3, C.rust); }) });
    return build(.82, [
      { at: [0, 14, 0], fill: set => {
        set.box(-6, 0, -5, 6, 3, 5, C.steel); set.box(-7, 4, -6, 7, 11, 6, (x, y, z) => (x + y + z + 60) % 5 === 0 ? C.maroon2 : C.maroon); set.box(-5, 12, -5, 5, 12, 4, C.steel2);
        set.box(-3, 5, -8, 3, 9, -7, C.dark); set.box(-2, 6, -9, 2, 8, -9, C.flame, 1); for (const x of [-5, 5]) set.box(x, 13, -4, x, 16, -3, C.steel);
      } },
      { at: [0, 26, 3], fill: set => { set.box(-3, 0, -3, 3, 4, 3, C.steel2); set.box(-2, 1, 4, 2, 3, 4, C.yellow, 1); set.box(-3, 5, -2, 3, 5, 2, C.maroon); set.box(-1, 6, -1, 1, 7, 0, C.dark); } },
      leg(1), leg(-1), arm(1), arm(-1),
      { at: [0, 18, 7], fill: set => { set.box(-7, 0, 0, 7, 8, 1, (x, y) => (x + y + 40) % 6 === 0 ? C.rust : C.plate); set.box(-5, -3, 0, 5, -1, 1, C.plate); set.box(-2, 2, 2, 2, 6, 2, C.rust); } },
      shoulder(1), shoulder(-1)
    ]);
  })(),

  brute: (() => {
    const arm = s => ({ at: [5 * s, 13, 0], fill: side(s, set => { set.box(0, -1, -2, 2, 1, 2, C.plate); set.box(0, -8, -1, 2, -2, 1, C.rust); set.box(-1, -11, -2, 3, -8, 2, C.rust2); set.box(-1, -11, 3, 3, -9, 3, C.plate); }) });
    const leg = s => ({ at: [2 * s, 7, 0], fill: set => { set.box(-1, -5, -2, 1, -1, 2, C.rust2); set.box(-2, -7, -2, 2, -6, 3, C.rust); set.box(-1, -3, 3, 1, -2, 3, C.plate); } });
    return build(.7, [
      { at: [0, 7, 0], fill: set => {
        set.box(-4, 0, -3, 4, 3, 3, C.rust2); set.box(-5, 4, -3, 5, 8, 4, (x, y, z) => z < -1 ? C.plate : (x + y + 20) % 4 === 0 ? C.rust2 : C.rust);
        for (const x of [-3, 0, 3]) set.box(x, 9, -3, x, 10, -2, C.plate); set.box(-3, 1, 4, 3, 3, 4, C.rust);
      } },
      { at: [0, 15, 3], fill: set => { set.box(-1, 0, 0, 1, 2, 2, C.rust2); set.box(-1, 0, 3, 1, 0, 3, C.plate); for (const x of [-2, 2]) { set.box(x, 2, 1, x, 4, 1, C.plate); } set(-1, 1, 3, C.yellow, 1); set(1, 1, 3, C.yellow, 1); } },
      arm(1), arm(-1), leg(1), leg(-1)
    ]);
  })(),

  // The rescue ship: a blunt drop ship with two lift engines on stub wings and a ramp at the back. One model cube is 1.2 map cubes.
  shuttle: (() => {
    const engine = s => ({ at: [8 * s, 7, -1], fill: set => { set.box(-1, -2, -4, 1, 1, 3, (x, y, z) => z === 3 || z === -4 ? C.dark : C.steel2); set.box(-1, 2, -2, 1, 2, 1, C.steel); set.box(-1, -3, -3, 1, -3, 2, C.teal, 1); set.box(0, -4, -2, 0, -4, 1, C.white, 1); } });
    return build(1.2, [
      { at: [0, 3, 0], fill: set => {
        const skin = (x, y, z) => y === 2 ? C.orange : (z + 40) % 6 === 0 ? C.under : C.armor;
        set.box(-4, 0, -10, 4, 5, 8, skin); set.box(-3, 6, -9, 3, 6, 6, C.under);                                  // the hold and its roof
        set.box(-3, 1, -9, 3, 4, 7, C.dark);                                                                         // hollow inside: seen through the open back
        set.box(-4, 0, -10, 4, 5, -10, (x, y) => Math.abs(x) <= 2 && y >= 1 && y <= 4 ? C.dark : C.armor);            // the back wall with the doorway
        set.box(-3, 0, 9, 3, 4, 11, skin); set.box(-2, 0, 12, 2, 3, 13, C.armor); set.box(-1, 0, 14, 1, 2, 14, C.under);      // the nose
        set.box(-2, 4, 9, 2, 5, 11, C.teal, 1); set.box(-1, 4, 12, 1, 4, 12, C.teal, 1);                              // the canopy
        set.box(-9, 4, -3, -5, 4, 2, C.under); set.box(5, 4, -3, 9, 4, 2, C.under);                                  // the stub wings
        set.box(0, 7, -10, 0, 10, -6, C.armor); set.box(0, 11, -10, 0, 11, -8, C.orange);                             // the tail fin
        for (const x of [-3, 3]) for (const z of [-7, 5]) { set.box(x, -2, z, x, -1, z, C.steel); set.box(x, -3, z - 1, x, -3, z + 1, C.dark); }      // four feet
        set.box(-4, 3, -4, -4, 3, -3, C.red, 1); set.box(4, 3, -4, 4, 3, -3, C.green, 1);                             // running lights
        set.box(-1, -1, 2, 1, -1, 4, C.white, 1);                                                                    // the landing lamp under the belly
      } },
      engine(1), engine(-1),
      { at: [0, 3, -11], fill: set => { set.box(-2, 0, -5, 2, 0, 0, (x, y, z) => (z + 40) % 2 ? C.steel2 : C.steel); set.box(-2, 1, -5, -2, 1, 0, C.orange); set.box(2, 1, -5, 2, 1, 0, C.orange); } }
    ]);
  })(),

  // The heavy machine gun under the rescue ship's nose: a ring that turns, and two long barrels that tip.
  shipgun: build(.8, [
    { at: [0, 0, 0], fill: set => { set.box(-2, 1, -2, 2, 1, 2, C.steel2); set.box(-3, -1, -1, -2, 1, 1, C.armor); set.box(2, -1, -1, 3, 1, 1, C.armor); } },
    { at: [0, 0, 0], fill: set => { set.box(-1, -1, -3, 1, 1, 2, C.steel); set.box(-1, 0, 3, -1, 0, 9, C.dark); set.box(1, 0, 3, 1, 0, 9, C.dark); set.box(-1, -1, 7, 1, -1, 7, C.steel2); set.box(0, 1, 0, 0, 1, 1, C.red, 1); set.box(-1, 0, 10, -1, 0, 10, C.orange, 1); set.box(1, 0, 10, 1, 0, 10, C.orange, 1); } }
  ]),
  // The marshal's own gear, as it lies in the cargo containers.
  mg7: build(.5, [{ at: [0, 3, 0], fill: set => rifle(C.dark, C.teal)({ box: (a, b, c, d, e, f, col, glow) => set.box(a - 1, b, c - 8, d - 1, e, f - 8, col, glow) }) }]),
  belt: build(.5, [{ at: [0, 3, 0], fill: set => { for (let k = 0; k < 16; k++) { const a = k * .393; set.box(Math.round(5 * Math.cos(a)), 0, Math.round(5 * Math.sin(a)), Math.round(5 * Math.cos(a)), 1, Math.round(5 * Math.sin(a)), C.khaki); } for (const [a, c] of [[0, C.orange], [1.57, C.acid], [3.14, C.yellow], [4.71, C.ice]]) set.ball(Math.round(6 * Math.cos(a)), 0, Math.round(6 * Math.sin(a)), 1.4, 2, 1.4, c, 1); } }]),
  nades: build(.5, [{ at: [0, 2, 0], fill: set => { set.box(-4, -2, -2, 4, -1, 2, C.olive); for (const x of [-3, 0, 3]) { set.ball(x, 1, 0, 1.5, 1.8, 1.5, C.olive2); set.box(x, 3, 0, x, 3, 0, C.red, 1); } } }]),
  // Things to pick up, a thrown charge, and a flying bolt.
  medkit: build(.5, [{ at: [0, 2, 0], fill: set => { set.box(-2, -1, -2, 2, 2, 2, C.white); set.box(-1, 3, 0, 1, 3, 0, C.green, 1); set.box(0, 3, -1, 0, 3, 1, C.green, 1); set.box(-3, 0, 0, -3, 1, 0, C.green, 1); set.box(3, 0, 0, 3, 1, 0, C.green, 1); } }]),
  ammo: build(.5, [{ at: [0, 2, 0], fill: set => { set.box(-2, -1, -2, 2, 2, 2, C.olive); set.box(-1, 3, -1, 1, 3, 1, C.orange, 1); set.box(-3, 0, -1, -3, 1, 1, C.orange, 1); set.box(3, 0, -1, 3, 1, 1, C.orange, 1); } }]),
  grenade: build(.3, [{ at: [0, 0, 0], fill: set => { set.ball(0, 0, 0, 1.6, 1.6, 1.6, C.olive2); set(0, 2, 0, C.red, 1); } }]),
  // The four specials, as they fly and as they lie: a fat can of oil, a round flask, a coil between two plates, a finned cold charge.
  oil: build(.42, [{ at: [0, 2, 0], fill: set => { set.ball(0, 0, 0, 1.6, 2.3, 1.6, C.khaki); set.box(-2, 0, -2, 2, 0, 2, C.orange, 1); set.box(0, 3, 0, 0, 4, 0, C.dark); } }]),
  acid: build(.42, [{ at: [0, 2, 0], fill: set => { set.ball(0, 0, 0, 2.3, 2, 2.3, C.acid, 1); set.box(0, 2, 0, 0, 3, 0, C.white); set.box(-1, 4, -1, 1, 4, 1, C.dark); } }]),
  coil: build(.42, [{ at: [0, 2, 0], fill: set => { set.box(-2, -2, -2, 2, -2, 2, C.steel2); set.box(-2, 2, -2, 2, 2, 2, C.steel2); set.ball(0, 0, 0, 1.4, 1.6, 1.4, C.yellow, 1); set.box(0, 3, 0, 0, 4, 0, C.yellow, 1); } }]),
  frost: build(.42, [{ at: [0, 2, 0], fill: set => { set.box(-1, -2, -1, 1, 2, 1, C.ice, 1); set.box(-3, 0, 0, 3, 0, 0, C.white); set.box(0, 0, -3, 0, 0, 3, C.white); set.box(0, 3, 0, 0, 3, 0, C.steel); } }]),
  bomb: build(.45, [{ at: [0, 0, 0], fill: set => { set.ball(0, 0, 0, 1.6, 2.2, 1.6, C.steel); set(0, -3, 0, C.red, 1); set.box(-1, 2, 0, 1, 2, 0, C.steel2); } }]),
  // A raider drop pod on its way down: the same shape, cube for cube, as the one that stands where it lands (podShape in level.js),
  // with its doors still on and its brakes burning under it.
  droppod: build(1, [
    { at: [0, 0, 0], fill: set => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let y = 0; y <= 13; y++) { const t = podShape(a, y, b, true); if (t) set(a, y, b, t === 2 ? rgb('#d2402f', 1) : t === 3 ? rgb('#cfd3d9', 1) : rgb('#3b404b', 1), 0); } } },
    { at: [0, 0, 0], fill: set => { set.box(-2, -2, -2, 2, -1, 2, C.flame, 1); set.box(-1, -5, -1, 1, -3, 1, C.yellow, 1); set.box(0, -8, 0, 0, -6, 0, C.white, 1); } }
  ]),
  rock: build(.5, [{ at: [0, 0, 0], fill: set => set.ball(0, 0, 0, 1.7, 1.5, 1.7, C.stone) }]),
  // A raider's gun lying on the ground, one for each kind.
  ...Object.fromEntries([['burner', C.flame], ['freezer', C.ice], ['bomber', C.khaki], ['stoner', C.stone], ['arc', C.yellow], ['melter', C.acid], ['plasma', C.pink]].map(([name, c]) => [name, build(.5, [{ at: [0, 3, 0], fill: set => {
    set.box(-1, -1, -5, 0, 1, 4, C.steel); set.box(-1, -3, -4, 0, -2, -3, C.steel2); set.box(-1, 0, 5, 0, 0, 7, c, 1); set.box(-1, 2, -2, 0, 2, 2, c, 1); set.box(-1, -2, 0, 0, -2, 1, C.dark);
  } }])]))
};

// ---- Posing ----
// Each rule returns one entry per part: [turn about x, about y, about z, shift x, y, z]. a is the character: walk (how far its legs
// have gone), swing (0 standing to 1 running), aim (looking up or down), act (0 to 1 through an attack), t (seconds).
const stride = (a, k) => Math.sin(a.walk) * a.swing * k;
// low: 0 standing to 1 crouched. Crouched, the body comes down on to one knee: one leg out in front, the other folded back.
const personRig = a => {
  const low = a.low || 0, s = stride(a, .75) * (1 - .6 * low), bob = Math.abs(Math.sin(a.walk)) * .5 * a.swing, lean = .12 * a.swing + .3 * low, kick = (a.kick || 0) * 1.2;
  const down = bob - 6.5 * low, fwd = 2.4 * low;
  return [[lean, 0, 0, 0, down, 0], [-a.aim * .6 - lean * .5, 0, 0, 0, down - .5 * low, fwd], [-a.aim - lean * .3, .16, 0, 0, down - .4 * low, fwd - kick], [-a.aim - lean * .3, -.5, 0, 0, down - .4 * low, fwd - kick],
    [s - 1.35 * low, 0, 0, 0, -6.5 * low, 0], [-s + 1.2 * low, 0, 0, 0, -6.5 * low, 0]];
};
const RIGS = {
  hero: personRig, herocut: personRig, pyro: personRig, cryo: personRig, grenadier: personRig, slinger: personRig, sniper: personRig,
  bare: a => { const r = personRig(a), s = stride(a, .7); for (const k of [2, 3]) r[k] = [1.15 + (k === 2 ? s : -s), 0, 0, 0, r[k][4], (a.low || 0) * 2.4]; return r; },
  shipgun: a => [[0, 0, 0, 0, 0, 0], [-(a.pitch || 0), 0, 0, 0, 0, -(a.kick || 0) * 1.5]],
  skitter: a => {
    const s = stride(a, .8), bob = Math.abs(Math.sin(a.walk * 2)) * .4 * a.swing, bite = Math.sin(a.act * Math.PI);
    return [[-bite * .25, 0, 0, 0, bob, 0], [bite * .5 - .1, 0, 0, 0, bob, bite * 1.5], [s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [s, 0, 0, 0, bob, 0],
      [bite * 1.6 - .3, 0, 0, 0, bob, 0], [bite * 1.6 - .3, 0, 0, 0, bob, 0]];
  },
  flyer: a => {
    const beat = Math.sin(a.t * 38) * .7, hang = Math.sin(a.t * 3) * .5, tilt = .25 * a.swing;
    return [[tilt, 0, Math.sin(a.t * 2.3) * .08, 0, hang, 0], [tilt - .2, 0, 0, 0, hang, 0], [0, 0, beat, 0, hang, 0], [0, 0, -beat, 0, hang, 0], [0, 0, -beat * .8, 0, hang, 0], [0, 0, beat * .8, 0, hang, 0]];
  },
  lancer: a => {
    const s = stride(a, .6), bob = Math.abs(Math.sin(a.walk)) * .5 * a.swing, hold = a.act > 0 ? 1 : 0;
    return [[.1 * a.swing, 0, 0, 0, bob, 0], [-a.aim * .5, 0, 0, 0, bob, 0], [hold ? -a.aim : .9 - s * .3, hold ? .1 : 0, 0, 0, bob, 0], [.7 + s * .4, 0, 0, 0, bob, 0], [s, 0, 0, 0, 0, 0], [-s, 0, 0, 0, 0, 0]];
  },
  spitter: a => {
    const s = stride(a, .45), bob = Math.abs(Math.sin(a.walk)) * .6 * a.swing, fire = Math.sin(a.act * Math.PI);
    return [[-fire * .12, 0, Math.sin(a.walk) * .04 * a.swing, 0, bob, 0], [-fire * .12, 0, 0, 0, bob, 0], [-a.aim - .25 - fire * .2, 0, 0, 0, bob, -fire * 1.5], [s, 0, 0, 0, 0, 0], [-s, 0, 0, 0, 0, 0]];
  },
  drone: a => { const tilt = .25 * a.swing; return [[tilt, 0, Math.sin(a.t * 2.3) * .08, 0, Math.sin(a.t * 3) * .5, 0], [-a.aim, 0, 0, 0, Math.sin(a.t * 3) * .5, 0], [0, a.t * 30, 0, 0, Math.sin(a.t * 3) * .5, 0], [0, -a.t * 30, 0, 0, Math.sin(a.t * 3) * .5, 0]]; },
  // lean: tipping forward as it comes in. sway: hanging in the air. ramp: 0 shut (upright against the doorway) to 1 down.
  shuttle: a => { const sway = Math.sin(a.t * 1.7) * .03 * (a.air || 0), bob = Math.sin(a.t * 2.3) * .25 * (a.air || 0), lean = a.lean || 0;
    return [[lean, 0, sway, 0, bob, 0], [lean - (a.air || 0) * .12, 0, sway, 0, bob, 0], [lean - (a.air || 0) * .12, 0, sway, 0, bob, 0], [lean + 1.45 - 2.09 * (a.ramp || 0), 0, sway, 0, bob, 0]]; },
  droppod: a => [[0, 0, 0, 0, 0, 0], [0, a.t * 9, 0, 0, a.burn ? Math.sin(a.t * 40) * .4 : 40, 0]],
  turret: a => [[0, -a.yaw, 0, 0, 0, 0], [-a.aim, 0, 0, 0, -(a.kick || 0) * .6, 0]],
  // off: 0 while the armour is on, then the plates drop away. beam: the cockpit glares while the beam is charging.
  mech: a => {
    const s = stride(a, .4), bob = Math.abs(Math.sin(a.walk)) * .8 * a.swing, slam = Math.sin((a.state === 'stomp' ? a.act : 0) * Math.PI), fire = a.state === 'mortar' ? Math.sin(a.act * Math.PI) : 0, off = (a.off || 0) * 60;
    return [[slam * .25, 0, Math.sin(a.walk) * .03 * a.swing, 0, bob - slam * 2, 0], [-(a.aim || 0) * .5 + slam * .25, 0, 0, 0, bob - slam * 2, 0], [s + slam * .3, 0, 0, 0, 0, 0], [-s + slam * .3, 0, 0, 0, 0, 0],
      [-.2 - fire * .9, 0, 0, 0, bob - slam * 2, 0], [-.2 - fire * .9, 0, 0, 0, bob - slam * 2, 0], [slam * .25, 0, 0, 0, bob - slam * 2 - off, off * .3], [slam * .25, 0, 0, off * .2, bob - slam * 2 - off, 0], [slam * .25, 0, 0, -off * .2, bob - slam * 2 - off, 0]];
  },
  brute: a => {
    const s = stride(a, .55), bob = Math.abs(Math.sin(a.walk)) * .7 * a.swing, ram = a.ram || 0, slam = Math.sin(a.act * Math.PI);
    return [[.15 + ram * .5 + slam * .3, 0, 0, 0, bob, 0], [-ram * .3, 0, 0, 0, bob, ram * 2], [-s - ram * 1.3 - slam * 2.2, 0, 0, 0, bob, 0], [s - ram * 1.3 - slam * 2.2, 0, 0, 0, bob, 0], [s, 0, 0, 0, 0, 0], [-s, 0, 0, 0, 0, 0]];
  }
};
RIGS.spit = RIGS.skitter;                                   // the same frame: its jaws open where the other's blades swing
const still = [[0, 0, 0, 0, 0, 0]];

// Fills `out` with one 4-by-4 matrix per part (column by column) for a character at x, y, z facing yaw. size: bigger or smaller than usual.
function mats(name, a, out, size = 1) {
  const m = MODELS[name], rig = (RIGS[name] || (() => still))(a), U = m.U * size, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
  for (let k = 0; k < m.hinges.length; k++) {
    const [rx, ry, rz, ox, oy, oz] = rig[k] || still[0], h = m.hinges[k];
    const cx = Math.cos(rx), sx = Math.sin(rx), cb = Math.cos(ry), sb = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // The part's own turn: about y, then x, then z.
    const r = [cb * cz + sb * sx * sz, cx * sz, -sb * cz + cb * sx * sz, -cb * sz + sb * sx * cz, cx * cz, sb * sz + cb * sx * cz, sb * cx, -sx, cb * cx];
    const o = k * 16, px = (h[0] + ox) * U, py = (h[1] + oy) * U, pz = (h[2] + oz) * U;
    for (let c = 0; c < 3; c++) { const x = r[c * 3], y = r[c * 3 + 1], z = r[c * 3 + 2]; out[o + c * 4] = (cy * x + sy * z) * U; out[o + c * 4 + 1] = y * U; out[o + c * 4 + 2] = (-sy * x + cy * z) * U; out[o + c * 4 + 3] = 0; }
    out[o + 12] = a.x + cy * px + sy * pz; out[o + 13] = a.y + py; out[o + 14] = a.z - sy * px + cy * pz; out[o + 15] = 1;
  }
  return out;
}
// Where a point of one part is on the map: a gun's muzzle, a head.
function point(name, a, part, p, size = 1) {
  const o = part * 16, m = mats(name, a, scratch, size);
  return [0, 1, 2].map(i => m[o + i] * p[0] + m[o + 4 + i] * p[1] + m[o + 8 + i] * p[2] + m[o + 12 + i]);
}
const scratch = new Float32Array(16 * 12);

return { MODELS, RIGS, build, side, person, mats, point, face, C };
})();
