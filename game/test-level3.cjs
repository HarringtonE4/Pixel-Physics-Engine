// node test-level3.cjs : builds level three, lets it settle, and prints what stands and how long a tick takes.
// node test-level3.cjs leak : also opens a weak point and the silo's hatch, and says where the sand ends up.
const S = require('./load3.cjs'), L = S.L3, B = L.BASE3;
let t = Date.now();
S.buildLevel();
console.log('size', S.W, S.H, S.D, 'built in', Date.now() - t, 'ms');
const names = S.NAMES, show = () => names.map((n, i) => S.count[i] ? n + ' ' + S.count[i] : '').filter(Boolean).slice(2).join(', ');
console.log(show());
const time = n => { let sum = 0, worst = 0; for (let k = 0; k < n; k++) { const s = performance.now(); S.step(); const d = performance.now() - s; sum += d; worst = Math.max(worst, d); } return 'mean ' + (sum / n).toFixed(2) + ' ms, worst ' + worst.toFixed(1) + ' ms'; };
const glass = S.count[19], core = S.count[26], metal = S.count[23];
console.log('first 300 ticks:', time(300), '| awake blocks', S.awakeBlocks());
console.log('next 600 ticks:', time(600), '| awake blocks', S.awakeBlocks());
console.log('quiet 200 ticks:', time(200), '| awake blocks', S.awakeBlocks());
const falling = S.chunkList().filter(c => c.id && !c.rest).length;
console.log('bodies', S.bodyList().length, 'falling chunks', falling);
for (const b of S.bodyList().slice(0, 8)) console.log('  body at', b.p.map(Math.round).join(','), 'cubes', b.n);
// Sand that is where no sand should be: under the roof, away from the plug.
const type = (x, y, z) => S.typeAt(S.at(x, y, z));
let stray = 0;
for (let y = B.low; y < B.roof; y++) for (let z = B.z0; z <= B.z1; z += 3) for (let x = 140; x < 960; x += 3) if ((x < 470 || x > 610) && type(x, y, z) === 4) { let f = y; while (type(x, f, z) === 4) f--; if (type(x, f, z) !== 23) stray++; }      // sand standing on metal is in one of the glass hoppers
console.log('sand under the roof away from the plug:', stray);
const ok = S.bodyList().length === 0 && !falling && S.count[19] === glass && S.count[26] === core && S.count[23] === metal && !stray;
console.log(ok ? 'ok   the base stands: nothing is falling, no glass, lantern or metal was lost, and the roof holds the sand' : 'FAIL');
if (process.argv[2] === 'leak') {
  const top = (x, z, from, to) => { for (let y = from; y >= to; y--) if (type(x, y, z) === 4) return y + 1; return to; };
  const l = L.LEAKS3[0], T = L.TERRACE3;
  S.command({ k: 'act', what: 'leak', n: 0 });
  for (let s = 1; s <= 30; s++) { const c = time(60); if (s % 5 === 0) console.log(`leak by the terrace, ${s} s: ${c} | sand is ${top(l.x, l.z, B.roof - 1, B.up) - B.up} high under the hole, ${top(l.x, T.z1 + 1, B.roof - 1, B.up) - B.up} at the terrace's edge (terrace ${T.top - B.up})`); }
  const s3 = L.SILO3, mx = (s3.x0 + s3.x1) >> 1, mz = (s3.z0 + s3.z1) >> 1;
  S.command({ k: 'act', what: 'silo' });
  for (let s = 1; s <= 40; s++) { const c = time(60); if (s % 5 === 0) console.log(`silo, ${s} s: ${c} | sand is ${top(mx, mz, B.sand + 30, B.low) - B.low} high in the middle, ${top(s3.x0, s3.z0, B.sand + 30, B.low) - B.low} in the corner (roof ${B.roof - B.low})`); }
}
if (process.argv[2] === 'lift') {
  // The lift: let the sand out of the hopper and a body standing on the platform rides down; fill the hopper and it rides up.
  const fs = require('fs'), World = new Function('MAPW', 'MAPH', 'MAPD', fs.readFileSync(__dirname + '/world.js', 'utf8') + '\nreturn World;')(S.W, S.H, S.D);
  const l = L.LIFT3, body = { x: (l.x0 + l.x1) / 2, y: l.high, z: (l.z0 + l.z1) / 2, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0 };
  const lift = () => S.marks().slice(-10, -5);
  const run = (secs, label) => {
    let worst = 0;
    for (let s = 1; s <= secs; s++) {
      for (let k = 0; k < 60; k++) { const t = performance.now(); S.step(); worst = Math.max(worst, performance.now() - t); L.markDirty(); S.refresh(); World.vox = S.vox; S.shove([body.x, body.y, body.z]); World.move(body, 1 / 60, 0, 0, 0, false); }
      if (s % 4 === 0 || s === secs) { const m = lift(); console.log(`${label}, ${s} s: platform at ${m[0]}, hopper ${Math.round(m[1] * 100)}%, hatch ${m[2] ? 'open' : 'shut'}, chute ${m[3] ? 'open' : 'shut'} | rider at height ${body.y.toFixed(1)} | worst step ${worst.toFixed(1)} ms`); }
    }
  };
  S.command({ k: 'act', what: 'lift', up: false }); run(24, 'down');
  const down = lift()[0] === l.low && Math.abs(body.y - l.low) < 1.5;
  S.command({ k: 'act', what: 'lift', up: true }); run(40, 'up');
  const up = lift()[0] === l.high && Math.abs(body.y - l.high) < 1.5 && !lift()[3];
  S.command({ k: 'act', what: 'lift', up: false }); run(24, 'down again');
  S.command({ k: 'act', what: 'lift', up: true }); run(40, 'up again');
  const again = lift()[0] === l.high && Math.abs(body.y - l.high) < 1.5;
  console.log(down && up && again ? 'ok   the lift carried its rider down, up, down and up again' : `FAIL down ${down} up ${up} again ${again}`);
}
if (process.argv[2] === 'tube') {
  // The mining laser: start it, let it run, and a body must be able to walk from the Cistern through the tube into the Engine Deep.
  const fs = require('fs'), World = new Function('MAPW', 'MAPH', 'MAPD', fs.readFileSync(__dirname + '/world.js', 'utf8') + '\nreturn World;')(S.W, S.H, S.D);
  const T = L.TUBE3, tube = () => S.marks().slice(-5, -2);
  S.command({ k: 'act', what: 'laser', on: true });
  let n = 0, sum = 0, worst = 0;
  while (!tube()[2] && n < 60 * 120) { const t = performance.now(); S.step(); const d = performance.now() - t; sum += d; worst = Math.max(worst, d); n++; if (n % 600 === 0) console.log(`${n / 60} s: tube ${Math.round(tube()[1] * 100)}%`); }
  for (let k = 0; k < 300; k++) S.step();
  let left = 0;
  for (let x = T.x0; x <= T.x1; x++) for (let y = T.y0; y < T.y0 + T.high; y++) for (let z = T.z0; z <= T.z1; z++) if (S.typeAt(S.at(x, y, z)) === 4) left++;
  L.markDirty(); S.refresh(); World.vox = S.vox;
  const P = { x: T.x0 - 14, y: T.y0, z: 128, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0 };
  for (let t = 0; t < 60 * 20 && P.x < T.x1 + 10; t++) World.move(P, 1 / 60, 1, 0, 30, false);
  const falling = S.chunkList().filter(c => c.id && !c.rest).length;
  console.log(`through in ${(n / 60).toFixed(0)} s; step mean ${(sum / n).toFixed(1)} ms, worst ${worst.toFixed(0)} ms; sand left in the bore ${left}; falling pieces ${falling}, bodies ${S.bodyList().length}; walker reached x ${P.x.toFixed(0)} at height ${P.y.toFixed(1)}`);
  console.log(tube()[2] && P.x >= T.x1 + 10 && !falling ? 'ok   the laser melted a tube through the plug and a walker went through it' : 'FAIL');
  // The heart and the field: the field goes when told, and the heart's glass is all there.
  const m0 = S.marks().slice(-2); S.command({ k: 'act', what: 'shield' }); S.step(); const m1 = S.marks().slice(-2);
  console.log(m0[0] === 1 && m0[1] === 0 && m1[1] === 1 ? 'ok   the heart is whole and the field over the silo door came down' : `FAIL heart ${m0} ${m1}`);
}
if (process.argv[2] === 'plasma') {
  // Plasma on the sand plug: the cube struck is gone, the sand touching it is glass, and a second shot goes on through the glass.
  const y = B.low + 5, z = 128, T = (x, yy = y, zz = z) => S.typeAt(S.at(x, yy, zz));
  let x = 480; while (T(x) !== 4 && x < 560) x++;                    // the first sand going east at that height
  const sand0 = S.count[4], glass0 = S.count[19];
  S.command({ k: 'plasma', c: [x, y, z] }); S.step();
  const one = T(x) !== 4 && T(x + 1) === 19 && T(x + 1, y, z + 1) === 19 && T(x + 1, y - 1, z) === 19;
  console.log(`first shot at ${x}: the cube is now ${S.NAMES[T(x)]}, east of it ${S.NAMES[T(x + 1)]}, over it ${S.NAMES[T(x, y + 1)]}; glass made ${S.count[19] - glass0}`);
  let worst = 0, sum = 0, n = 0;
  for (let k = 1; k <= 30; k++) {                                    // thirty more, each at the next cube east: through the glass and on
    S.command({ k: 'plasma', c: [x + k, y, z] });
    for (let j = 0; j < 6; j++) { const t = performance.now(); S.step(); const d = performance.now() - t; worst = Math.max(worst, d); sum += d; n++; }
  }
  for (let j = 0; j < 300; j++) S.step();
  let bore = 0; for (let k = 0; k <= 30; k++) if (T(x + k) === 0 || T(x + k) === 13 || T(x + k) === 14) bore++;
  const falling = S.chunkList().filter(c => c.id && !c.rest).length;
  console.log(`after 31 shots: ${bore} of 31 cubes of the bore are open, glass made ${S.count[19] - glass0}, sand gone ${sand0 - S.count[4]}, step mean ${(sum / n).toFixed(1)} ms worst ${worst.toFixed(0)} ms, falling pieces ${falling}, bodies ${S.bodyList().length}`);
  console.log(one && bore >= 28 ? 'ok   plasma burns sand away, fuses the sand round the hole to glass, and goes on through glass' : 'FAIL');
}
