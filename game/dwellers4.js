// Level four's own creatures: the rime crawler, the sleeper, the cinder mite, the hailer and the rime queen. This file adds their kinds to Enemies and their
// models to Models; it loads after both and before game.js, as mechs.js and dwellers3.js do.
// The rime crawler is the asteroid's native: a low thing of ice plates that freezes whatever water it walks over (so it crosses
// a pool on a bridge of its own making, and shuts a tunnel that was melted open), and mends itself for as long as it is cold.
// Fire stops all of that: burning, or standing by something that burns, it neither freezes nor mends, and it crawls.
// The sleeper is one of the miners' machines, left standing in a block of ice. It does nothing until its ice melts or breaks.
(() => {
const { TYPES, BRAINS, WEAK } = Enemies, C = Models.C;
const game = () => GAME.G;                                    // game.js fills this in after this file has loaded
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const K = { frost: rgb('#d6f1fb', 3), frost2: rgb('#8fc3e0', 3), deep: rgb('#3a5878', 3), vein: rgb('#35e0e6'), iron: rgb('#56606e', 1), iron2: rgb('#39414d', 1), lamp: rgb('#ffb020'), crown: rgb('#f4fbff', 3) };
const HOT = new Set([10, 12, 13, 16]);                         // lava, embers, fire, burning oil

const turn4 = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return a + Math.max(-k, Math.min(k, d)); };

// Is anything burning beside it?
function byFire(e) {
  const x = Math.floor(e.x), y = Math.floor(e.y), z = Math.floor(e.z);
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) for (const dy of [0, 2]) if (HOT.has(World.mat(x + dx, y + dy, z + dz))) return true;
  return false;
}

TYPES.rime = {
  name: 'Rime crawler', hp: 58, shield: 0, armor: 1, speed: 27, half: 1.8, tall: 3.4, step: 3, jump: 46, pace: 1.5, blob: 2.8, gore: 6, bits: 14, eye: 2, col: [.6, .85, 1],
  takes(e, amount, how) { return how === 'ice' || how === 'cold' ? 0 : amount; }
};
WEAK.rime = 'fire';
// One of the brood with an errand (e.task: a pump to wreck, a joint of the pipe to freeze) goes there and not for the marshal, until he
// hurts it: then it turns on him for a few seconds. The mission says whether an errand still makes sense, and what a bite does.
function errand(e, dt) {
  const M = game().mission, t = e.task, [x, , z] = t.p, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || .01;
  e.bite -= dt; if (e.act > 0) { e.act += dt * 4; if (e.act >= 1) e.act = 0; }
  if (d > t.r + e.half + 1) { if (Enemies.go(e, dt, x, z, e.T.speed, null) > 1.2 && (e.tick -= dt) < 0) { Enemies.batter(e, 1.7, .4, .8); e.tick = .5; } return; }
  Enemies.stand(e, dt); e.yaw = turn4(e.yaw, Math.atan2(dx, dz), dt * 10);
  if ((e.gnaw = (e.gnaw || 0) - dt) < 0) { e.gnaw = .75; e.act = .01; M.bitten(e, t); }
}
BRAINS.rime = (e, dt, P, dx, dz, far) => {
  const G = game(), M = G.mission, warmth = M && M.warm ? M.warm(e) : false;
  if ((e.feel = (e.feel || 0) - dt) < 0) { e.feel = .25; if (e.burn > 0 || warmth || byFire(e)) e.hot = 1.6; }
  e.hot = Math.max(0, (e.hot || 0) - dt);
  if (e.hp < (e.was || e.hp) - 1.5) e.cross = 5;
  e.was = e.hp; e.cross = Math.max(0, (e.cross || 0) - dt);
  if (e.task && !M.errandFor(e)) e.task = null;
  const busy = e.task && !(e.cross > 0);
  if (e.hot > 0) {                                           // fire stops it: no frost, no mending, half its pace
    if (busy) { errand(e, dt * .45); e.flash = Math.max(e.flash, .35); e.flashC = [1, .6, .2]; return; }
    BRAINS.skitter(e, dt * .45, P, dx, dz, far);
    e.flash = Math.max(e.flash, .35); e.flashC = [1, .6, .2];
    return;
  }
  const bit = e.bite;
  if (busy) errand(e, dt); else BRAINS.skitter(e, dt, P, dx, dz, far);
  if (!busy && e.bite > bit + .3) P.chill = Math.max(P.chill || 0, 1.2);           // its bite is cold
  if (e.hp < e.top) e.hp = Math.min(e.top, e.hp + 7 * dt);
  if ((e.rimeIn = (e.rimeIn || 0) - dt) < 0) {
    e.rimeIn = .3;
    G.cmds.push({ k: 'act', what: 'frost', x: e.x, y: e.y, z: e.z, r: 2.8 });
    if (far < 90 && Math.random() < .5) Fx.burst([e.x, e.y + .5, e.z], 2, { c: [.8, .95, 1], speed: 5, up: 4, life: .7, size: .22, glow: 0 });
  }
};
// The skitter's frame in ice: plates of frost over a dark body, a ridge of clear spines, blades of ice.
{
  const leg = (s, z) => ({ at: [3 * s, 4, z], fill: Models.side(s, set => { set.box(0, 0, -1, 2, 1, 0, K.frost2); set.box(2, -1, -1, 3, 1, 0, K.frost); set.box(3, -4, -1, 3, -2, 0, K.crown); }) });
  const blade = s => ({ at: [2 * s, 6, 3], fill: Models.side(s, set => { set.box(0, 0, 0, 0, 3, 1, K.frost2); set.box(0, 3, 1, 0, 4, 4, K.crown); set.box(0, 2, 4, 0, 3, 6, K.crown); set(0, 1, 6, K.vein, 1); }) });
  Models.MODELS.rime = Models.build(.5, [
    { at: [0, 4, 0], fill: set => {
      set.ball(0, .5, -.5, 2.6, 2.2, 5.2, (x, y, z) => y > 1 ? ((z + 20) % 3 === 0 ? K.frost2 : K.frost) : K.deep);
      for (let z = -4; z <= 3; z += 2) { set(0, 3, z, K.crown); set(0, 4, z, K.vein, 1); }
      set.box(-1, 0, -8, 1, 1, -6, K.frost2); set.box(0, 0, -10, 0, 0, -9, K.crown); set.box(-1, -1, -3, 1, -1, 3, K.deep);
    } },
    { at: [0, 4, 5], fill: set => { set.box(-2, -1, 0, 2, 1, 3, K.frost2); set.box(-1, 2, 0, 1, 2, 2, K.frost); for (const x of [-2, 2]) { set.box(x, -1, 4, x, -1, 5, K.crown); set(x, 1, 3, K.vein, 1); } set.box(-1, -2, 1, 1, -2, 3, K.deep); } },
    leg(1, 3), leg(-1, 3), leg(1, -3), leg(-1, -3), blade(1), blade(-1)
  ]);
  Models.RIGS.rime = Models.RIGS.skitter;
}

