// The six kinds of enemy: what each is made of, how it moves, and how it attacks.
// An enemy is a box that walks on the cubes (World.move) with a model drawn over it. Everything it does to the map
// goes through G.cmds, the same list the player's gun uses, so its weapons obey the same rules as everything else.
const Enemies = (() => {
const [STONE, ACID, BURNOIL, ICE, METAL, GORE, DARK] = [2, 11, 16, 6, 23, 28, 30];
const WHITE = [1, 1, 1], BLUE = [.25, .6, 1], PINK = [1, .08, .6], GREEN = [.4, 1, .1];
// hp: health. shield: comes back if left alone. armor: the share of a bullet that gets through. pace: leg swings per cube walked.
// gore: what flies out when it dies. big: is not thrown about, and blows up.
const TYPES = {
  skitter: { name: 'Skitter', hp: 34, shield: 0, armor: 1, speed: 31, half: 1.7, tall: 3.2, step: 3, jump: 46, pace: 1.5, blob: 2.8, gore: GORE, bits: 14, eye: 2, col: [.35, .1, .4] },
  // Two more of the skitter's kind: one that keeps back and lobs acid, and one on the wing that lets it fall from above.
  spit: { name: 'Skitter, spitter', hp: 44, shield: 0, armor: 1, speed: 23, half: 1.9, tall: 3.8, step: 3, jump: 44, pace: 1.2, blob: 3, gore: GORE, bits: 16, eye: 2.6, col: [.3, .5, .1] },
  flyer: { name: 'Skitter, flyer', hp: 26, shield: 0, armor: 1, speed: 26, half: 1.9, tall: 2.4, step: 3, jump: 34, pace: 0, blob: 1.8, gore: GORE, bits: 10, eye: 1, col: [.5, .4, .1], fly: true },
  lancer: { name: 'Lancer', hp: 70, shield: 45, armor: 1, speed: 17, half: 1.5, tall: 10.6, step: 3, jump: 42, pace: .55, blob: 2.3, gore: GORE, bits: 22, eye: 9.5, col: [.1, .4, .45], head: 1.8 },
  raider: { name: 'Raider', hp: 55, shield: 40, armor: 1, speed: 19, half: 1.5, tall: 9, step: 3, jump: 42, pace: .6, blob: 2.2, gore: GORE, bits: 20, eye: 8, col: [.4, .05, .05], head: 1.8 },
  spitter: { name: 'Acid walker', hp: 600, shield: 0, armor: .35, speed: 9, half: 4.4, tall: 17, step: 4, jump: 0, pace: .22, blob: 6.5, gore: METAL, bits: 70, eye: 11, col: [.3, .4, .15], big: true },
  drone: { name: 'Wasp', hp: 28, shield: 22, armor: 1, speed: 28, half: 1.9, tall: 2.2, step: 3, jump: 34, pace: 0, blob: 1.6, gore: DARK, bits: 10, eye: 1, col: [.3, .3, .35], fly: true },
  turret: { name: 'Gun turret', hp: 110, shield: 0, armor: .6, speed: 0, half: 1.8, tall: 4.4, step: 0, jump: 0, pace: 0, blob: 2.4, gore: METAL, bits: 26, eye: 3.6, col: [.3, .3, .35], big: true, fixed: true },
  mech: { name: 'Siege mech', hp: 1600, shield: 0, armor: 1, speed: 11, half: 5.2, tall: 23, step: 5, jump: 0, pace: .2, blob: 8, gore: METAL, bits: 120, eye: 22, col: [.5, .16, .1], big: true, head: 1.6, boss: true },
  brute: { name: 'Brute', hp: 650, shield: 0, armor: .5, speed: 15, half: 3.6, tall: 13, step: 4, jump: 0, pace: .3, blob: 5.2, gore: GORE, bits: 80, eye: 11, col: [.45, .2, .12], big: true, head: 1.5 }
};
const RANGE = { pyro: 24, cryo: 48, grenadier: 56, slinger: 64, sniper: 120 };
const NAMES = { pyro: 'Raider, flame thrower', cryo: 'Raider, freezer', grenadier: 'Raider, bomber', slinger: 'Raider', sniper: 'Raider, laser sniper' };

const eye = e => [e.x, e.y + e.T.eye, e.z], chest = b => [b.x, b.y + b.tall * .6, b.z];
// ---- Monsters fight each other ----
// A monster hurt by another turns on it for a while (e.foe, e.foeT): its brain is then run with that monster in the marshal's place,
// and the blows it would have dealt the marshal land on it. Only the kinds in GRUDGES do this; anything can be the one turned on.
// Skitters and raiders are no friends: one that sees the other nearer than the marshal goes for it (SIDE).
const GRUDGES = new Set(['skitter', 'spit', 'flyer', 'lancer', 'raider', 'drone']), GRUDGE_LASTS = 6;
const SIDE = { skitter: 1, spit: 1, flyer: 1, raider: 2 };
let victim = null;                                          // the monster standing in for the marshal while a brain runs, or null
const hurt = (amount, from, kind, how) => { if (victim) damage(victim, amount, null, null, how, from); else G.hurt(amount, from, kind); };
// A beam from o along d, t long, hurts every other monster it crosses.
function beamOthers(e, o, d, t, amount, how, r = .4) {
  for (const q of G.enemies) { if (q === e || q === victim || q.dead) continue; const tb = World.hitBox(o, d, q, r); if (tb >= 0 && tb < t) damage(q, amount, d, null, how, e); }
}
// Something big ploughs through: every small monster within r of it is hurt and thrown, each at most once in .6 s.
// dir: the way it is thrown (default: straight away from the big one).
function trample(e, r, amount, push = 60, dir = null) {
  let n = 0;
  for (const q of G.enemies) {
    if (q === e || q.dead || q.T.big || q.T.fly || (q.trod || 0) > G.time) continue;
    const dx = q.x - e.x, dz = q.z - e.z, far = Math.hypot(dx, dz) || 1;
    if (far > r + q.half || q.y > e.y + e.tall || e.y > q.y + q.tall + 3) continue;
    q.trod = G.time + .6; q.vx += (dir ? dir[0] : dx / far) * push; q.vz += (dir ? dir[1] : dz / far) * push; q.vy = 28; q.ground = false; q.stun = Math.max(q.stun, .8); q.leap = 0;
    damage(q, amount, [dx / far, .3, dz / far], null, undefined, e); n++;
  }
  return n;
}
const toPlayer = e => Math.hypot(e.x - G.player.x, e.y - G.player.y, e.z - G.player.z);

// A new enemy at x, z, standing on whatever is there. kind: which raider.
// post: where it lives until it notices the player ({ x, z, group, hold, nest, from }); without one it hunts at once.
function spawn(type, kind, x, z, post) {
  const T = TYPES[type], from = post && post.from || MAPH - 4;
  x = clamp(x, 4, MAPW - 5); z = clamp(z, 4, MAPD - 5);
  const y = T.fly ? Math.min(MAPH - 8, World.floorAt(x, z, from, 4) + 14) : World.floorAt(x, z, from, T.tall);
  const e = {
    type, kind: kind || type, model: type === 'raider' ? kind : type, T, name: NAMES[kind] || T.name, x, y, z, vx: 0, vy: 0, vz: 0, half: T.half, tall: T.tall, step: T.step, jump: T.jump, ground: false, wet: 0,
    yaw: Math.atan2(G.player.x - x, G.player.z - z), walk: rand(6), swing: 0, aim: 0, act: 0, kick: 0, ram: 0, t: rand(10), seed: rand(6),
    hp: T.hp, top: T.hp, shield: T.shield, topShield: T.shield, calm: 0, flash: 0, flashC: WHITE, shown: 0, lit: 1,
    state: 'move', wait: rand(1, 2.5), clock: 0, stuck: 0, jam: 0, detour: 0, roam: 0, lost: 0, blind: 0, ry: 0, dark: 0, close: 0, hop: false, stun: 0, look: rand(.3), sees: false, far: 999, side: pick([-1, 1]), px: 0, pz: 0,
    bite: 0, leap: 0, burst: 0, tick: 0, wait2: 0, run: 0, runIn: rand(6, 14), job: 'hunt', orbit: rand(6.3), born: G.time, post: post || null, idle: !!post, hear: null, ptime: rand(1, 5), tx: x, tz: z,
    plate: type === 'mech' ? 450 : 0, topPlate: type === 'mech' ? 450 : 0, off: 0, rage: 0,
    mats: new Float32Array(16 * 12)
  };
  G.enemies.push(e);
  return e;
}

// ---- Getting about ----
// Is there fire, burning oil, acid, lava or embers at its feet, `far` cubes along (x, z) from where it stands?
function foul(e, x, z, far) {
  const X = Math.floor(e.x + x * far), Z = Math.floor(e.z + z * far), at = Math.floor(e.y);
  // From head height down to a step below its feet (further in the air): fire on lower ground counts, what lies under a floor does not.
  for (let y = at + 2, low = at - (e.ground ? 3 : 12); y >= low; y--) {
    const m = World.mat(X, y, Z);
    if (m === 13 || m === 16 || m === 11 || m === 10 || m === 12) return true;
    if (y < at && m !== 0 && m !== 14 && m !== 15 && m !== 9 && m !== 8) return false;
  }
  return false;
}
// Walks toward a place, by the known way if there is one. Returns how long it has been held up.
function go(e, dt, tx, tz, speed, field = G.field, face = true) {
  let gx = tx - e.x, gz = tz - e.z;
  const l = Math.hypot(gx, gz) || 1;
  gx /= l; gz /= l;
  // Close by, it walks straight at the place. Where floors lie over one another, close on the map can be a long way round.
  const w = field && !(victim && field === G.field) && (l > 9 || (field.layers > 1 && field.steps(e.x, e.z, e.y) > 4)) ? field.way(e.x, e.z, e.y) : null;
  if (e.roam > 0) { e.roam -= dt; gx = e.rx; gz = e.rz; }                  // lost: try somewhere else for a moment
  else if (w) { gx = w[0]; gz = w[1]; }
  if (e.detour > 0) { e.detour -= dt; const x = gx * .25 - gz * e.side, z = gz * .25 + gx * e.side; gx = x; gz = z; }      // round whatever it is caught on
  gx += e.px; gz += e.pz;
  const m = Math.hypot(gx, gz);
  if (m > 1) { gx /= m; gz /= m; }
  let held = false;                  // stopped on purpose, at the edge of fire: not stuck, so no jump and no detour
  // Raiders do not walk into fire, acid or lava: they look for a way round it, or stop. (Skitters run straight in.)
  if (e.type === 'raider' && speed > 0 && foul(e, 0, 0, 0)) {
    // Standing in it (it spread, or it was thrown there): out by the nearest clear ground, the way it was going first.
    const hx = m > .1 ? gx : Math.sin(e.yaw), hz = m > .1 ? gz : Math.cos(e.yaw);
    out: for (const far of [3, 6, 10]) for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.14]) {
      const c = Math.cos(a), s = Math.sin(a), x = hx * c - hz * s, z = hz * c + hx * s;
      if (!foul(e, x, z, far)) { gx = x; gz = z; break out; }
    }
  } else if (e.type === 'raider' && m > .1 && speed > 0 && (foul(e, gx, gz, 2.5) || foul(e, gx, gz, 5))) {
    let found = false;
    held = true;
    for (const a of [.9, -.9, 1.7, -1.7]) {
      const c = Math.cos(a * e.side), s = Math.sin(a * e.side), x = gx * c - gz * s, z = gz * c + gx * s;
      if (!foul(e, x, z, 2.5) && !foul(e, x, z, 5)) { gx = x; gz = z; found = true; break; }
    }
    if (found) held = false; else gx = gz = 0;
  }
  const bx = e.x, bz = e.z;
  World.move(e, dt, gx, gz, speed, e.hop);
  e.hop = false;
  const moved = Math.hypot(e.x - bx, e.z - bz);
  e.walk += moved * e.T.pace; e.swing = mix(e.swing, clamp(moved / dt / (e.T.speed || 1), 0, 1.3), Math.min(1, dt * 8));
  if (face && m > .1) e.yaw = turnTo(e.yaw, Math.atan2(gx, gz), dt * 9);
  if (held) { e.stuck = 0; e.jam = Math.max(0, e.jam - dt); }
  else if (speed > 0 && moved < speed * dt * .25) { e.stuck += dt; e.jam += dt; } else { e.stuck = Math.max(0, e.stuck - dt * 2); e.jam = Math.max(0, e.jam - dt * .5); }
  if (e.stuck > .3 && e.ground && e.jump) e.hop = true;
  if (e.stuck > .7 && !e.T.big) { e.detour = .7; e.side = -e.side; e.stuck = .25; }
  if (!e.T.big && (e.jam > 2.2 || (e.jam > .9 && field && field.steps(e.x, e.z, e.y) === 65535))) { const a = rand(6.283); e.roam = rand(1, 2); e.rx = Math.cos(a); e.rz = Math.sin(a); e.jam = 1.2; }
  return e.T.big ? e.stuck : e.jam;
}
const stand = (e, dt) => { World.move(e, dt, 0, 0, 0, false); e.swing = mix(e.swing, 0, Math.min(1, dt * 8)); };
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
const front = (e, ahead, up) => [e.x + Math.sin(e.yaw) * ahead, e.y + up, e.z + Math.cos(e.yaw) * ahead];
// The acid walker's spray. It takes aim for a moment, and a green line shows where. Then it hoses a stream of acid that follows
// its target, more slowly than the target can run. Where the stream lands it burns whoever stands there, and it leaves a pool
// every few cubes: a dish of acid on soil, a splash of it on anything else.
const SPRAY_FAR = 64, SPRAY_AIMS = .8, SPRAY_LASTS = 2.4, SPRAY_FOLLOWS = 24, SPRAY_HURTS = 2, POOL_EVERY = 7, SOIL = new Set([4, 20, 21, 22, 27, 31, 37]);
function acidPool(p) {
  const y = World.floorAt(p[0], p[2], Math.min(MAPH - 4, Math.floor(p[1]) + 3), 2);
  if (SOIL.has(World.mat(Math.floor(p[0]), y - 1, Math.floor(p[2])))) G.cmds.push({ k: 'pool', x: p[0], y, z: p[2] });
  else G.cmds.push({ k: 'fill', x: p[0], y: y + 1.2, z: p[2], r: 2.2, t: ACID });
}
function acidSpray(e, dt, P, far) {
  e.act += dt;
  const live = e.act >= SPRAY_AIMS;
  const ax = P.x - e.at[0], az = P.z - e.at[2], al = Math.hypot(ax, az), step = Math.min(al, (live ? SPRAY_FOLLOWS : 60) * dt);
  if (al > .01) { e.at[0] += ax / al * step; e.at[2] += az / al * step; }
  e.at[1] = mix(e.at[1], P.y, Math.min(1, dt * 6));
  e.yaw = turnTo(e.yaw, Math.atan2(e.at[0] - e.x, e.at[2] - e.z), dt * 5); e.aim = mix(e.aim, .15, Math.min(1, dt * 4));
  // Where the stream ends: at its aim, or on whatever stands in the way.
  const m = Models.point('spitter', e, 2, [0, 0, 10]), to = [e.at[0], e.at[1] + Math.min(4, (P.tall || 8) * .5), e.at[2]];      // at the middle of its target, so that a rise in the ground between them does not stop it short
  const d = [to[0] - m[0], to[1] - m[1], to[2] - m[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, u = [d[0] / l, d[1] / l, d[2] / l], hit = World.ray(m, u, l + 2);
  const end = hit && hit.t < l - 1 ? [m[0] + u[0] * (hit.t - .5), m[1] + u[1] * (hit.t - .5), m[2] + u[2] * (hit.t - .5)] : to;
  if (!live) { if (Math.sin(e.act * 40) > -.3) Fx.beam(m, end, [.5, 1, .1], .12, 1.5); }
  else if ((e.tick -= dt) <= 0) {
    e.tick = .1;
    G.cmds.push({ k: 'spray', from: m, to: [end[0] + rand(-1, 1), end[1], end[2] + rand(-1, 1)], t: ACID, n: 6, arc: 0, seed: G.tick });
    Fx.burst(m, 3, { c: GREEN, speed: 14, dir: u, life: .35, size: .3 }); Fx.burst(end, 4, { c: GREEN, speed: 10, up: 6, life: .4, size: .28 });
    const M = G.player, on = q => end[1] > q.y - 3 && end[1] < q.y + q.tall + 2;
    if (!M.dead && Math.hypot(M.x - end[0], M.z - end[2]) < 3.2 && on(M)) G.hurt(SPRAY_HURTS, e, 'acid');
    for (const q of G.enemies) if (q !== e && !q.dead && Math.hypot(q.x - end[0], q.z - end[2]) < 2.4 + q.half && on(q)) damage(q, SPRAY_HURTS, null, null, 'acid', e);
    if (e.act > SPRAY_AIMS + .3 && (!e.pooled || Math.hypot(end[0] - e.pooled[0], end[2] - e.pooled[2]) > POOL_EVERY)) { acidPool(end); e.pooled = end; }
    if ((e.hiss = (e.hiss || 0) - .1) <= 0) { e.hiss = .5; Sound.spit(far); Fx.light(m, 14, [.8, 2, .2], .2); }
  }
  if (e.act >= SPRAY_AIMS + SPRAY_LASTS) { e.act = 0; e.state = 'move'; e.wait = rand(3.2, 4.4); }
}
// Breaks what is in front of it. only: the hardest thing it can break.
function batter(e, r, only, chance, force = .5, push = 0) {
  const p = front(e, e.half + r * .5, e.tall * .45);
  G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r, d: [Math.sin(e.yaw), .2, Math.cos(e.yaw)], force, chance, only, push });
}
// Keeps a distance from the player and moves sideways when it has it. want: the distance it likes.
function skirmish(e, dt, P, dx, dz, far, want) {
  const T = e.T;
  let stuck;
  if (e.topShield && e.shield <= 0 && e.calm < 3.5 && far < 95) stuck = go(e, dt, e.x - dx / far * 24 - dz / far * e.side * 10, e.z - dz / far * 24 + dx / far * e.side * 10, T.speed, null, false);      // shield down: fall back
  else if (e.goal && !e.sees) {                                // sent somewhere by the level's mission: it goes there, by that place's own way field, until it sees the player
    const g = e.goal, near = Math.hypot(g.x - e.x, g.z - e.z) < g.r;
    if (near) { stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(g.x - e.x, g.z - e.z), dt * 5); stuck = 0; } else stuck = go(e, dt, g.x, g.z, T.speed, g.field);
  }
  else if (!e.sees || far > want + 14) stuck = go(e, dt, P.x, P.z, T.speed);
  else if (far < want * .55) stuck = go(e, dt, e.x - dx / far * 20, e.z - dz / far * 20, T.speed * .8, null, false);
  else stuck = go(e, dt, e.x - dz / far * e.side * 14 + dx / far * (far - want) * .3, e.z + dx / far * e.side * 14 + dz / far * (far - want) * .3, T.speed * .6, null, false);
  if (Math.random() < dt * .25) e.side = -e.side;
  if (e.sees) { e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 7); e.aim = mix(e.aim, Math.atan2(P.y + P.tall * .6 - e.y - T.eye, far), Math.min(1, dt * 6)); }
}

