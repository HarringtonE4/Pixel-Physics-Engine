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
for (let y = B.low; y < B.roof; y++) for (let z = B.z0; z <= B.z1; z += 3) for (let x = 140; x < 960; x += 3) if ((x < 470 || x > 610) && type(x, y, z) === 4) stray++;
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