// ---- The sleeper ----
// A mining frame, man-high and half as much again: it charges and it hammers, as the brute does, on a smaller scale. In its
// block it is out of the game (the mission keeps it so). A burst from the freezer puts a woken one back to sleep for a while.
TYPES.sleeper = {
  name: 'Sleeper', hp: 230, shield: 0, armor: .8, speed: 17, half: 2.3, tall: 8.6, step: 3, jump: 0, pace: .45, blob: 3.4, gore: 6, bits: 40, eye: 7.2, col: [.45, .55, .65], head: 1.5,
  takes(e, amount, how) { return e.asleep && how !== 'fire' && how !== 'blast' ? 0 : how === 'fire' ? amount * .35 : amount; }      // the ice round it takes the bullets, and a flame that melts it out does an iron frame little harm
};
TYPES.sleeper.voice = { stomp: far => Sound.clank(far), thump: far => Sound.clank(far), growl: far => Sound.servo(far) };      // a machine: clanks and a servo's whine, not a brute's stamping and roar
WEAK.sleeper = 'shock';
BRAINS.sleeper = (e, dt, P, dx, dz, far) => BRAINS.brute(e, dt, P, dx, dz, far);
const frame = (scale, body, trim, plate, lamp) => {
  const arm = s => ({ at: [5 * s, 13, 0], fill: Models.side(s, set => { set.box(0, -1, -2, 2, 1, 2, plate); set.box(0, -8, -1, 2, -2, 1, body); set.box(-1, -11, -2, 3, -8, 2, trim); set.box(-1, -11, 3, 3, -9, 3, plate); }) });
  const leg = s => ({ at: [2 * s, 7, 0], fill: set => { set.box(-1, -5, -2, 1, -1, 2, trim); set.box(-2, -7, -2, 2, -6, 3, body); set.box(-1, -3, 3, 1, -2, 3, plate); } });
  return Models.build(scale, [
    { at: [0, 7, 0], fill: set => {
      set.box(-4, 0, -3, 4, 3, 3, trim); set.box(-5, 4, -3, 5, 8, 4, (x, y, z) => z < -1 ? plate : (x + y + 20) % 4 === 0 ? trim : body);
      for (const x of [-3, 0, 3]) set.box(x, 9, -3, x, 10, -2, plate); set.box(-3, 1, 4, 3, 3, 4, body);
    } },
    { at: [0, 15, 3], fill: set => { set.box(-1, 0, 0, 1, 2, 2, trim); set.box(-1, 0, 3, 1, 0, 3, plate); for (const x of [-2, 2]) set.box(x, 2, 1, x, 4, 1, plate); set(-1, 1, 3, lamp, 1); set(1, 1, 3, lamp, 1); } },
    arm(1), arm(-1), leg(1), leg(-1)
  ]);
};
Models.MODELS.sleeper = frame(.46, K.iron, K.iron2, K.frost2, K.lamp);
Models.RIGS.sleeper = Models.RIGS.brute;