// The laser sniper: from a long way off it lays a thin red line on its mark, holds it there, then fires a short beam of fire
// along the line as it was a moment before. Whoever keeps moving, or breaks the line, is missed. The beam lights what it lands on.
function snipe(e, dt, P, dx, dz, far) {
  e.kick = Math.max(0, e.kick - dt * 3);
  if (e.state === 'move') {
    if (e.post && e.post.hold) { stand(e, dt); if (e.sees) { e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 7); e.aim = mix(e.aim, Math.atan2(P.y + P.tall * .6 - e.y - e.T.eye, far), Math.min(1, dt * 6)); } }
    else skirmish(e, dt, P, dx, dz, far, RANGE.sniper);
    if (e.sees && far < 200 && far > 14 && e.wait < 0 && !P.dead && G.time > (G.beamAt || 0)) { e.state = 'charge'; e.clock = 1.6; Sound.charge(far); G.beamAt = G.time + 1; }     // two never open up in the same breath
    return;
  }
  stand(e, dt);
  const m = Models.point('sniper', e, 2, [1.5, 0, 19]), to = chest(P);
  if (e.state === 'charge') {
    if (e.clock > .4 || !e.bd) e.bd = unit([to[0] - m[0], to[1] - m[1], to[2] - m[2]]);       // the last moment it holds still: that is the time to move
    const hit = World.ray(m, e.bd, 230, World.BEAM), t = hit ? hit.t : 230, hot = e.clock <= .4;
    Fx.beam(m, [m[0] + e.bd[0] * t, m[1] + e.bd[1] * t, m[2] + e.bd[2] * t], hot ? [1, .8, .3] : [1, .15, .1], hot ? .09 : .04, hot ? 1.6 : .8);
    Fx.cube(m, .25 + (1.6 - e.clock) * .25, [1, .5, .15], 2);
    if (!e.sees && e.clock > .4) { e.state = 'move'; e.wait = rand(.6, 1.2); }                 // lost its mark: it starts again
    else if ((e.clock -= dt) < 0) { e.state = 'beam'; e.clock = .45; e.tick = 0; e.kick = 1; Sound.zap(far); }
  } else {
    const d = e.bd, hit = World.ray(m, d, 230, World.BEAM), tp = P.dead ? -1 : World.hitBox(m, d, P, .25);
    let t = hit ? hit.t : 230;
    if (tp >= 0 && tp < t) { t = tp; hurt(75 * dt, e, 'beam', 'fire'); }
    else if (hit && (e.tick -= dt) < 0) { e.tick = .06; G.cmds.push({ k: 'burn', c: hit.c, n: hit.n }, { k: 'plasma', c: hit.c }); }      // a laser is plasma: it burns sand away and glazes the sand round the hole
    beamOthers(e, m, d, t, 75 * dt, 'fire');
    const end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
    Fx.beam(m, end, [1, .45, .1], .34, 2.6); Fx.beam(m, end, [1, .95, .7], .12, 3);
    Fx.glow(end, 16, [2.4, 1.1, .3]);
    if (Math.random() < dt * 50) Fx.burst(end, 1, { c: [1, .6, .2], c2: [1, .9, .4], speed: 14, life: .35, size: .2 });
    G.beamNear = Math.min(G.beamNear, far);
    if ((e.clock -= dt) < 0) { e.state = 'move'; e.wait = rand(2.6, 4); e.side = pick([-1, 1]); }
  }
  e.yaw = turnTo(e.yaw, Math.atan2(e.bd[0], e.bd[2]), dt * 8); e.aim = Math.asin(clamp(e.bd[1], -1, 1));
}

