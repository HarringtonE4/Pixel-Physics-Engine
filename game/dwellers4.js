// Level four's own creatures: the rime crawler, the sleeper and the rime queen. This file adds their kinds to Enemies and their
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
  takes(e, amount, how) { return e.asleep && how !== 'fire' && how !== 'blast' ? 0 : amount; }      // the ice round it takes the bullets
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
