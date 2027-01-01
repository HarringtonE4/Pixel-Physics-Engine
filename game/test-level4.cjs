// Level four's map and its rules, without a browser. node --max-old-space-size=4096 test-level4.cjs [melt|pan|ship|fuse|strike|rock|pocket|thin|stair]
// With no word it builds the map and checks that it stands and comes to rest. Each word tries one of the level's own rules.
const S = require('./load4.cjs'), L = S.L4, B = L.BASE4, N = S.NAMES, T = i => S.typeAt(i);
const mode = process.argv[2] || 'rest', cnt = n => S.count[N.indexOf(n)];
const t0 = performance.now();
S.buildLevel();
console.log('size', S.W, S.H, S.D, 'built in', Math.round(performance.now() - t0), 'ms');
const run = (n, each) => { let worst = 0, sum = 0; for (let k = 0; k < n; k++) { if (each) each(k); const a = performance.now(); S.step(); const d = performance.now() - a; sum += d; worst = Math.max(worst, d); } return 'mean ' + (sum / n).toFixed(1) + ' worst ' + worst.toFixed(0) + ' ms'; };
const act = (what, more) => S.command({ k: 'act', what, ...more });
const say = (ok, text, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + text + (more ? '  ' + more : ''));
console.log('first 400 ticks:', run(400));
const m0 = S.marks().slice();
if (mode === 'rest') {
  const quiet = run(200), awake = S.awakeCount ? S.awakeCount() : -1, m = S.marks();
  console.log('quiet 200 ticks:', quiet, '| bodies', L.bodies().length);
  console.log('water', cnt('water'), 'ice', cnt('ice'), 'acid ice', cnt('acid ice'), 'oil', cnt('oil'), 'stone', cnt('stone'), 'metal', cnt('metal'));
  say(L.bodies().length === 0 && m[6] === 1 && m[7] === 1 && m[8] === 1 && m[13] === 1 && m.slice(16, 19).every(v => v > .9) && m.slice(19).every(v => v === 1) && cnt('acid ice') === (6 + L.LAKE_BLOCKS4.length) * 64,
    'Pale Anchor stands: nothing is falling, and the pans\' ice, the plug, the pipe\'s collars and the sleepers\' blocks are whole');  const perch = L.HAIL4.map(([x, y, z]) => { let n = 0; for (let Y = y; Y <= y + 1; Y++) for (let Z = z - 1; Z <= z + 1; Z++) for (let X = x - 1; X <= x + 1; X++) if (T(S.at(X, Y, Z)) === 1) n++; return n; });
  const pockets = m.slice(19 + L.SLEEP4.length);
  say(perch.every(n => n === 18) && pockets.length === L.POCKETS4.length && pockets.every(v => v === 1), 'the hailers\' ledges are there, and the steam pockets are shut', 'ledge cubes ' + perch.join(' ') + '; domes ' + pockets.join(' '));
}
if (mode === 'rock') {
  // A cold rock on the Run, a hot one beside it, and one of each on the lake.
  const top = (x, z) => { let y = S.H - 3; while (y > 8 && [0, 13, 14, 15].includes(T(S.at(x, y, z)))) y--; return y; };
  const y0 = top(236, 330), y1 = top(276, 330), ice0 = cnt('ice'), lava0 = cnt('lava');
  act('rock', { x: 236, z: 330, hot: false }); act('rock', { x: 276, z: 330, hot: true });
  const cost = run(120);
  const boulder = top(236, 330) - y0, lava = cnt('lava') - lava0, pool = (() => { let n = 0; for (let y = y1 - 6; y <= y1; y++) for (let z = 324; z <= 336; z++) for (let x = 270; x <= 282; x++) if (T(S.at(x, y, z)) === 8) n++; return n; })();
  say(boulder >= 4 && T(S.at(236, top(236, 330), 330)) === 6 && L.bodies().length < 3, 'a cold rock leaves a crater with a boulder of clear ice standing in it', 'boulder ' + boulder + ' over the old ground; ' + cost);
  say(lava > 0 && pool > 20, 'a hot rock leaves a pool and a burning core', 'lava ' + lava + ', water ' + pool);
  run(1800);
  say(cnt('lava') === lava0, 'and the core goes dark after half a minute');
  const lx = L.LAKE4.x + 30, lz = L.LAKE4.z, ly = top(lx, lz), w0 = T(S.at(lx, ly - 3, lz));
  act('rock', { x: lx, z: lz, hot: true }); run(40);
  say(w0 === 8 && top(lx, lz) < ly && T(S.at(lx, top(lx, lz), lz)) === 8, 'a rock on the lake goes through the ice and leaves open water', 'the lid stood at ' + ly + ', the water stands at ' + top(lx, lz));      // the water may rise a cube into the hole
}
if (mode === 'pocket') {
  const [px, pz] = L.POCKETS4[0], y = L.top4(px, pz), n0 = 19 + L.SLEEP4.length, water = () => { let n = 0; for (let Y = y - 5; Y <= y + 4; Y++) for (let Z = pz - 7; Z <= pz + 7; Z++) for (let X = px - 7; X <= px + 7; X++) if (T(S.at(X, Y, Z)) === 8) n++; return n; };
  const w0 = water();
  run(900);
  say(S.marks()[n0] === 1 && water() === w0, 'a steam pocket keeps its water and its lid for as long as it is left alone', 'water ' + w0);
  // Flame on the lid.
  let at = 0;
  for (let s = 1; s <= 20 && !at; s++) { run(30, k => { if (k % 4 === 0) S.command({ k: 'spray', from: [px - 12, y + 6, pz + .5], to: [px - 2, y + 2, pz + (k % 5) - 2], t: 16, n: 4, arc: 0, seed: s * 40 + k }); }); if (S.marks()[n0] < .8) at = s; }
  say(at > 0, 'a flame holes the lid', 'after ' + (at / 2) + ' s, lid at ' + S.marks()[n0].toFixed(2));
  act('burst', { n: 0 }); run(4);
  const steam = cnt('steam');
  run(200);
  say(steam > 150 && S.marks()[n0] === 0, 'and the pocket goes off: its water goes up as steam', 'steam ' + steam + '; bodies ' + L.bodies().length);
}
if (mode === 'thin') {
  const x = L.LAKE4.x - 30, z = L.LAKE4.z + 10, y = B.lakeTop;
  const lid = () => { let n = 0; for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) for (let Y = y - 2; Y < y; Y++) if (T(S.at(X, Y, Z)) === 6) n++; return n; };
  const n0 = lid();
  run(300);
  act('crack', { x, y: y - 1, z, r: 3.6 }); run(60);
  say(lid() < n0 - 40 && T(S.at(x, y - 3, z)) === 8, 'thin ice: the lake\'s lid gives way where something lands hard, and there is water under it', 'lid ' + n0 + ' to ' + lid());
  act('melt', { x: x + 20, y, z, r: 2.4 }); act('melt', { x: x + 20, y, z, r: 2.4 }); act('melt', { x: x + 20, y, z, r: 2.4 }); run(30);
  say(T(S.at(x + 20, y - 1, z)) !== 6 || T(S.at(x + 21, y - 1, z)) !== 6, 'and a cinder mite melts a hole in it under its own feet');
}

