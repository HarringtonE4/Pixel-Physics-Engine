// What a fight leaves behind: soot round a blast, burns where fire or the cutter stood, splashes of blood and oil. They fade after a minute.
// Only drawn: no cube changes. Each mark is written, cube by cube, into a box of 128 x 128 cubes over the whole height that repeats over
// the map (Render.stains), with the square of the map it belongs to, so that it shows in that one place only.
const Marks = (() => {
const N = 128, STAYS = 60, GONE = 90, MOST = 420;              // seconds before a mark starts to fade, and until it is gone
const SOOT = 1, BLOOD = 2, OIL = 3, BURN = 4;
let data = null; const list = [];
const at = (x, y, z) => ((x & 127) + (z & 127) * N + y * N * N) * 4, home = (x, z) => (x >> 7) & 15 | ((z >> 7) & 15) << 4;
const noise = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const now = () => G.time % 256;
const send = b => Render.stains(data, b[0], b[1], b[2], b[3], b[4], b[5]);
// A ball of it round p, strongest in the middle, on whatever solid cubes are there. full: how dark at its middle, 0 to 1.
function put(p, r, kind, full = 1) {
  if (!World.vox || !Render.look.marks || G.state === 'title') return;
  const me = G.player; if (me && Math.hypot(p[0] - me.x, p[2] - me.z) > 120) return;
  data = data || new Uint8Array(N * N * MAPH * 4);
  const R = Math.ceil(r), X = Math.floor(p[0]), Y = Math.floor(p[1]), Z = Math.floor(p[2]), y0 = Math.max(1, Y - R), y1 = Math.min(MAPH - 2, Y + R), t = Math.floor(now());
  let any = false;
  for (let y = y0; y <= y1; y++) for (let z = Z - R; z <= Z + R; z++) for (let x = X - R; x <= X + R; x++) {
    if (x < 1 || z < 1 || x >= MAPW - 1 || z >= MAPD - 1) continue;
    const d = Math.hypot(x + .5 - p[0], y + .5 - p[1], z + .5 - p[2]) / r, k = Math.min(1, (1.25 - d * 1.25) * 1.5) * full * (.75 + .35 * noise(x, y, z));
    if (k <= .05) continue;
    const i = at(x, y, z), h = home(x, z), v = Math.min(255, k * 255 | 0), age = (now() - data[i + 2] + 256) % 256;
    if (data[i] && data[i + 3] === h && age < STAYS && data[i + 1] > v * (data[i] === kind ? 1.3 : 1)) continue;      // something stronger is there already
    data[i] = kind; data[i + 1] = v; data[i + 2] = t; data[i + 3] = h; any = true;
  }
  if (!any) return;
  const b = [X - R, y0, Z - R, R * 2 + 1, y1 - y0 + 1, R * 2 + 1]; b.t = t; b.when = G.time; list.push(b); send(b);
  if (list.length > MOST) wipe(list.shift());
}
function wipe(b) {
  for (let y = b[1]; y < b[1] + b[4]; y++) for (let z = b[2]; z < b[2] + b[5]; z++) for (let x = b[0]; x < b[0] + b[3]; x++) { const i = at(x, y, z); if (data[i + 2] === b.t) data[i] = data[i + 1] = 0; }
  send(b);
}
return {
  SOOT, BLOOD, OIL, BURN, put, get count() { return list.length; },
  blast(b) { put([b.x, b.y, b.z], Math.min(15, b.r * 1.55 + 1.5), SOOT, .95); },
  // Drops flying from c, most of them along dir: each leaves a mark where it lands.
  splash(c, n, kind, r, dir, reach = 9) {
    if (!World.vox) return;
    for (let k = 0; k < n; k++) {
      const d = unit([rand(-1, 1) + (dir ? dir[0] * 1.2 : 0), rand(-1.1, .35), rand(-1, 1) + (dir ? dir[2] * 1.2 : 0)]), h = World.ray(c, d, reach);
      if (h) put([c[0] + d[0] * h.t, c[1] + d[1] * h.t, c[2] + d[2] * h.t], r * rand(.6, 1.25), kind, rand(.7, 1));
    }
  },
  died(e, c, dir) { const g = e.T.gore, big = e.T.big; if (g === 6) return; if (g === 12) put(c, 5, SOOT); else Marks.splash(c, big ? 16 : 7, g === 28 ? BLOOD : OIL, big ? 3.4 : 1.9, dir, big ? 16 : 9); },
  // Every frame: old marks go, and a fire near the marshal chars what it stands on.
  update() {
    while (list.length && G.time - list[0].when > GONE + 2) wipe(list.shift());
    const P = G.player; if (!P || !World.vox || !Render.look.marks || !(G.count && G.count[13] > 0)) return;
    for (let k = 0; k < 70; k++) {
      const x = Math.floor(P.x + rand(-45, 45)), y = Math.floor(P.y + rand(-6, 20)), z = Math.floor(P.z + rand(-45, 45));
      if (x < 2 || z < 2 || y < 2 || x > MAPW - 3 || z > MAPD - 3 || y > MAPH - 3 || World.mat(x, y, z) !== 13) continue;
      if (data) { const i = at(x, y - 1, z); if (data[i] && data[i + 3] === home(x, z) && (now() - data[i + 2] + 256) % 256 < 12) continue; }
      put([x + .5, y, z + .5], rand(1.8, 3), BURN, .9);
    }
  },
  clear() { list.length = 0; if (data) { data.fill(0); Render.stains(data, 0, 0, 0, N, MAPH, N); } }
};
})();
