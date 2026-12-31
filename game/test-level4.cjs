// Level four's map and its rules, without a browser. node --max-old-space-size=4096 test-level4.cjs [melt|pan|acid|feed|fuse|strike]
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
  say(L.bodies().length === 0 && m[6] === 1 && m[7] === 1 && m[8] === 1 && m[9] === 1 && m[13] === 1 && m.slice(16, 19).every(v => v > .9) && m.slice(19).every(v => v === 1) && cnt('acid ice') === 6 * 64,
    'Pale Anchor stands: nothing is falling, and the pans\' ice, the bulkhead, the plug, the pipe\'s collars and the sleepers\' blocks are whole');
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
  say(m[3] > .6 && m[6] < .2 && m[4] === 0, 'a block of ice melted in its pan leaves the pan under water', 'water ' + m[3].toFixed(2) + ', ice left ' + m[6].toFixed(2));
}
if (mode === 'acid') {
  const K = L.BULKHEAD4;
  act('take', { n: 0 }); act('set', { x: 353, y: B.hollow, z: K.wall[0] - 4 });
  run(600, k => { if (k % 6 === 0) S.command({ k: 'spray', from: [355, B.hollow + 6, K.wall[0] - 16], to: [355, B.hollow + 2, K.wall[0] - 3], t: 16, n: 3, arc: 0, seed: k }); });
  const left = S.marks()[9];
  say(left < .985 && cnt('acid ice') < 6 * 64, 'frozen acid, warmed, eats into the bulkhead', 'stone left ' + left.toFixed(3));
  S.command({ k: 'smash', x: 355, y: B.hollow + 5, z: K.wall[0], r: 2, d: [0, 0, 1], force: .6, chance: 1 }); run(30);
  act('breach'); run(120);
  say(S.marks()[9] < .05 && S.marks()[10] === 1, 'and the bulkhead gives way');
}
if (mode === 'feed') {
  // The valve, then a sheet of ice from the freezer every few seconds, as a player would lay them.
  const R = L.ROOMS4.shaft, top = () => S.marks()[12];
  act('breach'); run(60); act('feed');
  let cost = '';
  for (let s = 0; s < 14; s++) { cost = run(300); if (s % 2) S.command({ k: 'fill', x: 355, y: R.y0 + top() - 1.2, z: 219, r: 5.2, t: 6, only: 8 }); }
  const gallery = [0, 1, 2].map(n => S.marks()[3 + n]).join(' ');
  say(top() >= 54 && m0[12] === 0, 'the feed fills the shaft to within a jump of its rim, and nothing leaks past the field at its foot', 'level ' + top() + ' of ' + (R.y1 - R.y0 + 1) + ' after 70 s; ' + cost);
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
  for (let y = B.hollow + 18; y <= B.ground + 4; y++) if (T(S.at(S4.x, y, S4.z)) !== 0) open = false;
  const heap = (() => { for (let y = B.roof; y >= B.hollow; y--) if (T(S.at(S4.x, y, S4.z)) !== 0) return y + 1 - B.hollow; return 0; })();
  say(open && heap >= 12 && L.bodies().length < 6, 'the strike opens the yard into the gallery, over a heap of rubble high enough to jump out from', 'heap ' + heap + ' high; ' + cost);
}
