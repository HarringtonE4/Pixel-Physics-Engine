// Checks what the game asks of the cubes: node test-game.cjs
// Each request (see "The shooter" in sim.js) is made on a fresh level, and the cubes are counted before and after.
const s = require('./load.cjs');
const N = s.NAMES, id = n => N.indexOf(n), ok = (what, pass, more = '') => console.log((pass ? 'ok   ' : 'FAIL ') + what + (more ? '  ' + more : ''));
const run = n => { for (let k = 0; k < n; k++) s.step(); };
const type = (x, y, z) => s.typeAt(s.at(x, y, z));
s.buildLevel(); run(30);
const L = s.LEVEL, sx = L.ship.x, door = [sx, 17, L.ship.z - L.ship.long];

ok('the cargo door is shut at the start', type(...door) === id('hull'));
s.command({ k: 'door' }); run(200);
ok('the door opens and the ramp comes down', type(...door) === 0 && type(sx, 8, L.ship.z - L.ship.long - 6) === id('hull'));

// A wooden crate: bullets chew it up.
let wood = s.count[id('wood')];
for (let k = 0; k < 20; k++) s.command({ k: 'shoot', c: [132, 12, 147], d: [0, 0, 1], n: [0, 0, -1], power: 1 });
run(40);
ok('bullets break wood', s.count[id('wood')] < wood || s.debrisList().length > 0, `wood ${wood} -> ${s.count[id('wood')]}`);

// The hull is hard: twenty bullets leave it nearly whole.
let hull = s.count[id('hull')];
for (let k = 0; k < 20; k++) s.command({ k: 'shoot', c: [sx - 13, 16, L.ship.z + 4], d: [1, 0, 0], n: [-1, 0, 0], power: 1 });
run(20);
ok('bullets barely mark the hull', hull - s.count[id('hull')] < 12, `lost ${hull - s.count[id('hull')]}`);

// Glass shatters as a pane.
let glass = s.count[id('glass')];
s.command({ k: 'shoot', c: [sx, 22, L.ship.z - 20], d: [0, -1, 0], n: [0, 1, 0], power: 1 }); run(30);
ok('one bullet shatters glass around it', glass - s.count[id('glass')] >= 3 || s.debrisList().some(p => p.t === id('glass')), `glass ${glass} -> ${s.count[id('glass')]}`);

// A blast, and what it reports back.
s.events().length = 0;
s.command({ k: 'boom', x: 128, y: 10, z: 110, r: 6, who: 1 }); run(3);
ok('a grenade reports its blast', s.events().some(e => e.who === 1 && e.r === 6));
run(120);

// Fire, ice, acid, gore.
s.command({ k: 'burn', c: [100, 14, 60], n: [0, 1, 0] });
s.command({ k: 'fill', x: 128, y: 11, z: 100, r: 2.5, t: id('ice') });
ok('the ice gun leaves ice', s.count[id('ice')] > 10, `ice ${s.count[id('ice')]}`);
const acid = s.count[id('acid')];
s.command({ k: 'spray', from: [128, 20, 60], to: [128, 10, 100], t: id('acid'), n: 80, arc: 2, seed: 1 }); run(5);
ok('the spitter throws acid', s.count[id('acid')] > acid + 40, `acid ${acid} -> ${s.count[id('acid')]}`);
s.command({ k: 'gibs', x: 128, y: 14, z: 90, n: 20 }); run(2);
ok('a dying creature leaves gore', s.count[id('gore')] >= 15, `gore ${s.count[id('gore')]}`);
s.command({ k: 'pulse', x: 128, y: 10, z: 120, r: 18, d: [0, 0, -1], force: 1 });
for (let k = 0; k < 25; k++) { s.command({ k: 'smash', x: 127 + k % 3, y: 13 + k % 5, z: 180, r: 2.2, d: [0, .3, 0], force: .3, chance: 1, only: 1 }); s.step(); }
run(60);
ok('teeth take pieces off the reactor', s.coreLeft() < L.coreCubes, `${L.coreCubes} -> ${s.coreLeft()}`);
let worst = 0, sum = 0;
for (let k = 0; k < 200; k++) { const t = performance.now(); s.step(); const d = performance.now() - t; worst = Math.max(worst, d); sum += d; }
console.log(`200 ticks after all that: mean ${(sum / 200).toFixed(1)} ms, worst ${worst.toFixed(0)} ms`);