if (mode === 'melt') {
  // The burner held on the crack in the Curtain, from a little way back, following the face in.
  const y = B.ground + 5, face = () => { for (let X = 190; X > 139; X--) if (T(S.at(X, y, 243)) === 1) return X; return 139; };
  let secs = 0;
  for (let s = 0; s < 8 && face() > 139; s++, secs += 2.5) run(150, k => { if (k % 4 === 0) { const f = face(); S.command({ k: 'spray', from: [Math.min(188, f + 14), y + 1, 243.5], to: [f - 6, y - 1 + (k % 15) / 3, 243.5 + (k % 7 - 3)], t: 16, n: 4, arc: 0, seed: s * 300 + k }); } });
  say(face() === 139, 'a flame melts a tunnel through the Curtain', 'through in ' + secs + ' s of flame');
}
if (mode === 'pan') {
  const p = L.PANS4[0];
  run(360, k => { if (k % 4 === 0) S.command({ k: 'spray', from: [p.x - 14, B.hollow + 7, p.z + .5], to: [p.x - 3 + (k % 9), B.hollow + (k % 5), p.z + (k % 7) - 3], t: 16, n: 4, arc: 0, seed: k }); });
  run(300);
  const m = S.marks();
  say(m[3] > .6 && m[6] < .2 && m[4] < .2 && m[7] === 1, 'a block of ice melted in its pan leaves the pan under water', 'water ' + m[3].toFixed(2) + ', ice left ' + m[6].toFixed(2) + ', next pan water ' + m[4]);
}
if (mode === 'ship') {
  // The Meridian is level three's, cube for cube: the same counts of hull, glass and lamps inside her box, and a way out of her.
  const SH = L.SHIP4, c = {};
  for (let x = SH.x0; x < SH.x1; x++) for (let z = SH.zc - 48; z < SH.zc + 48; z++) for (let y = SH.floor - 4; y <= SH.roof + 1; y++) { const t = S.typeAt(S.at(x, y, z)); c[t] = (c[t] || 0) + 1; }
  const want = { 23: 33524, 30: 14168, 25: 19544, 19: 4636, 26: 525, 24: 132, 29: 25 };      // counted in level three's ship (a cube-by-cube comparison of the two found no difference): metal, dark metal, hull, glass, core, plastic, red plastic
  const off = Object.keys(want).filter(t => c[t] !== want[t]);
  say(off.length === 0, 'the Meridian is level three\'s ship, cube for cube', off.length ? 'differs: ' + off.map(t => t + ' ' + c[t] + ' for ' + want[t]).join(', ') : 'hull, glass, deck and lamps all match');
  const door = (SH.door[0] + SH.door[1]) >> 1, zA = SH.zc - L.shipHalf4(door);
  let open = true; for (let y = SH.floor; y < SH.floor + 12; y++) for (let z = zA - 6; z <= zA + 3; z++) if (S.typeAt(S.at(door, y, z)) !== 0) open = false;
  say(open && S.typeAt(S.at(door, SH.floor - 1, zA)) !== 0 && L.top4(door, zA - 4) >= SH.floor - 3, 'the breach in her north side is open, with ground outside no more than a step down', 'ground outside ' + L.top4(door, zA - 4) + ', her deck ' + SH.floor);
}
if (mode === 'fuse') {
  act('fuse');
  let at = 0;
  for (let s = 1; s <= 12 && !at; s++) { run(60); if (S.marks()[13] < .6) at = s; }
  run(600);
  const m = S.marks();
  say(at > 0 && at <= 10 && m[14] > .5, 'the fuse burns along the dam, the plug goes and the Header floods the canyon', 'plug gone after ' + at + ' s, canyon ' + Math.round(m[14] * 100) + '% wet');
  act('wall'); run(300);
  say(S.marks()[15] === 1, 'and the wall of nest across the channel is torn out');
}
if (mode === 'strike') {
  act('strike');
  const cost = run(400), S4 = L.STRIKE4;
  let open = true;
  for (let y = L.RAMP4.high + 2; y <= B.ground + 4; y++) if (T(S.at(S4.x, y, S4.z)) !== 0) open = false;
  // The way in and out: along the ramp's middle no step is more than three cubes (loose rubble lands on it) and there is room to stand all the way.
  const R = L.RAMP4, line = []; let step = 0, room = true;
  for (let x = R.top - 3; x <= R.foot + 2; x++) { let y = B.hollow; while (y < B.ground + 8 && T(S.at(x, y, S4.z)) !== 0) y++; line.push(y); for (let k = 0; k < 9; k++) if (T(S.at(x, y + k, S4.z)) !== 0) room = false; }
  for (let k = 1; k < line.length; k++) step = Math.max(step, Math.abs(line[k] - line[k - 1]));
  say(open && step <= 3 && room && Math.abs(line[0] - B.ground) <= 3 && line[line.length - 1] === B.hollow && L.bodies().length < 6, 'the charges open the mine head, and a ramp of rubble runs from the yard down to the gallery floor', 'heights ' + line.join(' ') + '; worst step ' + step + '; ' + cost);
}

