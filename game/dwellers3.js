// Level three's own creatures, its one machine and its one officer: the burrower, the Dredge, the sunback, the bonekite and the raiders' quartermaster. This file adds their kinds to
// Enemies and their models to Models; it loads after both and before game.js, as mechs.js does.
// The burrower lives in loose sand and swims just under its surface: all that shows is a ridge of plates and the sand it
// throws up. Bullets do nothing to it down there. It makes for whoever walks on its sand, comes up under them with a bite,
// and then lies in the open for a few seconds before it can dig in again: that is the time to hit it. A blast or the kinetic
// pulse throws it out of the sand at once. It cannot follow onto rock: there it can only drag itself along.
(() => {
const { TYPES, BRAINS, WEAK, go, stand } = Enemies, C = Models.C;
const game = () => GAME.G;                                    // game.js fills this in after this file has loaded
const SAND = 4, SANDY = [.86, .68, .36];
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return a + Math.max(-k, Math.min(k, d)); };
const inSand = e => { const x = Math.floor(e.x), y = Math.floor(e.y), z = Math.floor(e.z); return World.mat(x, y - 1, z) === SAND || World.mat(x, y - 2, z) === SAND || World.mat(x, y, z) === SAND; };
const spray = (e, n, speed) => Fx.burst([e.x, e.y + .4, e.z], n, { c: SANDY, speed, up: speed * .8, life: .6, size: .3, glow: 0 });

TYPES.burrower = {
  name: 'Burrower', hp: 70, shield: 0, armor: 1, speed: 25, half: 1.8, tall: 3.4, step: 3, jump: 0, pace: 1.2, blob: 2.6, gore: 28, bits: 16, eye: 2.4, col: [.7, .5, .25],
  // Under the sand nothing reaches it but a blast or the pulse, and those throw it out into the open.
  takes(e, amount, how) {
    if (e.state === 'up' || e.state === 'rise' || !inSand(e)) return amount;
    if (how !== 'blast' && how !== 'pulse') { spray(e, 3, 10); return 0; }
    e.state = 'up'; e.clock = 4; e.stun = Math.max(e.stun, .7); e.vy = 26; spray(e, 24, 26);
    return amount;
  }
};
WEAK.burrower = 'pulse';
BRAINS.burrower = (e, dt, P, dx, dz, far) => {
  const T = e.T, dy = P.y - e.y, reach = e.half + P.half + 2.6, sand = inSand(e), G = game();
  e.bite -= dt;
  if (e.act > 0) { e.act += dt * 4; if (e.act >= 1) e.act = 0; }
  if (e.state === 'rise') {                                  // the sand boils for a moment where it is about to come up
    stand(e, dt);
    e.sink = Math.max(.35, (e.sink === undefined ? 1 : e.sink) - dt * .6);
    if (Math.random() < dt * 30) spray(e, 2, 16);
    if ((e.clock -= dt) <= 0) {
      e.state = 'up'; e.clock = 3.4; e.act = .01; e.yaw = Math.atan2(dx, dz);
      spray(e, 26, 28); Sound.thump(far);
      G.cmds.push({ k: 'gibs', x: e.x, y: e.y + 1, z: e.z, n: 10, t: SAND, v: [0, .4, 0], wide: .8, size: 1 });
      if (far < reach + 2 && Math.abs(dy) < 6 && !P.dead) { G.hurt(18, e, 'bite'); P.vy = Math.max(P.vy, 22); G.shake = Math.max(G.shake, .4); }
    }
  } else if (e.state === 'up') {                             // out in the open: slow, and it can be hurt
    e.sink = Math.max(0, (e.sink || 0) - dt * 5);
    e.clock -= dt;
    if (far < reach && Math.abs(dy) < 6 && !P.dead) {
      stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 6);
      if (e.bite <= 0) { e.bite = 1.5; e.act = .01; G.hurt(8, e, 'bite'); Sound.thump(far); }
    } else go(e, dt, P.x, P.z, T.speed * (sand ? .45 : .32));
    if (e.clock <= 0 && sand) { e.state = 'move'; spray(e, 14, 18); Sound.thump(far + 20); }      // back under, where there is sand to go under
  } else {                                                   // under the sand
    e.sink = Math.min(1, (e.sink === undefined ? 1 : e.sink) + dt * 3);
    if (!sand) { e.state = 'up'; e.clock = 1.2; return; }    // it has run out of sand
    if (far < 4.2 && Math.abs(dy) < 5 && !P.dead) { e.state = 'rise'; e.clock = .65; Sound.growl(far + 30); return; }
    go(e, dt, P.x, P.z, T.speed);
    if ((e.tick -= dt) < 0) { e.tick = .09; spray(e, 2, 9); }
  }
};

