// Checks what the game asks of the cubes: node test-game.cjs
// Each request (see "The shooter" in sim.js) is made on a fresh level, and the cubes are counted before and after.
const s = require('./load.cjs');
const N = s.NAMES, id = n => N.indexOf(n), ok = (what, pass, more = '') => console.log((pass ? 'ok   ' : 'FAIL ') + what + (more ? '  ' + more : ''));
const run = n => { for (let k = 0; k < n; k++) s.step(); };
const type = (x, y, z) => s.typeAt(s.at(x, y, z));
s.buildLevel(); run(30);
// The land stands U cubes over where its heights were first written (see "Raising the land" in level.js): every height here is counted from there.
const L = s.LEVEL, U = L.ship.y - 8, sx = L.ship.x, door = [sx, 17 + U + 5, L.ship.z - L.ship.long];      // the wreck lies at a slant: her stern is about five cubes up
// The first cube of a material in a box, for the tests that need one of it to shoot at.
const first = (t, x0, x1, y0, y1, z0, z1) => { for (let y = y1; y >= y0; y--) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (type(x, y, z) === id(t)) return [x, y, z]; return null; };

ok('the cargo door is shut at the start', type(...door) === id('hull'));
s.command({ k: 'door' }); run(200);
ok('the door opens and the ramp comes down', type(...door) === 0 && [2, 6, 11].every(k => { const c = first('hull', sx, sx, 8 + U, 16 + U, door[2] - k, door[2] - k); return c !== null; }));

// A wooden crate: bullets chew it up.
let wood = s.count[id('wood')];
for (let k = 0; k < 20; k++) s.command({ k: 'shoot', c: first('wood', 82, 87, 8 + U, 20 + U, 104, 109) || [84, 12 + U, 104], d: [0, -1, 0], n: [0, 1, 0], power: 1 });
run(40);
ok('bullets break wood', s.count[id('wood')] < wood || s.debrisList().length > 0, `wood ${wood} -> ${s.count[id('wood')]}`);

// The hull is hard: twenty bullets leave it nearly whole.
let hull = s.count[id('hull')];
for (let k = 0; k < 20; k++) s.command({ k: 'shoot', c: [sx - 13, 16 + U, L.ship.z + 4], d: [1, 0, 0], n: [-1, 0, 0], power: 1 });
run(20);
ok('bullets barely mark the hull', hull - s.count[id('hull')] < 12, `lost ${hull - s.count[id('hull')]}`);

// Glass shatters as a pane.
let glass = s.count[id('glass')];
s.command({ k: 'shoot', c: first('glass', sx - 15, sx + 15, 16 + U, 32 + U, L.ship.z - 29, L.ship.z - 9), d: [0, -1, 0], n: [0, 1, 0], power: 1 }); run(30);
ok('one bullet shatters glass around it', glass - s.count[id('glass')] >= 3 || s.debrisList().some(p => p.t === id('glass')), `glass ${glass} -> ${s.count[id('glass')]}`);

// A blast, and what it reports back.
s.events().length = 0;
s.command({ k: 'boom', x: 128, y: 10 + U, z: 110, r: 6, who: 1 }); run(3);
ok('a grenade reports its blast, wider than the number the game gave', s.events().some(e => e.who === 1 && e.r0 === 6 && e.r > 8 && e.r < 8.5));
run(120);

// Fire, ice, acid, gore.
s.command({ k: 'burn', c: [100, 14 + U, 60], n: [0, 1, 0] });
s.command({ k: 'fill', x: 128, y: 11 + U, z: 100, r: 2.5, t: id('ice') });
ok('the ice gun leaves ice', s.count[id('ice')] > 10, `ice ${s.count[id('ice')]}`);
const acid = s.count[id('acid')];
s.command({ k: 'spray', from: [128, 20 + U, 60], to: [128, 10 + U, 100], t: id('acid'), n: 80, arc: 2, seed: 1 }); run(5);
ok('the spitter throws acid', s.count[id('acid')] > acid + 40, `acid ${acid} -> ${s.count[id('acid')]}`);
s.command({ k: 'gibs', x: 128, y: 14 + U, z: 90, n: 20 }); run(2);
ok('a dying creature leaves gore', s.count[id('gore')] >= 15, `gore ${s.count[id('gore')]}`);
s.command({ k: 'pulse', x: 128, y: 10 + U, z: 120, r: 18, d: [0, 0, -1], force: 1 });
run(30);

