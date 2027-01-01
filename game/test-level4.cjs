// Level four's map and its rules, without a browser. node --max-old-space-size=4096 test-level4.cjs [melt|hall|ship|drain|nest|pump|rock|pocket|thin]
// With no word it builds the map and checks that it stands and comes to rest. Each word tries one of the level's own rules.
const S = require('./load4.cjs'), L = S.L4, B = L.BASE4, N = S.NAMES, T = i => S.typeAt(i);
const mode = process.argv[2] || 'rest', cnt = n => S.count[N.indexOf(n)];
const t0 = performance.now();
S.buildLevel();
console.log('size', S.W, S.H, S.D, 'built in', Math.round(performance.now() - t0), 'ms');
const run = (n, each) => { let worst = 0, sum = 0; for (let k = 0; k < n; k++) { if (each) each(k); const a = performance.now(); S.step(); const d = performance.now() - a; sum += d; worst = Math.max(worst, d); } return 'mean ' + (sum / n).toFixed(1) + ' worst ' + worst.toFixed(0) + ' ms'; };
const act = (what, more) => S.command({ k: 'act', what, ...more });
const say = (ok, text, more = '') => console.log((ok ? 'ok   ' : 'FAIL ') + text + (more ? '  ' + more : ''));
const J = 5, NE = J + L.JOINTS4.length, PO = NE + L.NESTS4.length, PK = PO + L.SLEEP4.length;      // where each list starts in the marks
const spray = (from, to, seed) => S.command({ k: 'spray', from, to, t: 16, n: 4, arc: 0, seed });
console.log('first 400 ticks:', run(400));
if (mode === 'rest') {
  const quiet = run(200), m = S.marks();
  console.log('quiet 200 ticks:', quiet, '| bodies', L.bodies().length);
  console.log('water', cnt('water'), 'ice', cnt('ice'), 'stone', cnt('stone'), 'metal', cnt('metal'), 'dark metal', cnt('dark metal'), 'lava', cnt('lava'), 'husk', cnt('husk'));
  say(L.bodies().length === 0 && m[2] > .97 && m[3] > .97 && m.slice(J, NE).every(v => v > .98) && m.slice(NE, NE + 3).every(v => v > .85) && m.slice(NE + 3, PO).every(v => v === 0) && m.slice(PO, PK).every(v => v > .97) && m.slice(PK).every(v => v > .98),
    'Pale Anchor stands: nothing is falling, and the furnace\'s ice, the Well, the pipe\'s collars, three nests and the sleepers\' blocks are whole', m.map(v => +v.toFixed(2)).join(' '));
  const perch = L.HAIL4.map(([x, y, z]) => { let n = 0; for (let Y = y; Y <= y + 1; Y++) for (let Z = z - 1; Z <= z + 1; Z++) for (let X = x - 1; X <= x + 1; X++) if (T(S.at(X, Y, Z)) === 1) n++; return n; });
  say(perch.every(n => n === 18), 'the hailers\' ledges are there', perch.join(' '));
  // Every place the marshal has to stand at has a floor and room over it.
  const E = L.LEVEL4, room = ([x, y, z]) => { for (let Y = y; Y < y + 9; Y++) if (T(S.at(Math.floor(x), Y, Math.floor(z))) !== 0) return false; return T(S.at(Math.floor(x), y - 1, Math.floor(z))) !== 0; };
  const bad = ['start', 'ramp', 'door', 'drill', 'hall', 'lever', 'yard'].filter(k => !room(E[k]));
  say(!bad.length, 'there is room to stand at every marker', bad.join(' '));
}
if (mode === 'melt') {
  // The burner held on the foot of the slide, in line with the drill house's door, following the face in.
  const [dx, , dz] = L.LEVEL4.dig, y = B.ground + 5, goal = L.HOUSES4.drill.x0, face = () => { for (let X = dx; X < goal; X++) { const t = T(S.at(X, y, dz)); if (t === 1 || t === 6) return X; } return goal; };
  let secs = 0;
  for (let s = 0; s < 12 && face() < goal; s++, secs += 2.5) run(150, k => { if (k % 4 === 0) { const f = face(); spray([Math.max(dx - 4, f - 14), y + 1, dz + .5], [f + 6, y - 1 + (k % 15) / 3, dz + .5 + (k % 7 - 3)], s * 300 + k); } });
  say(face() >= goal, 'a flame melts a way through the slide to the drill house\'s door', 'through in ' + secs + ' s of flame');
}
if (mode === 'hall') {
  const D = L.DOOR_ICE4, I = L.HEARTH4.ice, y = B.ground + 5;
  let s = 0; const door = () => { let n = 0; for (let Y = B.ground; Y < B.ground + 9; Y++) for (let Z = 198; Z <= 204; Z++) for (let X = D.x0; X <= D.x1; X++) if (T(S.at(X, Y, Z)) === 6) n++; return n; }, d0 = door();
  for (; s < 12 && door() > 20; s++) run(60, k => { if (k % 4 === 0) spray([D.x1 + 12, y + 1, 201.5], [D.x0 - 4, B.ground + (k % 11), 198 + (k * 3 % 7)], s * 90 + k); });
  say(door() <= 20, 'the ice in the plant\'s doorway melts', d0 + ' cubes, ' + s + ' s of flame');
  let q = 0; for (; q < 15 && S.marks()[2] > .35; q++) run(60, k => { if (k % 4 === 0) spray([84.5, y + 2, 203.5], [70 + (k * 3 % 21), B.ground + (k % 12), 190], q * 90 + k); });
  say(S.marks()[2] <= .35, 'and so does the ice over the furnace', q + ' s, ' + S.marks()[2].toFixed(2) + ' left');
  act('furnace'); for (let n = 0; n < 16; n++) { act('heat', { far: 999 }); run(8); }
  say(door() === 0, 'the lit furnace clears what is left of the ice in the doorway', door() + ' cubes left');
  const c = cnt('core'); run(600);
  say(S.marks()[0] === 1 && cnt('lava') > 20 && cnt('core') === c && L.bodies().length < 2, 'the ember stays alight in the furnace, and the heat pipes\' lamps are lit', 'lava ' + cnt('lava'));
}
if (mode === 'ship') {
  // The Meridian is level three's, cube for cube: the same counts of hull, glass and lamps inside her box, and a way out of her.
  const SH = L.SHIP4, c = {}, X = x => SH.turnX - x, Z = z => SH.turnZ - z;
  for (let x = SH.x0; x < SH.x1; x++) for (let z = SH.zc - 48; z < SH.zc + 48; z++) for (let y = SH.floor - 4; y <= SH.roof + 1; y++) { const t = T(S.at(X(x), y, Z(z))); c[t] = (c[t] || 0) + 1; }
  const want = { 23: 33524, 30: 14168, 25: 19544, 19: 4636, 26: 525, 24: 132, 29: 25 };      // counted in level three's ship (a cube-by-cube comparison of the two found no difference): metal, dark metal, hull, glass, core, plastic, red plastic
  const off = Object.keys(want).filter(t => Math.abs(c[t] - want[t]) > 0);
  say(off.length === 0, 'the Meridian is level three\'s ship, cube for cube', off.length ? 'differs: ' + off.map(t => N[t] + ' ' + c[t] + ' for ' + want[t]).join(', ') : 'hull, glass, deck and lamps all match');
  const door = X((SH.door[0] + SH.door[1]) >> 1), zA = Z(SH.zc - L.shipHalf4((SH.door[0] + SH.door[1]) >> 1));
  let open = true; for (let y = SH.floor; y < SH.floor + 12; y++) for (let z = zA - 3; z <= zA + 6; z++) if (T(S.at(door, y, z)) !== 0) open = false;
  say(open && T(S.at(door, SH.floor - 1, zA)) !== 0 && L.top4(door, zA + 4) >= SH.floor - 3, 'the breach in her side is open, with ground outside no more than a step down', 'at ' + door + ',' + zA + ', ground outside ' + L.top4(door, zA + 4) + ', her deck ' + SH.floor);
}
if (mode === 'drain') {
  const w = [S.marks()[3]];
  let cost = '';
  for (let y = B.lakeIce - 1; y >= B.lakeBed; y--) { act('drain', { y }); cost = run(200); w.push(S.marks()[3]); }
  say(w.every((v, k) => !k || v <= w[k - 1]) && w[w.length - 1] < .05 && T(S.at(L.LAKE4.x, B.lakeIce, L.LAKE4.z)) === 6, 'the pumps draw the Well down a cube at a time, and its lid stays up', w.map(v => v.toFixed(2)).join(' ') + '; ' + cost);
  act('lid'); cost = run(300);
  let lid = 0; for (let z = 212; z <= 300; z += 4) for (let x = 212; x <= 300; x += 4) if (Math.hypot(x - 256, z - 256) < 44 && T(S.at(x, B.lakeIce + 1, z)) === 6) lid++;
  say(lid === 0 && S.marks()[4] === 1 && L.bodies().length < 3, 'then the lid comes down and the floor of the Well lies open', cost);
}
if (mode === 'nest') {
  act('nest', { n: 4 }); run(100);
  say(S.marks()[NE + 4] > .85 && L.bodies().length === 0, 'a new nest stands', S.marks()[NE + 4].toFixed(2));
  const [x, z] = L.NESTS4[4], y = L.top4(x, z);
  let s = 0; for (; s < 12 && S.marks()[NE + 4] > .4; s++) run(60, k => { if (k % 4 === 0 && s < 4) spray([x + 14, y + 5, z + .5], [x - 2, y + (k % 7), z + (k % 9) - 4], s * 80 + k); });
  say(S.marks()[NE + 4] <= .4, 'and a flame burns it out', s + ' s, ' + S.marks()[NE + 4].toFixed(2) + ' left');
}
if (mode === 'pump') {
  const [x, z] = L.PUMPS4[1], tally = () => { let n = 0; for (let Y = B.ground; Y < B.ground + 11; Y++) for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) if (T(S.at(X, Y, Z)) !== 0) n++; return n; }, whole = tally(), got = [];
  for (const how of [1, 2, 3, 1]) { act('pump', { n: 1, how }); run(60); got.push(tally()); }
  say(got[0] === whole && got[1] < whole && got[2] < got[1] && got[3] >= whole - 4 && L.bodies().length < 2, 'a pump is knocked about, broken down and mended', [whole, ...got].join(' '));
  act('joint', { n: 1 }); run(60); say(S.marks()[J + 1] > .95, 'and a joint of the pipe freezes');
}
if (mode === 'rock') {
  // A cold rock in the north valley, a hot one beside it, and one on the Well.
  const top = (x, z) => { let y = S.H - 3; while (y > 8 && [0, 13, 14, 15].includes(T(S.at(x, y, z)))) y--; return y; };
  const P = [[184, 250], [130, 340]].map(([x, z]) => [x, z]), [c, h] = P, y0 = top(...c), y1 = top(...h), lava0 = cnt('lava');
  act('rock', { x: c[0], z: c[1], hot: false }); act('rock', { x: h[0], z: h[1], hot: true });
  const cost = run(120), lava = cnt('lava') - lava0;
  let pool = 0; for (let y = y1 - 6; y <= y1; y++) for (let z = h[1] - 6; z <= h[1] + 6; z++) for (let x = h[0] - 6; x <= h[0] + 6; x++) if (T(S.at(x, y, z)) === 8) pool++;
  say(top(...c) - y0 >= 4 && T(S.at(c[0], top(...c), c[1])) === 6, 'a cold rock leaves a boulder of clear ice standing in a crater', 'boulder ' + (top(...c) - y0) + '; ' + cost);
  say(lava > 0 && pool > 20, 'a hot rock leaves a pool and a burning core', 'lava ' + lava + ', water ' + pool);
  run(1800); say(cnt('lava') <= lava0, 'and the core goes dark after half a minute');
}
if (mode === 'pocket') {
  const [px, pz] = L.POCKETS4[0], y = L.top4(px, pz);
  run(600); say(S.marks()[PK] === 1, 'a steam pocket keeps its water and its lid for as long as it is left alone');
  let at = 0; for (let s = 1; s <= 20 && !at; s++) { run(30, k => { if (k % 4 === 0) spray([px - 12, y + 6, pz + .5], [px - 2, y + 2, pz + (k % 5) - 2], s * 40 + k); }); if (S.marks()[PK] < .8) at = s; }
  say(at > 0, 'a flame holes the lid', 'after ' + at / 2 + ' s');
  act('burst', { n: 0 }); run(4); const steam = cnt('steam'); run(200);
  say(steam > 150 && S.marks()[PK] === 0, 'and the pocket goes off', 'steam ' + steam + '; bodies ' + L.bodies().length);
}
if (mode === 'thin') {
  const x = L.LAKE4.x - 20, z = L.LAKE4.z + 8, y = B.lakeTop, lid = () => { let n = 0; for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) for (let Y = y - 2; Y < y; Y++) if (T(S.at(X, Y, Z)) === 6) n++; return n; }, n0 = lid();
  act('crack', { x, y: y - 1, z, r: 3.6 }); run(60);
  say(lid() < n0 - 40 && T(S.at(x, y - 3, z)) === 8, 'thin ice: the Well\'s lid gives way where something lands hard, and there is water under it', 'lid ' + n0 + ' to ' + lid());
}
