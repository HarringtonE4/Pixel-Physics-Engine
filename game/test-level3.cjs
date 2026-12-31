// node test-level3.cjs : builds level three, lets it settle, and prints what stands and how long a tick takes.
// node test-level3.cjs leak : also opens a weak point and the silo's hatch, and says where the sand ends up.
const S = require('./load3.cjs'), L = S.L3, B = L.BASE3;
let t = Date.now();
S.buildLevel();
console.log('size', S.W, S.H, S.D, 'built in', Date.now() - t, 'ms');
const names = S.NAMES, show = () => names.map((n, i) => S.count[i] ? n + ' ' + S.count[i] : '').filter(Boolean).slice(2).join(', ');
console.log(show());
const time = n => { let sum = 0, worst = 0; for (let k = 0; k < n; k++) { const s = performance.now(); S.step(); const d = performance.now() - s; sum += d; worst = Math.max(worst, d); } return 'mean ' + (sum / n).toFixed(2) + ' ms, worst ' + worst.toFixed(1) + ' ms'; };
const glass = S.count[19], core = S.count[26], metal = S.count[23], stone = S.count[2];
// The marks the worker sends, by name.
const mk = () => { const k = S.marks(), a = 1 + k[0], lamps = k[a + 2], o = a + 3 + lamps; return { leaks: k.slice(1, a), silo: k[a], sky: k[a + 1], lamps: k.slice(a + 3, o), lift: k.slice(o, o + 5), tube: k.slice(o + 5, o + 8), heart: k[o + 8], shield: k[o + 9], relays: k.slice(o + 10, o + 10 + L.RELAYS3.length), field: k[o + 10 + L.RELAYS3.length] }; };
console.log('first 300 ticks:', time(300), '| awake blocks', S.awakeBlocks());
console.log('next 600 ticks:', time(600), '| awake blocks', S.awakeBlocks());
console.log('quiet 200 ticks:', time(200), '| awake blocks', S.awakeBlocks());
const falling = S.chunkList().filter(c => c.id && !c.rest).length;
console.log('bodies', S.bodyList().length, 'falling chunks', falling);
for (const b of S.bodyList().slice(0, 8)) console.log('  body at', b.p.map(Math.round).join(','), 'cubes', b.n);
const type = (x, y, z) => S.typeAt(S.at(x, y, z));
// How much sand lies in a box of the temple.
const sandIn = (x0, y0, z0, x1, y1, z1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (type(x, y, z) === 4) n++; return n; };
const R = L.ROOMS3, inRooms = () => Object.keys(R).map(k => k + ' ' + sandIn(R[k].x0, R[k].y0, R[k].z0, R[k].x1, R[k].y1, R[k].z1)).join(', ');
console.log('sand lying in each room:', inRooms());
const ok = S.bodyList().length === 0 && !falling && S.count[19] === glass && S.count[26] === core && S.count[23] === metal && S.count[2] === stone && S.awakeBlocks() < 40;
console.log(ok ? 'ok   the temple stands: nothing is falling, no glass, lantern, metal or masonry was lost, and the sand lies still' : 'FAIL');
if (process.argv[2] === 'wall') {
  // Old masonry: blow a hole in each stretch from inside the room, and the desert behind it must come in.
  let all = true;
  L.SANDWALLS3.forEach((q, n) => {
    const m = (q.from + q.to) >> 1, deck = q.decks[0], y = (deck === 'low' ? B.low : B.up) + 5, x = q.along === 'x' ? m : q.at, z = q.along === 'x' ? q.at : m;      // a grenade against the wall's face
    const box = q.along === 'x' ? [q.from - 30, y - 5, Math.min(q.at, q.at - q.side * 40), q.to + 30, y + 12, Math.max(q.at, q.at - q.side * 40)] : [Math.min(q.at, q.at - q.side * 40), y - 5, q.from - 30, Math.max(q.at, q.at - q.side * 40), y + 12, q.to + 30];
    const before = sandIn(...box);
    S.command({ k: 'boom', x, y, z, r: 6.5, who: 1 });
    for (let k = 0; k < 600; k++) S.step();
    const after = sandIn(...box);
    console.log(`masonry ${n} (${q.along} ${q.at}, ${deck} deck): a blast at ${x},${y},${z}; sand in the room beside it ${before} -> ${after}`);
    if (after - before < 400) all = false;
  });
  console.log(all ? 'ok   every stretch of old masonry lets the desert in when it is holed' : 'FAIL');
}
if (process.argv[2] === 'relay') {
  // The relays and the field round the oculus.
  const a = mk(), field0 = S.count[33], [x, y, z] = L.RELAYS3[0];
  S.command({ k: 'smash', x: x + 1, y: y + 17, z: z + 1, r: 5, d: [0, 1, 0], force: .5, chance: 1 }); for (let k = 0; k < 30; k++) S.step();
  const b = mk();
  S.command({ k: 'act', what: 'oculus' }); for (let k = 0; k < 120; k++) S.step();
  const c = mk();
  console.log(`relays ${a.relays} field ${a.field} (${field0} cubes) -> after a hit ${b.relays.map(v => v.toFixed(2))} -> after the command field ${c.field} (${S.count[33]} cubes); oculus glass ${a.sky ? 'gone' : 'whole'}`);
  console.log(a.relays.every(v => v === 1) && !a.field && b.relays[0] < .8 && b.relays.slice(1).every(v => v === 1) && c.field === 1 && S.count[33] < field0 - 1000 && !c.sky ? 'ok   the relays are whole, one breaks, and the field round the oculus comes down when told' : 'FAIL');
}
if (process.argv[2] === 'leak') {
  const top = (x, z, from, to) => { for (let y = from; y >= to; y--) if (type(x, y, z) === 4) return y + 1; return to; };
  const l = L.LEAKS3[0], T = L.TERRACE3;
  S.command({ k: 'act', what: 'leak', n: 0 });
  for (let s = 1; s <= 30; s++) { const c = time(60); if (s % 5 === 0) console.log(`leak by the terrace, ${s} s: ${c} | sand is ${top(l.x, l.z, B.roof - 1, B.up) - B.up} high under the hole, ${top(l.x, T.z1 + 1, B.roof - 1, B.up) - B.up} at the terrace's edge (terrace ${T.top - B.up})`); }
  const s3 = L.SILO3, mx = (s3.x0 + s3.x1) >> 1, mz = (s3.z0 + s3.z1) >> 1;
  S.command({ k: 'act', what: 'silo' });
  for (let s = 1; s <= 40; s++) { const c = time(60); if (s % 5 === 0) console.log(`silo, ${s} s: ${c} | sand is ${top(mx, mz, B.sand + 30, B.low) - B.low} high in the middle, ${top(s3.x0, s3.z0, B.sand + 30, B.low) - B.low} in the corner (roof ${B.roof - B.low})`); }
}
if (process.argv[2] === 'trap') {
  // The idol's trap: the hatch over the shrine's door lets go. The door is buried, the side door and the idol's corner stay clear.
  const top = (x, z, from, to) => { for (let y = from; y >= to; y--) if (type(x, y, z) === 4) return y + 1; return to; };
  const I = L.IDOL3, C = L.CELLS3, door = C.back[C.back.length - 1], sx = C.split[C.split.length - 1], before = sandIn(300, B.up, 383, 339, B.roof - 1, 430);
  S.command({ k: 'act', what: 'trap' });
  let line = '';
  for (let s = 1; s <= 40; s++) { const c = time(60); if (s % 10 === 0) line = `${s} s: ${c} | sand ${top(I.trap.x, I.trap.z, B.roof - 1, B.up) - B.up} high under the hatch, ${top(door + 4, C.mid + 3, B.roof - 1, B.up) - B.up} at the door (door 13 high), ${top(sx + 4, C.sideBack + 4, B.roof - 1, B.up) - B.up} at the side door, ${top(I.x, I.z - 5, B.roof - 1, B.up) - B.up} in front of the idol | awake ${S.awakeBlocks()}`, console.log(line); }
  const after = sandIn(300, B.up, 383, 339, B.roof - 1, 430), atDoor = top(door + 4, C.mid + 3, B.roof - 1, B.up) - B.up, side = top(sx + 4, C.sideBack + 4, B.roof - 1, B.up) - B.up, idol = top(I.x, I.z - 5, B.roof - 1, B.up) - B.up;
  console.log(`sand in the shrine ${before} -> ${after}`);
  console.log(atDoor >= 9 && side <= 2 && idol <= 3 && S.awakeBlocks() < 40 ? 'ok   the trap buries the shrine\'s door, the side door stays clear, and the sand comes to rest' : 'FAIL');
}
if (process.argv[2] === 'lift') {
  // The lift: let the sand out of the hopper and a body standing on the platform rides down; fill the hopper and it rides up.
  const fs = require('fs'), World = new Function('MAPW', 'MAPH', 'MAPD', fs.readFileSync(__dirname + '/world.js', 'utf8') + '\nreturn World;')(S.W, S.H, S.D);
  const l = L.LIFT3, body = { x: (l.x0 + l.x1) / 2, y: l.high, z: (l.z0 + l.z1) / 2, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0 };
  const lift = () => mk().lift;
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
  const T = L.TUBE3, tube = () => mk().tube;
  S.command({ k: 'act', what: 'laser', on: true });
  let n = 0, sum = 0, worst = 0;
  while (!tube()[2] && n < 60 * 120) { const t = performance.now(); S.step(); const d = performance.now() - t; sum += d; worst = Math.max(worst, d); n++; if (n % 600 === 0) console.log(`${n / 60} s: tube ${Math.round(tube()[1] * 100)}%`); }
  for (let k = 0; k < 300; k++) S.step();
  let left = 0;
  for (let x = T.x0; x <= T.x1; x++) for (let y = T.y0; y < T.y0 + T.high; y++) for (let z = T.z0; z <= T.z1; z++) if (S.typeAt(S.at(x, y, z)) === 4) left++;
  L.markDirty(); S.refresh(); World.vox = S.vox;
  const P = { x: T.x0 - 14, y: T.y0, z: (T.z0 + T.z1 + 1) / 2, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0 };
  for (let t = 0; t < 60 * 20 && P.x < T.x1 + 10; t++) World.move(P, 1 / 60, 1, 0, 30, false);
  const falling = S.chunkList().filter(c => c.id && !c.rest).length;
  console.log(`through in ${(n / 60).toFixed(0)} s; step mean ${(sum / n).toFixed(1)} ms, worst ${worst.toFixed(0)} ms; sand left in the bore ${left}; falling pieces ${falling}, bodies ${S.bodyList().length}; walker reached x ${P.x.toFixed(0)} at height ${P.y.toFixed(1)}`);
  console.log(tube()[2] && P.x >= T.x1 + 10 && !falling ? 'ok   the laser melted a tube through the plug and a walker went through it' : 'FAIL');
  // The heart and the field: the field goes when told, and the heart's glass is all there.
  const q0 = mk(), m0 = [q0.heart, q0.shield]; S.command({ k: 'act', what: 'shield' }); S.step(); const q1 = mk(), m1 = [q1.heart, q1.shield];
  console.log(m0[0] === 1 && m0[1] === 0 && m1[1] === 1 ? 'ok   the heart is whole and the field over the silo door came down' : `FAIL heart ${m0} ${m1}`);
}
if (process.argv[2] === 'plasma') {
  // Plasma on the sand plug: the cube struck is gone, the sand touching it is glass, and a second shot goes on through the glass.
  const y = B.low + 5, z = (L.TUBE3.z0 + L.TUBE3.z1 + 1) >> 1, T = (x, yy = y, zz = z) => S.typeAt(S.at(x, yy, zz));
  let x = L.TUBE3.gun[0] + 14; while (T(x) !== 4 && x < L.TUBE3.x1) x++;                    // the first sand going east at that height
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