// ---- What each kind does ----
const BRAINS = {
  // Runs straight at its prey in a weaving line, leaps the last stretch and bites. Some go for the reactor instead.
  skitter(e, dt, P, dx, dz, far) {
    const core = null, toCore = false, dy = P.y - e.y, reach = e.half + P.half + 3.4;
    e.bite -= dt;
    if (e.act > 0) { e.act += dt * 4; if (e.act >= 1) e.act = 0; }
    if (e.leap > 0) {
      e.leap -= dt;
      World.move(e, dt, e.lx, e.lz, 60, false);
      e.swing = 1; e.walk += dt * 22;
      if ((e.ground && e.leap < .35) || (far < reach && !toCore)) e.leap = 0;        // a leap ends short of the player
    } else if (toCore) {
      const cf = Math.hypot(core[0] - e.x, core[2] - e.z);
      if (cf < 6.5) { stand(e, dt); e.jam = 0; } else if (go(e, dt, core[0], core[2], e.T.speed) > 1.2 && (e.tick -= dt) < 0) { batter(e, 1.7, .4, .8); e.tick = .5; }
      if (cf < 7.5 && e.bite <= 0) {
        e.bite = .4; e.act = .01; e.yaw = Math.atan2(core[0] - e.x, core[2] - e.z);
        G.cmds.push({ k: 'smash', x: core[0] + clamp(e.x - core[0], -2, 2), y: 13 + rand(5), z: core[2] + clamp(e.z - core[2], -2, 2), r: 2.2, d: [0, .3, 0], force: .3, chance: 1, only: 1 });
        Sound.thump(toPlayer(e));
      }

    } else if (far < reach && Math.abs(dy) < 6 && !P.dead) {
      // Close enough: it circles just out of arm's reach and snaps from there, instead of standing on the player's feet.
      const out = (reach - far) * 2.5, sx = -dz / far * e.side, sz = dx / far * e.side;
      if (far < reach - 1.2) go(e, dt, e.x - dx / far * 6, e.z - dz / far * 6, e.T.speed * .5, null, false);         // too close: back off
      else if (go(e, dt, e.x + sx * 6 - dx / far * out, e.z + sz * 6 - dz / far * out, e.T.speed * .16, null, false) > .5 || (e.shift -= dt) < 0) { e.side = -e.side; e.shift = rand(1.2, 3); }
      e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 12);
    } else {
      const weave = Math.sin(e.t * 5 + e.seed) * 9 * clamp(far / 30, 0, 1);
      if (go(e, dt, P.x - dz / far * weave, P.z + dx / far * weave, e.T.speed) > 1.2 && (e.tick -= dt) < 0) { batter(e, 1.7, .4, .8); e.tick = .5; }
      if (far < 18 && far > 6 && e.ground && e.wait < 0 && e.sees && Math.abs(dy) < 9) {
        e.leap = .6; e.lx = dx / far; e.lz = dz / far; e.vy = 26 + clamp(dy, 0, 8) * 2.5; e.ground = false; e.wait = rand(1.4, 2.6);
        Sound.screech(far);
      }
    }
    if (!toCore && far < reach + 1.2 && dy > -8 && dy < 5 && e.bite <= 0 && (e.sees || far < reach - 2)) { e.bite = .7; e.act = .01; hurt(8, e, 'bite'); }
  },

  // A skitter that keeps its distance and lobs a blob of acid in a high arc. The ring on the ground shows where it will land.
  spit(e, dt, P, dx, dz, far) {
    if (e.act > 0) {
      stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 8);
      e.act += dt * 1.6;
      if (e.act > .5 && !e.fired) {
        e.fired = true;
        const m = [e.x + Math.sin(e.yaw) * 2, e.y + 3.4, e.z + Math.cos(e.yaw) * 2], g = 90, T = clamp(far / 46, .75, 1.7), to = [P.x + P.vx * T * .6, P.y + 1, P.z + P.vz * T * .6];
        G.shots.push({ kind: 'acid', foe: true, x: m[0], y: m[1], z: m[2], vx: (to[0] - m[0]) / T, vy: (to[1] - m[1]) / T + g * T / 2, vz: (to[2] - m[2]) / T, g, life: 5, r: .6, from: e });
        G.marks.push({ p: [to[0], P.y, to[2]], r: 3.5, c: [.5, 1, .1], t: T + .1 });
        Fx.burst(m, 8, { c: GREEN, speed: 12, dir: [Math.sin(e.yaw), .8, Math.cos(e.yaw)], life: .4, size: .25 }); Sound.spit(far);
      }
      if (e.act >= 1) { e.act = 0; e.wait = rand(2.2, 3.4); }
      return;
    }
    skirmish(e, dt, P, dx, dz, far, 36);
    if (e.sees && far < 62 && far > 8 && e.wait < 0 && !P.dead && e.ground) { e.act = .01; e.fired = false; }
  },

  // Stands off, takes aim for a moment, then burns a line across the field. The beam turns slowly, so keep moving.
  lancer(e, dt, P, dx, dz, far) {
    if (e.state === 'move') {
      skirmish(e, dt, P, dx, dz, far, 58);
      // Where its beam cuts (level two), it also opens up on somebody who has just stepped behind something: it knows where they went.
      if (e.sees) e.sawAt = G.time;
      const knows = e.sees || (G.mission && G.mission.cut && G.time - (e.sawAt || -99) < 6);
      if (knows && far < 100 && e.wait < 0 && !P.dead && G.time > (G.beamAt || 0)) { e.state = 'charge'; e.clock = .9; e.act = 1; Sound.charge(far); G.beamAt = G.time + 1.6; }   // two never open up in the same breath
      return;
    }
    stand(e, dt);
    const m = Models.point('lancer', e, 2, [-.5, -.5, 16]), to = chest(P), want = unit([to[0] - m[0], to[1] - m[1], to[2] - m[2]]);
    if (e.state === 'charge') {
      e.bd = want;
      Fx.beam(m, [m[0] + want[0] * far, m[1] + want[1] * far, m[2] + want[2] * far], PINK, .05, .6);
      Fx.cube(m, .3 + (.9 - e.clock) * .5, PINK, 2);
      if ((e.clock -= dt) < 0) { e.state = 'beam'; e.clock = 1.7; e.tick = 0; }
    } else {
      const k = Math.min(1, dt * 2.1), d = e.bd = unit([e.bd[0] + (want[0] - e.bd[0]) * k, e.bd[1] + (want[1] - e.bd[1]) * k, e.bd[2] + (want[2] - e.bd[2]) * k]);
      const hit = World.ray(m, d, 230, World.BEAM), tp = P.dead ? -1 : World.hitBox(m, d, P, .15);
      let t = hit ? hit.t : 230;
      if (tp >= 0 && tp < t) { t = tp; hurt(48 * dt, e, 'beam'); }
      else if (hit && (e.tick -= dt) < 0) { e.tick = .07; G.cmds.push({ k: 'burn', c: hit.c, n: hit.n }); if (G.mission && G.mission.cut) G.mission.cut(hit.c, d); }
      beamOthers(e, m, d, t, 48 * dt);
      const end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
      Fx.beam(m, end, PINK, .3, 2.5); Fx.beam(m, end, WHITE, .1, 3);
      Fx.glow(end, 16, [2.2, .3, 1.4]);
      if (Math.random() < dt * 40) Fx.burst(end, 1, { c: PINK, c2: [1, .7, .3], speed: 14, life: .35, size: .2 });
      G.beamNear = Math.min(G.beamNear, far);
      if ((e.clock -= dt) < 0) { e.state = 'move'; e.wait = rand(2.4, 3.8); e.act = 0; e.side = pick([-1, 1]); }
    }
    e.yaw = turnTo(e.yaw, Math.atan2(e.bd[0], e.bd[2]), dt * 8); e.aim = Math.asin(clamp(e.bd[1], -1, 1));
  },

  // People with guns that throw the engine's own materials: burning oil, ice, TNT and stone.
  raider(e, dt, P, dx, dz, far) {
    if (e.kind === 'sniper') { snipe(e, dt, P, dx, dz, far); return; }
    const want = RANGE[e.kind];
    skirmish(e, dt, P, dx, dz, far, want);
    e.kick = Math.max(0, e.kick - dt * 5);
    const ready = e.sees && far < want + 16 && !P.dead;
    if (e.burst > 0) {
      e.burst -= dt;
      if ((e.tick -= dt) > 0 || !e.sees) return;
      const m = Models.point(e.model, e, 2, [1.5, 0, 15]), lead = far / 140, to = [P.x + P.vx * lead, P.y + P.tall * .55, P.z + P.vz * lead];
      if (e.kind === 'pyro') {
        e.tick = .09;
        G.cmds.push({ k: 'spray', from: m, to: [P.x, P.y + 2, P.z], t: BURNOIL, n: 4, arc: 0, seed: G.tick + (e.seed * 100 | 0) });
        Fx.glow(m, 12, [2, 1, .3]);
        if (Math.random() < .25) Sound.whoosh(far);
      } else {
        e.tick = .17; e.kick = 1;
        const d = unit([to[0] - m[0] + rand(-1.5, 1.5), to[1] - m[1] + rand(-1, 1), to[2] - m[2] + rand(-1.5, 1.5)]);
        G.shots.push({ kind: 'slug', foe: true, x: m[0], y: m[1], z: m[2], vx: d[0] * 140, vy: d[1] * 140, vz: d[2] * 140, g: 12, life: 2.5, dmg: 9, r: .25, from: e });
        Sound.thump(far);
      }
      return;
    }
    if (!ready || e.wait > 0) return;
    const m = Models.point(e.model, e, 2, [1.5, 0, 15]), to = [P.x, P.y + P.tall * .5, P.z];
    if (e.kind === 'pyro') { e.burst = 1.5; e.tick = 0; e.wait = rand(2.2, 3.2); }
    else if (e.kind === 'slinger') { e.burst = .5; e.tick = 0; e.wait = rand(2, 3); }
    else if (e.kind === 'cryo') {
      const d = unit([to[0] - m[0], to[1] - m[1] + far * .03, to[2] - m[2]]);
      G.shots.push({ kind: 'ice', foe: true, x: m[0], y: m[1], z: m[2], vx: d[0] * 78, vy: d[1] * 78, vz: d[2] * 78, g: 14, life: 3, dmg: 10, r: .5, from: e });
      e.kick = 1; e.wait = rand(1.8, 2.6); Sound.zap(far);
    } else {
      const g = 120, T = clamp(far / 52, .7, 1.9);
      G.shots.push({ kind: 'bomb', foe: true, x: m[0], y: m[1], z: m[2], vx: (to[0] - m[0]) / T, vy: (P.y + 1 - m[1]) / T + g * T / 2, vz: (to[2] - m[2]) / T, g, life: 5, r: .6, from: e });
      e.kick = 1; e.wait = rand(3, 4.5); Sound.thump(far);
      G.marks.push({ p: [to[0], P.y, to[2]], r: 5, c: [1, .2, .1], t: T + .1 });
    }
  },

  // A walking tank of acid. From far off it lobs a gout, and the acid eats whatever it lands on. Nearer, and in sight, it sprays (see acidSpray).
  // Bullets mostly glance off its hull: shoot the glowing tank on its back.
  spitter(e, dt, P, dx, dz, far) {
    const shipFar = 999;
    if (e.state === 'move') {
      const before = Math.sin(e.walk);
      if (far > 80 && shipFar > 80) { if (go(e, dt, P.x, P.z, e.T.speed) > .6) { batter(e, 4, .32, .9, .5, 40); e.stuck = .2; } }
      else { stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 1.5); }
      if (before * Math.sin(e.walk) < 0) { Sound.stomp(far); if (far < 60) G.shake = Math.max(G.shake, .25 * (1 - far / 60)); }
      if (e.wait < 0 && (far < 125 || shipFar < 100)) {
        // Near, and in sight: the spray. Far off, or with something in the way: the gout, thrown over it.
        if (far < SPRAY_FAR && far > 9 && e.sees) { e.state = 'spray'; e.act = 0; e.tick = 0; e.pooled = null; e.at = [P.x, P.y, P.z]; Sound.screech(far); }
        else { e.state = 'fire'; e.act = .01; e.fired = false; e.marked = false; e.at = [P.x + (P.vx || 0) * .8, P.y, P.z + (P.vz || 0) * .8]; }
      }
      return;
    }
    stand(e, dt);
    if (e.state === 'spray') { acidSpray(e, dt, P, far); return; }
    const tx = e.at[0] - e.x, tz = e.at[2] - e.z;
    e.yaw = turnTo(e.yaw, Math.atan2(tx, tz), dt * 3); e.aim = mix(e.aim, .45, Math.min(1, dt * 4));
    if (!e.marked) { e.marked = true; G.marks.push({ p: e.at, r: 6.5, c: [.5, 1, .1], t: 2.6 }); }
    e.act += dt / 1.2;
    if (e.act > .45 && !e.fired) {
      e.fired = true;
      const m = Models.point('spitter', e, 2, [0, 0, 10]);
      G.cmds.push({ k: 'spray', from: m, to: e.at, t: ACID, n: 80, arc: 2, seed: G.tick });
      Fx.burst(m, 14, { c: GREEN, speed: 16, dir: [Math.sin(e.yaw), .6, Math.cos(e.yaw)], life: .5, size: .35 });
      Fx.light(m, 18, [.8, 2, .2], .25); Sound.spit(far);
    }
    if (e.act >= 1) { e.act = 0; e.state = 'move'; e.wait = rand(3.8, 5.2); }
  },

  // Stands where it was put. It turns slowly, shows where it is looking, and fires a long burst along that line.
  turret(e, dt, P, dx, dz, far) {
    stand(e, dt);
    e.kick = Math.max(0, (e.kick || 0) - dt * 6);
    const can = e.sees && far < 115 && !P.dead, want = Math.atan2(dx, dz), m = Models.point('turret', e, 1, [0, 0, 10]);
    if (can) { e.yaw = turnTo(e.yaw, want, dt * 1.5); e.aim = mix(e.aim, Math.atan2(P.y + P.tall * .6 - m[1], far), Math.min(1, dt * 3)); }
    else e.yaw += Math.sin(e.t * .5) * dt * .5;
    const d = [Math.sin(e.yaw) * Math.cos(e.aim), Math.sin(e.aim), Math.cos(e.yaw) * Math.cos(e.aim)];
    if (can || e.burst > 0) { const h = World.ray(m, d, 120), t = h ? h.t : 120; Fx.beam(m, [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t], [1, .15, .1], .06, e.burst > 0 ? 2 : .8); }
    if (e.burst > 0) {
      if ((e.tick -= dt) > 0) return;
      e.tick = .1; e.burst--; e.kick = 1;
      const s = [d[0] + rand(-.03, .03), d[1] + rand(-.03, .03), d[2] + rand(-.03, .03)];
      G.shots.push({ kind: 'slug', foe: true, x: m[0], y: m[1], z: m[2], vx: s[0] * 150, vy: s[1] * 150, vz: s[2] * 150, g: 6, life: 2, dmg: 5, r: .25, from: e });
      Fx.light(m, 12, [2, 1.2, .5], .06); Sound.zap(far);
    } else if (can && e.wait < 0 && Math.abs(wrap(want - e.yaw)) < .16) { e.burst = 6; e.tick = .7; e.wait = rand(2.4, 3.2); Sound.hit('metal', far); }
  },

  // The siege mech. It walks through what is in its way, lobs shells where the player is going, sweeps a cutting beam across
  // where the player stands, and stamps when anyone is under it. As it weakens it calls for help.
  mech(e, dt, P, dx, dz, far) {
    const dy = P.y - e.y, rage = e.hp < e.top * .33 ? 2 : e.hp < e.top * .66 ? 1 : 0, want = Math.atan2(dx, dz);
    if (rage > e.rage) { e.rage = rage; Sound.growl(far); G.shake = Math.max(G.shake, .6); G.mechCalls(e, rage); }
    e.off = e.plate > 0 ? 0 : Math.min(1, e.off + dt * .8);
    if (e.state === 'move') {
      const before = Math.sin(e.walk);
      if (far > 44 || !e.sees) { if (go(e, dt, P.x, P.z, e.T.speed * (1 + .25 * rage)) > .4) { batter(e, 6.5, .97, .9, .7, 90); e.stuck = .1; Sound.thump(far); } }
      else { stand(e, dt); e.yaw = turnTo(e.yaw, want, dt * 1.4); }
      if (before * Math.sin(e.walk) < 0) { Sound.stomp(far); if (far < 90) G.shake = Math.max(G.shake, .35 * (1 - far / 90)); }
      e.aim = mix(e.aim, 0, Math.min(1, dt * 3));
      if (far < e.half + 13 && Math.abs(dy) < 16 && e.wait2 < G.time) { e.state = 'stomp'; e.act = .01; e.wait2 = G.time + 3.4; return; }
      if (e.wait < 0 && !P.dead && far < 150) {
        e.turn = !e.turn;
        if (e.sees && far < 95 && e.turn) { e.state = 'beam'; e.clock = 1.2; e.to = want; e.sweep = 0; e.dir = pick([-1, 1]); Sound.growl(far); }
        else {
          e.state = 'mortar'; e.act = .01; e.fired = 0;
          e.shells = [0, 1, 2, 3].map(k => [P.x + P.vx * .7 + (k ? rand(-11, 11) : 0), P.y, P.z + P.vz * .7 + (k ? rand(-11, 11) : 0)]);
          for (const s of e.shells) G.marks.push({ p: s, r: 7, c: [1, .3, .1], t: 2.6 });
        }
      }
      return;
    }
    stand(e, dt);
    if (e.state === 'stomp') {
      const was = e.act; e.act += dt * 1.25;
      if (was < .5 && e.act >= .5) {
        G.cmds.push({ k: 'pulse', x: e.x, y: e.y + 1, z: e.z, r: 17, force: 1 }, { k: 'smash', x: e.x, y: e.y + 1, z: e.z, r: 7, d: [0, 1, 0], force: .6, chance: .8, only: .96 });
        Sound.stomp(0); Sound.boom(6, far); G.shake = Math.max(G.shake, .9 * clamp(1 - far / 70, 0, 1));
        Fx.burst([e.x, e.y + 1, e.z], 50, { c: [.5, .4, .3], speed: 42, up: 10, life: .8, size: .45, glow: 0 });
        trample(e, 21, 34, 75);
        if (far < 21 && Math.abs(dy) < 13) { hurt(34, e, 'slam'); P.vx += dx / far * 75; P.vz += dz / far * 75; P.vy = 34; P.ground = false; }
      }
      if (e.act >= 1) { e.act = 0; e.state = 'move'; }
    } else if (e.state === 'mortar') {
      e.yaw = turnTo(e.yaw, want, dt * 2); e.act += dt / 1.8;
      while (e.fired < e.shells.length && e.act > .3 + e.fired * .12) {
        const m = Models.point('mech', e, 4 + e.fired % 2, [0, 0, 15]), s = e.shells[e.fired++], T = 1.7, g = 70;
        G.shots.push({ kind: 'bomb', foe: true, x: m[0], y: m[1], z: m[2], vx: (s[0] - m[0]) / T, vy: (s[1] - m[1]) / T + .5 * g * T, vz: (s[2] - m[2]) / T, g, life: 5, r: .8, from: e });
        Fx.burst(m, 10, { c: [1, .6, .2], speed: 18, dir: [Math.sin(e.yaw), .8, Math.cos(e.yaw)], life: .4, size: .4 }); Fx.light(m, 22, [2, 1.2, .4], .2); Sound.boom(3, far);
      }
      if (e.act >= 1) { e.act = 0; e.state = 'move'; e.wait = rand(2.4, 3.4) - .5 * rage; }
    } else {
      const m = Models.point('mech', e, 1, [0, 2, 5]);
      e.aim = mix(e.aim, Math.atan2(P.y + P.tall * .5 - m[1], Math.max(far, 14)), Math.min(1, dt * 3));
      if (e.clock > 0) {                                  // charging: a thin line shows where the sweep will begin
        e.clock -= dt; e.yaw = turnTo(e.yaw, e.to - .55 * e.dir, dt * 3);
      } else {
        e.sweep += dt / 1.7; e.yaw = e.to + (-.55 + 1.1 * e.sweep) * e.dir;
        if (e.sweep >= 1) { e.state = 'move'; e.wait = rand(2.2, 3.2) - .4 * rage; }
      }
      const d = [Math.sin(e.yaw) * Math.cos(e.aim), Math.sin(e.aim), Math.cos(e.yaw) * Math.cos(e.aim)], h = World.ray(m, d, 150), t = h ? h.t : 150, end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
      if (e.clock > 0) { Fx.beam(m, end, [1, .5, .2], .06, .7); return; }
      Fx.beam(m, end, [1, .35, .1], .08, 5); Fx.beam(m, end, WHITE, .05, 2); Fx.light(end, 20, [2, .9, .3], .08);
      const c = chest(P), v = [c[0] - m[0], c[1] - m[1], c[2] - m[2]], along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (along > 0 && along < t + 1.5 && Math.hypot(v[0] - d[0] * along, v[1] - d[1] * along, v[2] - d[2] * along) < 2.6) hurt(80 * dt, e, 'beam');
      beamOthers(e, m, d, t, 80 * dt, undefined, 1.2);
      if (h && (e.tick -= dt) < 0) { e.tick = .05; G.cmds.push({ k: 'smash', x: end[0], y: end[1], z: end[2], r: 2.4, d, force: .6, chance: .9, only: .97 }, { k: 'burn', c: h.c, n: h.n }); }
    }
  },

  // Flies a ring around the player and stings in threes.
  drone(e, dt, P, dx, dz, far) {
    e.orbit += dt * .45 * e.side;
    const bug = e.type === 'flyer';                      // the skitter on the wing: it only ever drops acid, and does it more often
    if ((e.runIn -= dt) < 0 && !e.run && !P.dead) { e.run = 5; e.runIn = bug ? rand(3.5, 6) : rand(9, 15); }
    const ground = World.floorAt(e.x, e.z, Math.min(MAPH - 4, Math.floor(e.y) + 2), 2);
    // It circles high and wide. A player close by that it has lost sight of (under a roof, say) it comes looking for along the ground, by the way the walkers take.
    e.dark = e.sees ? 0 : e.dark + dt; e.close -= dt;
    const keep = bug ? 0 : 16, fa = far || 1;            // a wasp stays this far off to the side: it does not sit on the player's head
    if (keep) {
      // The point it flies for is never far round the circle from where it is, so its way there does not cross over the player.
      const at = Math.atan2(-dz, -dx), turn = Math.atan2(Math.sin(e.orbit - at), Math.cos(e.orbit - at));
      e.orbit = at + clamp(turn, -.7, .7);
      // Under a roof it flies below it instead of pushing against it.
      if ((e.roofIn = (e.roofIn || 0) - dt) < 0) { e.roofIn = .3; let y = e.y; while (y < e.y + 18 && !World.touches(e, e.x, y + 1.5, e.z)) y += 1.5; e.roof = y; }
    }
    const hunting = e.dark > 4 && far < 48 && !P.dead, wide = e.close > 0 ? (bug ? 9 : 20) : 38;      // from farther off it keeps to the air and flies over to look
    const want = [P.x + Math.cos(e.orbit) * wide, e.close > 0 ? P.y + (bug ? 5 : 8) : clamp(Math.max(P.y + 13, ground + 11) + Math.sin(e.t * 1.3) * 2.5, 6, MAPH - 7), P.z + Math.sin(e.orbit) * wide];
    if (hunting && (bug || far > keep + 8)) { go(e, dt, P.x, P.z, e.T.speed * .9); e.close = 7; e.run = 0; e.aim = 0; return; }
    if (hunting) e.close = 7;                           // a wasp stops short and looks for the player from there       // it drops and skims the ground, as a walker would go
    if (e.run > 0) {                                    // now and then one flies straight over and lets a bomb go
      e.run -= dt; want[0] = P.x + P.vx * .5 - dx / fa * keep; want[2] = P.z + P.vz * .5 - dz / fa * keep; want[1] = Math.min(MAPH - 7, want[1] + 3);
      if (bug ? far < 7 && e.y > P.y + 9 : far < keep + 7 && e.y > P.y + 6 && e.sees) {
        e.run = 0;
        if (bug) {
          G.shots.push({ kind: 'acid', foe: true, x: e.x, y: e.y - 1.5, z: e.z, vx: e.vx * .5, vy: -4, vz: e.vz * .5, g: 120, life: 4, r: .6, from: e });
          G.marks.push({ p: [e.x + e.vx * .25, P.y, e.z + e.vz * .25], r: 3.5, c: [.5, 1, .1], t: .9 }); Sound.spit(far);
        } else {
          // The wasp throws its bomb from where it hangs: it lands where the player will be in a third of a second.
          const to = [P.x + P.vx * .3, P.y, P.z + P.vz * .3], fall = Math.max(1, e.y - 1.5 - P.y), t = (Math.sqrt(16 + 240 * fall) - 4) / 120;
          G.shots.push({ kind: 'bomb', foe: true, x: e.x, y: e.y - 1.5, z: e.z, vx: (to[0] - e.x) / t, vy: -4, vz: (to[2] - e.z) / t, g: 120, life: 4, r: .6, from: e, small: true });
          G.marks.push({ p: to, r: 4, c: [1, .2, .1], t: .9 }); Sound.zap(far);
        }
      }
    }
    // Caught in a pocket (under a wing, inside the cargo bay): it tries another way out for a moment.
    if (e.jam > .8) { e.jam = 0; e.roam = 1.5; const a = keep ? Math.atan2(-dz, -dx) + rand(-1.7, 1.7) : rand(6.283); e.rx = e.x + Math.cos(a) * 40; e.rz = e.z + Math.sin(a) * 40; e.ry = e.y + rand(-10, 6); }
    if (e.roam > 0) { e.roam -= dt; want[0] = e.rx; want[1] = e.ry; want[2] = e.rz; }
    if (keep) {
      want[1] = Math.min(want[1], e.roof - .5);
      if (far < keep + 2) { want[0] = e.x + (-dx * 20 + dz * e.side * 9) / fa; want[2] = e.z + (-dz * 20 - dx * e.side * 9) / fa; }      // too near: it backs off, and slides along a wall that is in its way
    }
    let v = [want[0] - e.x, want[1] - e.y, want[2] - e.z];
    const l = Math.hypot(...v) || 1, s = Math.min(e.T.speed, l * 2);
    v = v.map(q => q / l * s);
    const k = Math.min(1, dt * 2.5);
    e.vx += (v[0] - e.vx) * k; e.vy += (v[1] - e.vy) * k; e.vz += (v[2] - e.vz) * k;
    const nx = clamp(e.x + e.vx * dt, 3, MAPW - 4), ny = e.y + e.vy * dt, nz = clamp(e.z + e.vz * dt, 3, MAPD - 4);
    if (World.touches(e, e.x, e.y, e.z)) {                // inside something (a tree's crown it was posted in, cubes that fell round it): it pushes out the nearest way
      let out = null;
      for (let r = 1; r <= 12 && !out; r++) for (const o of [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) if (!World.touches(e, e.x + o[0] * r, e.y + o[1] * r, e.z + o[2] * r)) { out = o; break; }
      out ||= [0, 1, 0];
      e.x = clamp(e.x + out[0] * 18 * dt, 3, MAPW - 4); e.y = clamp(e.y + out[1] * 18 * dt, 3, MAPH - 6); e.z = clamp(e.z + out[2] * 18 * dt, 3, MAPD - 4);
    }
    else if (!World.touches(e, nx, ny, nz)) { e.x = nx; e.y = ny; e.z = nz; e.jam = Math.max(0, e.jam - dt * .5); }
    else if (e.roam <= 0 && e.close <= 0 && !World.touches(e, e.x, e.y + 22 * dt, e.z)) { e.y += 22 * dt; e.vx *= .5; e.vz *= .5; e.jam += dt * .3; }
    else { e.side = -e.side; e.vx = -e.vx; e.vz = -e.vz; e.jam += dt * (e.roam > 0 ? 4 : 1); }
    e.swing = clamp(Math.hypot(e.vx, e.vz) / e.T.speed, 0, 1);
    e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 6); e.aim = Math.atan2(P.y + P.tall * .6 - e.y, far);
    if (bug) { e.yaw = turnTo(e.yaw, Math.atan2(e.vx, e.vz), dt * 3); return; }
    if (e.burst > 0) {
      if ((e.tick -= dt) > 0) return;
      e.tick = .16; e.burst--;
      const m = Models.point('drone', e, 1, [0, -1, 6]), to = chest(P), lead = far / 120;
      const d = unit([to[0] + P.vx * lead * .5 - m[0] + rand(-1.6, 1.6), to[1] - m[1] + rand(-1.2, 1.2), to[2] + P.vz * lead * .5 - m[2] + rand(-1.6, 1.6)]);
      G.shots.push({ kind: 'zap', foe: true, x: m[0], y: m[1], z: m[2], vx: d[0] * 120, vy: d[1] * 120, vz: d[2] * 120, g: 0, life: 2, dmg: 10, r: .2, from: e });
      Sound.zap(far);
    } else if (e.sees && e.wait < 0 && far < 80 && !P.dead && G.time > (G.zapAt || 0)) { e.burst = 3; e.tick = 0; e.wait = rand(2.6, 3.8); G.zapAt = G.time + 1; }   // they take turns
  },

  flyer(e, dt, P, dx, dz, far) { BRAINS.drone(e, dt, P, dx, dz, far); },

  // Walks through whatever is in its way. When it has a clear line it lowers its head and runs, and nothing stops that but the ship's hull.
  brute(e, dt, P, dx, dz, far) {
    const V = e.T.voice || Sound;                               // a kind may bring its own stomp, thump and growl
    const dy = P.y - e.y, near = far < e.half + P.half + 2 && dy > -12 && dy < 9;
    if (e.act > 0) {
      const was = e.act; e.act += dt * 1.6;
      if (was < .5 && e.act >= .5) {
        const p = front(e, e.half + 2, 2);
        G.cmds.push({ k: 'pulse', x: p[0], y: p[1], z: p[2], r: 10, force: .9 }, { k: 'smash', x: p[0], y: p[1], z: p[2], r: 4, d: [0, 1, 0], force: .5, chance: .8, only: .96 });
        V.stomp(0); G.shake = Math.max(G.shake, .7 * clamp(1 - far / 50, 0, 1));
        Fx.burst(p, 24, { c: [.5, .4, .3], speed: 30, up: 14, life: .7, size: .4, glow: 0 });
        trample(e, 11, 32, 50);
        if (far < 11 && Math.abs(dy) < 10) { hurt(32, e, 'slam'); P.vx += dx / far * 50; P.vz += dz / far * 50; P.vy = 30; P.ground = false; }
      }
      if (e.act >= 1) e.act = 0;
    }
    if (e.state === 'move') {
      e.ram = mix(e.ram, 0, Math.min(1, dt * 4));
      if (e.act > 0) stand(e, dt);
      else if (go(e, dt, P.x, P.z, e.T.speed) > .35) { batter(e, 4.6, .96, .9, .6, 80); e.stuck = .1; (e.thumpAt > G.time ? 0 : (e.thumpAt = G.time + .3, V.thump(far))); }
      if ((e.tick -= dt) < 0 && e.swing > .3) { e.tick = .45; V.stomp(far); if (far < 50) G.shake = Math.max(G.shake, .2 * (1 - far / 50)); }
      if (near && !e.act && e.wait2 < G.time) { e.act = .01; e.wait2 = G.time + 2.2; }
      else if (e.sees && far > 24 && far < 105 && e.wait < 0 && !P.dead) { e.state = 'windup'; e.clock = 1; e.lx = dx / far; e.lz = dz / far; V.growl(far); }
    } else if (e.state === 'windup') {
      stand(e, dt);
      e.ram = mix(e.ram, 1, Math.min(1, dt * 5)); e.lx = dx / far; e.lz = dz / far;
      G.marks.push({ line: [e.x, e.z, e.lx, e.lz, 75], y: Math.floor(e.y), c: [1, .15, .1], t: .04 });
      e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 5);
      if ((e.clock -= dt) < 0) { e.state = 'ram'; e.clock = 2.3; e.tick = 0; G.marks.push({ line: [e.x, e.z, e.lx, e.lz, 75], y: Math.floor(e.y), c: [1, .15, .1], t: 1.1 }); }
    } else if (e.state === 'ram') {
      const bx = e.x, bz = e.z;
      World.move(e, dt, e.lx, e.lz, 50, false);
      e.walk += Math.hypot(e.x - bx, e.z - bz) * e.T.pace; e.swing = 1.2; e.yaw = Math.atan2(e.lx, e.lz);
      if ((e.tick -= dt) < 0) { e.tick = .05; batter(e, 4.8, .96, 1, .9, 120); }
      if (Math.random() < dt * 30) Fx.burst([e.x, e.y + .5, e.z], 2, { c: [.45, .36, .25], speed: 12, up: 8, life: .6, size: .4, glow: 0 });
      if (far < 60) G.shake = Math.max(G.shake, .35 * (1 - far / 60));
      trample(e, e.half + 1.5, 42, 80, [e.lx, e.lz]);
      if (near) { hurt(42, e, 'ram'); P.vx += e.lx * 80; P.vz += e.lz * 80; P.vy = 34; P.ground = false; e.clock = 0; }
      if ((e.clock -= dt) < 0 || dx * e.lx + dz * e.lz < -8) { e.state = 'tired'; e.clock = 1.9; }
    } else {
      stand(e, dt);
      e.ram = mix(e.ram, 0, Math.min(1, dt * 3));
      if ((e.clock -= dt) < 0) { e.state = 'move'; e.wait = rand(4, 6.5); }
    }
  }
};