// ---- The cinder mite ----
// It comes down inside the hot rocks, and it is as hot as they are: the ice runs to water where it walks, oil catches, and a floor
// of clear ice opens under it. Fire is nothing to it. Cold is the end of it: one burst from the freezer, or water deep enough to
// stand in. It goes for whatever is nearest, and a rime crawler is as good as a marshal.
TYPES.cinder = {
  name: 'Cinder mite', hp: 26, shield: 0, armor: 1, speed: 33, half: 1.3, tall: 2.6, step: 3, jump: 46, pace: 1.8, blob: 2.2, gore: 12, bits: 10, eye: 1.6, col: [1, .5, .15],
  takes(e, amount, how) { return how === 'fire' ? 0 : how === 'ice' || how === 'cold' ? 999 : amount; }
};
WEAK.cinder = 'ice';
const quench = e => {
  const G = game();
  G.cmds.push({ k: 'fill', x: e.x, y: e.y + 2, z: e.z, r: 2.2, t: 15 });
  Fx.burst([e.x, e.y + 1.5, e.z], 16, { c: [.9, .95, 1], speed: 10, up: 16, life: .9, size: .5, glow: 0 }); Sound.whoosh(e.far);
  Enemies.damage(e, 9999, null, null, 'cold');
};
BRAINS.cinder = (e, dt, P, dx, dz, far) => {
  const G = game();
  if (e.frozen > 0 || e.wet > .5) { quench(e); return; }
  // The nearest crawler, if one is nearer than the marshal.
  if ((e.pick = (e.pick || 0) - dt) < 0) {
    e.pick = .5; e.prey = null;
    let best = Math.min(far, 46);
    for (const o of G.enemies) { if (o.type !== 'rime' || o.dead || o.idle) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < best && Math.abs(o.y - e.y) < 12) { best = d; e.prey = o; } }
  }
  const prey = e.prey && !e.prey.dead ? e.prey : null;
  if (prey) {
    const px = prey.x - e.x, pz = prey.z - e.z, pf = Math.hypot(px, pz) || .01;
    e.bite = Math.max(e.bite, .5);                             // its jaws are for the crawler, not for a marshal on the far side of the map
    BRAINS.skitter(e, dt, prey, px, pz, pf);
    if (pf < e.half + prey.half + 4 && (e.gnaw = (e.gnaw || 0) - dt) < 0) {
      e.gnaw = .5; e.act = .01; prey.hot = 1.6;
      Enemies.damage(prey, 9, null, null, 'fire'); Enemies.damage(e, 7, null, null);      // they hurt each other: fire on ice, ice on fire
      Fx.burst([(e.x + prey.x) / 2, e.y + 2, (e.z + prey.z) / 2], 6, { c: [1, .6, .2], c2: [.8, .95, 1], speed: 10, up: 8, life: .5, size: .3 });
    }
  } else {
    const bit = e.bite;
    BRAINS.skitter(e, dt, P, dx, dz, far);
    if (e.bite > bit + .3 && !P.dead) G.hurt(2, e, 'fire');    // its bite burns as well
  }
  if ((e.heatIn = (e.heatIn || 0) - dt) < 0) {
    e.heatIn = .3;
    G.cmds.push({ k: 'act', what: 'melt', x: e.x, y: e.y, z: e.z, r: 2.4 });
  }
  if (far < 110) { Fx.glow([e.x, e.y + 1.5, e.z], 16, [2.4, 1, .25]); if (Math.random() < dt * 10) Fx.burst([e.x, e.y + 2, e.z], 1, { c: [1, .6, .15], speed: 4, up: 9, life: .5, size: .28, g: -14 }); }
};
{
  const K2 = { coal: rgb('#2a1c18', 4), coal2: rgb('#4a2a1e', 4), glow: rgb('#ff7a1a'), hot: rgb('#ffd24a') };
  const leg = (s, z) => ({ at: [2 * s, 3, z], fill: Models.side(s, set => { set.box(0, 0, 0, 1, 0, 0, K2.coal2); set.box(2, -2, 0, 2, 0, 0, K2.coal); }) });
  Models.MODELS.cinder = Models.build(.5, [
    { at: [0, 3, 0], fill: set => {
      set.ball(0, .5, 0, 2.1, 1.8, 3.6, (x, y, z) => (x + z + 20) % 3 === 0 && y > 0 ? K2.coal2 : K2.coal);
      for (let z = -2; z <= 2; z += 2) set(0, 2, z, K2.glow, 1);
      set(-1, 1, 3, K2.hot, 1); set(1, 1, 3, K2.hot, 1); set.box(-1, 0, 4, 1, 0, 4, K2.glow);
    } },
    { at: [0, 3, 3], fill: set => { set.box(-1, -1, 0, 1, 0, 1, K2.coal2); } },
    leg(1, 2), leg(-1, 2), leg(1, -2), leg(-1, -2), { at: [1, 4, 3], fill: set => set(0, 0, 0, K2.glow, 1) }, { at: [-1, 4, 3], fill: set => set(0, 0, 0, K2.glow, 1) }
  ]);
  Models.RIGS.cinder = Models.RIGS.skitter;
}

