// The game: the player, the gun, the waves, and the loop that ties the picture, the sound and the cubes together.
// The cubes live in a worker (sim.js). This file only sends it requests (G.cmds) and reads back the latest picture of the map.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const view = $('view');
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// ---- Materials: colour, and how much a see-through one hides. The order is the one in sim.js. ----
const MATS = [['empty', '#000000'], ['wall', '#5a5560'], ['stone', '#9a948f'], ['wood', '#8a5a36'], ['sand', '#eac25e'],
  ['gunpowder', '#3f3d45'], ['ice', '#b9e4f5', .3], ['plant', '#4da344'], ['water', '#2f86d8', .11], ['oil', '#6b4312', .5],
  ['lava', '#ff6a1a'], ['acid', '#9cf02e', .35], ['ember', '#e8431f'], ['fire', '#ffae2b', .8], ['smoke', '#6d6670', .2],
  ['steam', '#eef3f5', .13], ['burning oil', '#ff8a1c'], ['TNT', '#c8342b'], ['lit TNT', '#ff5a4a'], ['glass', '#d6eef2', .05], ['dirt', '#8a5a34'], ['mud', '#553420'], ['wet sand', '#a57f3c'],
  ['metal', '#8b939e'], ['plastic', '#3a86c4'], ['hull', '#cfd3d9'], ['core', '#40d8ff'], ['turf', '#6a9a3a'], ['gore', '#8a2358'], ['red plastic', '#d2402f'], ['dark metal', '#3b404b'], ['earth', '#6f4d30'], ['leaf', '#3f8a35'], ['field', '#5ff0ff', .45], ['brood', '#c9d04a'], ['husk', '#b39a5e'], ['bone', '#e6dcc2'], ['crust', '#4a5326'], ['acid ice', '#b6e36a', .3], ['snow', '#f1f5f9'],
].map(([name, h, see = 0]) => ({ name, rgb: hex(h), see }));
const PAL = new Float32Array(160);
MATS.forEach((m, i) => PAL.set([...m.rgb, m.see], i * 4));
const SOUNDS = { 1: 'stone', 2: 'stone', 3: 'wood', 6: 'glass', 19: 'glass', 23: 'metal', 25: 'metal', 26: 'metal', 30: 'metal', 24: 'plastic', 29: 'plastic', 17: 'plastic', 28: 'flesh' };

// ---- The journey ----
// What the player is asked to do, in order.
const STAGES = [
  { id: 'door', title: 'Open the cargo door', hint: 'The switch is beside the door.' },
  { id: 'gear', title: 'Recover your gear', hint: 'It is in three cargo containers with red doors, thrown clear of the ship. Until then you have the kinetic pulse.' },
  { id: 'nest', title: 'Burn out the skitter nest', hint: 'A mound of them stands just north-east of the ramp. Its dry husk burns: run the gun hot and shoot it, and the fire eats in to the brood.' },
  { id: 'pass', title: 'Find a way under the ridge', hint: 'The beacon is far to the east, past this cliff. Something huge once bored under it, in the north-east.' },
  { id: 'cell', title: 'Find the power cell', hint: 'The beacon needs power. A cargo pod lies buried on the far side of the Ironwood, to the south-east.' },
  { id: 'gorge', title: 'Cross the gorge', hint: 'The bridge is drawn back. Find the winch house upstream, or another way over.' },
  { id: 'gate', title: 'Cut the power to the gate', hint: 'An energy gate bars the way, north-east past the raider camp. Follow the red cable to what feeds it.' },
  { id: 'pylons', title: 'Bring down the shield', hint: 'A shield dome covers the stronghold past the last ridge. Three pylons feed it. Follow the red cables.' },
  { id: 'pass2', title: 'Through the last bore', hint: 'The shield is down. The worm went under the last ridge in the south-east: dig through.' },
  { id: 'beacon', title: 'Light the beacon', hint: 'It stands inside the stronghold, north-east on this hill. Fit the power cell into the console at its foot.' },
  { id: 'hold', title: 'Hold out for the rescue ship', hint: 'The whole valley saw that light. Stay alive until the ship is down on the pad.' },
  { id: 'board', title: 'Get aboard', hint: 'The ship is on the pad. It will not wait for the fight to end.' }
];
// Who lives where: kind, x, z, group (a group wakes together). hold: stays on its spot. nest: which mound it belongs to.
const POSTS = [
  // Only two families live on this map. Skitters (the biter, the spitter that lobs acid, the flyer that drops it) hold the wild
  // ground and breed in the nests; raiders (rifle, flame thrower, laser sniper) hold what they have built. The big ones are bosses.
  // The crash site: a mound just off the ramp with its brood about it, then the wreck, the ruins on the way north-east, the mouth of the bore and the chamber inside it.
  ['skitter', 108, 104, 'first', { nest: 6 }], ['skitter', 128, 120, 'first', { nest: 6 }], ['skitter', 112, 124, 'first', { nest: 6 }],
  ['skitter', 151, 124, 'wreck'], ['skitter', 146, 137, 'wreck'],
  ['spit', 188, 62, 'ruins'], ['skitter', 176, 70, 'ruins'], ['skitter', 196, 74, 'ruins'],
  ['skitter', 228, 58, 'mouth'], ['skitter', 236, 44, 'mouth'],
  // Inside it: two on the way in, the pack in the chamber half way, and a spitter with one more on the way out.
  ['skitter', 267, 86, 'bore', { from: 13 }], ['skitter', 275, 101, 'bore', { from: 13 }],
  ['skitter', 281, 145, 'den', { from: 13 }], ['skitter', 293, 155, 'den', { from: 13 }], ['skitter', 298, 145, 'den', { from: 13 }], ['skitter', 285, 157, 'den', { from: 13 }],
  ['spit', 305, 87, 'bore3', { from: 13 }], ['skitter', 313, 102, 'bore3', { from: 13 }], ['spit', 348, 44, 'out'],
  // The Ironwood: a hive by the way in, two mounds and a blister in the middle, the pod's guards in the far corner.
  ['flyer', 364, 92, 'wood', { nest: 3 }], ['flyer', 382, 108, 'wood', { nest: 3 }],
  ['skitter', 404, 110, 'nest', { nest: 0 }], ['skitter', 418, 122, 'nest', { nest: 0 }], ['skitter', 438, 136, 'nest', { nest: 1 }], ['skitter', 426, 120, 'nest', { nest: 1 }], ['spit', 408, 152, 'nest', { nest: 2 }], ['spit', 428, 150, 'nest', { nest: 2 }],
  ['spit', 446, 96, 'deep'], ['skitter', 458, 112, 'deep'], ['skitter', 452, 104, 'deep'],
  ['spit', 458, 204, 'pod'], ['spit', 484, 206, 'pod'], ['flyer', 470, 210, 'pod'], ['skitter', 478, 200, 'pod'], ['skitter', 466, 200, 'pod'],
  // The gorge: flyers over the drawn bridge, raiders at the winch house, and a sniper on the far rim who covers the crossing.
  ['flyer', 530, 178, 'ford'], ['flyer', 548, 196, 'ford'], ['flyer', 538, 186, 'ford'],
  ['slinger', 500, 78, 'winch'], ['pyro', 494, 62, 'winch'], ['slinger', 510, 46, 'winch'], ['slinger', 507, 70, 'winch', { hold: true }],
  ['sniper', 578, 184, 'far', { hold: true }], ['slinger', 584, 126, 'far'],
  // The open ground and the camp.
  ['slinger', 609, 133, 'field', { hold: true, from: 20 }], ['pyro', 590, 160, 'field'], ['slinger', 600, 176, 'field'], ['slinger', 620, 150, 'field'],
  ['sniper', 646, 66, 'camp', { hold: true }], ['slinger', 646, 107, 'camp', { hold: true }],
  ['pyro', 654, 84, 'camp'], ['slinger', 664, 108, 'camp'], ['slinger', 678, 72, 'camp'], ['pyro', 670, 96, 'camp'], ['slinger', 662, 60, 'camp'],
  ['spitter', 690, 86, 'gate'],
  // The boneyard, and the second bore: a blister by the acid pond, a hive among the ribs, raiders at the tower.
  ['spit', 744, 108, 'bones'], ['spit', 752, 96, 'bones'], ['flyer', 794, 122, 'bones', { nest: 5 }], ['flyer', 806, 134, 'bones', { nest: 5 }],
  ['skitter', 780, 150, 'ribs'], ['skitter', 790, 168, 'ribs'], ['skitter', 800, 160, 'ribs'], ['skitter', 772, 172, 'ribs'], ['spit', 794, 144, 'ribs'],
  ['spitter', 816, 188, 'mouth2'], ['skitter', 806, 204, 'mouth2'],
  ['skitter', 851, 152, 'bore2', { from: 13 }], ['skitter', 843, 137, 'bore2', { from: 13 }],
  ['skitter', 858, 106, 'den2', { from: 13 }], ['skitter', 874, 104, 'den2', { from: 13 }], ['skitter', 866, 113, 'den2', { from: 13 }], ['spit', 866, 99, 'den2', { from: 13 }],
  ['skitter', 880, 167, 'bore4', { from: 13 }], ['skitter', 888, 181, 'bore4', { from: 13 }],
  // The pylons: the tower's guard, the pond's, and what lives in the cave.
  ['sniper', 790, 74, 'tower', { hold: true }], ['pyro', 776, 76, 'tower'], ['slinger', 796, 58, 'tower'],
  ['spit', 722, 168, 'pond', { nest: 4 }], ['spit', 738, 150, 'pond', { nest: 4 }], ['skitter', 766, 206, 'pond'], ['skitter', 770, 184, 'pond'], ['skitter', 740, 204, 'pond'],
  ['skitter', 848, 221, 'cave', { from: 12 }], ['skitter', 858, 229, 'cave', { from: 12 }], ['skitter', 854, 219, 'cave', { from: 12 }], ['skitter', 846, 231, 'cave', { from: 12 }],
  // The last hill: the approach, the brute that keeps the gate from outside, and the stronghold. Whoever is inside the dome waits until it falls.
  ['sniper', 926, 170, 'hill', { hold: true }], ['slinger', 938, 158, 'hill'], ['slinger', 944, 152, 'hill'], ['pyro', 922, 138, 'hill'],
  ['brute', 924, 100, 'keeper'], ['slinger', 954, 90, 'fort', { dome: true }], ['slinger', 962, 74, 'fort', { dome: true }], ['slinger', 962, 106, 'fort', { dome: true }],
  ['turret', 946, 84, 'fort', { dome: true, hold: true }], ['turret', 946, 96, 'fort', { dome: true, hold: true }], ['turret', 978, 112, 'fort', { dome: true, hold: true }],
  ['sniper', 952, 66, 'fort', { dome: true, hold: true }], ['pyro', 956, 108, 'fort', { dome: true }], ['slinger', 972, 120, 'fort', { dome: true }], ['pyro', 974, 60, 'fort', { dome: true }]
];
// Level one's land stands LIFT cubes over where its heights were first written (see "Raising the land" in level.js).
for (const p of POSTS) if (p[4] && p[4].from) p[4].from += LIFT;
const lift1 = () => G.mission ? 0 : LIFT;                  // the same for a height written in code that every level runs
// Enemies that come out of the ground when the player walks into a place: x, z, how near, how many, what.
const AMBUSHES = [[400, 100, 14, 4, 'skitter'], [770, 140, 16, 5, 'skitter']];
// Supplies lying about. Melters (acid) and arc casters lie along the road, an arc caster near each stretch of water; the freezer and the bomber are in the camp.
const CACHES = [['melter', 204, 78], ['arc', 198, 112], ['melter', 452, 100], ['arc', 502, 196], ['melter', 748, 112], ['arc', 814, 190], ['melter', 932, 176],
  ['medkit', 150, 110], ['ammo', 200, 70], ['ammo', 244, 62], ['ammo', 283, 153, 13 + LIFT], ['medkit', 304, 117, 13 + LIFT],
  ['ammo', 350, 56], ['medkit', 380, 110], ['medkit', 430, 160], ['ammo', 470, 160], ['ammo', 500, 200], ['medkit', 506, 176], ['freezer', LEVEL.gully[0] + 6, LEVEL.gully[1]], ['ammo', 498, 70],
  ['medkit', 580, 196], ['ammo', 610, 140], ['ammo', 664, 90], ['medkit', 664, 80], ['freezer', 668, 104], ['bomber', 676, 76],
  ['medkit', 724, 90], ['ammo', 770, 110], ['medkit', 806, 180], ['ammo', 816, 196], ['ammo', 870, 111, 13 + LIFT],
  ['medkit', 914, 190], ['ammo', 930, 150], ['medkit', 952, 86], ['ammo', 970, 54], ['ammo', 950, 70], ['medkit', 972, 74]];
// Where the player comes back to after going down: x, z, name. One at the way into each area, and none between.
const CHECKS = [[SHIP.x, 122, 'the crash site'], [346, 47, 'the Ironwood'], [582, 190, 'the far rim'], [716, 84, 'the gate'], [920, 196, 'the last hill']];
// Places off the road that are worth finding: x, z, how near counts, what it is called, what lies there.
const SECRETS = [
  [LEVEL.pylons[2][0] + 3, LEVEL.pylons[2][2] + 7, 6, 'The worm\'s larder', ['bomber', 'medkit']],
  [Math.floor(rimX(GORGE.gully, 1)) + 5, GORGE.gully, 6, 'The ledge under the far rim', ['arc', 'ammo']],
  [970.5, 137.5, 2.8, 'The patched wall', ['melter', 'medkit']]
];
G.SECRETS = SECRETS;
const RAIDERS = new Set(['pyro', 'cryo', 'grenadier', 'slinger', 'sniper']);
// The three kinds of nest, by the number in LEVEL.nest: what each is called, and what hatches from it.
const NESTS = [{ name: 'Mound', hatch: 'skitter' }, { name: 'Acid blister', hatch: 'spit' }, { name: 'Hive', hatch: 'flyer' }], NEST_N = LEVEL.nest.length;
const FIRST_NEST = NEST_N - 1;         // the mound by the crash site, which the player is sent to burn first
// The guns raiders drop. ammo: shots in one. gap: seconds between shots.
const ALTS = {
  burner: { name: 'Burner', ammo: 110, gap: .07 },
  freezer: { name: 'Freezer', ammo: 21, gap: .4 },
  bomber: { name: 'Bomber', ammo: 9, gap: .7 },
  stoner: { name: 'Slinger', ammo: 36, gap: .2 },
  arc: { name: 'Arc caster', ammo: 18, gap: .42 },         // found, or off a sniper: a bolt of electricity
  melter: { name: 'Melter', ammo: 15, gap: .5 }            // found, or off anything that spits: it lobs acid
};
G.ALTS = ALTS;
// The main gun, which runs on heat and never dry. The MG-7 until the plasma cutter is found on level three: that takes its place for
// good (G.has.cutter). hurt, cubes and pylon: what one shot does to a body, to cubes and to a shield pylon, and with the heavy
// rounds aboard. heat: how much of the gauge one shot fills.
const MAIN = {
  mg: { name: 'MG-7 "HAMMER"', word: 'the machine gun', hurt: [10, 15], cubes: [1, 1.6], pylon: [1.6, 2.5], heat: .021, wide: 1 },
  cutter: { name: 'PLASMA CUTTER', word: 'the plasma cutter', hurt: [11, 16], cubes: [1.3, 1.9], pylon: [1.8, 2.7], heat: .028, wide: .5 }
};
const mainGun = () => G.has && G.has.cutter ? MAIN.cutter : MAIN.mg;
G.mainGun = mainGun;
// ---- The marshal's own gear ----
// On level one it is lost in the crash and lies in three cargo containers by the ship, in the order of LEVEL.gear. has: the name in G.has.
const GEAR = [{ kind: 'mg7', has: 'gun', name: 'MG-7', where: 'Your gun' }, { kind: 'nades', has: 'nades', name: 'Grenades', where: 'Your grenades' }, { kind: 'belt', has: 'belt', name: 'Grenade belt', where: 'Your belt' }];
const geared = () => GEAR.every(g => G.has[g.has]);
// ---- The special belt: four things to throw, one of them in hand ----
// oil: a slick that one spark turns into a wall of fire. acid: a splash that eats into what it lands on. coil: it lies there and
// arcs at whatever is near, and through any water. frost: it freezes what stands near, makes a sheet of water, and puts fire out.
const BELT = {
  oil: { name: 'Oil grenade', many: 'oil grenades', col: '#c98a35', rgb: [.79, .54, .2] },
  acid: { name: 'Acid flask', many: 'acid flasks', col: '#8fe03a', rgb: [.56, .88, .23] },
  coil: { name: 'Shock coil', many: 'shock coils', col: '#ffe14d', rgb: [1, .88, .3] },
  frost: { name: 'Frost charge', many: 'frost charges', col: '#9fe4ff', rgb: [.62, .9, 1] }
};
const KINDS = Object.keys(BELT), BELT_MOST = 4;
// What the marshal starts each level with, and what its ammo boxes hold: the kinds that level's monsters are weak to.
const STOCK = { 1: { oil: 2, acid: 1, coil: 1, frost: 1 }, 2: { oil: 1, acid: 2, coil: 2, frost: 1 }, 3: { oil: 2, acid: 1, coil: 1, frost: 1 }, 4: { oil: 2, acid: 1, coil: 2, frost: 1 } };
const REFILL = { 1: ['oil', 'acid', 'coil'], 2: ['acid', 'coil'], 3: ['oil', 'frost'], 4: ['oil', 'coil', 'frost'] };
G.BELT = BELT; G.KINDS = KINDS;
// What a monster always leaves behind: a charge of what it used.
G.chargeOf = e => e.type === 'raider' ? { pyro: 'oil', sniper: 'coil', cryo: 'frost' }[e.kind] : { spitter: 'acid', spit: 'acid', flyer: 'acid', drone: 'coil', cinder: 'oil', hailer: 'frost' }[e.type];
// What is carried from one level to the next, and back out of the save. A save from before the belt only knew the oil grenades.
const packed = () => { const P = G.player; return { alt: P.alt ? { ...P.alt } : null, nades: P.nades, belt: { ...P.belt }, heavy: !!G.has.heavy, cutter: !!G.has.cutter }; };
G.unpack = kit => {
  const P = G.player, had = kit.belt || { oil: kit.oil || 0 };
  P.alt = kit.alt ? { ...kit.alt } : null; P.nades = Math.max(P.nades, kit.nades || 0); G.has.heavy = !!kit.heavy;
  if (kit.cutter) G.has.cutter = true;
  if (P.alt && P.alt.kind === 'plasma') { P.alt = null; G.has.cutter = true; }      // a save from when the cutter was a second gun with shots in it
  for (const k of KINDS) P.belt[k] = Math.min(BELT_MOST, Math.max(P.belt[k], had[k] || 0));
};
G.dropOf = { pyro: 'burner', cryo: 'freezer', grenadier: 'bomber', slinger: 'stoner', sniper: 'arc' };
// What the player is told the first time each kind of enemy turns up.
const TIPS = {
  skitter: ['Skitter', 'Fast and weak, and never alone. The kinetic pulse bursts them. They hatch in the mounds: burn one out and it stops.'],
  spit: ['Skitter, spitter', 'It keeps back and lobs acid in a high arc: the green ring shows where it will land. It hatches in the acid blisters. The pulse bursts it.'],
  flyer: ['Skitter, flyer', 'It flies over and lets acid fall: watch for the ring and step out of it. It hatches in the hives, up on their spires of bone.'],
  lancer: ['Lancer', 'Its beam turns slowly. Keep moving, or put something solid between you. Acid eats it alive.'],
  turret: ['Gun turret', 'It cannot move and it turns slowly: the red line shows where it will fire. Get round it, or short it out with electricity.'],
  mech: ['Siege mech', 'Bullets ring off its armour. Acid, a blast or the kinetic pulse strips it. Keep moving: shells fall where the marks are, and the beam cuts through cover.'],
  raider: ['Raiders', 'Shielded, and good shots. Sometimes they drop a gun: ' + Keys.short('gun2') + ' takes it in hand. Fire does double damage to them.'],
  pyro: ['Raider, flame thrower', 'Short range, and it sets the ground alight. The tanks on its back go up when it dies: kill it from a distance, or among its friends.'],
  sniper: ['Raider, laser sniper', 'A thin red line means it has you. The line stops moving just before the beam: that is the moment to step aside or get behind something.'],
  spitter: ['Acid walker', 'Bullets glance off its hull: shoot the glowing tank on its back. Near you it hoses acid, and a green line shows where first. The stream turns slower than you run, and leaves pools.'],
  drone: ['Wasps', 'They circle and sting in threes. Shoot them down, or get under a roof. Electricity drops them, and their sting runs through water.'],
  brute: ['Brute', 'It walks through anything. Sidestep the charge, then shoot it while it gets its breath back.']
};
const MOST_ALIVE = 34;
const MECH_STAGE = { id: 'mech', title: 'Destroy the siege mech', hint: 'The rescue ship will not land while it stands.' };
// ---- Other levels ----
// Level one is written into this file. Any other level is a "mission" that its own file adds to GAME.missions: the files its map is
// built from, its places, its lists (stages, posts and so on), and what it does where level one does something of its own.
// G.mission is the one being played, or null for level one.
const MISSIONS = {}, LISTS = { STAGES, POSTS, AMBUSHES, CACHES, CHECKS, SECRETS };
const ONE = { PLACES: { ...LEVEL }, lead: document.querySelector('#title .lead').textContent };
for (const k in LISTS) ONE[k] = [...LISTS[k]];
G.mission = null; G.levelNo = 1;

// ---- Setting up ----
G.sun = unit([.42, .7, .58]);
G.state = 'title'; G.phase = 'intro'; G.intro = true; G.kills = 0; G.msg = null; G.dirs = []; G.hitMark = 0; G.beamNear = 1e9;
G.sens = 1; G.hard = 1; G.marks = []; G.tips = []; G.seen = new Set(); G.field = World.makeField(typeof TALL !== 'undefined' && TALL ? 3 : 1); G.mats = MATS;
const fail = text => { const n = $('note'); n.textContent = text; n.hidden = false; };
if (!Render.setup(view, PAL)) fail(Render.error);
for (const [name, m] of Object.entries(Models.MODELS)) Render.addModel(name, m.data);