// ---- Getting hurt ----
// What each kind cannot stand. That kind of harm does WEAK_BY times the damage, and nothing more than that.
// how: 'pulse' the kinetic pulse, 'fire', 'acid', 'shock' electricity. Anything else (bullets, blasts, ice) has no name.
const WEAK = { skitter: 'pulse', spit: 'pulse', flyer: 'pulse', lancer: 'acid', raider: 'fire', drone: 'shock', turret: 'shock', mech: 'acid' }, WEAK_BY = 2;
const WEAK_WORDS = { pulse: 'the kinetic pulse', acid: 'acid', fire: 'fire', shock: 'electricity' }, WEAK_COL = { pulse: [.4, 1, 1], acid: [.6, 1, .2], fire: [1, .6, .15], shock: [1, .95, .4] };
// Takes health off an enemy. dir: the way the blow was going. at: where it landed, for weak spots. by: the monster that did it, if one did.
// Returns 2 for a weak spot, 3 for a kill, else 1.
function damage(e, amount, dir, at, how, by) {
  if (e.dead) return 0;
  if (e.idle) wake(e, true);
  // Hurt by another monster: it turns on that one, for less long if it is one of its own kind or side. Not if that one is only
  // hitting back (it has a grudge against this one already): a blow answered is not answered again. The marshal's own blows call it back.
  if (by && by !== e && !by.dead && by.T && by.foe !== e && GRUDGES.has(e.type)) { e.foe = by; e.foeT = by.type === e.type || (SIDE[by.type] && SIDE[by.type] === SIDE[e.type]) ? 3 : GRUDGE_LASTS; }
  else if (!by && e.foe && amount > 3) e.foeT = Math.min(e.foeT, 1);
  e.shown = 3.5; e.calm = 0; e.flash = 1;
  const sore = !!how && WEAK[e.type] === how;
  if (sore) { amount *= WEAK_BY; e.sore = 1.2; G.sawWeak(e.type, how); }     // a weakness doubles the harm, to a shield as to the body
  if (e.T.takes) { amount = e.T.takes(e, amount, how); if (!(amount > 0)) return 1; }      // a kind that another file added may say what reaches it
  if (e.plate > 0) {                                               // the mech's armour: acid, a blast or the pulse strips it; bullets mostly ring off it
    e.plate -= how === 'acid' || how === 'pulse' || how === 'blast' ? amount : how === 'shock' ? amount * .6 : amount * .2;
    if (e.plate <= 0) { e.plate = 0; Fx.burst(chest(e), 40, { c: [.82, .78, .67], speed: 30, up: 12, life: .9, size: .5, glow: 0 }); Sound.hit('metal', toPlayer(e)); G.say('Its armour is off', e.T.bare || 'Now the gun bites. Aim for the cockpit.', 4); }
    amount *= .2;
  }
  if (e.shield > 0 && how === 'shock') {                           // electricity shorts any shield out, and spends half of itself doing it
    e.shield = 0; e.calm = 0;
    Fx.burst(chest(e), 16, { c: BLUE, speed: 22, life: .4, size: .25 }); Sound.hit('glass', toPlayer(e));
    amount *= .5;
  }
  if (e.shield > 0) {
    e.shield -= amount; e.flashC = sore ? WEAK_COL[how] : BLUE;
    if (e.shield <= 0) { Fx.burst(chest(e), 16, { c: BLUE, speed: 22, life: .4, size: .25 }); Sound.hit('glass', toPlayer(e)); }
    return 1;
  }
  let k = e.T.armor, weak = false;
  if (at) {
    if (e.type === 'spitter' && at[1] > e.y + e.tall * .6) { k = 1.1; weak = true; }
    else if (e.T.head && at[1] > e.y + e.tall * .84) { k *= e.T.head; weak = true; }
  }
  if (e.type === 'brute' && e.state === 'tired') { k *= 1.7; weak = true; }
  e.hp -= amount * k; e.flashC = sore ? WEAK_COL[how] : weak ? [1, .85, .3] : WHITE;
  if (dir && !e.T.big && !e.T.fly) { const p = Math.min(14, amount * .8); e.vx += dir[0] * p; e.vz += dir[2] * p; }
  if (e.hp <= 0) { die(e, dir); return 3; }
  return weak ? 2 : 1;
}
function die(e, dir) {
  if (e.dead) return;
  e.dead = true;
  const T = e.T, c = chest(e), far = toPlayer(e), v = dir ? [dir[0] * .35, .12, dir[2] * .35] : [0, .15, 0];
  G.cmds.push({ k: 'gibs', x: c[0], y: c[1], z: c[2], n: T.bits, t: T.gore, v, wide: T.big ? .55 : .32, size: Math.max(1, T.half * .8) });
  Marks.died(e, c, dir);
  Fx.burst(c, T.big ? 60 : 18, { c: T.col, c2: T.gore === GORE ? [.6, .1, .3] : [1, .7, .2], speed: T.big ? 45 : 24, up: 10, life: .8, size: T.big ? .5 : .3, glow: T.gore === GORE ? 0 : 1 });
  if (T.onDie) T.onDie(e, c, far, v);                           // a kind that another file added says for itself what its death does
  else if (e.type === 'spitter') {
    G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 7, who: 2 }, { k: 'fill', x: c[0], y: c[1] + 3, z: c[2], r: 3.6, t: ACID }, { k: 'gibs', x: c[0], y: c[1], z: c[2], n: 40, t: DARK, wide: .6, size: 3 });
  } else if (e.type === 'brute') { G.cmds.push({ k: 'pulse', x: c[0], y: e.y + 1, z: c[2], r: 12, force: 1 }, { k: 'gibs', x: c[0], y: c[1], z: c[2], n: 36, t: STONE, wide: .45, size: 3 }); Sound.growl(far); G.shake = Math.max(G.shake, .6); }
  else if (e.type === 'drone') { G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 2.6, who: 2 }); }
  else if (e.type === 'turret') { G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 3.2, who: 2 }); }
  else if (e.type === 'mech') {
    G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 9, who: 2 }, { k: 'boom', x: c[0], y: e.y + 3, z: c[2], r: 6, who: 2 }, { k: 'gibs', x: c[0], y: c[1], z: c[2], n: 60, t: DARK, wide: .7, size: 3 }, { k: "gibs", x: c[0], y: c[1] + 4, z: c[2], n: 40, t: 25, wide: .6, size: 3 });
    Sound.growl(far); G.shake = Math.max(G.shake, 1); G.mechDown(e);
  }
  else if (e.type === 'skitter' || e.type === 'spit' || e.type === 'flyer') { Sound.screech(far); if (e.type !== 'skitter') { G.cmds.push({ k: 'pool', x: c[0], y: e.type === 'spit' ? e.y + 1 : c[1], z: c[2], air: e.type === 'flyer' }); Fx.burst(c, 14, { c: [.55, 1, .15], speed: 16, up: 8, life: .6, size: .35, glow: 1 }); } }     // what it carried spills: a pool of acid where it died, or under where it flew
  else if (e.kind === 'pyro') {                             // the tank on its back goes up, and what was in it burns where it falls
    G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 4.4, who: 2 }, { k: 'fill', x: c[0], y: c[1] + 2, z: c[2], r: 2.2, t: BURNOIL });
    Fx.light(c, 30, [2.4, 1.2, .4], .4); Sound.hit('flesh', far);
  }
  else if (e.type === 'lancer') { G.cmds.push({ k: 'gibs', x: c[0], y: c[1], z: c[2], n: 8, t: 12, v, wide: .25, size: 1 }); Sound.hit('flesh', far); }
  else Sound.hit('flesh', far);
  if (e.type === 'drone' && Math.random() < .2) G.drop('arc', e.x, e.y + 1, e.z);
  if (e.type === 'spitter') G.drop('melter', e.x + 6, e.y + 2, e.z);
  if (e.type === 'spit' && Math.random() < .15) G.drop('melter', e.x, e.y + 1, e.z);
  if (e.type === 'raider') { const r = Math.random(); if (r < .4) G.drop(G.dropOf[e.kind], e.x, e.y + 1, e.z); else if (r < .55) G.drop(r < .48 ? 'medkit' : 'ammo', e.x, e.y + 1, e.z); }
  { const charge = G.chargeOf(e); if (charge) G.dropCharge(charge, e.x - 2, e.y + 1, e.z + 1); }      // always a charge of what it used
  if (e.type === 'drone' || e.type === 'turret') G.spark(c[0], e.type === 'drone' ? c[1] : e.y + 1, c[2], 5);      // its wreck goes on sparking
  G.kills++; Sound.kill(e.far, e.top > 300);
}
// A blast went off: who is near enough to be hurt and thrown? who: 1 the player's, 2 an enemy's, 0 the map's own.
function blast(b) {
  const reach = b.r * 2.3 + 3;
  for (const e of G.enemies) {
    const c = chest(e), d = [c[0] - b.x, c[1] - b.y, c[2] - b.z], far = Math.hypot(...d);
    if (far > reach + e.half || e.dead) continue;
    const k = clamp(1 - (far - e.half) / reach, 0, 1);
    if (!e.T.big) { e.vx += d[0] / (far || 1) * 60 * k; e.vz += d[2] / (far || 1) * 60 * k; e.vy = Math.max(e.vy, 34 * k); e.ground = false; e.stun = Math.max(e.stun, .7 * k); }
    damage(e, b.r * 26 * k * (b.who >= 2 && e.T.big ? .5 : 1), unit(d), null, 'blast');      // a monster's blast: full harm to small ones, half to big ones
  }
}
// The kinetic pulse and anything else that throws them without a blast.
function shove(p, d, r, force, hurt, how, then) {
  let n = 0;
  for (const e of G.enemies) {
    const c = chest(e), v = [c[0] - p[0], c[1] - p[1], c[2] - p[2]], far = Math.hypot(...v) || 1;
    if (far > r + e.half || e.dead || (d && far > 5 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / far < .4)) continue;
    const k = (1 - far / (r + e.half + 4)) * force;
    n++;
    if (e.T.big) { e.stun = Math.max(e.stun, .5); if (e.state === 'ram' || e.state === 'windup') { e.state = 'tired'; e.clock = 2.4; } }
    else { e.vx += v[0] / far * 95 * k; e.vz += v[2] / far * 95 * k; e.vy = 30 + 30 * k; e.ground = false; e.stun = Math.max(e.stun, 1.3); e.leap = 0; if (e.state !== 'move') { e.state = 'move'; e.act = 0; e.wait = 1.5; } }
    damage(e, hurt * (e.T.big ? .6 : 1), unit(v), null, how);
    if (then && !e.dead) then(e);
  }
  return n;
}

