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
const K = { frost: rgb('#d6f1fb'), frost2: rgb('#8fc3e0'), deep: rgb('#3a5878'), vein: rgb('#35e0e6'), iron: rgb('#56606e'), iron2: rgb('#39414d'), lamp: rgb('#ffb020'), crown: rgb('#f4fbff') };
const HOT = new Set([10, 12, 13, 16]);                         // lava, embers, fire, burning oil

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
BRAINS.rime = (e, dt, P, dx, dz, far) => {
  const G = game(), M = G.mission, warmth = M && M.warm ? M.warm(e) : false;
  if ((e.feel = (e.feel || 0) - dt) < 0) { e.feel = .25; if (e.burn > 0 || warmth || byFire(e)) e.hot = 1.6; }
  e.hot = Math.max(0, (e.hot || 0) - dt);
  if (e.hot > 0) {                                           // fire stops it: no frost, no mending, half its pace
    BRAINS.skitter(e, dt * .45, P, dx, dz, far);
    e.flash = Math.max(e.flash, .35); e.flashC = [1, .6, .2];
    return;
  }
  const bit = e.bite;
  BRAINS.skitter(e, dt, P, dx, dz, far);
  if (e.bite > bit + .3) P.chill = Math.max(P.chill || 0, 1.2);           // its bite is cold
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
  const K2 = { coal: rgb('#2a1c18'), coal2: rgb('#4a2a1e'), glow: rgb('#ff7a1a'), hot: rgb('#ffd24a') };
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
// It hangs by its hooks from a ledge of ice, and never leaves it. From there it throws spikes of ice a long way, and every spike
// stays where it lands: a few of them are a wall. It is only as safe as its ledge. Melt the ledge or shoot it out and the
// hailer comes down with it and breaks. The mission puts each one on its ledge and gives it e.home and e.perch.
TYPES.hailer = { name: 'Hailer', hp: 70, shield: 0, armor: 1, speed: 0, half: 2, tall: 5, step: 0, jump: 0, pace: 0, blob: 0, gore: 6, bits: 26, eye: 1.2, col: [.75, .92, 1], fly: true };
WEAK.hailer = 'fire';
const HAIL_REACH = 78;
BRAINS.hailer = (e, dt, P, dx, dz, far) => {
  const G = game();
  if (!e.home) return;
  const [hx, hy, hz] = e.home;
  if (!e.loose && (e.feel = (e.feel || 0) - dt) < 0) {
    e.feel = .3;
    const [px, py, pz] = e.perch;
    let n = 0;
    for (let y = py; y <= py + 1; y++) for (let z = pz - 1; z <= pz + 1; z++) for (let x = px - 1; x <= px + 1; x++) if (World.mat(x, y, z) === 1) n++;
    if (n < 13 || Math.hypot(e.x - hx, e.y - hy, e.z - hz) > 1.5) { e.loose = true; e.vy = 0; Sound.hit('glass', e.far); }      // its ledge has gone, or it has been knocked off it
  }
  if (e.loose) {                                             // it falls, and breaks where it lands
    e.vy -= World.gravity * dt;
    const y = e.y + e.vy * dt;
    if (y < 2 || World.touches(e, e.x, y, e.z)) { Enemies.damage(e, 9999, null, null, 'blast'); return; }
    e.y = y; e.yaw += dt * 5;
    return;
  }
  e.x = hx; e.y = hy; e.z = hz; e.vx = e.vy = e.vz = 0;
  const reach = far < HAIL_REACH && e.sees && !P.dead;
  e.dorm = !reach;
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
}

// ---- The rime queen ----
// What the crawlers are the brood of. For now she is a brute in ice: she charges and hammers, and cold water is the death of her
// as of anything but her brood. (Her own attacks come with the level's second pass.)
TYPES.queen = {
  name: 'Rime queen', hp: 900, shield: 0, armor: .5, speed: 15, half: 3.8, tall: 14, step: 4, jump: 0, pace: .3, blob: 5.4, gore: 6, bits: 90, eye: 12, col: [.7, .9, 1], big: true, head: 1.5,
  bare: 'Now the gun bites.'
};
WEAK.queen = 'fire';
BRAINS.queen = (e, dt, P, dx, dz, far) => BRAINS.brute(e, dt, P, dx, dz, far);
Models.MODELS.queen = frame(.76, K.frost, K.frost2, K.crown, K.vein);
Models.RIGS.queen = Models.RIGS.brute;
})();