function newPlayer() {
  const [x, y, z] = LEVEL.start;
  return { x, y, z, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0, yaw: LEVEL.yaw === undefined ? Math.PI : LEVEL.yaw, pitch: 0,
    walk: 0, swing: 0, aim: 0, act: 0, kick: 0, t: 0, hp: 100, shield: 100, calm: 9, heat: 0, cool: 0, quiet: 9, venting: 0, low: 0, crouch: false,
    nades: G.mission ? 3 : 0, belt: G.mission ? { ...STOCK[G.levelNo] || STOCK[1] } : { oil: 0, acid: 0, coil: 0, frost: 0 }, special: 'oil', melee: 0, steam: 0, nadeWait: 0, chill: 0, dead: false, lit: 1, crush: 0, lastHurt: 0, alt: null, gun: 0, face: LEVEL.yaw === undefined ? Math.PI : LEVEL.yaw };
}
G.player = newPlayer();

// ---- The cubes, in their worker ----
let worker = null, held = null, fresh = false, waited = false, info = null;
const changed = new Set();
let connects = 0;
async function connect() {
  const mine = ++connects;                                    // a level chosen while another is still loading takes its place
  try {
    const parts = await Promise.all((G.mission ? G.mission.files : ['level.js', 'sim.js']).map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' did not load'); return r.text(); })));
    if (mine !== connects) return;
    worker = new Worker(URL.createObjectURL(new Blob(parts.flatMap(p => [p, '\n']), { type: 'text/javascript' })));
  } catch (e) { fail('The map could not start: ' + e.message); return; }
  worker.onerror = e => fail('The map stopped: ' + (e.message || 'unknown error'));
  Lights.start(PAL, Render.space);
  const w = worker;
  worker.onmessage = ({ data: m }) => {
    if (w !== worker) return;
    worker.postMessage({ got: 1 });
    // Copy the blocks that changed into the page's own picture of the map.
    const vox = World.vox || (World.vox = new Uint8Array(MAPW * MAPH * MAPD * 2)), CW = MAPW >> 4, CD = MAPD >> 4, UP = MAPW * MAPD;
    let o = 0;
    for (const k of m.changed) {
      const x0 = k % CW * 16, z0 = (k / CW | 0) % CD * 16, y0 = (k / (CW * CD) | 0) * 16;
      for (let y = y0; y < y0 + 16; y++) for (let z = z0; z < z0 + 16; z++, o += 32) vox.set(m.blocks.subarray(o, o + 32), (x0 + z * MAPW + y * UP) * 2);
      changed.add(k);
    }
    Lights.take(m.changed, m.blocks);                          // they are copied: the room light can have them
    info = m.f; fresh = true;
    G.count = m.count; G.tick = m.tick; G.cost = m.cost; G.rate = m.rate; G.flying = m.flying;
    G.marksNow = m.epoch === (G.epoch || 0) ? m.marks : null;
    if (m.spots && !G.mission) { LEVEL.cell[1] = m.spots[0]; LEVEL.generator[1] = m.spots[1]; LEVEL.console[1] = m.spots[2]; LEVEL.winch[1] = m.spots[3]; for (let k = 0; k < 3; k++) LEVEL.pylons[k][1] = m.spots[4 + k]; LEVEL.alarm[1] = m.spots[7]; }
    for (const b of m.events) onBlast(b);
    crush(m.moving);
    if (!G.ready) { G.ready = true; $('go').disabled = false; $('go').textContent = 'Start'; G.player.y = G.mission ? LEVEL.start[1] : World.floorAt(G.player.x, G.player.z, 14, 9); }
    if (G.mission && G.mission.report) G.mission.report(m);
  };
}
const tell = m => { if (worker) worker.postMessage(m); };

// ---- Keys and mouse ----
const keys = new Set();
let fireHeld = false, lookX = 0, lookY = 0, locked = false, free = false, mouseAt = [.5, .5];
function lock() {
  try { const p = view.requestPointerLock(); if (p && p.catch) p.catch(() => { free = true; }); } catch { free = true; }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === view;
  if (locked) free = false;
  else if (G.state === 'play' && !free) pause(true);
});
document.addEventListener('pointerlockerror', () => { free = true; });
// A key or mouse button goes down or comes up. Which action it stands for is the player's choice: see keys.js.
const down = a => keys.has(Keys.code(a));
const spare = code => keys.has(code) && !Keys.action(code);      // a key with a fixed second job, as long as the player has not given it another
function press(code) {
  keys.add(code);
  const act = Keys.action(code);
  if (act === 'pause' || (code === 'Escape' && free)) { if (G.state === 'play') pause(true); else if (G.state === 'pause') pause(false); }
  if (act === 'readout') G.debug = !G.debug;
  if (act === 'sound') { Sound.volume = Sound.volume ? 0 : .7; $('vol').value = Sound.volume * 100; }
  if (G.state !== 'play' || G.player.aboard) return;
  if (act === 'fire') fireHeld = true;
  if (act === 'use') use();
  if (act === 'grenade') grenade();
  if (act === 'special') special();
  if (act === 'switch') switchSpecial();
  if (act === 'melee') melee();
  if (act === 'vent') vent();
  if (act === 'take') take();
  if (act === 'gun1') swap(0);
  if (act === 'gun2') swap(1);
}
function release(code) {
  keys.delete(code);
  const act = Keys.action(code);
  if (act === 'fire') fireHeld = false;
}
addEventListener('keydown', e => {
  if (G.state === 'play' && (Keys.action(e.code) || ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))) e.preventDefault();
  if (e.repeat) return;
  press(e.code);
});
// The wheel turns through the specials, one for each notch. A trackpad sends many small turns: they are added up, and one step is taken at a time.
let turned = 0, turnedAt = 0;
addEventListener('wheel', e => {
  if (G.state !== 'play' || G.player.aboard) return;
  const now = performance.now(), by = e.deltaY * (e.deltaMode ? 40 : 1);
  if (now - turnedAt > 250 || turned * by < 0) turned = 0;
  turned += by;
  if (Math.abs(turned) < 40 || now - turnedAt < 90) return;
  turnedAt = now; switchSpecial(null, turned > 0 ? 1 : -1); turned = 0;
}, { passive: true });
addEventListener('keyup', e => release(e.code));
addEventListener('blur', () => { keys.clear(); fireHeld = false; });
view.addEventListener('mousedown', e => {
  if (G.state !== 'play') return;
  if (!locked && !free) lock();
  press('Mouse' + e.button);
  e.preventDefault();
});
addEventListener('mouseup', e => release('Mouse' + e.button));
addEventListener('mousemove', e => {
  mouseAt = [e.clientX / innerWidth, e.clientY / innerHeight];
  if (G.state !== 'play' || (!locked && !free)) return;
  lookX += e.movementX || 0; lookY += e.movementY || 0;
});
addEventListener('contextmenu', e => e.preventDefault());
// The mouse's back and forward buttons would take the browser off the page, and the game with it. Where the browser tells the page
// about the press, the press is swallowed here (it can still be given to an action in the key settings).
for (const type of ['mousedown', 'mouseup', 'auxclick', 'pointerdown', 'pointerup']) addEventListener(type, e => { if (e.button === 3 || e.button === 4) e.preventDefault(); }, true);
// Some browsers go back without telling the page. For those, the game keeps one spare step in the browser's history while it is being
// played: going back lands on that step, the page stays, and the step is put back at the next key or click.
let spareStep = false, wantStep = false;
function keepStep() { if (!wantStep || spareStep) return; try { history.pushState({ ironwood: 1 }, ''); spareStep = true; } catch { wantStep = false; } }
addEventListener('popstate', () => { spareStep = false; if (G.state === 'play') pause(true); });
for (const type of ['keydown', 'mousedown']) addEventListener(type, keepStep, true);
addEventListener('beforeunload', e => { if (G.state === 'play' || G.state === 'pause') { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pause(true); });

// ---- Screens ----
// 'menu' is the title screen and 'title' the briefing of the mission that was picked there; G.state is 'title' behind both.
const NAMES = ['', 'The Ironwood', 'The Meridian', 'The Buried Temple', 'Pale Anchor'];
function show(id) {
  for (const s of ['menu', 'title', 'pause', 'end']) $(s).hidden = s !== id;
  side(null); sure(false);
  Sound.title(id === 'menu' || id === 'title');                 // the title screen and the briefings have the game's own tune
  if (id === 'pause') { $('setSlot').append($('settings')); $('debugSlot').append($('debug')); }     // the one set of sliders, and the one debug block, sit on whichever screen is up
  if (id === 'menu') { campaign(); $(Save.started ? 'continue' : 'newgame').focus({ preventScroll: true }); }
}
// The card beside the title screen's menu: 'Keys', 'Set' or none.
function side(which) {
  for (const k of ['Keys', 'Set', 'Debug']) { $('panel' + k).hidden = k !== which; $('open' + k).setAttribute('aria-expanded', k === which); }
  if (which === 'Set') $('setSlotMenu').append($('settings'));
  if (which === 'Debug') $('debugSlotMenu').append($('debug'));
}
// ---- The campaign (save.js keeps it) ----
// A mission is open once the one before it is finished. The title screen shows which are, the best rating and time of each, and a
// Continue button that leads to the mission last played, or to the next one after a win. The missions are whatever buttons the
// title screen has (index.html), so a new level needs only its button there and its mission file.
const missionName = n => MISSIONS[n] && MISSIONS[n].name || NAMES[n] || 'Level ' + n;
const levelButtons = () => [...document.querySelectorAll('.mission[data-level]')];
const lastLevel = () => Math.max(1, ...levelButtons().map(b => +b.dataset.level));
const bestWords = r => !r ? '' : r.rating || r.time ? 'Best' + (r.rating ? ' rating ' + r.rating : '') + (r.rating && r.time ? ', ' : ' ') + (r.time ? 'time ' + clock(r.time) : '') : 'Completed';
// What is saved, drawn onto the title screen and the debug block.
function campaign() {
  const all = levelButtons(), last = lastLevel();
  let won = 0;
  for (const b of all) {
    const n = +b.dataset.level, r = Save.record(n), open = Save.open(n), small = b.querySelector('small');
    if (r) won++;
    b.disabled = !open; b.classList.toggle('locked', !open);
    if (small) { if (b.dataset.words === undefined) b.dataset.words = small.textContent; small.textContent = open ? b.dataset.words : `Locked. Finish ${missionName(n - 1)} first.`; }
    let best = b.querySelector('.best');
    if (!best) { best = document.createElement('span'); best.className = 'best'; b.append(best); }
    best.replaceChildren();
    if (r && r.rating) { const big = document.createElement('b'); big.textContent = r.rating; best.append('Best ', big, r.time ? ' ' + clock(r.time) : ''); }
    else if (r) best.append(r.time ? 'Best ' + clock(r.time) : 'Done');
  }
  $('missionsLabel').textContent = won ? `Missions: ${won} of ${all.length} complete` : 'Missions';
  const to = Save.next(last);
  $('continue').hidden = !Save.started; $('continueTo').textContent = `Mission ${to}: ${missionName(to)}`;
  $('newgame').classList.toggle('quiet', Save.started);
  for (const [id, on, words] of [['dbgGod', !!G.invuln, 'Invulnerable'], ['dbgOpen', Save.debug.open, 'All missions open']]) { $(id).textContent = words + ': ' + (on ? 'on' : 'off'); $(id).classList.toggle('on', on); $(id).setAttribute('aria-pressed', on); }
  for (const b of $('dbgGo').children) b.classList.toggle('on', +b.dataset.go === G.levelNo);
  $('dbgTag').hidden = !G.invuln;
  const r = Save.record(G.levelNo);
  $('briefBest').hidden = !r; $('briefBest').textContent = bestWords(r);
}
// ---- Debug: any mission at once, and no damage ----
// Both switches are kept with the campaign, so they hold across the page loading again for a level of another height.
function setGod(on) {
  G.invuln = !!on; if (on) G.debugRun = true;
  Save.setDebug('god', on); campaign();
  if (G.state === 'play') say('', 'Invulnerable: ' + (on ? 'on' : 'off'), 2);
}
function jump(n) { Sound.start(); Sound.ui(); setLevel(n, Save.kit(n)); }
// A button that asks for a second press within five seconds before it acts.
function twice(b, act) {
  const words = b.textContent; let t = 0;
  const back = () => { clearTimeout(t); t = 0; b.textContent = words; b.classList.remove('warn'); b.classList.add('quiet'); };
  b.onclick = () => { if (t) { back(); act(); } else { b.textContent = 'Press again to confirm'; b.classList.add('warn'); b.classList.remove('quiet'); t = setTimeout(back, 5000); } };
}
function briefing() {
  const last = Math.max(1, ...Object.keys(MISSIONS).map(Number));
  $('briefNo').textContent = `Mission ${G.levelNo} of ${last}`;
  $('briefName').textContent = missionName(G.levelNo);
  campaign();
}
// A mission picked on the title screen: its briefing comes up, over its own map.
function choose(n) {
  Sound.start(); Sound.ui();
  if (n !== G.levelNo) setLevel(n, Save.kit(n)); else { briefing(); show('title'); }       // with what was carried out of the mission before, if that was ever finished
}
// Back to the title screen from a game: the mission is dropped, and the forest of level one turns behind the menu again.
function toTitle() { setLevel(1, null, true); }
// Leaving a mission from the pause screen takes a second press, since nothing of it is kept.
let sureT = 0;
function sure(on) {
  clearTimeout(sureT); sureT = on ? setTimeout(() => sure(false), 5000) : 0;
  $('quit').textContent = on ? 'Press again to leave' : 'Return to title';
  $('quit').classList.toggle('quiet', !on); $('quit').classList.toggle('warn', on);
}
function begin() {
  if (!G.ready) return;
  wantStep = true; keepStep();
  Sound.start();
  if (!G.time) G.debugRun = !!G.invuln;
  Save.visit(G.levelNo);                                       // Continue comes back to this mission
  G.state = 'play'; show(null); lock();
  tell({ paused: false });
  Sound.music(true, 0);
  if (G.phase === 'intro' && !G.msg && G.mission) say(...G.mission.intro, 6);
  else if (G.phase === 'intro' && !G.msg) say('Ironwood', 'Open the cargo door when you are ready.', 5);
  if (!G.time) readLog();
}
// The crashed ship tells the marshal what the mission was and what it is now. Asked for again at the screen by the door.
function readLog() { if (!G.mission) Story.play('crash'); }
function pause(on) {
  if (on && G.state === 'play') { G.state = 'pause'; show('pause'); Story.pause(); tell({ paused: true }); Sound.music(false); Sound.beam(-1); if (locked) document.exitPointerLock(); }
  else if (!on && G.state === 'pause') { G.state = 'play'; show(null); Story.resume(); tell({ paused: false }); Sound.music(true, G.level || 0); lock(); }
}
function finish(won) {
  if (G.state !== 'play') return;
  G.state = won ? 'won' : 'lost';
  if (!won) G.downs++;
  Story.stop();
  Sound.music(false); Sound.beam(-1); won ? Sound.win() : Sound.lose();
  const burned = G.nest.filter(n => !n.alive).length;
  // The rating: quick, unhurt, thorough. Nine points to be had.
  const found = G.secrets.filter(Boolean).length, mins = G.time / 60, quiet = G.alarm.state !== 'spent';
  const points = (mins < 15 ? 2 : mins < 25 ? 1 : 0) + (G.downs === 0 ? 2 : G.downs <= 2 ? 1 : 0) + found + (burned === NEST_N ? 1 : 0) + (quiet ? 1 : 0), rating = points >= 8 ? 'S' : points >= 6 ? 'A' : points >= 4 ? 'B' : 'C';
  $('endTitle').textContent = won ? 'Level one complete: rating ' + rating : 'You are down';
  $('endText').textContent = won ? `The rescue ship has you. Time ${clock(G.time)}. Kills ${G.kills}. Damage taken: ${Math.round(G.took)}. Secrets found: ${found} of ${SECRETS.length}. Nests destroyed: ${burned} of ${NEST_N}. The alarm ${quiet ? 'never got through' : 'got through'}. The siege mech ${G.mechDead ? 'destroyed' : 'left standing'}.`
    : `You got as far as ${G.check ? G.check[2] : 'the ship'}. Kills ${G.kills}. Time ${clock(G.time)}. The mission starts again from the beginning.`;
  if (G.mission) [$('endTitle').textContent, $('endText').textContent] = G.mission.ending(won, clock);
  { let pics = $('endPics'); if (!pics) { pics = document.createElement('div'); pics.id = 'endPics'; pics.style.cssText = 'display:flex;gap:18px;justify-content:center;flex-wrap:wrap;margin:12px 0'; $('endText').after(pics); } pics.replaceChildren(...(won && G.mission && G.mission.pictures ? G.mission.pictures() : [])); }      // a mission may show pictures under its closing words
  const more = !!(MISSIONS[G.levelNo + 1] && !MISSIONS[G.levelNo + 1].draft);
  $('next').hidden = !(won && more);
  // The campaign remembers a win: the next mission opens, and the rating and the time stand if they are the best yet. The rating is
  // read from the end screen's title ("... rating A"), which every mission writes the same way.
  $('endBest').hidden = !won;
  if (won) {
    const P = G.player, rated = /rating ([SABC])\b/.exec($('endTitle').textContent), n = G.levelNo;
    const news = Save.win(n, { rating: rated && rated[1], time: G.time, clean: !G.debugRun, kit: packed(), more });
    const r = Save.record(n), lines = [];
    if (G.debugRun) lines.push('Debug run: no rating or time saved');
    else if (!news.first) {
      if (news.rating) lines.push('New best rating' + (news.was.rating ? ', was ' + news.was.rating : ''));
      if (news.time) lines.push('New best time' + (news.was.time ? ', was ' + clock(news.was.time) : ''));
      if (!lines.length) lines.push(bestWords(r));
    }
    if (news.first) lines.push(more ? `Mission ${n + 1} unlocked: ${missionName(n + 1)}` : 'Campaign complete');
    $('endBest').textContent = lines.join('. ') + '.';
  }
  // Going down ends the mission: there is no coming back at a checkpoint, only the mission from its start, on a fresh map.
  $('retry').hidden = true;
  $('again').textContent = won ? 'Start over' : 'Restart the mission'; $('again').classList.toggle('quiet', won);
  setTimeout(() => { show('end'); if (locked) document.exitPointerLock(); }, won ? 2500 : 1800);
}
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
// A new game on a fresh map.
function restart() {
  if (worker) G.epoch = (G.epoch || 0) + 1;                 // the map is built afresh: what the old one still reports is not about this one
  tell({ level: G.epoch, paused: false });
  G.enemies.length = G.shots.length = G.pickups.length = live.length = 0; G.cmds.length = 0; G.dirs.length = 0; Fx.clear(); Marks.clear();
  G.player = newPlayer(); G.msg = null; G.shake = 0; G.marks.length = 0; G.tips.length = 0;
  G.zapAt = G.beamAt = 0;
  G.kills = 0; G.time = 0; G.phase = 'intro'; G.intro = true; G.seen.clear();
  newJourney();
  G.state = 'play'; show(null); lock(); Sound.start(); Sound.music(true, 0);
  readLog();
}
// Up again at the last checkpoint. The map stays as it was left; enemies that were chasing go back to where they live.
function revive() {
  const P = G.player, c = G.check || [LEVEL.start[0], LEVEL.start[2], 'the ship'], had = { alt: P.alt, nades: P.nades, belt: P.belt, special: P.special };
  G.player = Object.assign(newPlayer(), { x: c[0], z: c[1], alt: had.alt, nades: Math.max(2, had.nades), belt: had.belt, special: had.special });
  G.player.y = c === G.check ? World.floorAt(c[0], c[1], c[3] || 40 + lift1(), 9) : LEVEL.start[1];
  G.shots.length = 0; G.dirs.length = 0; G.msg = null; G.shake = 0;
  for (let k = G.enemies.length - 1; k >= 0; k--) {
    const e = G.enemies[k];
    if (G.rescue && e === G.rescue.mech && !e.dead) continue;       // the siege mech stays where it is, with the damage it has taken: the ship is still waiting on it
    if (!e.post || e.born2) { G.enemies.splice(k, 1); continue; }
    if (e.idle) continue;
    e.idle = true; e.hear = null; e.wakeIn = undefined; e.x = e.post.x; e.z = e.post.z; e.y = World.floorAt(e.x, e.z, e.post.from || MAPH - 4, e.tall) + (e.T.fly ? 14 : 0); e.hp = e.top; e.shield = e.topShield; e.stun = 0; e.burn = 0;
  }
  G.state = 'play'; show(null); lock(); tell({ paused: false }); Sound.music(true, 0);
  say('', 'Back at ' + c[2], 3);
  // Down during the rescue: a ship already on the pad stays there. One still on its way is set back a little, and the waves start over.
  if (G.rescue) { const R = G.rescue; R.next = 6; if (!R.landed) { R.t = Math.max(0, Math.min(R.t, RESCUE.eta - RESCUE.down - 5) - 20); R.wave = Math.max(0, R.wave - 2); R.told = false; G.ship.shown = false; } }
}
// Another level: its lists and places take the place of the ones in use, and its map is built in a new worker.
// The game goes back to the title screen, with that level's words on it. carry: what the player brings along from the level before.
function setLevel(n, carry, menu) {
  const M = MISSIONS[n] || null, from = M || ONE;
  // A level whose map is another height than the one the page was set up for: load the page again, and arrive there (see index.html).
  if (!!(M && M.tall) !== (typeof TALL !== 'undefined' && !!TALL)) {
    try { window.name = 'ironwood:' + JSON.stringify({ level: M ? n : 1, carry: carry || null, menu: !!menu, save: Save.stored ? null : Save.carry(), set: { vol: Sound.volume, mus: Sound.musicVolume, sens: G.sens, hard: G.hard, res: G.res || 1, fine: Render.fine, detail: Render.detail, looks: Looks.kept() } }); } catch (e) {}
    try { history.replaceState(null, '', M && M.tall ? '#level' + n : location.pathname + location.search); } catch (e) {}
    $('go').disabled = true; $('go').textContent = 'Loading';
    G.state = 'title';                                        // so that the page does not ask whether to leave
    location.reload();
    return;
  }
  if (M && M.tall) try { history.replaceState(null, '', '#level' + n); } catch (e) {}
  if (G.mission && G.mission.leave) G.mission.leave();
  G.mission = M; G.levelNo = M ? n : 1; G.carry = carry || null;
  for (const k in LISTS) LISTS[k].splice(0, LISTS[k].length, ...(from[k] || []));
  for (const k in LEVEL) if (!(k in ONE.PLACES)) delete LEVEL[k];
  Object.assign(LEVEL, ONE.PLACES, M ? M.PLACES : null);
  if (M && M.enter) M.enter();
  Render.space = M && M.space || 0;
  Sound.scene(M && M.sound || 'forest');                       // how the level sounds, and its music (see audio.js)
  if (worker) { worker.terminate(); worker = null; }
  G.ready = false; G.epoch = 0; G.marksNow = null; fresh = false; changed.clear();
  if (World.vox) World.vox.fill(0);
  G.enemies.length = G.shots.length = G.pickups.length = live.length = 0; G.cmds.length = 0; G.dirs.length = 0; Fx.clear(); Marks.clear();
  G.player = newPlayer(); G.msg = null; G.shake = 0; G.marks.length = 0; G.tips.length = 0; G.zapAt = G.beamAt = 0;
  G.kills = 0; G.time = 0; G.phase = 'intro'; G.intro = true; G.seen.clear();
  newJourney();
  Sound.music(false);
  document.querySelector('#title .lead').textContent = M ? M.lead : ONE.lead;
  for (const b of document.querySelectorAll('[data-level]')) b.classList.toggle('on', +b.dataset.level === G.levelNo);
  $('go').disabled = true; $('go').textContent = M ? M.loading : 'Loading the forest';
  briefing();
  G.state = 'title'; show(menu ? 'menu' : 'title'); if (locked) document.exitPointerLock();
  connect();
}
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => choose(+b.dataset.level);
$('newgame').onclick = () => choose(1);
$('continue').onclick = () => choose(Save.next(lastLevel()));
$('openDebug').onclick = () => side($('panelDebug').hidden ? 'Debug' : null);
for (const b of levelButtons()) { const go = document.createElement('button'); go.type = 'button'; go.className = 'quiet'; go.dataset.go = b.dataset.level; go.textContent = b.querySelector('.no').textContent; go.setAttribute('aria-label', 'Go to mission ' + +b.dataset.level); go.onclick = () => jump(+b.dataset.level); $('dbgGo').append(go); }
$('dbgGod').onclick = () => setGod(!G.invuln);
$('dbgOpen').onclick = () => { Save.setDebug('open', !Save.debug.open); campaign(); };
twice($('dbgReset'), () => { Save.reset(); campaign(); });
addEventListener('keydown', e => { if (e.code === 'F2' && !Keys.listening) { e.preventDefault(); setGod(!G.invuln); } });
G.invuln = Save.debug.god;
$('back').onclick = () => show('menu');
$('openKeys').onclick = () => side($('panelKeys').hidden ? 'Keys' : null);
$('openSet').onclick = () => side($('panelSet').hidden ? 'Set' : null);
for (const b of document.querySelectorAll('.closeside')) b.onclick = () => side(null);
$('quit').onclick = () => { if (sureT) toTitle(); else sure(true); };
$('endQuit').onclick = toTitle;
// On the title screen the arrow keys walk the menu, and Esc steps back: from a briefing to the menu, from an open card to none.
addEventListener('keydown', e => {
  if (G.state !== 'title' || Keys.listening) return;
  if (e.code === 'Escape') { if (!$('title').hidden) show('menu'); else side(null); }
  if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && !$('menu').hidden) {
    const items = [...document.querySelectorAll('#menu .mast button')].filter(b => !b.disabled && !b.hidden), at = items.indexOf(document.activeElement);
    items[(at + (e.code === 'ArrowDown' ? 1 : items.length - 1) + (at < 0 && e.code === 'ArrowUp' ? 1 : 0)) % items.length].focus();
    e.preventDefault();
  }
});
$('next').onclick = () => { setLevel(G.levelNo + 1, packed()); };
$('go').onclick = begin;
$('resume').onclick = () => pause(false);
$('retry').onclick = revive;
$('again').onclick = restart;
$('restart').onclick = restart;
// Sound, mouse speed and difficulty are remembered on this device, where the browser allows it.
const keep = () => { try { localStorage.setItem('ironwood', JSON.stringify({ vol: Sound.volume, mus: Sound.musicVolume, sens: G.sens, hard: G.hard, res: G.res || 1, voice: Story.voice, fine: Render.fine, detail: Render.detail, looks: Looks.kept() })); } catch { /* not allowed here */ } };
function setVoice(on) { Story.voice = on; $('voice').textContent = 'Spoken read-outs: ' + (on ? 'on' : 'off'); $('voice').setAttribute('aria-pressed', on); }
function setFine(on) { Render.fine = Lights.on = on; $('fine').textContent = 'Room light and glow: ' + (on ? 'on' : 'off'); $('fine').setAttribute('aria-pressed', on); }
$('fine').onclick = () => { setFine(!Render.fine); keep(); };
function setDetail(on) { Render.detail = on; $('detail').textContent = 'Surface detail: ' + (!on ? 'off' : Render.sick ? 'could not load' : 'on'); $('detail').setAttribute('aria-pressed', on); }
$('detail').onclick = () => { if (Render.detail && Render.sick) { Render.again(); setDetail(true); } else setDetail(!Render.detail); keep(); };      // pressed when it could not load: tries again
Render.told = () => setDetail(Render.detail); setDetail(Render.detail);
Looks.draw($('looks'), keep);
$('voice').onclick = () => { setVoice(!Story.voice); keep(); };
function setHard(h) { G.hard = h; for (const b of document.querySelectorAll('[data-hard]')) b.classList.toggle('on', +b.dataset.hard === h); }
try { const o = JSON.parse(localStorage.getItem('ironwood') || '{}'); if (o.vol >= 0) { Sound.volume = o.vol; $('vol').value = o.vol * 100; } if (o.mus >= 0) { Sound.musicVolume = o.mus; $('mus').value = o.mus * 100; } if (o.voice === false) setVoice(false); if (o.fine === false) setFine(false); if (o.detail === false) setDetail(false); Looks.set(o.looks); if (o.sens) { G.sens = o.sens; $('sens').value = o.sens * 100; } if (o.hard) G.hard = o.hard; if (o.res) { G.res = o.res; $('res').value = o.res * 100; } } catch { /* not allowed here */ }
setHard(G.hard);
for (const b of document.querySelectorAll('[data-hard]')) b.onclick = () => { setHard(+b.dataset.hard); keep(); };
$('vol').oninput = e => { Sound.volume = e.target.value / 100; keep(); };
$('mus').oninput = e => { Sound.musicVolume = e.target.value / 100; keep(); };
// Browsers allow sound only after a click or a key: the first one of either starts it, so the title screen has its music.
for (const on of ['pointerdown', 'keydown']) addEventListener(on, () => Sound.start(), { once: true, capture: true });
$('res').oninput = e => { G.res = e.target.value / 100; keep(); };
$('sens').oninput = e => { G.sens = e.target.value / 100; keep(); };
function say(big, small, secs = 4) { G.msg = { big, small, t: 0, dur: secs }; }
G.say = say;