// The player's burner: everything in a narrow cone is hurt and set alight.
function scorch(p, d, r, hurt) {
  for (const e of G.enemies) {
    const c = chest(e), v = [c[0] - p[0], c[1] - p[1], c[2] - p[2]], far = Math.hypot(...v) || 1;
    if (far > r + e.half || e.dead || (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / far < .93 - e.half / far * .5) continue;
    if (!World.sees(p, c)) continue;
    e.burn = 3; damage(e, hurt, null, null, 'fire');
  }
}
// The player's freezer: small things near the burst are frozen where they stand.
function freeze(p, r, hurt, by) {
  for (const e of G.enemies) {
    const c = chest(e);
    if (Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) > r + e.half || e.dead || e === by) continue;
    e.frozen = e.T.big ? 1 : 3; e.stun = Math.max(e.stun, e.T.big ? .8 : 3); e.vx = e.vz = 0;
    if (e.state !== 'move' && e.type !== 'brute') { e.state = 'move'; e.act = 0; e.wait = 2; }
    damage(e, hurt, null, null, undefined, by);
  }
}
// Electricity: whoever is struck is hurt, loses its shield and is held for a moment.
function shock(e, hurt, held = 1, by) {
  if (e.dead) return;
  if (!e.T.big) { e.stun = Math.max(e.stun, held); e.vx *= .3; e.vz *= .3; e.leap = 0; }
  else if (e.type === 'turret') e.stun = Math.max(e.stun, 3);     // a turret shorts out for a while
  damage(e, hurt, null, null, 'shock', by);
  if (!e.dead) { e.flash = 1; e.flashC = WEAK_COL.shock; }
}
// What it is standing in: fire, acid, lava.
function hazards(e, dt) {
  if (e.T.fly) return;
  let hurt = 0, acid = 0;
  for (const up of [.5, e.tall * .5]) {
    const m = World.mat(Math.floor(e.x), Math.floor(e.y + up), Math.floor(e.z));
    hurt += m === 13 ? 22 : m === 16 ? 34 : m === 10 ? 120 : m === 12 ? 8 : 0;
    if (m === 11 && e.type !== 'spitter') acid += 26;
  }
  if (hurt) damage(e, hurt * dt, null, null, 'fire');
  if (acid) damage(e, acid * dt, null, null, 'acid');
}