if (mode === 'stair') {
  const A = L.STAIR4, G = B.ground, FIELD = N.indexOf('field'), gate = () => { let n = 0; for (let y = G; y <= G + A.high; y++) for (let x = A.x0; x <= A.x1; x++) if (T(S.at(x, y, A.z1)) === FIELD) n++; return n; };
  let clear = true, floor = true;
  for (let z = A.z1 - 1; z >= A.z0; z--) { const f = G + (A.z1 - z); for (let x = A.x0; x <= A.x1; x++) { for (let y = f; y <= Math.min(S.H - 3, f + 9); y++) if (T(S.at(x, y, z)) !== 0) clear = false; if (T(S.at(x, f - 1, z)) !== 1) floor = false; } }
  say(FIELD > 0 && gate() === 5 * (A.high + 1) && clear && floor && T(S.at(A.x0 + 2, B.high + 1, A.z0)) === 0, 'the miners\' stair runs from the plain to the top of the plateau, with a field across its foot', 'gate ' + gate());
  // Flame and shots at the wall beside the door: nobody digs round the field.
  const wall = () => { let n = 0; for (let y = G; y <= G + 8; y++) for (let x = A.x0 - 3; x <= A.x0 - 2; x++) if (T(S.at(x, y, A.z1)) === 1) n++; return n; }, w0 = wall();
  run(120, k => { if (k % 4 === 0) S.command({ k: 'spray', from: [A.x0 - 3, G + 5, A.z1 + 12], to: [A.x0 - 3, G + 4, A.z1], t: 16, n: 4, arc: 0, seed: 7 + k }); if (k % 10 === 0) S.command({ k: 'shoot', c: [A.x0 - 2.5, G + 3 + (k % 3), A.z1 + .5], d: [0, 0, -1], n: 1, power: 1 }); });
  say(wall() === w0 && gate() === 5 * (A.high + 1), 'and neither flame nor shot opens a way round it', 'wall ' + w0 + ' to ' + wall());
  act('stair'); run(30);
  say(gate() === 0 && L.bodies().length < 2, 'the field goes when the breaker is thrown');
}
