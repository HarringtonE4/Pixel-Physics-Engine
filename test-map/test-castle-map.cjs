// The castle map: does everything fit and stand still, and can the wizard get everywhere? node test-castle-map.cjs
const S = require('./sim.js'), K = require('./kit.js'), M = require('./castle-map.js'), Z = require('./wizard.js'), { cell, step, count } = S;
let bad = 0; const ok = (n, p, more = '') => { if (!p) bad++; console.log(p ? 'ok  ' : 'FAIL', n, more); };
S.clear(); const all = M.pieces(K), lost = all.filter(p => !S.place(p));
ok('every piece fits', !lost.length, `${all.length} pieces` + lost.map(p => ` [${p.t} ${p.x},${p.y},${p.z} ${p.w}x${p.h}x${p.d}]`).join(''));
const before = cell.map(c => c & 255), total = [...count]; let bodies = 0;
for (let k = 0; k < 500; k++) { step(); bodies = Math.max(bodies, S.bodyList().length); }
let moved = {}; for (let i = 0; i < cell.length; i++) if ((cell[i] & 255) !== before[i]) { const n = S.NAMES[before[i]]; moved[n] = (moved[n] || 0) + 1; }
ok('it stands still', !Object.keys(moved).length && !bodies, `${JSON.stringify(moved)} bodies ${bodies}, awake ${S.awakeBlocks()}, stone ${count[2]}`);
const vox = S.vox; for (let i = 0; i < cell.length; i++) { vox[i * 2] = cell[i] & 255; vox[i * 2 + 1] = cell[i] >>> 16 & 255; }
// Walks straight from point to point. Fails if he hasn't got there in time.
const G = M.G, at = () => [Z.x, Z.y, Z.z].map(v => v.toFixed(1)).join(' ');
function route(name, from, points, height) {
  if (from) Z.place(...from);
  for (const [x, z] of points) {
    let k = 0; for (; k < 600 && Math.hypot(x - Z.x, z - Z.z) > 1; k++) Z.update(1000 / 60, vox, Math.atan2(Z.x - x, Z.z - z), 1, 0, false);
    if (k === 600) return ok(name, false, `stuck at ${at()} on the way to ${x},${z}`);
  }
  for (let k = 0; k < 20; k++) Z.update(1000 / 60, vox, 0, 0, 0, false);
  ok(name, Math.abs(Z.y - height) < 1.1, `ends at ${at()}`);
}
const up = G + 12;
route('all the way round outside the moat', M.START, [[40, 118], [9, 118], [9, 9], [118, 9], [118, 118], [64, 118]], G);
route('over the bridge, through both gates and out the back', [64, G + 1, 122], [[64, 100], [64, 86], [42, 78], [42, 40], [64, 40], [64, 5]], G);
route('up the yard stairs and round on the walls, through all four towers', [45, G + 1, 78], [[45, 93], [36, 93], [32, 94], [33, 85], [35, 64], [33, 42], [33, 33], [42, 33], [64, 35], [86, 33], [95, 33], [95, 42], [93, 64], [95, 86], [95, 95], [86, 95], [64, 93]], up);
route('into the keep and up to the roof', [64, G + 1, 80], [[64, 58], [60, 48], [53, 48], [53, 66], [60, 67], [60, 48], [75, 48], [75, 66], [64, 60]], G + 28);
process.exitCode = bad ? 1 : 0;
