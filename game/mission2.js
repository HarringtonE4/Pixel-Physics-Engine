// Level two: the Meridian. The rescue ship from level one sets down in the hangar of the carrier that sent it, and the carrier
// turns out to be overrun: machines are taking it apart from the inside, and the raiders have followed the rescue ship up.
// The way leads from the hangar in the stern to the bridge in the bow. This file is the level's "mission": its stages, who lives
// where, and what it does each frame. The map itself is built by level2.js in the worker; places2.js says where things are.
(() => {
const { G, say, tipOnce, MATS } = GAME;
const L = LEVEL2, S2 = SHIP2, FL = S2.floor, IN = 29;          // IN: the height to look down from to find a deck, not the roof
const RAID = new Set(['slinger', 'pyro', 'sniper']);
const cmd = m => G.cmds.push(m);
const doorAt = n => [WALLS2[n][0] + 2, 18, 128];
const PAIR = { 2: 3, 3: 2, 4: 5, 5: 4 };                        // the two doors of each airlock: one opens, the other shuts

const STAGES = [
  { id: 'ramp', title: 'Lower the ramp', hint: 'The rescue ship is down in the hangar of the carrier Meridian. Nobody has answered since it docked. The switch is by the tail door.' },
  { id: 'hangar', title: 'Open the inner door', hint: 'The door into the ship is sealed. Its switch is in the control booth, up on the raised deck along the north wall.' },
  { id: 'key', title: 'Find a command key', hint: 'The door at the far end of the cargo spine wants a command key. The cargo master kept one in the cage, in the north-east corner.' },
  { id: 'garden', title: 'Cross the garden', hint: 'The airlock at the far end leads on toward the bow. Mind the glass: a hole in the hull lets the air out of the whole room.' },
  { id: 'cut', title: 'Cross the Cut', hint: 'The machines have sawn the ship in two. Run the gantry out from the console in the lock. There is no air out there, and your suit holds about forty seconds of it.' },
  { id: 'relays', title: 'Break the three relays', hint: 'A field bars the way to the bow. Three relays in engineering feed it: in the coolant pool, on the catwalk over the reactor, and in the crawlway under the deck.' },
  { id: 'fabs', title: 'Destroy the fabricators', hint: 'The crew deck is a foundry now. Three fabricators build scrappers out of the molten metal in their crucibles. Crack the crucibles, burst them, or quench them.' },
  { id: 'helm', title: 'Take the helm', hint: 'The bridge is in the bow, and what the machines answer to stands before the helm. Its beam runs level, at head height: crouch under it. Acid, blasts and the pulse strip its plate.' },
  { id: 'hold', title: 'Hold the bridge', hint: 'The jump drive needs a minute to spin up. Everything aboard is coming for you.' }
];
// Who lives where: kind, x, z, group, { from: the height to look down from, hold: stays on its spot }.
const P1 = (what, x, z, group, more) => [what, x, z, group, { from: IN, top: 26, ...more }];        // top: as high as a wasp may hang under this roof
const POSTS = [
  // The hangar: scrappers stripping the shuttles, a lancer up on the raised deck, another at the door, wasps over the lot.
  P1('scrapper', 100, 128, 'strip'), P1('scrapper', 118, 131, 'strip'), P1('scrapper', 140, 133, 'strip'),
  P1('lancer', 124, 94, 'deck', { hold: true }), P1('lancer', 150, 124, 'deck'), P1('drone', 92, 150, 'strip'), P1('drone', 132, 112, 'deck'),
  // The cargo spine: a lancer under the first hung pod, a pack under the second, a turret covering the sealed door.
  P1('lancer', 198, 128, 'hold1', { hold: true }), P1('drone', 220, 150, 'hold1'), P1('lancer', 214, 104, 'hold1'),
  P1('scrapper', 236, 125, 'hold2'), P1('scrapper', 239, 131, 'hold2'), P1('scrapper', 245, 128, 'hold2'), P1('drone', 270, 140, 'hold2'),
  P1('lancer', 262, 118, 'cage'), P1('turret', 296, 128, 'cage', { hold: true }),
  // The garden: wasps have nested in the trees, lancers walk the paths, scrappers are at the pond.
  P1('drone', 340, 100, 'trees'), P1('drone', 356, 150, 'trees'), P1('drone', 384, 96, 'trees'), P1('drone', 404, 158, 'trees'), P1('drone', 420, 112, 'trees'),
  P1('lancer', 362, 128, 'paths'), P1('lancer', 410, 128, 'paths'), P1('scrapper', 380, 146, 'pond'), P1('scrapper', 388, 110, 'pond'), P1('scrapper', 400, 136, 'pond'),
  // The Cut: wasps hang over the gap.
  P1('drone', 505, 120, 'gap'), P1('drone', 520, 136, 'gap'), P1('drone', 540, 126, 'gap'),
  // Engineering: lancers by the coolant, a pack round the reactor well, a turret before the field, two more scrappers in the crawlway.
  P1('lancer', 596, 132, 'pool'), P1('lancer', 632, 142, 'pool', { hold: true }), P1('drone', 616, 100, 'pool'),
  P1('scrapper', 690, 118, 'well'), P1('scrapper', 696, 132, 'well'), P1('scrapper', 686, 142, 'well'), P1('drone', 664, 96, 'well'), P1('drone', 700, 140, 'well'),
  P1('turret', 726, 128, 'well', { hold: true }), ['scrapper', 716, 160, 'crawl', { from: 9 }], ['scrapper', 722, 158, 'crawl', { from: 9 }],
  // The foundry: lancers among the cabins, turrets down the middle, and the acid walker the machines keep to melt the ship down.
  P1('lancer', 760, 128, 'cabins'), P1('lancer', 800, 120, 'cabins'), P1('drone', 780, 140, 'cabins'), P1('drone', 830, 120, 'cabins'),
  P1('turret', 816, 128, 'melt', { hold: true }), P1('spitter', 852, 130, 'melt'), P1('lancer', 840, 144, 'melt'),
  // The bridge: the overseer, bolted to the deck before the helm, and two lancers to keep it company.
  P1('overseer', 944, 128, 'bridge', { hold: true }), P1('lancer', 906, 112, 'bridge'), P1('lancer', 906, 144, 'bridge')
];
// What lies about: kind, x, z, the height to look down from.
const CACHES = [
  ['arc', 146, 95, IN], ['medkit', 176, 168, IN], ['ammo', 108, 160, IN], ['melter', 296, 94, IN], ['medkit', 236, 168, IN], ['ammo', 330, 168, IN], ['arc', 384, 170, IN], ['medkit', 452, 100, IN],
  ['ammo', 466, 104, IN], ['medkit', 566, 166, IN], ['arc', 588, 152, IN], ['ammo', 648, 170, IN], ['medkit', 714, 168, 9], ['melter', 744, 170, IN], ['ammo', 782, 128, IN], ['medkit', 870, 170, IN],
  ['arc', 886, 88, IN], ['medkit', 890, 168, IN], ['ammo', 944, 128, IN],
  ['arc', 464, 90, IN], ['medkit', 471, 92, IN], ['freezer', 512, 78, IN], ['ammo', 517, 80, IN]      // the armoury, the cabin adrift
];
// Checkpoints: x, z, name, the height to look down from.
const CHECKS = [[150, 128, 'the hangar door', IN], [298, 120, 'the cargo spine', IN], [446, 128, 'the garden', IN], [468, 128, 'the airlock', IN], [588, 128, 'engineering', IN], [728, 128, 'the bow field', IN], [866, 128, 'the foundry', IN], [946, 128, 'the bridge', IN]];
const SECRETS = [[232.5, 170, 3.2, 'The cargo master\'s hoard, in the ballast', ['bomber', 'medkit']], [467, 89, 6, 'The ship\'s armoury', ['ammo']], [514, 77, 6, 'The cabin adrift in the Cut', ['medkit']], [724, 166, 7, 'The stash at the end of the crawlway', ['medkit', 'arc']]];

// What the worker last said: how much is left of each thing it watches, where the ship is losing air, how far out the gantry is.
const seen = { left: [], vents: [], gantry: -1 };
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, gate: false, key: false, door1: false, lockA: false, ran: false, crossed: false, doors: { 2: false, 3: false, 4: true, 5: false },
  relays: 3, fabs: [true, true, true], fabT: [3, 6, 9], fabsDown: false, bossDown: false, helm: false, jump: 0, hold: 0, wave: 0, out: 0, air: 1, gasp: 0, again: null, board: 0, boardT: 0, feud: 0, ventTold: 0, carried: false });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); Render.space = 1; } return M; };

