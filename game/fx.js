// What every file of the game shares, and the small bright things: sparks, tracers, beams and flashes of light.
// None of these are cubes of the map. They are drawn on top of it and never touch the rules.
const G = {
  time: 0,              // seconds of play so far
  cmds: [],             // what to ask of the cubes after this frame (see "The shooter" in sim.js)
  player: null, enemies: [], shots: [], pickups: [],
  shake: 0, count: null, tick: 0, god: false
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// Turning from one angle toward another by the short way, at most `most`.
const turnTo = (from, to, most) => { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return from + clamp(d, -most, most); };

const Fx = (() => {
const MOST = 1500, PER = 396, data = new Float32Array(MOST * PER), QUAD = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
let n = 0;
const bits = [], lines = [], lights = [], once = [];

// One box. A, B, C: from its middle to the middle of three of its sides.
function box(cx, cy, cz, A, B, C, col, glow) {
  if (n >= MOST) return;
  let o = n++ * PER;
  const E = [A, B, C];
  for (let a = 0; a < 3; a++) {
    const P = E[a], Q = E[(a + 1) % 3], R = E[(a + 2) % 3], l = Math.hypot(P[0], P[1], P[2]) || 1;
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 6; k++) {
      const i = QUAD[k][0], j = QUAD[k][1];
      data[o++] = cx + P[0] * s + Q[0] * i + R[0] * j; data[o++] = cy + P[1] * s + Q[1] * i + R[1] * j; data[o++] = cz + P[2] * s + Q[2] * i + R[2] * j;
      data[o++] = P[0] / l * s; data[o++] = P[1] / l * s; data[o++] = P[2] / l * s;
      data[o++] = col[0]; data[o++] = col[1]; data[o++] = col[2]; data[o++] = 0; data[o++] = glow;
    }
  }
}
const cube = (p, h, col, glow) => box(p[0], p[1], p[2], [h, 0, 0], [0, h, 0], [0, 0, h], col, glow);
// A thin box from a to b.
function line(a, b, w, col, glow) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]);
  if (l < .01) return;
  let u = [d[2], 0, -d[0]], ul = Math.hypot(u[0], u[2]);
  if (ul < .001) { u = [1, 0, 0]; ul = 1; }
  u = [u[0] / ul * w, 0, u[2] / ul * w];
  const v = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l];
  box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, [d[0] / 2, d[1] / 2, d[2] / 2], u, v, col, glow);
}

return {
  data, get count() { return n * 36; },
  // n sparks or crumbs thrown from p. dir: the way most of them go.
  burst(p, count, { c = [1, .8, .4], c2 = null, speed = 20, dir = null, wide = 1, up = 0, life = .5, size = .22, glow = 1, g = 90, drag = 0 } = {}) {
    for (let k = 0; k < count && bits.length < 900; k++) {
      const a = rand(Math.PI * 2), h = rand(-1, 1), r = Math.sqrt(1 - h * h), s = speed * rand(.35, 1);
      let v = [Math.cos(a) * r * wide, h * wide, Math.sin(a) * r * wide];
      if (dir) v = [v[0] + dir[0], v[1] + dir[1], v[2] + dir[2]];
      bits.push({ x: p[0], y: p[1], z: p[2], vx: v[0] * s, vy: v[1] * s + up, vz: v[2] * s, g, drag, life: life * rand(.5, 1), age: 0, size: size * rand(.7, 1.3), c: c2 && Math.random() < .5 ? c2 : c, glow });
    }
  },
  // A streak that fades: a bullet's path.
  tracer(a, b, c, w = .12, life = .07) { lines.push({ a, b, c, w, life, age: 0 }); },
  // Drawn this frame only: a beam that is still burning, a bolt in flight.
  beam(a, b, c, w = .3, glow = 2) { once.push({ a, b, c, w, glow }); },
  cube(p, h, c, glow = 1) { once.push({ p, h, c, glow }); },
  // A light that fades out. r: how far it reaches.
  light(p, r, c, life = .12) { lights.push({ p, r, c, life, age: 0 }); },
  glow(p, r, c) { lights.push({ p, r, c, life: 0, age: 0 }); },           // this frame only
  update(dt) {
    for (let k = bits.length - 1; k >= 0; k--) {
      const b = bits[k];
      b.age += dt;
      if (b.age > b.life) { bits[k] = bits[bits.length - 1]; bits.pop(); continue; }
      b.vy -= b.g * dt;
      if (b.drag) { const d = Math.exp(-b.drag * dt); b.vx *= d; b.vy *= d; b.vz *= d; }
      const x = b.x + b.vx * dt, y = b.y + b.vy * dt, z = b.z + b.vz * dt, f = World.vox ? World.feel(Math.floor(x), Math.floor(y), Math.floor(z)) : 0;
      if (f === 1 || f === 2) { b.vy = Math.abs(b.vy) * .3; b.vx *= .4; b.vz *= .4; b.life -= .1; } else { b.x = x; b.y = y; b.z = z; }
    }
    for (let k = lines.length - 1; k >= 0; k--) if ((lines[k].age += dt) > lines[k].life) lines.splice(k, 1);
    for (let k = lights.length - 1; k >= 0; k--) { const l = lights[k]; if (l.age > l.life) lights.splice(k, 1); else l.age += dt; }
  },
  // Fills the vertex list for this frame.
  build(air) {
    n = 0;
    for (const o of once) o.p ? cube(o.p, o.h, o.c, o.glow) : line(o.a, o.b, o.w, o.c, o.glow);
    once.length = 0;
    for (const l of lines) line(l.a, l.b, l.w * (1 - l.age / l.life * .6), l.c, 2);
    if (air) Motes.draw(box, air.eye, air.f);
    for (const b of bits) cube([b.x, b.y, b.z], b.size * (1 - .7 * b.age / b.life), b.c, b.glow);
  },
  // The brightest lights near the eye, for the map to be lit by: [x, y, z, reach, r, g, b].
  lamps(eye, most) {
    const out = lights.map(l => { const k = l.life ? 1 - l.age / l.life : 1; return [l.p[0], l.p[1], l.p[2], l.r, l.c[0] * k, l.c[1] * k, l.c[2] * k]; });
    out.sort((a, b) => Math.hypot(a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]) / a[3] - Math.hypot(b[0] - eye[0], b[1] - eye[1], b[2] - eye[2]) / b[3]);
    return out.slice(0, most);
  },
  clear() { bits.length = lines.length = lights.length = once.length = 0; }
};
})();
