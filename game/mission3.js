// Level three: the buried raider base. The Meridian has been pulled out of her jump and down onto a desert world, and what holds
// her there is somewhere under the dunes. This file is the level's "mission": its stages, who lives where, and what it does each
// frame. The map itself is built by level3.js in the worker; places3.js says where things are.
(() => {
const { G, say, tipOnce } = GAME;
const L = LEVEL3, B = BASE3, T3 = TUBE3;
const cmd = (...m) => G.cmds.push(...m);
const UP = B.roof - 2, LOW = B.mid - 2, SUN = SHADE3_Y - 2, SHIP = SHIP3.roof - 2;      // the heights to look down from to find the upper deck, the lower deck, and the sand under a shelter

const STAGES = [
  { id: 'in', title: 'Find a way into the base', hint: 'The raiders live under the sand, out of the sun. A glass skylight stands out of the dunes to the east. Break the glass and the desert pours in after it: ride the sand down. Keep to the sun shelters on the way.' },
  { id: 'lift', title: 'Cross the Lantern Hall', hint: 'Whatever holds the ship down is deeper in. The hall runs west under the dunes to a lift, the only way to the lower deck. Red levers open hatches in the roof: the sand that comes in makes ramps and cover.' },
  { id: 'down', title: 'Ride the lift down', hint: 'The lift hangs against a hopper of sand. Its lever lets the sand out of the hopper, and the platform sinks as the hopper empties. Pull it by the door or standing on the platform.' },
  { id: 'laser', title: 'Start the mining laser', hint: 'The way east out of the Cistern is choked with sand to the roof. The raiders\' mining laser stands before it: its lever is beside it.' },
  { id: 'hold', title: 'Defend the laser', hint: 'The beam fuses the sand into a tube of glass and burns out the inside. It needs about a minute. Raiders who get a clear shot at it will knock it out, and then it has to be started again.' },
  { id: 'control', title: 'Drop the silo\'s field', hint: 'Through the tube lies the Engine Deep. The silo in the middle of it holds the heart of the snare, behind a field, and the Dredge keeps it: bullets ring off its plate until falling sand chokes it. The control room is off the east end of the gallery: stairs along the north wall go up to it.' },
  { id: 'heart', title: 'Break the heart of the snare', hint: 'The field is down. The heart stands inside the silo, a lit column in a glass case. Break the glass.' },
  { id: 'up', title: 'Ride the sand up the silo', hint: 'The snare is dead. The lever on the silo\'s wall opens its roof, and the dunes come in: stay on top of the sand and it carries you up into the daylight.' },
  { id: 'ship', title: 'Get back to the Meridian', hint: 'She lies at the west end of the dunes. Her helm is on the bridge, in the bow. Keep to the shelters: the sun has not gone anywhere.' },
  { id: 'coil', title: 'Find the drive coil', hint: 'She will not start: the raiders have taken the drive coil. Their salvage vault is at the foot of the lift shaft. The bunker off her north side has stairs down to the lift, and its lock died with the snare.' },
  { id: 'back', title: 'Bring the coil to the ship', hint: 'Fill the hopper to bring the lift up, then take the stairs back to the dunes.' },
  { id: 'launch', title: 'Hold the bridge', hint: 'The drive needs forty seconds to wake. Every raider left on this world is coming for the ship.' }
];
// Who lives where: kind, x, z, group, { from: the height to look down from, hold: stays on its spot }.
const P3 = (what, x, z, group, from, more) => [what, x, z, group, { from, top: from - 4, ...more }];
const POSTS = [
  // Sentries out of the sun under the shelters.
  P3('slinger', 252, 118, 'sun1', SUN, { hold: true }), P3('slinger', 246, 112, 'sun1', SUN), P3('slinger', 422, 122, 'sun2', SUN, { hold: true }), P3('sniper', 416, 116, 'sun2', SUN, { hold: true }),
  // Burrowers in the dunes between the shelters, and in the sand that chokes the Cistern's east end.
  P3('burrower', 205, 140, 'dune1', MAPH - 4), P3('burrower', 300, 112, 'dune2', MAPH - 4), P3('burrower', 384, 146, 'dune2', MAPH - 4),
  P3('burrower', 610, 108, 'dune3', MAPH - 4), P3('burrower', 500, 150, 'dune3', MAPH - 4), P3('burrower', 516, 110, 'plug', LOW),
  // Bonekites wheeling over the dunes: a pair on the way to the skylight, and more over the way back from the silo.
  P3('kite', 214, 176, 'kite1', MAPH - 4), P3('kite', 228, 164, 'kite1', MAPH - 4), P3('kite', 392, 92, 'kite2', MAPH - 4),
  P3('kite', 548, 176, 'kite3', MAPH - 4), P3('kite', 560, 164, 'kite3', MAPH - 4), P3('kite', 664, 172, 'kite4', MAPH - 4), P3('kite', 676, 84, 'kite4', MAPH - 4),
  // Sunbacks basking out on the open sand, well away from any shade.
  P3('sunback', 318, 162, 'bask1', MAPH - 4), P3('sunback', 600, 150, 'bask2', MAPH - 4),
  // The Lantern Hall: a watch under the skylight, a gun in the middle of the hall, the barracks terrace, and the guard on the lift.
  P3('slinger', 430, 108, 'sky', UP), P3('slinger', 424, 150, 'sky', UP), P3('pyro', 400, 128, 'sky', UP),
  P3('turret', 292, 128, 'mid', UP, { hold: true }), P3('slinger', 300, 100, 'mid', UP), P3('slinger', 282, 160, 'mid', UP),
  P3('sniper', 340, 52, 'terrace', UP, { hold: true }), P3('slinger', 318, 56, 'terrace', UP), P3('slinger', 362, 56, 'terrace', UP),
  P3('slinger', 172, 118, 'door', UP), P3('pyro', 178, 142, 'door', UP),
  // The Cistern.
  P3('slinger', 200, 110, 'foot', LOW), P3('slinger', 232, 150, 'foot', LOW), P3('slinger', 330, 128, 'pool', LOW), P3('turret', 384, 128, 'pool', LOW, { hold: true }), P3('pyro', 400, 152, 'pool', LOW),
  // The Engine Deep: the silo's keeper and its guns on the floor, a watch on the gallery, and the crew of the control room.
  P3('dredge', 700, 128, 'keeper', LOW), P3('slinger', 642, 108, 'keeper', LOW), P3('slinger', 652, 150, 'keeper', LOW), P3('turret', 724, 96, 'keeper', LOW, { hold: true }),
  P3('sniper', 800, 50, 'gallery', UP, { hold: true }), P3('slinger', 900, 52, 'gallery', UP), P3('turret', 948, 128, 'gallery', UP, { hold: true }),
  P3('slinger', 976, 114, 'control', 66), P3('slinger', 976, 142, 'control', 66)
];
// What lies about: kind, x, z, the height to look down from.
const CACHES = [
  ['medkit', 70, 150, SHIP], ['ammo', 340, 138, SUN], ['ammo', 452, 92, UP], ['medkit', 202, 162, UP], ['arc', 332, 50, UP], ['medkit', 160, 152, LOW], ['ammo', 432, 142, LOW], ['plasma', 436, 104, LOW], ['plasma', 196, 100, UP],
  ['medkit', 612, 150, LOW], ['ammo', 700, 62, LOW], ['medkit', 980, 110, 66], ['bomber', 986, 146, 66], ['ammo', 60, 128, 26], ['medkit', 30, 110, 26]
];
// Checkpoints, kept here because the decks lie over one another: x, z, name, the height to look down from, and about how high the player stands there.
const CHECKS3 = [[438, 128, 'the Lantern Hall', UP, 46], [152, 128, 'the lift', UP, 44], [152, 128, 'the Cistern', LOW, 4], [436, 112, 'the mining laser', LOW, 4], [618, 128, 'the Engine Deep', LOW, 4],
  [972, 128, 'the control room', 66, 44], [722, 128, 'the dunes over the silo', MAPH - 4, 106], [88, 168, 'the Meridian', SHIP, SHIP3.floor + 3], [52, 128, 'the vault', 26, 4]];

// Secrets, with their height because the decks lie over one another: x, y, z, how near, its name, what is there.
const SECRETS3 = [[306, 70, 48, 7, 'The quartermaster\'s shelf, up on the barracks terrace', ['bomber', 'medkit']], [147, 4, 47, 7, 'A cache in the dark corner of the Cistern', ['freezer', 'ammo']], [944, 4, 206, 8, 'A raider\'s stash under the gallery of the Deep', ['arc', 'medkit']]];

// What the worker last said.
const unseen = () => ({ leaks: [], silo: 0, sky: 0, lamps: [], lift: B.up, bin: 1, hatch: 0, chute: 0, freight: 0, tubeOn: 0, tube: 0, tubeDone: 0, heart: 1, shield: 0 }), seen = unseen();
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, inside: false, atLift: false, below: false, pulled: LEAKS3.map(() => false), pulledAt: LEAKS3.map(() => 0), dredge: 0, silo: false, skyGone: false, heat: 0, sun: false, gasp: 0, out: LANTERNS3.map(() => false), sparks: [],
  liftT: 0, doors: DOORS3.map(() => false), beams: [], buried: LEAKS3.map(() => false), started: false, laser: false, guard: 1, wave: 0, waves: 0, tube: false, shield: false, heart: false, up: false, tried: false, freight: false, coil: false, fitted: false, hold: 0, endIn: 0, checks: CHECKS3.map(() => false), secrets: SECRETS3.map(() => false), trips: 0, choked: false, carried: false, hum: 0 });
