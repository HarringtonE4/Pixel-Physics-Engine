// Level two's own machine: the scrapper. The fabricators aboard the Meridian build them to take the ship apart, and they hunt in packs.
// A scrapper runs at its prey, stops short, winds its saw up, and then charges in a dead straight line, cutting through whatever
// is in the way: crates, barriers, thin walls. After a charge it has to let the saw run down, and that is the time to hit it.
// Its feet are magnets: when a room loses its air, a scrapper stays where it is. Electricity does it double harm.
// This file adds the kind to Enemies and its model to Models. It loads after both and before game.js.
(() => {
const { TYPES, BRAINS, WEAK, go, stand, front, chest } = Enemies, C = Models.C;
const METAL = 23, DARK = 30;

TYPES.scrapper = {
  name: 'Scrapper', hp: 48, shield: 0, armor: .85, speed: 29, half: 1.8, tall: 4.2, step: 3, jump: 44, pace: 1.2, blob: 2.6, gore: DARK, bits: 12, eye: 3.4, col: [1, .55, .12], clamped: true,
  onDie(e, c, far, v) {                                     // it comes apart into plate, and what drove the saw goes off with a crack
    G.cmds.push({ k: 'gibs', x: c[0], y: c[1], z: c[2], n: 8, t: METAL, v, wide: .4, size: 1 });
    Fx.light(c, 22, [2.2, 1.2, .3], .25); Sound.hit('metal', far);
  }
};
WEAK.scrapper = 'shock';

BRAINS.scrapper = (e, dt, P, dx, dz, far) => {
  const T = e.T, dy = P.y - e.y, reach = e.half + P.half + 2.2;
  e.spin = (e.spin || 0) + dt * (e.state === 'charge' ? 46 : e.state === 'wind' ? 8 + (1 - e.clock / .55) * 30 : e.state === 'rest' ? 5 : 12);
  e.bite -= dt;
  if (e.state === 'wind') {                                 // stopped, the saw screaming up to speed, facing where it means to go
    stand(e, dt);
    e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 10);
    if (Math.random() < dt * 40) Fx.burst(front(e, e.half + 2, 1.5), 1, { c: [1, .75, .3], speed: 14, up: 8, life: .3, size: .2 });
    if ((e.clock -= dt) <= 0) { e.state = 'charge'; e.clock = .8; e.lx = Math.sin(e.yaw); e.lz = Math.cos(e.yaw); e.tick = 0; Sound.whoosh(far); }
  } else if (e.state === 'charge') {                        // straight ahead, through anything a saw can cut
    const bx = e.x, bz = e.z;
    World.move(e, dt, e.lx, e.lz, 72, false);
    e.swing = 1; e.walk += dt * 26;
    if ((e.tick -= dt) < 0) {
      e.tick = .07;
      const p = front(e, e.half + 1.2, 2.2);
      G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r: 2.4, d: [e.lx, .1, e.lz], force: .5, chance: 1, only: 2.5 });
      Fx.burst(p, 2, { c: [1, .8, .35], speed: 20, up: 6, life: .3, size: .2 });
    }
    if (far < reach + 1 && Math.abs(dy) < 6 && e.bite <= 0 && !P.dead) { e.bite = 1; G.hurt(15, e, 'saw'); P.vx += e.lx * 30; P.vz += e.lz * 30; }
    if ((e.clock -= dt) <= 0 || (Math.hypot(e.x - bx, e.z - bz) < 20 * dt && e.clock < .65)) { e.state = 'rest'; e.clock = rand(.9, 1.3); }
  } else if (e.state === 'rest') {                          // the saw runs down
    stand(e, dt);
    e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 3);
    if ((e.clock -= dt) <= 0) { e.state = 'move'; e.wait = rand(.8, 2); }
  } else {
    // Closing in: each of a pack comes from its own side.
    const out = clamp((far - 16) / 30, 0, 1) * 14 * e.side;
    if (go(e, dt, P.x - dz / far * out, P.z + dx / far * out, T.speed) > 1.2 && (e.tick -= dt) < 0) { e.tick = .4; const p = front(e, e.half + 1, 2); G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r: 2, d: [Math.sin(e.yaw), .1, Math.cos(e.yaw)], force: .4, chance: .9, only: 2.5 }); }
    if (far < 38 && far > 7 && e.sees && e.wait < 0 && Math.abs(dy) < 8 && e.ground) { e.state = 'wind'; e.clock = .55; Sound.charge(far); }
    else if (far < reach && Math.abs(dy) < 6 && e.bite <= 0 && !P.dead) { e.bite = .8; G.hurt(7, e, 'saw'); }
  }
};

// The model: a low wedge of plate on four legs, one orange eye slit, and a saw as tall as itself out in front.
const leg = (s, z) => ({ at: [3 * s, 3, z], fill: Models.side(s, set => { set.box(0, 0, -1, 2, 1, 0, C.steel2); set.box(2, -1, -1, 3, 1, 0, C.steel); set.box(3, -3, -1, 3, -2, 0, C.dark); }) });
Models.MODELS.scrapper = Models.build(.5, [
  { at: [0, 4, 0], fill: set => {
    set.box(-3, -1, -5, 3, 1, 3, (x, y, z) => (z + 20) % 4 === 0 ? C.steel : C.steel2);
    set.box(-2, 2, -4, 2, 2, 1, C.steel); set.box(-1, 3, -3, 1, 3, -1, C.rust);
    set.box(-2, 1, 4, 2, 1, 4, C.orange, 1);                                   // the eye
    set.box(-3, -1, 4, 3, 0, 4, C.dark); set.box(-1, 0, 5, -1, 1, 6, C.dark); set.box(1, 0, 5, 1, 1, 6, C.dark);      // the fork that carries the saw
    for (const x of [-2, 2]) set(x, 0, -6, C.orange, 1);
    set.box(0, 4, -2, 0, 6, -2, C.dark); set(0, 7, -2, C.red, 1);              // the mast
  } },
  { at: [0, 4, 8], fill: set => {                                               // the saw: a disc on edge
    for (let y = -4; y <= 4; y++) for (let z = -4; z <= 4; z++) { const r = y * y + z * z; if (r <= 17) set(0, y, z, r >= 13 ? C.plate : r <= 1 ? C.orange : (y + z + 20) % 3 === 0 ? C.steel : C.steel2, r <= 1 ? 1 : 0); }
  } },
  leg(1, 2), leg(-1, 2), leg(1, -4), leg(-1, -4)
]);
Models.RIGS.scrapper = a => {
  const s = Math.sin(a.walk) * a.swing * .8, bob = Math.abs(Math.sin(a.walk * 2)) * .3 * a.swing, down = a.state === 'wind' ? -.5 : 0;
  return [[down * .15, 0, 0, 0, bob + down, 0], [a.spin || 0, 0, 0, 0, bob + down, 0], [s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [s, 0, 0, 0, bob, 0]];
};
})();
