// Level four: Pale Anchor, an asteroid of ice in the middle of a field of them. The Meridian came out of level three's desert
// with her coolant boiled away, and ice is water: she has put down by an old ice mine to fill her tanks. The mine's works are
// dead, and the rime queen has made her nests in the middle of them. The marshal's way is a five-pointed star round her: the cage
// from the engineer's shop, the ember from the core drill under its avalanche, the ember to the furnace of the heating plant, the
// pumps, which drink the Well dry under her, and back to the ship with her coming after.
// This file is the level's "mission": its stages, who lives where, and what it does each frame. The map itself is built by
// level4.js in the worker; places4.js says where things are. The pull here is a quarter of the other levels'.
(() => {
const { G, say, tipOnce } = GAME;
const L = LEVEL4, B = BASE4, H4 = HOUSES4;
const cmd = (...m) => G.cmds.push(...m);
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAVITY = 162 / 4;                                       // the pull here: a jump goes four times as high as at home
const SKY = MAPH - 4, UP = B.ground + 20, IN = B.ground + 12;              // heights to look down from: anywhere, the open ice, under a roof
const EMBER = 32, DRAIN = 95, BOOST = 85;                                  // seconds an ember lives in the open; that three pumps need to dry the Well; that the boosters need
const STIR_R = 96, HEAT_WAY = 400;                                        // how near the middle of the Well she can hear him; how far along the pipes the pump house lies

const STAGES = [
  { id: 'cage', title: 'Fetch the ember cage', hint: 'The Meridian needs water, and the ice works that could pump it are dead and cold. Waking them takes fire, and fire here is carried in an ember cage. The engineer\'s shop has one, in the south-west. The rime queen sits on the Well in the middle with her nests: keep wide of her, along the walls of ice, or go crouched.' },
  { id: 'dig', title: 'Melt through the avalanche', hint: 'The ember is in the drill house, where the miners bored for live rock. That is across the map, in the east, and an avalanche has come down on it: only the head of the derrick stands out. Hold the burner on the ice between the two lamps at the foot of the slide and walk in as it melts.' },
  { id: 'core', title: 'Take the ember', hint: 'The last core the drill brought up still lies in its tray, alight. Put it in the cage.' },
  { id: 'light', title: 'Carry the ember to the furnace', hint: 'The heating plant is across the map, in the west, behind the steam-stacks. It is frozen shut: melt the ice in its doorway and the ice over the furnace, and put the ember in. The bar is the ember\'s life: any flame, your burner\'s too, brings it back. The miners\' machines stand in the ice round the plant.' },
  { id: 'power', title: 'Turn on the pumps', hint: 'The ember stays in the furnace, and its heat is running down the red-banded pipes to every building. Follow them to the pump house, across the map in the south-east, and throw the switch on its back wall.' },
  { id: 'thaw', title: 'Thaw the intake pipe', hint: 'The pumps are turning, but the pipe that brings them water from the Well is frozen at three joints. Burn or break the ice off each one.' },
  { id: 'pump', title: 'Defend the pumps', hint: 'The pumps are drinking the Well from under the queen, and the cold water is what keeps her coat on her. Her brood will go for the pumps and freeze the pipe again. Keep them off. Mend a pump that stops, and melt a joint that freezes.' },
  { id: 'queen', title: 'Hold the Meridian', hint: 'The Well is dry and the queen is out, and her coat can be broken now. The Meridian\'s boosters are powering up: get back to her, and keep the queen off the hull. Fire and blasts knock the frost coat off. After that everything hurts her.' },
  { id: 'ship', title: 'Take off', hint: 'The tanks are full, the boosters are up, and she is dead. Board the Meridian and take the helm.' }
];

// Who lives where: [what, x, z, group, height to look down from, stands still?]. Crawlers wander by their pits; a sleeper stands in its block.
const rime = (x, z, group, from = UP) => ['rime', x, z, group, { from }];
const POSTS = [
  rime(212, 212, 'well'), rime(304, 232, 'well'), rime(236, 312, 'well'), rime(262, 324, 'well'), rime(200, 240, 'well'), rime(290, 212, 'well'),
  rime(166, 388, 'camp'), rime(190, 408, 'camp'), rime(132, 366, 'camp'),
  rime(366, 206, 'east'), rime(372, 184, 'east'), rime(390, 240, 'east'),
  rime(136, 208, 'west'), rime(142, 178, 'west'),
  rime(334, 356, 'pump'), rime(366, 352, 'pump'), rime(392, 400, 'pump'),
  ['queen', 256, 256, 'queen', { from: UP, hold: true }],
  ...SLEEP4.map(([x, y, z, whose]) => ['sleeper', x + .5, z + .5, 'sleep', { from: y + 8, hold: true }])
];
// What lies about: [kind, x, z, height to look down from].
const CACHES = [
  ['ammo', 232, 138, UP], ['medkit', 264, 136, UP],
  ['medkit', 180, 440, IN], ['ammo', 196, 438, IN], ['freezer', 200, 448, IN], ['bomber', 152, 412, IN], ['ammo', 136, 408, IN],
  ['ammo', 374, 190, UP], ['medkit', 372, 222, UP], ['arc', 430, 184, IN], ['medkit', 430, 210, IN], ['ammo', 418, 206, IN],
  ['medkit', 132, 232, UP], ['ammo', 130, 190, UP], ['arc', 118, 236, UP], ['ammo', 98, 206, IN], ['medkit', 96, 196, IN],
  ['ammo', 332, 424, IN], ['medkit', 360, 424, IN], ['bomber', 352, 422, IN], ['ammo', 328, 372, UP], ['medkit', 362, 372, UP], ['ammo', 392, 384, UP], ['freezer', 306, 384, UP],
  ['ammo', 300, 132, UP], ['medkit', 206, 130, UP], ['bomber', 222, 134, UP]
];

// What each place is, said once on the way in. [name, is the player there?, what it is].
const inBox = (P, x0, x1, z0, z1) => P.x >= x0 && P.x <= x1 && P.z >= z0 && P.z <= z1;
const inHouse = (P, h) => inBox(P, h.x0 + 2, h.x1 - 2, h.z0 + 2, h.z1 - 2) && P.y < B.ground + h.high;
const PLACE_NOTES = [
  ['The engineer\'s shop', P => inHouse(P, H4.shop), 'Everything the miners had was made or mended here. The lathe still has work in it, and the ember cage stands in the jig under the crane. The red drum in the corner is burner fuel.'],
  ['The bunkhouse', P => inHouse(P, H4.bunks), 'Where the miners slept. They left in a hurry, and left their stores.'],
  ['The lava core drill', P => inHouse(P, H4.drill), 'The miners bored down to molten rock and brought it up in cores, for the furnace. The cold ones are on the racks. The bore is open: mind the collar.'],
  ['The heating plant', P => inHouse(P, H4.plant), 'One furnace, two boilers, and a main that carried heat to every building on the rock. All of it is under ice.'],
  ['The pump house', P => inHouse(P, H4.pumps), 'Water from the Well came in here, and the heat pipes of the whole base meet on its back wall. The switch is between the risers.'],
  ['The Well', P => Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) < LAKE4.r + 8, 'The station\'s water, under two cubes of old ice. The queen has made it hers.']
];

// What the worker last said.
const unseen = () => ({ lit: 0, core: 0, face: 1, wet: 1, fallen: 0, joints: JOINTS4.map(() => 1), nests: NESTS4.map((n, k) => k < 3 ? 1 : 0), pods: SLEEP4.map(() => 1), pockets: POCKETS4.map(() => 1) }), seen = unseen();
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, cage: false, dug: false, core: false, carry: null, ember: 0, outSaid: false, lit: false, heat: 0, power: false, joint: JOINTS4.map(() => false), thawed: false,
  pump: PUMPS4.map(() => 100), shown: PUMPS4.map(() => 0), mend: null, well: 1, level: B.lakeIce, dry: false, dryT: 0, siegeIn: 3, wave: 0, lost: 0, boost: 0, hits: 0, bossDown: false, boss: null, stir: 0, rouse: 0, screamIn: 0, turn: 'hull', turnT: 18, shipWave: 14,
  built: 3, nestWait: [], burnt: 0, dead: NESTS4.map(() => false), secrets: SECRETS4.map(() => false), rooted: 0, rootAt: null, inWater: 0, thinT: 0, plunges: 0, endIn: 0, cold: 0, rises: [], notes: {}, woke: 0, podWait: 0,
  rocks: [], cores: [], hatch: [], showers: {}, rockIn: 8, burst: POCKETS4.map(() => false), thrown: 0, downed: 0, hailers: false, wasGround: true, pvy: 0, underRock: 0 });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); Object.assign(seen, unseen()); look(); } return M; };
const look = () => { Render.space = -2; Render.under = B.rock; World.gravity = GRAVITY; };
const coldHere = (m, P) => !(m.lit && Math.abs(P.x - 80) < 18 && Math.abs(P.z - 190) < 18);
const HOT = new Set([10, 12, 13, 16]);                         // lava, embers, fire, burning oil
function byFire(P) {
  const x = Math.floor(P.x), y = Math.floor(P.y), z = Math.floor(P.z);
  for (let dz = -4; dz <= 4; dz += 2) for (let dx = -4; dx <= 4; dx += 2) for (const dy of [-1, 1, 4]) if (HOT.has(World.mat(x + dx, y + dy, z + dz))) return true;
  return false;
}