// ---- The crash site ----
// The ship is torn open, and each of the three containers with the player's gear has a red door that comes off when it is asked to.
{
  s.events().length = 0;
  const reds = () => L.gear.map(([x, z]) => { let n = 0; for (let y = 8 + U; y < 24 + U; y++) for (let b = -14; b <= 14; b++) for (let a = -14; a <= 14; a++) if (type(x + a, y, z + b) === id('red plastic')) n++; return n; }), before = reds();
  for (let n = 0; n < 3; n++) s.command({ k: 'gear', n });
  const told = s.events().filter(e => e.gear !== undefined).map(e => e.gear), after = reds();
  ok('the three gear containers open', told.join() === '0,1,2' && after.every((n, k) => before[k] - n > 30), `red cubes ${before} -> ${after}`);
  s.command({ k: 'gear', n: 0 }); ok('a container opens only once', s.events().filter(e => e.gear !== undefined).length === 3);
}
// The edge of the map, and the ridges, are too steep to climb: no step of six cubes or fewer leads up them, from any part of the valley.
{
  const { W, H, D } = s, land = new Set(['wall', 'stone', 'earth', 'turf'].map(id)), top = new Int16Array(W * D), seen = new Uint8Array(W * D), list = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let y = H - 2; while (y > 0 && !land.has(type(x, y, z))) y--; top[x + z * W] = y + 1; }
  for (const [x, z] of [[70, 120], [350, 50], [500, 120], [600, 190], [720, 84], [920, 196], [960, 80]]) { seen[x + z * W] = 1; list.push(x + z * W); }
  let high = 0;
  for (let h = 0; h < list.length; h++) {
    const x = list[h] % W, z = list[h] / W | 0;
    if (Math.min(x, z, W - 1 - x, D - 1 - z) < 8 && top[list[h]] > 30 + U) high++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + a, Z = z + b, n = X + Z * W; if (X < 1 || Z < 1 || X > W - 2 || Z > D - 2 || seen[n] || top[n] - top[list[h]] > 6) continue; seen[n] = 1; list.push(n); }
  }
  ok('nobody climbs out over the edge of the map', high === 0, `${high} places on top of the edge can be walked to`);
}

