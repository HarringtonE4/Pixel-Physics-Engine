// Level two's own machine: the scrapper. The fabricators aboard the Meridian build them to take the ship apart, and they hunt in packs.
// Nothing on a deck stops one: it drives up and over crates, barriers, containers and ledges.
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

// A scrapper drives up and over what is in its way: anything up to ten cubes high that has room on top for it. Called after it
// has tried to move. fx, fz: the way it is trying to go.
const CLIMB = 10;
function climb(e, dt, fx, fz) {
  if (e.upTo) {
    e.vy = 0; e.y = Math.min(e.upTo, e.y + 34 * dt);
    if (e.y < e.upTo && !World.touches(e, e.x, e.y, e.z)) return true;
    const x = e.x + e.ux * .8, z = e.z + e.uz * .8;                         // over the edge and on
    if (e.y >= e.upTo && !World.touches(e, x, e.y, z)) { e.x = x; e.z = z; }
    e.upTo = 0; e.stuck = e.jam = 0;
    return false;
  }
  if (e.stuck < .12 || !e.ground) return false;
  const l = Math.hypot(fx, fz);
  if (l < .1) return false;
  const ux = fx / l, uz = fz / l, Y = Math.floor(e.y);
  for (let k = 1; k <= CLIMB; k++) {
    if (World.touches(e, e.x, Y + k, e.z)) return false;                     // something overhead
    if (World.touches(e, e.x + ux * 1.2, Y + k, e.z + uz * 1.2)) continue;
    if (k <= e.step) return false;                                          // a step it takes anyway
    e.upTo = Y + k + .05; e.ux = ux; e.uz = uz; e.stuck = 0;
    return true;
  }
  return false;
}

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
    Enemies.trample(e, e.half + 1, 20, 30, [e.lx, e.lz]);      // and whatever of its own pack is in the way
    if (far < reach + 1 && Math.abs(dy) < 6 && e.bite <= 0 && !P.dead) { e.bite = 1; G.hurt(30, e, 'saw'); P.vx += e.lx * 30; P.vz += e.lz * 30; }
    if ((e.clock -= dt) <= 0 || (Math.hypot(e.x - bx, e.z - bz) < 20 * dt && e.clock < .65)) { e.state = 'rest'; e.clock = rand(.9, 1.3); }
  } else if (e.state === 'rest') {                          // the saw runs down
    stand(e, dt);
    e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * 3);
    if ((e.clock -= dt) <= 0) { e.state = 'move'; e.wait = rand(.8, 2); }
  } else {
    // Closing in: each of a pack comes from its own side.
    const out = clamp((far - 16) / 30, 0, 1) * 14 * e.side, bx = e.x, bz = e.z;
    const held = go(e, dt, P.x - dz / far * out, P.z + dx / far * out, T.speed);
    if (climb(e, dt, Math.sin(e.yaw), Math.cos(e.yaw))) { e.walk += dt * 20; e.swing = 1; return; }
    if (held > 1.2 && (e.tick -= dt) < 0) { e.tick = .4; const p = front(e, e.half + 1, 2); G.cmds.push({ k: 'smash', x: p[0], y: p[1], z: p[2], r: 2, d: [Math.sin(e.yaw), .1, Math.cos(e.yaw)], force: .4, chance: .9, only: 2.5 }); }
    if (far < 38 && far > 7 && e.sees && e.wait < 0 && Math.abs(dy) < 8 && e.ground) { e.state = 'wind'; e.clock = .55; Sound.charge(far); }
    else if (far < reach && Math.abs(dy) < 6 && e.bite <= 0 && !P.dead) { e.bite = .8; G.hurt(14, e, 'saw'); }
  }
};