// Crawlers do not appear out of the air: they come up out of their pits, or out of a nest. The place is marked for a moment first, and ice flies.
const brood = () => G.enemies.filter(e => e.type === 'rime' && !e.dead && !e.idle).length + (M ? M.rises.length : 0);
function come(m, x, z, t, task) {
  const from = top4(x, z) + 14, y = World.floorAt(x, z, from, 4);
  m.rises.push({ x, y, z, from, t, task }); G.marks.push({ p: [x, y + 4, z], r: 4, c: [.6, .9, 1], t });
}
function rise(m, group, n, task) {
  const pits = BURROWS4.filter(b => b[2] === group), P = G.player;
  pits.sort((a, b) => Math.hypot(a[0] - P.x, a[1] - P.z) - Math.hypot(b[0] - P.x, b[1] - P.z));
  for (let k = 0; k < n && brood() < 15; k++) { const [x, z] = pits[k % pits.length]; come(m, x + (k >= pits.length ? 4 : 0), z, 1 + k * .35, task && task(k)); }
}
const living = () => NESTS4.map((n, k) => k).filter(k => seen.nests[k] > .45);
// Out of her nests, nearest the marshal first.
function pour(m, n, task) {
  const P = G.player, from = living().sort((a, b) => Math.hypot(NESTS4[a][0] - P.x, NESTS4[a][1] - P.z) - Math.hypot(NESTS4[b][0] - P.x, NESTS4[b][1] - P.z));
  for (let k = 0; k < n && from.length && brood() < 15; k++) { const [x, z] = NESTS4[from[k % from.length]], a = Math.atan2(P.x - x, P.z - z) + (k % 3 - 1) * .7; come(m, x + Math.sin(a) * 10.5, z + Math.cos(a) * 10.5, .8 + k * .3, task && task(k)); }
  return from.length;
}
function rises(m, dt) {
  for (let k = m.rises.length - 1; k >= 0; k--) {
    const b = m.rises[k], far = Math.hypot(G.player.x - b.x, G.player.z - b.z);
    if (Math.random() < dt * 24) Fx.burst([b.x + rand(-2, 2), b.y + 3, b.z + rand(-2, 2)], 2, { c: [.8, .95, 1], speed: 12, up: 14, life: .6, size: .25, glow: 0 });
    if ((b.t -= dt) > 0) continue;
    m.rises.splice(k, 1);
    const e = Enemies.spawn('rime', null, b.x, b.z, { x: b.x, z: b.z, group: 'new', from: b.from });
    e.born2 = true; e.task = b.task || null; Enemies.wake(e, false); e.vy = 30; e.ground = false; e.wait = rand(.3, .9);
    Fx.burst([b.x, b.y + 4, b.z], 18, { c: [.8, .95, 1], c2: [1, 1, 1], speed: 22, up: 16, life: .7, size: .3, glow: 0 }); Sound.thump(far);
  }
}

// ---- The queen ----
// Her attacks are in dwellers4.js. Here is when she is roused, what each finished piece of the work makes her do, what thin ice
// does to her, and what she goes for once she is out.
function scream(m) {
  const q = m.boss; if (!q || q.dead) return;
  Sound.growl(q.far * .4); Sound.screech(q.far * .5); G.shake = Math.max(G.shake, clamp(.8 - q.far / 300, .15, .7));
  Fx.burst([q.x, q.y + 14, q.z], 60, { c: [.4, .9, 1], c2: [1, 1, 1], speed: 40, up: 16, life: 1, size: .45 }); Fx.light([q.x, q.y + 12, q.z], 130, [.8, 2, 2.6], .8);
}
// A piece of the work is done: she screams, makes another nest, and sends her young after him.
function anger(m, n) {
  const q = m.boss; if (!q || q.dead || m.dry) return;
  scream(m);
  const P = G.player, k = NESTS4.findIndex(([x, z], j) => !(seen.nests[j] > .2) && !m.nestWait.some(w => w.k === j) && Math.hypot(P.x - x, P.z - z) > 22);
  if (k >= 0) m.nestWait.push({ k, t: 2.2 });
  m.pourIn = 1.6; m.pourN = n;
}
function nests(m, dt) {
  for (let i = m.nestWait.length - 1; i >= 0; i--) {
    const w = m.nestWait[i], [x, z] = NESTS4[w.k], y = top4(x, z);
    if (Math.random() < dt * 30) Fx.burst([x + rand(-5, 5), y + rand(0, 5), z + rand(-5, 5)], 2, { c: [.55, .2, .4], c2: [.8, .95, 1], speed: 8, up: 10, life: .8, size: .4, glow: 0 });
    if ((w.t -= dt) > 0) continue;
    m.nestWait.splice(i, 1); m.built++; m.dead[w.k] = false; w.k >= 0 && cmd({ k: 'act', what: 'nest', n: w.k }); seen.nests[w.k] = 1; m.hold2 = .6;
  }
  if (m.pourN && (m.pourIn -= dt) <= 0) { pour(m, m.pourN); m.pourN = 0; tipOnce('brood', 'Her brood is after you', 'Every time you finish a piece of the work she makes another nest and sends her young. They hatch only from nests that stand: the burner finishes one in a few seconds, and then fewer of them come.'); }
  m.hold2 = Math.max(0, (m.hold2 || 0) - dt);
  if (!(m.hold2 > 0)) NESTS4.forEach(([x, z], k) => { if (seen.nests[k] > .45) m.dead[k] = false; else if (!m.dead[k]) { m.dead[k] = true; if (k < 3 || m.built > 3) { if (m.t > 3 && (k < 3 || m.was && m.was[k])) { m.burnt++; say('', 'That nest is finished. ' + (living().length ? living().length + ' still standing.' : 'None are left standing.'), 3); } } } });
  m.was = seen.nests.map((v, k) => v > .45 || (m.was && m.was[k]));
}
// How much of him she has heard. Near the Well, on his feet, running, shooting: it goes up. Crouched or still it hardly does.
function stir(m, dt, P) {
  const q = m.boss;
  if (!q || q.dead || m.dry) { m.stir = m.rouse = 0; return; }
  const d = Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z), fast = Math.hypot(P.vx, P.vz);
  m.screamIn -= dt;
  if (m.rouse > 0) {
    if (d > STIR_R + 14 || P.dead) m.rouse -= dt; else m.rouse = Math.max(m.rouse, 6);
    if (m.rouse <= 0) { m.rouse = 0; m.stir = .3; }
    return;
  }
  let up = 0;
  if (d < STIR_R && !P.dead) up = (.05 + 1 - d / STIR_R) * (P.crouch ? .3 : fast < 4 ? .45 : P.sprint ? 1.6 : 1);
  if (P.quiet < .15 && d < 150) up += .3;
  m.stir = clamp(m.stir + (up > 0 ? up : -.16) * dt, 0, 1);
  if (m.stir > .25) tipOnce('stir', 'She is listening', 'The bar shows how much the queen has heard of you. Walking, running and shooting near the Well wake her. Go round by the walls, or crouched, and she stays where she is.');
  if (m.stir >= 1) { m.rouse = 9; scream(m); say('She has heard you', 'She will not leave her nests. Get away from the Well and she settles again.', 4); if (m.screamIn <= 0) { m.screamIn = 24; pour(m, 3); } }
}
function leap(m, q, P) {
  let tx = P.x, tz = P.z, up = 46, v = 22;
  if (m.dry) { const d = Math.hypot(L.hull[0] - q.x, L.hull[2] - q.z) || 1; tx = q.x + (L.hull[0] - q.x) / d * 60; tz = q.z + (L.hull[2] - q.z) / d * 60; up = 50; v = 30; }      // out of the dry Well, toward the ship
  else if (Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) > LAKE4.r || Math.hypot(P.x - q.x, P.z - q.z) > 60) { tx = (q.x + LAKE4.x) / 2; tz = (q.z + LAKE4.z) / 2 + 14; }      // nobody to leap at: back toward the middle
  const d = Math.hypot(tx - q.x, tz - q.z) || 1;
  q.lx2 = (tx - q.x) / d; q.lz2 = (tz - q.z) / d; q.vy = up; q.leapV = v; q.ground = false; q.leap = 1.8; m.inWater = 0;
  Fx.burst([q.x, q.y + 1, q.z], 40, { c: [.75, .92, 1], speed: 24, up: 26, life: .9, size: .4, glow: 0 }); Sound.growl(q.far); Sound.thump(q.far);
}
function queen(m, dt, P) {
  const q = m.boss;
  if (!q || q.dead) return;
  if (q.idle) { q.idle = false; q.wait = 2; }                 // (never asleep: she is sitting there, and the mission says when she fights)
  const wet = q.wet > .3, lake = Math.hypot(q.x - LAKE4.x, q.z - LAKE4.z) < LAKE4.r + 2, ice = B.lakeIce, sunk = lake && q.y < ice - 2;
  q.dry = m.dry; q.onLake = lake && !wet && !m.dry;
  if (q.rang > 0 && !m.dry && m.t > (m.rangT || 0)) { m.rangT = m.t + 6; Sound.hit('glass', q.far); tipOnce('coat', 'Her frost coat', 'Nothing gets through it while she sits on cold water: it grows back as fast as it breaks. Take the water away and it can be knocked off. Until then, keep clear of her. (Dropping her through thin ice does crack it.)'); }
  if (q.rang > 0 && q.coat > 0 && Math.random() < dt * 30) Fx.burst([q.x + rand(-4, 4), q.y + rand(4, 13), q.z + rand(-4, 4)], 3, { c: [.85, .96, 1], speed: 16, up: 6, life: .6, size: .35, glow: 0 });
  if (q.stripped && !m.bare) {
    m.bare = true; q.model = 'queenbare'; q.stun = Math.max(q.stun, 2.4); q.state = 'move'; q.act = 0; scream(m); Sound.hit('glass', 0); Sound.boom(5, q.far * .4);
    Fx.burst([q.x, q.y + 8, q.z], 140, { c: [.85, .96, 1], c2: [.5, .8, 1], speed: 44, up: 22, life: 1.4, size: .6, glow: 0 });
    say('Her frost coat is off', 'Everything hurts her now. Pour it on.', 4);
  }
  m.plungeWait = Math.max(0, (m.plungeWait || 0) - dt);
  if (q.onLake && q.ground && !(q.leap > 0) && (m.thinT -= dt) < 0) {      // is what she stands on one cube of ice over water?
    m.thinT = .2;
    const y = Math.floor(q.y + .01);
    let thin = 0;
    for (const [ax, az] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) { const x = Math.floor(q.x + ax), z = Math.floor(q.z + az); let Y = y - 1; if (World.mat(x, Y, z) === 0) Y--; if (World.mat(x, Y, z) === 6 && World.mat(x, Y - 1, z) === 8) thin++; }      // her feet span a groove: she rests on its edges
    // It goes, wide enough that she cannot stand on the rim of the hole.
    if (thin >= 3) { cmd({ k: 'act', what: 'crack', x: q.x, y, z: q.z, r: 8.5, clean: true }); q.stun = Math.max(q.stun, 1.3); q.vx = q.vz = 0; q.state = 'move'; q.act = 0; Fx.burst([q.x, y, q.z], 40, { c: [.8, .94, 1], speed: 22, up: 18, life: .8, size: .4, glow: 0 }); Sound.hit('glass', q.far); Sound.thump(q.far); m.thinT = 1.5; }
  }
  if (wet || sunk) {
    if (wet && !m.dry && m.inWater === 0 && m.plungeWait <= 0) {      // through the ice: it cracks her coat for good
      m.plungeWait = 6; m.plunges++;
      Enemies.damage(q, q.T.coat * .17, null, null, 'plunge');
      Fx.burst([q.x, ice + 1, q.z], 60, { c: [.75, .92, 1], speed: 30, up: 30, life: 1, size: .45, glow: 0 }); Sound.boom(4, q.far);
      say('She is through the ice', 'That has cracked her coat: there will be less of it to knock off later. She climbs out in a few seconds.', 4);
    }
    m.inWater += dt;
    if (wet && q.y < ice - 5 && !(q.leap > 0)) { q.y = Math.min(ice - 5, q.y + 16 * dt); q.vy = 0; }      // she swims with her back out of the water
    if (!(q.leap > 0) && m.inWater > (m.dry ? 4 : 6)) leap(m, q, P);
  } else if (!(q.leap > 0)) m.inWater = 0;
  if (q.leap > 0) {                                           // in the air: a stunned body is carried by its own speed
    q.leap -= dt; q.stun = Math.max(q.stun, .1); q.vx = q.lx2 * (q.leapV || 22); q.vz = q.lz2 * (q.leapV || 22);
    if (q.ground && q.leap < 1.3) q.leap = 0;
  }
  if (!m.dry || q.leap > 0 || sunk) return;
  // Out: the ship for a while, then the marshal for a while. Whoever hurts her enough at the hull gets her attention sooner.
  const now = Math.max(0, q.coat) + q.hp; m.sum = m.sum || now;
  if ((m.turnT -= dt) < 0 || (m.turn === 'hull' && m.sum - now > 260)) { m.turn = m.turn === 'hull' ? 'him' : 'hull'; m.turnT = m.turn === 'hull' ? 15 : 13; m.sum = now; if (m.turn === 'hull' && q.far < 200) { m.warnHull = 2.5; Sound.alarm(); } }
  if (m.turn === 'him' && (q.far > 130 || P.dead)) m.turn = 'hull';
}
// The ship's boosters, and the last of the brood.
function boosters(m, dt, P) {
  if (!m.dry || m.endIn) return;
  m.dryT += dt; m.warnHull = Math.max(0, (m.warnHull || 0) - dt);
  if (m.boost < 1) {
    m.boost = Math.min(1, m.boost + dt / BOOST * (m.bossDown ? 5 : 1));
    if (m.boost >= 1) { Sound.charge(0); say('The boosters are up', m.bossDown ? 'Get aboard and take the helm.' : 'The Meridian can lift, but not with the queen on her. Finish it.', 5); }
  }
  for (const x of [SHIP4.turnX - SHIP4.x1 + 4]) for (const z of [62, 88]) if (Math.random() < dt * 30 * m.boost) Fx.burst([x, SHIP4.floor + 6, z], 2, { c: [.5, .8, 1], c2: [1, .8, .5], speed: 20 * m.boost, dir: [-1, 0, 0], life: .5, size: .5 });
  if (!m.bossDown && (m.shipWave -= dt) < 0) { m.shipWave = 17; const near = P.z < 190; if (brood() < 7) { if (near) rise(m, 'ship', 2 + Math.min(2, living().length >> 1)); else pour(m, 2); } }
  if (!m.bossDown && (m.rockIn -= dt) < 0) {                   // rocks between her and him, to lead her into
    m.rockIn = rand(7, 11); const q = m.boss, k = rand(.2, .6), x = q.x + (P.x - q.x) * k + rand(-8, 8), z = q.z + (P.z - q.z) * k + rand(-8, 8);
    if (q.far < 120 && clearOf(x, z)) { m.rocks.push({ x, z, hot: Math.random() < .5, t: WARN + .2, mites: 0 }); if (!m.showers.last) { m.showers.last = true; say('', 'Rocks from the field. One of them would knock a good piece off her: lead her under it.', 5); } }
  }
}

