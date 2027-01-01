// Level two: the Meridian. The rescue ship from level one sets down in the hangar of the carrier that sent it, and the carrier
// turns out to be overrun: machines are taking it apart from the inside, and the raiders have followed the rescue ship up.
// The way leads from the hangar in the stern to the bridge in the bow. This file is the level's "mission": its stages, who lives
// where, and what it does each frame. The map itself is built by level2.js in the worker; places2.js says where things are.
(() => {
const { G, say, tipOnce, MATS } = GAME;
const L = LEVEL2, S2 = SHIP2, FL = S2.floor, IN = 29, UP = 56;          // IN, UP: the heights to look down from to find a deck, not the roof, and to find the crown's floor
const RAID = new Set(['slinger', 'pyro', 'sniper']);
const cmd = (...m) => G.cmds.push(...m);                      // one or several at once
const doorAt = n => [WALLS2[n][0] + 2, 18, 128];
const PAIR = { 2: 3, 3: 2, 4: 5, 5: 4 };                        // the two doors of each airlock: one opens, the other shuts

const STAGES = [
  { id: 'ramp', title: 'Lower the ramp', hint: 'The rescue ship is down in the hangar of the carrier Meridian. Nobody has answered since it docked. The switch is by the tail door.' },
  { id: 'hangar', title: 'Open the inner door', hint: 'The door into the ship is sealed. Its switch is in the control booth, up on the raised deck along the north wall.' },
  { id: 'key', title: 'Find a command key', hint: 'The door at the far end of the cargo spine wants a command key. The cargo master kept one in his cage, up on the north gallery at the far end. The machines have cut most of that gallery away: climb to the south gallery, by the steps at either end of the hold, and cross to it by the footbridge.' },
  { id: 'garden', title: 'Cross the garden', hint: 'The airlock at the far end leads on toward the bow. Mind the glass: a hole in the hull lets the air out of the whole room.' },
  { id: 'cut', title: 'Cross the Cut', hint: 'The machines have sawn the ship in two. Their saw is still jammed in the gap. Jump from wreck to wreck round its rim: north past the air tank, or south by fewer and longer jumps. There is no other air out there, and your suit holds about forty seconds of it.' },
  { id: 'relays', title: 'Break the three relays', hint: 'A field bars the way to the bow. Three relays in engineering feed it: in the coolant pool, on the catwalk over the reactor, and in the crawlway under the deck.' },
  { id: 'fabs', title: 'Destroy the fabricators', hint: 'The crew deck is a foundry now. Three fabricators build scrappers out of the molten metal in their crucibles. Crack the crucibles, burst them, or quench them. Down the middle runs the trench where the machines dissolve what they strip; the walkways along the cabins pass above it.' },
  { id: 'helm', title: 'Start the jump drive', hint: 'The bridge is beyond the foundry. Start the drive from the helm, in the bow.' },
  { id: 'overseer', title: 'Kill the overseer', hint: 'It holds the ship from the crown, the round room over the bridge. Stairs lead up along both walls. Its beam follows you and cuts through cover: keep moving across it. Jump the ring it sends along the deck, or stand on the terrace, and keep off the red marks. Acid, blasts and the pulse strip its plate, and the power cells by its plinth hurt it most.' },
  { id: 'start', title: 'Back to the helm', hint: 'Nothing holds the ship now. Go back down to the bridge and start the jump drive.' },
  { id: 'hold', title: 'Hold the bridge', hint: 'The jump drive needs a minute to spin up. Everything aboard is coming for you.' }
];
// Who lives where: kind, x, z, group, { from: the height to look down from, hold: stays on its spot }.
const P1 = (what, x, z, group, more) => [what, x, z, group, { from: IN, top: 26, ...more }];        // top: as high as a wasp may hang under this roof
const POSTS = [
  // The hangar: scrappers stripping the shuttles, a lancer up on the raised deck, another at the door, wasps over the lot.
  P1('scrapper', 100, 128, 'strip'), P1('scrapper', 118, 131, 'strip'), P1('scrapper', 140, 133, 'strip'),
  P1('lancer', 124, 94, 'deck', { hold: true }), P1('lancer', 150, 124, 'deck'), P1('drone', 92, 150, 'strip'), P1('drone', 132, 112, 'deck'),
  // The cargo spine. Down in the pit: a lancer under the first hung pod, a pack under the second. Up on the galleries: a lancer on
  // the stub of the north one, a lancer and a turret along the south one, another lancer before the cage. A turret on the far landing.
  P1('lancer', 200, 128, 'pit', { hold: true }), P1('scrapper', 236, 125, 'pit'), P1('scrapper', 239, 131, 'pit'), P1('scrapper', 232, 128, 'pit'), P1('drone', 226, 140, 'pit'),
  P1('lancer', 189, 94, 'high', { hold: true }), P1('lancer', 216, 164, 'high'), P1('turret', 270, 164, 'high', { hold: true }), P1('drone', 262, 138, 'high'),
  P1('lancer', 248, 94, 'cage'), P1('turret', 296, 128, 'cage', { hold: true }),
  // The garden: wasps have nested in the trees, lancers walk the paths, scrappers are at the pond.
  P1('drone', 340, 100, 'trees'), P1('drone', 356, 150, 'trees'), P1('drone', 384, 96, 'trees'), P1('drone', 404, 158, 'trees'), P1('drone', 420, 112, 'trees'),
  P1('lancer', 362, 128, 'paths'), P1('lancer', 410, 128, 'paths'), P1('scrapper', 380, 146, 'pond'), P1('scrapper', 388, 110, 'pond'), P1('scrapper', 400, 136, 'pond'),
  // The Cut: wasps hang over the gap.
  P1('drone', 500, 72, 'gap'), P1('drone', 542, 72, 'gap'), P1('drone', 530, 190, 'gap'),
  // Engineering: lancers by the coolant, a pack round the reactor well, a turret before the field, two more scrappers in the crawlway.
  P1('lancer', 596, 132, 'pool'), P1('lancer', 632, 142, 'pool', { hold: true }), P1('drone', 616, 100, 'pool'),
  P1('scrapper', 690, 118, 'well'), P1('scrapper', 696, 132, 'well'), P1('scrapper', 686, 142, 'well'), P1('drone', 664, 96, 'well'), P1('drone', 700, 140, 'well'),
  P1('turret', 726, 128, 'well', { hold: true }), ['scrapper', 716, 160, 'crawl', { from: 9 }], ['scrapper', 722, 158, 'crawl', { from: 9 }],
  // The foundry: lancers among the cabins, turrets down the middle, and the acid walker the machines keep to melt the ship down.
  P1('lancer', 772, 126, 'cabins'), P1('lancer', 784, 108, 'cabins'), P1('drone', 780, 140, 'cabins'), P1('drone', 830, 120, 'cabins'),
  P1('turret', 808, 128, 'melt', { hold: true }), P1('spitter', 846, 130, 'melt'), P1('lancer', 838, 148, 'melt'),
  // The bridge: two lancers and a pair of scrappers.
  P1('lancer', 912, 112, 'bridge'), P1('lancer', 912, 144, 'bridge'), P1('scrapper', 930, 124, 'bridge'), P1('scrapper', 930, 134, 'bridge'),
  // The crown, over it: the overseer on its plinth, and two wasps. They are put in place once somebody is on the stairs.
  ['overseer', 900, 128, 'crown', { hold: true, from: UP }], ['drone', 876, 140, 'crown', { from: UP, top: 52 }], ['drone', 924, 138, 'crown', { from: UP, top: 52 }]
];
// What lies about: kind, x, z, the height to look down from.
const CACHES = [
  ['arc', 146, 95, IN], ['medkit', 176, 168, IN], ['ammo', 108, 160, IN], ['melter', 296, 94, IN], ['medkit', 238, 168, IN], ['ammo', 188, 90, IN], ['medkit', 226, 100, IN], ['ammo', 330, 168, IN], ['arc', 384, 170, IN], ['medkit', 452, 100, IN],
  ['ammo', 466, 104, IN], ['medkit', 566, 166, IN], ['arc', 588, 152, IN], ['ammo', 648, 170, IN], ['medkit', 714, 168, 9], ['melter', 744, 170, IN], ['ammo', 782, 128, IN], ['medkit', 870, 170, IN],
  ['arc', 886, 88, IN], ['medkit', 890, 168, IN], ['ammo', 944, 128, IN],
  ['medkit', 842, 128, UP], ['ammo', 900, 72, UP], ['arc', 958, 128, UP], ['medkit', 900, 184, UP],                          // the crown: on its terrace
  ['arc', 464, 90, IN], ['medkit', 471, 92, IN], ['freezer', 513, 213, IN], ['ammo', 517, 218, IN]      // the armoury, the cabin adrift
];
// Checkpoints: x, z, name, the height to look down from.
const CHECKS = [[150, 128, 'the hangar door', IN], [298, 120, 'the cargo spine', IN], [446, 128, 'the garden', IN], [468, 128, 'the airlock', IN], [588, 128, 'engineering', IN], [728, 128, 'the bow field', IN], [870, 128, 'the foundry', IN], [946, 128, 'the bridge', IN]];
const SECRETS = [[298.5, 170, 3.2, 'The cargo master\'s hoard, in the ballast', ['bomber', 'medkit']], [467, 89, 6, 'The ship\'s armoury', ['ammo']], [516, 215, 7, 'The cabin adrift in the Cut', ['medkit']], [724, 166, 7, 'The stash at the end of the crawlway', ['medkit', 'arc']]];

// What the worker last said: how much is left of each thing it watches, where the ship is losing air, which cores are live.
const seen = { left: [], vents: [], live: [] };
GAME.seen2 = seen;
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, gate: false, key: false, door1: false, lockA: false, round: false, foot: null, reel: null, crossed: false, doors: { 2: false, 3: false, 4: true, 5: false },
  relays: 3, through6: false, fabs: [true, true, true], fabT: [3, 6, 9], fabsDown: false, bossDown: false, helm: false, tried: false, jump: 0, hold: 0, wave: 0, out: 0, air: 1, gasp: 0, again: null, board: 0, boardT: 0, boardQ: [], feud: 0, ventTold: 0, carried: false,
  cells: L.cells.map(() => ({ dead: false, t: rand(2, 5) })), steam: L.steam.map(() => ({ on: 0, hiss: 0 })), live: {}, spent: {}, scald: 0 });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); Render.space = 1; } return M; };