// ---- The camera ----
const cam = { drop: 0, wasY: 0, eye: [128, 40, 60], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], focal: 1.45, skip: .3, back: 13 };
G.cam = cam;
function camera(dt) {
  const P = G.player, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), sp = Math.sin(P.pitch), cp = Math.cos(P.pitch);
  cam.f = [cp * sy, sp, cp * cy]; cam.r = [-cy, 0, sy]; cam.u = [-sp * sy, cp, -sp * cy];
  // A ledge lifts the marshal by up to three cubes at once, and a stair drops them by one. The camera follows a moment later instead of jumping too.
  const up1 = P.y - cam.wasY - Math.max(0, P.vy) * dt;
  cam.drop = Render.look.steady && dt ? (cam.drop + (Math.abs(up1) > .5 && up1 > -2 && up1 < 3.6 && (P.ground || P.wet > .3) ? up1 : 0)) * Math.exp(-dt * 13) : 0;
  cam.drop = Math.min(5, Math.max(-2, cam.drop)); cam.wasY = P.y;
  const head = [P.x, P.y - cam.drop + mix(STANDS, CROUCHES, P.low || 0) * .9, P.z], side = 3.7, up = 1.9, back = 14.5;
  const hs = World.ray(head, cam.r, side + 1), s = hs ? Math.max(0, hs.t - 1) : side, hu = World.ray(head, [0, 1, 0], up + 1), h = hu ? Math.max(0, hu.t - 1) : up;
  const pivot = [head[0] + cam.r[0] * s, head[1] + h, head[2] + cam.r[2] * s], away = [-cam.f[0], -cam.f[1], -cam.f[2]];
  const hb = World.ray(pivot, away, back + 1.2), d = hb ? Math.max(.6, hb.t - 1.2) : back;
  cam.back = d < cam.back ? d : mix(cam.back, d, Math.min(1, dt * 5));
  const q = G.shake * .9, j = () => (Math.random() - .5) * q;
  cam.eye = [pivot[0] + away[0] * cam.back + j(), pivot[1] + away[1] * cam.back + j(), pivot[2] + away[2] * cam.back + j()];
  cam.focal = mix(cam.focal, P.sprint ? 1.32 : 1.45, Math.min(1, dt * 8));
  cam.head = head;
}
// Before the game starts the camera circles the ship.
function orbit(t) {
  const [ox, oy, oz, far, high] = G.mission && G.mission.orbit || [128, 14, 160, 92, 44];      // what it looks at, from how far and how high
  const a = t * .07 + 2.2, eye = [ox + Math.cos(a) * far, high, oz - 10 + Math.sin(a) * far], f = unit([ox - eye[0], oy - eye[1], oz - eye[2]]);
  const r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  cam.eye = eye; cam.f = f; cam.r = [r[0], 0, r[2]]; cam.u = u; cam.focal = 1.5;
}
// Once the player is aboard, the camera stays on the ground and watches the ship go.
function watchShip(dt) {
  const S = G.ship, R = G.rescue, to = [S.x, S.y + 6, S.z];
  const f = unit([to[0] - R.eye[0], to[1] - R.eye[1], to[2] - R.eye[2]]), r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  cam.eye = R.eye; cam.f = f; cam.r = [r[0], 0, r[2]]; cam.u = u; cam.focal = mix(cam.focal, 1.7, Math.min(1, dt * 3)); cam.head = to;
}
// What the middle of the screen points at: the place, and the enemy if there is one.
function aimAt() {
  const P = G.player, f = cam.f, e0 = cam.eye, lead = (cam.head[0] - e0[0]) * f[0] + (cam.head[1] - e0[1]) * f[1] + (cam.head[2] - e0[2]) * f[2] + 1.5;
  const o = [e0[0] + f[0] * lead, e0[1] + f[1] * lead, e0[2] + f[2] * lead], hit = World.ray(o, f, 420);
  let t = hit ? hit.t : 420, who = null;
  for (const e of G.enemies) { const tb = World.hitBox(o, f, e, .25); if (tb >= 0 && tb < t) { t = tb; who = e; } }
  return { p: [o[0] + f[0] * t, o[1] + f[1] * t, o[2] + f[2] * t], who, far: t + lead, m: !who && hit ? hit.m : 0 };
}
const pose = { }, posed = () => Object.assign(pose, G.player, { yaw: G.player.face, y: G.player.y - cam.drop });
const muzzle = () => Models.point('hero', posed(), 2, [1.5, 0, 16]);

