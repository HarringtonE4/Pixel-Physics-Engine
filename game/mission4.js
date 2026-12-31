// Level four: Pale Anchor, an asteroid of ice in the middle of a field of them. The Meridian came out of level three's desert
// with her coolant boiled away, and ice is water: she has put down by an old ice mine to fill her tanks. The mine's works are
// dead, so the marshal has to go out and wake them: heat, then power, then water, and then the pipe back to the ship.
// This file is the level's "mission": its stages, who lives where, and what it does each frame. The map itself is built by
// level4.js in the worker; places4.js says where things are. The pull here is a quarter of the other levels'.
(() => {
const { G, say, tipOnce } = GAME;
const L = LEVEL4, B = BASE4, R = ROOMS4;
const cmd = (...m) => G.cmds.push(...m);
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAVITY = 162 / 4;                                       // the pull here: a jump goes four times as high as at home
const SKY = MAPH - 4, UP = B.ground + 18, DEEP = B.hollow + 14, HIGH = B.high + 10;      // heights to look down from: anywhere, the open ice, the mine, the plateau
const EMBER = 22, HOSE = 45;                                   // seconds an ember lives in the open; seconds of water the tanks need

const STAGES = [
  { id: 'board', title: 'Reach the Ice Works', hint: 'The Meridian has boiled off her coolant, and Pale Anchor is made of water. The miners\' station, the Ice Works, stands at the head of the valley north of the ship: follow the supply pipe up the Run. The board in its yard says what the pumps need. You weigh a quarter of what you should here: a jump goes four times as high.' },
  { id: 'cage', title: 'Take the ember cage', hint: 'Heat, power, water, in that order. Nothing on this rock burns by itself, and the furnace is cold. The ember cage hangs in the furnace hall, west of the board, and the drum beside it fills a burner.' },
  { id: 'west', title: 'Melt a way through the Curtain', hint: 'The ember is the core of a rock that came down beyond the Curtain, the wall of glacier west of the Works. The wall is too high to jump, even here. Take the burner in hand, hold fire on the ice at the marker, and walk in as the tunnel opens: about forty cubes through. A blast holes it too. No burner? The red drum in the furnace hall fills one.' },
  { id: 'core', title: 'Take the burning core', hint: 'The fallen rock lies on an island in a pool of its own meltwater: the Fall. Its core is still alight. Bring the cage to it.' },
  { id: 'light', title: 'Carry the ember to the furnace', hint: 'Back east through your tunnel to the furnace hall of the Ice Works, where the cage hung. The bar is the ember\'s life: about twenty seconds away from fire, less near a rime crawler, hardly any in water. A burning rock or a patch of burner flame brings it back. If it dies, the rock in the Fall lights it again.' },
  { id: 'mine', title: 'Go down into the Hollows', hint: 'Power comes from the old mine under the yard, the Hollows, and its lift went long ago. Watch the sky.' },
  { id: 'power', title: 'Bridge the cable and throw the breaker', hint: 'The cable in the floor of the gallery is broken in three places. At each break a block of ice lies in a pan: melt it, and the water carries the current across. Then throw the breaker at the east end. Standing water freezes over again, and the crawlers freeze it on purpose. Once the cable is live, so is the water.' },
  { id: 'acid', title: 'Open the bulkhead', hint: 'Water comes from the Header, the station\'s high tank, and the way up to it is the sump shaft behind the stone bulkhead south of the breaker. Bullets do not mark that stone. The cold store off the north side of the gallery holds blocks of frozen acid: carry one to the bulkhead, set it down against the stone and warm it.' },
  { id: 'feed', title: 'Open the feed valve', hint: 'Behind the bulkhead is the foot of the sump shaft: sixty cubes of smooth wall. The valve at its foot lets the tank above run into it.' },
  { id: 'climb', title: 'Ride the water up the shaft', hint: 'The shaft is filling and a field has shut its foot. This water kills in a few seconds. Freeze it under you with the freezer and stand on the sheet: ice floats, and each sheet is a stair. At the top, jump for the rim.' },
  { id: 'dam', title: 'Break the Header\'s dam', hint: 'The Header is the frozen tank on the hill north-east of the shaft. A plug of clear ice in its south wall looks out over the canyon where the crawlers nest. A channel of old pump oil runs along the dam to the plug: an ice fuse. Light its near end and keep to the high ground.' },
  { id: 'valve', title: 'Open the lake valve', hint: 'The flood has drowned the nests and torn out their wall across the channel. Follow the water down to the Lake. The valve is on the intake tower in the middle of it, and the crawlers\' queen is on the ice between. The ice is thin, and nothing but her brood lasts in that water.' },
  { id: 'pumps', title: 'Start the pumps', hint: 'Heat, power, water. The pump lever is in the pump house at the Works, east of the board.' },
  { id: 'thaw', title: 'Thaw the pipe', hint: 'The pumps are pushing against ice: the pipe down the Run has frozen at each of its three joints. Melt or break the collar of ice at every one.' },
  { id: 'hose', title: 'Fill the tanks', hint: 'Water is at the foot of the Run. The hose lies there, by the ship, and the tanks want forty-five seconds of it. It only runs while you stand by it, and a crawler on it freezes it solid: fire keeps them from freezing anything.' },
  { id: 'ship', title: 'Take off', hint: 'The tanks are full. Board the Meridian and take the helm.' }
];

// Who lives where: [what, x, z, group, height to look down from, stands still?]. Crawlers wander by their pits; a sleeper stands in its block.
const rime = (x, z, group, from = UP) => ['rime', x, z, group, { from }];
const POSTS = [
  rime(240, 338, 'run'), rime(272, 320, 'run'), rime(250, 300, 'run'),
  rime(218, 258, 'yard'), rime(296, 258, 'yard'), rime(262, 226, 'yard'),
  rime(120, 246, 'west'), rime(104, 222, 'west'), rime(92, 258, 'west'),
  rime(310, 190, 'mine', DEEP), rime(344, 184, 'mine', DEEP), rime(356, 160, 'mine', DEEP),
  rime(396, 146, 'nest', B.canyon + 14), rime(424, 166, 'nest', B.canyon + 14), rime(436, 140, 'nest', B.canyon + 14), rime(408, 182, 'nest', B.canyon + 14), rime(388, 172, 'nest', B.canyon + 14), rime(440, 190, 'nest', B.canyon + 14),
  rime(372, 330, 'lake'), rime(446, 268, 'lake'),
  ['cinder', 96, 214, 'fall', { from: UP }], ['cinder', 100, 270, 'fall', { from: UP }], ['cinder', 116, 264, 'fall', { from: UP }],      // hatched from the fallen rock
  ['queen', 436, 296, 'queen', { from: UP, hold: true }],
  ...SLEEP4.map(([x, y, z], n) => ['sleeper', x + .5, z + .5, n < 4 ? 'curtain' : n < 6 ? 'west' : 'mine', { from: y + 8, hold: true }])
];
// What lies about: [kind, x, z, height to look down from].
const CACHES = [
  ['medkit', 250, 330, UP], ['ammo', 264, 300, UP], ['burner', 250, 362, UP],
  ['freezer', 216, 268, UP], ['medkit', 236, 270, UP], ['ammo', 226, 274, UP],
  ['arc', 298, 230, UP], ['ammo', 276, 228, UP], ['medkit', 240, 236, UP],
  ['medkit', 122, 236, UP], ['burner', 98, 258, UP], ['ammo', 110, 214, UP],
  ['burner', 282, 196, DEEP], ['arc', 336, 180, DEEP], ['medkit', 366, 196, DEEP], ['ammo', 368, 150, DEEP], ['burner', 342, 158, DEEP],
  ['freezer', 351, 210, B.hollow + 10], ['freezer', 358, 217, B.hollow + 10], ['medkit', 360, 210, B.hollow + 10],
  ['burner', 350, 190, HIGH], ['medkit', 344, 150, HIGH], ['ammo', 352, 120, HIGH],
  ['bomber', 342, 288, UP], ['freezer', 346, 310, UP], ['medkit', 338, 304, UP], ['ammo', 348, 318, UP], ['burner', 330, 296, UP],
  ['ammo', 246, 412, UP], ['medkit', 268, 410, UP]
];

// What each place is, said once on the way in. [name, is the player there?, what it is].
const inBox = (P, x0, x1, z0, z1) => P.x >= x0 && P.x <= x1 && P.z >= z0 && P.z <= z1;
const inHouse = (P, h) => inBox(P, h.x0 + 2, h.x1 - 2, h.z0 + 2, h.z1 - 2) && P.y < B.ground + h.high;
const below = P => P.y < B.roof - 1;
const PLACE_NOTES = [
  ['The Run', P => P.y >= B.rock && inBox(P, RUN4.x0 - 6, RUN4.x1 + 6, RUN4.z0, RUN4.z1 - 20), 'The miners\' road, and their supply pipe overhead on its pylons. Crawlers have dug their pits along it.'],
  ['The Ice Works', P => P.y >= B.rock && inBox(P, YARD4.x0, YARD4.x1, YARD4.z0, YARD4.z1) && !Object.values(HOUSES4).some(h => inHouse(P, h)), 'The station\'s yard: furnace hall to the west, pump house to the east, bunk house to the south. The board stands in the middle.'],
  ['The furnace hall', P => inHouse(P, HOUSES4.furnace), 'The furnace melted the ice the pumps moved. The ember cage is on its stand, and the fuel drum beside it fills a burner as often as you like.'],
  ['The pump house', P => inHouse(P, HOUSES4.pumps), 'The pumps that sent meltwater down the pipe to whatever ship was waiting. The lever is on the north wall.'],
  ['The bunk house', P => inHouse(P, HOUSES4.bunks), 'Where the miners slept. They left in a hurry, and left their stores.'],
  ['The Curtain', P => P.y >= B.rock && inBox(P, CURTAIN4.x1 + 1, CURTAIN4.x1 + 26, 200, 290), 'A wall of old glacier from one side of the rock to the other. The miners left machines standing in it: they are still there, in the ice.'],
  ['The Fall', P => Math.hypot(P.x - FALL4.x, P.z - FALL4.z) < FALL4.r + 6, 'Where the rock came down. The pool is its own meltwater, and warm: nothing freezes here while the core burns.'],
  ['The cable gallery', P => below(P) && inBox(P, R.gallery.x0, R.gallery.x1, R.gallery.z0, R.gallery.z1), 'The mine\'s main gallery. The station\'s power ran along the cable in its floor, from the breaker at the east end. The drum at the west end fills a burner.'],
  ['The cold store', P => below(P) && inBox(P, R.store.x0, R.store.x1, R.store.z0, R.store.z1), 'The miners cut with acid and kept it frozen, in blocks, where it could do no harm.'],
  ['The sump', P => below(P) && inBox(P, R.sump.x0, R.sump.x1, R.sump.z0, R.shaft.z1), 'The foot of the sump shaft. Meltwater from the Header came down it to the pumps.'],
  ['The plateau', P => P.y >= B.high - 2 && inBox(P, PLATEAU4.x0, PLATEAU4.x1, PLATEAU4.z0, PLATEAU4.z1), 'The high ice. The Header is on the hill to the north-east, and the canyon under its dam is thick with nests. The field on the miners\' stair is down now: fall off, and the door in the south face is the way back up.'],
  ['The canyon', P => P.y < B.high - 8 && inBox(P, CANYON4.x0, CANYON4.x1, CANYON4.z0, CHANNEL4.z1), 'The crawlers\' nests, under the Header\'s dam.'],
  ['The Lake', P => Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) < LAKE4.r + 10, 'The station\'s reservoir, under two cubes of ice. The intake tower in the middle has the valve on top.']
];

// What the worker last said.
const unseen = () => ({ lit: 0, core: 0, struck: 0, panWater: [0, 0, 0], panIce: [1, 1, 1], bulk: 1, breached: 0, feed: 0, shaft: 0, plug: 1, wet: 0, wall: 0, joints: [1, 1, 1], pods: SLEEP4.map(() => 1), pockets: POCKETS4.map(() => 1) }), seen = unseen();
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, board: false, cage: false, west: false, core: false, carry: null, ember: 0, outSaid: false, lit: false, strikeIn: 0, struck: false, below: false, live: false,
  secrets: SECRETS4.map(() => false), taken: RACKS4.map(() => false), lakeTaken: LAKE_BLOCKS4.map(() => false), rooted: 0, rootAt: null, inWater: 0, thinT: 0, locks: 0, eaten: 0, sets: 0, breached: false, feed: false, top: false, fuse: false, plug: false, flooded: false, boss: null, bossDown: false, valve: false, pumps: false, joint: [false, false, false], thawed: false,
  hold: HOSE, filled: false, frozen: false, near: false, endIn: 0, cold: 0, rises: [], wave: 0, waves: 0, notes: {}, zap: 0, nag: 0, lakeWave: 12, mineWave: 0, panDone: [false, false, false], woke: 0, drowned: 0,
  rocks: [], cores: [], hatch: [], showers: {}, lakeRock: 8, homeRock: 3, burst: POCKETS4.map(() => false), thrown: 0, hailers: false, wasGround: true, pvy: 0, underRock: 0 });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); Object.assign(seen, unseen()); look(); } return M; };