// A new journey (the level entered, or begun again after going down) forgets what the worker said about the last map: the snare's
// heart, the skylight and the lanterns are whole again until the new map says otherwise.
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); Object.assign(seen, unseen()); look(); } return M; };
const look = () => { Render.space = -1; Render.under = B.sand; };
const onLift = P => P.x >= LIFT3.x0 && P.x <= LIFT3.x1 + 1 && P.z >= LIFT3.z0 && P.z <= LIFT3.z1 + 1 && Math.abs(P.y - seen.lift) < 4;
const doorMid = [(FREIGHT3.door[0] + FREIGHT3.door[1] + 1) / 2, B.up + FREIGHT3.steps, FREIGHT3.door[2]];
const beamTip = () => [T3.x0 + seen.tube * (T3.x1 - T3.x0), L.lens[1], L.lens[2]];
// Somebody arrives and hunts at once.
function arrive(what, x, z, from) {
  const e = Enemies.spawn('raider', what, x, z, { x, z, group: 'new', from });
  e.born2 = true; Enemies.wake(e, false); e.wait = rand(.2, .8);
  return e;
}

// Nobody appears out of the air. Under the sand they come out of a guard room when its shutter goes up: they wait round the corner
// at the back of it. On the dunes they are sent down in a beam, which stands for a moment before anybody stands in it.
function fromDoor(m, n, list) {
  const d = DOORS3[n], P = G.player;
  if (!m.doors[n]) { m.doors[n] = true; cmd({ k: 'act', what: 'door', n }); Sound.door(); Fx.light([d.x, d.y + 8, doorWall3(d) - d.side * 3], 60, [2.4, .5, .3], .6); }
  list.forEach((what, k) => { const [x, z] = doorSpot3(d, k); arrive(what, x, z, d.y + 12).wait = .3 + k * .25; });
}
function beamIn(m, what, x, z, from, wait = 1.3) {
  const y = World.floorAt(x, z, from, 9), far = Math.hypot(G.player.x - x, G.player.z - z);
  m.beams.push({ what, x, y, z, from, t: wait }); G.marks.push({ p: [x, y, z], r: 3.2, c: [.5, .9, 1], t: wait }); Sound.zap(far * .6);
}
function beams(m, dt) {
  for (let k = m.beams.length - 1; k >= 0; k--) {
    const b = m.beams[k], p = [b.x, b.y, b.z], far = Math.hypot(G.player.x - b.x, G.player.z - b.z);
    Fx.beam(p, [b.x, Math.min(MAPH - 1, b.y + 60), b.z], [.55, .9, 1], .5 + Math.sin(m.t * 40) * .25, 2.4); Fx.glow([b.x, b.y + 5, b.z], 46, [.8, 1.6, 2.2]);
    if (Math.random() < dt * 30) Fx.burst([b.x, b.y + rand(0, 9), b.z], 2, { c: [.6, .95, 1], speed: 9, up: 6, life: .4, size: .2 });
    if ((b.t -= dt) > 0) continue;
    m.beams.splice(k, 1); arrive(b.what, b.x, b.z, b.from);
    Fx.burst([b.x, b.y + 5, b.z], 26, { c: [.7, .95, 1], c2: [1, 1, 1], speed: 30, up: 8, life: .5, size: .25 }); Fx.light([b.x, b.y + 5, b.z], 70, [1.4, 2.2, 2.6], .3); Sound.zap(far * .4); Sound.thump(far);
  }
}