// ---- The gun ----
const HOT_ROUNDS = .75, HOT_TRACE = [1, .42, .12], LIGHTS = new Set([3, 5, 7, 9, 17, 24, 29, 32, 34, 35]);      // what a round from a hot gun sets alight: wood, gunpowder, plants, oil, TNT, plastic, leaves, a nest's comb and husk
const ablaze = e => { e.burn = Math.max(e.burn || 0, e.oiled > 0 ? 5 : 0); };      // only a monster covered in oil catches from a round
const TRACE = [1, .8, .45], PIERCE_KEEPS = .6;             // what a bullet has left after going through thin cover
function fire() {
  const P = G.player, m = muzzle(), a = G.aim, gun = mainGun(), cut = gun === MAIN.cutter, up = G.has.heavy ? 1 : 0, hurt = gun.hurt[up], cubes = gun.cubes[up], hotGun = !cut && P.heat > HOT_ROUNDS;
  let d = unit([a.p[0] - m[0], a.p[1] - m[1], a.p[2] - m[2]]);
  if (d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2] < .5) d = cam.f;
  const wide = (.016 + P.heat * .02 + (P.swing > .3 ? .007 : 0) + (P.ground ? 0 : .015)) * (P.crouch ? .55 : 1) * gun.wide, sx = (rand() + rand() - 1) * wide, sy = (rand() + rand() - 1) * wide;
  d = unit([d[0] + cam.r[0] * sx + cam.u[0] * sy, d[1] + cam.r[1] * sx + cam.u[1] * sy, d[2] + cam.r[2] * sx + cam.u[2] * sy]);
  const hit = World.ray(m, d, 420);
  let t = hit ? hit.t : 420, who = null;
  for (const e of G.enemies) { const tb = World.hitBox(m, d, e, .12); if (tb >= 0 && tb < t) { t = tb; who = e; } }
  let end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
  // Thin soft cover does not stop a bullet: through up to three cubes of wood, earth, ice, bone or glass it goes on, weaker.
  const thru = !who && hit && World.SOFT.has(hit.m) ? World.through(m, d, hit.t) : -1;      // where it comes out again, along the line
  if (who) {
    const shielded = who.shield > 0, r = Enemies.damage(who, hurt, d, end, cut ? sears(who) : undefined);
    G.hitMark = r === 3 ? .35 : .14; G.hitKind = r;
    if (hotGun) ablaze(who);
    if (!shielded && who.T.gore !== 6 && Math.random() < .3) Marks.splash(end, 1, who.T.gore === 28 ? Marks.BLOOD : Marks.OIL, 1.2, d, 12);
    Fx.burst(end, shielded ? 5 : 4, shielded ? { c: [.3, .6, 1], speed: 14, life: .25, size: .18 } : { c: who.T.col, c2: who.T.gore === 28 ? [.6, .1, .3] : [1, .8, .3], speed: 16, dir: [-d[0], .3, -d[2]], life: .4, size: .22, glow: who.T.gore === 28 ? 0 : 1 });
    if (G.time - (G.lastHitSound || 0) > .07) { G.lastHitSound = G.time; Sound.hit(shielded ? 'shield' : who.T.gore === 28 ? 'flesh' : 'metal', 0); }
    if (!shielded && who.T.gore === 28 && Math.random() < .35) G.cmds.push({ k: 'gibs', x: end[0], y: end[1], z: end[2], n: 1, t: 28, v: [d[0] * .2, .1, d[2] * .2], wide: .15, size: .5 });
  } else if (hit) {
    if (cut) plasma(hit, d, cubes, thru > 0 ? Math.ceil(thru - hit.t) : 0);
    else G.cmds.push({ k: 'shoot', c: hit.c, d, n: hit.n, power: cubes, deep: thru > 0 ? Math.ceil(thru - hit.t) : 0 });
    if (!cut && (hotGun ? LIGHTS.has(hit.m) : hit.m === 35 && P.heat > .6)) { G.cmds.push({ k: 'burn', c: hit.c, n: hit.n }); if (hotGun) tipOnce('hotgun', 'Burning rounds', 'Above three quarters heat the gun\'s rounds set fire to whatever burns: wood, plants, oil, gunpowder.'); }
    if (G.atGenerator(hit.c)) { hitGenerator(hurt); G.hitMark = .14; G.hitKind = 1; }
    { const n = G.atPylon(hit.c); if (n >= 0) { hitPylon(n, gun.pylon[up]); G.hitMark = .14; G.hitKind = 1; tipOnce('pylon', 'Shield pylon', 'Bullets barely mark the core. A blast, the kinetic pulse or electricity does far more. Or bring down what it stands on.'); } }
    const c = MATS[hit.m].rgb, out = [hit.n[0] * .8 - d[0] * .3, hit.n[1] * .8 - d[1] * .3 + .3, hit.n[2] * .8 - d[2] * .3], hard = hit.m === 23 || hit.m === 25 || hit.m === 30 || hit.m === 26;
    Fx.burst(end, hard ? 5 : 3, hard ? { c: [1, .85, .4], speed: 26, dir: out, life: .3, size: .14 } : { c, speed: 13, dir: out, life: .45, size: .24, glow: 0 });
    if (G.time - (G.lastHitSound || 0) > .09) { G.lastHitSound = G.time; Sound.hit(SOUNDS[hit.m] || 'dirt', t); }
    // Metal turns a bullet that strikes it at a slant: the ricochet can still hit something.
    const into = -(d[0] * hit.n[0] + d[1] * hit.n[1] + d[2] * hit.n[2]);
    if (!cut && hard && into < .75 && Math.random() < .7) {
      const r = unit([d[0] + 2 * into * hit.n[0] + rand(-.08, .08), d[1] + 2 * into * hit.n[1] + rand(-.08, .08), d[2] + 2 * into * hit.n[2] + rand(-.08, .08)]), o = [end[0] + hit.n[0] * .3, end[1] + hit.n[1] * .3, end[2] + hit.n[2] * .3];
      const h2 = World.ray(o, r, 90);
      let t2 = h2 ? h2.t : 90, w2 = null;
      for (const e of G.enemies) { const tb = World.hitBox(o, r, e, .12); if (tb >= 0 && tb < t2) { t2 = tb; w2 = e; } }
      const e2 = [o[0] + r[0] * t2, o[1] + r[1] * t2, o[2] + r[2] * t2];
      if (w2) { G.hitKind = Enemies.damage(w2, 6, r, e2); G.hitMark = .14; }
      else if (h2) G.cmds.push({ k: 'shoot', c: h2.c, d: r, n: h2.n, power: .6 });
      Fx.tracer(o, e2, [1, .6, .3], .07, .08);
    }
  }
  if (thru > 0) {
    const o2 = [m[0] + d[0] * thru, m[1] + d[1] * thru, m[2] + d[2] * thru], h2 = World.ray(o2, d, 420 - thru);
    let t2 = h2 ? thru + h2.t : 420, w2 = null;
    for (const e of G.enemies) { const tb = World.hitBox(m, d, e, .12); if (tb >= t && tb < t2) { t2 = tb; w2 = e; } }
    end = [m[0] + d[0] * t2, m[1] + d[1] * t2, m[2] + d[2] * t2];
    if (w2) {
      const r = Enemies.damage(w2, hurt * PIERCE_KEEPS, d, end, cut ? sears(w2) : undefined);
      G.hitMark = r === 3 ? .35 : .14; G.hitKind = r;
      if (hotGun) ablaze(w2);
      Fx.burst(end, 4, { c: w2.T.col, c2: [1, .8, .3], speed: 16, dir: [-d[0], .3, -d[2]], life: .4, size: .22 });
    } else if (h2) {
      if (cut) plasma(h2, d, cubes * PIERCE_KEEPS); else G.cmds.push({ k: 'shoot', c: h2.c, d, n: h2.n, power: cubes * PIERCE_KEEPS });
      if (hotGun && LIGHTS.has(h2.m)) G.cmds.push({ k: 'burn', c: h2.c, n: h2.n });
      Fx.burst(end, 2, { c: MATS[h2.m].rgb, speed: 11, dir: [h2.n[0], h2.n[1] + .3, h2.n[2]], life: .4, size: .22, glow: 0 });
    }
  }
  if (cut) {                                                  // a beam, not a round: whiter as the gun heats up
    const k = P.heat, c = [.85 + k * .15, .5 + k * .35, 1];
    Fx.tracer([m[0] + d[0] * 2, m[1] + d[1] * 2, m[2] + d[2] * 2], end, c, .2 + k * .12, .09);
    Fx.cube(m, .5 + rand(.25), c, 2.2); Fx.light(m, 16, [1.4, .8, 2], .07); Fx.light(end, 22, [1.6, 1, 2.4], .12);
    if (!who && hit && Math.random() < .5) Marks.put(end, 1.6, Marks.BURN, .8);
    if (Math.random() < .5) Fx.burst(end, 2, { c: [.9, .7, 1], c2: [1, .8, .4], speed: 16, life: .35, size: .2 });
    Sound.cutter(G.has.heavy);
  } else {
    Fx.tracer([m[0] + d[0] * 2, m[1] + d[1] * 2, m[2] + d[2] * 2], end, hotGun ? HOT_TRACE : TRACE, hotGun ? .14 : .1, .06);
    Fx.cube(m, .55 + rand(.3), [1, .9, .6], 2);
    Fx.light(m, 16, [1.6, 1.2, .6], .06);
    Sound.shot(G.has.heavy);
  }
  Enemies.noise(P.x, P.z, 60);
  const steady = (P.crouch ? .5 : 1) * (cut ? .4 : 1);       // a beam hardly kicks
  P.kick = 1; P.pitch += (.004 + rand(.004)) * steady; P.yaw += rand(-.003, .003) * steady; G.shake = Math.max(G.shake, .1);
}
// What the plasma cutter does to the cube it strikes. Sand burns away and the sand round the hole fuses to glass. Glass melts, a
// little wider, and sand behind it glazes over in its turn. Anything else is cut as a strong bullet cuts it, and catches if it can burn.
function plasma(hit, d, power, deep = 0) {
  const sand = hit.m === 4 || hit.m === 22;
  if (sand) G.cmds.push({ k: 'plasma', c: hit.c });
  else if (hit.m === 19) G.cmds.push({ k: 'plasma', c: hit.c, r: 1 });
  else G.cmds.push({ k: 'shoot', c: hit.c, d, n: hit.n, power, deep });
  if (LIGHTS.has(hit.m)) G.cmds.push({ k: 'burn', c: hit.c, n: hit.n });      // not ice: that stays for the burner, as with the MG-7's burning rounds
}
// Plasma counts as fire to whatever fire hurts most, and as plain harm to the rest: a main gun must not be useless against what lives in
// the fire. A coat of frost takes it as it takes bullets.
const sears = e => Enemies.WEAK[e.type] === 'fire' && !(e.coat > 0) ? 'fire' : undefined;
// The gun taken from a raider. Each throws a material of the engine, as theirs did.
function fireAlt() {
  const P = G.player, A = P.alt, m = muzzle(), a = G.aim;
  let d = unit([a.p[0] - m[0], a.p[1] - m[1], a.p[2] - m[2]]);
  if (d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2] < .5) d = cam.f;
  A.ammo--; P.kick = .6;
  if (A.kind === 'burner') {
    const reach = Math.min(36, Math.hypot(a.p[0] - m[0], a.p[1] - m[1], a.p[2] - m[2]));
    // Pressed up against something, the flame starts at the muzzle itself: there is no room in front of it.
    const solid = q => World.FEEL[World.mat(Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2]))] > 0, ahead = [m[0] + d[0] * 1.5, m[1] + d[1] * 1.5, m[2] + d[2] * 1.5];
    const from = !solid(ahead) ? ahead : !solid(m) ? m : [P.x, P.y + P.tall * .75, P.z], far = Math.max(3, reach);
    G.cmds.push({ k: 'spray', from, to: [from[0] + d[0] * far, from[1] + d[1] * far, from[2] + d[2] * far], t: 16, n: 4, arc: 0, seed: G.tick + A.ammo });
    Enemies.scorch(m, d, 38, 7);
    Fx.burst(m, 2, { c: [1, .6, .15], c2: [1, .85, .3], speed: 42, dir: d, wide: .18, life: .45, size: .4, g: 8 });
    Fx.glow(m, 14, [2, 1, .3]);
    if (Math.random() < .2) Sound.whoosh(0);
  } else if (A.kind === 'freezer') {
    G.shots.push({ kind: 'ice', foe: false, x: m[0], y: m[1], z: m[2], vx: d[0] * 95, vy: d[1] * 95, vz: d[2] * 95, g: 8, life: 3, r: .6 });
    Sound.zap(0);
  } else if (A.kind === 'arc') {
    const hit = World.ray(m, d, 110);
    let t = hit ? hit.t : 110, who = null;
    for (const e of G.enemies) { const tb = World.hitBox(m, d, e, .5); if (tb >= 0 && tb < t) { t = tb; who = e; } }
    const end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t], mid = [(m[0] + end[0]) / 2 + rand(-1, 1), (m[1] + end[1]) / 2 + rand(-1, 1), (m[2] + end[2]) / 2 + rand(-1, 1)];
    arc(m, mid, [1, .95, .5], .2); arc(mid, end, [1, .95, .5], .2);
    if (who || hit) { if (shock(end, who, false)) { G.hitMark = .14; G.hitKind = 1; } }
    if (hit && !who && SPARKS.has(hit.m)) G.cmds.push({ k: 'burn', c: hit.c, n: hit.n });      // a spark sets fuel alight
    G.shake = Math.max(G.shake, .15);
  } else if (A.kind === 'melter') {
    G.shots.push({ kind: 'acid', foe: false, x: m[0], y: m[1] + .5, z: m[2], vx: d[0] * 80, vy: d[1] * 80 + 12, vz: d[2] * 80, g: 70, life: 4, r: .7 });
    Sound.thump(0);
  } else if (A.kind === 'bomber') {
    G.shots.push({ kind: 'bomb', foe: false, x: m[0], y: m[1] + 1, z: m[2], vx: cam.f[0] * 84, vy: cam.f[1] * 84 + 22, vz: cam.f[2] * 84, g: 115, life: 4, r: .6 });
    Sound.thump(0);
  } else {
    G.shots.push({ kind: 'slug', foe: false, x: m[0], y: m[1], z: m[2], vx: d[0] * 175, vy: d[1] * 175, vz: d[2] * 175, g: 8, life: 2.5, dmg: 34, r: .35 });
    Sound.thump(0); G.shake = Math.max(G.shake, .2);
  }
  if (A.ammo <= 0) { say('', ALTS[A.kind].name + ' is empty', 2); P.alt = null; P.gun = 0; }
}
// Which gun is in hand: 0 the machine gun, 1 the one picked up, -1 the other one.
function swap(to) {
  const P = G.player;
  if (!P.alt) { P.gun = 0; return; }
  const g = to < 0 ? 1 - P.gun : to;
  if (g !== P.gun) { P.gun = g; Sound.ui(); }
}
// The gun on the ground changes places with the one carried. A second gun is never taken by walking over it.
function take() {
  const P = G.player, p = G.offer;
  if (!p || P.dead || !P.alt || !G.pickups.includes(p)) return;
  const A = ALTS[p.kind], old = P.alt;
  P.alt = { kind: p.kind, ammo: p.ammo || A.ammo }; P.gun = 1;
  p.kind = old.kind; p.ammo = old.ammo; p.t = 0; G.offer = null;
  say('', A.name + ' in hand. The ' + ALTS[old.kind].name + ' stays here.', 3); Sound.pickup();
}
function vent() {
  const P = G.player;
  if (P.venting > 0 || P.heat < .12) return;
  P.venting = .45 + P.heat * .9; P.ventFrom = P.heat; P.ventFor = P.venting; Sound.vent();
}
// The right mouse button throws a grenade. G throws the special in hand; the mouse wheel, or H, puts the next one in hand.
const lacking = n => say('', GEAR[n].where + (n === 0 || n === 2 ? ' is' : ' are') + ' in a cargo container near the ship', 2);
function grenade(kind) {
  const P = G.player;
  if (!kind && !G.has.nades && !P.dead) { lacking(1); return; }
  if (P.dead || (kind ? P.belt[kind] : P.nades) < 1 || P.nadeWait > 0) return;
  if (kind) P.belt[kind]--; else P.nades--;
  P.nadeWait = .8;
  const m = muzzle(), f = cam.f;
  G.shots.push({ kind: kind ? 'belt' : 'grenade', what: kind, foe: false, x: m[0], y: m[1] + 1, z: m[2], vx: f[0] * 88 + P.vx * .5, vy: f[1] * 88 + 24, vz: f[2] * 88 + P.vz * .5, g: 115, life: 4, r: .5 });      // long enough for the highest throw to come down: it goes off where it lands, not in the air
  Sound.throwIt();
}
// The next kind of special that there is any of. If the one in hand has run out, G puts the next one in hand and does not throw it:
// nobody throws a frost charge who meant an oil grenade.
function switchSpecial(from, way = 1) {
  const P = G.player, k = KINDS.indexOf(P.special), next = [1, 2, 3].map(n => KINDS[(k + n * way + 4) % 4]).find(q => P.belt[q] > 0);
  if (P.dead) return;
  if (!G.has.belt) { lacking(2); return; }
  if (!next) { say('', P.belt[P.special] > 0 ? 'Only ' + BELT[P.special].many + ' on the belt' : 'The special belt is empty', 1.5); return; }
  P.special = next; P.specialAt = G.time; Sound.ui();
  if (from) say('', 'No ' + BELT[from].many + ' left: ' + BELT[next].name.toLowerCase() + ' in hand', 2);
}
function special() {
  const P = G.player;
  if (P.dead || P.nadeWait > 0) return;
  if (!G.has.belt) { lacking(2); return; }
  if (P.belt[P.special] > 0) grenade(P.special); else switchSpecial(P.special);
}
// One more of a kind on the belt. Returns false if it holds as many as it can.
function stow(kind, n = 1) {
  const P = G.player;
  if (!G.has.belt || P.belt[kind] >= BELT_MOST) return false;      // without the belt there is nowhere to hang it: it stays where it lies
  P.belt[kind] = Math.min(BELT_MOST, P.belt[kind] + n);
  if (P.belt[P.special] < 1) P.special = kind;
  tipOnce('belt', 'The special belt', Keys.short('special') + ' throws the special in hand, the mouse wheel switches between oil, acid, a shock coil and frost. Monsters drop a charge of what they use.');
  return true;
}
// The kinetic pulse is the marshal's blow at arm's length: a cone of force straight out from the chest. It throws back and hurts
// whatever stands in front, breaks wood and stone, and digs loose earth from the height of the feet upward, never under them.
// A hot gun adds to it: an overheated one sears what the pulse strikes, sets it alight, and is cool again.
const PULSE_EVERY = 1.1;
const PICK_REACH = 5.25;      // how near a gun, a medkit or a box on the ground is taken (sideways; 1.9 times as far up or down)
function melee() {
  const P = G.player;
  if (P.dead || P.melee > 0) return;
  const hot = P.venting > 0 && P.ventFrom >= 1 ? 1 : P.heat, sear = hot > .8, f = unit([Math.sin(P.yaw), 0, Math.cos(P.yaw)]);
  const d = unit([f[0], clamp(cam.f[1], -.1, .75), f[2]]);                 // straight out, or up at something overhead: never down
  P.melee = PULSE_EVERY; P.kick = 2.2; P.quiet = 0;
  const p = [P.x + f[0] * 1.5, P.y + P.tall * .6, P.z + f[2] * 1.5], c = [P.x + f[0] * 4.5, P.y + P.tall * .55, P.z + f[2] * 4.5];
  const struck = Enemies.shove(p, d, 13, .7, 30 + 40 * hot, 'pulse', sear ? e => { e.burn = Math.max(e.burn || 0, 3); } : null);
  // Loose things fly, loose ground in reach is dug away, wood and stone are broken.
  G.cmds.push({ k: 'pulse', x: p[0], y: p[1], z: p[2], r: 13, d, force: .8 });
  G.cmds.push({ k: 'splash', x: P.x, y: P.y, z: P.z, d: f, hot: sear });            // a puddle in front of the feet is flung ahead: see onSplash
  G.cmds.push({ k: 'dig', x: P.x + f[0] * 5.6, y: P.y, z: P.z + f[2] * 5.6, r: 5, h: P.tall + 4, d: f });
  G.cmds.push({ k: 'smash', x: c[0], y: P.y + P.tall * .72, z: c[2], r: 3.5, d: f, force: .7, chance: 1, only: .7, push: 40 }, { k: 'smash', x: c[0], y: P.y + 2.9, z: c[2], r: 3.5, d: f, force: .7, chance: 1, only: .7, push: 40 });
  // Close in it hits harder, but only the softer things: wood, ice and bone. A wooden door goes in a blow or two.
  for (const up of [P.tall * .72, 2.9]) G.cmds.push({ k: 'smash', x: P.x + f[0] * 2.3, y: P.y + up, z: P.z + f[2] * 2.3, r: 3, d: f, force: .7, chance: 4, only: .45, push: 40 });
  if (G.atGenerator([c[0] + f[0] * 3, LEVEL.generator[1], c[2] + f[2] * 3])) hitGenerator(30 + 40 * hot);
  LEVEL.pylons.forEach((q, n) => { if (Math.hypot(q[0] - c[0] - f[0] * 4, q[2] - c[2] - f[2] * 4) < 6 && Math.abs(q[1] - P.y - 4) < 9) hitPylon(n, 40 + 30 * hot); });
  for (let k = 0; k < 26; k++) { const a = rand(6.283), s = rand(.15, .7); Fx.burst([p[0] + d[0] * 2, p[1], p[2] + d[2] * 2], 1, { c: [.3, .95, 1], speed: 48, dir: [d[0] * 1.2 + cam.r[0] * Math.cos(a) * s, d[1] * 1.2 + Math.sin(a) * s, d[2] * 1.2 + cam.r[2] * Math.cos(a) * s], wide: .05, life: .22, size: .3 }); }
  Fx.light(p, 24, [.5, 1.6, 2], .25); Sound.pulse();
  if (sear) {
    for (let k = 0; k < 5; k++) G.cmds.push({ k: 'burn', c: [Math.floor(c[0] + f[0] * 3 + rand(-2, 2)), Math.floor(c[1] + rand(-2, 3)), Math.floor(c[2] + f[2] * 3 + rand(-2, 2))] });
    P.heat = 0; P.venting = 0;
    Fx.burst(c, 26, { c: [1, .55, .15], c2: [1, .9, .4], speed: 34, dir: [f[0], .3, f[2]], wide: .5, life: .5, size: .35 });
    Fx.light(c, 30, [2.4, 1.2, .4], .35); Sound.vent();
  }
  if (World.mat(Math.floor(c[0]), Math.floor(P.y + 3), Math.floor(c[2])) === 31 || World.mat(Math.floor(c[0]), Math.floor(P.y + 7), Math.floor(c[2])) === 31) Fx.burst(c, 22, { c: MATS[31].rgb, speed: 22, dir: [-f[0] * .5, .8, -f[2] * .5], wide: .6, life: .7, size: .4, glow: 0 });      // earth flying
  if (struck) { G.hitMark = .2; G.hitKind = 1; Sound.hit('flesh', 0); }
  G.shake = Math.max(G.shake, sear ? .5 : .35); Enemies.noise(P.x, P.z, 40);
}

// ---- Electricity ----
// A bolt stays on the screen for a moment, shivering.
const arcs = [], SPARKS = new Set([5, 9, 17, 32, 35]);      // SPARKS: what a spark sets alight
function arc(a, b, c, w, life = .16) { arcs.push({ a, b, c, w, t: life }); }
function arcsStep(dt) {
  for (let k = arcs.length - 1; k >= 0; k--) {
    const q = arcs[k], j = () => rand(-.5, .5), mid = [(q.a[0] + q.b[0]) / 2 + j(), (q.a[1] + q.b[1]) / 2 + j(), (q.a[2] + q.b[2]) / 2 + j()];
    Fx.beam(q.a, mid, q.c, q.w, 3); Fx.beam(mid, q.b, q.c, q.w, 3);
    if ((q.t -= dt) <= 0) arcs.splice(k, 1);
  }
}
// A bolt hurts what it strikes and jumps on to others near by. Where it meets water or acid it runs through the whole pool, and
// everything standing in that pool is struck, the marshal included. Water flashes to steam; acid spits into the air.
// at: where it lands. who: the enemy it hit, if any. foe: an enemy's bolt (it only cares about the marshal). power: 1 for the arc caster.
function shock(at, who, foe, power = 1, from = null, jumps = 3) {
  const P = G.player, struck = new Set();
  if (who) { Enemies.shock(who, 42 * power); struck.add(who); }
  if (!foe) { const n = G.atPylon(at.map(Math.floor)); if (n >= 0) hitPylon(n, 65 * power); }
  // The pool: from where the bolt landed, or from the feet of whoever it hit.
  const seat = who && who.wet > 0 ? [who.x, who.y + .5, who.z] : at, pool = World.pool(seat[0], seat[1], seat[2]);
  if (pool) {
    const inPool = b => pool.has(Math.floor(b.x), Math.floor(b.z)) && b.y < pool.top + 1.5 && b.y + b.tall > pool.top - 3;
    for (const e of G.enemies) if (!e.dead && !struck.has(e) && !e.T.fly && inPool(e)) { Enemies.shock(e, 34 * power, 1.4); if (pool.acid) Enemies.damage(e, 14 * power, null, null, 'acid'); struck.add(e); }
    if (!foe) LEVEL.pylons.forEach((q, n) => { for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (pool.has(Math.floor(q[0]) + a, Math.floor(q[2]) + b) && Math.abs(pool.top - q[1]) < 8) { hitPylon(n, 65 * power); break; } });
    if (!P.dead && inPool(P)) { G.hurt(foe ? 12 * power : 9 * power, from, 'shock'); tipOnce('shockme', 'Live water', 'Electricity runs through the whole pool, and you are standing in it.'); }
    const cells = pool.cells, n = Math.min(46, cells.length);
    for (let k = 0; k < n; k++) { const q = cells[Math.floor(rand(cells.length))]; Fx.burst([q[0] + .5, q[1] + 1.2, q[2] + .5], 1, { c: [1, .95, .5], c2: [.6, .9, 1], speed: 9, up: 10, life: rand(.2, .5), size: .2 }); }
    for (let k = 0; k < Math.min(9, cells.length >> 2); k++) { const a = cells[Math.floor(rand(cells.length))], b = cells[Math.floor(rand(cells.length))]; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 16) arc([a[0] + .5, a[1] + 1.3, a[2] + .5], [b[0] + .5, b[1] + 1.3, b[2] + .5], [.8, .95, 1], .14, rand(.12, .3)); }
    // Water flashes to steam where the bolt went in; acid is thrown up in spouts that come down on whatever is near.
    G.cmds.push({ k: 'fill', x: seat[0], y: pool.top - .5, z: seat[2], r: 1.9, t: 15, only: 8 });
    if (pool.acid) for (let k = 0; k < Math.min(5, pool.acid); k++) { const q = pool.sour[Math.floor(rand(pool.sour.length))]; G.cmds.push({ k: 'fill', x: q[0], y: q[1], z: q[2], r: 1.6, t: 0, only: 11 }, { k: 'gibs', x: q[0] + .5, y: q[1] + 2, z: q[2] + .5, n: 7, t: 11, v: [0, .5, 0], wide: .3, size: 1.2 }); }
    if (!foe) tipOnce('shock', 'Electricity', pool.acid ? 'Acid carries a bolt and spits where it is struck. Keep out of the spray.' : 'Water carries a bolt to everything standing in it. Lure them in, then strike the pool.');
    Fx.light([seat[0], pool.top + 2, seat[2]], 34, [1.6, 1.8, 2.2], .3);
  }
  if (!foe) {                                                               // the bolt jumps: up to three more, each a little weaker
    let last = who ? Enemies.chest(who) : at, hurt = 30 * power;
    for (let n = 0; n < jumps; n++) {
      let best = null, far = 14;
      for (const e of G.enemies) { if (e.dead || struck.has(e)) continue; const c = Enemies.chest(e), l = Math.hypot(c[0] - last[0], c[1] - last[1], c[2] - last[2]); if (l < far && World.sees(last, c)) { far = l; best = e; } }
      if (!best) break;
      const c = Enemies.chest(best);
      arc(last, c, [1, .95, .5], .22); Fx.burst(c, 6, { c: [1, .95, .5], speed: 22, life: .25, size: .18 });
      Enemies.shock(best, hurt, .8); struck.add(best); last = c; hurt *= .7;
    }
  }
  Fx.burst(at, 10, { c: [1, .95, .5], c2: [.7, .9, 1], speed: 20, life: .3, size: .2 }); Fx.light(at, 22, [2, 1.9, 1.2], .18);
  Sound.zap(Math.hypot(at[0] - P.x, at[2] - P.z));
  return struck.size;
}
// Things that lie about and spark: a shock coil for three seconds, the wreck of a wasp or a turret for five. They fall to the
// ground first. Each crack runs through any water or acid they lie in; a coil also reaches out to the nearest monster.
const live = [];
G.live = live;
G.spark = (x, y, z, t, coil) => { if (live.length > 11) live.shift(); live.push({ x, y, z, t, coil, next: coil ? .5 : .3 }); };
function liveStep(dt) {
  for (let k = live.length - 1; k >= 0; k--) {
    const q = live[k];
    if (q.y > 1 && !World.feel(Math.floor(q.x), Math.floor(q.y - .3), Math.floor(q.z)) && World.mat(Math.floor(q.x), Math.floor(q.y - .3), Math.floor(q.z)) !== 8) q.y -= 32 * dt;
    if (Math.random() < dt * 16) Fx.burst([q.x + rand(-1, 1), q.y + 1, q.z + rand(-1, 1)], 2, { c: [1, .95, .5], c2: [.6, .85, 1], speed: 12, up: 8, life: .3, size: .16 });
    if ((q.next -= dt) < 0) {
      q.next = q.coil ? .55 : .8;
      const at = [q.x, q.y + .6, q.z], a = rand(6.283), to = [q.x + Math.sin(a) * 3.5, q.y + rand(.3, 3), q.z + Math.cos(a) * 3.5];
      arc([q.x, q.y + 1, q.z], to, [1, .95, .5], .12, .14);
      if (q.coil) shock(at, null, false, .55, null, 2);
      else if (World.pool(at[0], at[1], at[2])) shock(at, null, false, .45, null, 0);
      else {                                                     // on dry ground a wreck only stings what touches it
        for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - q.x, e.z - q.z) < 2.5 + e.half && Math.abs(e.y - q.y) < 5) Enemies.shock(e, 9, .4);
        Fx.light(at, 12, [1.4, 1.5, 1.8], .12); Sound.zap(Math.hypot(q.x - G.player.x, q.z - G.player.z) + 30);
      }
    }
    if ((q.t -= dt) <= 0) live.splice(k, 1);
  }
}
// What the E key would do here, if anything: [what, the words shown].
function usable() {
  const P = G.player, near = (p, r) => Math.hypot(P.x - p[0], P.z - p[2]) < r;
  if (G.mission) return G.mission.usable(P, near);
  if (!G.doorDown && near(LEVEL.panel, 13)) return ['door', 'Lower the ramp'];
  if (near(LEVEL.log, 7) && !Story.now) return ['log', 'Play the ship\'s log again'];
  for (let n = 0; n < G.gear.length; n++) if (!G.gear[n] && near([gearDoor(n)[0], 0, gearDoor(n)[1]], 8)) return ['gear' + n, 'Open the container'];
  if (!G.has.cell && near(LEVEL.cell, 6.5) && Math.abs(P.y - LEVEL.cell[1]) < 9) return ['cell', 'Take the power cell'];
  if (!G.has.heavy && near(LEVEL.locker, 7)) return ['heavy', 'Open the locker'];
  if (!G.bridged && near(LEVEL.winch, 7) && Math.abs(P.y - LEVEL.winch[1]) < 8) return ['winch', 'Throw the winch'];
  if (!G.lit && near(LEVEL.console, 9)) return G.has.cell ? ['beacon', 'Fit the power cell'] : ['', 'The console is dead. It needs a power cell.'];
  if (G.rescue && G.rescue.landed && !G.rescue.aboard && Math.min(Math.hypot(P.x - G.ship.x, P.z - G.ship.z), Math.hypot(P.x - G.ship.x, P.z - G.ship.z - 16)) < 13) return ['board', 'Board the rescue ship'];
  return null;
}
// The middle of a gear container's door.
const gearDoor = n => { const [x, z, turn] = LEVEL.gear[n]; return [x + Math.sin(turn) * 9, z + Math.cos(turn) * 9]; };
function use() {
  const u = usable();
  if (!u) return;
  if (G.mission && G.mission.use(u[0])) return;
  if (u[0] === 'door') {
    G.cmds.push({ k: 'door' }); G.doorDown = G.opened = true; G.intro = false; G.phase = 'out';
    Sound.door();
  } else if (u[0] === 'log') readLog();
  else if (u[0].startsWith('gear')) {
    const n = +u[0].slice(4);
    G.gear[n] = 1; G.cmds.push({ k: 'gear', n }); Sound.door();
  } else if (u[0] === 'cell') {
    G.has.cell = true; Sound.pickup();
    const c = LEVEL.cell;
    G.cmds.push({ k: 'fill', x: c[0], y: c[1] + 1, z: c[2], r: 2.6, t: 0, only: 26 });
    Fx.light(c, 30, [.5, 1.6, 2], .5);
    say('Power cell taken', 'Something heard the pod open.', 4);
    ambush(c[0], c[2] + 14, 5, 'skitter');
  } else if (u[0] === 'heavy') {
    G.has.heavy = true; Sound.pickup();
    say('Heavy rounds', 'The machine gun now hits half again as hard, on flesh and on cubes.', 5);
  } else if (u[0] === 'winch') {
    G.bridged = true; G.cmds.push({ k: 'bridge' });
    Sound.door(); Sound.pickup();
    say('The bridge is extending', 'Downstream, to the south. The far rim will have heard it.', 5);
    for (const e of G.enemies) if (e.idle && e.post && (e.post.group === 'far' || e.post.group === 'ford')) e.wakeIn = rand(1, 4);
  } else if (u[0] === 'beacon') {
    G.lit = true; G.cmds.push({ k: 'beacon' });
    Sound.door(); Sound.pickup();
    Fx.light([LEVEL.beacon[0], LEVEL.console[1] + 28, LEVEL.beacon[1]], 90, [.5, 1.6, 2], 2.5);
    callRescue();
  } else if (u[0] === 'board') {
    const R = G.rescue;
    R.aboard = true; R.up = 0; R.eye = [cam.eye[0], cam.eye[1] + 1, cam.eye[2]]; G.player.aboard = true; fireHeld = false;      // the camera stays where it is
    Sound.pickup(); Sound.door();
    say('Aboard', 'Hold on.', 3);
  }
}