// ---- The pumps ----
const how = h => h <= 0 ? 3 : h < 55 ? 2 : 1;
const frozenJoint = () => seen.joints.findIndex((v, n) => !M.joint[n]);
function pumps(m, dt, P) {
  JOINTS4.forEach((j, n) => {                                  // the joints thaw, and freeze again
    const ice = seen.joints[n];
    if (!m.power) return;
    if (!m.joint[n] && ice < .4 && !(m.iceT && m.iceT[n] > m.t)) {
      m.joint[n] = true; Sound.door(); Fx.burst(L.joints[n], 20, { c: [.6, .8, 1], speed: 16, up: 4, life: .8, size: .3, glow: 0 });
      const left = m.joint.filter(k => !k).length;
      if (!m.thawed && left) { say('', 'That joint is running. ' + (left === 1 ? 'One more.' : 'Two more.'), 3); if (brood() < 5) rise(m, 'pump', 2); }
      if (m.thawed) say('', 'The pipe is running again.', 2);
      if (!left && !m.thawed) { m.thawed = true; m.siegeIn = 4; anger(m, 3); }
    } else if (m.joint[n] && ice > .6) m.joint[n] = false;
  });
  if (!m.power) return;
  const set = (n, h) => { m.shown[n] = h; cmd({ k: 'act', what: 'pump', n, how: h }); };
  PUMPS4.forEach(([x, z], n) => {
    const h = how(m.pump[n]);
    if (h !== m.shown[n]) set(n, h);
    if (h < 3 && !m.dry && P.far !== 0) {
      const go = m.thawed && frozenJoint() < 0;
      if (Math.random() < dt * (go ? 10 : 3)) Fx.burst([x + rand(-3, 3), B.ground + 11, z + rand(-3, 3)], 1, { c: [.9, .95, 1], speed: 3, up: 10, life: .8, size: .4, glow: 0 });
      Fx.glow([x, B.ground + 5, z], 20, h === 1 ? [.5, 1.8, 1] : [2.2, 1.2, .3]);
    } else if (h === 3 && Math.random() < dt * 14) Fx.burst([x + rand(-2, 2), B.ground + 6, z + rand(-2, 2)], 2, { c: [1, .7, .2], c2: [.3, .3, .3], speed: 10, up: 12, life: .7, size: .35 });
  });
  if (!m.thawed || m.dry) return;
  // The siege: some of the brood for the pumps and the pipe, the others for him.
  if ((m.refit = (m.refit || 8) - dt) < 0) { m.refit = 8; PUMPS4.forEach((p, n) => m.pump[n] > 55 && set(n, 1)); }      // what a stray blast chipped off a sound pump is put back
  if (m.mend) {
    const [x, , z] = L.pumps[m.mend.n];
    if (Math.hypot(P.x - x, P.z - z) > 14 || P.dead) m.mend = null;
    else if ((m.mend.t -= dt) <= 0) { m.pump[m.mend.n] = 100; Sound.charge(0); say('', 'That pump is turning again.', 3); m.mend = null; }
    else if (Math.random() < dt * 30) Fx.burst([x + rand(-4, 4), B.ground + rand(2, 8), z + rand(-4, 4)], 3, { c: [1, .9, .5], speed: 14, up: 8, life: .3, size: .2 });
  }
  const iced = frozenJoint() >= 0, up = m.pump.filter(h => h > 0).length;
  m.flow = iced ? 0 : up / 3;
  m.well = Math.max(0, m.well - m.flow * dt / DRAIN);
  const y = B.lakeBed + Math.ceil(m.well * (B.lakeIce - B.lakeBed));
  if (y < m.level) { m.level = y; cmd({ k: 'act', what: 'drain', y }); const left = m.well * 100; if (!m.half && left < 55) { m.half = true; say('Half the Well is gone', 'The queen can feel it. Her brood is coming thicker.', 4); scream(m); } }
  if (m.flow === 0 && (m.nag = (m.nag || 0) - dt) < 0) { m.nag = 9; say('The pumps have stopped', iced ? 'The pipe has frozen again. Burn the ice off the joint at the marker.' : 'All three are down. Mend one: stand by it and hold on for a few seconds.', 4); }
  if ((m.siegeIn -= dt) < 0 && brood() > 8) m.siegeIn = 2;      // not while the last ones are still all over him
  else if (m.siegeIn < 0) {
    m.siegeIn = m.half ? 10 : 12; m.wave++;
    const n = Math.min(6, 3 + (living().length >> 1) + (m.half ? 1 : 0)), errand = k => {
      if (k % 2) return null;                                  // every other one is for the marshal
      if (k === 2 && m.wave > 1 && !iced && !G.enemies.some(e => e.task && e.task.kind === 'joint' && !e.dead)) { const j = m.wave % 3, [x, y2, z] = L.joints[j]; return { kind: 'joint', n: j, p: [x, y2, z], r: 1.5, bites: 0 }; }
      const ok = [0, 1, 2].filter(q => m.pump[q] > 0); if (!ok.length) return null;
      const q = ok[(m.wave + k) % ok.length]; return { kind: 'pump', n: q, p: L.pumps[q], r: 4.4 };
    };
    const a = Math.min(3, n - 1); pour(m, n - a, k => errand(k + 1)); rise(m, 'pump', living().length ? a : Math.min(a, 2), errand);
    if (m.wave === 1) tipOnce('siege', 'They want the pumps', 'Some of them go for you and the others for the pumps and the pipe. One that is hurt forgets its errand and turns on you.');
  }
  if (m.well <= 0) {
    m.dry = true; m.boss && (m.boss.dry = true); cmd({ k: 'act', what: 'lid' });
    Sound.boom(9, 60); Sound.hit('glass', 20); G.shake = Math.max(G.shake, 1.1); m.inWater = 0; m.turn = 'hull'; m.turnT = 24;
    Fx.burst([LAKE4.x, B.lakeTop, LAKE4.z], 160, { c: [.85, .95, 1], c2: [.6, .8, .95], speed: 60, up: 30, life: 1.8, size: .8, glow: 0 });
    m.later = ['Back to the Meridian', 'The Well is dry, the ice has gone from under the queen, and she is climbing out: she is going for the ship. The boosters need a minute and a half, and every blow she lands on the hull sets them back.', 8]; m.laterIn = .2;
  }
}
// ---- The ember cage ----
// Drawn, not built of cubes: a frame of dark bars with a ring on top, on its stand until it is taken and at the marshal's side
// after that. What is in it shows through the bars: nothing, a live ember (brighter the more life it has) or a dead one.
function cage(p, k, ember) {
  const bar = [.2, .23, .3], h = .8 * k;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let y = -1; y <= 1; y++) Fx.cube([p[0] + sx * h, p[1] + y * h * .8, p[2] + sz * h], .2 * k, bar, .5);
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { Fx.cube([p[0] + dx * h, p[1] - h * 1.05, p[2] + dz * h], .2 * k, bar, .5); Fx.cube([p[0] + dx * h, p[1] + h * 1.05, p[2] + dz * h], .2 * k, bar, .5); }
  Fx.cube([p[0], p[1] + h * 1.5, p[2]], .16 * k, [.5, .55, .6], .8);
  if (ember !== undefined) Fx.cube(p, .45 * k, ember > 0 ? [1, .45 + .3 * ember, .12] : [.2, .12, .1], ember > 0 ? 1.5 + 2.5 * ember : .4);
}
const hasBurner = P => !!(P.alt && P.alt.kind === 'burner' && P.alt.ammo > 0);

