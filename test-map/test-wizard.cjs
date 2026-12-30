// Small checks of the wizard: node test-wizard.cjs
const S = require('./sim.js'), Z = require('./wizard.js');
const { W, D, cell, count, at, typeAt, step, box } = S, T = Object.fromEntries(S.NAMES.map((n, i) => [n, i]));
const pic = () => { for (let i = 0; i < cell.length; i++) { S.vox[i * 2] = cell[i] & 255; S.vox[i * 2 + 1] = cell[i] >>> 16 & 255; } };
let bad = 0; const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, more); };
// Camera turned so that forward is +x.
const go = (secs, f = 0, s = 0, j = false, live = false) => { let top = 0; for (let k = 0; k < secs * 60; k++) { if (live) { S.shove([Z.x, Z.y, Z.z]); step(); pic(); } Z.update(1000 / 60, S.vox, -Math.PI / 2, f, s, typeof j === 'function' ? j(k) : j); top = Math.max(top, Z.y); } return top; };
const start = (x, y, z) => { S.clear(); Z.place(x, y, z); };
const where = () => [Z.x, Z.y, Z.z].map(v => +v.toFixed(1)).join(' ');

start(30, 20, 64); pic(); go(1); ok('falls to the floor', Z.y === 1 && Z.ground, where());
go(1, 1); ok('runs forward', Z.x > 58 && Z.x < 66, where());
go(4, 1); ok('stops at the glass', Z.x < 125.2 && Z.x > 124, where());
start(30, 1, 64); for (let k = 0; k < 8; k++) box(40 + k * 3, 1, 50, 43 + k * 3, 3 + k * 2, 80, T.stone); pic(); go(.2); go(.8, 1); ok('walks up steps', Z.y > 9, where());
start(30, 1, 64); box(40, 1, 50, 50, 6, 80, T.stone); pic(); go(1, 1); ok('a high ledge stops him', Z.y === 1 && Z.x < 38.2, where());
go(.6, 1, 0, k => k < 3); ok('and he jumps it', Z.y > 5, where());
start(30, 1, 64); pic(); go(.2); const hop = go(.7, 0, 0, k => k < 2), hover = (go(.5), go(3, 0, 0, true)); go(2); ok('short press hops, holding floats', hop > 5 && hop < 11 && hover > 30 && Z.ground, `${hop.toFixed(1)} ${hover.toFixed(1)}`);
S.buildMap(); Z.place(21.5, 1, 78); pic(); go(.2); for (let k = 0; k < 60; k++) Z.update(1000 / 60, S.vox, Math.PI, 1, 0, false); ok('goes in at the hut door', Z.z > 95 && Z.y === 1, where());
S.clear(); box(20, 1, 20, 100, 21, 100, T.water); Z.place(60, 14, 60); pic(); go(6); ok('swims at the surface', Z.y > 12 && Z.y < 20, where());
// Sand on his head
start(64, 1, 64); pic(); let most = 0; for (let k = 0; k < 300; k++) { S.stroke({ x: 64, y: 30, z: 64, r: 2, t: T.sand, n: k }); go(1 / 60, 0, 0, false, true); }
go(5, 0, 0, false, true); let inside = 0; for (let y = 0; y < 8; y++) for (let z = 63; z < 66; z++) for (let x = 63; x < 66; x++) if (typeAt(at(x, Math.floor(Z.y) + y, z)) === T.sand) inside++;
const n = cell.reduce((a, c) => a + ((c & 255) === T.sand), 0); ok('poured sand does not bury him', inside === 0 && n === count[T.sand], `${n} grains, stands at ${where()}`);
let k = 0; while (S.awakeBlocks() && k++ < 1500) { S.shove([Z.x, Z.y, Z.z]); step(); } ok('and the heap goes to sleep with him on it', k < 1500, k);
// The wand
for (const t of ['sand', 'water', 'fire', 'lava']) for (const to of [[90, 1, 64], [44, 20, 70], [66, 1, 66]]) {
  start(60, 1, 60); if (to[1] > 1) box(40, 1, 62, 50, 20, 78, T.stone); let hits = 0, mx = 0, mz = 0;
  for (let k = 0; k < 90; k++) { S.spray({ from: [62, 7, 62], to: to.map(v => v + .5), t: T[t], n: 6, arc: 10 }); step();
    for (let i = 0; i < cell.length && k % 15 === 14; i++) if ((cell[i] & 255) === T[t] ) { hits++; mx += i & 127; mz += i >> 7 & 127; } }
  const off = Math.hypot(mx / hits - to[0], mz / hits - to[2]);
  const have = cell.reduce((a, c) => a + ((c & 255) === T[t]), 0) + S.debrisList().filter(p => p.t === T[t]).length;
  ok(`wand: ${t} to ${to}`, hits && off < 5 && have === count[T[t]], `about ${off.toFixed(1)} cubes off, ${have} counted`);
}
// A falling block lands on him
start(64, 1, 64); S.place({ x: 60, y: 30, z: 62, w: 8, h: 4, d: 4, t: T.stone, loose: true }); go(3, 0, 0, false, true); ok('a block landing on him moves him out', !Z.touches(Z.x, Z.y, Z.z), where());
// The sample castle: through the gateway, and up the stairs onto the wall
if (require('fs').existsSync(__dirname + '/kit.js')) {
  const K = require('./kit.js'), walk = (yaw, n) => { for (let k = 0; k < n; k++) Z.update(1000 / 60, S.vox, yaw, 1, 0, false); };
  S.clear(); for (const p of K.castle()) S.place(p); box(61, 1, 113, 69, 10, 114, 0); pic(); Z.place(67, 1, 121); walk(0, 60); ok('walks in through the castle gate', Z.z < 100, where());
  Z.place(44, 1, 95); walk(Math.PI, 90); ok('climbs the castle stairs to the wall', Z.y >= 13, where());
}
process.exitCode = bad ? 1 : 0;
