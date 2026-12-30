// node test-level2.cjs : builds level two, lets it settle, and prints what stands and how long a tick takes.
const S = require('./load2.cjs'), L = S.L2;
let t = Date.now();
S.buildLevel();
console.log('built in', Date.now() - t, 'ms');
const names = S.NAMES, show = () => names.map((n, i) => S.count[i] ? n + ' ' + S.count[i] : '').filter(Boolean).slice(2).join(', ');
console.log(show());
console.log('put on top of something:', L.CLIMBED.filter(c => c[3] - c[1] > 1 && c[3] !== 18).map(c => c.join(' ')).join(' | ') || 'nothing');
console.log('watched:', L.TARGETS.map(t => t[7]).join(' '), '| bays', L.BAYS.length);
const core = S.count[26], glass = S.count[19];
let worst = 0, sum = 0;
const N = +process.argv[2] || 400;
for (let k = 0; k < N; k++) { const s = performance.now(); S.step(); const d = performance.now() - s; worst = Math.max(worst, d); sum += d; if (k === 0 || k === 30 || k === 200) console.log('tick', k, d.toFixed(1), 'ms, bodies', S.bodyList().length, 'chunks', S.chunkList().length, 'awake', S.awakeBlocks()); }
console.log(N + ' ticks: mean', (sum / N).toFixed(2), 'ms, worst', worst.toFixed(1), 'ms; bodies', S.bodyList().length, 'falling chunks', S.chunkList().filter(c => c.id && !c.rest).length, 'awake', S.awakeBlocks(), 'flying', S.debrisList().length);
console.log(show());
for (const b of S.bodyList()) console.log('  body at', b.p.map(Math.round).join(','), 'cubes', b.n);
const m = S.marks();
console.log('marks', m.map(v => +v.toFixed(2)).join(' '));
const ok = S.bodyList().length <= 2 && S.count[26] === core && S.count[19] === glass && m[1 + m[0]] === 0 && m.slice(1, 1 + m[0]).every(v => v === 1);
console.log(ok ? 'ok   the ship stands: nothing is falling, nothing is venting, no core or glass was lost' : 'FAIL');