// ---- The player ----
G.hurt = (amount, from, kind) => {
  const P = G.player;
  if (P.dead || P.aboard || G.god || G.invuln || G.state !== 'play') return;
  G.took = (G.took || 0) + amount;
  amount *= G.hard * .8;
  P.calm = 0;
  const loud = amount > 2 || G.time - P.lastHurt > .3;
  if (loud) P.lastHurt = G.time;
  if (from && from.x !== undefined) { const old = G.dirs.find(d => d.from === from); if (old) old.t = 1; else G.dirs.push({ from, x: from.x, z: from.z, t: 1 }); }
  G.hazard = kind === 'fire' || kind === 'acid' ? kind : G.hazard;
  let left = amount;
  if (P.shield > 0) {
    const s = Math.min(P.shield, left);
    P.shield -= s; left -= s; G.flashShield = Math.min(1, (G.flashShield || 0) + .15 + s / 40);
    if (P.shield <= 0) { Sound.shieldDown(); G.flashShield = 1; } else if (loud) Sound.hit('shield', 0);
  }
  if (left > 0) {
    P.hp -= left; G.flashHurt = Math.min(1, (G.flashHurt || 0) + .12 + left / 30);
    if (loud) { Sound.hurt(); G.shake = Math.max(G.shake, Math.min(.8, .2 + left / 40)); }
    if (P.hp <= 0) { P.hp = 0; P.dead = true; Fx.burst([P.x, P.y + 5, P.z], 30, { c: [.8, .85, .9], c2: [.1, .8, .85], speed: 26, up: 10, life: .9, size: .3, glow: 0 }); finish(false); }
  }
};
const HAZARD = { 13: [26, 'fire'], 16: [38, 'fire'], 10: [110, 'fire'], 11: [34, 'acid'], 12: [10, 'fire'] };
const STANDS = 9, CROUCHES = 6;                     // how tall the marshal is, standing and crouched
function playerStep(dt) {
  const P = G.player, sens = .0023 * G.sens;
  P.t += dt;
  if (P.dead) { World.move(P, dt, 0, 0, 0, false); return; }
  let turn = (spare('ArrowLeft') ? 1 : 0) - (spare('ArrowRight') ? 1 : 0);
  if (free && !locked) turn += mouseAt[0] < .08 ? 1 : mouseAt[0] > .92 ? -1 : 0;
  P.yaw += -lookX * sens + turn * dt * 2.2;
  P.pitch = clamp(P.pitch - lookY * sens + ((spare('ArrowUp') ? 1 : 0) - (spare('ArrowDown') ? 1 : 0)) * dt * 1.5, -1.25, 1.3);
  lookX = lookY = 0;
  if (P.aboard) { P.sprint = false; P.swing = 0; return; }      // in the ship: only looking about is left
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), mx = (down('right') ? 1 : 0) - (down('left') ? 1 : 0), mz = (down('forward') ? 1 : 0) - (down('back') ? 1 : 0);
  let gx = sy * mz - cy * mx, gz = cy * mz + sy * mx;
  const l = Math.hypot(gx, gz);
  if (l > 1) { gx /= l; gz /= l; }
  const firing = fireHeld && !P.venting;
  P.sprint = (down('sprint') || (Keys.code('sprint') === 'ShiftLeft' && spare('ShiftRight'))) && mz > 0 && !firing;
  // Crouching: lower, slower, steadier, and harder to notice. It stays down under anything too low to stand up beneath.
  const wants = down('crouch');
  if (wants && !P.crouch) { P.crouch = true; P.tall = CROUCHES; }
  else if (!wants && P.crouch) { P.tall = STANDS; if (World.touches(P, P.x, P.y, P.z)) P.tall = CROUCHES; else P.crouch = false; }
  P.low = mix(P.low, P.crouch ? 1 : 0, Math.min(1, dt * 12));
  if (P.crouch) P.sprint = false;
  const speed = (P.sprint ? 52 : 34) * (P.chill > 0 ? .5 : 1) * (P.crouch ? .5 : 1), jump = down('jump') && !P.crouch, bx = P.x, bz = P.z;
  World.move(P, dt, gx, gz, speed, jump);
  if (P.hop && !jump && P.vy > P.hop && !P.ground && P.wet < .3) P.vy -= (P.vy - P.hop) * Math.min(1, dt * 14);      // where a mission says so (low gravity), letting go of the key cuts a jump short: tap for a hop, hold for the whole leap
  const moved = Math.hypot(P.x - bx, P.z - bz), stride = Math.sin(P.walk);
  P.walk += moved * .55; P.swing = mix(P.swing, clamp(moved / dt / 34, 0, 1.4), Math.min(1, dt * 10));
  if (P.ground && moved > .05 && stride * Math.sin(P.walk) < 0) Sound.step(SOUNDS[World.mat(Math.floor(P.x), Math.floor(P.y - .5), Math.floor(P.z))] || 'dirt');
  P.face = turnTo(P.face, P.sprint && l > .1 ? Math.atan2(gx, gz) : P.yaw, dt * 12);
  if (P.fell) { if (P.fell > 78) G.hurt((P.fell - 78) * .9, null, 'fall'); P.fell = 0; }
  if (P.y < .9) { P.y = World.floorAt(P.x, P.z, 14 + lift1(), P.tall); P.vy = 0; }

  // The gun: every shot heats it. Let go and it cools; overheat and it locks until it has vented.
  P.kick = Math.max(0, P.kick - dt * 9); P.aim = P.pitch; P.quiet += dt; P.cool -= dt;
  if (P.venting > 0) {
    P.venting -= dt; P.heat = Math.max(0, P.ventFrom * P.venting / P.ventFor);
    if (Math.random() < dt * 30) Fx.burst(muzzle(), 1, { c: [.8, .85, .9], speed: 6, up: 6, life: .5, size: .3, glow: 0, g: -10 });
    if (P.venting <= 0) { P.venting = 0; P.heat = 0; }
  } else if (fireHeld && P.gun === 1 && P.alt) {
    if (P.cool <= 0) { P.cool = ALTS[P.alt.kind].gap; fireAlt(); }
    if (P.quiet > .35) P.heat = Math.max(0, P.heat - dt * .5);
  } else if (fireHeld && !G.has.gun) melee();                  // no gun yet: the trigger finger has the pulse
  else if (fireHeld) {
    if (P.cool <= 0) {
      fire(); P.cool = Math.max(P.cool, -dt) + 1 / 11.5; P.heat += mainGun().heat; P.quiet = 0;       // about 4 seconds of steady fire to overheat, 3 with the cutter
      if (P.heat >= 1) { P.heat = 1; P.venting = P.ventFor = 2; P.ventFrom = 1; Sound.hot(); Sound.vent(); say('', 'Gun overheated', 1.5); }
    }
  } else { P.cool = Math.max(P.cool, 0); if (P.quiet > .35) P.heat = Math.max(0, P.heat - dt * .5); }

  // Shields come back when nothing has hit them for a while. Health comes back only as far as the top of the third it is in.
  if (G.has.nades && P.nades < 3 && (P.nadeBack = (P.nadeBack || 0) + dt) > 25) { P.nades++; P.nadeBack = 0; }
  P.melee = Math.max(0, P.melee - dt); P.steam -= dt;
  if ((P.heat > .04 || P.venting > 0) && World.mat(Math.floor(P.x), Math.floor(P.y + 1), Math.floor(P.z)) === 8) {       // standing in water: the gun is cool at once, in a cloud of steam
    if (P.steam < 0 && (P.heat > .25 || P.venting > 0)) { P.steam = .5; G.cmds.push({ k: 'fill', x: P.x, y: P.y + 4, z: P.z, r: 2.6, t: 15 }); Sound.vent(); tipOnce('wet', 'Water', 'Standing in water cools the gun at once.'); }
    P.heat = Math.max(0, P.heat - dt * 3); if (P.venting > 0) { P.venting = 0; P.heat = 0; }
  }
  P.calm += dt; P.nadeWait = Math.max(0, P.nadeWait - dt); P.chill = Math.max(0, P.chill - dt); P.crush -= dt;
  if (P.calm > 6 && !P.dead && P.hp < 100) P.hp = Math.min(Math.ceil((P.hp - .01) / 33.4) * 33.4, 100, P.hp + dt * 5);
  if (P.calm > 3.5 && P.shield < 100) { if (P.shield <= 0) Sound.shieldUp(); P.shield = Math.min(100, Math.max(P.shield, 0) + dt * 30); }
  G.hazard = null;
  for (const up of [.5, 3, 6]) { const hz = HAZARD[World.mat(Math.floor(P.x), Math.floor(P.y + up), Math.floor(P.z))]; if (hz) G.hurt(hz[0] * dt, null, hz[1]); }
  P.lit = mix(P.lit, World.ray([P.x, P.y + 6, P.z], G.sun, 70) ? .25 : 1, Math.min(1, dt * 6));

  G.offer = null;
  for (let k = G.pickups.length - 1; k >= 0; k--) {
    const p = G.pickups[k];
    p.t += dt;
    if (p.gone && p.gone < G.time) { G.pickups.splice(k, 1); continue; }
    if (p.y > 1 && !World.feel(Math.floor(p.x), Math.floor(p.y - .2), Math.floor(p.z))) p.y -= 20 * dt;
    if (Math.hypot(p.x - P.x, p.z - P.z) > (p.wait ? 7 : PICK_REACH) || Math.abs(p.y - P.y - 3) > PICK_REACH * 1.9) continue;
    if (p.wait > p.t) continue;
    const own = GEAR.find(g => g.kind === p.kind);
    if (p.kind === 'plasma' && G.has.cutter) p.kind = 'ammo';      // one is enough: where another lay there is a box
    if (own) takeGear(own);
    else if (p.kind === 'plasma') takeCutter();
    else if (p.kind === 'medkit') { if (P.hp >= 100) continue; P.hp = Math.min(100, P.hp + 45); say('', 'Health restored', 2); }
    else if (ALTS[p.kind]) {
      const A = ALTS[p.kind];
      if (P.alt && P.alt.kind !== p.kind) { if (!G.offer) G.offer = p; continue; }       // a different gun waits to be asked for
      // The same kind as the one carried: it reloads that gun, up to twice a full load. A full gun leaves it lying there, and says so once.
      if (P.alt) {
        if (P.alt.ammo >= A.ammo * 2) { if (!p.full) { p.full = true; say('', A.name + ' is full: ' + P.alt.ammo + ' shots', 2.5); } continue; }
        P.alt.ammo = Math.min(A.ammo * 2, P.alt.ammo + (p.ammo || A.ammo)); say('', A.name + ' reloaded: ' + P.alt.ammo + ' shots', 2.5);
      }
      else { P.alt = { kind: p.kind, ammo: p.ammo || A.ammo }; say('', A.name + ' picked up. ' + Keys.short('gun2') + ' takes it in hand, ' + Keys.short('gun1') + ' ' + mainGun().word + '.', 3.5); }
    }
    else if (BELT[p.kind]) { if (!stow(p.kind, p.n || 1)) continue; say('', BELT[p.kind].name + ': ' + P.belt[p.kind] + ' on the belt', 1.6); }
    else {                                                       // a box: grenades, and two specials of the kinds this level's monsters cannot stand, the scarcest first
      const want = (REFILL[G.levelNo] || REFILL[1]).filter(q => P.belt[q] < BELT_MOST).sort((a, b) => P.belt[a] - P.belt[b]).slice(0, 2);
      if (!G.has.belt) want.length = 0;
      if ((P.nades >= 5 || !G.has.nades) && !want.length) continue;
      if (G.has.nades) P.nades = Math.min(5, P.nades + 2); for (const q of want) stow(q);
      say('', [...G.has.nades ? ['Grenades'] : [], ...want.map(q => BELT[q].name.toLowerCase())].join(', '), 2.2);
    }
    Sound.pickup(); G.pickups.splice(k, 1);
  }
}
// The plasma cutter: the marshal's main gun from here on.
function takeCutter() {
  const P = G.player;
  G.has.cutter = true; P.gun = 0; P.heat = 0; P.venting = 0;
  say('Plasma cutter', 'Your main gun from now on, in place of the MG-7. It runs on heat and never runs dry. It hurts raiders double, burns through sand and melts glass.', 7);
  Fx.light([P.x, P.y + 5, P.z], 30, [1.6, 1, 2.4], .5);
}
// A piece of the marshal's own gear, out of its container.
function takeGear(g) {
  const P = G.player;
  G.has[g.has] = true;
  if (g.has === 'gun') { P.gun = 0; P.heat = 0; } else if (g.has === 'nades') P.nades = Math.max(P.nades, 3); else for (const k of KINDS) P.belt[k] = Math.max(P.belt[k], STOCK[1][k]);
  const words = { gun: 'The ' + Keys.short('fire') + ' button fires it. It never runs dry, but it overheats.', nades: Keys.short('grenade') + ' throws one. It goes off where it lands.', belt: 'Oil, acid, a shock coil and frost. ' + Keys.short('special') + ' throws one, the mouse wheel switches.' };
  const left = GEAR.filter(q => !G.has[q.has]).length;
  say(g.name, words[g.has] + (left ? ' ' + left + (left === 1 ? ' container' : ' containers') + ' to go.' : ''), 4.5);
  Fx.light([P.x, P.y + 5, P.z], 30, [.5, 1.6, 2], .4);
}
// A container's door has come off: what was in it stands in the opening. b.gear: which one.
function onGear(b) {
  const q = LEVEL.gear[b.gear], out = [Math.sin(q[2]), Math.cos(q[2])];
  G.pickups.push({ kind: GEAR[b.gear].kind, x: b.x + out[0] * .5, y: b.y - 1, z: b.z + out[1] * .5, t: 0, wait: .7 });
  Fx.burst([b.x, b.y, b.z], 26, { c: [1, .8, .45], c2: [.8, .3, .2], speed: 30, dir: [out[0], .2, out[1]], wide: .5, life: .6, size: .3 });
  Fx.light([b.x, b.y, b.z], 34, [1, 1.4, 1.6], .6);
}
// The first time each weakness tells, say so.
G.sawWeak = (type, how) => tipOnce('weak-' + type, 'Weakness', Enemies.TYPES[type].name + 's cannot stand ' + Enemies.WEAK_WORDS[how] + ': it does double damage to them.');
// Too many lying about, and the oldest charge a monster dropped goes first, never a box or a gun the level put there.
G.drop = (kind, x, y, z) => { G.pickups.push({ kind, x, y, z, t: rand(6) }); if (G.pickups.length > 44) { const k = G.pickups.findIndex(p => p.gone); G.pickups.splice(Math.max(0, k), 1); } };
// The charge a monster leaves. Where a swarm dies they gather in one: the flask there counts for two, or three. It fades in a minute.
G.dropCharge = (kind, x, y, z) => {
  const near = G.pickups.find(p => p.kind === kind && p.gone && Math.hypot(p.x - x, p.z - z) < 8 && Math.abs(p.y - y) < 20);
  if (near) { near.n = Math.min(3, near.n + 1); near.gone = G.time + 60; return; }
  G.drop(kind, x, y, z); const p = G.pickups[G.pickups.length - 1]; p.n = 1; p.gone = G.time + 60;
};

// ---- Things in flight: grenades, bombs, bolts of ice, stones, stings, and the supply pod ----
function shotsStep(dt) {
  const P = G.player;
  arcsStep(dt); liveStep(dt);
  for (let k = G.shots.length - 1; k >= 0; k--) {
    const s = G.shots[k];
    s.life -= dt; s.vy -= s.g * dt;
    const step = [s.vx * dt, s.vy * dt, s.vz * dt], l = Math.hypot(...step) || 1e-6, d = [step[0] / l, step[1] / l, step[2] / l], o = [s.x, s.y, s.z];
    const hit = World.ray(o, d, l + .3);
    let t = hit ? hit.t : l + 1, who = null;
    if (s.foe) {
      const tp = P.dead ? -1 : World.hitBox(o, d, P, s.r); if (tp >= 0 && tp < t && tp <= l) { t = tp; who = P; }
      for (const e of G.enemies) { if (e === s.from || e.dead) continue; const tb = World.hitBox(o, d, e, s.r); if (tb >= 0 && tb < t && tb <= l) { t = tb; who = e; } }      // and whoever of their own is in the way
    }
    else if (s.kind !== 'pod') for (const e of G.enemies) { const tb = World.hitBox(o, d, e, s.r); if (tb >= 0 && tb < t && tb <= l) { t = tb; who = e; } }
    let gone = s.life <= 0;
    if (s.kind === 'slug' && !s.pierced && !who && hit && t <= l + .3 && World.SOFT.has(hit.m)) {      // a slug goes on through thin soft cover, once, and weaker
      const out = World.through(o, d, hit.t);
      if (out > 0) {
        G.cmds.push({ k: 'shoot', c: hit.c, d, n: hit.n, power: s.foe ? 1 : 1.6, deep: Math.ceil(out - hit.t) });
        s.pierced = true; s.dmg *= PIERCE_KEEPS; s.x = o[0] + d[0] * (out + .2); s.y = o[1] + d[1] * (out + .2); s.z = o[2] + d[2] * (out + .2);
        continue;
      }
    }
    if (who || (hit && t <= l + .3)) {
      const at = [o[0] + d[0] * Math.max(0, t - .4), o[1] + d[1] * Math.max(0, t - .4), o[2] + d[2] * Math.max(0, t - .4)];
      s.x = at[0]; s.y = at[1]; s.z = at[2];
      gone = true; land(s, at, d, hit, who);                               // everything goes off, bursts or lands where it first touches: a grenade too
    } else { s.x += step[0]; s.y += step[1]; s.z += step[2]; if (gone) land(s, [s.x, s.y, s.z], d, null, null); }
    if (s.x < 1 || s.z < 1 || s.x > MAPW - 1 || s.z > MAPD - 1 || s.y < 0 || s.y > 400) gone = true;
    if (gone) { G.shots.splice(k, 1); continue; }
    // How it looks on the way.
    if (s.kind === 'acid') { Fx.cube([s.x, s.y, s.z], .7, MATS[11].rgb, 2); if (Math.random() < dt * 30) Fx.burst([s.x, s.y, s.z], 1, { c: MATS[11].rgb, speed: 3, life: .4, size: .2, g: 30 }); }
    else if (s.kind === 'ice') { Fx.cube([s.x, s.y, s.z], .55, [.6, .9, 1], 2); if (Math.random() < dt * 40) Fx.burst([s.x, s.y, s.z], 1, { c: [.7, .92, 1], speed: 3, life: .4, size: .2, g: 10 }); }
    else if (s.kind === 'zap') Fx.beam([s.x - d[0] * 2.5, s.y - d[1] * 2.5, s.z - d[2] * 2.5], [s.x, s.y, s.z], [1, .25, .15], .16, 2.5);
    else if (s.kind === 'pod') Fx.burst([s.x, s.y + 3, s.z], 2, { c: [1, .7, .3], speed: 8, up: 12, life: .5, size: .4 });
    else if (s.kind === 'belt') { if (Math.random() < dt * 30) Fx.burst([s.x, s.y, s.z], 1, { c: BELT[s.what].rgb, speed: 1, life: .3, size: .22, g: 0, glow: s.what === 'oil' ? 0 : 1 }); }
    else if (s.kind === 'grenade' && Math.random() < dt * 30) Fx.burst([s.x, s.y, s.z], 1, { c: [1, .3, .2], speed: 1, life: .25, size: .16, g: 0 });
  }
}
// Where ice belongs on water near a hit, if there is any: on the water itself, or on ice or a bank with water close by, where the
// sheet grows out over that water instead of a lump piling up on what is there.
function sheetAt(at, d, hit) {
  if (!hit) return null;
  if (hit.m === 8) return [at[0] + d[0] * 2, at[1] - 1.2, at[2] + d[2] * 2];
  const turn = Math.atan2(d[0], d[2]), Y = Math.floor(at[1]);
  for (const r of [2, 4, 6]) for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.14]) for (const y of [Y, Y - 1, Y - 2]) {
    const x = at[0] + Math.sin(turn + a) * r, z = at[2] + Math.cos(turn + a) * r;
    if (World.mat(Math.floor(x), y, Math.floor(z)) === 8 && World.mat(Math.floor(x), y + 1, Math.floor(z)) !== 8) return [x + Math.sin(turn + a) * 2, y - .2, z + Math.cos(turn + a) * 2];
  }
  return null;
}
// A special from the belt goes off.
function burstSpecial(kind, at, d, hit, who, far) {
  if (kind === 'oil') {
    for (let k = 0; k < 4; k++) G.cmds.push({ k: 'fill', x: at[0] + (k % 2 ? 2.4 : -2.4) * (k < 2 ? 1 : 0), y: at[1] + 2.5, z: at[2] + (k % 2 ? 2.4 : -2.4) * (k < 2 ? 0 : 1), r: 3.3, t: 9 });
    Fx.burst(at, 22, { c: MATS[9].rgb, speed: 20, up: 8, life: .6, size: .35, glow: 0 }); Sound.hit('dirt', far);
    for (const e of G.enemies) if (!e.T.fly && Math.hypot(e.x - at[0], e.z - at[2]) < 8 && Math.abs(e.y - at[1]) < 9) e.oiled = 8;
  } else if (kind === 'acid') {
    G.cmds.push({ k: 'fill', x: at[0], y: at[1] + 1.4, z: at[2], r: 3.9, t: 11 });
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - at[0], e.y + e.tall * .5 - at[1], e.z - at[2]) < 7 + e.half) Enemies.damage(e, 40, null, null, 'acid');
    Fx.burst(at, 30, { c: MATS[11].rgb, speed: 24, up: 10, life: .6, size: .35 }); Sound.hit('glass', far);
  } else if (kind === 'coil') {
    if (shock(at, who, false, 1.3)) { G.hitMark = .14; G.hitKind = 1; }
    if (hit && !who && SPARKS.has(hit.m)) G.cmds.push({ k: 'burn', c: hit.c, n: hit.n });
    G.spark(at[0], at[1] + .5, at[2], 3, true);
  } else {
    const c = sheetAt(at, d, hit);
    for (const t of [13, 16, 12]) G.cmds.push({ k: 'fill', x: at[0], y: at[1] + 1, z: at[2], r: 8, t: 14, only: t });      // flame and embers go out in smoke
    G.cmds.push(c ? { k: 'fill', x: c[0], y: c[1], z: c[2], r: 7, t: 6, only: 8 } : { k: 'fill', x: at[0], y: at[1], z: at[2], r: 2.9, t: 6 });
    Enemies.freeze(at, 9, 40);
    Fx.burst(at, 40, { c: [.7, .92, 1], speed: 28, up: 6, life: .7, size: .32 }); Fx.light(at, 26, [.8, 1.6, 2.2], .25); Sound.hit('glass', far);
  }
}
function land(s, at, d, hit, who) {
  const P = G.player, far = Math.hypot(at[0] - P.x, at[1] - P.y - 5, at[2] - P.z);
  if (s.kind === 'grenade') G.cmds.push({ k: 'boom', x: at[0], y: at[1], z: at[2], r: 6.5, who: 1 });
  else if (s.kind === 'belt') burstSpecial(s.what, at, d, hit, who, far);
  else if (s.kind === 'bomb') G.cmds.push({ k: 'boom', x: at[0], y: at[1], z: at[2], r: s.small ? 3.2 : s.foe ? 4.6 : 5.6, who: s.small ? 3 : s.foe ? 2 : 1 });
  else if (s.kind === 'ice') {
    const c = sheetAt(at, d, hit), onWater = !!c;              // on water it freezes a wide sheet: enough of them make a bridge
    G.cmds.push(onWater ? { k: 'fill', x: c[0], y: c[1], z: c[2], r: 5.2, t: 6, only: 8 } : { k: 'fill', x: at[0], y: at[1], z: at[2], r: 2.7, t: 6 });
    if (onWater && !s.foe) tipOnce('ice', 'Ice', 'The freezer turns water into a sheet you can walk on. A few shots in a row make a bridge.');
    Fx.burst(at, 16, { c: [.7, .92, 1], speed: 18, life: .5, size: .25 }); Sound.hit('glass', far);
    if (!s.foe) Enemies.freeze(at, 6.5, 30);
    else { Enemies.freeze(at, 4.5, s.dmg, s.from); if (far < 6) { G.hurt(s.dmg, s.from, 'ice'); P.chill = 2.6; } }
  } else if (s.kind === 'slug') {
    if (who === P) G.hurt(s.dmg, s.from, 'slug');
    else if (who) {                                              // a monster: the marshal's slug, or one of their own that it walked into
      Enemies.damage(who, s.dmg, d, at, undefined, s.foe ? s.from : null);
      if (!who.T.big) { who.vx += d[0] * (s.foe ? 12 : 40); who.vz += d[2] * (s.foe ? 12 : 40); if (!s.foe) who.stun = Math.max(who.stun, .35); }
      if (!s.foe) { G.hitMark = .14; G.hitKind = 1; }
      Sound.hit('stone', far);
    }
    else if (hit && !s.foe) { G.cmds.push({ k: 'smash', x: at[0] + d[0], y: at[1] + d[1], z: at[2] + d[2], r: 2.1, d, force: .7, chance: 1, push: 60 }, { k: 'gibs', x: at[0], y: at[1], z: at[2], n: 4, t: 2, v: [-d[0] * .15, .1, -d[2] * .15], wide: .12, size: .5 }); Sound.hit('stone', far); }
    else if (hit) { G.cmds.push({ k: 'smash', x: at[0] + d[0], y: at[1] + d[1], z: at[2] + d[2], r: 1.5, d, force: .5, chance: .8 }, { k: 'gibs', x: at[0], y: at[1], z: at[2], n: 3, t: 2, v: [-d[0] * .15, .1, -d[2] * .15], wide: .12, size: .5 }); Sound.hit('stone', far); }
    Fx.burst(at, 6, { c: MATS[2].rgb, speed: 14, life: .4, size: .25, glow: 0 });
  } else if (s.kind === 'acid') {
    G.cmds.push({ k: 'fill', x: at[0], y: at[1] + 1.2, z: at[2], r: s.foe ? 2.2 : 3.2, t: 11 });
    if (s.foe) {
      if (!P.dead && Math.hypot(P.x - at[0], P.y + P.tall * .4 - at[1], P.z - at[2]) < 4.2) G.hurt(who === P ? 16 : 11, s.from, 'acid');
      for (const e of G.enemies) if (!e.dead && e !== s.from && Math.hypot(e.x - at[0], e.y + e.tall * .5 - at[1], e.z - at[2]) < 3.4 + e.half) Enemies.damage(e, e === who ? 16 : 11, null, null, 'acid', s.from);
    }
    else for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - at[0], e.y + e.tall * .5 - at[1], e.z - at[2]) < 5 + e.half) Enemies.damage(e, 30, null, null, 'acid');
    Fx.burst(at, 18, { c: MATS[11].rgb, speed: 18, up: 8, life: .5, size: .3 }); Sound.hit('dirt', far);
  } else if (s.kind === 'zap') {
    if (who === P) G.hurt(s.dmg, s.from, 'zap');
    else if (who) Enemies.shock(who, s.dmg, .5, s.from);
    else if (hit && (hit.m === 8 || hit.m === 11)) shock(at, null, true, 1, s.from);       // a wasp's sting in the water the marshal stands in
    Fx.burst(at, 4, { c: [1, .4, .2], speed: 14, life: .25, size: .16 });
  } else if (s.kind === 'pod') {
    G.drop('medkit', at[0] - 2.5, at[1] + 1, at[2]); G.drop('ammo', at[0] + 2.5, at[1] + 1, at[2]);
    if (s.more) G.drop('medkit', at[0], at[1] + 1, at[2] + 3);
    G.cmds.push({ k: 'pulse', x: at[0], y: at[1], z: at[2], r: 7, force: .5 });
    Fx.burst(at, 30, { c: [.6, .5, .4], speed: 26, up: 10, life: .8, size: .4, glow: 0 }); Sound.stomp(far * .5);
    
  }
}