// The overseer: what the machines aboard answer to. It stands bolted to a plinth in the middle of the crown, the round room over the bridge.
// It is plated: acid, blasts and the pulse strip the plate, electricity does it double harm, bullets ring off until the plate is gone.
// Three attacks, each with its own warning, and each asking something different of its target:
//   the beam: a thin line first, then a cutting beam that follows its target, in height too: standing, crouched or behind a
//     console makes no difference (it cuts through whatever it crosses). It turns slowly: run across it, close in.
//   the ring: its plates spin up, then a ring of current runs out along the deck. Jump it, or be up off the deck.
//   the mortars: its masts light, then shells come down on red marks, over any cover. Move off the marks.
// And it calls scrappers. Under half its health everything comes faster: two rings, five shells.
TYPES.overseer = {
  name: 'The overseer', hp: 900, shield: 0, armor: .9, speed: 0, half: 4.6, tall: 13, step: 0, jump: 0, pace: 0, blob: 6, gore: DARK, bits: 90, eye: 8, col: [1, .5, .1], big: true, fixed: true, boss: true, clamped: true, head: 1.4,
  bare: 'Its plate is gone. Now the gun bites.',
  onDie(e, c, far) {
    G.cmds.push({ k: 'boom', x: c[0], y: e.y + 3, z: c[2], r: 7, who: 2 }, { k: 'gibs', x: c[0], y: c[1], z: c[2], n: 50, t: DARK, wide: .7, size: 3 }, { k: 'gibs', x: c[0], y: c[1] + 3, z: c[2], n: 30, t: METAL, wide: .6, size: 2 });
    Sound.growl(far); G.shake = Math.max(G.shake, 1);
    if (G.overseerDown) G.overseerDown(e);
  }
};
WEAK.overseer = 'shock';
const BEAM_UP = 7.5;                                           // how high above its foot the beam leaves it
const RING_SPEED = 34, RING_OUT = 48, RING_HIGH = 2.6;         // the ring: cubes a second, how far it runs, how high above the deck it reaches
BRAINS.overseer = (e, dt, P, dx, dz, far) => {
  if (!e.set) { e.set = true; e.plate = e.topPlate = 320; e.state = 'rest'; e.clock = 2.5; e.call = 8; e.pitch = 0; e.rings = []; e.sawAt = -99; e.last = ''; e.again = 0; }
  stand(e, dt);
  const hot = e.hp < e.top * .5, beam = e.state === 'beam';
  if (e.sees) e.sawAt = G.time;
  e.spin = (e.spin || 0) + dt * (beam ? 5 : e.state === 'windR' ? 9 : 1);
  e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), dt * (beam ? .5 : e.state === 'warn' ? .9 : 1.6));
  // The eye follows its target up and down as well: there is no ducking under the beam.
  const want = clamp(Math.atan2(P.y + P.tall * .55 - (e.y + BEAM_UP), Math.max(4, far - 5)), -1, .6), turn = dt * (beam ? .5 : 1.6);
  e.pitch += clamp(want - e.pitch, -turn, turn);
  e.clock -= dt;
  const cp = Math.cos(e.pitch), d = [Math.sin(e.yaw) * cp, Math.sin(e.pitch), Math.cos(e.yaw) * cp], o = [e.x + Math.sin(e.yaw) * 5, e.y + BEAM_UP, e.z + Math.cos(e.yaw) * 5];
  if (e.state === 'warn' || beam) {
    const h = World.ray(o, d, 110), t = h ? h.t : 110, end = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    if (e.state === 'warn') {
      Fx.beam(o, end, [1, .3, .1], .06, 1);
      if (e.clock < 0) { e.state = 'beam'; e.clock = 4; e.tick = 0; Sound.zap(far); }
    } else {
      Fx.beam(o, end, [1, .5, .15], .5, 2.6); Fx.beam(o, end, [1, .95, .75], .18, 3); Fx.glow(end, 26, [2.4, 1, .3]);
      if ((e.tick -= dt) < 0) {                                // it cuts what it lands on
        e.tick = .08;
        if (h && !(G.mission && G.mission.spared && G.mission.spared(h.c))) G.cmds.push({ k: 'smash', x: end[0], y: end[1], z: end[2], r: 1.7, d, force: .5, chance: 1, only: .92 }, { k: 'burn', c: h.c, n: h.n }, { k: 'act', what: 'cut', c: h.c, d, r: 1.7 });      // metal too: there is nothing aboard to hide behind
      }
      // The player is hit when the line passes through any part of them, head to foot.
      const along = (P.x - o[0]) * d[0] + (P.y + P.tall / 2 - o[1]) * d[1] + (P.z - o[2]) * d[2], q = [o[0] + d[0] * along, o[1] + d[1] * along, o[2] + d[2] * along];
      if (along > 0 && along < t + 1 && Math.hypot(q[0] - P.x, q[2] - P.z) < P.half + .8 && q[1] > P.y - .4 && q[1] < P.y + P.tall + .4 && !P.dead) {
        G.hurt(40 * dt, e, 'fire');
        GAME.tipOnce('eye', 'The cutting beam', 'It follows you up and down as well as side to side, and it cuts through whatever you stand behind. It turns slowly: run across it, and the nearer you are the further behind it falls.');
      }
      Enemies.beamOthers(e, o, d, t, 40 * dt, 'fire', .8);      // and the scrappers it called
      if (e.clock < 0) { e.state = 'rest'; e.clock = hot ? 1.4 : 2.4; }
    }
  } else if (e.state === 'windR') {                             // the ring: its plates spin up and the deck round it lights
    Fx.glow([e.x, e.y + 2, e.z], 34, [.9, 1.5, 2.6].map(v => v * (.4 + .6 * Math.abs(Math.sin(G.time * 20)))));
    if (Math.random() < dt * 30) { const a = rand(6.283); Fx.burst([e.x + Math.cos(a) * 8, e.y + .5, e.z + Math.sin(a) * 8], 1, { c: [.6, .9, 1], speed: 16, dir: [-Math.cos(a), .2, -Math.sin(a)], wide: .1, life: .4, size: .2, g: 0 }); }
    if (e.clock < 0) { e.rings.push({ r: 5, y: e.deck || e.y }); e.again = hot ? .5 : 0; e.state = 'rest'; e.clock = hot ? 1.6 : 2.2; Sound.zap(far); Sound.thump(far); G.shake = Math.max(G.shake, far < 40 ? .4 : .1); }
  } else if (e.state === 'windM' || e.state === 'mortar') {     // the mortars: the masts light, then the shells go up one after another
    Fx.glow([e.x, e.y + 13, e.z], 22, [2.4, .8, .2].map(v => v * (.5 + .5 * Math.abs(Math.sin(G.time * 16)))));
    if (e.state === 'windM') { if (e.clock < 0) { e.state = 'mortar'; e.shells = hot ? 5 : 3; e.clock = 0; e.first = true; } }
    else if (e.clock < 0) {
      const T = clamp(far / 55, .55, .8), g = 120, a = rand(6.283), off = e.first ? 0 : rand(3, 9);          // the first on its target, the rest round it and ahead of it
      const to = [P.x + (P.vx || 0) * T * (e.first ? .5 : 1) + Math.cos(a) * off, P.y, P.z + (P.vz || 0) * T * (e.first ? .5 : 1) + Math.sin(a) * off];
      const from = [e.x + Math.sin(e.yaw) * 2, e.y + 9.5, e.z + Math.cos(e.yaw) * 2];
      G.shots.push({ kind: 'bomb', foe: true, x: from[0], y: from[1], z: from[2], vx: (to[0] - from[0]) / T, vy: (to[1] + 1 - from[1]) / T + g * T / 2, vz: (to[2] - from[2]) / T, g, life: 4, r: .7, from: e });
      G.marks.push({ p: to, r: 6.5, c: [1, .25, .1], t: T + .1 });
      Fx.burst(from, 8, { c: [1, .6, .2], speed: 20, up: 12, life: .3, size: .25 }); Sound.thump(far);
      e.first = false; e.clock = .24;
      if (--e.shells <= 0) { e.state = 'rest'; e.clock = hot ? 1.2 : 2; GAME.tipOnce('shells', 'Mortars', 'The overseer drops shells on the red marks, over any cover. Keep moving, and do not stand where you stood.'); }
    }
  } else if (e.clock < 0 && far < 120 && G.time - e.sawAt < 8) {      // what next: the ring if its target is close, else beam and mortars by turns
    const pick = far < 27 && e.last !== 'ring' ? 'ring' : e.last === 'beam' || !e.sees ? 'mortar' : 'beam';
    e.last = pick; Sound.charge(far);
    if (pick === 'ring') { e.state = 'windR'; e.clock = .9; G.marks.push({ p: [e.x, e.y, e.z], r: 12, c: [.5, .8, 1], t: .9 }); }
    else if (pick === 'mortar') { e.state = 'windM'; e.clock = .7; }
    else { e.state = 'warn'; e.clock = 1.2; }
  }
  // Rings on their way out. A ring is low: whoever is on the deck when it passes is shocked, whoever is in the air over it is not.
  if (e.again > 0 && (e.again -= dt) <= 0) { e.rings.push({ r: 5, y: e.deck || e.y }); Sound.zap(far); }
  for (let k = e.rings.length - 1; k >= 0; k--) {
    const q = e.rings[k], r0 = q.r;
    q.r += RING_SPEED * dt;
    const n = 32, c = [.55, .85, 1].map(v => v * clamp((RING_OUT - q.r) / 12, .15, 1));
    for (let a = 0; a < n; a++) {
      const a0 = a / n * 6.283, a1 = (a + 1) / n * 6.283, w = a % 2 ? .22 : -.22;
      Fx.beam([e.x + Math.cos(a0) * q.r, q.y + .7 - w, e.z + Math.sin(a0) * q.r], [e.x + Math.cos(a1) * q.r, q.y + .7 + w, e.z + Math.sin(a1) * q.r], c, .28, 2.2);
    }
    if (!q.hit && !P.dead && far >= r0 - 1 && far <= q.r + 1 && P.y < q.y + RING_HIGH && P.y > q.y - 6) {
      q.hit = true; G.hurt(28, e, 'shock'); Fx.burst([P.x, P.y + 2, P.z], 12, { c: [.6, .9, 1], speed: 18, up: 6, life: .35, size: .2 });
      GAME.tipOnce('ring', 'The ring', 'A ring of current runs out along the deck from the overseer. Jump as it reaches you, or be up on something.');
    }
    if (q.r > RING_OUT) e.rings.splice(k, 1);
  }
  if (G.time - e.sawAt < 12 && (e.call -= dt) < 0) { e.call = hot ? 10 : 15; if (G.overseerCalls) G.overseerCalls(e); }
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
// The overseer: a drum of dark plate on a pedestal, a ring of plates that turns round it, one slit eye, three masts.
Models.MODELS.overseer = Models.build(1, [
  { at: [0, 0, 0], fill: set => {                                               // the pedestal, bolted down: it does not turn with the rest
    set.box(-4, 0, -4, 4, 0, 4, C.dark); set.box(-3, 1, -3, 3, 1, 3, C.steel); set.box(-2, 2, -2, 2, 3, 2, C.steel2);
    for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) set(x, 1, z, C.orange, 1);
  } },
  { at: [0, 4, 0], fill: set => {                                               // the drum, and the eye in its face
    set.ball(0, 4, 0, 4.4, 4.4, 4.4, (x, y, z) => (y + 20) % 3 === 0 ? C.steel : C.dark);
    set.box(-2, 3, 4, 2, 4, 4, C.orange, 1); set.box(-1, 3, 5, 1, 4, 5, C.yellow, 1);
    set.box(-1, 8, -1, 1, 9, 1, C.steel2);
    for (const [x, z] of [[-2, -2], [2, -2], [0, 2]]) { set.box(x, 9, z, x, 11, z, C.dark); set(x, 12, z, C.red, 1); }
  } },
  { at: [0, 8, 0], fill: set => {                                               // the ring of plates
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = Math.round(Math.cos(a) * 6), z = Math.round(Math.sin(a) * 6); set.box(x, -2, z, x, 2, z, C.plate); set(x, 0, z, C.orange, 1); }
  } }
]);
Models.RIGS.overseer = a => [[0, -a.yaw, 0, 0, 0, 0], [0, 0, 0, 0, Math.sin(a.t * 1.7) * .25, 0], [0, (a.spin || 0) - a.yaw, 0, 0, Math.sin(a.t * 1.7) * .25, 0]];
Models.RIGS.scrapper = a => {
  const s = Math.sin(a.walk) * a.swing * .8, bob = Math.abs(Math.sin(a.walk * 2)) * .3 * a.swing, down = a.state === 'wind' ? -.5 : 0;
  return [[down * .15, 0, 0, 0, bob + down, 0], [a.spin || 0, 0, 0, 0, bob + down, 0], [s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [-s, 0, 0, 0, bob, 0], [s, 0, 0, 0, bob, 0]];
};
})();