// ---- Before it has noticed the player ----
// It keeps to its post, wanders a little, and walks over to look at a noise. Seeing the player, or being hurt, wakes it and its group.
function wake(e, shout) {
  if (!e.idle) return;
  e.idle = false; e.hear = null; e.wakeIn = undefined; e.wait = Math.max(e.wait, rand(.3, .8));
  if (!shout) return;
  if (e.type === 'skitter') Sound.screech(e.far); else if (e.T.big) Sound.growl(e.far);
  for (const o of G.enemies) if (o !== e && o.idle && o.wakeIn === undefined && o.post.group === e.post.group && Math.hypot(o.x - e.x, o.z - e.z) < 90) o.wakeIn = rand(.3, 1.6);
}
function idle(e, dt, P, far) {
  const T = e.T, post = e.post;
  const quiet = P.crouch ? .55 : 1;                      // a crouching player is seen from little more than half as far
  if ((e.sees && far < (T.fly ? 95 : 80) * quiet && !P.dead) || far < 13 * quiet) { wake(e, true); return; }
  if (T.fly) {                                           // a wasp hangs over its post, drifting round it
    const a = e.t * .35 + e.seed, tx = (e.hear ? e.hear.x : post.x) + Math.cos(a) * 7, tz = (e.hear ? e.hear.z : post.z) + Math.sin(a) * 7, ty = World.floorAt(tx, tz, post.from || MAPH - 4, 4) + 13 + Math.sin(e.t * 1.3) * 1.5;
    const k = Math.min(1, dt * (e.hear ? 1.2 : 2));
    e.x += (tx - e.x) * k; e.z += (tz - e.z) * k; e.y += (Math.min(post.top || MAPH - 8, ty) - e.y) * Math.min(1, dt * 2); e.yaw = turnTo(e.yaw, a + Math.PI / 2, dt * 3);
    if (e.hear && (e.hear.t -= dt) < -4) e.hear = null;
    return;
  }
  if (e.hear && !post.hold) {                            // gone to look
    const h = e.hear, d = Math.hypot(h.x - e.x, h.z - e.z);
    h.t -= dt;
    if (d > 8 && h.t > 0) go(e, dt, h.x, h.z, T.speed * .6, null); else { stand(e, dt); e.yaw += Math.sin(e.t * 2 + e.seed) * dt * 1.5; if (h.t > 0) h.t = 0; }
    if (h.t < -4) { e.hear = null; e.tx = post.x; e.tz = post.z; e.ptime = 6; }
    return;
  }
  if (post.hold) { stand(e, dt); e.yaw += Math.sin(e.t * .5 + e.seed) * dt * .7; return; }
  if ((e.ptime -= dt) < 0) { e.ptime = rand(3, 9); const a = rand(6.283), r = rand(2, T.big ? 14 : 9); e.tx = post.x + Math.cos(a) * r; e.tz = post.z + Math.sin(a) * r; }
  if (Math.hypot(e.tx - e.x, e.tz - e.z) > 2.5) { if (go(e, dt, e.tx, e.tz, T.speed * .35, null) > 1) e.ptime = 0; } else stand(e, dt);
}
// A force field stands between it and the marshal, and no way round is known. It does not push at the field: it goes back to its
// post, or well clear of the field if its post is on the far side, and waits there until the way is open.
// at: the x of the field (a mission says so: see fenced).
function waitBehind(e, dt, P, far, at) {
  if (e.fence !== at) {
    const side = e.x < at ? -1 : 1, post = e.post || { x: e.x, z: e.z }, clear = at + side * 18;
    e.fence = at; e.state = 'move'; e.den = { ...post, hold: false, x: (post.x - at) * side > 18 ? post.x : clear };
    e.tx = e.den.x; e.tz = e.den.z; e.ptime = rand(5, 9); e.hear = null; e.aim = 0;
  }
  const post = e.post;
  e.post = e.den;
  try { idle(e, dt, P, 999); } finally { e.post = post; }
}
// A noise at x, z: whoever is idle within r comes to look.
function noise(x, z, r) {
  for (const e of G.enemies) if (e.idle && !e.hear && Math.hypot(e.x - x, e.z - z) < r) e.hear = { x: x + rand(-4, 4), z: z + rand(-4, 4), t: 10 };
}