// ---- What the map does back ----
let lastBoom = -1;
// The pulse went through a puddle and the worker flung it forward. b.splash: what it was. b.n: how many cubes of it.
function onSplash(b) {
  const P = G.player, t = b.splash, k = Math.min(1, b.n / 30), p = [b.x, b.y + 4, b.z], d = [b.dx, .1, b.dz];
  for (const e of G.enemies) {
    const c = Enemies.chest(e), v = [c[0] - p[0], c[1] - p[1], c[2] - p[2]], far = Math.hypot(...v) || 1;
    if (e.dead || far > 20 + e.half || (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / far < .8 - e.half / far * .5 || !World.sees(p, c)) continue;
    if (t === 11) Enemies.damage(e, 18 + 32 * k, null, null, 'acid');
    else if (t === 10) { e.burn = 4; Enemies.damage(e, 30 + 50 * k, null, null, 'fire'); }
    else if (t === 16) { e.burn = 4; Enemies.damage(e, 12 + 16 * k, null, null, 'fire'); }
    else if (t === 9) e.oiled = 8;
    else if (t === 8) { e.burn = 0; if (!e.T.big) e.stun = Math.max(e.stun, .6); }
  }
  Fx.burst([b.x + b.dx * 3, b.y + 2, b.z + b.dz * 3], 24, { c: MATS[t].rgb, speed: 34, dir: [b.dx, .35, b.dz], wide: .3, life: .6, size: .3, glow: t === 8 || t === 9 ? 0 : 1 });
  tipOnce('splash', 'The pulse throws liquid', 'A blow through a puddle flings it about fifteen cubes ahead. Acid, oil, lava and burning oil do to a monster what they would do to you.');
}
function onBlast(b) {
  if (G.state !== 'play' && G.state !== 'won' && G.state !== 'lost') return;
  if (b.splash) { onSplash(b); return; }
  if (b.gear !== undefined) { if (G.state === 'play') onGear(b); return; }
  if (b.fell !== undefined) {                                  // a giant going over: a crack as it starts, and the ground shakes as it lands
    const far = Math.hypot(b.x - G.player.x, b.z - G.player.z);
    if (b.fell) { Sound.stomp(far * .4); Sound.boom(5, far); G.shake = Math.max(G.shake, clamp(1.2 - far / 90, 0, 1)); Fx.burst([b.x, b.y, b.z], 40, { c: MATS[3].rgb, speed: 26, up: 10, life: .9, size: .4, glow: 0 }); Enemies.noise(b.x, b.z, 120); }
    else Sound.hit('wood', far * .3);
    return;
  }
  // Blasts are wider than the game's number for them (sim.js, BLAST_SCALE). The marshal is hurt as by that number, r0: only the hole grew.
  const P = G.player, c = [P.x, P.y + 5, P.z], d = [c[0] - b.x, c[1] - b.y, c[2] - b.z], far = Math.hypot(...d) || 1, mine = b.r0 || b.r, reach = mine * 2.3 + 3;
  if (G.time - lastBoom > .05) { lastBoom = G.time; Sound.boom(b.r, far); }
  G.shake = Math.max(G.shake, clamp(b.r / 5 * (1 - far / (b.r * 14)), 0, 1.3));
  Marks.blast(b);
  Fx.light([b.x, b.y, b.z], b.r * 8, [3, 1.7, .6], .4);
  Fx.burst([b.x, b.y, b.z], Math.min(50, 12 + b.r * 5), { c: [1, .7, .25], c2: [1, .95, .7], speed: b.r * 10, up: 6, life: .7, size: .3 });
  if (far < reach && G.state === 'play') {
    const k = 1 - far / reach;
    G.hurt(mine * 13 * k * (b.who === 1 ? .5 : b.who === 3 ? 2 : 1), b, 'blast');      // who 3: a wasp's bomb
    P.vx += d[0] / far * 60 * k; P.vz += d[2] / far * 60 * k; P.vy = Math.max(P.vy, 32 * k); if (k > .3) P.ground = false;
  }
  Enemies.blast(b); Enemies.noise(b.x, b.z, 110);
  { const g = LEVEL.generator, far = Math.hypot(b.x - g[0], b.y - g[1], b.z - g[2]); if (far < b.r * 1.6 + 3) hitGenerator(b.r * 22 * (1 - far / (b.r * 1.6 + 3)) + 10); }
  LEVEL.pylons.forEach((q, n) => { const far = Math.hypot(b.x - q[0], b.y - q[1], b.z - q[2]); if (far < b.r * 1.6 + 3) hitPylon(n, b.r * 14 * (1 - far / (b.r * 1.6 + 3)) + 8); });
}
// Pieces of the map that are falling or tumbling hurt whoever they land on.
function crush(moving) {
  if (G.state !== 'play' || !moving) return;
  const P = G.player;
  // How far a point is from the rod between a and b.
  const off = (px, py, pz, k) => {
    const ax = moving[k], ay = moving[k + 1], az = moving[k + 2], dx = moving[k + 3] - ax, dy = moving[k + 4] - ay, dz = moving[k + 5] - az;
    const t = clamp(((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t, pz - az - dz * t);
  };
  for (let k = 0; k < moving.length; k += 8) {
    const r = Math.min(7, moving[k + 6]), v = moving[k + 7];
    if (v < .35) continue;
    for (const e of G.enemies) if ((e.crushAt || 0) < G.time && !e.T.fly && off(e.x, e.y + e.tall / 2, e.z, k) < r + e.half) {
      e.crushAt = G.time + .5; e.crushed = G.time;
      Enemies.damage(e, v * 90 * (e.T.boss ? .15 : 1), null, null);
    }
    if (P.crush <= 0 && off(P.x, P.y + 4.5, P.z, k) < r * .8 + P.half) { P.crush = .6; G.hurt(v * 30, { x: (moving[k] + moving[k + 3]) / 2, z: (moving[k + 2] + moving[k + 5]) / 2 }, 'crush'); }
  }
}

// ---- The journey ----
function newJourney() {
  G.stage = 0; G.opened = false; G.through = false; G.through2 = false; G.over = false; G.bridged = false; G.lit = false; G.endIn = 0; G.rescue = null; G.ship = null; G.downs = 0; G.check = null;
  G.debugRun = !!G.invuln;                                   // a run with invulnerability on at any time sets no records (see finish)
  { const own = !!G.mission; G.has = { cell: false, heavy: false, gun: own, nades: own, belt: own, cutter: G.levelNo > 3 }; }      // level one starts with nothing in hand; the cutter is found on level three and kept after it
  G.doorDown = false; G.gear = LEVEL.gear && !G.mission ? LEVEL.gear.map(() => 0) : []; Story.stop();
  G.gen = { hp: 260, top: 260, hit: 0 };
  G.pylon = LEVEL.pylons.map(() => ({ hp: 120, top: 120, hit: 0 })); G.domeDown = false; G.mechDead = false; G.alarm = { state: 'quiet', t: 0, beep: 0 }; G.took = 0; G.secrets = SECRETS.map(() => false);
  G.nest = LEVEL.nest.map(([x, z, kind], i) => ({ x, z, kind, alive: true, left: 1, brood: i === FIRST_NEST ? 6 : 10, next: 4 }));
  G.posts = POSTS.map(p => ({ p, done: false }));
  G.ambushes = AMBUSHES.map(a => ({ a, done: false }));
  G.checks = CHECKS.map(c => ({ c, done: false }));
  G.cachesOut = false; G.marksNow = null; G.pods = [];
}
newJourney();
// Enemies burst out of the ground in a ring round a spot.
// ---- The rescue ----
// Lighting the beacon calls a ship, and tells everything in the valley where the player is. Enemies come in waves that grow until the
// ship is down on its pad; after that they keep coming until the player is aboard. eta: seconds until it lands. gap: between waves.
// down: how long its descent takes. Each wave is a list of [what, how many].
const RESCUE = { eta: 60, gap: 10, down: 10, later: 11 };       // seconds: until the ship is down, between waves, the ship's descent, between waves once it has landed
G.RESCUE = RESCUE;
const WAVES = [
  [['slinger', 3]],
  [['slinger', 2], ['pyro', 1]],
  [['slinger', 2], ['sniper', 1]],
  [['pyro', 2], ['slinger', 2]],
  [['sniper', 1], ['slinger', 3]],
  [['pyro', 2], ['sniper', 1], ['slinger', 2]],
  [['slinger', 3], ['pyro', 2], ['sniper', 1]]
];
function callRescue() {
  const [x, z] = LEVEL.landing;
  G.rescue = { t: 0, wave: 0, next: 5, landed: false, aboard: false, up: 0, dust: 0 };
  G.ship = { x, z, y: 0, ground: World.floorAt(x, z, 30 + lift1(), 4), yaw: Math.PI, t: 0, air: 1, lean: 0, ramp: 0, shown: false };
  G.check = [LEVEL.console[0] - 9, LEVEL.console[2], 'the beacon'];
  // Whoever is still at a post nearby comes too, a few at a time; posts too far away to matter are stood down to make room.
  for (let k = G.enemies.length - 1; k >= 0; k--) { const e = G.enemies[k]; if (!e.idle) continue; if (Math.hypot(e.x - x, e.z - z) > 150) G.enemies.splice(k, 1); else e.wakeIn = rand(3, 30); }
  for (const o of G.posts) o.done = true;
  say('Beacon lit', 'Rescue is ' + clock(RESCUE.eta) + ' out. Everything in the valley saw that light.', 6);
  Sound.alarm();
}
// ---- Drop pods ----
// Once the beacon is lit nobody walks in: raiders come down in pods, four to a pod at most, and so does the siege mech. A red ring on
// the ground shows where one will land a moment before it does. A raider pod stays where it came down, and is cover for whoever wants it.
const POD = { fall: 1.7, open: .6, high: 150 };
// Somewhere to land: lo to hi cubes from the player, on level open ground with `room` clear all round, off the walls, the pad and the beacon.
function podSpot(lo, hi, room) {
  const P = G.player, F = FORT, [lx, lz] = LEVEL.landing, [bx, bz] = LEVEL.beacon;
  const inFort = (x, z) => x > F.wall + 2 && z > F.north + 2 && z < F.south - 1, home = inFort(P.x, P.z);
  const good = (x, z, near, any) => {
    if (!any && inFort(x, z) !== home) return false;                                                                                // on the player's side of the walls, so that the crew can get at them
    if (Math.abs(x - F.wall - .5) < room + 3 && z > F.north - room - 3 && z < F.south + room + 4) return false;                    // the west wall and its towers
    if (x > F.wall - room - 3 && (Math.abs(z - F.north - .5) < room + 3 || Math.abs(z - F.south - .5) < room + 3)) return false;  // the north and south walls
    if (Math.hypot(x - lx, z - lz) < 15 + room || Math.hypot(x - bx, z - bz) < 9 + room || Math.hypot(x - P.x, z - P.z) < near + room) return false;
    if (Math.abs(x - lx) < 7 + room && z > lz && z < lz + 30) return false;                                                         // the way up the ship's ramp
    if (G.pods.some(p => Math.hypot(x - p.x, z - p.z) < room + p.room + 3)) return false;
    const y = World.floorAt(x, z, 34 + lift1(), 4);
    if (y > 15) return false;
    for (const [a, b] of [[room, 0], [-room, 0], [0, room], [0, -room], [room * .7, room * .7], [-room * .7, -room * .7], [room * .7, -room * .7], [-room * .7, room * .7]]) if (Math.abs(World.floorAt(x + a, z + b, 34 + lift1(), 4) - y) > 2) return false;
    return true;
  };
  for (let n = 0; n < 44; n++) {
    const a = rand(6.283), r = rand(lo, hi) * (n < 25 ? 1 : 1.5), x = Math.floor(clamp(P.x + Math.cos(a) * r, 904, 982)) + .5, z = Math.floor(clamp(P.z + Math.sin(a) * r, 50, 200)) + .5;
    if (good(x, z, n < 30 ? 13 : 9, n >= 32)) return [x, z];
  }
  return null;
}
// Sends a pod down. crew: the kinds of raider in it, or 'mech'. Returns the pod, or null when there is nowhere for it to land.
function dropPod(crew, far) {
  const big = crew === 'mech', room = big ? 9 : 4, at = big ? podSpot(30, 46, room) : far ? podSpot(48, 70, room) : podSpot(20, 38, room);
  if (!at) return null;
  const y = World.floorAt(at[0], at[1], 34 + lift1(), 4), pod = { x: at[0], z: at[1], y, t: 0, crew, big, room, state: 0, yaw: 0, burn: 1, from: [rand(-50, 50), rand(-50, 50)], py: y + POD.high, px: at[0], pz: at[1] };
  G.pods.push(pod);
  G.marks.push({ p: [pod.x, y, pod.z], r: big ? 11 : 5.5, c: [1, .22, .1], t: POD.fall + (big ? .8 : 0) });
  return pod;
}
function podStep(dt) {
  const P = G.player;
  for (const p of G.pods) {
    p.t += dt;
    const fall = POD.fall + (p.big ? .8 : 0), size = p.big ? 2.4 : 1;
    if (p.state === 0) {
      // Down out of the sky on a slant, braking hard at the end.
      const k = clamp(p.t / fall, 0, 1), up = (1 - k) ** 1.6;
      p.px = p.x + p.from[0] * up; p.pz = p.z + p.from[1] * up; p.py = p.y + POD.high * up;
      const far = Math.hypot(p.px - P.x, p.py - P.y, p.pz - P.z);
      Fx.burst([p.px, p.py - 2 * size, p.pz], p.big ? 5 : 2, { c: [1, .6, .2], c2: [.5, .5, .5], speed: 10, up: 14, life: .5, size: .5 * size, glow: 1 });
      Fx.light([p.px, p.py - 3, p.pz], 40 * size, [2.2, 1.2, .5], .1);
      if (k < 1) continue;
      // Down. Whatever was under it is under it still.
      p.state = 1; p.t = 0; p.py = p.y;
      const to = Math.hypot(p.x - P.x, p.z - P.z), reach = p.big ? 12 : 5.6;
      G.cmds.push({ k: 'boom', x: p.x, y: p.y + 1, z: p.z, r: p.big ? 7 : 3.4, who: 2, exact: true }, { k: 'pod', x: p.x, y: p.y - 1, z: p.z, big: p.big });
      if (p.big) G.cmds.push({ k: 'gibs', x: p.x, y: p.y + 8, z: p.z, n: 70, t: 30, v: [0, .3, 0], wide: .8, size: 7 }, { k: 'gibs', x: p.x, y: p.y + 14, z: p.z, n: 40, t: 25, v: [0, .35, 0], wide: .7, size: 6 });
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.z - p.z) < reach - 1 && e.y < p.y + 12) Enemies.damage(e, 9999, [0, -1, 0], [e.x, e.y + e.tall * .5, e.z]);
      if (to < reach && !P.dead) { const a = to > .1 ? [(P.x - p.x) / to, (P.z - p.z) / to] : [1, 0]; P.x = p.x + a[0] * reach; P.z = p.z + a[1] * reach; P.vx += a[0] * 50; P.vz += a[1] * 50; P.vy = Math.max(P.vy, 16); P.ground = false; }
      G.shake = Math.max(G.shake, (p.big ? 1 : .6) * clamp(1.2 - to / 90, 0, 1)); Sound.boom(p.big ? 10 : 6, to); Sound.thump(to);
      Fx.burst([p.x, p.y + 1, p.z], p.big ? 90 : 36, { c: [.62, .58, .5], c2: [.8, .78, .7], speed: p.big ? 46 : 30, up: 8, life: .9, size: .55, glow: 0, g: 6 });
      Fx.light([p.x, p.y + 3, p.z], p.big ? 90 : 50, [2.4, 1.4, .6], .4);
      if (p.big) { const e = Enemies.spawn('mech', null, p.x, p.z); e.born2 = true; e.wait = 2.2; p.mech = e; p.state = 2; }
    } else if (p.state === 1 && p.t > POD.open) {
      // The doors blow off and the crew comes out, one from each side.
      p.state = 2; Sound.door();
      const turn = rand(6.283);
      p.crew.forEach((what, k) => {
        const a = turn + k * 6.283 / Math.max(3, p.crew.length), x = p.x + Math.cos(a) * 6, z = p.z + Math.sin(a) * 6;
        const e = Enemies.spawn('raider', what, x, z); e.born2 = true; e.wait = rand(.2, 1);
        Fx.burst([x, e.y + 4, z], 8, { c: [1, .7, .3], speed: 16, up: 6, life: .4, size: .3, glow: 1 });
      });
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) G.cmds.push({ k: 'gibs', x: p.x + a * 4, y: p.y + 4, z: p.z + b * 4, n: 5, t: 25, v: [a * .45, .15, b * .45], wide: .15, size: 1.5 });
    }
  }
  // A pod that has done its work is only cubes on the map now. The last few are remembered so that the next ones land clear of them.
  while (G.pods.length > 14 && G.pods[0].state === 2) G.pods.shift();
}
// One wave of the rescue: raiders, in pods. Snipers come down farther off, where they have the range.
function sendWave(w) {
  const many = G.hard < 1 ? .7 : G.hard > 1 ? 1.3 : 1, crew = [], back = [];
  for (const [what, count] of w) for (let k = Math.max(1, Math.round(count * many)); k > 0; k--) (what === 'sniper' ? back : crew).push(what);
  let room = MOST_ALIVE + 6 - G.enemies.length - G.pods.reduce((n, p) => n + (p.state < 2 && !p.big ? p.crew.length : 0), 0), sent = 0;
  for (const [list, far] of [[crew, false], [back, true]]) while (list.length && room > 0) {
    const pod = dropPod(list.splice(0, Math.min(4, room)), far);
    if (pod) { room -= pod.crew.length; sent++; }
  }
  if (!sent) return;
  Sound.wave();
  say('', sent > 1 ? 'Drop pods coming down. Watch for the red rings.' : 'A drop pod is coming down. Watch for the red ring.', 3.5);
}
function rescueStep(dt) {
  const R = G.rescue, S = G.ship, P = G.player;
  if (!R) return;
  S.t += dt;
  if (R.aboard) {
    // Up and away, the player inside. The level ends when the ship is clear of the trees.
    R.up += dt;
    const k = smooth(0, 5, R.up);
    shipGun(dt);
    S.ramp = clamp(1 - R.up * 1.5, 0, 1); S.air = clamp(R.up, 0, 1); S.lean = -.18 * k;
    S.y = S.ground + k * k * 70; S.z -= dt * 30 * k * k;
    P.x = S.x; P.z = S.z; P.y = S.y + 3; P.vx = P.vy = P.vz = 0;
    if (R.up < 2.5 && (R.dust -= dt) < 0) { R.dust = .08; dustRing(S, 1 - R.up / 2.5); }
    if (R.up > 3.4) finish(true);
    return;
  }
  R.t += dt;
  // Halfway through the wait the siege mech comes up the hill for the beacon. The ship will not come down under its guns.
  if (!R.mechPod && R.t > RESCUE.eta * .5) {
    R.mechPod = dropPod('mech');
    if (R.mechPod) { say('Siege mech', 'Its pod is coming down. The ship will not land under its guns.', 6); Sound.alarm(); }
  }
  if (R.mechPod && R.mechPod.mech) R.mech = R.mechPod.mech;
  if (R.mech && !R.mech.dead && !G.enemies.includes(R.mech)) R.mech.dead = true;       // gone some other way than by being killed: the ship must not wait on a mech that is not there
  R.held = !!R.mechPod && !(R.mech && R.mech.dead) && !R.landed;
  // While the ship is waiting on the mech the player is told so, and told again now and then.
  if (R.held && R.mech && (R.nag = (R.nag || 0) - dt) < 0) { R.nag = 25; say('Destroy the siege mech', 'The rescue ship will not land while it stands. Follow the marker to it. Acid, a blast or the kinetic pulse strips its armour.', 7); }
  if (R.held) R.t = Math.min(R.t, RESCUE.eta - RESCUE.down - 3);
  const left = RESCUE.eta - R.t;
  if (!R.landed) {
    // The descent: in from the north and high up, then straight down onto the pad.
    S.shown = left < RESCUE.down;
    if (S.shown) {
      const k = clamp(1 - left / RESCUE.down, 0, 1), fall = 1 - (1 - k) * (1 - k);
      S.y = S.ground + (1 - fall) * 130; S.z = LEVEL.landing[1] - (1 - smooth(0, .7, k)) * 120;
      S.air = 1; S.lean = .22 * (1 - smooth(.2, .8, k)); S.ramp = 0;
      if (!R.told) { R.told = true; say('', 'The ship is coming in with its gun running. Clear the pad.', 3.5); Sound.alarm(); }
      if (k > .55 && (R.dust -= dt) < 0) { R.dust = .08; dustRing(S, smooth(.55, 1, k)); }
      Fx.light([S.x, S.y + 2, S.z], 60, [.5, 1.3, 1.6], .12);
    }
    if (left <= 0) {
      R.landed = true; R.next = Math.min(R.next, 6); S.y = S.ground; S.z = LEVEL.landing[1]; S.air = 0; S.lean = 0;
      G.shake = Math.max(G.shake, .8); Sound.boom(9, Math.hypot(P.x - S.x, P.z - S.z)); Sound.door();
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - S.x, e.z - S.z) < 13 && e.y < S.ground + 12) Enemies.damage(e, 9999, [0, -1, 0], [e.x, e.y + e.tall * .5, e.z]);
      const push = Math.hypot(P.x - S.x, P.z - S.z);
      if (push < 11) { P.vx += (P.x - S.x) / (push || 1) * 60; P.vz += (P.z - S.z) / (push || 1) * 60; }
      say('The ship is down', 'Get to the ramp.', 5);
    }
  } else S.ramp = Math.min(1, S.ramp + dt * .9);
  if (S.shown) shipGun(dt);
  // The waves. Too many awake at once and the next one holds back a little.
  if ((R.next -= dt) <= 0) {
    if (R.held || G.enemies.reduce((n, e) => n + (e.idle ? 0 : 1), 0) >= 15) { R.next = 3; return; }     // the mech brings its own help
    sendWave(WAVES[R.landed ? WAVES.length - 3 + R.wave % 3 : Math.min(R.wave, WAVES.length - 1)]);
    R.wave++; R.next = R.landed ? RESCUE.later : RESCUE.gap;
  }
}
// The heavy machine gun under the ship's nose. It finds its own targets, as the ship comes in, on the pad and on the way up: the nearest
// raider it can see. It fires in bursts, and the marshal is never in its way.
const GUN = { reach: 150, turn: 4.5, gap: .09, burst: 1.3, rest: .45, hurt: 13 };
function shipGun(dt) {
  const S = G.ship, g = S.gun ||= { yaw: S.yaw, pitch: 0, look: 0, cool: 0, burst: GUN.burst, kick: 0, who: null, kills: 0 };
  [g.x, g.y, g.z] = Models.point('shuttle', S, 0, [0, -1.4, 13]);
  const o = [g.x, g.y, g.z];
  g.kick = Math.max(0, g.kick - dt * 12); g.cool -= dt;
  if ((g.look -= dt) < 0 || (g.who && g.who.dead)) {
    g.look = .35; g.who = null;
    let far = GUN.reach;
    for (const e of G.enemies) { if (e.dead) continue; const c = Enemies.chest(e), l = Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]); if (l < far && World.sees(o, c)) { far = l; g.who = e; } }
  }
  const e = g.who;
  if (!e) { g.burst = GUN.burst; g.pitch = mix(g.pitch, 0, Math.min(1, dt * 2)); return; }
  const c = Enemies.chest(e), v = [c[0] + (e.vx || 0) * .05 - o[0], c[1] - o[1], c[2] + (e.vz || 0) * .05 - o[2]], flat = Math.hypot(v[0], v[2]), yaw = Math.atan2(v[0], v[2]), pitch = Math.atan2(v[1], flat);
  g.yaw = turnTo(g.yaw, yaw, GUN.turn * dt); g.pitch = turnTo(g.pitch, pitch, GUN.turn * dt);
  if (Math.abs(turnTo(0, yaw - g.yaw, 9)) > .09 || Math.abs(pitch - g.pitch) > .09 || g.cool > 0) return;
  if ((g.burst -= GUN.gap) < 0) { g.burst = GUN.burst; g.cool = GUN.rest; return; }
  g.cool = GUN.gap; g.kick = 1; g.side = -(g.side || 1);
  const cp = Math.cos(g.pitch), f = [Math.sin(g.yaw) * cp, Math.sin(g.pitch), Math.cos(g.yaw) * cp], m = Models.point('shipgun', g, 1, [g.side, 0, 11]), w = .014;
  const d = unit([f[0] + rand(-w, w), f[1] + rand(-w, w), f[2] + rand(-w, w)]), hit = World.ray(m, d, GUN.reach + 30);
  let t = hit ? hit.t : GUN.reach + 30, who = null;
  for (const q of G.enemies) { if (q.dead) continue; const tb = World.hitBox(m, d, q, .3); if (tb >= 0 && tb < t) { t = tb; who = q; } }
  const end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
  if (who) { Enemies.damage(who, GUN.hurt, d, end); if (who.dead) g.kills++; Fx.burst(end, 4, { c: who.T.col, c2: [1, .8, .3], speed: 18, dir: [-d[0], .4, -d[2]], life: .4, size: .24 }); }
  else if (hit) { G.cmds.push({ k: 'shoot', c: hit.c, d, n: hit.n, power: 1.6 }); Fx.burst(end, 3, { c: MATS[hit.m].rgb, speed: 15, dir: [hit.n[0], hit.n[1] + .4, hit.n[2]], life: .45, size: .26, glow: 0 }); }
  Fx.tracer(m, end, [1, .62, .25], .16, .07); Fx.cube(m, .9 + rand(.5), [1, .85, .5], 2); Fx.light(m, 26, [2, 1.4, .6], .07);
  Sound.heavyGun(Math.hypot(m[0] - G.player.x, m[1] - G.player.y, m[2] - G.player.z) * .6);
}
// ---- The crash site ----
// What still burns and sparks about the wreck. None of it is fire that spreads: it is only drawn, so it costs next to nothing.
function crashStep(dt) {
  const P = G.player;
  if (G.mission || Math.hypot(P.x - SHIP.x, P.z - 120) > 170) return;
  for (const q of LEVEL.fires) {
    if (q[1] === null) q[1] = World.floorAt(q[0], q[2], q[4] || 40, 2) + .5;
    const size = q[3], at = [q[0] + rand(-size, size), q[1] + rand(size * .4), q[2] + rand(-size, size)];
    if (Math.random() < dt * 26) Fx.burst(at, 1, { c: [1, .5, .12], c2: [1, .8, .3], speed: 2, up: 7 + size * 2, life: .7, size: .32 * size, g: -6 });
    if (Math.random() < dt * 15) Fx.burst([at[0], at[1] + size * 2, at[2]], 1, { c: [.09, .085, .08], c2: [.16, .15, .14], speed: 2.5, dir: [.5, 0, .2], up: 9, life: 4, size: .36 * size, glow: 0, g: -2 });
    if (Math.hypot(P.x - q[0], P.z - q[2]) < 90) Fx.light([q[0], q[1] + 3, q[2]], 16 + 9 * size, [1.3 + rand(.25), .62, .2], .06);
  }
  // Torn cables in the hold and the reactor room.
  if (Math.random() < dt * 1.1 && Math.hypot(P.x - SHIP.x, P.z - SHIP.z) < 60) {
    const q = pick(LEVEL.sparks);
    Fx.burst(q, 14, { c: [1, .9, .5], c2: [.6, .85, 1], speed: 16, life: .7, size: .15 }); Fx.light(q, 20, [1.5, 1.7, 2.1], .1);
    arc(q, [q[0] + rand(-3, 3), q[1] - rand(1, 4), q[2] + rand(-3, 3)], [.8, .92, 1], .1, .12); Sound.zap(Math.hypot(P.x - q[0], P.z - q[2]) + 50);
  }
}
// The wash of the engines on the ground under the ship.
function dustRing(S, k) {
  for (let n = 0; n < 5; n++) {
    const a = rand(6.283), r = rand(4, 13);
    Fx.burst([S.x + Math.cos(a) * r, S.ground + .5, S.z + Math.sin(a) * r], 2, { c: [.62, .58, .5], c2: [.8, .78, .7], speed: 22 * k, dir: [Math.cos(a), .25, Math.sin(a)], wide: .4, life: .7, size: .5, glow: 0, g: 4 });
  }
}