// ---- Two pictures ----
// Pale Anchor from straight above, one dot for every four cubes: taken at touchdown and again at take-off, and shown side by
// side on the end screen. Every crater, every burnt nest and the dry Well are in the second one.
function snap() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, high = new Float32Array(N * N), kind = new Uint8Array(N * N);
  for (let pz = 0; pz < N; pz++) for (let px = 0; px < N; px++) {
    const x = px * 4 + 2, z = pz * 4 + 2;
    let y = MAPH - 2, t = 0;
    for (; y > 1; y--) { t = World.mat(x, y, z); if (t !== 0 && t !== 13 && t !== 14 && t !== 15 && t !== 33) break; }
    high[pz * N + px] = y; kind[pz * N + px] = t;
  }
  for (let pz = 0; pz < N; pz++) for (let px = 0; px < N; px++) {
    const i = pz * N + px, y = high[i], t = kind[i], west = high[pz * N + Math.max(0, px - 1)], north = high[Math.max(0, pz - 1) * N + px];
    let col = t === 8 ? [.1, .3, .62] : t === 6 ? [.72, .9, 1] : t === 1 ? (y >= B.rock ? [.62, .76, .86] : [.34, .38, .44]) : t === 2 ? [.4, .4, .42] : t === 10 || t === 12 || t === 16 ? [1, .55, .15] : t === 11 || t === 38 ? [.5, .9, .25] : t === 25 ? [.85, .82, .7] : t === 9 ? [.25, .2, .12] : [.3, .33, .38];
    const lit = t === 8 ? 1 : clamp(.62 + (y - 50) / 150 + (y - west) * .05 + (y - north) * .05, .3, 1.25);
    d[i * 4] = Math.min(255, col[0] * lit * 255); d[i * 4 + 1] = Math.min(255, col[1] * lit * 255); d[i * 4 + 2] = Math.min(255, col[2] * lit * 255); d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
function framed(c, words) {
  const f = document.createElement('figure'); f.style.cssText = 'margin:0;text-align:center;font-size:13px;opacity:.9';
  c.style.cssText = 'position:static;inset:auto;width:230px;height:230px;image-rendering:pixelated;border:1px solid rgba(160,220,255,.5);display:block;margin-bottom:6px';
  const cap = document.createElement('figcaption'); cap.textContent = words; f.append(c, cap);
  return f;
}

// ---- The showers ----
// Rocks from the field. A shower is called ahead of time, and every rock shows a ring on the ground for three seconds before it
// lands: blue for a cold one, red for a hot one. A cold rock leaves a boulder of ice in a crater. A hot one leaves a pool and a
// core that burns for half a minute, and sometimes a cinder mite or two. They kill whatever they land on, either side. They come down
// ahead of the marshal wherever he has got to, and never on a building, a pipe, a pump, a nest, a steam pocket, the Well or the ship.
// [hot?, seconds from the call, cinder mites in it].
const RING = 9, WARN = 3;
const SHOWERS = { first: [[0, WARN + .4], [0, WARN + 1.6], [1, WARN + 2.8]], east: [[0, WARN + .3], [1, WARN + 1.4, 1]], ember: [[1, WARN + .5, 1], [0, WARN + 1.8], [1, WARN + 3, 1]], power: [[0, WARN + .4], [1, WARN + 1.8, 1]] };
function clearOf(x, z) {
  if (x < 34 || z < 34 || x > MAPW - 34 || z > MAPD - 34 || spoke4(x, z) || inShip4(x, z) || Math.hypot(x - 256, z - 90) < 50 || Math.hypot(x - LAKE4.x, z - LAKE4.z) < LAKE4.r + 12) return false;
  for (const k in H4) { const h = H4[k]; if (x > h.x0 - 16 && x < h.x1 + 16 && z > h.z0 - 16 && z < h.z1 + 16) return false; }
  if (PUMPS4.some(([a, b]) => Math.hypot(a - x, b - z) < 20) || NESTS4.some(([a, b]) => Math.hypot(a - x, b - z) < 19) || POCKETS4.some(([a, b]) => Math.hypot(a - x, b - z) < 18)) return false;
  return ![...PIPES4, ...HEAT4].some(([axis, a, , b, n]) => axis === 'x' ? x > a - 12 && x < a + n + 12 && Math.abs(z - b) < 12 : axis === 'z' ? z > b - 12 && z < b + n + 12 && Math.abs(x - a) < 12 : false);
}
function ahead(P) {                                            // where a rock could fall a little ahead of him and to one side: nothing if no place will do
  const fast = Math.hypot(P.vx, P.vz), a0 = fast > 5 ? Math.atan2(P.vx, P.vz) : P.yaw;
  for (let k = 0; k < 14; k++) { const a = a0 + rand(-.8, .8) * (1 + k * .12), d = rand(18, 50) + fast * 1.6, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d; if (clearOf(x, z)) return [x, z]; }
  return null;
}
const byCore = (m, b, r) => m.cores.some(c => Math.hypot(c.x - b.x, c.z - b.z) < r && Math.abs(c.y - b.y) < 14);
const mites = () => G.enemies.filter(e => e.type === 'cinder' && !e.dead).length;
function shower(m, name) { if (m.showers[name]) return false; m.showers[name] = true; for (const [hot, t, n] of SHOWERS[name]) m.rocks.push({ aim: true, hot: !!hot, t, mites: n || 0 }); return true; }
function rocks(m, dt, P) {
  m.underRock = 0;
  for (let k = m.rocks.length - 1; k >= 0; k--) {
    const r = m.rocks[k];
    r.t -= dt;
    if (r.t > WARN) continue;
    if (r.aim) { const at = ahead(P); if (!at) { m.rocks.splice(k, 1); continue; } [r.x, r.z] = at; r.aim = false; }
    if (r.y === undefined) r.y = World.floorAt(r.x, r.z, SKY, 4);
    const far = Math.hypot(P.x - r.x, P.z - r.z), col = r.hot ? [1, .25, .1] : [.35, .65, 1];
    if (r.t > 0) {
      G.marks.push({ p: [r.x, r.y, r.z], r: RING, c: col, t: .05 });
      const q = r.t / WARN, from = [r.x + 110 * q, r.y + 230 * q + 3, r.z - 50 * q];
      Fx.glow(from, r.hot ? 70 : 40, r.hot ? [3, 1.5, .4] : [.8, 1.6, 3]); Fx.tracer(from, [from[0] + 12, from[1] + 25, from[2] - 5], r.hot ? [1, .7, .3] : [.7, .9, 1], .8, .06);
      if (far < RING + 2 && Math.abs(P.y - r.y) < 16) m.underRock = Math.max(m.underRock, 1 - q);
      continue;
    }
    m.rocks.splice(k, 1);
    cmd({ k: 'act', what: 'rock', x: r.x, z: r.z, hot: r.hot });
    Sound.boom(6, far * .5); G.shake = Math.max(G.shake, clamp(1.1 - far / 90, .15, .9));
    Fx.burst([r.x, r.y + 2, r.z], 50, { c: [.8, .92, 1], c2: r.hot ? [1, .6, .2] : [1, 1, 1], speed: 44, up: 26, life: 1.1, size: .5, glow: r.hot ? 1 : 0 }); Fx.light([r.x, r.y + 5, r.z], 110, r.hot ? [3, 1.6, .6] : [1.2, 2, 3], .5);
    if (far < RING && P.y > r.y - 8 && P.y < r.y + 14 && !P.dead) { G.hurt(r.hot ? 50 : 40, null, 'blast'); P.vy = 34; P.ground = false; m.flung = 3; }      // under a roof thicker than that, the roof takes it
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - r.x, e.z - r.z) < RING + e.half && e.y > r.y - 8 && e.y < r.y + 14) Enemies.damage(e, e.type === 'queen' ? 230 : 320, null, null, 'blast');
    if (r.hot) { m.cores.push({ x: r.x, y: r.y - 2, z: r.z, t: 30 }); if (r.mites) m.hatch.push({ x: r.x, y: r.y, z: r.z, t: .9, n: r.mites }); }
  }
  for (let k = m.cores.length - 1; k >= 0; k--) {
    const c = m.cores[k];
    if ((c.t -= dt) <= 0) { m.cores.splice(k, 1); continue; }
    if (Math.hypot(P.x - c.x, P.z - c.z) < 160) { Fx.glow([c.x, c.y + 3, c.z], 30 + 30 * Math.min(1, c.t / 6), [2.6, 1.1, .3]); if (Math.random() < dt * 8) Fx.burst([c.x + rand(-2, 2), c.y + 2, c.z + rand(-2, 2)], 1, { c: [1, .6, .15], speed: 4, up: 12, life: .8, size: .35, g: -14 }); }
  }
  for (let k = m.hatch.length - 1; k >= 0; k--) {
    const h = m.hatch[k];
    if ((h.t -= dt) > 0) continue;
    m.hatch.splice(k, 1);
    for (let n = 0; n < h.n && mites() < 6; n++) {             // thrown clear of the pool the rock lies in
      const a = rand(0, 6.28), x = h.x + Math.sin(a) * 9, z = h.z + Math.cos(a) * 9;
      const e = Enemies.spawn('cinder', null, x, z, { x, z, group: 'new', from: h.y + 10 });
      Enemies.wake(e, false); e.vy = 26; e.ground = false; e.wait = rand(.4, 1);
      Fx.burst([x, e.y + 2, z], 10, { c: [1, .6, .15], speed: 14, up: 12, life: .6, size: .3 });
    }
  }
}
// ---- Steam pockets ----
function pockets(m, P) {
  POCKETS4.forEach(([x, z], n) => {
    if (m.burst[n]) return;
    const y = top4(x, z), far = Math.hypot(P.x - x, P.z - z);
    if (far < 30 && Math.abs(P.y - y) < 20) tipOnce('pocket', 'Steam pocket', 'A dome of clear ice over water that wants out. Hole the lid, with heat or with a shot, and it goes off: it throws whatever stands on it far higher than a jump, and breaks what it does not throw.');
    if (!(seen.pockets[n] < .8)) return;
    m.burst[n] = true; cmd({ k: 'act', what: 'burst', n });
    Sound.boom(5, far * .5); Sound.whoosh(far); G.shake = Math.max(G.shake, clamp(1 - far / 70, .1, .8));
    Fx.burst([x, y + 3, z], 70, { c: [.92, .96, 1], c2: [1, 1, 1], speed: 30, up: 60, life: 1.5, size: .7, glow: 0 }); Fx.light([x, y + 6, z], 90, [1.6, 2, 2.6], .5);
    if (far < 8.5 && Math.abs(P.y - y) < 12 && !P.dead) { P.vy = 70; P.ground = false; m.thrown++; m.flung = 4; }
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < 10 + e.half && Math.abs(e.y - y) < 12) { Enemies.damage(e, e.T.big ? 160 : 90, null, null, 'blast'); if (!e.T.big) { e.vy = 50; e.ground = false; e.stun = Math.max(e.stun, 1); } }
  });
}