// Somebody arrives and hunts at once: put down inside the ship, not on its roof.
function arrive(what, x, z) {
  const e = Enemies.spawn(RAID.has(what) ? 'raider' : what, RAID.has(what) ? what : null, x, z, { x, z, group: 'new', from: IN });
  e.born2 = true; Enemies.wake(e, false); e.wait = rand(.2, .8);
  return e;
}
const airless = (x, m) => (x >= 478 && x < 558) || (x >= 458 && x < 478 && m.doors[3]) || (x >= 558 && x < 578 && m.doors[4]);
const tell = (big, small, secs = 5) => { say(big, small, secs); state().again = { big, small, secs, until: G.time + .25 }; };      // said again if level one's own words land on top of it

const mission = {
  files: ['places2.js', 'level2.js', 'sim.js'],
  PLACES: L, STAGES, POSTS, AMBUSHES: [], CACHES, CHECKS, SECRETS,
  lead: 'Level two. The rescue ship has brought you up to the carrier Meridian, in low orbit. Nobody aboard answers. Fight from the hangar in the stern to the bridge in the bow, and take the ship back.',
  loading: 'Loading the Meridian',
  intro: ['The Meridian', 'Docked. No welcome, no lights on the hangar deck. Lower the ramp when you are ready.'],
  space: 1,
  orbit: [70, 16, 128, 30, 24],                                // the title screen's camera: round the rescue ship in the hangar
  pylonName: 'FIELD RELAY',
  traits: { 1: ['Frame', 'the ship\'s bones: nothing breaks them'], 19: ['Glass', 'a hole through the hull lets the air out'], 25: ['Hull plate', 'a hole through the hull lets the air out'], 33: ['Field', 'holds air in, and you out'], 26: ['Core', 'lit, and hard: blasts and electricity break it'], 36: ['Ceramic', 'cracks under fire, and holds molten metal'], 10: ['Molten metal', 'burns whatever stands in it; water turns it to stone'] },

  enter() {                                                    // the lancers aboard are machines through and through
    G.overseerCalls = e => { if (G.enemies.filter(o => o.type === 'scrapper' && !o.dead).length < 5) { say('', 'The overseer is calling scrappers', 3); for (const z of [110, 146]) arrive('scrapper', 886, z); } };
    G.overseerDown = () => { state().bossDown = true; say('The overseer is down', 'Nothing answers the machines now. The helm is yours.', 6); };
    const T = Enemies.TYPES.lancer;
    mission.was = { gore: T.gore, col: T.col };
    T.gore = 30; T.col = [.6, .7, .8];
    M = null; seen.left = []; seen.vents = []; seen.gantry = -1;
  },
  leave() { Object.assign(Enemies.TYPES.lancer, mission.was); },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    const n = k[0], nv = k[1 + n];
    seen.left = k.slice(1, 1 + n); seen.vents = [];
    for (let i = 0; i < nv; i++) { const o = 2 + n + i * 5; seen.vents.push({ room: k[o], x: k[o + 1], y: k[o + 2], z: k[o + 3], left: k[o + 4] }); }
    seen.gantry = k[2 + n + nv * 5];
  },

  usable(P, near) {
    const m = state();
    if (!G.opened) return near(L.panel, 16) ? ['door', 'Lower the ramp'] : null;
    if (!m.gate && near(L.booth, 9) && P.y > 16) return ['gate', 'Open the inner door'];
    if (!m.key && near(L.key, 8)) return ['key', 'Take the command key'];
    if (!m.door1 && near(doorAt(1), 13) && P.x < 312) return m.key ? ['door1', 'Use the command key'] : ['', 'Sealed. This door wants a command key.'];
    if (!m.ran && near(L.gantry, 9)) return ['gantry', 'Run the gantry out'];
    const n = [2, 3, 4, 5].filter(d => !m.doors[d] && near(doorAt(d), 12)).sort((a, b) => Math.abs(doorAt(a)[0] - P.x) - Math.abs(doorAt(b)[0] - P.x))[0];
    if (n) return ['lock' + n, m.lockA || n !== 2 ? 'Cycle the airlock' : 'Open the airlock'];
    if (m.fabsDown && !m.helm && near(L.helm, 10)) return m.bossDown ? ['helm', 'Take the helm'] : ['', 'The helm answers to the overseer while it stands.'];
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
    } else if (id === 'gantry') {
      m.ran = true; cmd({ k: 'bridge' }); Sound.door(); Sound.pickup();
      say('The gantry is running out', 'Cycle the outer door when you are ready. There is no air beyond it.', 5);
    } else if (id.startsWith('lock')) {
      const n = +id.slice(4), o = PAIR[n];
      m.doors[n] = true; m.doors[o] = false; if (n === 2) m.lockA = true;
      cmd({ k: 'act', what: 'field', name: 'door' + o, up: true }, { k: 'act', what: 'field', name: 'door' + n }); Sound.door();
      if (n === 3 || n === 4) tipOnce('vacuum', 'No air', 'Your suit holds about forty seconds of air. It fills again wherever there is air to breathe. Out in the Cut there is hardly any weight either: jumps carry a long way.');
    } else if (id === 'heavy') {
      G.has.heavy = true; Sound.pickup();
      say('Heavy rounds', 'The machine gun now hits half again as hard, on plate and on cubes.', 5);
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
      if (G.carry && G.time < 1) { P.alt = G.carry.alt ? { ...G.carry.alt } : null; P.nades = Math.max(P.nades, G.carry.nades || 0); P.oil = Math.max(P.oil, G.carry.oil || 0); G.has.heavy = !!G.carry.heavy; }
    }
    if (P.x > 580) m.crossed = true;
    return [G.opened, m.gate, m.door1, m.lockA, m.crossed, G.domeDown, m.fabsDown, m.helm];
  },
  goal(S, P) {
    const m = state(), id = S.id, near = list => list.reduce((a, b) => Math.hypot(a[0] - P.x, a[2] - P.z) < Math.hypot(b[0] - P.x, b[2] - P.z) ? a : b);
    if (id === 'ramp') return { p: L.panel, label: 'Ramp switch' };
    if (id === 'hangar') return { p: [L.booth[0], L.booth[1] + 3, L.booth[2]], label: 'Control booth' };
    if (id === 'key') return m.key ? { p: doorAt(1), label: 'Sealed door' } : { p: [L.key[0], L.key[1] + 3, L.key[2]], label: 'Command key', find: true };
    if (id === 'garden') return { p: doorAt(2), label: 'Airlock' };
    if (id === 'cut') return !m.ran ? { p: [L.gantry[0], 17, L.gantry[2]], label: 'Gantry console' } : !m.doors[3] && P.x < 478 ? { p: doorAt(3), label: 'Outer door' } : { p: doorAt(5), label: 'Far airlock' };
    if (id === 'relays') { const left = L.relays.filter((r, n) => G.pylon[n].hp > 0); if (!left.length) return null; const r = near(left); return { p: [r[0], r[1] + 6, r[2]], label: 'Relay', find: true }; }
    if (id === 'fabs') { const left = L.fabs.filter((f, n) => m.fabs[n]).map(f => [f[0], FL + 14, f[1]]); return left.length ? { p: near(left), label: 'Fabricator' } : null; }
    if (id === 'helm') { const boss = G.enemies.find(e => e.type === 'overseer' && !e.dead); return boss ? { p: [boss.x, boss.y + 15, boss.z], label: 'The overseer' } : { p: [L.helm[0], L.helm[1] + 4, L.helm[2]], label: 'Helm' }; }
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
    const room = roomAt2(P.x), vent = seen.vents.find(v => v.room === room), noAir = !!vent || airless(P.x, m);
    m.noAir = noAir; m.vent = vent || null;
    m.air = clamp(m.air + (noAir ? -dt / 40 : dt / 4), 0, 1);
    if (m.air <= 0 && !P.dead) { G.hurt(16 * dt, null, 'air'); if ((m.gasp -= dt) < 0) { m.gasp = 1.2; Sound.hurt(); } }
    // A hull breach: everything loose in the room is dragged to the hole. Boots hold a crouching player to the deck, and scrappers have magnets.
    for (const v of seen.vents) {
      const pull = (b, k) => {
        if (roomAt2(b.x) !== v.room) return 1e9;
        const dx = v.x - b.x, dy = v.y - (b.y + b.tall / 2), dz = v.z - b.z, far = Math.hypot(dx, dy, dz) || 1, s = k * clamp(1.25 - far / 110, .25, 1) * Math.min(1, v.left * 5) * dt;
        const nx = b.x + dx / far * s, nz = b.z + dz / far * s, ny = b.y + clamp(dy / far, -.2, 1) * s * .7;
        if (!World.touches(b, nx, b.y, b.z)) b.x = nx;
        if (!World.touches(b, b.x, b.y, nz)) b.z = nz;
        if (dy > 2 && !World.touches(b, b.x, ny, b.z)) { b.y = ny; b.vy = Math.max(b.vy, 0); b.ground = false; }
        return far;
      };
      if (!P.dead && !(P.crouch && P.ground)) { const far = pull(P, 30); if (far < 7) G.hurt(40 * dt, { x: v.x, z: v.z }, 'air'); }
      for (const e of G.enemies) {
        if (e.dead || e.T.clamped || e.T.big || e.T.fixed) continue;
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
    // Out in the Cut nothing weighs much.
    if (P.x >= 480 && P.x < 556 && !P.ground && !P.dead) P.vy += 100 * dt;
    // Off the ship is gone for good.
    if (P.y < 2.8 && !P.dead) { say('Lost to space', '', 3); G.hurt(1e5, null, 'air'); }
    for (const e of G.enemies) {
      if (!e.dead && !e.T.fly && (e.y < 2.8 || e.y > 31.5)) Enemies.die(e, null);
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
    if (G.domeDown) L.fabs.forEach((f, n) => {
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
    // ---- Boarders: the raiders followed the rescue ship up, and they come in through the garden's glass roof ----
    const pane = [408.5, S2.roof + 1, 120.5];
    if (!m.board && P.x > 350 && P.x < 440) {
      m.board = 1; m.boardT = 3; Sound.alarm();
      say('Boarders', 'The raiders followed the rescue ship up. They are cutting in through the garden roof. Crouch, and hold on.', 6);
    } else if (m.board === 1) {
      Fx.glow(pane, 60, [2.4 * (Math.sin(G.time * 14) > 0 ? 1 : .2), .25, .15]);
      if ((m.boardT -= dt) < 0) { m.board = 2; m.boardT = 9; cmd({ k: 'boom', x: pane[0], y: pane[1], z: pane[2], r: 5.5, who: 2 }, { k: 'boom', x: pane[0] + 2, y: pane[1] - 1, z: pane[2] - 2, r: 4, who: 2 }); G.shake = Math.max(G.shake, .7); }
    } else if (m.board === 2) {
      m.boardT -= dt;
      if (m.boardT < 0 || (m.boardT < 7 && !seen.vents.some(v => v.room === 2))) {
        m.board = 3; Sound.wave();
        [['slinger', -5, -3], ['slinger', 5, 4], ['pyro', 0, 6], ['sniper', 4, -6], ['slinger', -6, 5]].forEach(([what, ax, az]) => {
          const e = arrive(what, pane[0] + ax, pane[2] + az);
          Fx.tracer([e.x, S2.roof, e.z], [e.x, e.y, e.z], [.9, .85, .7], .12, 1.2);                       // down a line
        });
        tipOnce('feud', 'Three sides', 'The raiders want the ship; the machines want it for scrap. They shoot at each other as readily as at you. Let them.');
      }
    }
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
    if (P.x < 40 && G.opened) tipOnce('mouth', 'Field emitters', 'The two lit columns by the stern hold the air in across the hangar\'s open mouth. Without them the hangar would empty into space, and take everything loose with it.');
    if (P.x > 166 && P.x < 200) tipOnce('hung', 'Hung cargo', 'The pod under each crane hangs from two red clamps. Shoot both away and it comes down on whatever stands beneath.');
    if (Math.hypot(P.x - 233, P.z - 150) < 16) tipOnce('sand', 'Ballast', 'An open glass bin of sand, up out of reach. Glass breaks. Sand runs, and piles up where it lands.');
    if (Math.hypot(P.x - 468, P.z - 114) < 9) tipOnce('fuse', 'A powder trail', 'Somebody laid gunpowder from this box to a charge on the armoury wall, and never lit it. A spark or a blast will: the Arc caster, or a grenade.');
    // ---- The bridge ----
    if (m.helm && m.hold > 0) {
      m.hold -= dt;
      if ((m.wave -= dt) < 0) {
        m.wave = 11;
        const k = Math.floor((60 - m.hold) / 11), list = [['scrapper', 'scrapper', 'lancer'], ['slinger', 'slinger', 'pyro'], ['scrapper', 'scrapper', 'drone', 'drone'], ['sniper', 'slinger', 'lancer'], ['scrapper', 'scrapper', 'scrapper', 'pyro'], ['lancer', 'lancer', 'slinger', 'drone']][k % 6];
        Sound.wave();
        list.forEach((what, i) => { if (G.enemies.length < 30) arrive(what, 884 + (i % 2) * 5, 122 + i * 3); });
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
    if (!m.bossDown && m.fabsDown && P.x > 880 && !G.enemies.some(e => e.type === 'overseer') && G.posts.every(o => o.p[0] !== 'overseer' || o.done)) m.bossDown = true;      // it is gone, however that happened

    // ---- Secrets, and how tense the music is ----
    SECRETS.forEach(([x, z, r, name, loot], k) => {
      if (G.secrets[k] || Math.hypot(P.x - x, P.z - z) > r) return;
      G.secrets[k] = true; Sound.ui();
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
GAME.missions[2] = mission;
})();
