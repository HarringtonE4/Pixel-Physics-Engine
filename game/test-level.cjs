// node test-level.cjs : builds level one, lets it settle, and prints what stands and how long a tick takes.
const S = require('./load.cjs');
let t = Date.now();
S.buildLevel();
console.log('built in', Date.now() - t, 'ms');
const names = S.NAMES, show = () => names.map((n, i) => S.count[i] ? n + ' ' + S.count[i] : '').filter(Boolean).slice(2).join(', ');
console.log(show());
const core = S.count[26];
let worst = 0, sum = 0;
for (let k = 0; k < 240; k++) { const s = performance.now(); S.step(); const d = performance.now() - s; worst = Math.max(worst, d); sum += d; if (k === 0 || k === 30) console.log('tick', k, d.toFixed(1), 'ms, bodies', S.bodyList().length, 'chunks', S.chunkList().length, 'awake', S.awakeBlocks()); }
console.log('240 ticks: mean', (sum / 240).toFixed(2), 'ms, worst', worst.toFixed(1), 'ms; bodies', S.bodyList().length, 'falling chunks', S.chunkList().filter(c => c.id && !c.rest).length, 'awake', S.awakeBlocks(), 'flying', S.debrisList().length);
console.log(show());
console.log(S.bodyList().length <= 4 && S.count[26] === core ? 'ok   the level stands: nothing much is falling and no core cubes were lost' : 'FAIL things are falling at the start: bodies ' + S.bodyList().length);