function ambush(x, z, n, what) {
  for (let k = 0; k < n; k++) {
    const a = rand(6.283), r = rand(24, 34), ex = clamp(x + Math.cos(a) * r, 6, MAPW - 6), ez = clamp(z + Math.sin(a) * r, 6, MAPD - 6);
    const type = RAIDERS.has(what) ? 'raider' : what, e = Enemies.spawn(type, RAIDERS.has(what) ? what : null, ex, ez);
    e.born2 = true; e.wait = rand(.2, .9);
    Fx.burst([e.x, e.y + 1, e.z], 14, { c: MATS[31].rgb, speed: 18, up: 16, life: .7, size: .35, glow: 0 });
    G.cmds.push({ k: 'gibs', x: e.x, y: e.y + 1, z: e.z, n: 5, t: 31, v: [0, .25, 0], wide: .2, size: 1 });
  }
  if (what === 'skitter') Sound.screech(20);
}
const tipOnce = (key, title, text) => { if (!G.seen.has(key)) { G.seen.add(key); G.tips.push({ title, text, t: 0, note: true }); } };
// Hits on the generator: bullets and blasts wear it down, and the gate dies with it.
function hitGenerator(amount) {
  const g = G.gen, c = LEVEL.generator;
  if (g.hp <= 0) return;
  g.hp -= amount; g.hit = 1.5;
  if (g.hp > 0) return;
  G.cmds.push({ k: 'boom', x: c[0], y: c[1], z: c[2], r: 7, who: 1 }, { k: 'gate' });
  Fx.light(c, 60, [.5, 1.6, 2], 1);
  say('The gate is down', 'The way to the beacon is open.', 5);
  Sound.alarm();
}
// The shield's pylons. Bullets do little to a core; a blast, the pulse or electricity does a lot, and so does bringing down what it stands on.
const PYLON_NAMES = ['on the tower', 'in the acid', 'in the cave'];
function hitPylon(n, amount) {
  const p = G.pylon[n], c = LEVEL.pylons[n];
  if (p.hp <= 0) return;
  p.hp -= amount; p.hit = 1.5;
  if (p.hp > 0) return;
  p.hp = 0;
  G.cmds.push({ k: 'boom', x: c[0], y: c[1] - 1, z: c[2], r: 6, who: 1 });
  Fx.light(c, 60, [.5, 1.6, 2], 1); Sound.alarm();
  const left = G.pylon.filter(q => q.hp > 0).length;
  if (left) { say('Pylon down', (3 - left) + ' of 3. The shield still stands.', 4); return; }
  G.domeDown = true; G.cmds.push({ k: 'dome' });
  say('The shield is down', 'The stronghold lies open. So does the beacon inside it.', 6);
}
// Which pylon a cube belongs to, or -1.
G.atPylon = c => LEVEL.pylons.findIndex((p, n) => G.pylon[n].hp > 0 && Math.abs(c[0] - p[0]) < 2.6 && Math.abs(c[2] - p[2]) < 2.6 && Math.abs(c[1] - p[1]) < 5);
G.atGenerator = c => Math.abs(c[0] - LEVEL.generator[0]) < 3 && Math.abs(c[2] - LEVEL.generator[2]) < 3 && Math.abs(c[1] - LEVEL.generator[1]) < 6;
// The nearest pylon still standing. The one in the cave is shown as the bore's mouth until the player is under the ridge.
function pylonGoal(P) {
  let best = null, far = 1e9;
  LEVEL.pylons.forEach((q, n) => { if (G.pylon[n].hp <= 0) return; const l = Math.hypot(q[0] - P.x, q[2] - P.z); if (l < far) { far = l; best = n; } });
  const q = LEVEL.pylons[best];
  if (best === 2 && P.x < LEVEL.bore2[0] + 6) return { p: [LEVEL.bore2[0] + 4, 10, LEVEL.bore2[1]], label: 'Pylon, under the ridge', find: true };
  return { p: [q[0], q[1] + 6, q[2]], label: 'Pylon ' + PYLON_NAMES[best], find: true };
}
// The mech calls for help as it weakens, and the rescue goes on when it is down.
G.mechCalls = (e, rage) => { say('', 'The mech is calling raiders in', 3); sendWave(rage === 1 ? [['slinger', 3]] : [['pyro', 2], ['slinger', 1]]); };
G.mechDown = () => { G.mechDead = true; say('The mech is down', G.rescue && !G.rescue.landed ? 'Nothing covers the pad now. The ship is coming in.' : '', 5); };
// The nearest container that has not been emptied.
function gearGoal(P) {
  let best = null, far = 1e9;
  GEAR.forEach((g, n) => { if (G.has[g.has]) return; const d = gearDoor(n), l = Math.hypot(d[0] - P.x, d[1] - P.z); if (l < far) { far = l; best = { p: [d[0], SHIP.y + 9, d[1]], label: 'Cargo container' }; } });
  return best;
}
// The way through a bore that winds: the marker stands two bends ahead, so that it leads along the tunnel and not into its wall.
function alongBore(line, out, P) {
  let k = 0, far = 1e9;
  line.forEach((q, n) => { const l = Math.hypot(q[0] - P.x, q[2] - P.z); if (l < far) { far = l; k = n; } });
  const q = line[k + 2];
  return q ? { p: [q[0], q[1] + 7, q[2]], label: 'Way through' } : { p: [out[0], 12 + LIFT, out[1]], label: 'Way out' };
}
function director(dt) {
  const P = G.player;
  G.prompt = null; G.goal = null;
  const u = usable();
  if (u) G.prompt = [u[0] ? Keys.short('use') : '', u[1]];
  else if (G.offer && P.alt) G.prompt = [Keys.short('take'), 'Swap the ' + ALTS[P.alt.kind].name + ' for the ' + ALTS[G.offer.kind].name];
  // The stage: the first thing on the list that is not done yet.
  if (P.x > LEVEL.out[0] - 6) G.through = true;
  if (P.x > LEVEL.out2[0] - 6) G.through2 = true;
  if (P.x > rimX(P.z, 1) + 3) G.over = true;                       // on the far side of the gorge, however it was crossed
  if (!G.mission && !G.opened && (Math.abs(P.x - SHIP.x) > 17 || P.z < SHIP.z - SHIP.long - 2)) { G.opened = true; G.intro = false; G.phase = 'out'; }      // out by some other way than the door
  const done = G.mission ? G.mission.done(P) : [G.opened, geared(), !G.nest[FIRST_NEST].alive || G.through, G.through, G.has.cell, G.over, G.gen.hp <= 0, G.domeDown, G.through2, G.lit, !!(G.rescue && G.rescue.landed)];
  let st = 0;
  while (st < STAGES.length - 1 && done[st]) st++;
  if (st !== G.stage) { G.stage = st; say(STAGES[st].title, STAGES[st].hint, 7); }      // soundStep plays the few notes that go with it
  G.stageNow = STAGES[G.stage];
  const S = STAGES[G.stage], c = LEVEL.cell, g = LEVEL.generator, k = LEVEL.console;
  const b1 = LEVEL.bore, b2 = LEVEL.bore2;
  G.goal = G.mission ? G.mission.goal(S, P) : S.id === 'door' ? { p: LEVEL.panel, label: 'Door switch' }
    : S.id === 'gear' ? gearGoal(P)
    : S.id === 'nest' ? { p: [LEVEL.nest[FIRST_NEST][0], 16 + LIFT, LEVEL.nest[FIRST_NEST][1]], label: 'Skitter nest' }
    : S.id === 'pass' ? (P.x < b1[0] + 6 ? { p: [b1[0] + 4, 10 + LIFT, b1[1]], label: 'The worm bore', find: true } : alongBore(BORE, LEVEL.out, P))
    : S.id === 'cell' ? { p: [LEVEL.pod[0], c[1] + 8, LEVEL.pod[1]], label: 'Cargo pod', find: true }
    : S.id === 'gorge' ? (G.bridged ? { p: [LEVEL.span[0], GORGE.west + 6, LEVEL.span[1]], label: 'Drawbridge' } : { p: [LEVEL.winch[0], LEVEL.winch[1] + 12, LEVEL.winch[2] + 8], label: 'Winch house', find: true })
    : S.id === 'gate' ? { p: [g[0], g[1] + 10, g[2]], label: 'Generator', find: true }
    : S.id === 'pylons' ? pylonGoal(P)
    : S.id === 'pass2' ? (P.x < b2[0] + 6 ? { p: [b2[0] + 4, 10 + LIFT, b2[1]], label: 'The last bore', find: true } : alongBore(BORE2, LEVEL.out2, P))
    : S.id === 'beacon' ? { p: [k[0], k[1] + 4, k[2]], label: 'Beacon' } : { p: [LEVEL.landing[0], k[1] + 2, LEVEL.landing[1] + (S.id === 'board' ? 16 : 0)], label: S.id === 'board' ? 'Rescue ship' : 'Landing pad' };
  // A place that has to be found shows on the compass only, until the player is near enough to see it.
  if (G.goal && G.goal.find && Math.hypot(G.goal.p[0] - P.x, G.goal.p[2] - P.z) > 110) G.goal.vague = true;
  // The siege mech: while it stands the ship will not land, so it is the objective, and the marker is on it.
  { const R = G.rescue;
    if (R && R.held && !G.mission) {
      G.stageNow = MECH_STAGE;
      G.goal = R.mech ? { p: [R.mech.x, R.mech.y + 27, R.mech.z], label: 'Siege mech' } : { p: [R.mechPod.x, R.mechPod.y + 12, R.mechPod.z], label: 'Siege mech' };
    } }
  if (G.rescue && G.rescue.aboard) G.goal = null;
  rescueStep(dt); podStep(dt); crashStep(dt); Story.step(dt);
  G.gen.hit = Math.max(0, G.gen.hit - dt);
  if (!G.opened) { G.level = 0; Sound.music(G.state === 'play', 0); return; }

  // Whoever lives near enough is put in place; the rest of the map waits.
  for (const o of G.posts) {
    const [what, x, z, group, more] = o.p;
    if (o.done || Math.hypot(x - P.x, z - P.z) > 190 || G.enemies.length >= MOST_ALIVE + 10 || (more && more.dome && !G.domeDown) || (!G.mission && !G.has.gun && (group === 'first' || group === 'wreck')) || (G.mission && G.mission.waits && G.mission.waits(o.p, P))) continue;      // a mission may hold a post back: decks that lie over one another are near on the map and far on foot
    o.done = true;
    if (more && more.nest !== undefined && !G.nest[more.nest].alive) continue;
    const type = RAIDERS.has(what) ? 'raider' : what;
    Enemies.spawn(type, RAIDERS.has(what) ? what : null, x, z, { x, z, group, hold: more && more.hold, nest: more ? more.nest : undefined, from: more && more.from, top: more && more.top });
  }
  if (!G.cachesOut) { G.cachesOut = true; for (const [kind, x, z, from] of CACHES) G.pickups.push({ kind, x, y: World.floorAt(x, z, from || 40 + lift1(), 4) + 1, z, t: rand(6) }); }
  for (const o of G.ambushes) { const [x, z, r, n, what] = o.a; if (!o.done && Math.hypot(x - P.x, z - P.z) < r) { o.done = true; ambush(P.x, P.z, n, what); } }
  // Checkpoints are taken in passing, when nothing is on the player's heels.
  for (const o of G.checks) {
    const [x, z, name] = o.c;
    if (o.done) continue;
    if (Math.hypot(x - P.x, z - P.z) < 18) o.reached = true;
    if (!o.reached || G.enemies.some(e => !e.idle && e.far < 45)) continue;
    o.done = true; G.check = o.c;
    // (The place is only remembered for the end screen now: nobody comes back at a checkpoint.)
  }
  if (G.mission) { G.mission.tick(dt, P); return; }           // everything below belongs to level one
  G.pylon.forEach((p, n) => { p.hit = Math.max(0, p.hit - dt); if (p.hp > 0 && G.marksNow && G.marksNow[NEST_N + n] !== undefined && G.marksNow[NEST_N + n] < .85) hitPylon(n, 999); });      // its core has shifted or broken: what it stood on gave way, or something fell on it
  // The alarm on the way up to the stronghold: once anyone there has seen the player it rings, and if its lamp is still whole
  // when it has rung out, the fort sends more.
  { const A = G.alarm, lamp = G.marksNow ? G.marksNow[NEST_N + 3] : undefined, q = LEVEL.alarm;
    if (A.state !== 'dead' && lamp !== undefined && lamp < .6) { if (A.state === 'ringing') say('Alarm silenced', 'The stronghold heard nothing.', 3.5); A.state = A.state === 'spent' ? 'spent' : 'dead'; }
    if (A.state === 'quiet' && G.enemies.some(e => e.post && e.post.group === 'hill' && !e.idle && !e.dead)) { A.state = 'ringing'; A.t = 12; say('Alarm', 'The red lamp on the mast is calling the stronghold. Shoot it out.', 4.5); }
    if (A.state === 'ringing') {
      A.t -= dt;
      if ((A.beep -= dt) < 0) { A.beep = 1.2; Sound.alarm(); Fx.light(q, 46, [2.2, .3, .2], .35); }
      if (A.t <= 0) {
        A.state = 'spent'; say('The alarm got through', 'More are coming down from the stronghold.', 4.5);
        for (const what of ['sniper', 'pyro', 'slinger', 'slinger', 'slinger']) { const e = Enemies.spawn(RAIDERS.has(what) ? 'raider' : what, RAIDERS.has(what) ? what : null, 922 + rand(-4, 4), 120 + rand(-8, 8)); e.born2 = true; e.wait = rand(.3, 1.4); }
      }
    }
  }
  SECRETS.forEach(([x, z, r, name, loot], k) => {
    if (G.secrets[k] || Math.hypot(P.x - x, P.z - z) > r) return;
    G.secrets[k] = true; Sound.sting('secret');
    say('Secret found', name + '. ' + G.secrets.filter(Boolean).length + ' of ' + SECRETS.length + '.', 4);
    loot.forEach((kind, n) => G.drop(kind, P.x + (n ? 3 : -3), P.y + 1, P.z));
  });
  // The nest: a mound whose brood is burned out is dead. A live one keeps hatching skitters while the player is about.
  const marks = G.marksNow;
  G.nest.forEach((n, i) => {
    if (!n.alive) return;
    if (marks && marks[i] !== undefined) n.left = marks[i];
    const far = Math.hypot(n.x - P.x, n.z - P.z);
    if (i === FIRST_NEST && !G.has.gun) return;                   // the mound by the ship lies quiet until the gun is found
    if (far < 60) {
      if (n.kind === 0) tipOnce('nest', 'Nest mound', 'Skitters hatch here. Its dry husk burns, and the fire eats its way in to the brood. Light it from as far off as you like: a flame, a spark, a blast, or a gun run hot.');
      else if (n.kind === 1) tipOnce('nest1', 'Acid blister', 'Spitters hatch here. The brood sits on an island in a pool of acid. Light the rim of husk, or the island itself, and the fire crosses to it. A bolt of electricity in the pool hurts everything standing in it.');
      else tipOnce('nest2', 'Hive', 'Flyers hatch here. A fuse of husk shows at the foot of the spire: fire climbs it to the hive. Or shoot the hive itself with a hot gun, or cut the bone through and bring it down.');
    }
    if (n.left < .5) {
      n.alive = false;
      const dead = G.nest.filter(m => !m.alive).length;
      say(NESTS[n.kind].name + ' destroyed', dead === NEST_N ? 'That was the last of the nests.' : dead + ' of ' + NEST_N + '. The others will keep hatching.', 4);
      Sound.pickup(); G.drop(dead % 2 ? 'ammo' : 'medkit', n.x + 11, World.floorAt(n.x + 11, n.z, 40 + lift1(), 4) + 1, n.z);
      for (const e of G.enemies) if (e.post && e.post.nest === i && e.idle) e.wakeIn = rand(.2, 1.5);
      return;
    }
    if (far > 130 || n.brood <= 0 || (n.next -= dt) > 0) return;
    n.next = far < 70 ? 5 : 9;
    if (G.enemies.filter(e => e.post && e.post.nest === i).length >= 4 || G.enemies.length >= MOST_ALIVE) return;
    const a = rand(6.283), e = Enemies.spawn(NESTS[n.kind].hatch, null, n.x + Math.cos(a) * 10, n.z + Math.sin(a) * 10, { x: n.x + Math.cos(a) * 13, z: n.z + Math.sin(a) * 13, group: 'nest' + i, nest: i });
    e.born2 = true; n.brood--;
    if (far < 75) e.wakeIn = rand(.3, 1);
  });
  // Things worth knowing, said once when the player first comes near one.
  if (P.x > 322 && P.x < 530) tipOnce('wood', 'The Ironwood', 'A tree with a collar of leaves low on its trunk is full of sap that burns. Red bulbs go off like a charge. The pale green ones are full of water.');
  if (Math.hypot(P.x - LEVEL.bore[0], P.z - LEVEL.bore[1]) < 40) tipOnce('bore', 'The worm bore', 'Whatever made it is long dead: those hoops of bone are its ribs. The crystals inside give light. Something smaller lives down there now.');
  if (P.x > 336) tipOnce('loads', 'Hanging loads', 'Cargo from the crash is caught in some trees. Cut the red strap and it comes down on whatever is under it.');
  if (Math.hypot(P.x - LEVEL.pod[0], P.z - LEVEL.pod[1]) < 34) tipOnce('pod', 'The landslide', 'Bullets dig earth slowly. A grenade, a blast pod or the kinetic pulse (' + Keys.name('melee') + ') shifts it faster.');
  // The first time each kind of enemy is seen close enough to matter, a note says what it is.
  if (!G.tips.length) for (const e of G.enemies) {
    if (e.idle || e.dead || !e.sees || e.far > 110) continue;
    const key = TIPS[e.kind] ? e.kind : e.type;
    if (!TIPS[key] || G.seen.has('foe-' + key)) continue;
    G.seen.add('foe-' + key); G.tips.push({ title: TIPS[key][0], text: TIPS[key][1], t: 0, note: false });
    if (e.type === 'raider' && key !== 'raider' && !G.seen.has('foe-raider')) { G.seen.add('foe-raider'); G.tips.push({ title: TIPS.raider[0], text: TIPS.raider[1], t: 0, note: false }); }
    break;
  }
  if (P.x > 714 && P.x < 840) tipOnce('bones', 'The boneyard', 'The worm died here. Its ribs lie in a line that ends where it went under the last ridge.');
  if (G.has.cell && !G.over && P.x > rimX(P.z, -1) - 46) tipOnce('gorge', 'The gorge', 'Too wide and too high to jump. The winch house upstream extends the bridge. The dead giants at the narrows lean over the gap: cut one through at the foot. Or go down the gully to the south and freeze a way to the far ledge.');
  if (Math.hypot(P.x - LEVEL.bore2[0], P.z - LEVEL.bore2[1]) < 30) tipOnce('fall', 'The cave-in', 'Earth has come down across the bore. The kinetic pulse (' + Keys.name('melee') + ') digs through it, and so does a grenade.');
  if (P.x > 560) tipOnce('camp', 'The raider camp', 'The generator shed has metal walls and a wooden door. Wood can be shot through, or burned.');
  // How busy the music is.
  const awake = G.enemies.reduce((n, e) => n + (e.idle ? 0 : 1), 0), heat = clamp(awake ? .3 + awake / 12 : 0, 0, 1);
  G.level = mix(G.level || 0, heat, Math.min(1, dt * .8));
  Sound.music(G.state === 'play', G.level);
}