// ---- The hailer ----
// It hangs by its hooks under a ledge high on a wall of glacier, shut up in plates of ice that hardly anything gets through, and
// throws spikes of ice a long way. Every spike stays where it lands: a few of them are a wall. What brings it down is to part it from
// its ledge: a blast close by, or the ledge melted or shot away. It lands on its back with its soft red heart showing, lies there for
// a moment, and then runs for another ledge further from the marshal and climbs back up. On the ground and on the climb it is as soft
// as anything. It likes him far away: when he comes close under it, it leaps across the valley to a ledge he is not near.
// The mission puts each one on its ledge (e.spot, a number in HAIL4) and names the ledges in its valley.
TYPES.hailer = {
  name: 'Hailer', hp: 150, shield: 0, armor: 1, speed: 29, half: 2, tall: 5, step: 4, jump: 46, pace: 1.3, blob: 2.6, gore: 6, bits: 26, eye: 1.2, col: [.75, .92, 1], fly: true,
  takes(e, amount, how) {
    if (e.how === 'down') return amount * 2.2;
    if (e.how === 'run' || e.how === 'climb' || e.how === 'leap') { if (how === 'blast' && amount > 20) e.knocked = true; return amount * 1.2; }
    if ((how === 'blast' && amount > 14) || how === 'pulse') e.knocked = true;      // off its hooks, and hardly hurt: the fall is what opens it
    e.rang = .5;
    return amount * (how === 'blast' ? .12 : .04);
  }
};
WEAK.hailer = 'fire';
const HAIL_REACH = 84;
const ledgeHolds = k => { const [px, py, pz] = HAIL4[k]; let n = 0; for (let y = py; y <= py + 1; y++) for (let z = pz - 1; z <= pz + 1; z++) for (let x = px - 1; x <= px + 1; x++) if (World.mat(x, y, z) === 1) n++; return n >= 13; };
const ledgeAt = k => { const [x, y, z, nx, nz] = HAIL4[k]; return [x + .5 + nx * 1.5, y - 5.2, z + .5 + nz * 1.5]; };
// Another ledge in the same valley that is whole and not taken: the one furthest from the marshal, and never one he stands near.
function freeLedge(e, P, room) {
  let best = -1, far = room;
  for (let k = 0; k < HAIL4.length; k++) {
    if (k === e.spot || HAIL4[k][5] !== HAIL4[e.spot][5] || game().enemies.some(o => o !== e && !o.dead && o.type === 'hailer' && (o.spot === k && o.how !== 'run' && o.how !== 'down' || o.how === 'run' && o.goal === k)) || !ledgeHolds(k)) continue;
    const d = Math.hypot(HAIL4[k][0] - P.x, HAIL4[k][2] - P.z); if (d > far) { far = d; best = k; }
  }
  return best;
}
const look = (e, name) => { e.model = name; };
BRAINS.hailer = (e, dt, P, dx, dz, far) => {
  const G = game();
  if (e.spot === undefined) return;
  e.rang = Math.max(0, (e.rang || 0) - dt);
  e.how = e.how || 'hang'; e.how2 = (e.how2 || 0) + dt;
  const set = how => { e.how = how; e.how2 = 0; e.act = 0; e.knocked = false; };
  const drop = () => { const [, , , nx, nz] = HAIL4[e.spot]; set('fall'); look(e, 'hailerdown'); e.vx = nx * 15; e.vz = nz * 15; e.vy = 6; e.dorm = false; Sound.hit('glass', far); Sound.screech(far); Fx.burst([e.x, e.y + 4, e.z], 24, { c: [.8, .94, 1], speed: 20, up: 6, life: .8, size: .4, glow: 0 }); };
  if (e.how !== 'hang' && e.how !== 'fall') { const q = .6 + .4 * Math.sin(e.t * 9); Fx.glow([e.x, e.y + 3.4, e.z], e.how === 'down' ? 9 : 6, [2 * q, .25, .2]); }      // the heart shows
  if (e.how === 'fall') {
    e.vy -= World.gravity * 1.6 * dt; e.yaw += dt * 5;
    const x = e.x + e.vx * dt, y = e.y + e.vy * dt, z = e.z + e.vz * dt;
    if (!World.touches(e, x, e.y, z)) { e.x = x; e.z = z; } else e.vx = e.vz = 0;
    if (y > 2 && !World.touches(e, e.x, y, e.z)) { e.y = y; return; }
    if (e.vy > 0) { e.vy = 0; return; }
    set('down'); e.vx = e.vy = e.vz = 0; G.shake = Math.max(G.shake, .3 * Math.max(0, 1 - far / 60)); Sound.thump(far);
    Fx.burst([e.x, e.y + 1, e.z], 30, { c: [.8, .94, 1], c2: [1, .4, .35], speed: 22, up: 12, life: .8, size: .4, glow: 0 });
    return;
  }
  if (e.how === 'down') {                                     // on its back: the time to hurt it
    Enemies.stand(e, dt); e.swing = 1; e.walk += dt * 16;
    if (e.how2 > 2.8) { set('run'); look(e, 'hailerrun'); e.goal = freeLedge(e, P, 30); }
    return;
  }
  if (e.how === 'run') {
    if ((e.pick = (e.pick || 0) - dt) < 0) { e.pick = 1; if (e.goal < 0 || e.goal === undefined || !ledgeHolds(e.goal) || Math.hypot(HAIL4[e.goal][0] - P.x, HAIL4[e.goal][2] - P.z) < 22) { const k = freeLedge(e, P, 30); if (k >= 0 || !(e.goal >= 0 && ledgeHolds(e.goal))) e.goal = k; } }
    let tx, tz;
    if (e.goal >= 0) {
      const [x, , z, nx, nz] = HAIL4[e.goal]; tx = x + nx * 4; tz = z + nz * 4;
      if (Math.hypot(tx - e.x, tz - e.z) < 4.5) { set('climb'); e.spot = e.goal; return; }
    } else { tx = e.x - dx / far * 30; tz = e.z - dz / far * 30; }      // no ledge left for it: it only keeps away
    if (far < 26) { const k = 26 - far; tx -= dx / far * k * 1.5; tz -= dz / far * k * 1.5; }
    if (e.goal >= 0 || far < 60) Enemies.go(e, dt, tx, tz, e.T.speed * (e.burn > 0 ? .7 : 1), null); else { Enemies.stand(e, dt); e.yaw = Math.atan2(dx, dz); }
    if (far < 100 && Math.random() < dt * 12) Fx.burst([e.x, e.y + .5, e.z], 1, { c: [.8, .95, 1], speed: 6, up: 6, life: .5, size: .3, glow: 0 });
    return;
  }
  const [hx, hy, hz] = ledgeAt(e.spot);
  if (e.how === 'climb') {                                    // up the face to its new ledge
    if (e.knocked || !ledgeHolds(e.spot)) { drop(); return; }
    const k = Math.min(1, dt * 5); e.x += (hx - e.x) * k; e.z += (hz - e.z) * k; e.vx = e.vy = e.vz = 0; e.yaw = Math.atan2(-HAIL4[e.spot][3], -HAIL4[e.spot][4]);
    e.y = Math.min(hy, e.y + 11 * dt); e.swing = 1; e.walk += dt * 20;
    if ((e.tick -= dt) < 0) { e.tick = .25; Sound.hit('glass', far + 20); Fx.burst([e.x, e.y + 2, e.z], 3, { c: [.8, .95, 1], speed: 8, life: .5, size: .25, glow: 0 }); }
    if (e.y >= hy - .01) { set('hang'); look(e, 'hailer'); e.wait = 1.6; }
    return;
  }
  if (e.how === 'leap') {                                     // from wall to wall, high over the valley
    const q = Math.min(1, e.how2 / 1.7), a = e.from;
    if (e.knocked) { e.vx = (hx - a[0]) / 1.7 * .5; e.vz = (hz - a[2]) / 1.7 * .5; set('fall'); look(e, 'hailerdown'); e.vy = 0; return; }
    e.x = a[0] + (hx - a[0]) * q; e.z = a[2] + (hz - a[2]) * q; e.y = a[1] + (hy - a[1]) * q + 4 * 13 * q * (1 - q); e.yaw = Math.atan2(hx - a[0], hz - a[2]); e.swing = 1; e.walk += dt * 20;
    if (q >= 1) { set('hang'); look(e, 'hailer'); e.wait = 1.4; Sound.hit('glass', far); }
    return;
  }
  // On its ledge.
  if ((e.feel = (e.feel || 0) - dt) < 0) { e.feel = .25; if (!ledgeHolds(e.spot)) e.knocked = true; }
  if (e.knocked) { drop(); return; }
  e.x = hx; e.y = hy; e.z = hz; e.vx = e.vy = e.vz = 0;
  const reach = far < HAIL_REACH && e.sees && !P.dead;
  e.dorm = !reach && !(e.shown > 0);
  e.crowd = far < 34 && !P.dead ? (e.crowd || 0) + dt : 0;    // he is right under it: away to the other side
  if (e.crowd > 2.2 && !(e.act > 0)) { const k = freeLedge(e, P, 48); e.crowd = 0; if (k >= 0) { e.from = [e.x, e.y, e.z]; set('leap'); e.spot = k; look(e, 'hailerrun'); Sound.screech(far); return; } }
  if (!reach) { e.act = 0; return; }
  e.yaw = Math.atan2(dx, dz);
  if (e.act > 0) {
    e.act += dt * 1.5;
    if (e.act > .55 && !e.fired) {
      e.fired = true;
      const m = [e.x + Math.sin(e.yaw) * 2.5, e.y + 1, e.z + Math.cos(e.yaw) * 2.5], g = 46, T = Math.max(.9, Math.min(2.4, far / 62));
      // Not at the marshal but beside him, and mostly ahead of the way he is going: the spikes are to pen him in, and one that
      // landed on him would only lift him up on a pillar of ice.
      const sp = Math.hypot(P.vx, P.vz), a = sp > 4 ? Math.atan2(P.vx, P.vz) + (Math.random() - .5) * 1.6 : Math.random() * 6.28, out = 4.5 + Math.random() * 3;
      const to = [P.x + P.vx * T * .55 + Math.sin(a) * out, P.y + 1, P.z + P.vz * T * .55 + Math.cos(a) * out];
      G.shots.push({ kind: 'ice', foe: true, x: m[0], y: m[1], z: m[2], vx: (to[0] - m[0]) / T, vy: (to[1] - m[1]) / T + g * T / 2, vz: (to[2] - m[2]) / T, g, life: 6, dmg: 9, r: .6, from: e });
      G.marks.push({ p: [to[0], P.y, to[2]], r: 3, c: [.6, .9, 1], t: T + .1 });
      Fx.burst(m, 8, { c: [.75, .93, 1], speed: 12, dir: [Math.sin(e.yaw), .5, Math.cos(e.yaw)], life: .4, size: .25, glow: 0 }); Sound.spit(far);
    }
    if (e.act >= 1) { e.act = 0; e.wait = 2.2 + Math.random() * 1.4; }
    return;
  }
  if (e.wait < 0) { e.act = .01; e.fired = false; }
};
{
  // Seen from below: a bulb of ice plates under two hooks, a dark throat, and a fringe of spikes ready to throw.
  const hook = s => ({ at: [2 * s, 9, 0], fill: Models.side(s, set => { set.box(0, 0, 0, 0, 2, 0, K.frost2); set.box(0, 3, -1, 1, 3, 0, K.crown); }) });
  Models.MODELS.hailer = Models.build(.5, [
    { at: [0, 5, 0], fill: set => {
      set.ball(0, 0, 0, 3.6, 3.8, 3.6, (x, y, z) => y < -2 ? K.deep : (x + y + z + 30) % 3 === 0 ? K.frost2 : K.frost);
      set.box(-1, -4, 2, 1, -2, 3, K.deep); set(0, -3, 4, K.vein, 1);
      for (const [x, z] of [[-3, 0], [3, 0], [0, -3], [-2, 2], [2, 2], [-2, -2], [2, -2]]) { set.box(x, -6, z, x, -4, z, K.crown); set(x, -7, z, K.vein, 1); }
      set.box(-1, 4, -1, 1, 4, 1, K.frost2);
    } },
    hook(1), hook(-1)
  ]);
  // Down: the same bulb on its back with the plates burst open and the heart showing, its hooks waving in the air. And on the run:
  // right way up on four hooked legs, the heart still bare on its back until the ice has grown over it again on the next ledge.
  const red = rgb('#ff4a3a'), red2 = rgb('#ff9a7a'), flesh = rgb('#7a2a34', 3);
  const limb = (s, z, up) => ({ at: [3 * s, up ? 4 : 5, z], fill: Models.side(s, set => { set.box(0, 0, 0, 1, 0, 0, K.frost2); if (up) { set.box(2, 0, 0, 2, 3, 0, K.frost2); set.box(1, 4, 0, 2, 4, 0, K.crown); } else { set.box(2, -3, 0, 2, 0, 0, K.frost2); set.box(3, -5, 0, 3, -3, 0, K.crown); } }) });
  const open = (y0, up) => ({ at: [0, y0, 0], fill: set => {
    set.ball(0, 0, 0, 3.6, 2.9, 3.8, (x, y, z) => y < 1 ? ((x + y + z + 30) % 3 === 0 ? K.frost2 : K.frost) : Math.hypot(x, z) < 2.6 ? flesh : K.frost2);
    set.ball(0, 2.6, 0, 1.7, 1.6, 1.7, (x, y, z) => (x + z + 20) % 2 ? red : red2, 1);
    for (const [x, z] of [[-3, -1], [3, 1], [-1, 3], [1, -3]]) set.box(x, 2, z, x, 4, z, K.crown);      // the edges of the burst plates
  } });
  const parts = (y0, up) => [open(y0, up), { at: [0, y0, 3], fill: set => { set.box(-1, -1, 0, 1, 0, 2, K.deep); set(0, 0, 3, K.vein, 1); } }, limb(1, 2, up), limb(-1, 2, up), limb(1, -2, up), limb(-1, -2, up), { at: [1, y0, 4], fill: set => set(0, 0, 0, K.crown) }, { at: [-1, y0, 4], fill: set => set(0, 0, 0, K.crown) }];
  Models.MODELS.hailerdown = Models.build(.5, parts(3, true));
  Models.MODELS.hailerrun = Models.build(.5, parts(5, false));
  Models.RIGS.hailerdown = Models.RIGS.hailerrun = Models.RIGS.skitter;
}

