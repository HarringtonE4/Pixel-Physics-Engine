// What the game knows about the cubes: the latest picture of the map from the simulation, and the questions asked of it.
// Is this spot solid, what does this line hit, how does a body move through it, which way leads to the player.
const World = (() => {
const W = MAPW, H = MAPH, D = MAPD, UP = W * D;
// What a cube is to a body: 0 = it passes through, 1 = loose grains, 2 = solid, 3 = liquid. One entry per material of sim.js.
const FEEL = Uint8Array.of(0, 2, 2, 2, 1, 1, 2, 0, 3, 3, 3, 3, 2, 0, 0, 0, 3, 2, 2, 2, 1, 3, 1, 2, 2, 2, 2, 2, 0, 2, 2, 2, 0, 2, 2, 2, 2, 2);
const FLYING = 255;                                   // the shade of a cube in flight: it holds nobody up
let vox = null;
const w = { W, H, D, FEEL, get vox() { return vox; }, set vox(v) { vox = v; } };

const mat = w.mat = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D ? 0 : vox[(x + z * W + y * UP) * 2];
function feel(x, y, z) {
  if (x < 1 || y < 1 || z < 1 || x > W - 2 || z > D - 2) return 2;
  if (y > H - 2) return 0;
  const i = (x + z * W + y * UP) * 2, f = FEEL[vox[i]];
  return f && f < 3 && vox[i + 1] === FLYING ? 0 : f;
}
w.feel = feel;

// ---- Lines ----
// The first cube a line hits. o: start, d: direction (length 1), far: how far to look.
// through: a set of materials the line ignores besides air, fire, smoke and steam.
const THIN = new Set([0, 13, 14, 15]);
w.SEE = new Set([19, 32, 8, 9, 11, 28]);              // sight also passes glass, leaves, liquids and gore
w.BEAM = new Set([19]);                               // a laser passes glass
function ray(o, d, far = 400, through = null) {
  if (!vox) return null;
  const c = [Math.floor(o[0]), Math.floor(o[1]), Math.floor(o[2])], s = d.map(v => v > 0 ? 1 : -1), n = [0, 0, 0];
  const inv = d.map(v => 1 / (Math.abs(v) < 1e-9 ? 1e-9 : v));
  const tm = [0, 1, 2].map(i => (c[i] + (s[i] > 0 ? 1 : 0) - o[i]) * inv[i]), step = inv.map(Math.abs);
  let t = 0;
  for (let guard = 0; guard < 900; guard++) {
    if (c[1] < 1 || c[0] < 1 || c[2] < 1 || c[0] > W - 2 || c[2] > D - 2) return c[1] < 1 ? { c, n, t, m: 1 } : null;
    if (c[1] < H - 1) {
      const i = (c[0] + c[2] * W + c[1] * UP) * 2, m = vox[i];
      if (!THIN.has(m) && !(through && through.has(m)) && vox[i + 1] !== FLYING) return { c, n, t, m };
    } else if (s[1] > 0) return null;
    const a = tm[0] <= tm[1] && tm[0] <= tm[2] ? 0 : tm[1] <= tm[2] ? 1 : 2;
    t = tm[a]; if (t > far) return null;
    tm[a] += step[a]; c[a] += s[a]; n[0] = n[1] = n[2] = 0; n[a] = -s[a];
  }
  return null;
}
w.ray = ray;
// Can a be seen from b? Leaves, glass and liquids don't hide anything.
w.sees = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return !ray(a, d.map(v => v / l), l - 1, w.SEE); };
// Where a line meets a box (a body standing at x, y, z). Returns the distance, or -1.
w.hitBox = (o, d, b, grow = .3) => {
  let t0 = 0, t1 = 1e9;
  const lo = [b.x - b.half - grow, b.y - grow, b.z - b.half - grow], hi = [b.x + b.half + grow, b.y + b.tall + grow, b.z + b.half + grow];
  for (let i = 0; i < 3; i++) {
    const a = (lo[i] - o[i]) / (d[i] || 1e-9), c = (hi[i] - o[i]) / (d[i] || 1e-9);
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 <= t1 ? t0 : -1;
};
// The height a body would stand at in this column, looking down from `from`. tall: the room it needs.
// The pool of water or acid at a place: every column of it joined to that spot, out to `reach` cubes. null if there is none.
// has(x, z): is that column part of it. top: the height of its surface. cells: the top cube of each column. sour: the acid ones.
w.pool = (x, y, z, reach = 24) => {
  const wetAt = (X, Y, Z) => { const m = mat(X, Y, Z); return m === 8 || m === 11; };
  let X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z), found = false;
  for (const [a, b, c] of [[0, 0, 0], [0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -2, 0]]) if (wetAt(X0 + a, Y0 + b, Z0 + c)) { X0 += a; Y0 += b; Z0 += c; found = true; break; }
  if (!found) return null;
  const surface = (X, Y, Z) => { while (wetAt(X, Y + 1, Z)) Y++; return Y; };
  const seen = new Set([X0 + Z0 * W]), cells = [], sour = [], queue = [[X0, surface(X0, Y0, Z0), Z0]];
  for (let h = 0; h < queue.length && cells.length < 2500; h++) {
    const q = queue[h], [X, Y, Z] = q;
    cells.push(q); if (mat(X, Y, Z) === 11) sour.push(q);
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const NX = X + a, NZ = Z + c;
      if (seen.has(NX + NZ * W) || Math.hypot(NX - X0, NZ - Z0) > reach) continue;
      for (const b of [0, 1, -1, 2, -2]) if (wetAt(NX, Y + b, NZ)) { seen.add(NX + NZ * W); queue.push([NX, surface(NX, Y + b, NZ), NZ]); break; }
    }
  }
  if (cells.length < 3) return null;
  return { cells, sour, acid: sour.length, top: queue[0][1] + 1, has: (X, Z) => seen.has(X + Z * W) };
};
w.floorAt = (x, z, from = H - 8, tall = 8) => {
  x = Math.floor(x); z = Math.floor(z);
  for (let y = Math.min(H - 2, from), room = 0; y > 0; y--) { const f = feel(x, y, z); if (f === 1 || f === 2) { if (room >= tall) return y + 1; room = 0; } else room++; }
  return 1;
};

