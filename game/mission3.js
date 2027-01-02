// Level three: the temple under the dunes, which the raiders have made their base. The Meridian has been pulled out of her jump and down onto a desert world, and what holds
// her there is somewhere under the dunes. This file is the level's "mission": its stages, who lives where, and what it does each
// frame. The map itself is built by level3.js in the worker; places3.js says where things are.
(() => {
const { G, say, tipOnce } = GAME;
const L = LEVEL3, B = BASE3, T3 = TUBE3;
const cmd = (...m) => G.cmds.push(...m);
const R3x = ROOMS3.deep.x0;                                    // everything east of here is the Sanctum and its control room
const F3 = FROM3;                                              // the height to look down from to find each deck's floor

const STAGES = [
  { id: 'relays', title: 'Break the three field relays', hint: 'The raiders live in an old temple under the sand. Its roof window, the oculus, stands out of the dunes in the north-east, wrapped in a field. Three relays feed the field, each shut in a plated blockhouse with a guard: on the north mesa, at the temple gate in the south, on the east mesa. Go in by the door, round the blast wall, and break the glass.' },
  { id: 'in', title: 'Break the oculus', hint: 'The field is down. The oculus is a box of glass standing out of the sand between four needles of rock. Break the glass and the sand round it pours in after it: drop into the Hall of the Sun, where the heap breaks the fall.' },
  { id: 'lift', title: 'Find the lift', hint: 'Whatever holds the ship down is deeper in. The lift is in the west wall of the Great Court, south-west of here. Nothing in this place runs straight: fallen columns and roof falls lie across every room. Go round by the Gallery of Kings, or through the priests\' cells, or over the top on sand. Red levers open hatches in the roof, and the old masonry in the outer walls has the desert behind it.' },
  { id: 'down', title: 'Ride the lift down', hint: 'The lift hangs against a hopper of sand. Its lever lets the sand out of the hopper, and the platform sinks as the hopper empties. Pull it by the door or standing on the platform.' },
  { id: 'key', title: 'Take the quartermaster\'s key', hint: 'The way on is east out of the Cistern, choked with sand: only the mining laser will cut it, and it has no power core. The cores are locked in the strongroom, in the west wall of the Weighing Hall by the lift. The raiders\' quartermaster has the key: he keeps to the Granary, in the south.' },
  { id: 'core', title: 'Take a power core', hint: 'The key opens the strongroom: the shuttered door under the red lamp, in the west wall of the Weighing Hall at the foot of the lift. The cores stand on the rack inside.' },
  { id: 'laser', title: 'Power the mining laser', hint: 'The way east out of the Cistern is choked with sand to the roof. The mining laser stands before it, between the two settling tanks. Hang the core in the frame on its back, and start it.' },
  { id: 'hold', title: 'Defend the laser', hint: 'The beam fuses the sand into a tube of glass and burns out the inside. It needs about a minute. Raiders who get a clear shot at it will knock it out, and it cannot be started again while any of them stands by it. Going to ground does not help: they throw bombs at whoever they cannot see.' },
  { id: 'control', title: 'Drop the silo\'s field', hint: 'Through the tube lies the Sanctum. The silo the raiders have built in the middle of it holds the heart of the snare, behind a field, and the Dredge keeps it: bullets ring off its plate until falling sand chokes it. The control room is off the north side of the gallery: stairs in the north-west corner go up to it.' },
  { id: 'heart', title: 'Break the heart of the snare', hint: 'The field is down. The heart stands inside the silo, a lit column in a glass case. The silo\'s door is in its west side. Break the glass.' },
  { id: 'up', title: 'Climb out by the Stair of the Sun', hint: 'The snare is dead. The builders\' stair to the dunes is the hall off the south side of the Sanctum\'s gallery. Its lower flight fell long ago, but the great door in its roof holds a dune up: the lever by the hall\'s mouth opens it, and the sand lies as a ramp up to the doorway where the stair begins.' },
  { id: 'ship', title: 'Get back to the Meridian', hint: 'She lies at the west side of the basin. Her helm is on the bridge, in the bow. Keep to the shelters: the sun has not gone anywhere.' },
  { id: 'coil', title: 'Find the drive coil', hint: 'She will not start: the raiders have taken the drive coil. Their salvage vault is at the foot of the lift shaft. The bunker off her north side, under the mast with the green lamp, has stairs down to the lift, and its lock died with the snare.' },
  { id: 'back', title: 'Bring the coil to the ship', hint: 'Fill the hopper to bring the lift up, then take the stairs back to the dunes.' },
  { id: 'launch', title: 'Hold the ship', hint: 'The drive needs forty seconds to wake, and it only wakes while you are aboard. Every raider left on this world is coming for the ship.' }
];
// Who lives where and what lies about are listed in places3.js, by deck: here each gets the height to look down from.
const POSTS = POSTS3.map(([what, x, z, group, deck, hold]) => [what, x, z, group, { from: F3[deck], top: F3[deck] - 4, ...(hold ? { hold: true } : {}) }]);
const CACHES = CACHES3.map(([kind, x, z, deck]) => [kind, x, z, F3[deck]]);
const CHECKS = CHECKS3.map(([x, z, name, deck, y]) => [x, z, name, F3[deck], y]);

// What each room was to the builders and is to the raiders: said once, on the way in.
const ROOM_NOTES = {
  sun: ['The Hall of the Sun', 'Once a day the oculus threw the sun onto this floor, between the columns. The raiders keep a watch under it.'],
  kings: ['The Gallery of Kings', 'The builders\' kings in stone, and one of their columns across the floor. Only the watch comes here now.'],
  court: ['The Great Court', 'The temple\'s market, and now the raiders\'. A roof fall cuts it in two: the lift is on the far side.'],
  cells: ['The priests\' cells', 'Where the priests slept, the raiders sleep. The passage is blocked by a roof fall: the way on is through the cells themselves.'],
  foot: ['The Weighing Hall', 'What came down the lift for the god was weighed here, and the scales still hang. The raiders use it for freight.'],
  crypt: ['The Crypt', 'The builders\' dead, in three long tombs. The raiders keep out of it, but their guard rooms open onto it.'],
  cistern: ['The Cistern', 'The temple\'s water, still standing in its settling tanks. The raiders\' mining laser is between the two.'],
  stores: ['The Granary', 'Rows of grain bins, full of what the grain has turned to. The raiders keep their fuel among them, and their quartermaster keeps his counting house here.'],
  strong: ['The strongroom', 'Cut by the raiders, not the builders: what they will not leave lying about. The power cores are on the rack.'],
  stair: ['The Stair of the Sun', 'The builders went up to the dunes from here to meet the sunrise. The flight fell in long ago: the doorway where it went on is high in the west wall.'],
  deep: ['The Sanctum', 'The holy of holies, the height of both decks. The raiders have built their silo in the middle of it.']
};
// What the worker last said.
const unseen = () => ({ leaks: [], exit: 0, sky: 0, lamps: [], lift: B.up, bin: 1, hatch: 0, chute: 0, freight: 0, tubeOn: 0, tube: 0, tubeDone: 0, heart: 1, shield: 0, relays: RELAYS3.map(() => 1), field: 0 }), seen = unseen();
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, inside: false, atLift: false, below: false, pulled: LEAKS3.map(() => false), pulledAt: LEAKS3.map(() => 0), dredge: 0, exit: false, key: false, keyAt: null, strong: false, core: false, powered: false, hid: 0, chief: null, throws: [], helm: false, way: null, goal: null, wayAt: 0, skyGone: false, heat: 0, sun: false, gasp: 0, out: LANTERNS3.map(() => false), sparks: [],
  liftT: 0, rooms: {}, trap: false, relay: RELAYS3.map(() => false), relays: false, doors: DOORS3.map(() => false), beams: [], buried: LEAKS3.map(() => false), started: false, laser: false, guard: 1, wave: 0, waves: 0, tube: false, shield: false, heart: false, up: false, tried: false, freight: false, coil: false, fitted: false, hold: 0, endIn: 0, checks: CHECKS.map(() => false), secrets: SECRETS3.map(() => false), trips: 0, choked: false, carried: false, hum: 0 });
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
  list.forEach((what, k) => { const [x, z] = doorSpot3(d, k), e = arrive(what, x, z, d.y + 12); e.wait = .3 + k * .25; if (m.started && !m.tube) e.goal = m.goal; });      // while the laser cuts they come for the laser, not for the player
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