// ---- Power cells ----
// A bolt, drawn for a moment with a kink in it.
function bolt(a, b, c = [.8, .95, 1], w = .2, life = .14) {
  const mid = [(a[0] + b[0]) / 2 + rand(-1, 1), (a[1] + b[1]) / 2 + rand(-1, 1), (a[2] + b[2]) / 2 + rand(-1, 1)];
  Fx.tracer(a, mid, c, w, life); Fx.tracer(mid, b, c, w, life);
}
const LIVE_FOR = 30;                                            // seconds a badly damaged core stays live
const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const cellMid = c => [c[0] + 1.5, c[1] + 3, c[2] + 1.5], cellTop = c => [c[0] + 1.5, c[1] + 7.6, c[2] + 1.5];
// Something live lets a little go, at whatever stands nearest that it can see from one of its eyes (points just outside it), and
// through any water at its foot. hurt: what it does to the marshal; a machine takes two and a half times that.
function arc(mid, eyes, foot, P, hurt = 14, reach = 11) {
  let best = null, far = reach;
  const sees = q => eyes.some(a => World.sees(a, q));
  for (const e of G.enemies) { if (e.dead) continue; const q = Enemies.chest(e), d = span(mid, q); if (d < far && sees(q)) { far = d; best = e; } }
  const me = [P.x, P.y + P.tall * .6, P.z], mine = span(mid, me);
  let hit = false;
  if (!P.dead && mine < far && sees(me)) { bolt(mid, me); G.hurt(hurt, { x: mid[0], z: mid[2] }, 'shock'); hit = true; }
  else if (best) { bolt(mid, Enemies.chest(best)); if (best.idle) Enemies.wake(best, true); Enemies.shock(best, hurt * 2.5, .9); }
  else bolt(mid, [mid[0] + rand(-5, 5), foot[1] + .5, mid[2] + rand(-5, 5)]);
  GAME.shock(foot, null, true, .8);                                          // the deck beside it: if that is water, the whole pool is live
  return hit;
}
// A cracked cell arcs every few seconds. It looks out from its terminal: its middle is inside the rod.
function arcFrom(c, mid, P) {
  if (arc(mid, [cellTop(c)], [c[0] - .5, c[1] - .5, c[2] + 1.5], P)) tipOnce('cell2', 'Cracked power cell', 'It arcs every few seconds at whatever stands nearest, and it gives a flicker of warning first. Keep something else between you and it, or break the jar from a distance.');
}
// A cell whose jar is broken lets go of all of it: a bolt to everything in sight near by, and a spray of sparks.
function burstCell(c, mid, P, m, k) {
  const far = Math.hypot(P.x - mid[0], P.z - mid[2]), top = cellTop(c);
  cmd({ k: 'boom', x: mid[0], y: mid[1], z: mid[2], r: 3.2, who: 1 });
  cmd({ k: 'gibs', x: mid[0], y: mid[1] + 1, z: mid[2], n: 34, t: 12, v: [0, .45, 0], wide: 1, size: 1 });        // embers: they light what will burn
  for (const e of G.enemies) { if (e.dead) continue; const q = Enemies.chest(e); if (span(mid, q) < (e.T.boss ? 19 : 14) && World.sees(top, q)) { bolt(mid, q, [1, .95, .5], .3, .3); if (e.idle) Enemies.wake(e, true); Enemies.shock(e, 62, 1.5); } }
  const me = [P.x, P.y + P.tall * .6, P.z];
  if (!P.dead && span(mid, me) < 9 && World.sees(top, me)) { bolt(mid, me, [1, .95, .5], .3, .3); G.hurt(30, { x: mid[0], z: mid[2] }, 'shock'); }
  GAME.shock([mid[0] - 2, mid[1] - 3.5, mid[2]], null, false, 2);           // and on through water, and into a relay
  Fx.burst(mid, 46, { c: [1, .95, .5], c2: [.6, .85, 1], speed: 34, up: 8, life: .7, size: .22 }); Fx.light(mid, 56, [1.6, 1.9, 2.6], .5);
  Sound.boom(5, far); G.shake = Math.max(G.shake, far < 30 ? .5 : .15);
  m.live['c' + k] = { t: LIVE_FOR, next: rand(.8, 1.6), mid, top: c[1] + 6, foot: c[1], half: 1.5, rod: WATCH2.rods + k, grace: .6 };      // what is left of it stays live
  tipOnce('cell', 'Power cell', 'Break the jar and the cell lets go at once: a bolt into everything near it, through any water it stands in, and a spray of sparks that lights what will burn. Machines take it worst.');
}