// ---- One frame ----
const sharp = (() => {                         // lowers the picture's resolution when frames come slowly, and raises it again
  let scale = 1, gaps = [], sum = 0, slow = 0, quiet = 1500, hold = 0, clockT = 0;
  return {
    get scale() { return scale; }, fps: 60, rest() { gaps = []; sum = slow = 0; quiet = 1000; },
    frame(gap) {
      clockT += gap;
      if (quiet > 0) { quiet -= Math.min(gap, 250); return; }
      gaps.push(gap); sum += gap;
      if (gaps.length < 30 && !(sum > 1200 && gaps.length >= 4)) return;
      const ms = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      gaps = []; sum = 0; this.fps = 1000 / ms;
      if (ms > 24) { if ((++slow >= 2 || ms > 50) && scale > .3) { scale = Math.max(.3, scale * Math.max(.5, Math.sqrt(17 / ms))); slow = 0; hold = clockT + 6000; } }      // very slow frames: act at once
      else { slow = 0; if (scale < 1 && ms < 18 && clockT > hold) { scale = Math.min(1, scale * 1.12); hold = clockT + 2500; } }
    }
  };
})();
// What the game tells the sound each frame: whether the big fight is on, how the marshal is, and whether there is a roof overhead.
// It also plays the few notes for an objective done and for a boss arriving or going down, for every level alike.
const ROOF = [[0, 1, 0], [.57, .82, 0], [-.57, .82, 0], [0, .82, .57], [0, .82, -.57], [.87, .5, 0], [-.87, .5, 0], [0, .5, .87], [0, .5, -.87]];
const heard = { boss: null, stage: 0, roofIn: 0, under: 0 };
function soundStep(dt, playing) {
  const P = G.player;
  if (playing) {
    const b = G.enemies.find(e => (e.T.boss || e.T.theme === 'boss') && !e.dead && !e.idle) || null;
    if (b && !heard.boss) Sound.sting('boss'); else if (heard.boss && !b && heard.boss.dead) Sound.sting('bossDown');
    heard.boss = b; Sound.boss(!!b);
    if (G.stage > heard.stage && G.time > 1) Sound.sting('objective');
    heard.stage = G.stage;
    Sound.vital(P.dead ? 1 : P.hp / 100);
    // Under a roof the air of a place changes. Nine looks upward, now and then; most must agree before it counts as indoors or as out.
    if ((heard.roofIn -= dt) <= 0) {
      heard.roofIn = .4;
      let n = 0; const o = [P.x, P.y + P.tall + .5, P.z];
      for (const d of ROOF) if (World.ray(o, d, 100)) n++;
      if (n >= 8) heard.under = 1; else if (n <= 5) heard.under = 0;
      Sound.inside(heard.under);
    }
  } else if (G.state !== 'pause') { heard.boss = null; heard.stage = G.stage; heard.under = 0; Sound.boss(false); Sound.vital(1); Sound.inside(0); }
}
const scratch = new Float32Array(16 * 12), NONE = [0, 0, 0, 0];
let last = 0, fieldAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last, dt = Math.min(.05, gap / 1000), now0 = performance.now();
  last = now;
  if (!World.vox || Render.lost) { sharp.rest(); return; }
  const playing = G.state === 'play';
  soundStep(dt, playing);
  if (playing || G.state === 'won' || G.state === 'lost') {
    G.time += playing ? dt : 0;
    G.beamNear = 1e9;
    playerStep(dt);
    if (G.player.aboard && G.ship) watchShip(dt); else camera(dt);
    G.aim = aimAt();
    if (playing) { Enemies.update(dt); director(dt); } else if (G.state === 'won' && G.rescue && G.rescue.aboard) rescueStep(dt);      // the ship keeps climbing behind the end screen
    shotsStep(dt);
    Sound.beam(G.beamNear < 1e8 && playing ? G.beamNear : -1);
    Fx.update(dt); Marks.update();
    G.shake = Math.max(0, G.shake - dt * 2.2);
    G.hitMark = Math.max(0, G.hitMark - dt);
    G.flashHurt = Math.max(0, (G.flashHurt || 0) - dt * 1.4); G.flashShield = Math.max(0, (G.flashShield || 0) - dt * 2.5);
    for (let k = G.dirs.length - 1; k >= 0; k--) { const d = G.dirs[k]; if (d.from && d.from.x !== undefined) { d.x = d.from.x; d.z = d.from.z; } if ((d.t -= dt * .7) <= 0) G.dirs.splice(k, 1); }
    if (G.msg && (G.msg.t += dt) > G.msg.dur) G.msg = null;
    if (G.tips.length && (G.tips[0].t += dt) > 8) G.tips.shift();
    // Warnings on the ground: where the acid, the bomb or the brute is about to be.
    for (let k = G.marks.length - 1; k >= 0; k--) {
      const m = G.marks[k], blink = .7 + .5 * Math.sin(G.time * 18);
      if ((m.t -= dt) <= 0) { G.marks.splice(k, 1); continue; }
      if (m.line) for (let q = 6; q < m.line[4]; q += 3.5) { const x = m.line[0] + m.line[2] * q, z = m.line[1] + m.line[3] * q; Fx.cube([x, World.floorAt(x, z, Math.min(MAPH - 4, m.y + 8), 2) + .3, z], .4, m.c, blink); }
      else for (let q = 0; q < 14; q++) { const a = q * .449 + G.time * 1.5, x = m.p[0] + Math.cos(a) * m.r, z = m.p[2] + Math.sin(a) * m.r; Fx.cube([x, World.floorAt(x, z, Math.min(MAPH - 4, Math.floor(m.p[1]) + 8), 2) + .3, z], .38, m.c, blink); }
    }
    // The way to the player, worked out a little each frame.
    G.field.work(900);
    const P = G.player;
    if (!G.field.busy && G.time - fieldAt > .3 && (P.ground || P.wet > .3)) { fieldAt = G.time; G.field.start(P.x, P.y + 1, P.z); }
    if (G.cmds.length || playing) { tell({ cmds: G.cmds, walkers: [[P.x, P.y, P.z, P.half, P.tall]] }); G.cmds = []; }
  } else if (G.state === 'title') orbit(now / 1000);
  else camera(0);

  G.ms = mix(G.ms || 0, performance.now() - now0, .05);
  if (playing) sharp.frame(gap); else sharp.rest();
  G.scale = sharp.scale;
  const k = G.fixed || Math.min(devicePixelRatio || 1, 1.5) * sharp.scale * (G.res || 1);     // G.fixed: a set size, for measuring
  const w = Math.max(2, Math.round(view.clientWidth * k)), h = Math.max(2, Math.round(view.clientHeight * k));
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  // New cubes go to the graphics card. After a big load (fire and smoke over a wide area) the next one waits a frame, which halves the traffic.
  if (fresh) { if (Render.sent > 1e6 && !waited) waited = true; else { Render.upload(World.vox, info, changed); changed.clear(); fresh = waited = false; } }

  Lights.near(cam.eye); Motes.update(Math.min(dt, .1), cam.eye);
  const P = G.player, eye = cam.eye, seen = b => (b.x - eye[0]) * cam.f[0] + (b.y - eye[1]) * cam.f[1] + (b.z - eye[2]) * cam.f[2] > -12;
  const blobs = [], inGame = G.state !== 'title';
  if (inGame && !P.dead && !P.aboard) blobs.push([P.x, P.y + 1, P.z, 2.4, 'hero', P.low > .5 ? 5 : 8]);
  if (G.ship && G.ship.shown && G.ship.y - G.ship.ground < 60) blobs.push([G.ship.x, G.ship.ground + 1, G.ship.z, 11]);
  for (const p of G.pods) if (p.state === 0 && p.py - p.y < 60) blobs.push([p.x, p.y + 1, p.z, p.big ? 9 : 4]);
  const near = G.enemies.filter(seen).sort((a, b) => a.far - b.far);
  for (const e of near) blobs.push([e.x, e.y + 1, e.z, e.T.blob, e.model, e.tall || e.T.tall]);
  Fx.build(cam);
  // Everybody and everything that moves: once as the sun sees them, for their shadows, and once for the picture.
  const figures = (put, who) => {
    for (const p of G.pods) if (p.state === 0) put('droppod', Models.mats('droppod', { x: p.px, y: p.py, z: p.pz, yaw: 0, t: p.t, burn: 1 }, scratch, p.big ? 2.4 : 1), NONE, 1, 1);
    if (G.ship && G.ship.shown) put('shuttle', Models.mats('shuttle', G.ship, scratch), NONE, 1, 1);
    if (G.ship && G.ship.shown && G.ship.gun) put('shipgun', Models.mats('shipgun', G.ship.gun, scratch), NONE, 1, 1);
    const body = G.has.cutter && P.gun === 0 ? 'herocut' : G.has.gun || P.gun === 1 ? 'hero' : 'bare';
    if (inGame && !P.dead && !P.aboard) put(body, Models.mats(body, posed(), scratch), G.flashHurt > .5 ? [1, .2, .1, .3] : G.flashShield > .3 ? [.3, .6, 1, G.flashShield * .5] : NONE, P.lit, clamp((cam.back - 3) / 5, .25, 1), cam.back > 9);
    for (const e of who) put(e.model, Models.mats(e.model, e, e.mats), [e.flashC[0], e.flashC[1], e.flashC[2], e.flash * .75], e.lit, clamp((G.time - e.born) * 2.5, .1, 1));
    for (const p of G.pickups) put(p.kind, Models.mats(p.kind, { x: p.x, y: p.y + .6 + Math.sin(p.t * 3) * .5, z: p.z, yaw: p.t * 1.5 }, scratch), NONE, 1);
    for (const s of G.shots) {
      const m = s.kind === 'grenade' ? 'grenade' : s.kind === 'belt' ? s.what : s.kind === 'bomb' ? 'bomb' : s.kind === 'slug' ? 'rock' : s.kind === 'pod' ? 'ammo' : null;
      if (m) put(m, Models.mats(m, { x: s.x, y: s.y, z: s.z, yaw: s.life * 9 }, scratch, s.kind === 'pod' ? 2.4 : s.kind === 'slug' ? .7 : 1), NONE, 1);
    }
  };
  const mid = [eye[0] + cam.f[0] * 42, eye[1] - 8, eye[2] + cam.f[2] * 42];
  if (Render.sunny(sharp.scale > .5 ? mid : null)) figures(Render.cast, G.enemies.filter(e => Math.abs(e.x - mid[0]) < 90 && Math.abs(e.z - mid[2]) < 90));
  // Behind the title and the end screen everything but the ship or the marshal goes soft, as through a lens. Never in play.
  const ending = !$('end').hidden;
  G.soft = !inGame ? 1 : ending ? Math.min(1, (G.soft || 0) + .03) : 0;
  if (!inGame) { const h = World.ray(eye, cam.f, 160), t = h ? h.t : 90; G.sharpAt = G.sharpAt ? mix(G.sharpAt, t, .04) : t; }      // what the title's camera looks at
  Render.focus(!inGame ? G.sharpAt : Math.hypot(P.x - eye[0], P.y + 5 - eye[1], P.z - eye[2]), G.soft);
  Render.begin(cam, w, h, now / 1000, sharp.scale > .5, blobs, Fx.lamps(eye, 6), sharp.scale > .75);      // when frames come slowly the mirrors go first, then the shadows
  figures(Render.draw, near);
  Render.boxes(Fx.data, Fx.count);
  Render.end();
  Hud.draw(dt, sharp.fps);
  G.ms2 = mix(G.ms2 || 0, performance.now() - now0, .05);
}
show('menu');
if (typeof ARRIVE === 'undefined' || !ARRIVE || !(ARRIVE.level > 1)) connect();      // any other level starts its own map, in arrive()
requestAnimationFrame(frame);
// The page was loaded again to change level (see setLevel): go to the level that was asked for, with what the player carried.
function arrive(a) {
  if (!a) return;
  Sound.start();                                              // the sound was on before the page loaded again: most browsers let it carry on without another click
  if (a.save) { Save.restore(a.save); G.invuln = Save.debug.god; campaign(); }      // the campaign rode along, where the browser keeps nothing itself
  const o = a.set;                                            // the settings too, where the browser does not keep them itself
  if (o) { if (o.vol >= 0) { Sound.volume = o.vol; $('vol').value = o.vol * 100; } if (o.mus >= 0) { Sound.musicVolume = o.mus; $('mus').value = o.mus * 100; } if (o.sens) { G.sens = o.sens; $('sens').value = o.sens * 100; } if (o.hard) setHard(o.hard); if (o.fine === false) setFine(false); if (o.detail === false) setDetail(false); Looks.set(o.looks); if (o.res) { G.res = o.res; $('res').value = o.res * 100; } }
  if (a.level > 1 && MISSIONS[a.level]) setLevel(a.level, a.carry, a.menu); else if (a.level > 1) connect();
  else if (!a.menu) show('title');                            // level one, picked while another level's map was up
}

// For tests and for trying things out from the console.
window.GAME = {
  missions: MISSIONS, setLevel, arrive, tipOnce, MATS,
  G, cam, begin, restart, revive, pause, finish, say, choose, toTitle, hitGenerator, hitPylon, ambush, jump, setGod, campaign,
  spawn: (what, x, z) => Enemies.spawn(RAIDERS.has(what) ? 'raider' : what, RAIDERS.has(what) ? what : null, x, z),
  fire: on => { fireHeld = on; }, key: (code, on) => { on ? keys.add(code) : keys.delete(code); },
  use, pulse: melee, grenade, melee, vent, take, swap, tell, shock, ALTS, get free() { return free; }, set free(v) { free = v; }
};
})();