const look = () => { Render.space = -2; Render.under = B.rock; World.gravity = GRAVITY; };
const coldHere = (m, P) => !(!m.core && Math.hypot(P.x - FALL4.x, P.z - FALL4.z) < FALL4.pool + 4) && !(m.lit && Math.abs(P.x - 226) < 12 && Math.abs(P.z - 214) < 12);
const HOT = new Set([10, 12, 13, 16]);                         // lava, embers, fire, burning oil
function byFire(P) {
  const x = Math.floor(P.x), y = Math.floor(P.y), z = Math.floor(P.z);
  for (let dz = -4; dz <= 4; dz += 2) for (let dx = -4; dx <= 4; dx += 2) for (const dy of [-1, 1, 4]) if (HOT.has(World.mat(x + dx, y + dy, z + dz))) return true;
  return false;
}
const panOk = n => seen.panWater[n] >= .35;
const PAN_NAMES = ['west', 'middle', 'east'];

// Crawlers do not appear out of the air: they come up out of their pits. The pit is marked for a moment first, and ice flies.
function rise(m, group, n) {
  const pits = BURROWS4.filter(b => b[2] === group), P = G.player;
  pits.sort((a, b) => Math.hypot(a[0] - P.x, a[1] - P.z) - Math.hypot(b[0] - P.x, b[1] - P.z));
  for (let k = 0; k < n && k < pits.length; k++) {
    const [x, z] = pits[k], from = group === 'mine' ? B.hollow + 8 : top4(x, z) + 6, y = World.floorAt(x, z, from, 4);
    m.rises.push({ x, y, z, from, t: 1 + k * .35 });
    G.marks.push({ p: [x, y + 4, z], r: 4, c: [.6, .9, 1], t: 1 + k * .35 });
  }
}
function rises(m, dt) {
  for (let k = m.rises.length - 1; k >= 0; k--) {
    const b = m.rises[k], far = Math.hypot(G.player.x - b.x, G.player.z - b.z);
    if (Math.random() < dt * 24) Fx.burst([b.x + rand(-2, 2), b.y + 3, b.z + rand(-2, 2)], 2, { c: [.8, .95, 1], speed: 12, up: 14, life: .6, size: .25, glow: 0 });
    if ((b.t -= dt) > 0) continue;
    m.rises.splice(k, 1);
    const e = Enemies.spawn('rime', null, b.x, b.z, { x: b.x, z: b.z, group: 'new', from: b.from });
    e.born2 = true; Enemies.wake(e, false); e.vy = 30; e.ground = false; e.wait = rand(.3, .9);
    Fx.burst([b.x, b.y + 4, b.z], 18, { c: [.8, .95, 1], c2: [1, 1, 1], speed: 22, up: 16, life: .7, size: .3, glow: 0 }); Sound.thump(far);
  }
}
const risen = () => G.enemies.filter(e => e.born2 && !e.dead).length + (M ? M.rises.length : 0);