// ---- The journey ----
// Both worm bores are open from end to end: room for the player all along their lines. The second is shut only where it has fallen in.
{
  const open = (pts, skip) => {
    let blocked = 0;
    for (let k = 0; k + 1 < pts.length; k++) for (let j = 0; j < 10; j++) {
      const x = Math.round(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * j / 10), z = Math.round(pts[k][2] + (pts[k + 1][2] - pts[k][2]) * j / 10), y = Math.round(pts[k][1] + (pts[k + 1][1] - pts[k][1]) * j / 10);
      if (skip.some(([px]) => Math.abs(x - px) <= 4)) continue;
      for (let Y = y + 2; Y < y + 10; Y++) if (type(x, Y, z) !== 0 && type(x, Y, z) !== id('water')) { blocked++; if (blocked < 4) console.log('     in the bore:', N[type(x, Y, z)], x, Y, z); }
    }
    return blocked;
  };
  const one = open(s.BORE, []), two = open(s.BORE2, s.PLUGS);
  ok('the worm bores are open from end to end', one === 0 && two === 0, `blocked cubes ${one} and ${two}`);
  // Each bore lies inside its ridge: the only ways in from the open air are its two ends. Counted well over head height, where nothing but rock stands.
  const roofed = (x, y, z) => { for (let Y = y + 1; Y < s.H - 1; Y++) if (type(x, Y, z) === 1) return true; return false; };
  const holes = [[s.BORE, s.LEVEL.bore, s.LEVEL.out], [s.BORE2, s.LEVEL.bore2, s.LEVEL.out2]].map(([pts, ...ends]) => {
    const xs = pts.map(q => q[0]), zs = pts.map(q => q[2]), out = [];
    for (let z = Math.min(...zs) - 16; z <= Math.max(...zs) + 38 && z < s.D - 4; z++) for (let x = Math.min(...xs) - 6; x <= Math.max(...xs) + 6; x++) for (const y of [5 + U, 8 + U, 12 + U]) {
      if (type(x, y, z) === 1 || !roofed(x, y, z) || ends.some(e => Math.hypot(x - e[0], z - e[1]) < 23)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => type(x + a, y, z + b) !== 1 && !roofed(x + a, y, z + b))) out.push([x, y, z].join());
    }
    return out;
  });
  ok('the bores have no holes but their two ends', holes.every(h => h.length < 6), holes.map(h => h.length + ' cells ' + h.slice(0, 4).join(' | ')).join('; '));
  // The falls of earth shut the second bore, and digging opens them.
  const [px, pz] = s.PLUGS[0], shut = () => { let n = 0; for (let y = 6 + U; y < 14 + U; y++) if (type(px, y, pz) !== 0) n++; return n; }, before = shut();
  for (let k = -1; k <= 1; k++) s.command({ k: 'dig', x: px + k * 3, y: 5 + U, z: pz, r: 3.6, h: 13, d: [1, 0, 0] });
  run(5);
  ok('a fall of earth shuts the second bore until it is dug through', before >= 7 && shut() === 0, `cubes in the way ${before} -> ${shut()}`);
}
// A hanging load stays up until its strap is cut.
{
  const [hx, hz] = s.HANG[0], find = t => { const out = []; for (let y = 8 + U; y < 40 + U; y++) for (let z = hz - 10; z <= hz + 10; z++) for (let x = hx - 10; x <= hx + 14; x++) if (type(x, y, z) === t) out.push([x, y, z]); return out; };
  const up = find(id('dark metal')).filter(c => c[1] > 16 + U).length, low = () => find(id('dark metal')).filter(c => c[1] > 16 + U).length, before = up;
  run(500);          // for its first quarter of a minute the level is still trying each standing piece for balance, one at a time, and nothing new falls
  // As a bullet would: the strap is shot through.
  for (const [x, y, z] of find(id('red plastic'))) s.command({ k: 'shoot', c: [x, y, z], d: [0, 0, 1], n: [0, 0, -1], power: 3 });
  run(300);
  ok('a hanging load stays up, and falls when its strap is cut', before > 30 && low() <= 2, `cubes of it up in the tree ${before} -> ${low()}`);

// The gorge: the bridge is drawn back until the winch runs it out, and a giant cut at the foot comes down across the gap.
{
  const G = s.GORGE, zb = G.bridge + 3, metal = [id('metal'), id('dark metal')];
  const gaps = () => { let n = 0; for (let x = Math.ceil(s.rimX(zb, -1)); x <= s.rimX(zb, 1); x++) { let has = false; for (let y = 18 + U; y < 34 + U; y++) if (metal.includes(type(x, y, zb))) has = true; if (!has) n++; } return n; };
  const before = gaps();
  s.command({ k: 'bridge' }); run(200);
  ok('the drawbridge is drawn back until the winch runs it out', before > 30 && gaps() === 0, `columns of the river with no deck over them ${before} -> ${gaps()}`);
  const g = s.GIANTS[1], y = g.base + 5;
  for (let k = 0; k < 400 && g.step === -1; k++) {              // a bullet a tick, into the first wood it meets going east
    let x = g.x - 2; while (x < g.x + 5 && type(x, y + (k >> 2) % 2, g.z + k % 4) !== id('wood')) x++;
    if (x < g.x + 5) s.command({ k: 'shoot', c: [x, y + (k >> 2) % 2, g.z + k % 4], d: [1, 0, 0], n: [-1, 0, 0], power: 1 });
    run(1);
  }
  run(120);
  let bare = 0, worst = 0, last = -1;
  for (let x = g.x + 5; x <= s.rimX(g.z + 1, 1) + 2; x++) { let top = -1; for (let Y = 40 + U; Y > 15 + U; Y--) if (type(x, Y, g.z + 1) === id('wood')) { top = Y; break; } if (top < 0) bare++; else { if (last >= 0) worst = Math.max(worst, Math.abs(top - last)); last = top; } }
  ok('a giant cut at the foot comes down as a log across the gorge', g.step === -2 && bare === 0 && worst <= 2, `columns with no log ${bare}, biggest step along it ${worst}`);
  run(300);
  ok('the log stays where it fell', s.bodyList().filter(b => Math.hypot(...b.v) > .02 && Math.abs(b.p[0] - 530) < 40 && Math.abs(b.p[2] - G.narrows) < 30).length === 0 && [0, 1, 2, 3].every(b => { const x = Math.round(s.streamX(g.z)), y = Math.floor(g.py + (g.ey - g.py) * (x + .5 - g.px) / (g.ex - g.px)); return type(x, y, g.z + b) === id('wood'); }));
}
}
// Fire down a mound's vent burns the brood out.
{
  const [x, z] = L.nest[0];
  let y = 40 + U; while (type(x, y, z) !== id('brood') && y > 2) y--;
  s.command({ k: 'fill', x, y: y + 2, z, r: 2.5, t: id('oil') });
  for (let k = 0; k < 4; k++) s.command({ k: 'burn', c: [x + k % 2, y - k, z] });
  s.command({ k: 'burn', c: [x, y + 1, z] });                   // the oil catches every time; brood only three times in ten
  run(60);
  for (let k = 0; k < 4; k++) s.command({ k: 'burn', c: [x - k % 2, y - k, z + 1] });      // a second burst, as a player would give it
  run(700);
  ok('fire burns the brood out of a mound', s.marks()[0] < .3, `left ${s.marks()[0].toFixed(2)}`);
}
// One flame on the dry husk outside a mound finds its way in to the brood.
{
  const [x, z] = L.nest[1];
  let at = null;
  for (let r = 14; r > 0 && !at; r -= .5) { const X = Math.round(x + .6 * r), Z = Math.round(z - .8 * r); for (let y = 30 + U; y > 2; y--) if (type(X, y, Z) === id('husk')) { at = [X, y, Z]; break; } }
  if (at) s.command({ k: 'burn', c: at });
  run(300);
  ok('a flame on the husk of a mound burns in to the brood', !!at && s.marks()[1] < .3, at ? `lit at ${at}, left ${s.marks()[1].toFixed(2)}` : 'no husk found');
}
// The other two kinds of nest: a blister burns from its rim across the acid, a hive from the fuse at the foot of its spire.
{
  const top = (x, z, m) => { for (let y = 60; y > 0; y--) if (type(x, y, z) === id(m)) return y; return 0; };
  const kinds = L.nest.map(n => n[2]).join('');
  ok('there are two nests of each kind, and a mound by the crash site', kinds === '0012120', kinds);
  const acid = s.count[id('acid')];
  { const [x, z] = L.nest[2]; s.command({ k: 'burn', c: [x + 7, top(x + 7, z, 'husk'), z] }); run(200); }
  ok('a flame on the rim of an acid blister crosses to the brood', s.marks()[2] < .5, `left ${s.marks()[2].toFixed(2)}`);
  ok('the blisters keep their acid', s.count[id('acid')] >= acid - 30, `acid ${acid} -> ${s.count[id('acid')]}`);
  { const [x, z] = L.nest[3]; let y = 1; while (type(x, y, z) !== id('husk') && y < 40 + U) y++; s.command({ k: 'burn', c: [x, y, z] }); run(300); }
  ok('a flame at the foot of a spire climbs to the hive', s.marks()[3] < .5, `left ${s.marks()[3].toFixed(2)}`);
  ok('the hives that were left alone still stand', s.marks()[5] === 1 && s.marks()[4] === 1, `${s.marks()[4].toFixed(2)} and ${s.marks()[5].toFixed(2)}`);
}
// The gate: the field stands until it is told to open.
{
  const field = s.count[id('field')];
  s.command({ k: 'shoot', c: [L.gate[0], 12 + U, L.gate[1]], d: [1, 0, 0], n: [-1, 0, 0], power: 1.6 }); run(5);
  const held = s.count[id('field')] === field;
  s.command({ k: 'gate' }); run(120);
  const open = s.count[id('field')];
  ok('bullets do nothing to the gate, and it opens when the power is cut', held && field - open > 500 && open > 20000, `field ${field} -> ${open}, the rest being the dome`);
  // The shield dome over the stronghold stands until its pylons are down.
  s.command({ k: 'dome' }); run(200);
  ok('the shield dome comes down when it is told to', s.count[id('field')] === 0, `field ${open} -> ${s.count[id('field')]}`);
}
// The pylon on the wooden tower dies when the tower is shot out from under it.
{
  const before = s.marks()[L.nest.length];
  for (let r = 0; r < 30; r++) { for (const [a, b] of [[0, 0], [7, 0], [0, 7], [7, 7]]) for (const [da, db] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s.command({ k: 'shoot', c: [779 + a + da, 11 + U + r % 3, 60 + b + db], d: [1, 0, 0], n: [-1, 0, 0], power: 1.6 }); s.step(); }
  run(200);
  ok('the tower falls with its legs shot, and its pylon with it', before === 1 && s.marks()[L.nest.length] < .85, `pylon ${before.toFixed(2)} -> ${s.marks()[L.nest.length].toFixed(2)}`);
}
// Bone: the worm's ribs stand, and a bullet takes more out of them than out of stone.
{
  // One round straight down into each of twelve columns at least three cubes deep: how many cubes do they break in all?
  const find = m => { const out = []; for (let x = 730; x < 990 && out.length < 12; x += 3) for (let z = 40; z < 210 && out.length < 12; z += 3) for (let y = 40 + U; y > 6 + U; y--) { const u = type(x, y, z); if (u === id(m) && type(x, y + 1, z) === 0 && type(x, y - 1, z) === u && type(x, y - 2, z) === u) out.push([x, y, z]); if (u) break; } return out; };
  const lost = m => { const cs = find(m); for (const c of cs) s.command({ k: 'shoot', c, d: [0, -1, 0], n: [0, 1, 0], power: 1.6 }); run(1); return cs.length < 12 ? -1 : cs.reduce((n, c) => n + [0, 1, 2].filter(k => type(c[0], c[1] - k, c[2]) !== id(m)).length, 0); };
  const bone = lost('bone'), stone = lost('stone');
  ok('a bullet breaks more bone than stone', s.count[id('bone')] > 2000 && bone > stone && stone >= 0, `twelve rounds broke ${bone} cubes of bone and ${stone} of stone`);
}
// Digging takes the earth out of the cargo pod's doorway.
{
  const [x, z] = L.pod, plug = () => { let n = 0; for (let y = 8 + U; y < 22 + U; y++) for (let Z = z - 3; Z <= z; Z++) for (let X = x - 3; X <= x + 3; X++) if (type(X, y, Z) === id('earth')) n++; return n; }, before = plug();
  let y = 30 + U; while (type(x, y, z + 4) === 0) y--;
  for (let k = 0; k < 3; k++) s.command({ k: 'dig', x: x + .5, y: y + 1, z: z - k * 2, r: 3.6, h: 11, d: [0, 0, -1] });
  run(10);
  ok('digging clears the doorway of the cargo pod', before > 150 && plug() < before * .25, `earth ${before} -> ${plug()}`);
}
let worst = 0, sum = 0;
for (let k = 0; k < 200; k++) { const t = performance.now(); s.step(); const d = performance.now() - t; worst = Math.max(worst, d); sum += d; }
console.log(`200 ticks after all that: mean ${(sum / 200).toFixed(1)} ms, worst ${worst.toFixed(0)} ms`);

// A drop pod: it stands where it is put, hollow, with a doorway in each side; the mech's leaves only a broken rim.
{
  s.buildLevel(); s.command({ k: 'dome' }); run(120);
  const x = 970, z = 112, y = 9 + U;
  s.command({ k: 'boom', x, y: y + 1, z, r: 3.4, who: 2, exact: true }); s.command({ k: 'pod', x, y: y - 1, z }); run(5);
  const dark = id('dark metal'), hull = id('hull'), open = t => t === 0 || t === id('smoke') || t === id('fire'), leg = type(x + 3, y + 4, z + 2), door = type(x + 3, y + 3, z), inside = type(x, y + 4, z), roof = type(x, y + 10, z);
  run(700);
  ok('a drop pod stands where it lands', leg && leg === type(x + 3, y + 4, z + 2) && roof && roof === type(x, y + 10, z) && open(door) && open(inside), `leg ${N[leg]}, roof ${N[roof]}, doorway ${N[door]}, inside ${N[inside]}`);
  const before = s.count[dark] + s.count[hull];
  s.command({ k: 'pod', x: 970, y: 8 + U, z: 70, big: true }); run(5);
  ok('the mech\'s pod leaves a broken rim and nothing in the middle', s.count[dark] + s.count[hull] - before > 60 && type(970, 12 + U, 70) === 0 && type(970 + 4, 11 + U, 70) === 0, `metal +${s.count[dark] + s.count[hull] - before}`);
}

// What a spitter or a flyer leaves: a pool of acid on a crust. It stands for seconds, not for ever.
{
  s.buildLevel(); run(30);
  const acid = id('acid'), crust = id('crust'), a0 = s.count[acid];
  let y = 40 + U; while (!type(596, y, 152)) y--;
  s.command({ k: 'pool', x: 596, y: y + 2, z: 152 }); run(2);
  const made = s.count[acid] - a0, baked = s.count[crust]; run(200);      // the dish holds for 240 ticks
  const at4 = s.count[acid] - a0; run(3040);
  ok('a spitter leaves a pool of acid that stands for a while and then is gone', made >= 20 && baked >= 40 && at4 >= made * .9 && s.count[acid] - a0 <= made * .1, `acid ${made} at once, ${at4} after 3 s, ${s.count[acid] - a0} after 54 s; crust ${baked}`);
  const a1 = s.count[acid];
  s.command({ k: 'pool', x: 640, y: y + 22, z: 152, air: true }); run(2);
  const rain = s.count[acid] - a1; run(240);
  ok('a flyer\'s acid pools on the ground under it', rain >= 20 && s.count[acid] - a1 >= 20, `acid ${rain} at once, ${s.count[acid] - a1} after 4 s`);
}
