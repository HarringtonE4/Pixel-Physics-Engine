// The room light by itself (light.js): a dark room with a lamp, a wall, a door, and the sky. Run: node test-light.cjs
const assert = require('assert'), Sums = require('./light.js');
const W = 256, H = 64, D = 256, WALL = 2, CORE = 26, GLASS = 19, pal = new Float32Array(160).fill(.5);
for (let m = 0; m < 40; m++) pal[m * 4 + 3] = [6, 8, 9, 11, 13, 14, 15, 19, 33, 38].includes(m) ? .3 : 0;
const vox = new Uint8Array(W * H * D * 2), set = (x0, x1, y0, y1, z0, z1, m) => { for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) vox[(x + z * W + y * W * D) * 2] = m; };
const s = Sums(W, H, D, pal, 0);
function give(x0 = 0, x1 = W, z0 = 0, z1 = D) {
  const list = [], out = [];
  for (let y = 0; y < H; y += 16) for (let z = z0 & ~15; z < z1; z += 16) for (let x = x0 & ~15; x < x1; x += 16) { list.push((x >> 4) + (z >> 4) * 16 + (y >> 4) * 256); for (let b = y; b < y + 16; b++) for (let c = z; c < z + 16; c++) out.push(...vox.subarray((x + c * W + b * W * D) * 2, (x + 16 + c * W + b * W * D) * 2)); }
  s.take(Uint16Array.from(list), Uint8Array.from(out));
}
const at = (a, x, y, z) => { const i = ((x >> 2) + (z >> 2) * 64 + (y >> 2) * 4096) * 4; return [...a.out.subarray(i, i + 4)]; };
set(0, W, 0, 8, 0, D, WALL);                                  // the ground
set(64, 192, 8, 32, 64, 128, WALL); set(66, 126, 8, 30, 66, 126, 0); set(128, 190, 8, 30, 66, 126, 0);      // two rooms, a wall two cubes thick between
set(84, 88, 12, 20, 96, 100, CORE);
give(); s.go(128, 128); assert(s.stale);
let a = s.work(); assert(!s.stale, 'nothing more to do until something changes');
const lamp = at(a, 92, 12, 96), far = at(a, 116, 12, 76), next = at(a, 140, 12, 96), out = at(a, 30, 12, 30);
assert(lamp[2] > 120 && lamp[2] > lamp[0] * 1.3, 'blue beside the core: ' + lamp);
assert(lamp[2] > far[2] && far[2] > 4, 'weaker in the corner, but not nothing: ' + far);
assert(next[2] === 0, 'none through the wall: ' + next);
assert(out[3] > 240 && far[3] < 12, 'open sky outside, none in the room: ' + out + ' / ' + far);
give(64, 96, 64, 96); assert(!s.stale, 'blocks sent again unchanged ask for no work');
set(126, 128, 8, 24, 90, 104, 0); give(112, 144, 80, 112); assert(s.stale);
const shut = at(a, 132, 12, 96)[2]; a = s.work(); const ajar = at(a, 132, 12, 96)[2]; assert(shut === 0 && ajar > 2, 'through a door: ' + shut + ' to ' + ajar);
set(84, 88, 12, 20, 96, 100, 0); give(80, 96, 96, 112); a = s.work(); assert(at(a, 92, 12, 96)[2] < 3, 'dark once the core is gone: ' + at(a, 92, 12, 96));
set(100, 116, 30, 32, 90, 106, GLASS); give(96, 128, 80, 112); a = s.work(); assert(at(a, 108, 12, 98)[3] > 100, 'sky through a glass roof: ' + at(a, 108, 12, 98));
const t = performance.now(); for (let k = 0; k < 5; k++) s.work(); console.log('light: all right,', ((performance.now() - t) / 5).toFixed(0), 'ms a time');