// Somebody arrives and hunts at once: put down inside the ship, not on its roof.
function arrive(what, x, z, from = IN) {
  const e = Enemies.spawn(RAID.has(what) ? 'raider' : what, RAID.has(what) ? what : null, x, z, { x, z, group: 'new', from });
  e.born2 = true; Enemies.wake(e, false); e.wait = rand(.2, .8);
  return e;
}
const BESIDE = (x, z) => x > 440 && x < 600 && Math.abs(z - S2.zc) > S2.half;      // out past the ship's side
const airless = (x, z, m) => BESIDE(x, z) || (x >= 478 && x < 558) || (x >= 458 && x < 478 && m.doors[3]) || (x >= 558 && x < 578 && m.doors[4]);
const tell = (big, small, secs = 5) => { say(big, small, secs); state().again = { big, small, secs, until: G.time + .25 }; };      // said again if level one's own words land on top of it

const mission = {
  files: ['places2.js', 'level2.js', 'sim.js'],
  PLACES: L, STAGES, POSTS, AMBUSHES: [], CACHES, CHECKS, SECRETS,
  lead: 'Level two. The rescue ship has brought you up to the carrier Meridian, in low orbit. Nobody aboard answers. Fight from the hangar in the stern to the bridge in the bow, and take the ship back.',
  loading: 'Loading the Meridian',
  intro: ['The Meridian', 'Docked. No welcome, no lights on the hangar deck. Lower the ramp when you are ready.'],
  space: 1,
  sound: 'ship',                                               // its air and its music: see audio.js
  orbit: [70, 16, 128, 30, 24],                                // the title screen's camera: round the rescue ship in the hangar
  pylonName: 'FIELD RELAY',
  traits: { 1: ['Outer hull', 'the keel, the ribs and the roof: nothing breaks them'], 23: ['Metal', 'the ship is built of it: hard, but beams, blasts and acid get through'], 24: ['Plastic', 'panels and lockers: bullets go straight through'], 19: ['Glass', 'a hole through the hull lets the air out'], 25: ['Hull plate', 'a hole through the hull lets the air out'], 33: ['Field', 'holds air in, and you out'], 26: ['Core', 'lit, and hard: blasts and electricity break it'], 36: ['Ceramic', 'cracks under fire, and holds molten metal'], 10: ['Molten metal', 'burns whatever stands in it; water turns it to stone'] },

  // Is a force field that still stands between this monster and the marshal, with no way round it known? Then the x of the field, else 0.
  fenced(e, P) {
    const m = state(), shut = [!m.gate, !m.door1, !m.doors[2], !m.doors[3], !m.doors[4], !m.doors[5], !(G.domeDown || m.through6), !m.fabsDown];
    for (let n = 0; n < 8; n++) { const x = WALLS2[n][0] + 2; if (shut[n] && (e.x - x) * (P.x - x) < 0) { const h = G.field.high(e.x, e.z, e.y); return h === null || Math.abs(h - e.y) > 12 || e.T.fly ? x : 0; } }      // the way may pass over the roof here: that is no way
    return 0;
  },
  // The overseer's beam leaves the windows of its own room whole: it sweeps across them all the time, and every sweep would be a breach.
  spared: c => inCrown2(c[0], c[1], c[2]) && (c[1] >= CROWN2.roof - 1 || crownFar2(c[0], c[2]) > CROWN2.r - 6),
  // The crown lies over the bridge: nobody up there is put in place until the marshal is on the stairs.
  waits: (p, P) => p[3] === 'crown' && !(P.y > 19 && P.x > 880),

  enter() {                                                    // the lancers aboard are machines through and through
    G.field = World.makeField(2);                              // two floors over one another: the bridge and the crown, pits and galleries
    G.overseerCalls = e => { if (G.enemies.filter(o => o.type === 'scrapper' && !o.dead).length < 5) { say('', 'The overseer is calling scrappers', 3); for (const z of [110, 146]) arrive('scrapper', z < 128 ? 858 : 944, z, UP); } };
    G.overseerDown = () => { state().bossDown = true; say('The overseer is down', 'Nothing holds the ship now. Back down to the helm.', 6); };
    const T = Enemies.TYPES.lancer;
    mission.was = { gore: T.gore, col: T.col };
    T.gore = 30; T.col = [.6, .7, .8];
    M = null; seen.left = []; seen.vents = [];
  },
  leave() { Object.assign(Enemies.TYPES.lancer, mission.was); G.field = World.makeField(1); },

  // A lancer's beam has landed on cube c: here it cuts.
  cut(c, d) {
    cmd({ k: 'act', what: 'cut', c, d });
    const P = G.player;
    if (Math.hypot(c[0] - P.x, c[2] - P.z) < 14) tipOnce('cut', 'Cutting beam', 'A lancer\'s beam burns through whatever you stand behind: plastic at once, metal a moment later. Cover buys you a second, no more. Keep moving, or get to the lancer first.');
  },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    const n = k[0], nv = k[1 + n];
    seen.left = k.slice(1, 1 + n); seen.vents = [];
    for (let i = 0; i < nv; i++) { const o = 2 + n + i * 5; seen.vents.push({ room: k[o], x: k[o + 1], y: k[o + 2], z: k[o + 3], left: k[o + 4] }); }
    const lo = 2 + n + nv * 5, nl = k[lo] || 0;
    seen.live = [];
    for (let i = 0; i < nl; i++) { const o = lo + 1 + i * 8; seen.live.push({ n: k[o], mid: [k[o + 1], k[o + 2], k[o + 3]], top: k[o + 4], foot: k[o + 5], half: k[o + 6], left: k[o + 7] }); }
  },

  usable(P, near) {
    const m = state();
    if (!G.opened) return near(L.panel, 16) ? ['door', 'Lower the ramp'] : null;
    if (!m.gate && near(L.booth, 9) && P.y > 16) return ['gate', 'Open the inner door'];
    if (!m.key && near(L.key, 8)) return ['key', 'Take the command key'];
    if (!m.door1 && near(doorAt(1), 13) && P.x < 312) return m.key ? ['door1', 'Use the command key'] : ['', 'Sealed. This door wants a command key.'];
    const n = [2, 3, 4, 5].filter(d => !m.doors[d] && near(doorAt(d), 12)).sort((a, b) => Math.abs(doorAt(a)[0] - P.x) - Math.abs(doorAt(b)[0] - P.x))[0];
    if (n) return ['lock' + n, m.lockA || n !== 2 ? 'Cycle the airlock' : 'Open the airlock'];
    if (m.fabsDown && !m.helm && near(L.helm, 10) && P.y < 28) return m.bossDown ? ['helm', 'Start the jump drive'] : !m.tried ? ['tried', 'Start the jump drive'] : ['', 'Locked. The overseer holds the ship, from the crown overhead.'];
    if (!G.has.heavy && near([467, 0, 86], 6)) return ['heavy', 'Take the heavy rounds'];
    return null;
  },
  use(id) {
    const m = state();
    if (id === 'door') return false;                           // the ramp is lowered the way level one lowers it
    if (id === 'gate') {
      m.gate = true; cmd({ k: 'gate' }); Sound.door(); Sound.pickup();
      say('The inner door is open', 'The cargo spine is beyond it. The hangar heard that.', 5);
      for (const e of G.enemies) if (e.idle && e.post && (e.post.group === 'deck' || e.post.group === 'strip')) e.wakeIn = rand(.5, 3);
    } else if (id === 'key') {
      m.key = true; cmd({ k: 'act', what: 'take', n: WATCH2.key }); Sound.pickup();
      say('Command key', 'It opens the door at the east end of the spine.', 4);
    } else if (id === 'door1') {
      m.door1 = true; cmd({ k: 'act', what: 'field', name: 'door1' }); Sound.door();
      say('The garden', 'The crew grew their food here. It has gone to seed, and to wasps.', 5);
    } else if (id.startsWith('lock')) {
      const n = +id.slice(4), o = PAIR[n];
      m.doors[n] = true; m.doors[o] = false; if (n === 2) m.lockA = true;
      cmd({ k: 'act', what: 'field', name: 'door' + o, up: true }, { k: 'act', what: 'field', name: 'door' + n }); Sound.door();
      if (n === 3) say('The Cut', 'The saw that did this is still in it. Go round: jump from wreck to wreck.', 6);
      if (n === 3 || n === 4) tipOnce('vacuum', 'No air', 'Your suit holds about forty seconds of air. It fills again wherever there is air to breathe. Out in the Cut there is hardly any weight either: jumps carry a long way, and if you miss one your suit line reels you back in, for a fifth of your air.');
    } else if (id === 'heavy') {
      G.has.heavy = true; Sound.pickup();
      say('Heavy rounds', 'The machine gun now hits half again as hard, on plate and on cubes.', 5);
    } else if (id === 'tried') {
      m.tried = true; Sound.alarm();
      say('The helm is locked', 'The overseer holds the ship, from the round room over your head. Take the stairs, on either side of the bridge.', 6);
    } else if (id === 'helm') {
      m.helm = true; m.hold = 60; m.wave = 2; Sound.pickup(); Sound.alarm();
      say('You have the helm', 'The jump drive is spinning up. One minute. Everything aboard knows where you are.', 6);
    }
    return true;
  },

  // The stages that are behind the player. This also runs before the ramp is down, so what each frame needs first is here.
  done(P) {
    const m = state();
    if (!m.carried) {                                          // what was brought up from level one
      m.carried = true;
      if (G.carry && G.time < 1) G.unpack(G.carry);
    }
    if (P.x > 580) m.crossed = true;
    // Everything inside the hull can be broken, the walls across the ship too. Whoever cuts a way through one has got past its
    // door: the door opens behind them and its stage counts as done.
    if (G.opened && !P.dead) {
      const own = small => say('Your own way through', small, 5);
      if (!m.gate && P.x > 166) { m.gate = true; cmd({ k: 'gate' }); own('That was a wall. The inner door opens behind you.'); }
      if (!m.door1 && P.x > 316) { m.door1 = true; cmd({ k: 'act', what: 'field', name: 'door1' }); own('No key needed after all. The door opens behind you.'); }
      if (!m.lockA && P.x > 464) m.lockA = true;
      if (!m.through6 && !G.domeDown && P.x > 744) { m.through6 = true; own('The field across the bow still stands, and you are past it.'); }
    }
    return [G.opened, m.gate, m.door1, m.lockA, m.crossed, G.domeDown || m.through6, m.fabsDown, m.tried || m.bossDown, m.bossDown, m.helm];
  },
  goal(S, P) {
    const m = state(), id = S.id, near = list => list.reduce((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) < Math.hypot(b[0] - P.x, b[2] - P.z) ? a : b);
    if (id === 'ramp') return { p: L.panel, label: 'Ramp switch' };
    if (id === 'hangar') return { p: [L.booth[0], L.booth[1] + 3, L.booth[2]], label: 'Control booth' };
    if (id === 'key') return m.key ? { p: doorAt(1), label: 'Sealed door' } : { p: [L.key[0], L.key[1] + 3, L.key[2]], label: 'Command key', find: true };
    if (id === 'garden') return { p: doorAt(2), label: 'Airlock' };
    if (id === 'cut') return !m.doors[3] && P.x < 478 ? { p: doorAt(3), label: 'Outer door' } : !m.round ? { p: [L.tank[0], 20, L.tank[2]], label: 'Air tank, round the saw' } : { p: doorAt(5), label: 'Far airlock' };
    if (id === 'relays') { const left = L.relays.filter((r, n) => G.pylon[n].hp > 0); if (!left.length) return null; const r = near(left); return { p: [r[0], r[1] + 6, r[2]], label: 'Relay', find: true }; }
    if (id === 'fabs') { const left = L.fabs.filter((f, n) => m.fabs[n]).map(f => [f[0], FL + 14, f[1]]); return left.length ? { p: near(left), label: 'Fabricator' } : null; }
    const up = P.y > 28, foot = near(L.stairs.map(s => [s[0], FL + 5, (s[1] + s[2] + 1) / 2])), head = near(L.stairs.map(s => [s[0] + 44, CROWN2.y + 4, (s[1] + s[2] + 1) / 2]));
    if (id === 'overseer') { const boss = G.enemies.find(e => e.type === 'overseer' && !e.dead); return P.x < 880 && !up ? { p: [882, 18, 128], label: 'Bridge' } : !up ? { p: foot, label: 'Stairs to the crown' } : boss ? { p: [boss.x, boss.y + 15, boss.z], label: 'The overseer' } : null; }
    if (id === 'helm' || id === 'start' || id === 'hold') return up ? { p: head, label: 'Stairs down to the bridge' } : id === 'hold' ? null : { p: [L.helm[0], L.helm[1] + 4, L.helm[2]], label: 'Helm' };
    return null;
  },
  note() {
    const m = state(), id = STAGES[G.stage].id;
    return id === 'relays' ? `Relays broken  ${3 - m.relays} / 3` : id === 'fabs' ? `Fabricators destroyed  ${m.fabs.filter(f => !f).length} / 3` : '';
  },

  tick(dt, P) {
    const m = state();
    m.t += dt;
    if (m.again) { if (G.time > m.again.until) m.again = null; else if (!G.msg || G.msg.big !== m.again.big) say(m.again.big, m.again.small, m.again.secs); }

    // ---- Air ----
    const room = roomAt2(P.x, P.y), vent = seen.vents.find(v => v.room === room), byTank = Math.hypot(P.x - L.tank[0], P.z - L.tank[2]) < 14 && P.y > 9, noAir = !byTank && (!!vent || airless(P.x, P.z, m));
    m.noAir = noAir; m.vent = vent || null;
    m.air = clamp(m.air + (noAir ? -dt / 40 : dt / 4), 0, 1);
    if (m.air <= 0 && !P.dead) { G.hurt(16 * dt, null, 'air'); if ((m.gasp -= dt) < 0) { m.gasp = 1.2; Sound.hurt(); } }
    // A hull breach: everything loose in the room is dragged to the hole. Boots hold a crouching player to the deck, and scrappers have magnets.
    for (const v of seen.vents) {
      const pull = (b, k) => {
        if (roomAt2(b.x, b.y) !== v.room) return 1e9;
        const dx = v.x - b.x, dy = v.y - (b.y + b.tall / 2), dz = v.z - b.z, far = Math.hypot(dx, dy, dz) || 1, s = k * clamp(1.25 - far / 110, .25, 1) * Math.min(1, v.left * 5) * dt;
        const nx = b.x + dx / far * s, nz = b.z + dz / far * s, ny = b.y + clamp(dy / far, -.2, 1) * s * .7;
        if (!World.touches(b, nx, b.y, b.z)) b.x = nx;
        if (!World.touches(b, b.x, b.y, nz)) b.z = nz;
        if (dy > 2 && !World.touches(b, b.x, ny, b.z)) { b.y = ny; b.vy = Math.max(b.vy, 0); b.ground = false; }
        return far;
      };
      if (!P.dead && !(P.crouch && P.ground)) { const far = pull(P, 30); if (far < 7) G.hurt(40 * dt, { x: v.x, z: v.z }, 'air'); }
      for (const e of G.enemies) {
        if (e.dead || e.boots || e.T.clamped || e.T.big || e.T.fixed) continue;      // boots: the boarders came in suits, with their boots locked to the deck
        const far = pull(e, e.T.fly ? 46 : 34);
        if (far < 7) { Fx.burst([v.x, v.y, v.z], 12, { c: [.8, .9, 1], speed: 30, life: .5, size: .3, glow: 0 }); Enemies.die(e, [v.x - e.x, 0, v.z - e.z]); m.out++; }
        else if (far < 1e8 && e.idle) Enemies.wake(e, false);
      }
      if (v.room === room && G.time - m.ventTold > 20) {
        m.ventTold = G.time; Sound.alarm();
        say('Hull breach', 'The room is losing its air. Crouch to lock your boots to the deck until the emergency field closes the hole.', 5);
        tipOnce('breach', 'Hull breach', 'A hole right through a window or a hull plate empties the room: anything not bolted down goes out through it, fires die, and nobody breathes until the hole is sealed.');
      }
      if (Math.random() < dt * 30) { const a = [v.x + rand(-26, 26), v.y + rand(-8, 8), v.z + rand(-26, 26)]; Fx.tracer(a, [a[0] + (v.x - a[0]) * .35, a[1] + (v.y - a[1]) * .35, a[2] + (v.z - a[2]) * .35], [.75, .85, 1], .1, .18); }
    }
    // ---- The Cut ----
    // Nothing weighs much out there, up to about the height of the roof: no jump carries over the saw or onto the ship's back.
    const inCut = (P.x >= 480 && P.x < 556) || BESIDE(P.x, P.z);
    if (inCut && !P.ground && !P.dead && P.y < 26) P.vy += 100 * dt;
    if (inCut && P.ground && !P.dead) {                            // the middle of the piece last stood on: that is where the suit line is made fast
      const on = [...L.debris, ...L.lips].find(d => P.x > d[0] - 2 && P.x < d[1] + 3 && P.z > d[2] - 2 && P.z < d[3] + 3 && P.y > d[4] - 3);
      if (on) m.foot = { p: [(on[0] + on[1] + 1) / 2, on[4] + .05, (on[2] + on[3] + 1) / 2], t: G.time };
    }
    if (byTank || P.x > 524) m.round = true;
    if (m.doors[3] || byTank) {                                    // the tank leaks: a white plume, and a pool of air to stand in
      const t = L.tank;
      if (Math.hypot(P.x - t[0], P.z - t[2]) < 130) { if (Math.random() < dt * 26) Fx.burst([t[0] - 8, t[1] + 4, t[2] + 1], 2, { c: [.85, .95, 1], speed: 14, dir: [-.5, .5, .8], wide: .3, life: 1.1, size: .35, glow: 0, g: -4 }); Fx.glow([t[0], t[1] + 5, t[2] + 6], 22, [.5, 1.2, 1.5]); }
      if (byTank) tipOnce('tank', 'Air tank', 'It leaks enough to breathe. Your suit fills while you stand by it.');
    }
    if (m.reel) {                                                  // on the line, on the way back
      const r = m.reel; r.t = Math.min(1, r.t + dt / .8);
      const k = r.t * r.t * (3 - 2 * r.t);
      P.x = r.a[0] + (r.b[0] - r.a[0]) * k; P.z = r.a[2] + (r.b[2] - r.a[2]) * k; P.y = r.a[1] + (r.b[1] + 1 - r.a[1]) * k + Math.sin(r.t * 3.1416) * 7;
      P.vx = P.vy = P.vz = 0; P.fell = 0;
      Fx.tracer([P.x, P.y + 5, P.z], r.b, [.7, .9, 1], .1, .05);
      if (r.t >= 1 || P.dead) m.reel = null;
    } else if (!P.dead && (P.y < 2.8 || (inCut && P.y > 34 && m.foot))) {      // or climbed the saw's teeth and is off over the ship's back
      if (m.foot && (P.y > 34 || G.time - m.foot.t < 12)) {                       // missed a jump: the suit line holds
        m.reel = { a: [P.x, P.y, P.z], b: m.foot.p, t: 0 }; m.air = Math.max(0, m.air - .2); Sound.vent();
        say('', 'The suit line reels you in: a fifth of your air is gone', 2.5);
      } else { say('Lost to space', '', 3); G.hurt(1e5, null, 'air'); }      // off the ship anywhere else is gone for good
    }
    for (const e of G.enemies) {
      if (!e.dead && !e.T.fly && (e.y < 2.8 || (e.y > 31.5 && !inCrown2(e.x, e.y, e.z)))) Enemies.die(e, null);
      if (e.lit < .62) e.lit = .62;                                // under a roof everywhere: the ship's own lamps light them
    }
    P.lit = Math.max(P.lit, .7);

    // ---- The relays, and the field across the bow ----
    L.relays.forEach((r, n) => { const p = G.pylon[n]; p.hit = Math.max(0, p.hit - dt); if (p.hp > 0 && seen.left[WATCH2.relays[n]] < .5) GAME.hitPylon(n, 999); });
    const left = G.pylon.filter(p => p.hp > 0).length;
    if (left !== m.relays) {
      m.relays = left;
      if (left) tell('Relay down', (3 - left) + ' of 3. The field across the bow still holds.', 4);
      else tell('The field is down', 'The way to the bow is open. What lies beyond used to be the crew deck.', 6);
    }
    // ---- The fabricators ----
    if (G.domeDown || m.through6) L.fabs.forEach((f, n) => {
      if (!m.fabs[n]) return;
      if (seen.left[WATCH2.fabs[n]] < .75) {
        m.fabs[n] = false;
        cmd({ k: 'boom', x: f[0], y: FL + 5, z: f[1], r: 7, who: 1 }); Fx.light([f[0], FL + 6, f[1]], 60, [2.2, 1.2, .4], 1); Sound.alarm();
        const n2 = m.fabs.filter(Boolean).length;
        if (n2) say('Fabricator destroyed', (3 - n2) + ' of 3.', 4);
        else { m.fabsDown = true; cmd({ k: 'act', what: 'field', name: 'door7' }); say('The foundry is dead', 'Nothing more will be built here. The bridge is open.', 6); }
        return;
      }
      if (Math.hypot(f[0] - P.x, f[1] - P.z) > 130 || (m.fabT[n] -= dt) > 0) return;
      m.fabT[n] = rand(7, 10);
      if (G.enemies.filter(e => e.type === 'scrapper' && !e.dead).length >= 7) return;
      const z = f[1] + (f[1] < 128 ? 9 : -9), e = arrive('scrapper', f[0], z);
      Fx.light([f[0], FL + 5, z], 34, [2, 1.1, .3], .5); Fx.burst([f[0], FL + 3, z], 14, { c: [1, .7, .25], speed: 16, up: 8, life: .5, size: .25 }); Sound.thump(e.far || 60);
      tipOnce('fab', 'Fabricator', 'Each one builds a scrapper every few seconds out of the molten metal in its crucible. Shoot through a glass port to crack the crucible, drop a grenade down the vent in its top, or shoot open the coolant pipe that runs over it and quench it. Mind where the metal runs.');
    });
    // ---- Boarders: the raiders followed the rescue ship up. Their cutter sets down on the garden's glass roof, seals a collar
    // against the glass and cuts through inside it, so the garden keeps its air; then they come down lines through the hole. ----
    const hole = [L.cutter[0] + 9, S2.roof, L.cutter[1] + 9];
    if (!m.board && P.x > 350 && P.x < 440) {
      m.board = 1; m.boardT = 3.2; Sound.alarm(); cmd({ k: 'act', what: 'dock' });
      say('Boarders', 'The raiders followed the rescue ship up. Their cutter is setting down on the garden roof.', 6);
    } else if (m.board === 1) {                                   // coming down on its engines
      const h = Math.max(0, 20 * (m.boardT - .4) / 2.8);
      Fx.glow([hole[0] - 9, hole[1] + 5 + h, hole[2]], 46, [2.6, 1.1, .3].map(v => v * rand(.7, 1)));
      if ((m.boardT -= dt) < 0) { m.board = 2; m.boardT = 2.6; G.shake = Math.max(G.shake, .45); Sound.thump(Math.hypot(P.x - hole[0], P.z - hole[2])); Sound.door(Math.hypot(P.x - hole[0], P.z - hole[2])); }
    } else if (m.board === 2) {                                   // docked: the torch goes round inside the collar
      const a = (2.6 - m.boardT) / 2.6 * 6.283, at = [hole[0] + .5 + Math.cos(a) * 3.2, hole[1], hole[2] + .5 + Math.sin(a) * 3.2];
      Fx.glow(at, 26, [2.6, 1.6, .5]);
      if (Math.random() < dt * 40) Fx.burst(at, 2, { c: [1, .85, .4], c2: [1, .4, .1], speed: 7, up: -6, life: .9, size: .18 });
      if ((m.boardT -= dt) < 0) { m.board = 3; m.boardT = 9; cmd({ k: 'act', what: 'hatch' }); Sound.boom(3, Math.hypot(P.x - hole[0], P.z - hole[2])); }
    } else if (m.board === 3) {                                   // through. If the room is losing air by some other hole, they wait for the field to close it
      m.boardT -= dt;
      if (m.boardT < 0 || (m.boardT < 8.3 && !seen.vents.some(v => v.room === 2))) {
        m.board = 4; Sound.wave();
        m.boardQ = [['slinger', -5, -3], ['slinger', 5, 4], ['pyro', 0, 6], ['sniper', 4, -6], ['slinger', -6, 5]].map((b, k) => [...b, G.time + k * .45]);
        tipOnce('feud', 'Three sides', 'The raiders want the ship; the machines want it for scrap. They shoot at each other as readily as at you. Let them. The boarders came in suits with magnetic boots: a hull breach will not carry them off, though it will take the machines.');
      }
    } else if (m.board === 4 && m.boardQ.length && G.time >= m.boardQ[0][3]) {      // one after another, down lines from the hatch
      const [what, ax, az] = m.boardQ.shift(), e = arrive(what, hole[0] + ax, hole[2] + az);
      e.boots = true;
      Fx.tracer([hole[0] + .5, hole[1], hole[2] + .5], [e.x, e.y + 4, e.z], [.9, .85, .7], .14, 1.4);
      Fx.burst([e.x, e.y + 1, e.z], 6, { c: [.7, .7, .7], speed: 6, up: 3, life: .4, size: .2 });
    }
    // ---- Power cells ----
    L.cells.forEach((c, k) => {
      const st = m.cells[k];
      if (st.dead) return;
      const mid = cellMid(c), left = seen.left[WATCH2.cells + k];
      if (left !== undefined && left < .6) { st.dead = true; burstCell(c, mid, P, m, k); return; }
      if (!c[3] || Math.hypot(P.x - mid[0], P.z - mid[2]) > 80 || !G.opened) return;
      st.t -= dt;
      if (st.t < .8) Fx.glow(mid, 18, [1.2, 1.7, 2.6].map(v => v * (Math.sin(G.time * 45) > 0 ? 1 : .25)));      // the flicker before it lets go
      else if (Math.random() < dt * 4) Fx.burst([mid[0] - 1.6, mid[1] + 1, mid[2] - .5], 2, { c: [1, .95, .5], c2: [.6, .9, 1], speed: 12, up: 6, life: .3, size: .16 });
      if (st.t < 0) { st.t = rand(4, 5.5); arcFrom(c, mid, P); }
    });
    // ---- Live cores ----
    // Anything built of lit core (a light, a relay, an emitter, the reactor) that is badly damaged but not yet dead is live: it arcs
    // at whatever stands nearest for thirty seconds, or until it is finished off. So does what is left of a burst power cell, for as
    // long as any of its rod stands. One that has gone quiet wakes again if it is damaged a good deal further.
    const liveNow = new Set();
    for (const c of seen.live) {
      liveNow.add(c.n);
      const q = m.live[c.n], was = m.spent[c.n];
      if (q) q.left = c.left;
      else if (G.opened && (was === undefined || c.left < was - .12)) m.live[c.n] = { t: LIVE_FOR, next: rand(.5, 1.2), mid: c.mid, top: c.top, foot: c.foot, half: c.half, left: c.left, grace: 0 };
    }
    L.relays.forEach((r, n) => {                                  // a relay is also worn down by gunfire, which barely marks its cubes
      const p = G.pylon[n], key = WATCH2.relays[n];
      if (p.hp > 0 && p.hp < p.top * .5 && !m.live[key] && m.spent[key] === undefined) m.live[key] = { t: LIVE_FOR, next: rand(.5, 1.2), mid: [r[0], r[1], r[2]], top: r[1] + 3, foot: r[1] - 3, half: 1.5, pyl: n, grace: 0 };
    });
    for (const key in m.live) {
      const q = m.live[key], far = Math.hypot(P.x - q.mid[0], P.z - q.mid[2]);
      q.grace -= dt;
      const dead = q.rod !== undefined ? q.grace < 0 && !(seen.left[q.rod] > 0) : q.pyl !== undefined && !liveNow.has(+key) ? G.pylon[q.pyl].hp <= 0 : !liveNow.has(+key);
      if (dead || (q.t -= dt) < 0) {
        if (dead && far < 90) { Fx.burst(q.mid, 22, { c: [1, .95, .5], c2: [.6, .85, 1], speed: 26, up: 6, life: .5, size: .2 }); Fx.light(q.mid, 30, [1.4, 1.7, 2.4], .3); Sound.zap(far); }
        m.spent[key] = dead ? -1 : q.left === undefined ? -1 : q.left; delete m.live[key]; continue;
      }
      if (far > 90) continue;
      const side = q.half + .8, y = q.mid[1];
      if (Math.random() < dt * 9) { const a = rand(0, 6.283), r = rand(2, 5); bolt([q.mid[0] + Math.cos(a) * side, y + rand(-1.5, 1.5), q.mid[2] + Math.sin(a) * side], [q.mid[0] + Math.cos(a) * (side + r), y + rand(-3, 3), q.mid[2] + Math.sin(a) * (side + r)], [.8, .95, 1], .1, .09); }
      if (Math.random() < dt * 7) Fx.burst([q.mid[0] + rand(-side, side), y + rand(-1, 2), q.mid[2] + rand(-side, side)], 3, { c: [1, .95, .5], c2: [.6, .9, 1], speed: 13, up: 5, life: .45, size: .16 });
      Fx.glow(q.mid, q.next < .5 ? 22 : 12, [1.2, 1.7, 2.6].map(v => v * (Math.sin(G.time * (q.next < .5 ? 45 : 23) + q.mid[0]) > 0 ? 1 : .2)));      // it flickers, faster just before it lets go
      if ((q.next -= dt) < 0) {
        q.next = rand(1.6, 2.8); Sound.zap(far);
        const eyes = [[q.mid[0] + side, q.top + 1.6, q.mid[2]], [q.mid[0] + side, y, q.mid[2]], [q.mid[0] - side, y, q.mid[2]], [q.mid[0], y, q.mid[2] + side], [q.mid[0], y, q.mid[2] - side]];
        if (arc(q.mid, eyes, [q.mid[0] - q.half - 1.5, q.foot - 1.5, q.mid[2]], P)) tipOnce('live', 'Live core', 'A light, a relay or a cell that is badly damaged but not dead stays live: for half a minute it arcs at whatever stands nearest. Finish it off, wait it out, or lead a machine past it.');
      }
    }
    // ---- Steam ----
    // A pipe whose sight glass is broken blows for some seconds. The cloud scalds flesh, the marshal's and the raiders', and a
    // machine inside it cannot see to shoot. What the worker makes of it rises, and comes down again as water.
    m.scald -= dt;
    L.steam.forEach((j, k) => {
      const st = m.steam[k], left = seen.left[WATCH2.steam + k];
      if (!st.on && left !== undefined && left < .7) { st.on = G.time; tipOnce('steam', 'Steam', 'A broken sight glass empties the pipe into the room. Steam scalds you and the raiders; a machine inside the cloud cannot see to shoot. It comes down again as water, and water carries a bolt.'); }
      if (!st.on) return;
      const age = G.time - st.on;
      if (age > 10.5) return;
      const R = Math.min(15, 3 + age * 7) * (age > 7.5 ? (10.5 - age) / 3 : 1), c = [j[0] + j[3] * (R * .7 + 2), j[1] + 4, j[2] + j[4] * (R * .7 + 2)], far = Math.hypot(P.x - c[0], P.z - c[2]);
      if (far < 160) for (let n = Math.random() < dt * 40 ? 2 : 0; n > 0; n--) { const a = rand(6.283), r = rand(R); Fx.burst([c[0] + Math.cos(a) * r, c[1] + rand(-5, 7), c[2] + Math.sin(a) * r], 1, { c: [.82, .86, .9], speed: 2, up: 3, life: rand(.9, 1.6), size: rand(.9, 1.6), glow: 0, g: -5 }); }
      if (age < 7 && far < 160) { for (let n = Math.random() < dt * 30 ? 2 : 0; n > 0; n--) Fx.burst([j[0] + j[3] * 2, j[1], j[2] + j[4] * 2], 1, { c: [.9, .93, .96], speed: 30, dir: [j[3], .15, j[4]], wide: .35, life: .5, size: .7, glow: 0, g: -8 }); if ((st.hiss -= dt) < 0) { st.hiss = .45; if (far < 90) Sound.vent(); } }
      if (!P.dead && span([P.x, P.y + P.tall - 1, P.z], c) < R) G.hurt(13 * dt, null, 'steam');
      if (m.scald < 0) for (const e of G.enemies) {
        if (e.dead || span(Enemies.chest(e), c) > R) continue;
        if (e.type === 'raider') Enemies.damage(e, 5, null, null, null); else e.wait = Math.max(e.wait, .6);
      }
    });
    if (m.scald < 0) m.scald = .3;
    // Raiders and machines are no friends. Now and then each raider near a machine trades fire with it.
    if ((m.feud -= dt) < 0) {
      m.feud = .45;
      const awake = G.enemies.filter(e => !e.dead && e.far < 170), raiders = awake.filter(e => e.type === 'raider' && !e.idle).slice(0, 6);
      for (const r of raiders) {
        let best = null, far = 50;
        for (const o of awake) { if (o.type === 'raider' || Math.abs(o.y - r.y) > 14) continue; const d = Math.hypot(o.x - r.x, o.z - r.z); if (d < far) { far = d; best = o; } }
        if (!best || !World.sees(Enemies.eye(r), Enemies.chest(best))) continue;
        if (best.idle) Enemies.wake(best, true);
        const a = Enemies.eye(r), b = Enemies.chest(best), dir = [(b[0] - a[0]) / far, 0, (b[2] - a[2]) / far];
        if (Math.random() < .7) { Fx.tracer(a, b, [1, .5, .25], .14, .09); Enemies.damage(best, r.kind === 'sniper' ? 14 : 6, dir, null, r.kind === 'pyro' ? 'fire' : null); }
        if (!best.dead && !best.T.fixed && Math.random() < .55) { Fx.tracer(b, a, best.type === 'scrapper' ? [1, .8, .3] : [1, .2, .8], .14, .09); Enemies.damage(r, best.type === 'scrapper' && far > 9 ? 0 : 6, [-dir[0], 0, -dir[2]], null, null); }
      }
    }
    // ---- Things worth a word the first time the player comes by ----
    if ((G.domeDown || m.through6) && P.x > 740 && P.x < 752) tipOnce('melt', 'The melt', 'The trench is where the machines dissolve what they strip, and the glass vat on the causeway is what they dissolve it in. A trench holds whatever is poured into it.');
    if (P.x < 40 && G.opened) tipOnce('mouth', 'Field emitters', 'The two lit columns by the stern hold the air in across the hangar\'s open mouth. Without them the hangar would empty into space, and take everything loose with it.');
    if (P.x > 166 && P.x < 200) tipOnce('hung', 'Hung cargo', 'The pod under each crane hangs from two red clamps. Shoot both away and it comes down on whatever stands beneath.');
    if (m.gate && P.x > 162 && P.x < 180) tipOnce('hold', 'The hold', 'Two storeys. The steps ahead go down into the pit, where the cargo and most of the machines are. The steps either side go up to the galleries along the walls, which look down into it.');
    if (Math.hypot(P.x - 298, P.z - 152) < 16) tipOnce('sand', 'Ballast', 'An open glass bin of sand, up out of reach. Glass breaks. Sand runs, and piles up where it lands.');
    if (Math.hypot(P.x - 468, P.z - 114) < 9) tipOnce('fuse', 'A powder trail', 'Somebody laid gunpowder from this box to a charge on the armoury wall, and never lit it. A spark or a blast will: the Arc caster, or a grenade.');
    // ---- The bridge ----
    if (m.helm && m.hold > 0) {
      m.hold -= dt;
      if ((m.wave -= dt) < 0) {
        m.wave = 11;
        const k = Math.floor((60 - m.hold) / 11), list = [['scrapper', 'scrapper', 'lancer'], ['slinger', 'slinger', 'pyro'], ['scrapper', 'scrapper', 'drone', 'drone'], ['sniper', 'slinger', 'lancer'], ['scrapper', 'scrapper', 'scrapper', 'pyro'], ['lancer', 'lancer', 'slinger', 'drone']][k % 6];
        Sound.wave();
        list.forEach((what, i) => { if (G.enemies.length < 30) arrive(what, 884 + (i % 2) * 5, 122 + i * 3); });
        if (k > 0 && G.enemies.length < 30) arrive(k % 2 ? 'scrapper' : 'slinger', 936, k % 2 ? 94 : 161, UP);      // and somebody down the stairs from the crown
      }
      if (m.hold <= 0) {                                         // the jump: whoever is still aboard is left behind in the light
        m.hold = 0; m.endIn = 5; say('Jump', 'Hold on to something.', 5); Sound.door(); Sound.charge(0); G.shake = Math.max(G.shake, .8);
        for (const e of G.enemies) if (!e.dead && e.far > 30) Enemies.die(e, null);
      }
    }
    if (m.endIn > 0) {
      m.endIn -= dt; m.jump = clamp(1 - m.endIn / 5, 0, 1);
      Render.space = 2 + m.jump; G.shake = Math.max(G.shake, .25 + m.jump * .4);
      if (m.endIn <= 0) { m.endIn = 0; GAME.finish(true); }
    }
    for (const e of G.enemies) if (e.type === 'overseer') e.deck = CROWN2.y;      // its rings run along the floor, not along its plinth
    if (!m.bossDown && m.fabsDown && P.y > 30 && P.x > 880 && !G.enemies.some(e => e.type === 'overseer') && G.posts.every(o => o.p[0] !== 'overseer' || o.done)) m.bossDown = true;      // it is gone, however that happened

    // ---- Secrets, and how tense the music is ----
    SECRETS.forEach(([x, z, r, name, loot], k) => {
      if (G.secrets[k] || Math.hypot(P.x - x, P.z - z) > r) return;
      G.secrets[k] = true; Sound.sting('secret');
      say('Secret found', name + '. ' + G.secrets.filter(Boolean).length + ' of ' + SECRETS.length + '.', 4);
      loot.forEach((kind, n) => G.drop(kind, P.x + (n ? 3 : -3), P.y + 1, P.z));
    });
    const heat = clamp(G.enemies.filter(e => !e.idle && !e.dead && e.far < 90).length / 5 + (m.hold > 0 ? .5 : 0) + (vent ? .4 : 0), 0, 1);
    G.level = mix(G.level || 0, heat, Math.min(1, dt * .8));
    Sound.music(G.state === 'play', G.level);
  },

  ending(won, clock) {
    const m = state();
    // The rating: quick, unhurt, thorough, and a point for letting the vacuum do the work. Nine points to be had.
    const found = G.secrets.filter(Boolean).length, mins = G.time / 60;
    const points = (mins < 14 ? 2 : mins < 24 ? 1 : 0) + (G.downs === 0 ? 2 : G.downs <= 2 ? 1 : 0) + found + (m.out >= 4 ? 1 : 0), rating = points >= 8 ? 'S' : points >= 6 ? 'A' : points >= 4 ? 'B' : 'C';
    return won ? ['Level two complete: rating ' + rating, `The Meridian is yours, and she has jumped. Time ${clock(G.time)}. Kills ${G.kills}. Damage taken: ${Math.round(G.took)}. Times down: ${G.downs}. Lost to space through hull breaches: ${m.out}. Secrets found: ${found} of ${SECRETS.length}. Somewhere in the jump, something has taken hold of the ship and begun to pull.`]
      : ['You are down', `You got as far as ${G.check ? G.check[2] : 'the hangar'}. Kills ${G.kills}. Time ${clock(G.time)}.`];
  },
  hud({ label, bar, S, H, cx, rx, ry, TEAL, RED, AMBER }) {
    const m = state();
    if (m.air < .995) {
      const low = m.air < .3, col = low ? RED : m.noAir ? AMBER : TEAL;
      label(m.noAir ? 'SUIT AIR' : 'SUIT AIR  FILLING', cx, H * .74, 13, col, 'center', 700);
      bar(cx - 80 * S, H * .74 + 6 * S, 160 * S, 7 * S, m.air, col);
    }
    if (m.vent) label('HULL BREACH' + (G.player.crouch && G.player.ground ? '  BOOTS LOCKED' : '  CROUCH TO HOLD ON'), cx, H * .74 - 16 * S, 14, Math.sin(G.time * 12) > 0 ? RED : AMBER, 'center', 700);
    if (m.hold > 0) { label('JUMP DRIVE  0:' + String(Math.ceil(m.hold)).padStart(2, '0'), rx, ry + 2 * S, 18, AMBER, 'right', 700); bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - m.hold / 60, AMBER); }
  }
};
mission.state = state;
mission.peek = state;                                        // for tests: the mission's own state
GAME.missions[2] = mission;
})();
