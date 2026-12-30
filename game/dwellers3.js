// Level three's own creatures and its one machine: the burrower, the Dredge and the sunback. This file adds their kinds to
// Enemies and their models to Models; it loads after both and before game.js, as mechs.js does.
// The burrower lives in loose sand and swims just under its surface: all that shows is a ridge of plates and the sand it
// throws up. Bullets do nothing to it down there. It makes for whoever walks on its sand, comes up under them with a bite,
// and then lies in the open for a few seconds before it can dig in again: that is the time to hit it. A blast or the kinetic
// pulse throws it out of the sand at once. It cannot follow onto rock: there it can only drag itself along.
(() => {
const { TYPES, BRAINS, WEAK, go, stand } = Enemies, C = Models.C;
const game = () => GAME.G;                                    // game.js fills this in after this file has loaded
const SAND = 4, SANDY = [.86, .68, .36];
const rand = (a, b) => a + Math.random() * (b - a);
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
  name: 'The Dredge', hp: 1400, shield: 0, armor: 1, speed: 14, half: 4, tall: 14, step: 4, jump: 0, pace: .3, blob: 5.6, gore: 23, bits: 90, eye: 10, col: [.9, .55, .15], big: true, head: 1.3,
  takes(e, amount, how) {
    if (e.choke > 0) return amount;
    if ((e.ring = (e.ring || 0) - 1) < 0) { e.ring = 5; Sound.hit('metal', e.far || 30); }
    return amount * (how === 'blast' || how === 'pulse' ? .3 : .1);
  },
  onDie(e) { if (game().dredgeDown) game().dredgeDown(e); }
};
BRAINS.dredge = (e, dt, P, dx, dz, far) => {
  if (e.choke > 0) {
    e.choke -= dt; stand(e, dt); e.act = 0; e.state = 'move';
    e.yaw += Math.sin(e.t * 9) * dt * 1.2;
    if (Math.random() < dt * 14) Fx.burst([e.x + rand(-2, 2), e.y + 13, e.z + rand(-2, 2)], 3, { c: SANDY, speed: 12, up: 14, life: .7, size: .35, glow: 0 });
    return;
  }
  BRAINS.brute(e, dt, P, dx, dz, far);
};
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
})();