// Raiders standing by the laser: it cannot be started again under their hands.
const byLaser = () => G.enemies.some(e => !e.dead && !e.idle && e.type === 'raider' && Math.abs(e.y - L.lens[1]) < 12 && Math.hypot(e.x - L.lens[0], e.z - L.lens[2]) < 20);
const aboard = P => inShip3(P.x, P.z) && P.y >= SHIP3.floor - 2 && P.y <= SHIP3.roof + 1;      // anywhere inside the Meridian's hull
// Going to ground: while raiders are hunting and not one of them has seen the player for a few seconds, the nearest throws a
// bomb onto where the player is. The spot is marked first. Cover that hides the player does not last.
function hidden(m, dt, P, where) {
  const hunters = G.enemies.filter(e => !e.dead && !e.idle && e.type === 'raider' && Math.abs(e.y - P.y) < 22 && e.far < 110 && (!where || where(e)));      // where: only raiders standing there count
  if (!hunters.length || hunters.some(e => e.sees) || P.dead) { m.hid = Math.max(0, m.hid - dt * 2); return; }
  if ((m.hid += dt) < 4) return;
  m.hid = .5;
  const e = hunters.sort((a, b) => a.far - b.far)[0], T = Math.max(.5, Math.min(.85, e.far / 90)), wind = .6;
  const to = [P.x + rand(-2, 2), P.y, P.z + rand(-2, 2)];
  G.marks.push({ p: to, r: 5, c: [1, .2, .1], t: wind + T + .1 });
  m.throws.push({ e, t: wind, T, to });
  tipOnce('hide', 'No hiding', 'Raiders who have lost sight of you throw bombs onto where they saw you go. The red mark shows where the next one lands: move.');
}
function throws(m, dt) {
  for (let k = m.throws.length - 1; k >= 0; k--) {
    const l = m.throws[k], e = l.e;
    if ((l.t -= dt) > 0) continue;
    m.throws.splice(k, 1);
    if (e.dead) continue;
    const from = [e.x, e.y + 7, e.z], T = l.T;
    G.shots.push({ kind: 'bomb', foe: true, x: from[0], y: from[1], z: from[2], vx: (l.to[0] - from[0]) / T, vy: (l.to[1] + 1 - from[1]) / T + 60 * T, vz: (l.to[2] - from[2]) / T, g: 120, life: 5, r: .6, from: e });
    Sound.thump(e.far);
  }
}