// A low wedge of plates with a ridge down its back, two digging claws, and jaws in front.
const claw = s => ({ at: [3 * s, 2, 4], fill: Models.side(s, set => { set.box(0, 0, -1, 2, 1, 1, C.rust); set.box(2, -1, 0, 3, 0, 3, C.bone); set.box(3, -2, 2, 3, -1, 4, C.bone); }) });
Models.MODELS.burrower = Models.build(.5, [
  { at: [0, 3, 0], fill: set => {
    set.ball(0, 0, -1, 3, 2.2, 6.5, (x, y, z) => (z + 20) % 3 === 0 ? C.rust2 : C.rust);
    for (let z = -6; z <= 4; z += 2) { set(0, 3, z, C.plate); set(0, 4, z, C.plate); }      // the ridge that shows above the sand
    set.box(-1, 2, -5, 1, 2, 3, C.plate);
  } },
  { at: [0, 3, 6], fill: set => { set.box(-2, -1, 0, 2, 1, 2, C.rust2); set.box(-2, -1, 3, -2, -1, 4, C.bone); set.box(2, -1, 3, 2, -1, 4, C.bone); set(-1, 1, 2, C.eye, 1); set(1, 1, 2, C.eye, 1); set.box(-1, -2, 1, 1, -2, 2, C.gum); } },
  claw(1), claw(-1)
]);
Models.RIGS.burrower = a => {
  const down = -(a.sink === undefined ? 1 : a.sink) * 3.1, s = Math.sin(a.walk) * a.swing * .9, bite = Math.sin((a.act || 0) * Math.PI), lift = a.state === 'rise' ? .5 : 0;
  return [[-lift * .4, 0, 0, 0, down, 0], [bite * .6 - lift * .4, 0, 0, 0, down, bite], [s, 0, 0, 0, down, 0], [-s, 0, 0, 0, down, 0]];
};