// ---- The rime queen ----
// What the crawlers are the brood of: a crawler the size of a truck, crowned with spines. She sits on the Well among her nests and
// does not leave them. Nothing hurts her there: the cold water under her keeps a coat of frost on her that mends as fast as it is
// broken. Dropping her through thin ice cracks it for good, a little each time. When the pumps have drunk the Well dry she comes
// out, and then the coat can be knocked off (fire and blasts do it, bullets hardly), and what is under it can be killed.
// Her attacks: the brute's charge and slam, a breath of frost that freezes the marshal's feet, and a slab she tears out and throws.
TYPES.queen = {
  theme: 'boss',                                               // the level's boss music plays while she is up
  name: 'Rime queen', hp: 1800, coat: 620, shield: 0, armor: 1, speed: 15, half: 3.8, tall: 14, step: 4, jump: 0, pace: .3, blob: 5.4, gore: 6, bits: 90, eye: 12, col: [.7, .9, 1], big: true, head: 1.3,
  takes(e, amount, how) {
    if (how === 'cold') return 0;
    if (e.coat === undefined) e.coat = e.T.coat;
    if (!(e.coat > 0)) return amount;
    if (how === 'plunge') { e.coat = Math.max(1, e.coat - amount); return 0; }
    if (!e.dry) { e.rang = .6; return 0; }                    // the Well still has water in it
    e.coat -= amount * (how === 'fire' ? 1 : how === 'blast' ? 1.3 : how === 'pulse' || how === 'acid' || how === 'shock' ? 1 : .3);      // (fire already counts double: it is her weakness)
    e.rang = .3;
    if (e.coat <= 0) e.stripped = true;                       // the mission says so, and she is drawn without it from now on
    return 0;
  }
};
WEAK.queen = 'fire';
BRAINS.queen = (e, dt, P, dx, dz, far) => {
  const G = game(), M = G.mission, dy = P.y - e.y, sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), ice = Math.floor(e.y) - 1;
  e.rang = Math.max(0, (e.rang || 0) - dt);
  if (e.breath > 0) {                                         // the breath: she sets herself, then blows for a second and a bit
    e.breath -= dt; Enemies.stand(e, dt);
    const m = [e.x + sin * 10, e.y + 8, e.z + cos * 10];
    if (e.breath > 1.2) {
      e.yaw = turn4(e.yaw, Math.atan2(dx, dz), dt * 3);
      for (const a of [-.48, .48]) G.marks.push({ line: [e.x, e.z, Math.sin(e.yaw + a), Math.cos(e.yaw + a), 36], y: Math.floor(e.y), c: [.5, .85, 1], t: .04 });
      if (Math.random() < dt * 30) Fx.burst(m, 2, { c: [.8, .95, 1], speed: 6, life: .5, size: .3, glow: 0 });
    } else {
      Fx.burst(m, 5, { c: [.82, .95, 1], speed: 44, dir: [sin, -.2, cos], wide: .42, life: .75, size: .5, glow: 0, g: 0 });
      if ((e.tick -= dt) < 0) {
        e.tick = .22; Sound.spit(far);
        for (const d of [9, 18, 27]) G.cmds.push({ k: 'act', what: 'frost', x: e.x + sin * d, y: ice + 1, z: e.z + cos * d, r: 3 + d * .2 });
      }
      const turn = Math.abs(turn4(0, Math.atan2(dx, dz) - e.yaw, 9));
      if (!e.bit && far < 36 && turn < .5 && Math.abs(dy) < 12 && !P.dead) { e.bit = true; G.hurt(8, e, 'ice'); P.chill = 3; if (G.mission && G.mission.root) G.mission.root(1.6); }
    }
    if (e.breath <= 0) { e.next = 3 + Math.random() * 2; if (e.bit) { e.wait = Math.max(e.wait, 2.6); e.wait2 = Math.max(e.wait2 || 0, G.time + 2.6); } e.bit = false; }      // a held marshal is not then charged or hammered: the breath is for her floor, and for her brood
    return;
  }
  if (e.slab > 0) {                                           // the slab: torn out of the ice beside her, and thrown at a ring
    e.slab -= dt; Enemies.stand(e, dt); e.yaw = turn4(e.yaw, Math.atan2(dx, dz), dt * 4);
    if (!e.torn && e.slab < .9) {
      e.torn = true;
      const side = (e.left = !e.left) ? 1 : -1, x = e.x + cos * 8 * side, z = e.z - sin * 8 * side;
      if (e.onLake) G.cmds.push({ k: 'act', what: 'crack', x, y: ice + 2, z, r: 3.4 });
      Fx.burst([x, e.y + 1, z], 26, { c: [.8, .94, 1], speed: 20, up: 22, life: .8, size: .45, glow: 0 }); Sound.hit('glass', far); Sound.thump(far);
    }
    if (!e.threw && e.slab < .4) {
      e.threw = true;
      const from = [e.x, e.y + 16, e.z], g = 46, T = Math.max(1.1, Math.min(2.2, far / 50));
      const to = [P.x + P.vx * T * .6 + (Math.random() - .5) * 6, P.y, P.z + P.vz * T * .6 + (Math.random() - .5) * 6];
      G.shots.push({ kind: 'ice', foe: true, x: from[0], y: from[1], z: from[2], vx: (to[0] - from[0]) / T, vy: (to[1] - from[1]) / T + g * T / 2, vz: (to[2] - from[2]) / T, g, life: 6, dmg: 30, r: 1.5, from: e });
      G.marks.push({ p: to, r: 6, c: [.6, .9, 1], t: T + .1 }); Sound.growl(far);
    }
    if (e.slab <= 0) { e.next = 3 + Math.random() * 2.5; e.torn = e.threw = false; }
    return;
  }
  const sulk = () => { if (e.state === 'ram' || e.state === 'windup') { e.state = 'tired'; e.clock = 1; } };
  if (!e.dry) {
    // At home. Until something rouses her (the mission keeps count) she only turns from one nest to the next. Roused, she fights
    // from the Well: at its edge, with the marshal beyond it, she stands and throws.
    const out = Math.hypot(e.x - LAKE4.x, e.z - LAKE4.z), outP = Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z), edge = LAKE4.r - 7;
    if (!M.roused() && !(e.wet > .3)) {
      if (e.state !== 'move') { e.state = 'move'; } e.act = 0;
      const a = G.time * .12, tx = LAKE4.x + Math.cos(a) * 14, tz = LAKE4.z + Math.sin(a) * 14;
      if (Math.hypot(tx - e.x, tz - e.z) > 5) Enemies.go(e, dt, tx, tz, e.T.speed * .3, null); else Enemies.stand(e, dt);
      return;
    }
    if (out > edge && outP > out && !(e.wet > .3) && !(e.act > 0)) {
      sulk();
      if (e.state === 'move') {
        Enemies.stand(e, dt); e.yaw = turn4(e.yaw, Math.atan2(dx, dz), dt * 3);
        if ((e.next = (e.next === undefined ? 2 : e.next) - dt * 1.5) < 0 && e.sees && !P.dead && far < 125) { e.slab = 1.4; Sound.growl(far); }
        return;
      }
    }
  } else {
    // Out of the Well. She goes for the ship and for the marshal by turns; the mission says which, and what her blows do to the hull.
    const h = M.quarry(e);
    if (h) {
      const hx = h[0] - e.x, hz = h[2] - e.z, d = Math.hypot(hx, hz) || .01;
      if (e.state !== 'move') { if (e.state !== 'ram') sulk(); }
      if (e.state === 'move') {
        if (e.act > 0) {
          const was = e.act; e.act += dt * 1.3; Enemies.stand(e, dt);
          if (was < .5 && e.act >= .5) { const p = Enemies.front(e, e.half + 3, 5); G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r: 4, d: [sin, .4, cos], force: .5, chance: .7, only: .97 }); Sound.stomp(far * .6); G.shake = Math.max(G.shake, .7 * Math.max(0, 1 - far / 90)); Fx.burst(p, 30, { c: [.8, .94, 1], c2: [1, .8, .4], speed: 30, up: 14, life: .7, size: .4, glow: 0 }); M.struckHull(e); }
          if (e.act >= 1) { e.act = 0; e.wait2 = G.time + 1.5; }
        } else if (d > 7) { if (Enemies.go(e, dt, h[0], h[2], e.T.speed * (e.coat > 0 ? 1.6 : 1.9), null) > .35) { Enemies.batter(e, 4.6, .96, .9, .6, 80); e.stuck = .1; } if ((e.tick -= dt) < 0) { e.tick = .4; Sound.stomp(far); if (far < 60) G.shake = Math.max(G.shake, .2 * (1 - far / 60)); } }
        else { Enemies.stand(e, dt); e.yaw = turn4(e.yaw, Math.atan2(hx, hz), dt * 5); if ((e.wait2 || 0) < G.time) { e.act = .01; Sound.growl(far); } }
        return;
      }
    }
  }
  if (e.wet > .3) e.wait = Math.max(e.wait, .6);              // wading: no charge from the water
  else if (e.state === 'move' && !(e.act > 0) && (e.next = (e.next === undefined ? 3 : e.next) - dt) < 0 && e.sees && !P.dead) {
    if (far < 34 && Math.abs(dy) < 12 && (e.turn2 = !e.turn2)) { e.breath = 2; e.tick = 0; Sound.growl(far); }
    else if (far > 26) { e.slab = 1.4; Sound.growl(far); }
    else e.next = 1.2;
  }
  BRAINS.brute(e, dt * (e.dry ? 1.25 : 1), P, dx, dz, far);
  if (e.state === 'ram' && e.onLake && (e.score = (e.score || 0) - dt) < 0) {      // the track she has just run: old ice loses its upper cube
    e.score = .45;
    G.cmds.push({ k: 'act', what: 'score', x: e.x - e.lx * 5, z: e.z - e.lz * 5, dx: -e.lx, dz: -e.lz, len: 24, w: 3 });
  }
};
{
  // A crawler grown huge: plates of frost over a dark belly, a crown of clear spines behind the head, jaws, six-cube legs.
  let legK = K;
  const leg = (s, z) => ({ at: [4 * s, 7, z], fill: Models.side(s, set => { set.box(0, 0, -1, 3, 1, 0, legK.frost2); set.box(3, -2, -1, 4, 1, 0, legK.frost); set.box(4, -7, -1, 4, -3, 0, legK.crown); }) });
  const blade = s => ({ at: [3 * s, 9, 5], fill: Models.side(s, set => { set.box(0, 0, 0, 0, 4, 1, legK.frost2); set.box(0, 4, 1, 0, 5, 6, legK.crown); set.box(0, 2, 6, 0, 4, 9, legK.crown); set(0, 1, 9, legK.vein, 1); }) });
  const queenIn = K => Models.build(1, [
    { at: [0, 7, 0], fill: set => {
      set.ball(0, 0, -1, 3.6, 3.4, 6.4, (x, y, z) => y > 1 ? ((z + 30) % 3 === 0 ? K.frost2 : K.frost) : K.deep);
      for (let z = -6; z <= 3; z += 2) { set.box(0, 3, z, 0, 5, z, K.crown); set(0, 6, z, K.vein, 1); }
      for (const x of [-3, -2, 2, 3]) { set.box(x, 2, 4, x, 5 + (Math.abs(x) === 2 ? 2 : 0), 4, K.crown); set(x, 6 + (Math.abs(x) === 2 ? 2 : 0), 4, K.vein, 1); }      // the crown
      set.box(-1, 0, -10, 1, 1, -7, K.frost2); set.box(0, 0, -12, 0, 0, -11, K.crown); set.box(-2, -3, -4, 2, -3, 4, K.deep);
    } },
    { at: [0, 7, 6], fill: set => { set.box(-3, -2, 0, 3, 2, 4, K.frost2); set.box(-2, 3, 0, 2, 3, 3, K.frost); for (const x of [-3, 3]) { set.box(x, -2, 5, x, -1, 7, K.crown); set(x, 1, 4, K.vein, 1); set(x - Math.sign(x), 1, 4, K.vein, 1); } set.box(-2, -3, 1, 2, -3, 4, K.deep); } },
    leg(1, 4), leg(-1, 4), leg(1, -4), leg(-1, -4), blade(1), blade(-1)
  ]);
  Models.MODELS.queen = queenIn(K);
  // Without her coat: dark hide, red veins, and the spines broken off short of their frost.
  const hide = rgb('#3a2430', 3), hide2 = rgb('#54303c', 3);
  legK = { frost: hide2, frost2: hide, deep: rgb('#1c1218', 3), vein: rgb('#ff4a3a'), crown: rgb('#8a6a72', 4) };
  Models.MODELS.queenbare = queenIn(legK);
  Models.RIGS.queenbare = Models.RIGS.skitter;
  Models.RIGS.queen = Models.RIGS.skitter;
}
})();
