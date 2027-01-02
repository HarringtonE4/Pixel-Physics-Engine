// A little in the air on every level: fluff and a few leaves in the forest, dust aboard the ship, sand on the wind and dust in the temple,
// ice dust on the asteroid. They live in a box round the camera: what drifts out at one side comes in at the other.
const Motes = (() => {
const WIDE = 56, HIGH = 26, list = [];
const KINDS = {
  forest: { n: 80, size: [.05, .085], c: [[.95, .93, .8], [.8, .85, .55]], v: [1.6, -.12, .7], sway: 1.1, leaves: 9 },
  ship: { n: 60, size: [.03, .05], c: [[.7, .78, .9]], v: [.12, .03, .05], sway: .35 },
  desert: { n: 90, size: [.035, .06], c: [[1, .82, .45]], v: [9, .1, 2.5], sway: 1.4 },
  temple: { n: 70, size: [.03, .055], c: [[.9, .75, .5]], v: [.25, -.12, .1], sway: .4 },
  frost: { n: 80, size: [.035, .06], c: [[.85, .95, 1]], v: [.3, -.35, .2], sway: .3 }
};
const wrap = (v, mid, wide) => v - Math.round((v - mid) / wide) * wide;
return {
  update(dt, eye) {
    const s = Render.space, kind = s > .5 ? 'ship' : s < -1.5 ? 'frost' : s < -.5 ? (eye[1] < Render.under ? 'temple' : 'desert') : 'forest', K = KINDS[kind];
    if (!Render.look.motes) { list.length = 0; return; }
    if (list.kind !== kind) {
      list.length = 0; list.kind = kind;
      for (let k = 0; k < K.n; k++) list.push({ x: rand(WIDE), y: rand(HIGH), z: rand(WIDE), a: rand(6.28), q: rand(.6, 1.5), h: rand(...K.size), c: pick(K.c), leaf: k < (K.leaves || 0) });
      for (const m of list) if (m.leaf) { m.c = pick([[.30, .42, .10], [.55, .42, .10], [.22, .36, .10]]); m.h = .13; }
    }
    for (const m of list) {
      m.a += dt * m.q;
      m.x = wrap(m.x + (K.v[0] * m.q + Math.sin(m.a * 1.3) * K.sway) * dt, eye[0], WIDE);
      m.y = wrap(m.y + (K.v[1] * (m.leaf ? 9 : 1) + Math.sin(m.a * .9 + 2) * K.sway * .4) * dt, eye[1], HIGH);
      m.z = wrap(m.z + (K.v[2] * m.q + Math.cos(m.a) * K.sway) * dt, eye[2], WIDE);
    }
  },
  // put(p, half its width, colour): only those in open air, and not right before the eye.
  draw(put, eye, f) {
    for (const m of list) {
      const d = (m.x - eye[0]) * f[0] + (m.y - eye[1]) * f[1] + (m.z - eye[2]) * f[2];
      if (d < 3 || !World.vox || World.feel(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z))) continue;
      put(m.x, m.y, m.z, m.leaf ? [m.h * Math.cos(m.a * 2), 0, m.h * Math.sin(m.a * 2)] : [m.h, 0, 0], m.leaf ? [0, m.h * .18, 0] : [0, m.h, 0], m.leaf ? [-m.h * Math.sin(m.a * 2), m.h * .5 * Math.sin(m.a * 3), m.h * Math.cos(m.a * 2)] : [0, 0, m.h], m.c, 0);
    }
  }
};
})();