// ---- The Dredge ----
// The raiders' sand miner, set to keep the silo. Its plate turns bullets and shrugs at blasts. It breathes through two intakes
// on its back: under falling sand they choke, and for a few seconds it stands coughing with its plates open. The level says
// when (e.choke): this file only knows what a choking Dredge does.
TYPES.dredge = {
  theme: 'boss',                                               // the level's boss music plays while it is up
  name: 'The Dredge', hp: 1400, shield: 0, armor: 1, speed: 14, half: 4, tall: 14, step: 4, jump: 0, pace: .3, blob: 5.6, gore: 23, bits: 90, eye: 10, col: [.9, .55, .15], big: true, head: 1.3,
  takes(e, amount, how) {
    if (e.choke > 0) return amount;
    if ((e.ring = (e.ring || 0) - 1) < 0) { e.ring = 5; Sound.hit('metal', e.far || 30); }
    return amount * (how === 'blast' || how === 'pulse' ? .3 : .1);
  },
  onDie(e) { if (game().dredgeDown) game().dredgeDown(e); }
};
// Besides the brute's ram and slam it has three things of its own. A slam, or the end of a ram, sends a ring out along the floor:
// it has to be jumped. From the middle distance it opens its intakes and drags the player to it, unless something solid stands
// between them. From farther off it throws three shells, which fall where the marks are.
function shell(e, P) {
  const G = game(), t = 1.5, from = [e.x, e.y + 16, e.z], to = [P.x + P.vx * .5 + rand(-6, 6), P.y, P.z + P.vz * .5 + rand(-6, 6)];
  G.shots.push({ kind: 'bomb', foe: true, x: from[0], y: from[1], z: from[2], vx: (to[0] - from[0]) / t, vy: (to[1] - from[1] + 60 * t * t) / t, vz: (to[2] - from[2]) / t, g: 120, life: 4, r: .7, from: e });
  G.marks.push({ p: to, r: 5, c: [1, .2, .1], t }); Sound.thump(e.far); Fx.burst(from, 12, { c: SANDY, speed: 16, up: 20, life: .6, size: .35, glow: 0 });
}
BRAINS.dredge = (e, dt, P, dx, dz, far) => {
  const G = game(), dy = P.y - e.y;
  if (e.wave) {                                              // the ring going out along the floor
    const w = e.wave; w.r += 40 * dt;
    for (let k = 0; k < 32; k++) { const a = k * .19635 + w.r * .03; Fx.cube([w.x + Math.cos(a) * w.r, w.y + .5, w.z + Math.sin(a) * w.r], .55, [1, .55, .15], 1.8); }
    if (!w.hit && Math.abs(Math.hypot(P.x - w.x, P.z - w.z) - w.r) < 2.2 && P.ground && Math.abs(P.y - w.y) < 5 && !P.dead) { w.hit = true; G.hurt(20, e, 'slam'); P.vy = 26; P.ground = false; }
    for (const q of G.enemies) {                             // the ring throws the raiders it passes under, too
      if (q === e || q.dead || q.T.big || q.T.fly || !q.ground || q.ringAt === w || Math.abs(Math.hypot(q.x - w.x, q.z - w.z) - w.r) > 2.2 || Math.abs(q.y - w.y) > 5) continue;
      q.ringAt = w; q.vy = 26; q.ground = false; q.stun = Math.max(q.stun, .6); Enemies.damage(q, 20, null, null, undefined, e);
    }
    if (w.r > 46) e.wave = null;
  }
  if (e.choke > 0) {
    e.pull = 0; e.lob = 0;
    e.choke -= dt; stand(e, dt); e.act = 0; e.state = 'move';
    e.yaw += Math.sin(e.t * 9) * dt * 1.2;
    if (Math.random() < dt * 14) Fx.burst([e.x + rand(-2, 2), e.y + 13, e.z + rand(-2, 2)], 3, { c: SANDY, speed: 12, up: 14, life: .7, size: .35, glow: 0 });
    return;
  }
  if (e.pull > 0) {                                          // its intakes are open: everything loose comes to it
    e.pull -= dt; stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 4); e.ram = Math.min(1, (e.ram || 0) + dt * 3);
    if (e.sees && far < 75 && !P.dead) {
      const k = PULL * dt; P.vx -= dx / far * k; P.vz -= dz / far * k;
      if (Math.random() < dt * 40) { const a = rand(0, 6.28), r = rand(4, 14); Fx.burst([P.x + Math.cos(a) * r, P.y + rand(0, 6), P.z + Math.sin(a) * r], 1, { c: SANDY, speed: 44, dir: [-dx / far, .05, -dz / far], wide: .15, life: .5, size: .3, glow: 0, g: 0 }); }
    }
    if (Math.random() < dt * 30) Fx.burst([e.x + Math.sin(e.yaw) * (8 + rand(0, 20)), e.y + rand(2, 9), e.z + Math.cos(e.yaw) * (8 + rand(0, 20))], 1, { c: SANDY, speed: 6, life: .4, size: .3, glow: 0 });
    if ((e.hum = (e.hum || 0) - dt) < 0) { e.hum = .5; Sound.charge(far + 10); }
    if (e.pull <= 0) { e.next3 = rand(5, 8); if (far < 17 && Math.abs(dy) < 10) { e.act = .01; e.wait2 = G.time + 2.2; } }
    return;
  }
  if (e.lob > 0) {                                           // three shells, one after another
    stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 4); e.ram = Math.min(1, (e.ram || 0) + dt * 3);
    if ((e.tick -= dt) < 0) { e.tick = .5; e.lob--; shell(e, P); if (e.lob <= 0) e.next3 = rand(4, 7); }
    return;
  }
  if (e.state === 'move' && !(e.act > 0) && (e.next3 = (e.next3 === undefined ? 4 : e.next3) - dt) < 0 && e.sees && !P.dead && Math.abs(dy) < 30) {
    if (far > 9 && far < 55 && (e.turn3 = !e.turn3)) { e.pull = 2.6; Sound.growl(far); }
    else if (far > 18) { e.lob = 3; e.tick = .4; Sound.growl(far); }
    else e.next3 = 1.5;
  }
  const was = e.state, act = e.act;
  BRAINS.brute(e, dt, P, dx, dz, far);
  // Nothing but bedrock stops it: what the brute cannot break (a freight container, a generator) it tears through.
  if (e.state === 'move' && e.stuck > .3) {
    const p = Enemies.front(e, e.half + 3, 5);
    G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r: 6.5, d: [Math.sin(e.yaw), .3, Math.cos(e.yaw)], force: .8, chance: 1, only: 1, push: 120 });
    e.stuck = .1; Sound.hit('metal', far);
  }
  if ((was === 'ram' && e.state === 'tired') || (act > 0 && act < .5 && e.act >= .5)) e.wave = { x: e.x, y: e.y, z: e.z, r: 5, hit: false };
};
const PULL = 300;                                            // how hard its intakes drag
Models.MODELS.dredge = Models.build(1, [
  { at: [0, 0, 0], fill: set => {
    for (const x of [-4, 3]) set.box(x, 0, -5, x + 1, 2, 4, (a, y, z) => (z + 20) % 2 === 0 ? C.dark : C.steel);       // tracks
    set.box(-3, 2, -5, 3, 9, 3, (x, y, z) => y === 5 ? C.orange : (x + z + 20) % 5 === 0 ? C.rust : C.steel2);           // the hull
    set.box(-2, 10, -4, 2, 10, 1, C.steel);
    for (const x of [-2, 1]) { set.box(x, 10, -4, x + 1, 13, -3, C.dark); set.box(x, 13, -4, x + 1, 13, -3, C.rust); }    // the intakes
    set.box(-2, 7, 4, 2, 8, 4, C.eye, 1);                                                                                 // its eye: a lit slit
    set.box(-3, 3, 4, 3, 5, 4, C.dark);
  } },
  { at: [0, 6, 4], fill: set => {                                                                                         // the scoop, on two arms
    for (const x of [-4, 4]) set.box(x, -1, 0, x, 0, 6, C.rust2);
    set.box(-4, -4, 6, 4, 0, 7, (x, y, z) => y === -4 ? C.plate : C.rust); set.box(-4, -4, 4, 4, -4, 6, C.plate);
  } }
]);
Models.RIGS.dredge = a => {
  const slam = Math.sin((a.act || 0) * Math.PI), bob = Math.abs(Math.sin(a.walk * 2)) * .25 * a.swing, cough = a.choke > 0 ? Math.sin(a.t * 20) * .12 : 0;
  return [[cough, 0, cough, 0, bob, 0], [-.5 + slam * 1.2 - (a.ram || 0) * .4 + (a.choke > 0 ? .7 : 0), 0, 0, 0, bob, 0]];
};