const mission = {
  files: ['places3.js', 'props3.js', 'level3.js', 'sim.js'],
  tall: true,                                                  // the map is twice as high as the others: the page loads afresh for it
  PLACES: L, STAGES, POSTS, AMBUSHES: [], CACHES, CHECKS: [], SECRETS: [],
  lead: 'Level three. Something has pulled the Meridian out of her jump and down into a basin of dunes on a desert world. Under the sand lies a temple older than anybody remembers, and the raiders have made it their base, out of the sun. Find what holds the ship, break it, and get her off the sand.',
  loading: 'Loading the desert',
  intro: ['The Meridian', 'She is down and held. Out through the broken window lie the dunes, and a sun that burns through a suit in seconds: keep to the shade.'],
  space: -1,
  sound: 'desert',                                             // its air and its music: see audio.js
  orbit: [120, 82, 322, 70, 104],                              // the title screen's camera: round the ship's bow on the dunes
  traits: { 1: ['Bedrock', 'the rock the temple is cut from: here it chips like stone, and a blast holes it'], 4: ['Sand', 'it slides to rest at a slope you can walk up'], 2: ['Old masonry', 'the builders\' stone, soft with age: a few shots go through it and a blast holes it, and where it is an outer wall the desert is behind it'], 19: ['Glass', 'it holds the desert up until somebody breaks it'], 26: ['Lantern', 'a lit core in a glass case: break the glass and it goes out in sparks'] },

  // Who is not in place yet. The decks lie over one another, so near on the map says little: the dunes wait while the player is
  // under the sand, the temple waits until the field is down, the undercroft until the lift is reached, the Sanctum until the
  // tube is through.
  waits([what, x, z, group, more], P) {
    const m = state(), from = more && more.from, far = Math.hypot(x - P.x, z - P.z);
    if (from >= F3.sun) return P.y < B.sand - 2 || far > 170;
    if (x >= R3x) return !(m.tube || P.x > R3x - 12);
    if (from === F3.low) return !(m.atLift || P.y < B.mid);
    return !(m.relays || m.inside) || (P.y >= B.sand - 2 && far > 130);
  },
  enter() {
    M = null; G.dredgeDown = () => say('The Dredge is down', 'Nothing stands between you and the silo now.', 5);
    // The quartermaster drops his key where he falls.
    G.wardenDown = e => { const m = state(); m.keyAt = [e.x, World.floorAt(e.x, e.z, e.y + 6, 3) + 1.5, e.z]; say('The quartermaster is down', 'His key lies where he fell.', 5); };
    Object.assign(seen, unseen()); look();
  },
  leave() { Render.under = 0; },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    const a = 1 + k[0], lamps = k[a + 2], o = a + 3 + lamps;
    seen.leaks = k.slice(1, a); seen.exit = k[a]; seen.sky = k[a + 1]; seen.lamps = k.slice(a + 3, o);
    [seen.lift, seen.bin, seen.hatch, seen.chute, seen.freight, seen.tubeOn, seen.tube, seen.tubeDone, seen.heart, seen.shield] = k.slice(o, o + 10);
    seen.relays = k.slice(o + 10, o + 10 + RELAYS3.length); seen.field = k[o + 10 + RELAYS3.length];
  },

  usable(P, near) {
    const m = state(), at = (v, r = 7) => near(v, r) && Math.abs(P.y - v[1]) < 10;
    for (let n = 0; n < LEAKS3.length; n++) if (!m.pulled[n] && at(LEAKS3[n].lever)) return ['leak' + n, 'Open the sand hatch'];
    if (m.liftT <= 0 && (onLift(P) || LIFTPOSTS3.some(v => at(v)))) return seen.hatch ? ['liftup', 'Fill the hopper: lift up'] : ['liftdown', 'Empty the hopper: lift down'];
    if (!m.tube && !m.laser && at(L.laser, 8)) {
      if (!m.powered) return m.core ? ['plug', 'Fit the power core'] : ['', 'No power: the frame for its core is empty. The raiders lock their cores in the strongroom.'];
      if (m.started && byLaser()) return ['', 'Raiders are on the laser. Clear them off it first.'];
      return ['laser', m.started ? 'Start the laser again' : 'Start the mining laser'];
    }
    if (!m.strong && at(L.strong, 9)) return m.key ? ['strong', 'Unlock the strongroom'] : ['', 'Locked. The raiders\' quartermaster carries the key.'];
    if (m.strong && !m.core && at(L.core, 8)) return ['core', 'Take a power core'];
    if (!m.shield && at(L.control, 8)) return ['shield', 'Drop the silo\'s field'];
    if (!m.exit && at(L.exitLever)) return m.heart ? ['exit', 'Open the great door'] : ['', 'The snare holds the great door shut while its heart is whole.'];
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
      say('The field is down', 'The silo\'s door is open, on the floor of the Sanctum, on its west side.', 5);
      for (const e of G.enemies) if (e.idle && e.post && e.post.group === 'keeper') e.wakeIn = rand(.5, 3);
    } else if (id === 'exit') {
      m.exit = true; cmd({ k: 'act', what: 'exit' });
      Sound.door(); Sound.boom(5, 40); G.shake = Math.max(G.shake, .6);
      say('The great door is open', 'A dune is coming down into the hall. When it lies still, climb it to the doorway high in the west wall: the stair goes on from there.', 7);
    } else if (id === 'strong') {
      m.strong = true; cmd({ k: 'act', what: 'strong' }); Sound.door(); Sound.pickup();
      say('The strongroom is open', 'The power cores are on the rack inside, with whatever else the raiders thought worth locking up.', 5);
    } else if (id === 'core') {
      m.core = true; cmd({ k: 'act', what: 'core' }); Sound.pickup();
      say('Power core', 'It hums in the hand. The mining laser is in the Cistern, east of here, between the two tanks.', 6);
    } else if (id === 'plug') {
      m.powered = true; cmd({ k: 'act', what: 'plug' }); Sound.pickup(); Sound.charge(0);
      say('The laser has power', 'The core is in its frame. Start the laser at its lever.', 5);
    } else if (id === 'freight') {
      m.freight = true; cmd({ k: 'act', what: 'freight' }); Sound.door();
      if (P.z >= doorMid[2] - 1) say('', 'The bunker is open. Stairs go down from it to the lift.', 4);
    } else if (id === 'try') {
      m.tried = true; Sound.charge(0); Sound.alarm();
      say('She will not start', 'The drive coil is gone: the raiders have had it out of her. Their salvage vault is at the foot of the lift shaft. The bunker beside her leads down.', 8);
      for (const [what, x, z] of [['slinger', 62, 238], ['slinger', 62, 274], ['pyro', 44, 256]]) Enemies.spawn('raider', what, x, z, { x, z, group: 'vault', from: F3.vault }).born2 = true;
    } else if (id === 'coil') {
      m.coil = true; Sound.pickup(); cmd({ k: 'fill', x: L.coil[0], y: L.coil[1] + 4, z: L.coil[2], r: 4, t: 0, only: 26 });
      say('Drive coil', 'Heavy, and warm. Fill the hopper to bring the lift up, and take the stairs back to the ship.', 6);
    } else if (id === 'fit') {
      m.fitted = true; m.hold = 40; m.wave = 3; Sound.pickup(); Sound.alarm();
      say('The coil is in', 'The drive needs forty seconds to wake. The raiders have seen it. Stay aboard and hold her.', 6);
    }
    return true;
  },

  // The stages that are behind the player.
  done(P) {
    const m = state();
    if (!m.carried) {                                          // what was brought down from level two
      m.carried = true;
      if (G.carry && G.time < 1) G.unpack(G.carry);
    }
    if (!G.opened) { G.opened = true; G.intro = false; }
    if (P.y < B.roof - 2) m.inside = true;
    if (m.inside && P.y < B.roof - 2 && ((P.x < 196 && P.z > 194 && P.z < 300) || P.y < B.mid)) m.atLift = true;
    if (m.inside && P.y < B.mid - 6) m.below = true;
    if (m.heart && P.y >= B.sand + 6) m.up = true;
    if (m.inside) m.relays = true;
    if (m.core) m.key = true;
    return [m.relays, m.inside, m.atLift, m.below, m.key, m.core, m.started, m.tube, m.shield, m.heart, m.up, m.tried, m.coil, m.fitted];
  },
  goal(S, P) {
    const m = state(), id = S.id, low = P.y < B.mid, out = P.y >= B.sand - 2;
    const zm = (LIFT3.z0 + LIFT3.z1 + 1) / 2, lift = { p: [LIFT3.x1 + 6, (low ? B.low : B.up) + 6, zm], label: 'Lift' }, bunker = { p: [doorMid[0], doorMid[1] + 5, doorMid[2]], label: 'Bunker' };
    const tz = (T3.z0 + T3.z1 + 1) / 2, sz = (STAIRS3B.z0 + STAIRS3B.z1 + 1) / 2;
    if (id === 'relays') {                                     // the nearer relay that still stands
      const left = RELAYS3.filter((r, n) => !m.relay[n]).sort((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) - Math.hypot(b[0] - P.x, b[2] - P.z))[0];
      return left ? { p: [left[0] + 1, left[1] + HOUSE3.high + 5, left[2] + 1], label: 'Field relay' } : null;
    }
    if (id === 'in') return { p: L.skylight, label: 'Oculus' };
    if (id === 'lift' || id === 'down') return lift;
    if (id === 'key') {
      if (m.keyAt) return { p: [m.keyAt[0], m.keyAt[1] + 4, m.keyAt[2]], label: 'Key' };
      const w = G.enemies.find(e => e.type === 'warden' && !e.dead), post = POSTS3.find(q => q[0] === 'warden');
      return w ? { p: [w.x, w.y + w.tall + 3, w.z], label: 'Quartermaster' } : { p: [post[1], B.low + 8, post[2]], label: 'Quartermaster' };
    }
    if (id === 'core') return m.strong ? { p: [L.core[0], L.core[1] + 6, L.core[2]], label: 'Power core' } : { p: [L.strong[0], L.strong[1] + 6, L.strong[2]], label: 'Strongroom' };
    if (id === 'laser' || id === 'hold') return { p: [L.laser[0], L.laser[1] + 6, L.laser[2]], label: 'Mining laser' };
    if (id === 'control') return low && P.x < T3.x1 ? { p: [T3.x1, B.low + 6, tz], label: 'Tube' } : low ? { p: [STAIRS3B.x0, B.low + 6, sz], label: 'Stairs' } : { p: [L.control[0], L.control[1] + 6, L.control[2]], label: 'Control room' };
    if (id === 'heart') return low ? { p: L.heart, label: 'Heart of the snare' } : { p: [STAIRS3B.x0 + 14, B.up - 8, sz], label: 'Stairs down' };
    if (id === 'up') {
      const E = EXIT3, wz = (E.way[0] + E.way[1] + 1) / 2;
      if (low) return { p: [STAIRS3B.x0, B.low + 6, sz], label: 'Stairs' };
      if (!m.exit) return { p: [L.exitLever[0], L.exitLever[1] + 6, L.exitLever[2]], label: 'Great door' };
      return P.x > ROOMS3.stair.x0 - 1 ? { p: [ROOMS3.stair.x0 + 1, E.way[2] + 5, wz], label: 'Stair' } : { p: [(E.out[0] + E.out[1] + 1) / 2, E.top + 5, E.way[1] + 3], label: 'Way out' };
    }
    if (id === 'ship') return { p: [L.ramp[0], L.ramp[1] + 6, L.ramp[2]], label: 'The Meridian' };
    if (id === 'coil') return out ? bunker : low ? { p: [L.coil[0], L.coil[1] + 5, L.coil[2]], label: 'Drive coil' } : lift;
    if (id === 'back') return out ? { p: [L.ramp[0], L.ramp[1] + 6, L.ramp[2]], label: 'The Meridian' } : low || P.x > LIFT3.x1 + 4 ? lift : bunker;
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
    // The relays that feed the field round the oculus: break the glass of one and its head goes. With both gone the field drops.
    RELAYS3.forEach((r, n) => {
      if (m.relay[n] || !(seen.relays[n] < .8)) return;
      m.relay[n] = true;
      const mid = [r[0] + 1, r[1] + RELAY_HIGH3 - 4, r[2] + 1], far = Math.hypot(P.x - mid[0], P.y - mid[1], P.z - mid[2]), both = m.relay.every(Boolean);
      cmd({ k: 'fill', x: mid[0], y: mid[1], z: mid[2], r: 5, t: 0, only: 26 }, { k: 'smash', x: mid[0], y: mid[1], z: mid[2], r: 5, d: [0, 1, 0], force: .5, chance: 1 }, { k: 'gibs', x: mid[0], y: mid[1], z: mid[2], n: 18, t: 12, v: [0, .4, 0], wide: 1, size: 1.5 });
      Fx.burst(mid, 60, { c: [.6, .9, 1], c2: [1, 1, 1], speed: 38, up: 12, life: .9, size: .28 }); Fx.light(mid, 80, [1.4, 2.2, 2.6], .6);
      Sound.hit('glass', far * .25); Sound.zap(far * .3); Sound.boom(4, far); G.shake = Math.max(G.shake, far < 60 ? .5 : .15);
      m.sparks.push({ p: mid, t: rand(3, 5), next: 0 });
      const left = RELAYS3.map((q, k) => k).filter(k => !m.relay[k]);
      if (both) { m.relays = true; cmd({ k: 'act', what: 'oculus' }); Sound.door(); say('The field is down', 'Nothing guards the oculus now. It stands out of the sand in the north-east, between four needles of rock.', 6); }
      else say(left.length === 1 ? 'One relay left' : 'A relay is down', 'The field round the oculus still stands. ' + (left.length === 1 ? 'The last relay is ' : 'The nearest of the others is ') + RELAY_NAMES3[left.sort((a, b) => Math.hypot(RELAYS3[a][0] - P.x, RELAYS3[a][2] - P.z) - Math.hypot(RELAYS3[b][0] - P.x, RELAYS3[b][2] - P.z))[0]] + '.', 6);
    });
    if (!m.relays && !m.fieldTip && Math.hypot(P.x - L.skylight[0], P.z - L.skylight[2]) < 40 && P.y >= B.sand) { m.fieldTip = true; say('A field', 'Nothing gets through it. Three relays feed it, each in a blockhouse: on the mesa in the north, at the temple gate in the south, and on the mesa in the east.', 6); }
    if (seen.sky && !m.skyGone) {                              // the oculus has shattered: the desert goes in after it
      m.skyGone = true;
      const far = Math.hypot(P.x - L.skylight[0], P.z - L.skylight[2]);
      Sound.hit('glass', far * .2); Sound.boom(4, far); G.shake = Math.max(G.shake, far < 60 ? .5 : .15);
      Fx.burst(L.skylight, 50, { c: [.84, .93, .95], speed: 30, up: 10, life: .9, size: .3, glow: 0 });
      if (!m.inside) say('The oculus has gone', 'Sand is pouring into the Hall of the Sun below. Drop in after it.', 5);
      for (const e of G.enemies) if (e.idle && e.post && e.post.group === 'sky') e.wakeIn = rand(1, 4);
    }
    // How far the player has got: places noted in passing, on the deck they belong to, when nothing is on the player's heels.
    CHECKS.forEach((c, n) => {
      if (m.checks[n] || Math.hypot(c[0] - P.x, c[1] - P.z) > 18 || Math.abs(P.y - c[4]) > 12 || G.enemies.some(e => !e.idle && e.far < 45)) return;
      m.checks[n] = true; G.check = c.slice(0, 4);                // nobody comes back at one now: it only tells the end screen how far the player got
    });
    if (G.enemies.some(e => e.type === 'burrower' && !e.idle && e.far < 60)) tipOnce('burrower', 'Burrower', 'It swims under loose sand, where bullets cannot reach it, and comes up under whoever walks there. After it bites it lies in the open for a few seconds: hit it then. A blast or the kinetic pulse throws it out of the sand. It cannot follow onto rock.');
    if (G.enemies.some(e => e.type === 'kite' && !e.idle && e.far < 70)) tipOnce('kite', 'Bonekite', 'A glider of the dunes, bleached white by the sun. It circles overhead, hangs for a moment with a screech, and then stoops in a straight line. Step aside as it comes and it goes past, or into the sand, where it lies stunned. It will not follow you under the ground. It burns like paper.');
    if (G.enemies.some(e => e.type === 'sunback' && !e.idle && e.far < 80)) tipOnce('sunback', 'Sunback', 'A lizard of the dunes, on nobody\'s side. It goes for the warmest thing it can see: a flame thrower first, then whoever has been longest in the sun. Keep your suit cool in the shade and it would sooner eat a raider.');
    for (const k in ROOM_NOTES) {                              // each room is named, with what it is for, the first time the player stands in it
      if (G.msg && G.msg.t < G.msg.dur) break;                 // not over something that is still being said
      const R = ROOMS3[k];
      if (m.rooms[k] || P.x < R.x0 + 3 || P.x > R.x1 - 3 || P.z < R.z0 + 3 || P.z > R.z1 - 3 || P.y < R.y0 - 1 || P.y > R.y1 || !P.ground) continue;
      m.rooms[k] = true; say(ROOM_NOTES[k][0], ROOM_NOTES[k][1], 6);
    }
    SECRETS3.forEach(([x, y, z, r, name, loot], k) => {
      if (m.secrets[k] || Math.hypot(P.x - x, P.z - z) > r || Math.abs(P.y - y) > 8) return;
      m.secrets[k] = true; Sound.sting('secret');
      say('Secret found', name + '. ' + m.secrets.filter(Boolean).length + ' of ' + SECRETS3.length + '.', 4);
      loot.forEach((kind, n) => G.drop(kind, x + (n ? 3 : -3), y + 1, z));
      if (k === 2 && !m.trap) {                                // the idol: the builders' trap goes off, a hatch in the roof over the shrine's door
        m.trap = true; cmd({ k: 'act', what: 'trap' }); Sound.door(); Sound.boom(4, 30); G.shake = Math.max(G.shake, .6);
        say('The idol of the sun', 'Something shifts under the stand, and the roof over the door lets go. The builders did not mean it to leave this room: but the walls between cells are only masonry, and there is a side door.', 8);
      }
    });
    // ---- The quartermaster, his key, the strongroom ----
    const chief = G.enemies.find(e => e.type === 'warden' && !e.dead && !e.idle);
    m.chief = chief || null;
    if (chief && chief.far < 90) tipOnce('warden', 'The quartermaster', 'He keeps the raiders\' stores, and the key to the strongroom hangs at his belt. He is shielded and fires long bursts; and when he cannot see you he throws bombs onto where you stand, so cover only lasts until the mark appears. Fire hurts him most.');
    if (m.keyAt && !m.key) {
      const k = m.keyAt, bob = Math.sin(m.t * 3) * .6;
      Fx.cube([k[0], k[1] + 1.5 + bob, k[2]], .9, [1, .85, .3], 2.2); Fx.cube([k[0], k[1] + .2 + bob, k[2]], .5, [1, .85, .3], 2.2); Fx.glow([k[0], k[1] + 2, k[2]], 30, [2.4, 1.9, .5]);
      if (Math.hypot(P.x - k[0], P.z - k[2]) < 6 && Math.abs(P.y - k[1]) < 10) { m.key = true; Sound.pickup(); say('The quartermaster\'s key', 'It opens the strongroom: the shuttered door in the west wall of the Weighing Hall, at the foot of the lift.', 6); }
    }
    if (!m.core && P.y < B.mid && Math.hypot(P.x - L.core[0], P.z - L.core[2]) < 60) Fx.glow([L.core[0], L.core[1] + 6, L.core[2]], 26, [.5, 1.6, 2]);
    if (!m.strong && P.y < B.mid && Math.hypot(P.x - L.strong[0], P.z - L.strong[2]) < 70) Fx.glow([L.strong[0] + 1, L.strong[1] + 15, L.strong[2]], 22, [2.4, .4, .3]);
    // ---- The Dredge ----
    // Sand falling on its back chokes it: under a hatch that is still pouring it stands and coughs, and can be hurt.
    const boss = G.enemies.find(e => e.type === 'dredge' && !e.dead && !e.idle);
    m.boss = boss || null;
    if (boss) {
      tipOnce('dredge', 'The Dredge', 'The raiders\' sand miner. Its plate turns bullets. Four red levers on the floor of the Sanctum each open a hatch in the roof: catch it under one as it opens and the falling sand takes a quarter of its strength, and while it chokes on the sand bullets hurt it. It rams, it slams, it drags you to it with its intakes, and it throws shells: the ring a slam sends out along the floor can be jumped.');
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
        say('The snare is dead', 'Nothing holds the ship now. The way up is the Stair of the Sun, off the south side of the gallery: its great door will answer the lever now.', 7);
      }
    }
    // ---- The mining laser ----
    if (seen.tubeDone && !m.tube) {
      m.tube = true; m.laser = false; Sound.pickup(); for (const e of G.enemies) e.goal = null;
      say('The tube is through', 'A way of glass through the sand, into the Sanctum.', 6);
    }
    if (m.started && !m.tube) {
      hidden(m, dt, P);
      // The way to the laser from everywhere, for the raiders sent against it: worked out afresh every few seconds, as the map changes.
      if (!m.way) { m.way = World.makeField(3); m.goal = { x: L.laser[0] + 4, z: L.laser[2] + 4, r: 13, field: m.way }; m.wayAt = -9; }
      m.way.work(700);
      if (!m.way.busy && m.t - m.wayAt > 4) { m.wayAt = m.t; m.way.start(L.laser[0], L.laser[1] + 1, L.laser[2]); }
    }
    if (m.laser && !m.tube) {
      const tip = beamTip(), far = Math.hypot(P.x - tip[0], P.y - tip[1], P.z - tip[2]);
      Fx.tracer(L.lens, tip, [1, .55, .2], .55 + Math.sin(m.t * 30) * .15, .05); Fx.glow(tip, 70, [2.6, 1.3, .5]);
      if (Math.random() < dt * 20) Fx.burst(tip, 3, { c: [1, .8, .4], c2: [1, .4, .1], speed: 20, up: 6, life: .5, size: .2 });
      // Whoever touches the beam is burned through: the marshal, and anybody else.
      const d = [Math.sign(tip[0] - L.lens[0]) || 1, 0, 0], long = Math.abs(tip[0] - L.lens[0]) + 1, hitBy = b => { const t = World.hitBox(L.lens, d, b, .8); return t >= 0 && t < long; };
      if (!P.dead && hitBy(P)) { G.hurt(400 * dt, { x: P.x, z: L.lens[2] }, 'fire'); G.shake = Math.max(G.shake, .4); tipOnce('mining', 'The mining laser', 'It melts a tunnel through fused sand. It goes through a marshal a good deal faster. Keep out of the beam, and lead raiders into it.'); }
      for (const e of G.enemies) if (!e.dead && hitBy(e)) Enemies.damage(e, 400 * dt, d, null, 'fire');
      if ((m.hum -= dt) < 0) { m.hum = .9; Sound.charge(far * .5 + 10); }
      // Raiders with a clear shot at it wear it down, and at nothing it trips out.
      let n = 0;
      for (const e of G.enemies) if (!e.dead && !e.idle && e.type === 'raider' && e.y < B.mid && Math.hypot(e.x - L.lens[0], e.z - L.lens[2]) < 75 && World.sees(Enemies.chest(e), L.lens)) n++;
      m.guard = Math.max(0, Math.min(1, m.guard + (n ? -dt * .025 * n : dt * .05)));
      if (m.guard <= 0) {
        m.laser = false; m.trips++; cmd({ k: 'act', what: 'laser', on: false }); Sound.alarm();
        say('The laser is out', 'They have knocked it out. Start it again at its lever.', 5);
      }
      // They come out of the guard rooms in the Crypt and the Granary, a few at a time.
      if ((m.wave -= dt) < 0 && G.enemies.filter(e => e.born2 && !e.dead).length < 6) {
        m.wave = 13; m.waves++;
        const list = [['slinger', 'slinger', 'slinger'], ['slinger', 'pyro', 'slinger'], ['slinger', 'sniper', 'slinger'], ['pyro', 'slinger', 'slinger']][m.waves % 4];
        fromDoor(m, m.waves % DOORS3.length, list);
        if (m.waves === 1) say('Raiders', 'The guard rooms in the Crypt and the Granary are opening. They are coming for the laser through both doors.', 4);
      }
    }
    beams(m, dt); throws(m, dt);
    // ---- The bunker door ----
    // Its lamps show from across the dunes: red while the snare locks it, green once it will open, and a steady light when it stands open.
    if (P.y >= B.sand - 4 && Math.hypot(P.x - doorMid[0], P.z - doorMid[2]) < 240) {
      const c = m.freight ? [1.6, 1.5, 1.1] : m.heart ? [.4, 2.4, .9] : [2.6, .35, .25], beat = m.freight ? 1 : .65 + Math.sin(m.t * (m.heart ? 5 : 2)) * .35;
      Fx.glow([doorMid[0], doorMid[1] + 30, doorMid[2] - 2], 70, c.map(v => v * beat)); Fx.glow([doorMid[0], doorMid[1] + 6, doorMid[2] + 3], 44, c.map(v => v * beat));
      Fx.cube([doorMid[0], doorMid[1] + 30, doorMid[2] - 2], 2.6, c, 2.6 * beat);                              // the lamp at the mast's head
      for (const x of [FREIGHT3.door[0] - 1.5, FREIGHT3.door[1] + 2.5]) for (let y = 2; y <= 10; y += 2) Fx.cube([x, doorMid[1] + y + .5, doorMid[2] + 1.2], .7, c, 2.4 * beat);      // and the strips up each side of the door
    }
    // ---- The vault and the coil ----
    if (!m.coil && P.x < 100 && P.y < B.mid) Fx.glow([L.coil[0], L.coil[1] + 5, L.coil[2]], 40, [.5, 1.6, 2]);
    // ---- Holding the bridge ----
    if (m.fitted && m.hold > 0) {
      // The drive wakes while the player is anywhere aboard. Raiders who have come aboard and cannot see the player throw bombs,
      // as they do at the laser: there is no sitting the count out behind a console.
      m.helm = aboard(P) && !P.dead;
      hidden(m, dt, P, aboard);
      if (m.helm) m.hold -= dt;
      else if ((m.nag = (m.nag || 0) - dt) < 0) { m.nag = 6; say('The drive is idling', 'It only wakes while you are aboard. Get back inside the ship.', 4); }
      Fx.glow([L.ramp[0], L.ramp[1] + 3, L.ramp[2]], 40, m.helm ? [.6, 2, 1.2] : [2.4, 1.4, .3]);
      if ((m.wave -= dt) < 0) {
        m.wave = 9; m.waves++;
        // They are sent down onto the sand off her bow and by the bunker on her north side, by turns.
        const list = [['slinger', 'slinger', 'pyro'], ['slinger', 'sniper', 'slinger'], ['slinger', 'slinger', 'slinger']][m.waves % 3], bow = m.waves % 2;
        if (G.enemies.filter(e => e.born2 && !e.dead).length + m.beams.length < 7) list.forEach((what, k) => bow ? beamIn(m, what, 146 + k * 7, SHIP3.zc - 16 + k * 14 + rand(-4, 4), MAPH - 4, 1.3 + k * .25) : beamIn(m, what, 84 + k * 9, SHIP3.zc - 68 + rand(-3, 3), MAPH - 4, 1.3 + k * .25));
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
    if (m.sun && m.heat > .45) tipOnce('sun', 'The sun', 'Out here your suit takes about twelve seconds of sun before it starts to burn. Shade cools it again. The sun is high, so only something overhead will do: the raiders\' sun shelters, an arch of rock, the lintel of the temple gate, or the temple itself.');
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
    if (m.chief && !m.chief.dead && !(m.boss && !m.boss.dead)) {
      const w = Math.min(cx, 420 * S), y = 64 * S, e = m.chief;
      label('THE QUARTERMASTER', cx, y - 6 * S, 16, AMBER, 'center', 700); bar(cx - w / 2, y, w, 10 * S, (e.hp + e.shield) / (e.top + e.topShield), RED);
    }
    if (m.hold > 0) { label(m.helm ? 'DRIVE  0:' + String(Math.ceil(m.hold)).padStart(2, '0') : 'DRIVE IDLING  GET BACK ABOARD', rx, ry + 2 * S, 18, m.helm ? AMBER : RED, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.hold / 40, AMBER); }
    else if (m.started && !m.tube) {
      label(m.laser ? 'MINING LASER  ' + Math.round(seen.tube * 100) + '%' : 'MINING LASER  OUT', rx, ry + 2 * S, 18, m.laser ? AMBER : RED, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, seen.tube, AMBER);
      if (m.laser) bar(rx - 190 * S, ry + 20 * S, 184 * S, 5 * S, m.guard, m.guard < .35 ? RED : TEAL);
    } else if (P.x < 200 && P.y < B.roof && P.z > 190 && P.z < 304) { label('HOPPER', rx, ry + 2 * S, 14, TEAL, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, seen.bin, TEAL); }
  }
};
mission.state = state;
mission.warmth = () => .25 + state().heat;                   // how warm the player's suit is, to whatever hunts by warmth
GAME.missions[3] = mission;
})();