// ---- Lanterns ----
// A lantern is a lit core in a glass case. Break the case and the core lets go: the light goes out, what is left of the glass
// flies apart, and sparks spit from the post for a few seconds. The sparks are embers: they light whatever will burn.
const rand = (a, b) => a + Math.random() * (b - a);
const lampMid = l => [l[0] + 1, l[1] + 14, l[2] + 1];
function breakLantern(n, m, P) {
  const mid = lampMid(LANTERNS3[n]), far = Math.hypot(P.x - mid[0], P.y - mid[1], P.z - mid[2]);
  m.out[n] = true;
  cmd({ k: 'fill', x: mid[0], y: mid[1], z: mid[2], r: 3.6, t: 0, only: 26 });                                   // the core is spent
  cmd({ k: 'smash', x: mid[0], y: mid[1], z: mid[2], r: 3.6, d: [0, 1, 0], force: .5, chance: 1 });               // and the rest of the glass goes
  cmd({ k: 'gibs', x: mid[0], y: mid[1], z: mid[2], n: 14, t: 12, v: [0, .35, 0], wide: .9, size: 1.5 });
  Fx.burst(mid, 44, { c: [1, .92, .55], c2: [1, .6, .2], speed: 34, up: 10, life: .8, size: .22 }); Fx.light(mid, 60, [2.6, 1.9, .9], .45);
  Sound.hit('glass', far * .25); Sound.zap(far * .5);
  m.sparks.push({ p: mid, t: rand(2.5, 4), next: 0 });
  if (far < 70) tipOnce('lantern', 'Lanterns', 'A lantern is a lit core in a glass case. Break the glass and it goes out in a shower of sparks, which light anything that burns. The dark is cover for both sides.');
}