// ---- The sunback ----
// A big lizard of the dunes that lies in the sun and soaks it up. It is on nobody's side: it goes for the warmest thing it can
// see. A raider with a flame thrower is warmer than anyone; a marshal whose suit has been out in the sun is warmer than a
// raider standing in the shade; a marshal who has kept cool is hardly there at all. The level says how warm the player is.
TYPES.sunback = { name: 'Sunback', hp: 170, shield: 0, armor: 1, speed: 30, half: 2.3, tall: 4.6, step: 3, jump: 40, pace: .9, blob: 3.4, gore: 28, bits: 30, eye: 3.4, col: [.9, .45, .1] };
BRAINS.sunback = (e, dt, P, dx, dz, far) => {
  const G = game(), T = e.T;
  e.bite -= dt;
  if (e.act > 0) { e.act += dt * 3.5; if (e.act >= 1) e.act = 0; }
  if ((e.sniff = (e.sniff || 0) - dt) < 0) {                  // now and then it looks round for something warmer
    e.sniff = .7;
    let best = null, most = .3;
    const mine = (G.mission && G.mission.warmth ? G.mission.warmth() : .6) - far / 160;
    if (!P.dead && far < 90 && mine > most) { best = P; most = mine; }
    for (const o of G.enemies) {
      if (o === e || o.dead || o.type !== 'raider') continue;
      const d = Math.hypot(o.x - e.x, o.z - e.z), warm = (o.kind === 'pyro' ? 1.3 : .6) - d / 160;
      if (d < 80 && Math.abs(o.y - e.y) < 14 && warm > most) { best = o; most = warm; }
    }
    e.prey = best;
  }
  const t = e.prey;
  if (!t || t.dead) { stand(e, dt); e.yaw += Math.sin(e.t * .7 + e.seed) * dt * .5; return; }      // nothing warm about: it basks
  const tx = t.x - e.x, tz = t.z - e.z, tf = Math.hypot(tx, tz) || 1;
  if (tf < e.half + t.half + 2.4 && Math.abs(t.y - e.y) < 7) {
    stand(e, dt); e.yaw = turnTo(e.yaw, Math.atan2(tx, tz), dt * 7);
    if (e.bite <= 0) {
      e.bite = 1; e.act = .01; Sound.thump(far);
      if (t === P) G.hurt(14, e, 'bite'); else { if (t.idle) Enemies.wake(t, true); Enemies.damage(t, 45, [tx / tf, .2, tz / tf], null, 'bite'); }
    }
  } else if (t === P) go(e, dt, t.x, t.z, T.speed); else go(e, dt, t.x, t.z, T.speed, null);      // the known way leads to the player: to anything else it goes straight
};
const paw = (s, z) => ({ at: [3 * s, 3, z], fill: Models.side(s, set => { set.box(0, 0, -1, 2, 1, 0, C.rust); set.box(2, -3, -1, 3, 0, 0, C.rust2); set.box(3, -3, 0, 3, -3, 1, C.bone); }) });
Models.MODELS.sunback = Models.build(.6, [
  { at: [0, 4, 0], fill: set => {
    set.ball(0, 0, -1, 3, 2.4, 7, (x, y, z) => y > 1 ? C.orange : (z + 20) % 3 === 0 ? C.rust2 : C.rust);
    for (let z = -6; z <= 4; z += 2) set.box(0, 3, z, 0, 5 - Math.abs(z + 1) * .4, z, C.yellow, 1);       // the sail down its back, lit by what it has soaked up
    set.box(-1, -1, -13, 1, 0, -8, C.rust2); set.box(0, -1, -16, 0, -1, -14, C.rust2);                      // the tail
  } },
  { at: [0, 4, 6], fill: set => { set.box(-2, -1, 0, 2, 1, 4, C.rust); set.box(-1, -2, 1, 1, -2, 5, C.gum); set.box(-1, 2, 0, 1, 2, 2, C.orange); set(-2, 1, 3, C.eye, 1); set(2, 1, 3, C.eye, 1); for (const x of [-2, 2]) set(x, -2, 5, C.bone); } },
  paw(1, 4), paw(-1, 4), paw(1, -5), paw(-1, -5)
]);
Models.RIGS.sunback = a => {
  const s = Math.sin(a.walk) * a.swing * .8, bob = Math.abs(Math.sin(a.walk * 2)) * .3 * a.swing, bite = Math.sin((a.act || 0) * Math.PI);
  return [[0, Math.sin(a.walk) * a.swing * .12, 0, 0, bob, 0], [bite * .5 - .05, 0, 0, 0, bob, bite * 1.4], [s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [s, 0, 0, 0, bob, 0]];
};

// ---- The bonekite ----
// A glider of the dunes, bleached to the colour of bone by the sun it lives in. It wheels over whoever is out on the sand, hangs
// for a moment with a screech, and stoops in a straight line. Whoever steps aside it misses, and if it meets the sand or a wall
// on the way it lies stunned where it fell. It does not go under the ground: with nobody on the dunes it wheels over its own place.
TYPES.kite = { name: 'Bonekite', hp: 38, shield: 0, armor: 1, speed: 36, half: 2, tall: 2.4, step: 3, jump: 0, pace: 0, blob: 2.2, gore: 28, bits: 12, eye: 1, col: [.92, .9, .8], fly: true };
WEAK.kite = 'fire';
const STOOP = 84;
// Flies toward a place. True if something solid is in the way.
function flyTo(e, dt, want, speed, quick) {
  const v = [want[0] - e.x, want[1] - e.y, want[2] - e.z], l = Math.hypot(...v) || 1, s = Math.min(speed, l * 2), k = Math.min(1, dt * quick);
  e.vx += (v[0] / l * s - e.vx) * k; e.vy += (v[1] / l * s - e.vy) * k; e.vz += (v[2] / l * s - e.vz) * k;
  const nx = clamp(e.x + e.vx * dt, 3, MAPW - 4), ny = clamp(e.y + e.vy * dt, 3, MAPH - 6), nz = clamp(e.z + e.vz * dt, 3, MAPD - 4);
  if (World.touches(e, nx, ny, nz)) return true;
  e.x = nx; e.y = ny; e.z = nz; return false;
}
BRAINS.kite = (e, dt, P, dx, dz, far) => {
  const G = game(), home = e.post || (e.post = { x: e.x, z: e.z }), out = P.y >= BASE3.sand - 3 && !P.dead, aim = [P.x, P.y + P.tall * .6, P.z];
  if (e.state === 'down') {                                  // on the sand, winded
    e.vy -= 70 * dt; e.vx *= .9; e.vz *= .9;
    if (!World.touches(e, e.x, e.y + e.vy * dt, e.z)) e.y += e.vy * dt; else e.vy = 0;
    if ((e.clock -= dt) < 0) { e.state = 'move'; e.wait = rand(2, 3.5); e.vy = 20; }
    return;
  }
  if (e.state === 'stoop') {
    const hit = flyTo(e, dt, [e.x + e.lx * 40, e.y + e.ly * 40, e.z + e.lz * 40], STOOP, 9), to = [aim[0] - e.x, aim[1] - e.y, aim[2] - e.z], d = Math.hypot(...to);
    e.yaw = Math.atan2(e.lx, e.lz);
    if (!e.struck && d < 4.4 && !P.dead) { e.struck = true; G.hurt(12, e, 'bite'); P.vx += e.lx * 45; P.vz += e.lz * 45; Sound.thump(0); G.shake = Math.max(G.shake, .3); }
    if (hit) {                                               // it has flown into something
      e.state = 'down'; e.clock = 1.8; e.vx = e.vy = e.vz = 0; Sound.thump(far);
      Fx.burst([e.x, e.y, e.z], 14, { c: SANDY, speed: 16, up: 12, life: .6, size: .3, glow: 0 });
    } else if ((e.clock -= dt) < 0 || to[0] * e.lx + to[1] * e.ly + to[2] * e.lz < -7) { e.state = 'move'; e.wait = rand(2.5, 4.5); }
    return;
  }
  if (e.state === 'windup') {                                // it hangs, and looks down its beak
    flyTo(e, dt, [e.x, e.y + .5, e.z], 3, 6); e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 8);
    if ((e.clock -= dt) < 0) {
      const to = [aim[0] + P.vx * .3 - e.x, aim[1] - e.y, aim[2] + P.vz * .3 - e.z], l = Math.hypot(...to) || 1;
      e.lx = to[0] / l; e.ly = to[1] / l; e.lz = to[2] / l; e.state = 'stoop'; e.clock = l / STOOP + .45; e.struck = false;
    }
    return;
  }
  e.orbit += dt * .55 * e.side;
  const c = out ? P : home, wide = out ? 24 : 10, ground = World.floorAt(e.x, e.z, MAPH - 4, 2);
  const want = [c.x + Math.cos(e.orbit) * wide, clamp(Math.max(out ? P.y + 13 : 0, ground + 11) + Math.sin(e.t * 1.3) * 2, BASE3.sand + 8, MAPH - 7), c.z + Math.sin(e.orbit) * wide];
  if (flyTo(e, dt, want, e.T.speed, 2.5)) { e.side = -e.side; e.vx = -e.vx; e.vz = -e.vz; if (!World.touches(e, e.x, e.y + 20 * dt, e.z)) e.y += 20 * dt; }
  e.swing = clamp(Math.hypot(e.vx, e.vz) / e.T.speed, 0, 1);
  e.yaw = turnTo(e.yaw, Math.atan2(e.vx, e.vz), dt * 4);
  if (out && e.sees && e.wait < 0 && far < 55 && G.time > (G.stoopAt || 0)) { e.state = 'windup'; e.clock = .75; G.stoopAt = G.time + 1.6; Sound.screech(far); }      // they take turns
};
// ---- The quartermaster ----
// The raiders' quartermaster under the sand (the type is called warden here; level two's overseer is another thing altogether). He keeps the key to
// the strongroom on his belt. Half as tall again as his raiders, shielded, with a heavy rifle he fires in long bursts; and
// whoever goes to ground where he cannot see them gets a pair of bombs thrown onto the spot.
TYPES.warden = {
  name: 'The Quartermaster', hp: 420, shield: 180, armor: 1, speed: 16, half: 2.2, tall: 13.5, step: 3, jump: 42, pace: .5, blob: 3.2, gore: 23, bits: 40, eye: 11.5, col: [.9, .7, .2], head: 1.5,
  onDie(e) { if (game().wardenDown) game().wardenDown(e); }
};
WEAK.warden = 'fire';
BRAINS.warden = (e, dt, P, dx, dz, far) => {
  const G = game(), had = e.burst > 0;
  e.kind = 'slinger'; BRAINS.raider(e, dt, P, dx, dz, far); e.kind = 'warden';
  if (!had && e.burst > 0) { e.burst = 1.2; e.wait = rand(1.6, 2.4); }                    // a long burst
  // Bombs: two at a time, onto where the player stands, whether he can see them there or not. The throw is flat (the rooms are
  // low), and the spot is marked a moment before he lets go.
  if ((e.lobIn = (e.lobIn === undefined ? 3 : e.lobIn) - dt) < 0 && far < 110 && far > 12 && Math.abs(P.y - e.y) < 22 && !P.dead) {
    e.lobIn = e.sees ? rand(6, 8) : rand(3.5, 4.5); e.lobs = [];
    for (let k = 0; k < 2; k++) {
      const T = clamp(far / 90, .5, .8), wind = .55 + k * .4, to = [P.x + P.vx * .4 + (k ? rand(-7, 7) : 0), P.y, P.z + P.vz * .4 + (k ? rand(-7, 7) : 0)];
      e.lobs.push({ t: wind, T, to }); G.marks.push({ p: to, r: 5, c: [1, .2, .1], t: wind + T + .1 });
    }
  }
  if (e.lobs) for (let k = e.lobs.length - 1; k >= 0; k--) {
    const l = e.lobs[k];
    if ((l.t -= dt) > 0) continue;
    e.lobs.splice(k, 1);
    const from = [e.x, e.y + 9, e.z], T = l.T;
    G.shots.push({ kind: 'bomb', foe: true, x: from[0], y: from[1], z: from[2], vx: (l.to[0] - from[0]) / T, vy: (l.to[1] + 1 - from[1]) / T + 60 * T, vz: (l.to[2] - from[2]) / T, g: 120, life: 5, r: .6, from: e });
    Sound.thump(far);
  }
  Fx.glow([e.x - Math.cos(e.yaw) * 2, e.y + 7, e.z + Math.sin(e.yaw) * 2], 10, [2.2, 1.7, .4]);      // the key at his belt
};
{
  const k = { suit: C.dark, plate: C.khaki, dark: C.dark, trim: C.yellow, mark: C.orange, visor: C.yellow };
  const m = Models.person(k, set => { set.box(0, -2, 3, 2, 1, 13, C.steel); set.box(0, 2, 5, 2, 2, 9, C.dark); set.box(0, -4, 5, 2, -3, 7, C.dark); set.box(1, 0, 14, 1, 0, 16, C.steel2); set.box(1, 1, 10, 1, 1, 11, C.yellow, 1); set.box(1, 0, 17, 1, 0, 17, C.flame, 1); },
    set => { set.box(-4, 8, -3, 4, 9, 2, C.khaki); set.box(-5, 7, -2, -5, 9, 2, C.orange); set.box(5, 7, -2, 5, 9, 2, C.orange); set.box(-3, 1, -4, 3, 7, -4, C.maroon); set.box(-3, -6, -4, 3, 0, -4, C.maroon2); set.box(-4, 0, 0, -4, 1, 1, C.yellow, 1); });
  Models.MODELS.warden = { ...m, U: .58 };
  Models.RIGS.warden = Models.RIGS.slinger;
}
// A spine and ribs, a long tail with a vane, a skull with a long beak, and two wings of skin on finger bones.
const kwing = s => ({ at: [1 * s, 3, 0], fill: Models.side(s, set => {
  set.box(0, 0, -2, 4, 0, 3, C.pale); set.box(4, 0, -1, 8, 0, 3, C.pale); set.box(8, 0, 1, 11, 0, 3, C.pale);
  set.box(0, 0, 3, 12, 0, 3, C.bone); for (const x of [4, 8]) set.box(x, 0, -1, x, 0, 2, C.bone);
}) });
Models.MODELS.kite = Models.build(.6, [
  { at: [0, 3, 0], fill: set => { set.box(-1, -1, -4, 1, 0, 3, C.bone); set.box(0, 0, -9, 0, 0, -5, C.pale); set.box(-1, 0, -11, 1, 0, -10, C.pale); for (let z = -3; z <= 2; z += 2) set.box(-1, -2, z, 1, -2, z, C.pale); } },
  { at: [0, 3, 4], fill: set => { set.box(-1, -1, 0, 1, 1, 2, C.bone); set.box(0, -1, 3, 0, 0, 6, C.pale); set(-1, 0, 2, C.dark); set(1, 0, 2, C.dark); set(-1, 1, 1, C.eye, 1); set(1, 1, 1, C.eye, 1); } },
  kwing(1), kwing(-1)
]);
Models.RIGS.kite = a => {
  const stoop = a.state === 'stoop', down = a.state === 'down', beat = down ? .15 : stoop ? -.95 : a.state === 'windup' ? Math.sin(a.t * 22) * .7 : Math.sin(a.t * 6) * .35 + .1;
  const tilt = stoop ? .5 - (a.ly || 0) * 1.2 : down ? 0 : .12, bank = stoop || down ? 0 : -.3 * (a.side || 1) * a.swing;
  return [[tilt, 0, bank, 0, 0, 0], [tilt - .15, 0, bank, 0, 0, 0], [tilt, 0, bank + beat, 0, 0, 0], [tilt, 0, bank - beat, 0, 0, 0]];
};
})();