// ---- Bodies ----
// A body is a box: x, z its middle, y its feet, half its half width, tall its height, step the ledge it walks up.
// The hardest thing the box would touch at a place (0, 1 or 2).
function touches(b, x, y, z, tall = b.tall) {
  let most = 0;
  const h = b.half, x1 = Math.ceil(x + h) - 1, y1 = Math.ceil(y + tall) - 1, z1 = Math.ceil(z + h) - 1;
  for (let Y = Math.floor(y); Y <= y1; Y++) for (let Z = Math.floor(z - h); Z <= z1; Z++) for (let X = Math.floor(x - h); X <= x1; X++) {
    const f = feel(X, Y, Z);
    if (f === 2) return 2;
    if (f === 1) most = 1;
  }
  return most;
}
w.touches = touches;
// Something moved into it: up if that is near, else the nearest free spot. Grains only lift it slowly.
function unstick(b, dt) {
  const t = touches(b, b.x, b.y, b.z);
  if (!t) return;
  for (let k = 1; k <= b.step; k++) { const y = Math.floor(b.y) + k; if (!touches(b, b.x, y, b.z)) { b.y = y; b.vy = Math.max(0, b.vy); return; } }
  if (t === 1) { b.y = Math.min(H - 12, b.y + 14 * dt); b.vy = 0; return; }
  for (let r = 1; r <= 10; r++) for (const up of [0, 3, 6, 10]) for (let a = 0; a < 12; a++) {
    const x = b.x + Math.cos(a * Math.PI / 6) * r, z = b.z + Math.sin(a * Math.PI / 6) * r, y = Math.floor(b.y) + up;
    if (!touches(b, x, y, z)) { b.x = x; b.y = y; b.z = z; b.vy = 0; return; }
  }
  b.y = Math.min(H - 12, b.y + 14 * dt);
}
function along(b, axis, d) {
  const x = b.x + (axis ? 0 : d), z = b.z + (axis ? d : 0), now = touches(b, b.x, b.y, b.z);
  if (touches(b, x, b.y, z) <= (now === 1 ? 1 : 0)) { b.x = x; b.z = z; return true; }
  if (b.ground || b.wet > .3) for (let k = 1; k <= b.step; k++) {
    const y = Math.floor(b.y) + k;
    if (touches(b, b.x, y, b.z) || touches(b, x, y, z)) continue;
    b.y = y; b.x = x; b.z = z; return true;
  }
  // Caught on the edge of a doorway: slip sideways into it if it is close.
  if (!now) for (const side of [1, -1]) for (let s = .5; s <= 2; s += .5) {
    const e = side * s, ahead = Math.sign(d) * .6;
    if (touches(b, b.x + (axis ? e : ahead), b.y, b.z + (axis ? ahead : e))) continue;
    const n = side * Math.min(s, Math.abs(d)), X = b.x + (axis ? n : 0), Z = b.z + (axis ? 0 : n);
    if (!touches(b, X, b.y, Z)) { b.x = X; b.z = Z; return true; }
  }
  if (axis) b.vz = 0; else b.vx = 0;
  return false;
}
// One short step. gx, gz: the way it wants to go (up to length 1). speed in cubes a second. jump: start a jump if it stands.
// Returns true if it was stopped by something.
const GRAVITY = 162;
w.move = (b, dt, gx, gz, speed, jump) => {
  unstick(b, dt);
  let wet = 0, mud = 0;
  const n = Math.max(2, Math.min(8, Math.round(b.tall)));
  for (let k = 0; k < n; k++) { const X = Math.floor(b.x), Y = Math.floor(b.y + (k + .5) * b.tall / n), Z = Math.floor(b.z), f = feel(X, Y, Z); if (f === 3) { wet++; if (mat(X, Y, Z) === 21) mud++; } }
  b.wet = wet / n;
  const top = speed * (1 - .5 * b.wet) * (mud ? .5 : 1), grip = Math.min(1, dt * (b.ground ? 14 : 5));
  b.vx += (gx * top - b.vx) * grip; b.vz += (gz * top - b.vz) * grip;
  const a = along(b, 0, b.vx * dt), c = along(b, 1, b.vz * dt);
  if (jump && b.ground && b.jump) { b.vy = b.jump; b.ground = false; }
  if (b.wet > .55) b.vy += ((jump ? 22 : (b.wet - .7) * 40) - b.vy) * Math.min(1, dt * 6);
  else b.vy = Math.max(-110, b.vy - GRAVITY * dt);
  const was = b.ground, y = b.y + b.vy * dt;
  b.ground = false;
  if (touches(b, b.x, b.y, b.z)) return !(a && c);
  if (!touches(b, b.x, y, b.z)) {
    b.y = y;
    if (was && b.vy <= 0) for (let k = 0; k <= 2; k++) { const Y = Math.floor(y) - k; if (touches(b, b.x, Y - 1, b.z)) { if (!touches(b, b.x, Y, b.z)) { b.y = Y; b.vy = 0; b.ground = true; } break; } }
  } else if (b.vy <= 0) {
    const Y = Math.ceil(y); if (!touches(b, b.x, Y, b.z)) b.y = Y;
    b.fell = -b.vy; b.vy = 0; b.ground = true;
  } else b.vy = 0;
  return !(a && c);
};