const mission = {
  files: ['places3.js', 'props3.js', 'level3.js', 'sim.js'],
  tall: true,                                                  // the map is twice as high as the others: the page loads afresh for it
  PLACES: L, STAGES, POSTS, AMBUSHES: [], CACHES, CHECKS: [], SECRETS: [],
  lead: 'Level three. Something has pulled the Meridian out of her jump and down onto a desert world. The raiders\' base lies under the dunes, out of the sun: two decks under a roof of rock, with the desert lying on the roof. Find what holds the ship, break it, and get her off the sand.',
  loading: 'Loading the desert',
  intro: ['The Meridian', 'She is down and held. Out through the broken window lie the dunes, and a sun that burns through a suit in seconds: keep to the shade.'],
  space: -1,
  orbit: [120, 110, 160, 64, 127],                             // the title screen's camera: round the ship's bow on the dunes
  traits: { 1: ['Bedrock', 'the rock the base is cut from: nothing breaks it'], 4: ['Sand', 'it slides to rest at a slope you can walk up'], 19: ['Glass', 'it holds the desert up until somebody breaks it'], 26: ['Lantern', 'a lit core in a glass case: break the glass and it goes out in sparks'] },

  enter() { M = null; G.dredgeDown = () => say('The Dredge is down', 'Nothing stands between you and the silo now.', 5); Object.assign(seen, unseen()); look(); },
  leave() { Render.under = 0; },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    const a = 1 + k[0], lamps = k[a + 2], o = a + 3 + lamps;
    seen.leaks = k.slice(1, a); seen.silo = k[a]; seen.sky = k[a + 1]; seen.lamps = k.slice(a + 3, o);
    [seen.lift, seen.bin, seen.hatch, seen.chute, seen.freight, seen.tubeOn, seen.tube, seen.tubeDone, seen.heart, seen.shield] = k.slice(o, o + 10);
  },

  usable(P, near) {
    const m = state(), at = (v, r = 7) => near(v, r) && Math.abs(P.y - v[1]) < 10;
    for (let n = 0; n < LEAKS3.length; n++) if (!m.pulled[n] && at(LEAKS3[n].lever)) return ['leak' + n, 'Open the sand hatch'];
    if (m.liftT <= 0 && (onLift(P) || LIFTPOSTS3.some(v => at(v)))) return seen.hatch ? ['liftup', 'Fill the hopper: lift up'] : ['liftdown', 'Empty the hopper: lift down'];
    if (!m.tube && !m.laser && at(L.laser, 8)) return ['laser', m.started ? 'Start the laser again' : 'Start the mining laser'];
    if (!m.shield && at(L.control, 8)) return ['shield', 'Drop the silo\'s field'];
    if (!m.silo && at(L.siloLever)) return m.heart ? ['silo', 'Open the silo\'s roof'] : ['', 'The snare holds the roof shut while its heart is whole.'];
    if (!m.freight && near(doorMid, 9) && Math.abs(P.y - doorMid[1]) < 10) return m.heart || P.z < doorMid[2] - 1 ? ['freight', 'Open the bunker door'] : ['', 'Locked. The lock runs off the snare.'];
    if (P.y > B.sand && near(L.ramp, 11)) {
      if (!m.heart) return ['', 'The snare holds her down. Its heart is somewhere under the sand.'];
      if (!m.tried) return ['try', 'Start the Meridian'];
      if (!m.fitted) return m.coil ? ['fit', 'Fit the drive coil'] : ['', 'No drive coil. The raiders\' salvage vault is at the foot of the lift shaft.'];
    }
    if (!m.coil && at(L.coil, 8)) return m.tried ? ['coil', 'Take the drive coil'] : ['', 'A drive coil, pulled out of some ship. The raiders strip whatever they bring down.'];
    return null;
  },
  use(id) {
    const m = state(), P = G.player;
    if (id.startsWith('leak')) {
      const n = +id.slice(4);
      m.pulled[n] = true; m.pulledAt[n] = m.t; cmd({ k: 'act', what: 'leak', n });
      Sound.door(); say('', 'The hatch is open. The desert is coming in.', 3);
      tipOnce('leak', 'Sand', 'Sand slides until it lies at a slope you can walk up. A heap under a hatch grows until the dune above has emptied into it: against a wall or a ledge it becomes a ramp.');
    } else if (id === 'liftdown' || id === 'liftup') {
      const up = id === 'liftup';
      m.liftT = 1.5; cmd({ k: 'act', what: 'lift', up }); Sound.door();
      say('', up ? 'The chute in the roof is open. The hopper is filling, and the lift comes up as it fills.' : 'The hopper is emptying. The lift goes down as the sand runs out.', 4);
      tipOnce('lift', 'The lift', 'The platform hangs against a hopper of sand on the far side of the shaft. Full, the hopper holds the platform up. Empty it and the platform sinks; fill it again from the dunes and it rises. The bar shows how full the hopper is.');
    } else if (id === 'laser') {
      const first = !m.started;
      m.laser = true; m.started = true; m.guard = 1; if (first) m.wave = 5;
      cmd({ k: 'act', what: 'laser', on: true }); Sound.charge(0); Sound.door();
      say(first ? 'The laser is cutting' : 'Cutting again', first ? 'About a minute to melt a way through. The whole Cistern can hear it: keep the raiders off it.' : 'Keep them off it.', 5);
    } else if (id === 'shield') {
      m.shield = true; cmd({ k: 'act', what: 'shield' }); Sound.door(); Sound.pickup();
      say('The field is down', 'The silo\'s door is open, on the floor of the Deep, on its west side.', 5);
      for (const e of G.enemies) if (e.idle && e.post && e.post.group === 'keeper') e.wakeIn = rand(.5, 3);
    } else if (id === 'silo') {
      m.silo = true; cmd({ k: 'act', what: 'silo' });
      Sound.door(); say('The silo is filling', 'Stay on top of the sand and it carries you up to the dunes.', 5);
    } else if (id === 'freight') {
      m.freight = true; cmd({ k: 'act', what: 'freight' }); Sound.door();
      if (P.z >= doorMid[2] - 1) say('', 'The bunker is open. Stairs go down from it to the lift.', 4);
    } else if (id === 'try') {
      m.tried = true; Sound.charge(0); Sound.alarm();
      say('She will not start', 'The drive coil is gone: the raiders have had it out of her. Their salvage vault is at the foot of the lift shaft. The bunker beside her leads down.', 8);
      for (const [what, x, z] of [['slinger', 62, 110], ['slinger', 62, 146], ['pyro', 44, 128]]) Enemies.spawn('raider', what, x, z, { x, z, group: 'vault', from: 26 }).born2 = true;
    } else if (id === 'coil') {
      m.coil = true; Sound.pickup(); cmd({ k: 'fill', x: L.coil[0], y: L.coil[1] + 4, z: L.coil[2], r: 4, t: 0, only: 26 });
      say('Drive coil', 'Heavy, and warm. Fill the hopper to bring the lift up, and take the stairs back to the ship.', 6);
    } else if (id === 'fit') {
      m.fitted = true; m.hold = 40; m.wave = 3; Sound.pickup(); Sound.alarm();
      say('The coil is in', 'The drive needs forty seconds to wake. The raiders have seen it. Hold the bridge.', 6);
    }
    return true;
  },

  // The stages that are behind the player.
  done(P) {
    const m = state();
    if (!m.carried) {                                          // what was brought down from level two
      m.carried = true;
      if (G.carry && G.time < 1) { P.alt = G.carry.alt ? { ...G.carry.alt } : null; P.nades = Math.max(P.nades, G.carry.nades || 0); P.oil = Math.max(P.oil, G.carry.oil || 0); G.has.heavy = !!G.carry.heavy; }
    }
    if (!G.opened) { G.opened = true; G.intro = false; }
    if (P.y < B.roof - 2) m.inside = true;
    if (m.inside && P.y < B.roof - 2 && (P.x < 150 || P.y < B.mid)) m.atLift = true;
    if (m.inside && P.y < B.mid - 6) m.below = true;
    if (m.heart && P.y >= B.sand + 6) m.up = true;
    return [m.inside, m.atLift, m.below, m.started, m.tube, m.shield, m.heart, m.up, m.tried, m.coil, m.fitted];
  },
  goal(S, P) {
    const m = state(), id = S.id, low = P.y < B.mid, out = P.y >= B.sand - 2;
    const lift = { p: [LIFT3.x1 + 6, (low ? B.low : B.up) + 6, 128], label: 'Lift' }, bunker = { p: [doorMid[0], doorMid[1] + 5, doorMid[2]], label: 'Bunker' };
    if (id === 'in') return { p: L.skylight, label: 'Skylight' };
    if (id === 'lift' || id === 'down') return lift;
    if (id === 'laser' || id === 'hold') return { p: [L.laser[0], L.laser[1] + 6, L.laser[2]], label: 'Mining laser' };
    if (id === 'control') return low && P.x < T3.x1 ? { p: [T3.x1, B.low + 6, 128], label: 'Tube' } : low ? { p: [STAIRS3B.x0, B.low + 6, 66], label: 'Stairs' } : { p: [L.control[0], L.control[1] + 6, L.control[2]], label: 'Control room' };
    if (id === 'heart') return low ? { p: L.heart, label: 'Heart of the snare' } : { p: [STAIRS3B.x0 + 30, B.up - 8, 66], label: 'Stairs down' };
    if (id === 'up') return { p: [L.siloLever[0], L.siloLever[1] + 6, L.siloLever[2]], label: m.silo ? 'Ride the sand' : 'Silo lever' };
    if (id === 'ship') return { p: [L.ramp[0], L.ramp[1] + 6, L.ramp[2]], label: 'The Meridian' };
    if (id === 'coil') return out ? bunker : low ? { p: [L.coil[0], L.coil[1] + 5, L.coil[2]], label: 'Drive coil' } : lift;
    if (id === 'back') return out ? { p: [L.ramp[0], L.ramp[1] + 6, L.ramp[2]], label: 'The Meridian' } : low || P.x > 150 ? lift : bunker;
    if (id === 'launch') return { p: [L.ramp[0], L.ramp[1] + 6, L.ramp[2]], label: 'Hold here' };
    return null;
  },
  note() {
    const m = state(), id = STAGES[G.stage].id;
    return id === 'hold' ? `Tube  ${Math.round(seen.tube * 100)}%` : '';
  },

  tick(dt, P) {
    const m = state();
    m.t += dt; m.liftT -= dt;
    if (G.phase === 'intro' && Math.hypot(P.x - L.start[0], P.z - L.start[2]) > 30) G.phase = 'out';
    if (seen.sky && !m.skyGone) {                              // the skylight has shattered: the desert goes in after it
      m.skyGone = true;
      const far = Math.hypot(P.x - L.skylight[0], P.z - L.skylight[2]);
      Sound.hit('glass', far * .2); Sound.boom(4, far); G.shake = Math.max(G.shake, far < 60 ? .5 : .15);
      Fx.burst(L.skylight, 50, { c: [.84, .93, .95], speed: 30, up: 10, life: .9, size: .3, glow: 0 });
      if (!m.inside) say('The skylight has gone', 'The desert is pouring into the hall below. Go down with it.', 5);
      for (const e of G.enemies) if (e.idle && e.post && e.post.group === 'sky') e.wakeIn = rand(1, 4);
    }
    // How far the player has got: places noted in passing, on the deck they belong to, when nothing is on the player's heels.
    CHECKS3.forEach((c, n) => {
      if (m.checks[n] || Math.hypot(c[0] - P.x, c[1] - P.z) > 18 || Math.abs(P.y - c[4]) > 12 || G.enemies.some(e => !e.idle && e.far < 45)) return;
      m.checks[n] = true; G.check = c.slice(0, 4);                // nobody comes back at one now: it only tells the end screen how far the player got
    });
    if (G.enemies.some(e => e.type === 'burrower' && !e.idle && e.far < 60)) tipOnce('burrower', 'Burrower', 'It swims under loose sand, where bullets cannot reach it, and comes up under whoever walks there. After it bites it lies in the open for a few seconds: hit it then. A blast or the kinetic pulse throws it out of the sand. It cannot follow onto rock.');
    if (G.enemies.some(e => e.type === 'kite' && !e.idle && e.far < 70)) tipOnce('kite', 'Bonekite', 'A glider of the dunes, bleached white by the sun. It circles overhead, hangs for a moment with a screech, and then stoops in a straight line. Step aside as it comes and it goes past, or into the sand, where it lies stunned. It will not follow you under the ground. It burns like paper.');
    if (G.enemies.some(e => e.type === 'sunback' && !e.idle && e.far < 80)) tipOnce('sunback', 'Sunback', 'A lizard of the dunes, on nobody\'s side. It goes for the warmest thing it can see: a flame thrower first, then whoever has been longest in the sun. Keep your suit cool in the shade and it would sooner eat a raider.');
    SECRETS3.forEach(([x, y, z, r, name, loot], k) => {
      if (m.secrets[k] || Math.hypot(P.x - x, P.z - z) > r || Math.abs(P.y - y) > 8) return;
      m.secrets[k] = true; Sound.ui();
      say('Secret found', name + '. ' + m.secrets.filter(Boolean).length + ' of ' + SECRETS3.length + '.', 4);
      loot.forEach((kind, n) => G.drop(kind, x + (n ? 3 : -3), y + 1, z));
    });
    // ---- The Dredge ----
    // Sand falling on its back chokes it: under a hatch that is still pouring it stands and coughs, and can be hurt.
    const boss = G.enemies.find(e => e.type === 'dredge' && !e.dead && !e.idle);
    m.boss = boss || null;
    if (boss) {
      tipOnce('dredge', 'The Dredge', 'The raiders\' sand miner. Its plate turns bullets. Four red levers on the floor of the Deep each open a hatch in the roof: catch it under one as it opens and the falling sand takes a quarter of its strength, and while it chokes on the sand bullets hurt it. It rams, it slams, it drags you to it with its intakes, and it throws shells: the ring a slam sends out along the floor can be jumped.');
      if (!(boss.choke > 0) && m.t > m.dredge) for (let n = 0; n < LEAKS3.length; n++) {
        const l = LEAKS3[n];
        if (!m.pulled[n] || m.t - m.pulledAt[n] > 40 || Math.abs(boss.y - l.lever[1]) > 20 || Math.hypot(boss.x - l.x, boss.z - l.z) > 11) continue;
        boss.choke = 8; m.choked = true; m.dredge = m.t + 14; Sound.growl(boss.far);
        if (!m.buried[n] && m.t - m.pulledAt[n] < 25) {          // caught under the hatch while the sand is still coming down: once for each hatch
          m.buried[n] = true; Sound.boom(5, boss.far); G.shake = Math.max(G.shake, .5);
          Fx.burst([boss.x, boss.y + 10, boss.z], 60, { c: [.86, .68, .36], speed: 30, up: 16, life: 1, size: .4, glow: 0 });
          Enemies.damage(boss, boss.top * .25, [0, -1, 0], null, 'sand');
          if (!boss.dead) say('The Dredge is buried', 'A dune has come down on it: a quarter of its strength is gone. Hit it while it chokes.', 5);
        } else say('The Dredge is choking', 'Sand is in its intakes. Hit it now.', 4);
        break;
      }
    }
    // ---- The snare ----
    // While its heart is whole the tower over the silo holds the ship in a beam.
    if (!m.heart) {
      if (P.y >= B.sand - 4) Fx.tracer(L.tower, [60, SHIP3.roof + 2, SHIP3.zc], [.75, .5, 1], 1.4 + Math.sin(m.t * 9) * .3, .05);
      if (seen.heart < .8) {
        m.heart = true;
        const h = L.heart, far = Math.hypot(P.x - h[0], P.y - h[1], P.z - h[2]);
        cmd({ k: 'fill', x: h[0], y: h[1], z: h[2], r: 7, t: 0, only: 26 }, { k: 'smash', x: h[0], y: h[1], z: h[2], r: 7, d: [0, 1, 0], force: .6, chance: 1 }, { k: 'gibs', x: h[0], y: h[1], z: h[2], n: 30, t: 12, v: [0, .4, 0], wide: 1, size: 1.5 });
        Fx.burst(h, 70, { c: [.8, .6, 1], c2: [1, .9, .6], speed: 40, up: 12, life: 1, size: .3 }); Fx.light(h, 90, [2, 1.4, 2.6], .8);
        Sound.boom(6, far); Sound.zap(far * .3); G.shake = Math.max(G.shake, far < 60 ? .8 : .3);
        say('The snare is dead', 'Nothing holds the ship now. The lever on the silo\'s wall opens the roof: ride the sand up.', 7);
      }
    }
    // ---- The mining laser ----
    if (seen.tubeDone && !m.tube) {
      m.tube = true; m.laser = false; Sound.pickup();
      say('The tube is through', 'A way of glass through the sand, into the Engine Deep.', 6);
    }
    if (m.laser && !m.tube) {
      const tip = beamTip(), far = Math.hypot(P.x - tip[0], P.y - tip[1], P.z - tip[2]);
      Fx.tracer(L.lens, tip, [1, .55, .2], .55 + Math.sin(m.t * 30) * .15, .05); Fx.glow(tip, 70, [2.6, 1.3, .5]);
      if (Math.random() < dt * 20) Fx.burst(tip, 3, { c: [1, .8, .4], c2: [1, .4, .1], speed: 20, up: 6, life: .5, size: .2 });
      if ((m.hum -= dt) < 0) { m.hum = .9; Sound.charge(far * .5 + 10); }
      // Raiders with a clear shot at it wear it down, and at nothing it trips out.
      let n = 0;
      for (const e of G.enemies) if (!e.dead && !e.idle && e.type === 'raider' && e.y < B.mid && Math.hypot(e.x - L.lens[0], e.z - L.lens[2]) < 75 && World.sees(Enemies.chest(e), L.lens)) n++;
      m.guard = Math.max(0, Math.min(1, m.guard + (n ? -dt * .025 * n : dt * .05)));
      if (m.guard <= 0) {
        m.laser = false; m.trips++; cmd({ k: 'act', what: 'laser', on: false }); Sound.alarm();
        say('The laser is out', 'They have knocked it out. Start it again at its lever.', 5);
      }
      // They come in from the west end of the Cistern, a few at a time.
      if ((m.wave -= dt) < 0 && G.enemies.filter(e => e.born2 && !e.dead).length < 6) {
        m.wave = 13; m.waves++;
        const list = [['slinger', 'slinger', 'slinger'], ['slinger', 'pyro', 'slinger'], ['slinger', 'sniper', 'slinger'], ['pyro', 'slinger', 'slinger']][m.waves % 4];
        fromDoor(m, m.waves % DOORS3.length, list);
        if (m.waves === 1) say('Raiders', 'The guard rooms along the Cistern\'s walls are opening. They are coming for the laser.', 4);
      }
    }
    beams(m, dt);
    // ---- The vault and the coil ----
    if (!m.coil && P.x < 100 && P.y < B.mid) Fx.glow([L.coil[0], L.coil[1] + 5, L.coil[2]], 40, [.5, 1.6, 2]);
    // ---- Holding the bridge ----
    if (m.fitted && m.hold > 0) {
      m.hold -= dt;
      if ((m.wave -= dt) < 0) {
        m.wave = 9; m.waves++;
        // They are sent down onto the sand off her bow and by the bunker on her north side, by turns.
        const list = [['slinger', 'slinger', 'pyro'], ['slinger', 'sniper', 'slinger'], ['slinger', 'slinger', 'slinger']][m.waves % 3], bow = m.waves % 2;
        if (G.enemies.filter(e => e.born2 && !e.dead).length + m.beams.length < 7) list.forEach((what, k) => bow ? beamIn(m, what, 146 + k * 7, 152 + k * 14 + rand(-4, 4), MAPH - 4, 1.3 + k * .25) : beamIn(m, what, 84 + k * 9, 118 + rand(-3, 3), MAPH - 4, 1.3 + k * .25));
        if (m.waves === 1) tipOnce('beam', 'Teleport beams', 'Out here the raiders are sent down in a beam. The beam stands on the sand for a moment before anybody is in it: that is where to aim.');
      }
      if (m.hold <= 0) { m.hold = 0; m.endIn = 4; say('Lift off', 'The Meridian is coming out of the sand.', 5); Sound.charge(0); Sound.door(); G.shake = Math.max(G.shake, .8); G.god = true; }
    }
    if (m.endIn > 0) { m.endIn -= dt; G.shake = Math.max(G.shake, .4); if (m.endIn <= 0) { m.endIn = 0; G.god = false; GAME.finish(true); } }
    // ---- The sun ----
    // On the dunes the suit soaks up the sun: about twelve seconds of it, and then it burns. Any shade stops the clock, and so does
    // the base. Shade is whatever stands between the player's head and the sun.
    const head = [P.x, P.y + P.tall - 1, P.z], s = G.sun;
    m.sun = P.y >= B.sand - 2 && !P.dead && World.sees(head, [head[0] + s[0] * 60, head[1] + s[1] * 60, head[2] + s[2] * 60]);
    m.heat = Math.max(0, Math.min(1, m.heat + (m.sun ? dt / 12 : -dt / 4)));
    if (m.sun && m.heat > .45) tipOnce('sun', 'The sun', 'Out here your suit takes about twelve seconds of sun before it starts to burn. Shade cools it again. The sun is high, so only something overhead will do: the raiders\' sun shelters, the tower, or the base itself.');
    if (m.heat >= 1 && m.sun) { G.hurt(15 * dt, null, 'sun'); if ((m.gasp -= dt) < 0) { m.gasp = 1.1; Sound.hurt(); } }
    // ---- Lanterns ----
    for (let n = 0; n < LANTERNS3.length; n++) if (!m.out[n] && seen.lamps[n] < .8) breakLantern(n, m, P);
    for (let k = m.sparks.length - 1; k >= 0; k--) {           // a broken one spits for a moment
      const q = m.sparks[k];
      if ((q.next -= dt) < 0) {
        q.next = rand(.08, .35);
        Fx.burst(q.p, 5, { c: [1, .92, .55], c2: [.7, .85, 1], speed: 22, up: 6, life: .5, size: .18 }); Fx.light(q.p, 34, [1.8, 1.4, .8], .1);
        if (Math.random() < .3) cmd({ k: 'gibs', x: q.p[0], y: q.p[1], z: q.p[2], n: 2, t: 12, v: [0, .25, 0], wide: .7, size: 1 });
        if (Math.random() < .4) Sound.zap(Math.hypot(P.x - q.p[0], P.z - q.p[2]) * .6);
      }
      if ((q.t -= dt) < 0) m.sparks.splice(k, 1);
    }
    // The lanterns nearest the eye light what is round them.
    const e = GAME.cam.eye, far = l => Math.hypot(l[0] - e[0], (l[1] + 14 - e[1]) * 2, l[2] - e[2]);
    const near = LANTERNS3.filter((l, n) => !m.out[n] && World.mat(l[0], l[1] + 13, l[2]) === 26).sort((a, b) => far(a) - far(b)).slice(0, 5);
    for (const l of near) Fx.glow([l[0] + 1, l[1] + 15, l[2] + 1], 84, [2.1, 1.4, .66]);
    const heat = Math.max(0, Math.min(1, G.enemies.filter(e => !e.idle && !e.dead && e.far < 90).length / 5 + (m.hold > 0 || (m.laser && !m.tube) ? .5 : 0)));
    Sound.music(G.state === 'play', heat);
  },

  ending(won, clock) {
    const m = state();
    // The rating: quick, unhurt, thorough, a point for keeping the laser running, and one for choking the Dredge. Nine to be had.
    const found = m.secrets.filter(Boolean).length, mins = G.time / 60;
    const points = (mins < 16 ? 2 : mins < 26 ? 1 : 0) + (G.downs === 0 ? 2 : G.downs <= 2 ? 1 : 0) + found + (m.tube && m.trips === 0 ? 1 : 0) + (m.choked ? 1 : 0), rating = points >= 8 ? 'S' : points >= 6 ? 'A' : points >= 4 ? 'B' : 'C';
    return won ? ['Level three complete: rating ' + rating, `The snare is broken and the Meridian is off the sand, with her drive coil back where it belongs. Time ${clock(G.time)}. Kills ${G.kills}. Damage taken: ${Math.round(G.took)}. Times down: ${G.downs}. Secrets found: ${found} of ${SECRETS3.length}. The mining laser was knocked out ${m.trips === 0 ? 'not once' : m.trips === 1 ? 'once' : m.trips + ' times'}. The Dredge ${m.choked ? 'choked on the desert' : 'never tasted sand'}.`]
      : ['You are down', `You got as far as ${G.check ? G.check[2] : 'the dunes'}. Kills ${G.kills}. Time ${clock(G.time)}.`];
  },
  hud({ label, bar, S, H, cx, rx, ry, RED, AMBER, TEAL }) {
    const m = state(), P = G.player;
    if (m.heat > .02) {
      const col = m.heat >= 1 ? RED : m.sun ? AMBER : TEAL;
      label(m.heat >= 1 ? 'SUIT OVERHEATING  FIND SHADE' : m.sun ? 'SUN' : 'COOLING', cx, H * .74, 13, col, 'center', 700);
      bar(cx - 80 * S, H * .74 + 6 * S, 160 * S, 7 * S, m.heat, col);
    }
    if (m.boss && !m.boss.dead) {
      const w = Math.min(cx, 520 * S), y = 64 * S, c = m.boss.choke > 0;
      label(c ? 'THE DREDGE  CHOKING' : 'THE DREDGE  ARMOURED', cx, y - 6 * S, 16, c ? AMBER : TEAL, 'center', 700); bar(cx - w / 2, y, w, 10 * S, m.boss.hp / m.boss.top, RED);
    }
    if (m.hold > 0) { label('DRIVE  0:' + String(Math.ceil(m.hold)).padStart(2, '0'), rx, ry + 2 * S, 18, AMBER, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.hold / 40, AMBER); }
    else if (m.started && !m.tube) {
      label(m.laser ? 'MINING LASER  ' + Math.round(seen.tube * 100) + '%' : 'MINING LASER  OUT', rx, ry + 2 * S, 18, m.laser ? AMBER : RED, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, seen.tube, AMBER);
      if (m.laser) bar(rx - 190 * S, ry + 20 * S, 184 * S, 5 * S, m.guard, m.guard < .35 ? RED : TEAL);
    } else if (P.x < 150 && P.y < B.roof && P.z > 96 && P.z < 160) { label('HOPPER', rx, ry + 2 * S, 14, TEAL, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, seen.bin, TEAL); }
  }
};
mission.state = state;
mission.warmth = () => .25 + state().heat;                   // how warm the player's suit is, to whatever hunts by warmth
GAME.missions[3] = mission;
})();