const mission = {
  files: ['places4.js', 'level4.js', 'sim.js'],
  tall: true,                                                  // the map is twice as high as levels one and two: the page loads afresh for it
  PLACES: L, STAGES, POSTS, AMBUSHES: [], CACHES, CHECKS: [], SECRETS: [],
  lead: 'Level four. The Meridian came off the desert with her coolant boiled away, and she will not jump dry. Pale Anchor is an asteroid of ice with an old ice mine on it, in the middle of a field of rocks: she has put down beside it to fill her tanks. The mine is dead and frozen, and a rime queen has nested on its water. Carry fire to the furnace, wake the pumps, and take the water out from under her.',
  loading: 'Loading the ice',
  intro: ['Pale Anchor', 'A quarter of the pull you are used to: hold the jump and it goes four times as high, tap it for a hop, and you come down slowly. Leave by the breach in the Meridian\'s side. The queen is straight ahead, on the Well. The engineer\'s shop is past her, to the south-west.'],
  space: -2,
  sound: 'ice',                                                // its air and its music: see audio.js
  orbit: [256, 66, 84, 120, 50],                               // the title screen's camera: round the ship
  traits: { 1: ['Glacier', 'heat melts it, a blast holes it'], 6: ['Clear ice', 'it shatters, melts and floats'], 35: ['Nest', 'the brood\'s husk: it burns'], 2: ['Miners\' stone', 'bullets do not mark it: acid eats it'] },

  waits([what, x, z, group], P) {
    if (group === 'west') return !state().core && P.x > 190;
    return false;
  },
  enter() {
    M = null; Object.assign(seen, unseen()); look();
    mission.tank = G.ALTS.burner.ammo; G.ALTS.burner.ammo = 200;      // a bigger tank here: the burner is this level's tool
  },
  leave() { Render.under = 0; World.gravity = 162; G.player.hop = 0; if (mission.tank) G.ALTS.burner.ammo = mission.tank; },

  report(w) {
    const k = w.marks, J = 5, N = J + JOINTS4.length, S = N + NESTS4.length, K = S + SLEEP4.length;
    if (!k || k.length < K + POCKETS4.length || w.epoch !== (G.epoch || 0)) return;
    [seen.lit, seen.core, seen.face, seen.wet, seen.fallen] = k;
    seen.joints = k.slice(J, N); if (!(M && M.hold2 > 0)) seen.nests = k.slice(N, S); seen.pods = k.slice(S, K); seen.pockets = k.slice(K, K + POCKETS4.length);
  },

  pictures() { const m = state(); return m.pic0 ? [framed(m.pic0, 'Pale Anchor at touchdown'), framed(snap(), 'And at take-off')] : []; },
  root(secs) { const m = state(), P = G.player; if (m.rooted > 0 || P.dead) return; m.rooted = secs; m.rootAt = [P.x, P.z]; Sound.hit('glass', 0); say('', 'Your feet are frozen to the ice.', 2); },
  // A rime crawler asks whether anything is keeping it warm: a live ember carried close by, or the lit furnace.
  warm(e) {
    const m = state();
    return (m.carry === 'ember' && m.ember > 0 && e.far < 9) || (m.lit && Math.hypot(e.x - L.furnace[0], e.z - L.furnace[2]) < 20) || byCore(m, e, 11);
  },
  // What the queen asks: is she roused, what is she after (a place, or nothing: the marshal), and what her blows on the hull do.
  roused() { const m = state(); return m.rouse > 0; },
  quarry() { const m = state(); return m.turn === 'hull' ? L.hull : null; },
  struckHull(q) {
    const m = state(); m.hits++; if (m.boost < 1) m.boost = Math.max(0, m.boost - .035); Sound.hit('metal', q.far * .5); Sound.boom(4, q.far * .6); Sound.alarm();
    if (m.hits === 1 || m.hits % 5 === 0) say('She is on the hull', 'Every blow sets the boosters back. Hurt her enough and she comes for you instead.', 4);
  },
  // What the brood asks: is the errand still worth running, and what does a bite do.
  errandFor(e) { const m = state(), t = e.task; return !m.dry && (t.kind === 'pump' ? m.pump[t.n] > 0 : m.joint[t.n]); },
  bitten(e, t) {
    const m = state();
    if (t.kind === 'pump') {
      m.pump[t.n] = Math.max(0, m.pump[t.n] - 3); m.bit = [m.t, t.n]; Sound.hit('metal', e.far); Fx.burst([(e.x + t.p[0]) / 2, e.y + 2, (e.z + t.p[2]) / 2], 5, { c: [1, .9, .5], speed: 14, up: 8, life: .3, size: .2 });
      if (m.pump[t.n] <= 0) { m.lost++; Sound.boom(5, e.far); Sound.alarm(); say('A pump is down', 'The ' + ['west', 'middle', 'east'][t.n] + ' pump has stopped. Clear them off it and mend it.', 4); }
    } else if (++t.bites >= 3) {
      cmd({ k: 'act', what: 'joint', n: t.n }); m.joint[t.n] = false; (m.iceT = m.iceT || [])[t.n] = m.t + 1; seen.joints[t.n] = 1; Sound.hit('glass', e.far); Sound.alarm();
      say('The pipe is frozen again', 'Nothing moves until the ice is off the joint. Burn it.', 4); e.task = null;
    } else Fx.burst([t.p[0], t.p[1], t.p[2]], 12, { c: [.8, .95, 1], speed: 10, up: 6, life: .6, size: .3, glow: 0 });
  },

  usable(P, near) {
    const m = state(), at = (v, r = 7) => near(v, r) && Math.abs(P.y - v[1]) < 10;
    if (!m.cage && at(L.cage, 8)) return ['cage', 'Take the ember cage'];
    if (L.fuels.some(f => at(f, 7)) && !(P.alt && P.alt.kind === 'burner' && P.alt.ammo >= G.ALTS.burner.ammo)) return ['fuel', P.alt && P.alt.kind !== 'burner' ? 'Swap the ' + G.ALTS[P.alt.kind].name + ' for a full burner' : 'Fill a burner from the drum'];
    if (!m.core && at(L.core, 11)) return m.cage ? ['core', 'Put the ember in the cage'] : ['', 'It would burn through a suit. The engineer\'s shop has a cage for this.'];
    if (m.core && !m.lit && m.ember <= 0 && near([DERRICK4.x, B.ground, DERRICK4.z], 11)) return ['relight', 'Light the ember again at the bore'];
    if (!m.lit && at(L.furnace, 9)) {
      if (m.carry !== 'ember') return ['', 'The furnace is cold. It wants the live ember from the drill house.'];
      if (seen.face > .42) return ['', 'The furnace is under ice. Burn it off first.'];
      return m.ember > 0 ? ['furnace', 'Put the ember in the furnace'] : ['', 'The ember has gone out. Lay a flame with the burner and stand by it.'];
    }
    if (!m.power && at(L.lever, 8)) return !m.lit ? ['', 'Dead. The pipes behind it are cold: the furnace has to burn first.'] : m.heat < HEAT_WAY ? ['', 'The heat is on its way down the pipe. A moment.'] : ['power', 'Throw the switch'];
    if (m.thawed && !m.dry && !m.mend) { const n = L.pumps.findIndex((p, k) => m.pump[k] < 60 && near(p, 11) && P.y < B.ground + 9); if (n >= 0) return ['mend' + n, m.pump[n] > 0 ? 'Mend the pump' : 'Start the pump again']; }
    if (m.dry && near(L.ramp, 11) && Math.abs(P.y - L.ramp[1]) < 10 && !m.endIn) return !m.bossDown ? ['', 'Not with the queen on the ice.'] : m.boost < 1 ? ['', 'The boosters are still powering up.'] : ['helm', 'Take off'];
    if (!m.dry && m.cage && near(L.ramp, 9) && Math.abs(P.y - L.ramp[1]) < 10) return ['', 'She will not jump dry. Her tanks are empty.'];
    return null;
  },
  use(id) {
    const m = state(), P = G.player;
    if (id === 'fuel') {
      P.alt = { kind: 'burner', ammo: G.ALTS.burner.ammo }; P.gun = 1; Sound.pickup();
      say('', 'Burner full. The drum fills it as often as you come back.', 3);
    } else if (id === 'cage') {
      m.cage = true; Sound.pickup();
      const given = !P.alt;                                   // the burner comes with it, unless his hands are full of another gun
      if (given) { P.alt = { kind: 'burner', ammo: G.ALTS.burner.ammo }; P.gun = 1; }
      anger(m, 4);
      m.later = ['To the drill house, in the east', 'The cage hangs at your side, empty. The ember that goes in it is under the avalanche, across the map. ' + (given ? 'There was a burner with the cage, and it is in your hands: ' + Keys.short('gun2') + ' selects it.' : hasBurner(P) ? 'Your burner will melt the way in: ' + Keys.short('gun2') + ' selects it.' : 'The red drum in the corner swaps your gun for a full burner, and that melts the way in.'), 10]; m.laterIn = .2;
    } else if (id === 'core' || id === 'relight') {
      if (id === 'core') {
        m.core = true; cmd({ k: 'act', what: 'core' }); anger(m, 4); m.podWait = 1.5;
        m.later = ['To the heating plant, in the west', 'Carry the ember across the map to the furnace. The bar is its life: about half a minute away from fire. Lay a patch of flame with the burner and stand by it, and it comes back. Two of the miners\' machines are waking in here: get moving.', 9]; m.laterIn = .2;
      }
      m.carry = 'ember'; m.ember = 1; m.outSaid = false; Sound.pickup(); Sound.charge(0);
      if (id !== 'core') say('Alight again', 'Go.', 4);
    } else if (id === 'furnace') {
      m.lit = true; m.carry = null; cmd({ k: 'act', what: 'furnace' }); Sound.charge(0); Sound.pickup(); Sound.whoosh(0); anger(m, 4);
      m.later = ['To the pump house, in the south-east', 'The ember stays here and the furnace burns. The heat is running down the red-banded pipes: the lamps on them light as it goes. Follow them to the pump house and throw the switch.', 9]; m.laterIn = .2;
    } else if (id === 'power') {
      m.power = true; Sound.door(); Sound.charge(0); anger(m, 3);
    } else if (id.startsWith('mend')) { m.mend = { n: +id.slice(4), t: 2.5 }; Sound.ui(); }
    else if (id === 'helm') {
      m.endIn = 4; Sound.charge(0); Sound.door(); G.shake = Math.max(G.shake, .8); G.god = true;
      say('Lift off', 'The Meridian is coming off the ice with full tanks.', 5);
    }
    return true;
  },

  // The stages that are behind the player.
  done(P) {
    const m = state();
    if (!m.carried) {                                          // what was brought from level three
      m.carried = true;
      if (G.carry && G.time < 1) G.unpack(G.carry);
    }
    if (!G.opened) { G.opened = true; G.intro = false; }
    if (inHouse(P, H4.drill) || m.core) m.dug = true;
    return [m.cage, m.cage && m.dug, m.core, m.lit, m.power, m.thawed, m.dry, m.bossDown && m.boost >= 1];
  },
  goal(S, P) {
    const m = state(), id = S.id, at = (v, label, up = 6) => ({ p: [v[0], v[1] + up, v[2]], label });
    const closest = list => list.sort((a, b) => Math.hypot(a[0][0] - P.x, a[0][2] - P.z) - Math.hypot(b[0][0] - P.x, b[0][2] - P.z))[0];
    if (id === 'cage') return at(L.cage, 'Ember cage');
    if (id === 'dig') return hasBurner(P) ? at(P.x > L.dig[0] && Math.abs(P.z - L.dig[2]) < 14 ? L.drill : L.dig, P.x > L.dig[0] - 30 ? 'Melt through here' : 'The buried drill house', 8) : at(closest(L.fuels.map(f => [f]))[0], 'Get a burner from the drum', 8);
    if (id === 'core') return at(L.core, 'The ember', 4);
    if (id === 'light') return m.ember <= 0 && !hasBurner(P) ? at([DERRICK4.x, B.ground, DERRICK4.z], 'Light the ember at the bore', 8) : P.x > H4.plant.x1 - 1 ? at(L.hall, 'Heating plant: melt the doorway', 6) : at(L.furnace, seen.face > .42 ? 'Melt the ice off the furnace' : 'Put the ember in the furnace', 6);
    if (id === 'power') return at(L.lever, 'The switch', 6);
    if (id === 'thaw') { const q = closest([0, 1, 2].filter(k => !m.joint[k]).map(k => [L.joints[k]])); return q ? at(q[0], 'Frozen joint', 4) : null; }
    if (id === 'pump') {
      const ice = frozenJoint(), down = [0, 1, 2].find(k => m.pump[k] <= 0), bit = m.bit && m.t - m.bit[0] < 2 ? m.bit[1] : -1;
      return ice >= 0 ? at(L.joints[ice], 'Frozen again: burn it', 4) : down !== undefined ? at(L.pumps[down], 'Mend this pump', 13) : bit >= 0 ? at(L.pumps[bit], 'They are on this pump', 13) : at(L.pumps[1], 'Defend the pumps', 13);
    }
    if (id === 'queen') return m.boss && !m.boss.dead ? { p: [m.boss.x, m.boss.y + m.boss.tall + 4, m.boss.z], label: m.turn === 'hull' ? 'Rime queen: going for the ship' : 'Rime queen' } : at(L.door, 'The Meridian: boosters powering up', 10);
    if (id === 'ship') return at(L.ramp, 'The Meridian');
    return null;
  },
  note() {
    const m = state(), id = STAGES[G.stage].id;
    if (id === 'thaw') return 'Joints thawed  ' + m.joint.filter(Boolean).length + ' of 3';
    if (id === 'pump') return 'Water left in the Well  ' + Math.ceil(m.well * 100) + '%';
    if (id === 'queen') return 'Boosters  ' + Math.floor(m.boost * 100) + '%';
    return '';
  },

  tick(dt, P) {
    const m = state();
    m.t += dt;
    World.gravity = GRAVITY;
    m.flung = Math.max(0, (m.flung || 0) - dt); P.hop = m.flung > 0 ? 0 : 10;      // a jump is cut short when the key is let go, but not a throw by steam or a blast
    if (G.phase === 'intro' && Math.hypot(P.x - L.start[0], P.z - L.start[2]) > 30) G.phase = 'out';
    // ---- The opening ----
    // The Meridian has threaded the field and put down a moment ago: she is still settling, and rocks cross the sky.
    if (!m.pic0 && m.t > 1.5 && World.mat(256, 2, 256) !== 0) m.pic0 = snap();
    if (!m.began) { m.began = true; m.sky = 10; Sound.thump(0); Sound.door(); }
    if (m.sky > 0) {
      m.sky -= dt; G.shake = Math.max(G.shake, .4 * (m.sky / 10) ** 2);
      if ((m.skyT = (m.skyT || 0) - dt) < 0) {
        m.skyT = rand(.2, .6);
        const hot = Math.random() < .3, a = [P.x + rand(-170, 170), B.ground + rand(70, 170), P.z + rand(70, 240)], side = Math.random() < .5 ? -1 : 1, b = [a[0] + side * rand(50, 110), a[1] - rand(10, 40), a[2] + rand(-30, 30)];
        Fx.tracer(a, b, hot ? [1, .7, .3] : [.75, .9, 1], 1.6, .45); Fx.light(b, 60, hot ? [3, 1.5, .4] : [.8, 1.6, 3], .3);
        if (Math.random() < .25) Sound.boom(4, 260);
      }
    }
    // ---- Places, named once ----
    if (!G.msg) for (const [name, there, text] of PLACE_NOTES) if (!m.notes[name] && there(P)) { m.notes[name] = true; say(name, text, 6); break; }

    // ---- Hailers: each is put on its ledge once ----
    if (!m.hailers) {
      m.hailers = true;
      for (const k of HAILERS4) { const [x, y, z, nx, nz] = HAIL4[k], e = Enemies.spawn('hailer', null, x, z, null); e.spot = k; [e.x, e.y, e.z] = [x + .5 + nx * 1.5, y - 5.2, z + .5 + nz * 1.5]; e.dorm = true; e.wait = rand(1, 3); }
    }
    for (const e of G.enemies) {
      if (e.type !== 'hailer' || e.dead) continue;
      if (e.how === 'down' && !e.counted) { e.counted = true; m.downed++; if (e.far < 90) tipOnce('hailerdown', 'It is down', 'It lies on its back with its heart showing. Shoot it now: in a moment it runs for another wall and climbs back up.'); } else if (e.how !== 'down') e.counted = false;
      if (e.how === 'hang' && e.rang > 0 && (m.ringT || 0) < m.t) { m.ringT = m.t + .25; Sound.hit('glass', e.far); }
      if (e.how === 'hang' && !e.dorm && e.far < 84) tipOnce('hailer', 'Hailer', 'Up on its ledge hardly anything gets through its plates. Bring it down: a grenade or any blast beside it, or melt or shoot away the ledge it hangs from. On the ground its heart is bare.');
    }
    if (G.enemies.some(e => e.type === 'cinder' && !e.idle && !e.dead && e.far < 70)) tipOnce('cinder', 'Cinder mite', 'It rides in on the hot rocks, and the ice runs to water where it walks. Fire is nothing to it. One burst from the freezer kills it, and so does water deep enough to stand in. It goes for a rime crawler as readily as for you.');

    // ---- The showers ----
    if (P.z > 165 && shower(m, 'first')) { Sound.alarm(); if (!G.msg || G.msg.t > 2) say('Rocks from the field', 'Each one shows a ring where it will land: blue for ice, red for a burning one. Keep out of the rings. Whatever you lead into one is finished.', 6); }
    if (m.cage && P.x > 300) shower(m, 'east');
    if (m.carry === 'ember' && P.x < 360) shower(m, 'ember');
    if (m.lit && P.x > 190) shower(m, 'power');
    rocks(m, dt, P);
    pockets(m, P);
    // The burner held on ice: besides the burning fuel it throws, the flame itself eats a hole where it points. (Fuel alone was put out
    // by its own meltwater, and a door of ice took half a minute.)
    const fuel = P.alt && P.alt.kind === 'burner' ? P.alt.ammo : 0, aim = G.aim && G.aim.p;
    if (fuel < (m.fuel || 0) && P.gun === 1 && aim && Math.hypot(aim[0] - P.x, aim[1] - P.y - 7, aim[2] - P.z) < 38) {
      cmd({ k: 'act', what: 'torch', x: aim[0], y: aim[1], z: aim[2], r: 3.3 });
      if (aim[1] > P.y + 3 && aim[1] < P.y + 13) cmd({ k: 'act', what: 'torch', x: aim[0], y: P.y + 2.4, z: aim[2], r: 3 });      // and down to his feet: a hole to walk through, not a window
    }
    m.fuel = fuel;
    // ---- Thin ice: the lid of the Well takes a marshal's weight, but not a marshal landing from a full jump ----
    if (P.ground && !m.wasGround && m.pvy < -30 && !P.dead && Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) < LAKE4.r + 2) {
      const fx = Math.floor(P.x), fy = Math.floor(P.y) - 1, fz = Math.floor(P.z);
      if (World.mat(fx, fy, fz) === 6 && (World.mat(fx, fy - 2, fz) === 8 || World.mat(fx, fy - 3, fz) === 8)) {
        cmd({ k: 'act', what: 'crack', x: P.x, y: fy, z: P.z, r: 5.2 }); Sound.hit('glass', 0); G.shake = Math.max(G.shake, .4);
        Fx.burst([P.x, P.y, P.z], 24, { c: [.8, .95, 1], speed: 16, up: 10, life: .7, size: .3, glow: 0 });
        tipOnce('thin', 'Thin ice', 'The Well\'s ice takes your weight, but not a landing from a full jump. Out here, keep your feet down, or be ready to climb out.');
      }
    }
    m.wasGround = P.ground; m.pvy = P.vy;

    if (m.later && (m.laterIn -= dt) <= 0) { say(...m.later); m.later = null; }      // said after the objective's own words, which would otherwise cover it
    // ---- The ember ----
    if (m.carry === 'ember') {
      const warm = byCore(m, P, 11) || byFire(P), crawler = G.enemies.some(e => e.type === 'rime' && !e.dead && !e.idle && !(e.hot > 0) && e.far < 9), wet = P.wet > .3 && coldHere(m, P);
      if (warm) m.ember = Math.min(1, m.ember + dt / 1.5);
      else if (m.ember > 0) m.ember = Math.max(0, m.ember - dt / EMBER * (wet ? 5 : crawler ? 1.8 : 1));
      if (warm && m.ember > 0) m.outSaid = false;
      if (m.ember <= 0 && !m.outSaid) { m.outSaid = true; Sound.hurt(); say('The ember is out', 'Lay a patch of flame with the burner and stand by it: that lights it again.', 6); }
      const hand = [P.x + Math.sin(P.yaw) * 2, P.y + 6, P.z + Math.cos(P.yaw) * 2];
      if (m.ember > 0) { Fx.glow(hand, 30 + 20 * m.ember, [2.6, 1.2, .3]); if (Math.random() < dt * 14) Fx.burst(hand, 1, { c: [1, .6, .15], speed: 5, up: 8, life: .5, size: .3, g: -16 }); }
      // It melts the ice of the plant's doorway and over the furnace by itself, slowly: the burner is quicker.
      if (m.ember > 0 && P.x < H4.plant.x1 + 8 && inBox(P, H4.plant.x0, H4.plant.x1 + 8, H4.plant.z0, H4.plant.z1) && (m.meltT = (m.meltT || 0) - dt) < 0) { m.meltT = .3; cmd({ k: 'act', what: 'melt', x: P.x + Math.sin(P.yaw) * 4, y: P.y + 2, z: P.z + Math.cos(P.yaw) * 4, r: 4 }); }
    } else if (!m.core) { Fx.glow([L.core[0], L.core[1] + 1, L.core[2]], 46, [2.6, 1.1, .3]); if (P.x > 340 && Math.random() < dt * 8) Fx.burst([L.core[0], L.core[1], L.core[2]], 1, { c: [1, .6, .15], speed: 4, up: 9, life: .7, size: .3, g: -14 }); }
    if (!m.cage) { Fx.glow([L.cage[0], L.cage[1] + 5, L.cage[2]], 26, [.5, 1.6, 2]); cage([L.cage[0], L.cage[1] + 5, L.cage[2]], 1.7); }
    else if (!m.lit && !P.dead) cage([P.x + Math.sin(P.yaw + 1.3) * 2.7, P.y + 3.6, P.z + Math.cos(P.yaw + 1.3) * 2.9], 1.3, m.carry === 'ember' ? m.ember : undefined);
    // ---- The furnace, and its heat on the way down the pipes ----
    if (m.lit) {
      const f = [L.furnace[0], B.ground + 5.5, 186];
      cage(f, 1.6, 1);                                         // the cage and the ember stay in the fire
      if (Math.hypot(P.x - f[0], P.z - f[2]) < 130) { Fx.glow([f[0], f[1] + 1, f[2] + 4], 80, [2.6, 1.3, .4]); if (Math.random() < dt * 20) Fx.burst([f[0] + rand(-3, 3), f[1], f[2] + rand(-1, 2)], 1, { c: [1, .6, .15], c2: [1, .85, .3], speed: 5, up: 12, life: .8, size: .4, g: -18 }); }
      for (const x of [HEARTH4.x0 + 4, HEARTH4.x1 - 4]) if (Math.random() < dt * 9) Fx.burst([x, B.ground + H4.plant.high + 17, HEARTH4.z0 + 4], 1, { c: [.75, .78, .82], speed: 4, up: 14, life: 2.6, size: 1.1, glow: 0, g: -6 });      // smoke from the stacks: the plant can be seen to be working from anywhere
      if (m.heat < 640) {
        m.heat += dt * 46;
        if ((m.heatT = (m.heatT || 0) - dt) < 0) { m.heatT = .35; cmd({ k: 'act', what: 'heat', far: m.heat }); }
        if (m.heat >= HEAT_WAY && !m.heatSaid && !m.power) { m.heatSaid = true; if (!G.msg) say('', 'The heat has reached the pump house.', 3); }
      }
    }
    // ---- The queen, her nests, the pumps, the ship ----
    if (!m.boss) m.boss = G.enemies.find(e => e.type === 'queen') || null;
    if (m.boss && m.boss.dead && !m.bossDown) {
      m.bossDown = true; say('The queen is dead', m.boost >= 1 ? 'Get aboard and take the helm.' : 'And her brood goes with her. With nothing on the hull the boosters are nearly there.', 5);
      m.rises.length = 0; for (const e of G.enemies) if (e.type === 'rime' && !e.dead) { e.task = null; e.shatter = rand(.2, 2); }
    }
    for (const e of G.enemies) {
      if (e.shatter > 0 && !e.dead && (e.shatter -= dt) <= 0) Enemies.damage(e, 9999, null, null, 'blast');
      if (e.idle && e.post && e.post.group === 'well' && !(m.rouse > 0) && e.far > 24) { e.look = .5; e.sees = false; }      // her own young sleep as long as she does
      else if (e.idle && e.post && e.post.group === 'well' && m.rouse > 0 && e.wakeIn === undefined && e.far < 130) e.wakeIn = rand(.3, 2);
    }
    stir(m, dt, P); queen(m, dt, P); nests(m, dt); pumps(m, dt, P); boosters(m, dt, P);
    SECRETS4.forEach(([x, y, z, r, name, loot], k) => {
      if (m.secrets[k] || Math.hypot(P.x - x, P.z - z) > r || Math.abs(P.y - y) > 8 || !P.ground) return;
      m.secrets[k] = true; Sound.sting('secret');
      say('Secret found', name + '. ' + m.secrets.filter(Boolean).length + ' of ' + SECRETS4.length + '.', 4);
      loot.forEach((kind, n) => G.drop(kind, P.x + (n ? 3 : -3), P.y + 1, P.z));
    });
    if (m.rooted > 0) {                                       // her breath: feet frozen to the ice
      m.rooted -= dt; P.x = m.rootAt[0]; P.z = m.rootAt[1]; P.vx = P.vz = 0; if (P.vy > 0) P.vy = 0;
      if (Math.random() < dt * 30) Fx.cube([P.x + rand(-1.5, 1.5), P.y + rand(0, 2), P.z + rand(-1.5, 1.5)], .45, [.75, .94, 1], 1.4);
    }
    // Cold water: nothing but the crawlers lasts in it.
    for (const e of G.enemies) {
      if (e.dead || e.T.fly || e.type === 'rime' || e.type === 'queen' || !(e.wet > .45) || !coldHere(m, e)) continue;
      Enemies.damage(e, (e.T.big ? 55 : 30) * dt, null, null, 'cold');
    }
    const inCold = !P.dead && P.wet > .55 && coldHere(m, P);
    m.cold = clamp(m.cold + (inCold ? dt / 3 : -dt / 2), 0, 1);
    if (inCold && m.cold >= 1) { G.hurt(9 * dt, null, 'cold'); P.chill = Math.max(P.chill, .4); if ((m.gasp = (m.gasp || 0) - dt) < 0) { m.gasp = 1.2; Sound.hurt(); } }
    if (inCold) tipOnce('cold', 'Cold water', 'A suit holds this water off for about three seconds. After that it kills. Get out, or freeze it and stand on the ice.');

    // ---- Sleepers ----
    // The plant's wake one after another when he comes with the ember, the drill's two when he takes it. Breaking their ice wakes them too.
    if ((m.podWait -= dt) < 0) {
      const list = G.enemies.filter(e => e.type === 'sleeper' && !e.dead), up = list.filter(e => !e.asleep).length;
      const next = list.filter(e => e.asleep && e.pod !== undefined && (SLEEP4[e.pod][3] === 'drill' ? m.core && e.far < 60 : m.carry === 'ember' && e.far < (SLEEP4[e.pod][0] > 110 ? 62 : 44) && (SLEEP4[e.pod][0] > 110 || P.x < H4.plant.x1 + 3))).sort((a, b) => a.far - b.far)[0];
      m.podWait = 1;
      if (next && up < 3) { m.podWait = 4; cmd({ k: 'act', what: 'pod', n: next.pod }); next.cracked = true; }
    }
    for (const e of G.enemies) {
      if (e.type !== 'sleeper' || e.dead) continue;
      if (e.pod === undefined && !e.woken) {                  // just put in its block: asleep until the ice is gone
        e.pod = SLEEP4.findIndex(([x, , z]) => Math.hypot(x - e.x, z - e.z) < 6); e.idle = false; e.asleep = true;
        if (e.pod < 0) { e.pod = undefined; e.woken = true; e.asleep = false; }
      }
      if (e.asleep && e.pod !== undefined) {
        if (e.cracked || seen.pods[e.pod] < .8 || e.burn > 0 || e.hp < e.top) {
          e.asleep = false; e.woken = true; e.pod = undefined; e.stun = .9; e.frozen = 0; m.woke++; Sound.hit('glass', e.far); Sound.servo(e.far);
          if (e.far < 80) tipOnce('sleeper', 'Sleeper', 'A mining frame the miners left standing in the ice. Melt or break its block and it wakes. It charges in a straight line and hammers what it reaches. Electricity hurts it most, and a burst from the freezer puts it back to sleep for a while.');
        } else { e.stun = 4; e.frozen = 4; e.vx = e.vz = 0; }
      } else if (e.frozen > 2.5 && !e.asleep && !e.again) { e.again = true; e.stun = e.frozen = 12; }      // the freezer puts a woken one back to sleep
      else if (e.again && e.frozen <= 0) e.again = false;
    }
    // The freezer only feeds a crawler.
    for (const e of G.enemies) if (e.type === 'rime' && !e.dead && e.frozen > 0) { e.frozen = 0; e.stun = Math.min(e.stun, .2); e.hp = e.top; tipOnce('rimeice', 'Rime crawler', 'The freezer does it nothing but good. Fire is what it cannot stand.'); }
    if (G.enemies.some(e => e.type === 'rime' && !e.idle && e.far < 70)) tipOnce('rime', 'Rime crawler', 'It freezes any water it walks over, and mends itself for as long as it is cold. Fire stops both and slows it to a crawl: burning, or anywhere near a flame, it is only a slow skitter.');

    rises(m, dt);
    if (m.endIn > 0) { m.endIn -= dt; G.shake = Math.max(G.shake, .4); if (m.endIn <= 0) { m.endIn = 0; G.god = false; GAME.finish(true); } }
    const heat = clamp(G.enemies.filter(e => !e.idle && !e.dead && !e.asleep && !e.dorm && e.type !== 'queen' && e.far < 90).length / 5 + (m.thawed ? .4 : 0) + (m.rouse > 0 || m.dry ? .4 : 0), 0, 1);
    Sound.music(G.state === 'play', heat);
  },

  ending(won, clock) {
    const m = state(), mins = G.time / 60;
    const points = (mins < 15 ? 2 : mins < 24 ? 1 : 0) + (G.downs === 0 ? 2 : 1) + (m.lost === 0 ? 1 : 0) + (m.hits <= 4 ? 1 : 0) + (m.secrets.every(Boolean) ? 1 : 0), rating = points >= 6 ? 'S' : points >= 5 ? 'A' : points >= 3 ? 'B' : 'C';
    return won ? ['Level four complete: rating ' + rating, `The Meridian is off Pale Anchor with full tanks, and the furnace is burning for whoever comes next. Time ${clock(G.time)}. Kills ${G.kills}. Damage taken: ${Math.round(G.took)}. Nests burnt: ${m.burnt} of ${m.built}. Hailers knocked off their walls: ${m.downed}. Pumps lost: ${m.lost}. Blows on the hull: ${m.hits}. Secrets found: ${m.secrets.filter(Boolean).length} of ${SECRETS4.length}.`]
      : ['You are down', `You got as far as "${STAGES[G.stage].title}". Kills ${G.kills}. Time ${clock(G.time)}.`];
  },
  hud({ label, bar, S, H, cx, rx, ry, RED, AMBER, TEAL }) {
    const m = state(), P = G.player, id = STAGES[G.stage].id, line = H * .74;
    if (id === 'dig' && P.x > L.dig[0] - 26 && !m.dug)
      label(!hasBurner(P) ? 'A BURNER MELTS THIS: THE RED DRUM BY THE SLIDE FILLS ONE' : P.gun !== 1 ? 'PRESS ' + Keys.short('gun2') + ' FOR THE BURNER' : 'HOLD FIRE ON THE ICE AND WALK IN AS IT MELTS', cx, line, 13, AMBER, 'center', 700);
    if (m.carry === 'ember') {
      const col = m.ember < .3 ? RED : AMBER;
      label(m.ember <= 0 ? 'EMBER OUT  LAY A FLAME AND STAND BY IT' : 'EMBER  CARRY IT TO THE FURNACE', cx, line, 13, col, 'center', 700);
      bar(cx - 80 * S, line + 6 * S, 160 * S, 7 * S, m.ember, col);
    }
    if (m.mend) { label('MENDING THE PUMP  STAY CLOSE', cx, line, 13, AMBER, 'center', 700); bar(cx - 80 * S, line + 6 * S, 160 * S, 7 * S, 1 - m.mend.t / 2.5, AMBER); }
    if (m.cold > .02) {
      const y = H * (m.carry ? .79 : .74), col = m.cold >= 1 ? RED : TEAL;
      label(m.cold >= 1 ? 'FREEZING  GET OUT OF THE WATER' : 'COLD WATER', cx, y, 13, col, 'center', 700);
      bar(cx - 80 * S, y + 6 * S, 160 * S, 7 * S, m.cold, col);
    }
    const q = m.boss, w = Math.min(cx, 520 * S), top = 80 * S;
    if (q && !q.dead && m.dry) {
      const coat = Math.max(0, q.coat === undefined ? q.T.coat : q.coat);
      label(coat > 0 ? 'RIME QUEEN  FROST COAT: BURN IT OR BLAST IT OFF' : 'RIME QUEEN  HER COAT IS OFF', cx, top - 6 * S, 16, coat > 0 ? TEAL : AMBER, 'center', 700);
      bar(cx - w / 2, top, w, 10 * S, q.hp / q.top, RED); if (coat > 0) bar(cx - w / 2, top + 13 * S, w, 6 * S, coat / q.T.coat, TEAL);
      if (m.warnHull > 0) label('SHE IS GOING FOR THE SHIP', cx, H * .68, 15, RED, 'center', 700);
    } else if (q && !q.dead && (m.stir > .02 || m.rouse > 0)) {
      const up = m.rouse > 0, col = up ? RED : m.stir > .6 ? AMBER : TEAL;
      label(up ? 'THE QUEEN IS AWAKE  GET AWAY FROM THE WELL' : m.stir > .6 ? 'THE QUEEN IS STIRRING' : 'THE QUEEN IS LISTENING', cx, top - 6 * S, 14, col, 'center', 700);
      bar(cx - 110 * S, top, 220 * S, 8 * S, up ? 1 : m.stir, col);
    }
    if (m.underRock > 0) label('IN THE RING  MOVE', cx, H * .68, 15, RED, 'center', 700);
    if (m.thawed && !m.dry) {
      label(m.flow > 0 ? 'THE WELL  ' + Math.ceil(m.well * 100) + '% LEFT' : 'PUMPS STOPPED', rx, ry + 2 * S, 18, m.flow > 0 ? AMBER : RED, 'right', 700);
      bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.well, AMBER);
      m.pump.forEach((h, n) => { const y = ry + (36 + n * 20) * S, hit = m.bit && m.bit[1] === n && m.t - m.bit[0] < 1, col = h <= 0 || hit ? RED : h < 55 ? AMBER : TEAL; label(['WEST', 'MIDDLE', 'EAST'][n] + ' PUMP' + (h <= 0 ? '  DOWN' : ''), rx - 96 * S, y + 7 * S, 12, col, 'right', 700); bar(rx - 90 * S, y, 84 * S, 7 * S, h / 100, col); });
    } else if (m.dry && m.boost < 1) { label('BOOSTERS  ' + Math.floor(m.boost * 100) + '%', rx, ry + 2 * S, 18, AMBER, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, m.boost, AMBER); }
  }
};
mission.state = state;
GAME.missions[4] = mission;
})();