// ---- The queen ----
// Her attacks are in dwellers4.js. Here is what the Lake does to her. On its old ice she mends. Ice one cube thick (her own
// charges score it down to that, and so does water that froze lately) goes under her. In the water she stops mending, and after
// seven seconds she leaps out. A burst of the freezer while she is in the water freezes a collar round her: eight seconds held,
// her back open. A block of frozen acid thrown on her back then, and warmed by a few shots, takes a quarter of her.
function leap(m, q, P) {
  let tx = P.x, tz = P.z;
  if (Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) > LAKE4.r || Math.hypot(P.x - q.x, P.z - q.z) > 60) { tx = (q.x + LAKE4.x) / 2; tz = (q.z + LAKE4.z) / 2 + 14; }      // nobody to leap at: back toward the middle
  const d = Math.hypot(tx - q.x, tz - q.z) || 1;
  q.lx2 = (tx - q.x) / d; q.lz2 = (tz - q.z) / d; q.vy = 46; q.ground = false; q.leap = 1.8; m.inWater = 0;
  Fx.burst([q.x, B.lakeIce + 1, q.z], 40, { c: [.75, .92, 1], speed: 24, up: 26, life: .9, size: .4, glow: 0 }); Sound.growl(q.far); Sound.thump(q.far);
}
function queen(m, dt, P) {
  const q = m.boss;
  if (!q || q.dead || q.idle) return;
  const wet = q.wet > .3, lake = Math.hypot(q.x - LAKE4.x, q.z - LAKE4.z) < LAKE4.r + 2, ice = B.lakeIce;
  q.onLake = lake && !wet && !(q.locked > 0);
  if (q.far < 110) tipOnce('queen', 'The rime queen', 'On the Lake\'s old ice she mends through her feet, and bullets barely mark her. She is too heavy for thin ice: where she has charged, the ice is scored down to one cube, and it will not carry her twice. A rock from the sky or a grenade holes it too. In the water she does not mend. Freeze her in there with the freezer and her back is open.');
  if (q.onLake && q.ground && !(q.leap > 0)) {
    if (q.hp < q.top) { q.hp = Math.min(q.top, q.hp + 20 * dt); if (Math.random() < dt * 16) Fx.burst([q.x + rand(-4, 4), q.y + .5, q.z + rand(-4, 4)], 1, { c: [.3, .9, .95], speed: 3, up: 11, life: .8, size: .25 }); }
    if ((m.thinT -= dt) < 0) {                                // is what she stands on one cube of ice over water?
      m.thinT = .2;
      const y = Math.floor(q.y + .01);
      let thin = 0;
      for (const [ax, az] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) { const x = Math.floor(q.x + ax), z = Math.floor(q.z + az); let Y = y - 1; if (World.mat(x, Y, z) === 0) Y--; if (World.mat(x, Y, z) === 6 && World.mat(x, Y - 1, z) === 8) thin++; }      // her feet span a groove: she rests on its edges
      // It goes, wide enough that she cannot stand on the rim of the hole.
      if (thin >= 3) { cmd({ k: 'act', what: 'crack', x: q.x, y, z: q.z, r: 8.5, clean: true }); q.stun = Math.max(q.stun, 1.3); q.vx = q.vz = 0; q.state = 'move'; q.act = 0; Fx.burst([q.x, y, q.z], 40, { c: [.8, .94, 1], speed: 22, up: 18, life: .8, size: .4, glow: 0 }); Sound.hit('glass', q.far); Sound.thump(q.far); m.thinT = 1.5; }
    }
  }
  if (wet) {
    m.inWater += dt;
    if (q.y < ice - 5 && !(q.leap > 0)) { q.y = Math.min(ice - 5, q.y + 16 * dt); q.vy = 0; }      // she swims with her back out of the water, where a gun can reach it
    tipOnce('queenwet', 'She is in the water', 'She does not mend there, and the gun bites. Freeze the water round her with the freezer and she is held, her back open. Left alone she climbs out in a few seconds.');
    if (!(q.locked > 0) && q.frozen > 0 && m.inWater > .4) {
      q.locked = 8; m.locks++; q.held = [q.x, ice - 5, q.z];
      cmd({ k: 'act', what: 'collar', x: q.x, z: q.z, r0: 5.8, r1: 9.5 }); Sound.hit('glass', 0); Sound.charge(0);
      say('She is frozen in', m.carry === 'acid' ? 'Throw the block onto her back.' : 'Eight seconds, and her back is open. The blocks of frozen acid on the tower are for this.', 4);
    } else if (!(q.locked > 0) && !(q.leap > 0) && m.inWater > 7) leap(m, q, P);
  } else if (!(q.leap > 0)) m.inWater = 0;
  if (q.locked > 0) {
    q.locked -= dt; q.stun = Math.max(q.stun, .25); q.vx = q.vy = q.vz = 0;
    [q.x, q.y, q.z] = q.held;                                 // the freezer's own sheet forms round her too, and would lift her out of it
    if (Math.random() < dt * 24) Fx.cube([q.x + rand(-6, 6), ice + 2 + rand(0, 3), q.z + rand(-6, 6)], .5, [.7, .93, 1], 1.5);
    if (q.acid > 0) {
      Fx.glow([q.x, q.y + 13, q.z], 26, [.7, 1.8, .3]);
      if (q.warmed >= 18) {
        q.acid = 0; q.warmed = 0; m.eaten++;
        Enemies.damage(q, q.top / 4, null, null, 'eaten');
        Fx.burst([q.x, q.y + 12, q.z], 50, { c: [.6, 1, .2], speed: 26, up: 16, life: 1, size: .45 }); Sound.hit('glass', 0); Sound.spit(0);
        cmd({ k: 'fill', x: q.x + 7.5, y: ice + 1.5, z: q.z, r: 2, t: 11 });
        if (!q.dead) say('', 'The acid takes a quarter of her.', 3);
      }
    }
    if (q.locked <= 0 && !q.dead) {                           // she breaks out, and more of the lake goes with her
      if (q.acid > 0) { q.acid = 0; cmd({ k: 'act', what: 'set', x: q.x + 10, y: ice + 2, z: q.z - 2 }); }
      cmd({ k: 'act', what: 'crack', x: q.x, y: ice + 2, z: q.z, r: 10, clean: true });
      leap(m, q, P);
    }
  }
  if (q.leap > 0) {                                           // in the air: a stunned body is carried by its own speed
    q.leap -= dt; q.stun = Math.max(q.stun, .1); q.vx = q.lx2 * 22; q.vz = q.lz2 * 22;
    if (q.ground && q.leap < 1.3) q.leap = 0;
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
// side on the end screen. Every crater, the strike, the drowned canyon and the holes in the Lake are in the second one.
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
// core that burns for half a minute, and sometimes a cinder mite or two. They kill whatever they land on, either side.
// [x, z, hot?, seconds from the call, cinder mites in it]. The marshal covers ground quickly, so the first shower's rocks are not
// aimed until their rings are due: 'run' puts one beside the Run a little ahead of wherever the marshal has got to.
const RING = 9, WARN = 3;
const SHOWERS = {
  first: [['run', 0, 0, WARN + .4], ['run', 0, 0, WARN + 1.6], ['run', 0, 0, WARN + 2.8], ['run', 0, 0, WARN + 4]],
  ember: [[118, 232, 1, WARN + .2, 1], [128, 262, 0, WARN + 1.4]],
  ember2: [[192, 268, 1, WARN + .2, 1], [198, 226, 0, WARN + 1.2]]
};
const beside = (P, n) => {
  for (let k = 0; ; k++) {                                     // never on the steam pocket: a rock would set it off before anyone had seen it
    const x = PIPE4.x + (n % 2 ? 1 : -1) * rand(12, 26), z = clamp(P.z - 48 + rand(-14, 14), RUN4.z0 + 8, RUN4.z1 - 8);
    if (k > 8 || Math.hypot(x - POCKETS4[0][0], z - POCKETS4[0][1]) > 16) return [x, z];
  }
};
const byCore = (m, b, r) => m.cores.some(c => Math.hypot(c.x - b.x, c.z - b.z) < r && Math.abs(c.y - b.y) < 14);
const mites = () => G.enemies.filter(e => e.type === 'cinder' && !e.dead).length;
function shower(m, list) { list.forEach(([x, z, hot, t, n], k) => m.rocks.push(x === 'run' ? { aim: k + 1, hot: !!hot, t, mites: 0 } : { x, z, hot: !!hot, t, mites: n || 0 })); }
function rocks(m, dt, P) {
  m.underRock = 0;
  for (let k = m.rocks.length - 1; k >= 0; k--) {
    const r = m.rocks[k];
    r.t -= dt;
    if (r.t > WARN) continue;
    if (r.aim) { [r.x, r.z] = beside(P, r.aim); r.aim = 0; }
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
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - r.x, e.z - r.z) < RING + e.half && e.y > r.y - 8 && e.y < r.y + 14) Enemies.damage(e, 320, null, null, 'blast');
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
  lead: 'Level four. The Meridian came off the desert with her coolant boiled away, and she will not jump dry. Pale Anchor is an asteroid of ice with an old ice mine on it, in the middle of a field of rocks: she has put down beside it to fill her tanks. The mine is dead and frozen. Wake it: heat, then power, then water.',
  loading: 'Loading the ice',
  intro: ['Pale Anchor', 'A quarter of the pull you are used to: hold the jump and it goes four times as high, tap it for a hop, and you come down slowly. The field is still coming down round her. The Ice Works is north, up the valley under the pipe.'],
  space: -2,
  sound: 'ice',                                                // its air and its music: see audio.js
  orbit: [256, 64, 428, 84, 40],                               // the title screen's camera: round the ship in the Bowl
  traits: { 1: ['Glacier', 'the asteroid itself: it chips, a blast holes it, and anything hot melts it to water. Under the ice it is rock, which only breaks'], 6: ['Clear ice', 'it shatters, melts and floats'], 2: ['Miners\' stone', 'bullets do not mark it: acid eats it'], 9: ['Pump oil', 'it burns, and fire runs along it'] },

  waits([what, x, z, group], P) {
    const m = state();
    if (group === 'run' || group === 'yard') return false;
    if (group === 'curtain') return P.x > CURTAIN4.x1 + 70;
    if (group === 'west' || group === 'fall') return !(m.west || P.x < CURTAIN4.x1 + 8);
    if (group === 'mine') return !m.struck;
    if (group === 'nest') return !(P.y >= B.high - 4 && P.x > 320 && P.z < 250) && !(P.x > CANYON4.x0 && P.z < CHANNEL4.z1 && P.x < CANYON4.x1);
    return Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) > 150 || P.y < B.rock - 2;
  },
  enter() {
    M = null; Object.assign(seen, unseen()); look();
    mission.tank = G.ALTS.burner.ammo; G.ALTS.burner.ammo = 200;      // a bigger tank here: the burner is this level's tool
  },
  leave() { Render.under = 0; World.gravity = 162; G.player.hop = 0; if (mission.tank) G.ALTS.burner.ammo = mission.tank; },

  report(w) {
    const k = w.marks;
    if (!k || k.length < 19 || w.epoch !== (G.epoch || 0)) return;
    [seen.lit, seen.core, seen.struck] = k;
    seen.panWater = k.slice(3, 6); seen.panIce = k.slice(6, 9);
    [seen.bulk, seen.breached, seen.feed, seen.shaft, seen.plug, seen.wet, seen.wall] = k.slice(9, 16);
    seen.joints = k.slice(16, 19); seen.pods = k.slice(19, 19 + SLEEP4.length);
    if (k.length >= 19 + SLEEP4.length + POCKETS4.length) seen.pockets = k.slice(19 + SLEEP4.length, 19 + SLEEP4.length + POCKETS4.length);
  },

  // A rime crawler asks whether anything is keeping it warm: a live ember carried close by, or the lit furnace.
  pictures() { const m = state(); return m.pic0 ? [framed(m.pic0, 'Pale Anchor at touchdown'), framed(snap(), 'And at take-off')] : []; },
  root(secs) { const m = state(), P = G.player; if (m.rooted > 0 || P.dead) return; m.rooted = secs; m.rootAt = [P.x, P.z]; Sound.hit('glass', 0); say('', 'Your feet are frozen to the ice.', 2); },
  warm(e) {
    const m = state();
    return (m.carry === 'ember' && m.ember > 0 && e.far < 9) || (m.lit && Math.hypot(e.x - L.furnace[0], e.z - L.furnace[2]) < 16 && e.y > B.rock) || byCore(m, e, 11);
  },

  usable(P, near) {
    const m = state(), at = (v, r = 7) => near(v, r) && Math.abs(P.y - v[1]) < 10;
    if (at(L.board, 9) && !m.board) return ['board', 'Read the board'];
    if (!m.cage && at(L.cage)) return ['cage', 'Take the ember cage'];
    if ((at(L.fuel, 7) || at(L.fuel2, 7)) && !(P.alt && P.alt.kind === 'burner' && P.alt.ammo >= G.ALTS.burner.ammo)) return ['fuel', P.alt && P.alt.kind !== 'burner' ? 'Swap the ' + G.ALTS[P.alt.kind].name + ' for a full burner' : 'Fill a burner from the drum'];
    if (!m.core && at(L.core, 9)) return m.cage ? ['core', 'Take the burning core'] : ['', 'It would burn through a suit. The Ice Works has an ember cage for this.'];
    if (m.core && !m.lit && m.carry === 'ember' && m.ember <= 0 && at(L.core, 10)) return ['relight', 'Light the ember again at the rock'];
    if (!m.lit && at(L.furnace, 8)) return m.carry === 'ember' && m.ember > 0 ? ['furnace', 'Light the furnace'] : ['', m.carry === 'ember' ? 'The ember is dead. The rock in the Fall will light it again.' : 'Cold. It wants a live ember, and nothing on this rock burns by itself.'];
    if (!m.live && at(L.breaker, 8)) return ['breaker', 'Throw the breaker'];
    if (m.carry === 'acid' && m.boss && !m.boss.dead && m.boss.locked > 0 && Math.hypot(P.x - m.boss.x, P.z - m.boss.z) < 36) return ['throwacid', 'Throw the block onto her back'];
    if (!m.carry && m.boss && !m.boss.dead && !m.boss.idle) {
      const n = LAKE_BLOCKS4.findIndex(([x, z], k) => !m.lakeTaken[k] && Math.hypot(x + 2 - P.x, z + 2 - P.z) < 9 && Math.abs(P.y - LAKE_BLOCK_Y4) < 12);
      if (n >= 0) return ['lblock' + n, 'Take a block of frozen acid'];
    }
    if (!m.breached && !m.carry && below(P) && inBox(P, R.store.x0, R.store.x1, R.store.z0, R.store.z1) && m.taken.some(t => !t)) {
      const n = RACKS4.findIndex(([x, z], k) => !m.taken[k] && Math.hypot(x + 2 - P.x, z + 2 - P.z) < 9);
      if (n >= 0) return ['block' + n, 'Take a block of frozen acid'];
    }
    if (!m.feed && at(L.feed, 8)) return ['feed', 'Open the feed valve'];
    if (!m.fuse && at(L.fuse, 9)) return ['fuse', 'Light the ice fuse'];
    if (!m.valve && near(L.valve, 9) && Math.abs(P.y - L.valve[1]) < 8) return !m.plug ? ['', 'The wheel turns, and nothing comes: the Header\'s dam is still shut.'] : m.boss && !m.boss.dead ? ['', 'Not with the queen on the ice.'] : ['valve', 'Open the lake valve'];
    if (!m.pumps && at(L.pumps, 8)) {
      const lack = [!m.lit && 'heat', !m.live && 'power', !m.valve && 'water'].filter(Boolean);
      return lack.length ? ['', 'The pumps will not start. Still missing: ' + lack.join(', ') + '.'] : ['pumps', 'Start the pumps'];
    }
    if (m.filled && near(L.ramp, 11) && Math.abs(P.y - L.ramp[1]) < 10 && !m.endIn) return ['helm', 'Take off'];
    if (!m.filled && near(L.ramp, 9) && Math.abs(P.y - L.ramp[1]) < 10) return ['', 'She will not jump dry. Her tanks are empty.'];
    // Last, so that a block still in his arms never stands between the marshal and a valve, a lever or the helm.
    if (m.carry === 'acid') return at(L.bulkhead, 13) && !m.breached ? ['setacid', 'Set the block against the bulkhead'] : ['dropacid', 'Put the block down'];
    return null;
  },
  use(id) {
    const m = state(), P = G.player;
    if (id === 'board') {
      m.board = true; Sound.ui();
      say('The board', 'PUMPS: NO HEAT. NO POWER. NO WATER. The furnace is cold, the breaker in the mine is open, and the lake valve is shut. Heat first: the ember cage is in the furnace hall, west of here.', 9);
    } else if (id === 'fuel') {
      P.alt = { kind: 'burner', ammo: G.ALTS.burner.ammo }; P.gun = 1; Sound.pickup();
      say('', 'Burner full. The drum fills it as often as you come back.', 3);
    } else if (id === 'cage') {
      m.cage = true; m.board = true; Sound.pickup();
      const given = !P.alt;                                   // the burner comes with it, unless his hands are full of another gun
      if (given) { P.alt = { kind: 'burner', ammo: G.ALTS.burner.ammo }; P.gun = 1; }
      m.later = ['Ember cage taken', 'It hangs at your side, empty: the ember is the core of a burning rock beyond the Curtain, the wall of ice to the west. Fire melts the wall. ' + (given ? 'A burner came off the stand with the cage and is in your hands: ' + Keys.short('gun2') + ' selects it.' : hasBurner(P) ? 'Your burner will do it: ' + Keys.short('gun2') + ' selects it.' : 'The red drum beside the stand swaps your gun for a full burner.'), 10]; m.laterIn = .2;
    } else if (id === 'core' || id === 'relight') {
      if (id === 'core') { m.core = true; cmd({ k: 'act', what: 'core' }); for (const e of G.enemies) if (e.idle && e.post && e.post.group === 'west') e.wakeIn = rand(.5, 3); rise(m, 'ember', 2); }
      m.carry = 'ember'; m.ember = 1; m.outSaid = false; Sound.pickup(); Sound.charge(0);
      if (id !== 'core') say('Alight again', 'Go.', 5);
      tipOnce('ember', 'The ember', 'The bar shows how long it has. Rime crawlers and water kill it quickly. Standing by anything that burns brings it back: lay a patch of flame with the burner when it runs low. A live ember keeps crawlers from freezing or mending while they are near it.');
    } else if (id === 'furnace') {
      m.lit = true; m.carry = null; m.strikeIn = 16; cmd({ k: 'act', what: 'furnace' }); Sound.charge(0); Sound.pickup(); Sound.alarm();
      say('The furnace is lit', 'Heat. And the sky has noticed: a big rock is coming down on the north of the yard. Keep clear of the red ring.', 7);
    } else if (id === 'breaker') {
      const dry = [0, 1, 2].filter(n => !panOk(n));
      if (dry.length) { Sound.zap(0); say('The breaker trips out', 'The cable is dead at the ' + dry.map(n => PAN_NAMES[n]).join(' and the ') + ' break: the pan there is dry, or frozen over. Melt the ice in it.', 6); }
      else { m.live = true; Sound.zap(0); Sound.charge(0); say('Power', 'The cable is live from end to end, and so is the water in its pans. The bulkhead to the sump is south of here.', 6); }
    } else if (id.startsWith('block')) {
      const n = +id.slice(5);
      m.taken[n] = true; m.carry = 'acid'; cmd({ k: 'act', what: 'take', n }); Sound.pickup();
      say('Frozen acid', 'Harmless while it is cold. The bulkhead is in the south wall of the gallery, at its east end.', 6);
    } else if (id.startsWith('lblock')) {
      const n = +id.slice(6);
      m.lakeTaken[n] = true; m.carry = 'acid'; cmd({ k: 'act', what: 'takeL', n }); Sound.pickup();
      say('Frozen acid', 'Harmless while it is cold. Get her into the water, freeze her in, and throw it on her back.', 5);
    } else if (id === 'throwacid') {
      const q = m.boss;
      m.carry = null; q.acid = 1; q.warmed = 0; Sound.thump(0);
      Fx.burst([q.x, q.y + 12, q.z], 16, { c: [.6, 1, .3], speed: 10, up: 8, life: .6, size: .35 });
      say('', 'The block is on her back. Warm it: shoot it.', 4);
    } else if (id === 'setacid') {
      const K = BULKHEAD4, x = K.x0 + 3 + (m.sets % 3) * 4;
      m.carry = null; m.sets++; cmd({ k: 'act', what: 'set', x, y: B.hollow, z: K.wall[0] - 4 }); Sound.thump(0);
      say('', 'The block is against the stone. Warm it: the burner, or anything that burns.', 5);
    } else if (id === 'dropacid') {
      m.carry = null; cmd({ k: 'act', what: 'set', x: P.x + Math.sin(P.yaw) * 5 - 2, y: Math.floor(P.y), z: P.z + Math.cos(P.yaw) * 5 - 2 }); Sound.thump(0);
    } else if (id === 'feed') {
      m.feed = true; cmd({ k: 'act', what: 'feed' }); Sound.door(); Sound.alarm();
      say('The feed is open', 'The tank is coming down the shaft, and a field has shut its foot behind you. Do not stay in the water: freeze it and stand on the ice.', 7);
    } else if (id === 'fuse') {
      m.fuse = true; cmd({ k: 'act', what: 'fuse' }); Sound.whoosh(0);
      say('The fuse is lit', 'The fire is running along the dam to the plug. Stay up here.', 5);
    } else if (id === 'valve') {
      m.valve = true; Sound.door(); Sound.pickup();
      say('The valve is open', 'Water. The lake is running to the pumps. Back to the Ice Works: the lever is in the pump house.', 6);
    } else if (id === 'pumps') {
      m.pumps = true; Sound.charge(0); Sound.door();
      say('The pumps are running', 'And pushing against ice: the pipe has frozen at its three joints down the Run. Thaw each one.', 6);
    } else if (id === 'helm') {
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
      if (G.carry && G.time < 1) { P.alt = G.carry.alt ? { ...G.carry.alt } : null; P.nades = Math.max(P.nades, G.carry.nades || 0); P.oil = Math.max(P.oil, G.carry.oil || 0); G.has.heavy = !!G.carry.heavy; }
    }
    if (!G.opened) { G.opened = true; G.intro = false; }
    if (inBox(P, YARD4.x0, YARD4.x1, YARD4.z0, YARD4.z1 + 6)) m.atWorks = true;
    if (P.x < CURTAIN4.x0 - 1) m.west = true;
    if (m.struck && below(P) && inBox(P, R.gallery.x0 - 4, R.gallery.x1 + 4, R.store.z0 - 4, R.shaft.z1 + 4)) m.below = true;
    if (m.feed && !m.top && P.y >= B.high - 1 && P.x > PLATEAU4.x0 && P.z < PLATEAU4.z1 + 1) { m.top = true; cmd({ k: 'act', what: 'stair' }); Sound.door(); }      // the field at the foot of the miners' stair goes: whoever falls off the high ice can walk back up. Coming up out of the shaft counts, feet on the ice or not: a long jump from the water carries clean over the south edge
    if (m.core) m.west = true;
    return [m.board || (m.atWorks && m.cage), m.cage, m.west, m.core, m.lit, m.below, m.live, m.breached, m.feed, m.top, m.flooded, m.valve, m.pumps, m.thawed, m.filled];
  },
  goal(S, P) {
    const m = state(), id = S.id, at = (v, label, up = 6) => ({ p: [v[0], v[1] + up, v[2]], label });
    const westSide = P.x < CURTAIN4.x0;
    if (id === 'board') return at(L.board, 'Ice Works', 8);
    if (id === 'cage') return at(L.cage, 'Ember cage');
    if (id === 'west') return hasBurner(P) ? at(L.crack, 'Melt through here with the burner', 8) : at(L.fuel, 'Get a burner from the drum', 8);
    if (id === 'core') return at(L.core, 'Fallen rock', 8);
    if (id === 'light') return m.carry !== 'ember' || m.ember <= 0 ? at(L.core, 'Light the ember', 8) : westSide ? at(m.mouth || [CURTAIN4.x0 - 2, B.ground, 243], 'Your tunnel', 4) : at(L.furnace, 'Furnace: bring the ember', 8);
    if (id === 'mine') return at(L.strike, m.struck ? 'Way down' : 'Keep clear', m.struck ? 2 : 10);
    if (id === 'power') {
      if (!below(P)) return at(L.strike, 'Way down', 2);
      const dry = [0, 1, 2].filter(n => !panOk(n)).sort((a, b) => Math.abs(PANS4[a].x - P.x) - Math.abs(PANS4[b].x - P.x))[0];
      return dry === undefined ? at(L.breaker, 'Breaker') : at([PANS4[dry].x, B.hollow, PANS4[dry].z], 'Cable break');
    }
    if (id === 'acid') return !below(P) ? at(L.strike, 'Way down', 2) : m.carry === 'acid' || m.sets ? at(L.bulkhead, 'Bulkhead') : at(L.racks, 'Cold store');
    if (id === 'feed') return at(L.feed, 'Feed valve');
    if (id === 'climb') return { p: [(R.shaft.x0 + R.shaft.x1 + 1) / 2, B.high + 4, (R.shaft.z0 + R.shaft.z1 + 1) / 2], label: 'Up' };
    if (id === 'dam') return m.fuse ? { p: [(PLUG4.x0 + PLUG4.x1) / 2, B.high + 4, PLUG4.z1], label: 'The plug' } : at(L.fuse, 'Ice fuse');
    if (id === 'valve') {
      if (P.z < CHANNEL4.z1 && P.x > PLATEAU4.x0) return { p: [(CHANNEL4.x0 + CHANNEL4.x1) / 2, B.canyon + 8, CHANNEL4.z1 + 4], label: 'To the Lake' };
      return m.boss && !m.boss.dead ? { p: [m.boss.x, m.boss.y + m.boss.tall + 4, m.boss.z], label: 'Rime queen' } : at(L.valve, 'Lake valve', 4);
    }
    if (id === 'pumps') return at(L.pumps, 'Pump lever');
    if (id === 'thaw') { const n = [0, 1, 2].filter(k => !m.joint[k]).sort((a, b) => Math.abs(L.joints[a][2] - P.z) - Math.abs(L.joints[b][2] - P.z))[0]; return n === undefined ? null : at(L.joints[n], 'Frozen joint', 4); }
    if (id === 'hose') return at(L.hose, m.near ? 'Hold here' : 'Hose');
    if (id === 'ship') return at(L.ramp, 'The Meridian');
    return null;
  },
  note() {
    const m = state(), id = STAGES[G.stage].id;
    if (id === 'power') return 'Breaks bridged  ' + [0, 1, 2].filter(panOk).length + ' of 3';
    if (id === 'thaw') return 'Joints thawed  ' + m.joint.filter(Boolean).length + ' of 3';
    if (id === 'acid') return 'Bulkhead  ' + Math.round(clamp((seen.bulk - .985) / .015, 0, 1) * 100) + '%';
    return '';
  },

  tick(dt, P) {
    const m = state();
    m.t += dt;
    World.gravity = GRAVITY;
    m.flung = Math.max(0, (m.flung || 0) - dt); P.hop = m.flung > 0 ? 0 : 10;      // a jump is cut short when the key is let go, but not a throw by steam or a blast
    if (G.phase === 'intro' && Math.hypot(P.x - L.start[0], P.z - L.start[2]) > 30) G.phase = 'out';
    // ---- The opening ----
    // The Meridian has threaded the field and put down a moment ago: she is still settling, rocks cross the sky, and one comes
    // down in front of her door while the marshal is still at the helm. It leaves the first boulder to stand behind.
    if (!m.pic0 && m.t > 1.5 && World.mat(256, 2, 256) !== 0) m.pic0 = snap();
    if (!m.began) { m.began = true; m.sky = 10; m.rocks.push({ x: 244, z: 398, hot: false, t: WARN + 2.5, mites: 0 }); Sound.thump(0); Sound.door(); }
    if (m.sky > 0) {
      m.sky -= dt; G.shake = Math.max(G.shake, .4 * (m.sky / 10) ** 2);
      if ((m.skyT = (m.skyT || 0) - dt) < 0) {
        m.skyT = rand(.2, .6);
        const hot = Math.random() < .3, a = [P.x + rand(-170, 170), B.ground + rand(70, 170), P.z - rand(70, 240)], side = Math.random() < .5 ? -1 : 1, b = [a[0] + side * rand(50, 110), a[1] - rand(10, 40), a[2] + rand(-30, 30)];
        Fx.tracer(a, b, hot ? [1, .7, .3] : [.75, .9, 1], 1.6, .45); Fx.light(b, 60, hot ? [3, 1.5, .4] : [.8, 1.6, 3], .3);
        if (Math.random() < .25) Sound.boom(4, 260);
      }
    }
    // ---- Places, named once ----
    if (!G.msg) for (const [name, there, text] of PLACE_NOTES) if (!m.notes[name] && there(P)) { m.notes[name] = true; say(name, text, 6); break; }

    // ---- Hailers: each is put on its ledge once ----
    if (!m.hailers) {
      m.hailers = true;
      for (const [x, y, z, side] of HAIL4) {
        const e = Enemies.spawn('hailer', null, x, z, null);
        e.perch = [x, y, z]; e.home = [x + .5 + (side === 'w' ? 1 : side === 'e' ? -1 : 0), y - e.tall - .2, z + .5];
        [e.x, e.y, e.z] = e.home; e.dorm = true; e.wait = rand(1, 3);
      }
    }
    if (!m.top && P.y < B.ground + 20 && Math.hypot(P.x - (STAIR4.x0 + 2), P.z - (STAIR4.z1 + 6)) < 24) tipOnce('stair', 'The miners\' stair', 'A stair up through the high ice, with a field across its foot. It is switched from the top.');
    if (G.enemies.some(e => e.type === 'hailer' && !e.dead && !e.dorm && !e.loose)) tipOnce('hailer', 'Hailer', 'It hangs from a ledge and never leaves it. The spikes of ice it throws stay where they land, and a few of them are a wall. Melt or shoot out its ledge and it falls and breaks. Fire hurts it most, and a shock or the freezer knocks it off its hooks.');
    if (G.enemies.some(e => e.type === 'cinder' && !e.idle && !e.dead && e.far < 70)) tipOnce('cinder', 'Cinder mite', 'It rides in on the hot rocks, and the ice runs to water where it walks. Fire is nothing to it. One burst from the freezer kills it, and so does water deep enough to stand in. It goes for a rime crawler as readily as for you.');

    // ---- The showers ----
    if (!m.showers.first && P.z < 402 && G.stage === 0) {
      m.showers.first = true; shower(m, SHOWERS.first); Sound.alarm();
      say('Rocks from the field', 'The Meridian calls a shower, seconds out. Each rock shows a ring where it will land: blue for ice, red for a burning one. Keep out of the rings. Whatever you lead into one is finished.', 8);
      m.streak = 5;                                           // and one burning rock is seen to come down far in the west: the Fall
    }
    if (m.streak > 0) {
      const q = m.streak / 5, from = [FALL4.x + 60 + 160 * q, B.ground + 30 + 300 * q, FALL4.z - 80 * q];
      Fx.glow(from, 140, [3, 1.5, .4]); Fx.tracer(from, [from[0] + 16, from[1] + 30, from[2] - 8], [1, .7, .3], 1.2, .06);
      if ((m.streak -= dt) <= 0) { m.streak = 0; Fx.light([FALL4.x + 60, B.curtain + 10, FALL4.z], 400, [3, 1.6, .6], 1.2); Sound.boom(4, 200); }
    }
    if (m.core && !m.showers.ember) {
      m.showers.ember = true; shower(m, SHOWERS.ember);
      say('Carry the ember to the furnace', 'Back east through your tunnel to the furnace hall of the Ice Works, where the cage hung. The bar is the ember\'s life: about twenty seconds away from fire. A burning rock or a patch of burner flame brings it back.', 10);
    }
    if (m.showers.ember && !m.showers.ember2 && !m.lit && P.x > CURTAIN4.x1 - 6) { m.showers.ember2 = true; shower(m, SHOWERS.ember2); }
    if (m.boss && !m.boss.dead && !m.boss.idle && (m.lakeRock -= dt) < 0) {      // on the Lake: a ring between the queen and the marshal, to lead her into
      m.lakeRock = 11;
      const q = m.boss, k = rand(.25, .6), x = q.x + (P.x - q.x) * k + rand(-6, 6), z = q.z + (P.z - q.z) * k + rand(-6, 6);
      if (Math.hypot(x - LAKE4.x, z - LAKE4.z) < LAKE4.r - 8 && Math.hypot(x - TOWER4.x, z - TOWER4.z) > 16) { m.rocks.push({ x, z, hot: Math.random() < .5, t: WARN + .2, mites: 0 }); if (!m.showers.lake) { m.showers.lake = true; say('', 'Rocks over the Lake. One of them will go through this ice, and so will whatever stands under it.', 5); } }
    }
    if (m.pumps && !m.thawed && (m.homeRock -= dt) < 0) {       // the way home: hot and heavy, down both sides of the Run
      m.homeRock = rand(3.5, 5.5);
      const side = Math.random() < .5 ? -1 : 1, x = PIPE4.x + side * rand(11, 34), z = clamp(P.z + rand(-55, 40), RUN4.z0 + 6, RUN4.z1 - 8), hot = Math.random() < .65;
      if (Math.hypot(x - POCKETS4[0][0], z - POCKETS4[0][1]) > 16) m.rocks.push({ x, z, hot, t: WARN + rand(.2, 1.2), mites: hot && Math.random() < .6 ? 1 : 0 });
      if (!m.showers.home) { m.showers.home = true; Sound.alarm(); say('The sky is coming down', 'A heavy shower over the Run, and most of it burning. The pipe will stand it. Watch the rings.', 6); }
    }
    rocks(m, dt, P);
    pockets(m, P);
    // ---- Thin ice: the lid of the Lake takes a marshal's weight, but not a marshal landing from a full jump ----
    if (P.ground && !m.wasGround && m.pvy < -30 && !P.dead && Math.hypot(P.x - LAKE4.x, P.z - LAKE4.z) < LAKE4.r + 2) {
      const fx = Math.floor(P.x), fy = Math.floor(P.y) - 1, fz = Math.floor(P.z);
      if (World.mat(fx, fy, fz) === 6 && (World.mat(fx, fy - 2, fz) === 8 || World.mat(fx, fy - 3, fz) === 8)) {
        cmd({ k: 'act', what: 'crack', x: P.x, y: fy, z: P.z, r: 5.2 }); Sound.hit('glass', 0); G.shake = Math.max(G.shake, .4);
        Fx.burst([P.x, P.y, P.z], 24, { c: [.8, .95, 1], speed: 16, up: 10, life: .7, size: .3, glow: 0 });
        tipOnce('thin', 'Thin ice', 'The Lake\'s ice takes your weight, but not a landing from a full jump. Out here, keep your feet down, or be ready to climb out.');
      }
    }
    // Where he came out of the Curtain on its west side: the marker leads back to that hole, wherever he melted it.
    if (!m.lit && m.px >= CURTAIN4.x0 && P.x < CURTAIN4.x0) m.mouth = [CURTAIN4.x0 + 1, Math.floor(P.y), P.z];
    m.px = P.x;
    m.wasGround = P.ground; m.pvy = P.vy;

    if (m.later && (m.laterIn -= dt) <= 0) { say(...m.later); m.later = null; }      // said after the objective's own words, which would otherwise cover it
    // ---- The ember ----
    if (m.carry === 'ember') {
      const warm = byCore(m, P, 11) || byFire(P) || (!m.lit && Math.hypot(P.x - L.core[0], P.z - L.core[2]) < 9 && m.ember > 0);
      const crawler = G.enemies.some(e => e.type === 'rime' && !e.dead && !e.idle && !(e.hot > 0) && e.far < 12);
      const wet = P.wet > .3 && coldHere(m, P);
      if (warm) m.ember = Math.min(1, m.ember + dt / 1.5);
      else if (m.ember > 0) m.ember = Math.max(0, m.ember - dt / EMBER * (wet ? 5 : crawler ? 2.5 : 1));
      if (warm && m.ember > 0) m.outSaid = false;
      if (m.ember <= 0 && !m.outSaid) { m.outSaid = true; Sound.hurt(); say('The ember is out', 'Anything that burns will light it again: a patch of flame from the burner, or the rock in the Fall.', 6); }
      const hand = [P.x + Math.sin(P.yaw) * 2, P.y + 6, P.z + Math.cos(P.yaw) * 2];
      if (m.ember > 0) { Fx.glow(hand, 30 + 20 * m.ember, [2.6, 1.2, .3]); if (Math.random() < dt * 14) Fx.burst(hand, 1, { c: [1, .6, .15], speed: 5, up: 8, life: .5, size: .3, g: -16 }); }
    } else if (!m.core) Fx.glow([L.core[0], L.core[1] + 4, L.core[2]], 60, [2.6, 1.1, .3]);
    if (!m.cage) { Fx.glow([L.cage[0], L.cage[1] + 5, L.cage[2]], 26, [.5, 1.6, 2]); cage([L.cage[0], L.cage[1] + 5, L.cage[2]], 1.7); }
    else if (!m.lit && !P.dead) cage([P.x + Math.sin(P.yaw + 1.3) * 2.7, P.y + 3.6, P.z + Math.cos(P.yaw + 1.3) * 2.9], 1.3, m.carry === 'ember' ? m.ember : undefined);
    if (m.carry === 'acid') Fx.glow([P.x + Math.sin(P.yaw) * 2, P.y + 5, P.z + Math.cos(P.yaw) * 2], 22, [.7, 1.8, .3]);

    // ---- The strike ----
    if (m.strikeIn > 0) {
      const [sx, sy, sz] = L.strike, far = Math.hypot(P.x - sx, P.z - sz);
      G.marks.push({ p: [sx, sy, sz], r: STRIKE4.r + 8, c: [1, .2, .1], t: .05 });
      if (m.strikeIn < 3) { const k = m.strikeIn / 3, from = [sx + 140 * k, sy + 260 * k + 4, sz - 60 * k]; Fx.glow(from, 90, [3, 1.6, .5]); Fx.tracer(from, [from[0] + 14, from[1] + 26, from[2] - 6], [1, .7, .3], .9, .06); }
      if ((m.strikeIn -= dt) <= 0) {
        m.strikeIn = 0; m.struck = true; cmd({ k: 'act', what: 'strike' });
        Sound.boom(9, far * .4); G.shake = Math.max(G.shake, clamp(1.6 - far / 120, .4, 1.2));
        Fx.burst([sx, sy + 2, sz], 90, { c: [.8, .92, 1], c2: [1, .7, .3], speed: 60, up: 30, life: 1.4, size: .6, glow: 0 }); Fx.light([sx, sy + 6, sz], 160, [3, 2, 1.2], .6);
        if (far < STRIKE4.r + 10 && P.y > B.rock) { G.hurt(70, null, 'blast'); P.vy = 40; P.ground = false; m.flung = 3; }
        for (const e of G.enemies) if (!e.dead && e.y > B.rock && Math.hypot(e.x - sx, e.z - sz) < STRIKE4.r + 10) Enemies.damage(e, 400, null, null, 'blast');
        say('The roof of the mine is open', 'The rock has gone through the yard into the Hollows. Drop in: it is a long way down and a slow fall, and the rubble is there to land on.', 7);
      }
    }

    // ---- The Hollows: the cable ----
    for (let n = 0; n < 3; n++) if (!m.panDone[n] && panOk(n) && m.struck) {
      m.panDone[n] = true;
      const left = [0, 1, 2].filter(k => !panOk(k)).length;
      say('', left ? 'The ' + PAN_NAMES[n] + ' break is bridged. ' + (left === 1 ? 'One more.' : 'Two more.') : 'All three breaks are bridged. Throw the breaker at the east end before they freeze.', 4);
      if (risen() < 4) rise(m, 'mine', 1);                   // the noise of water brings them up
    }
    if (m.live && (m.zap -= dt) < 0) {                        // the live water: whoever stands in a pan takes the current
      m.zap = .4;
      PANS4.forEach((p, n) => {
        if (seen.panWater[n] < .25) return;
        const inPan = b => b.y < B.hollow + 2 && b.x >= p.x0 && b.x <= p.x1 + 1 && b.z >= p.z0 && b.z <= p.z1 + 1;
        for (const e of G.enemies) if (!e.dead && inPan(e)) Enemies.shock(e, 30, 1);
        if (inPan(P) && !P.dead) { G.hurt(12, null, 'shock'); Sound.zap(0); }
        if (below(P) && Math.random() < .5) Fx.burst([rand(p.x0, p.x1), B.hollow + .5, rand(p.z0, p.z1)], 3, { c: [1, .95, .4], c2: [.6, .8, 1], speed: 14, up: 8, life: .3, size: .2 });
      });
    }
    // ---- The bulkhead ----
    if (!m.breached && (seen.bulk < .985 || seen.breached)) {
      m.breached = true; if (!seen.breached) cmd({ k: 'act', what: 'breach' });
      const far = Math.hypot(P.x - L.bulkhead[0], P.z - L.bulkhead[2]);
      Sound.boom(5, far); G.shake = Math.max(G.shake, far < 60 ? .6 : .2);
      say('The bulkhead is down', 'The acid has had the heart out of the stone. The sump is through there.', 5);
    }

    // ---- The shaft ----
    if (m.feed && !m.top && (m.nag -= dt) < 0 && P.wet > .55) { m.nag = 8; say('', 'Out of the water: freeze it under you. ' + (P.alt && P.alt.kind === 'freezer' ? '' : 'There are freezers at the foot of the shaft.'), 4); }

    // ---- The dam and the flood ----
    if (!m.plug && seen.plug < .6) {
      m.plug = true;
      const mid = [(PLUG4.x0 + PLUG4.x1) / 2, PLUG4.y0 + 4, PLUG4.z1], far = Math.hypot(P.x - mid[0], P.z - mid[2]);
      Sound.boom(8, far * .5); Sound.hit('glass', far * .3); G.shake = Math.max(G.shake, clamp(1.2 - far / 150, .3, 1));
      Fx.burst(mid, 80, { c: [.8, .95, 1], speed: 50, up: 14, life: 1.2, size: .5, glow: 0 });
      say('The dam has gone', 'The Header is emptying into the canyon.', 5);
    }
    if (m.plug && !m.flooded && seen.wet > .3) {
      m.flooded = true; cmd({ k: 'act', what: 'wall' });
      for (const e of G.enemies) {                            // what was in the canyon is drowned where it stood, and frozen there
        if (e.dead || e.T.fly || e.type === 'queen' || !(e.y < B.high - 10 && inBox(e, CANYON4.x0, CANYON4.x1, CANYON4.z0, CHANNEL4.z1))) continue;
        m.drowned++; cmd({ k: 'fill', x: e.x, y: e.y + 2, z: e.z, r: 2.6, t: 6 }); Enemies.damage(e, 9999, null, null, 'blast');
      }
      say('The canyon is drowned', (m.drowned ? m.drowned + ' of the brood went with it, and the' : 'The') + ' flood has torn out the wall of nest across the channel. Follow the water down to the Lake.', 7);
    }

    // ---- The Lake and the queen ----
    if (!m.boss) { m.boss = G.enemies.find(e => e.type === 'queen') || null; }
    if (m.boss && m.boss.dead && !m.bossDown) { m.bossDown = true; say('The queen is down', 'The valve is on top of the intake tower.', 5); }
    if (m.boss && !m.boss.dead && !m.boss.idle && (m.lakeWave -= dt) < 0) {      // her call: crawlers out of the holes round the shore
      m.lakeWave = 20;
      if (risen() < 2 && !(m.boss.locked > 0)) { rise(m, 'lake', 2); m.boss.stun = Math.max(m.boss.stun, 1); Sound.growl(0); Fx.burst([m.boss.x, m.boss.y + 14, m.boss.z], 30, { c: [.4, .9, 1], speed: 30, up: 10, life: .8, size: .4 }); tipOnce('call', 'She calls', 'Crawlers come up through the ice round the shore when she calls. Fire stops their mending.'); }
    }
    queen(m, dt, P);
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
    if (inCold) tipOnce('cold', 'Cold water', 'A suit holds this water off for about three seconds. After that it kills. Get out, or freeze it and stand on the ice. The pool at the Fall is warm while its core burns.');

    // ---- Sleepers ----
    for (const e of G.enemies) {
      if (e.type !== 'sleeper' || e.dead) continue;
      if (e.pod === undefined && !e.woken) {                  // just put in its block: asleep until the ice is gone
        e.pod = SLEEP4.findIndex(([x, , z]) => Math.hypot(x - e.x, z - e.z) < 6); e.idle = false; e.asleep = true;
        if (e.pod < 0) { e.pod = undefined; e.woken = true; e.asleep = false; }
      }
      if (e.asleep && e.pod !== undefined) {
        if (seen.pods[e.pod] < .8 || e.burn > 0 || e.hp < e.top) {
          e.asleep = false; e.woken = true; e.pod = undefined; e.stun = .9; e.frozen = 0; m.woke++; Sound.growl(e.far);
          if (e.far < 80) tipOnce('sleeper', 'Sleeper', 'A mining frame the miners left standing in the ice. Melt or break its block and it wakes. It charges in a straight line and hammers what it reaches. Electricity hurts it most, and a burst from the freezer puts it back to sleep for a while.');
        } else { e.stun = 4; e.frozen = 4; e.vx = e.vz = 0; }
      } else if (e.frozen > 2.5 && !e.asleep && !e.again) { e.again = true; e.stun = e.frozen = 12; }      // the freezer puts a woken one back to sleep
      else if (e.again && e.frozen <= 0) e.again = false;
    }
    // The freezer only feeds a crawler.
    for (const e of G.enemies) if (e.type === 'rime' && !e.dead && e.frozen > 0) { e.frozen = 0; e.stun = Math.min(e.stun, .2); e.hp = e.top; tipOnce('rimeice', 'Rime crawler', 'The freezer does it nothing but good. Fire is what it cannot stand.'); }
    if (G.enemies.some(e => e.type === 'rime' && !e.idle && e.far < 70)) tipOnce('rime', 'Rime crawler', 'It freezes any water it walks over, and mends itself for as long as it is cold. Fire stops both and slows it to a crawl: burning, or anywhere near a flame, it is only a slow skitter.');

    // ---- The pipe ----
    if (m.pumps && !m.thawed) {
      for (let n = 0; n < 3; n++) if (!m.joint[n] && seen.joints[n] < .4) {
        m.joint[n] = true;
        const left = m.joint.filter(j => !j).length, j = L.joints[n];
        Sound.door(); Fx.burst(j, 20, { c: [.6, .8, 1], speed: 16, up: 4, life: .8, size: .3, glow: 0 });
        if (left) { say('', 'That joint is running. ' + (left === 1 ? 'One more.' : 'Two more.'), 3); if (risen() < 4) rise(m, 'run', 2); }
      }
      if (m.joint.every(Boolean)) { m.thawed = true; m.wave = 4; say('Water at the ship', 'The pipe is running to its end. The hose is at the foot of the Run: hold it for forty-five seconds.', 6); }
    }
    // ---- The hose ----
    if (m.thawed && !m.filled) {
      const h = L.hose;
      m.near = Math.hypot(P.x - h[0], P.z - h[2]) < 16 && Math.abs(P.y - h[1]) < 14 && !P.dead;
      m.frozen = G.enemies.some(e => e.type === 'rime' && !e.dead && !(e.hot > 0) && Math.hypot(e.x - h[0], e.z - h[2]) < 8);
      if (m.near && !m.frozen) m.hold -= dt;
      else if ((m.nag -= dt) < 0) { m.nag = 6; say(m.frozen ? 'The hose is frozen' : 'The hose has stopped', m.frozen ? 'A crawler is on it. Kill it, or put fire near it.' : 'It only runs while you stand by it.', 4); }
      Fx.glow([h[0], h[1] + 3, h[2]], 40, m.frozen ? [.5, .9, 2.4] : m.near ? [.6, 2, 1.2] : [2.4, 1.4, .3]);
      if (m.near && (m.wave -= dt) < 0) { m.wave = 9; m.waves++; if (risen() < 6) rise(m, 'ship', 2 + (m.waves % 2)); }
      if (m.hold <= 0) { m.hold = 0; m.filled = true; Sound.pickup(); Sound.charge(0); say('The tanks are full', 'Get aboard and take the helm.', 5); }
    }
    rises(m, dt);
    if (m.endIn > 0) { m.endIn -= dt; G.shake = Math.max(G.shake, .4); if (m.endIn <= 0) { m.endIn = 0; G.god = false; GAME.finish(true); } }
    // The furnace's glow through its doorway, and the light of the hearth.
    if (m.lit && P.y > B.rock && Math.hypot(P.x - L.furnace[0], P.z - L.furnace[2]) < 120) Fx.glow([L.furnace[0], L.furnace[1] + 5, L.furnace[2] - 6], 70, [2.6, 1.3, .4]);
    const heat = clamp(G.enemies.filter(e => !e.idle && !e.dead && !e.asleep && !e.dorm && e.far < 90).length / 5 + (m.strikeIn > 0 || (m.thawed && !m.filled) || (m.feed && !m.top) ? .5 : 0), 0, 1);
    Sound.music(G.state === 'play', heat);
  },

  ending(won, clock) {
    const m = state(), mins = G.time / 60;
    const points = (mins < 18 ? 2 : mins < 28 ? 1 : 0) + (G.downs === 0 ? 2 : 1) + (m.drowned >= 4 ? 1 : 0) + (m.woke <= 2 ? 1 : 0) + (m.sets <= 1 ? 1 : 0) + (m.secrets.every(Boolean) ? 1 : 0), rating = points >= 6 ? 'S' : points >= 5 ? 'A' : points >= 3 ? 'B' : 'C';
    return won ? ['Level four complete: rating ' + rating, `The Meridian is off Pale Anchor with full tanks, and the Ice Works is running for whoever comes next. Time ${clock(G.time)}. Kills ${G.kills}. Damage taken: ${Math.round(G.took)}. Crawlers drowned with their nests: ${m.drowned}. Sleepers woken: ${m.woke} of ${SLEEP4.length}. Blocks of acid used: ${m.sets + m.eaten}. Secrets found: ${m.secrets.filter(Boolean).length} of ${SECRETS4.length}.`]
      : ['You are down', `You got as far as "${STAGES[G.stage].title}". Kills ${G.kills}. Time ${clock(G.time)}.`];
  },
  hud({ label, bar, S, H, cx, rx, ry, RED, AMBER, TEAL }) {
    const m = state(), P = G.player;
    if (STAGES[G.stage].id === 'west' && P.x < CURTAIN4.x1 + 34 && P.x >= CURTAIN4.x0)
      label(!hasBurner(P) ? 'ONLY FIRE GETS THROUGH THIS ICE: A BURNER FROM THE DRUM IN THE FURNACE HALL' : P.gun !== 1 ? 'PRESS ' + Keys.short('gun2') + ' FOR THE BURNER' : 'HOLD FIRE ON THE ICE AND WALK IN AS IT MELTS', cx, H * .74, 13, AMBER, 'center', 700);
    if (m.carry === 'ember') {
      const col = m.ember <= 0 ? RED : m.ember < .3 ? RED : AMBER;
      label(m.ember <= 0 ? 'EMBER OUT  LIGHT IT AT THE ROCK OR AT ANY FLAME' : 'EMBER  CARRY IT TO THE FURNACE', cx, H * .74, 13, col, 'center', 700);
      bar(cx - 80 * S, H * .74 + 6 * S, 160 * S, 7 * S, m.ember, col);
    } else if (m.carry === 'acid') label('CARRYING FROZEN ACID', cx, H * .74, 13, TEAL, 'center', 700);
    if (m.cold > .02) {
      const y = H * (m.carry ? .79 : .74), col = m.cold >= 1 ? RED : TEAL;
      label(m.cold >= 1 ? 'FREEZING  GET OUT OF THE WATER' : 'COLD WATER', cx, y, 13, col, 'center', 700);
      bar(cx - 80 * S, y + 6 * S, 160 * S, 7 * S, m.cold, col);
    }
    if (m.boss && !m.boss.dead && !m.boss.idle) {
      const q = m.boss, w = Math.min(cx, 520 * S), y = 64 * S, wet = q.wet > .3, held = q.locked > 0;
      label(held ? 'RIME QUEEN  FROZEN IN  ' + Math.ceil(q.locked) + ' s' + (q.acid > 0 ? '  SHOOT THE BLOCK' : '') : wet ? 'RIME QUEEN  IN THE WATER' : q.onLake && q.hp < q.top ? 'RIME QUEEN  MENDING ON THE ICE' : 'RIME QUEEN', cx, y - 6 * S, 16, held || wet ? AMBER : TEAL, 'center', 700); bar(cx - w / 2, y, w, 10 * S, m.boss.hp / m.boss.top, RED);
    }
    if (m.underRock > 0) label('IN THE RING  MOVE', cx, H * .68, 15, RED, 'center', 700);
    if (m.strikeIn > 0) { label('IMPACT  0:' + String(Math.ceil(m.strikeIn)).padStart(2, '0'), rx, ry + 2 * S, 18, RED, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.strikeIn / 16, RED); }
    else if (m.thawed && !m.filled) {
      label(m.frozen ? 'HOSE FROZEN  CLEAR THE CRAWLERS' : m.near ? 'TANKS  0:' + String(Math.ceil(m.hold)).padStart(2, '0') : 'HOSE STOPPED  STAND BY IT', rx, ry + 2 * S, 18, m.near && !m.frozen ? AMBER : RED, 'right', 700);
      bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.hold / HOSE, AMBER);
    } else if (m.feed && !m.top) { label('SHAFT  ' + Math.round(clamp(seen.shaft / (R.shaft.y1 - R.shaft.y0), 0, 1) * 100) + '%', rx, ry + 2 * S, 14, TEAL, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, seen.shaft / (R.shaft.y1 - R.shaft.y0), TEAL); }
  }
};
mission.state = state;
GAME.missions[4] = mission;
})();