// ---- The way to a place ----
// A coarse map (4 cubes to a square) of how many steps each square is from the goal, filled outward from the goal a little
// every frame. Walkers read from the last finished one. It knows about floors under roofs: each square remembers the height it was reached at.
const G = 4, NX = W / G, NZ = D / G, FAR = 65535;
function makeField() {
  let live = { dist: new Uint16Array(NX * NZ).fill(FAR), high: new Int8Array(NX * NZ) }, work = { dist: new Uint16Array(NX * NZ).fill(FAR), high: new Int8Array(NX * NZ) };
  const queue = new Int32Array(NX * NZ);
  let head = 0, tail = 0, busy = false;
  const solid = (x, y, z) => { const f = feel(x, y, z); return f === 1 || f === 2; };
  const stands = (x, y, z) => { if (y < 1 || !solid(x, y - 1, z)) return false; for (let k = 0; k < 8; k++) if (solid(x, y + k, z)) return false; return true; };
  const open = (x, y, z) => { for (let k = 4; k < 8; k++) if (solid(x, y + k, z)) return false; return true; };       // room above anything it could step over
  const TRY = [0, 1, -1, 2, -2, 3, -3, -4, 4, 5, 6, 7, 8, 9, 10];
  return {
    get busy() { return busy; },
    start(x, y, z) {
      work.dist.fill(FAR); head = tail = 0;
      const cx = Math.floor(x / G), cz = Math.floor(z / G);
      if (cx < 0 || cz < 0 || cx >= NX || cz >= NZ) return;
      let h = Math.floor(y); while (h > 1 && !solid(Math.floor(x), h - 1, Math.floor(z))) h--;
      work.dist[cx + cz * NX] = 0; work.high[cx + cz * NX] = h; queue[tail++] = cx + cz * NX; busy = true;
    },
    work(most) {
      if (!busy) return;
      for (let k = 0; k < most && head < tail; k++) {
        const at = queue[head++], cx = at % NX, cz = at / NX | 0, h = work.high[at], x0 = cx * G + 2, z0 = cz * G + 2;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, nz = cz + dz, n = nx + nz * NX;
          if (nx < 0 || nz < 0 || nx >= NX || nz >= NZ || work.dist[n] !== FAR) continue;
          let found = -99;
          for (const dy of TRY) if (stands(x0 + dx * G, h + dy, z0 + dz * G)) { found = h + dy; break; }
          if (found < -50) continue;
          const top = Math.max(h, found);
          if (!open(x0 + dx, top, z0 + dz) || !open(x0 + dx * 2, top, z0 + dz * 2) || !open(x0 + dx * 3, top, z0 + dz * 3)) continue;
          work.dist[n] = work.dist[at] + 1; work.high[n] = found; queue[tail++] = n;
        }
      }
      if (head >= tail) { busy = false; const t = live; live = work; work = t; }
    },
    steps(x, z) { const cx = Math.floor(x / G), cz = Math.floor(z / G); return cx < 0 || cz < 0 || cx >= NX || cz >= NZ ? FAR : live.dist[cx + cz * NX]; },
    // The floor height the way passes at here.
    high(x, z) { const cx = Math.floor(x / G), cz = Math.floor(z / G); return cx < 0 || cz < 0 || cx >= NX || cz >= NZ || live.dist[cx + cz * NX] === FAR ? null : live.high[cx + cz * NX]; },
    // The direction to walk from here, or null if no way is known.
    way(x, z) {
      let cx = Math.floor(x / G), cz = Math.floor(z / G);
      if (cx < 0 || cz < 0 || cx >= NX || cz >= NZ || live.dist[cx + cz * NX] === FAR) return null;
      for (let hop = 0; hop < 2; hop++) {                 // look two squares ahead, which rounds the corners
        let best = live.dist[cx + cz * NX], bx = cx, bz = cz;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz; if (nx >= 0 && nz >= 0 && nx < NX && nz < NZ && live.dist[nx + nz * NX] < best) { best = live.dist[nx + nz * NX]; bx = nx; bz = nz; } }
        cx = bx; cz = bz;
      }
      const dx = cx * G + 2 - x, dz = cz * G + 2 - z, l = Math.hypot(dx, dz);
      return l < .5 ? null : [dx / l, dz / l];
    }
  };
}
w.makeField = makeField;
return w;
})();