function update(dt) {
  const P = G.player, list = G.enemies;
  for (let i = 0; i < list.length; i++) {                // they keep out of each other
    const a = list[i];
    a.px *= .5; a.pz *= .5;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j], dx = b.x - a.x, dz = b.z - a.z, room = (a.half + b.half) * 1.15, far = Math.hypot(dx, dz);
      if (far > room || far < .01 || Math.abs(a.y - b.y) > Math.max(a.tall, b.tall)) continue;
      const k = (1 - far / room) * .9;
      if (!a.T.big || b.T.big) { a.px -= dx / far * k; a.pz -= dz / far * k; }
      if (!b.T.big || a.T.big) { b.px += dx / far * k; b.pz += dz / far * k; }
    }
  }
  for (const e of list) {
    if (e.dead) continue;
    e.t += dt; e.wait -= dt; e.shown -= dt; e.flash = Math.max(0, e.flash - dt * 6);
    e.sore = Math.max(0, (e.sore || 0) - dt);
    if (e.oiled > 0) { e.oiled -= dt; if (e.burn > 0) { e.burn = Math.max(e.burn, 5); e.oiled = 0; } }      // covered in oil, it burns longer
    if (e.burn > 0) { e.burn -= dt; damage(e, 16 * dt, null, null, 'fire'); if (e.dead) continue; if (Math.random() < dt * 14) Fx.burst(chest(e), 1, { c: [1, .6, .15], speed: 6, up: 10, life: .5, size: .35, g: -20 }); }
    if (e.frozen > 0) { e.frozen -= dt; e.flash = .75; e.flashC = [.65, .88, 1]; }
    if (e.topShield && e.shield < e.topShield && (e.calm += dt) > 5) e.shield = Math.min(e.topShield, Math.max(0, e.shield) + dt * 12);
    const dx = P.x - e.x, dz = P.z - e.z, far = e.far = Math.hypot(dx, dz) || .01;
    if (e.foe && (e.foe.dead || (e.foeT -= dt) < 0 || !list.includes(e.foe))) e.foe = null;
    if ((e.look -= dt) < 0) {
      e.look = .22 + rand(.12);
      if (!e.foe && !e.idle && SIDE[e.type]) {              // the other side, nearer than the marshal and in sight
        let near = Math.min(far, 44), who = null;
        for (const q of list) { if (q.dead || q.idle || !SIDE[q.type] || SIDE[q.type] === SIDE[e.type]) continue; const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < near && World.sees(eye(e), chest(q))) { near = d; who = q; } }
        if (who) { e.foe = who; e.foeT = 4; }
      }
      e.sees = World.sees(eye(e), chest(e.foe || P));
      e.lit = World.ray(chest(e), G.sun, 70) ? .25 : 1;
      hazards(e, .28);
      if (e.dead) continue;
    }
    if (e.y < .9 || e.x < 2 || e.z < 2 || e.x > MAPW - 3 || e.z > MAPD - 3) { e.x = clamp(e.x, 4, MAPW - 5); e.z = clamp(e.z, 4, MAPD - 5); e.y = World.floorAt(e.x, e.z, e.post && e.post.from || MAPH - 4, e.tall); }
    if (e.stun > 0) {
      e.stun -= dt;
      if (e.T.fly) { e.vy -= 60 * dt; const y = e.y + e.vy * dt; if (!World.touches(e, e.x + e.vx * dt, y, e.z + e.vz * dt)) { e.x += e.vx * dt; e.y = y; e.z += e.vz * dt; } else e.stun = 0; }
      else World.move(e, dt, e.vx / 70, e.vz / 70, 60, false);
      continue;
    }
    if (e.idle) {
      if (e.wakeIn !== undefined && (e.wakeIn -= dt) < 0) wake(e, false);
      else { if (far < 260) idle(e, dt, P, far); continue; }
    }
    if (!e.foe && !e.T.fixed && G.mission && G.mission.fenced) {
      const at = G.mission.fenced(e, P);
      if (at) { waitBehind(e, dt, P, far, at); continue; }
      e.fence = 0;
    }
    if (e.foe && GRUDGES.has(e.type)) {                     // it is fighting another monster: that one stands in for the marshal
      const f = e.foe, fx = f.x - e.x, fz = f.z - e.z;
      victim = f;
      try { BRAINS[e.type](e, dt, f, fx, fz, Math.hypot(fx, fz) || .01); } finally { victim = null; }
    } else BRAINS[e.type](e, dt, P, dx, dz, far);
    // Nobody stands inside anybody: small ones are kept off the player, big ones push the player aside.
    const room = (e.half + P.half) * .9, ax = e.x - P.x, az = e.z - P.z, af = Math.hypot(ax, az);
    if (!e.T.fly && !P.dead && af < room && af > .01 && e.y < P.y + P.tall && P.y < e.y + e.tall) {
      if (e.T.big) { const nx = e.x - ax / af * room, nz = e.z - az / af * room; if (!World.touches(P, nx, P.y, nz)) { P.x = nx; P.z = nz; } }
      else { const nx = P.x + ax / af * room, nz = P.z + az / af * room; if (!World.touches(e, nx, e.y, nz)) { e.x = nx; e.z = nz; } }
    }
  }
  for (let k = list.length - 1; k >= 0; k--) if (list[k].dead) list.splice(k, 1);
}

return { TYPES, BRAINS, go, stand, skirmish, batter, front, WEAK, WEAK_WORDS, spawn, update, damage, die, blast, shove, scorch, freeze, shock, chest, eye, noise, wake, trample, beamOthers, GRUDGES, SIDE };
})();
