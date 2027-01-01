// Level four: where things are on Pale Anchor, an asteroid of ice with an old ice mine on it. The Meridian has put down here
// to take on water. The page loads this beside level.js (every name here ends in 4, to keep clear of the other levels'), and it
// is joined in front of level4.js and sim.js for the worker that builds the map. The map is square and twice as high as levels
// one and two: 512 x 128 x 512. x runs west to east, z north to south, y is up.
//
// The way through it is a five-pointed star. In the middle is the Well, a crater lake under ice, where the
// rime queen sits among her nests. Five places stand round it, each in a valley of its own, with a spoke of glacier between each
// two, so that the way from one to another leads past her every time:
//   north        the Landing: the Meridian
//   south-west   the Engineer's Shop: the ember cage
//   east         the Core Drill, under an avalanche: the ember, a core of live rock brought up from deep down
//   west         the Heating Plant, frozen over and guarded by sleepers: the furnace
//   south-east   the Pump House: three pumps, the switch, the water pipes, and the manifold of the heat pipes that run to every building
// and then north again to the ship.

// Heights, each the first cube of air. rock: below this the asteroid is rock, from here up it is glacier ice, which melts.
// ground: the open ice. lakeBed, lakeIce, lakeTop: the floor of the Well, the lower cube of its lid, and the first air over that.
const BASE4 = { rock: 44, ground: 62, bowl: 56, lakeBed: 46, lakeIce: 54, lakeTop: 56, high: 84, spoke: 100, ridge: 118 };

const LAKE4 = { x: 256, z: 256, r: 46, shore: 60 };                        // the Well, and how far out its beach reaches
const BOWL4 = { x: 256, z: 90, hx: 52, hz: 46, r: 18 };                    // the hollow the ship stands in
// The spokes: walls of glacier from near the Well out to the edge of the map. deg: which way, from east towards south.
const SPOKES4 = [-54, 18, 90, 162, 234].map(deg => { const a = deg * Math.PI / 180; return { c: Math.cos(a), s: Math.sin(a) }; });
const SPOKE4 = { from: 112, thin: 10, thick: 25 };                         // where they start, and half their width there and at the map's edge
// Level ground under the buildings: [x0, x1, z0, z1].
const YARDS4 = { camp: [118, 212, 378, 460], plant: [42, 132, 160, 240], drill: [368, 462, 164, 230], pumps: [300, 396, 364, 440] };

// Each building: the outside of its walls, how high the walls stand, and its doorway (side, first and last cube).
const HOUSES4 = {
  shop: { x0: 122, x1: 162, z0: 384, z1: 420, high: 15, door: ['e', 398, 406] },
  bunks: { x0: 172, x1: 206, z0: 428, z1: 454, high: 12, door: ['n', 184, 192] },
  plant: { x0: 52, x1: 108, z0: 170, z1: 230, high: 24, door: ['e', 197, 205] },
  drill: { x0: 406, x1: 456, z0: 174, z1: 220, high: 18, door: ['w', 193, 201] },
  pumps: { x0: 322, x1: 370, z0: 404, z1: 436, high: 15, door: ['n', 342, 350] }
};
const HEARTH4 = { x0: 70, x1: 90, z0: 176, z1: 190, fire: [76, 84, 183, 188], ice: [67, 93, 191, 195, 12] };      // the furnace, the hollow in its south face where the fire lies, and the ice that has grown over that face (x0, x1, z0, z1, how high)
const DOOR_ICE4 = { x0: 105, x1: 110, z0: 195, z1: 207, high: 14 };        // the plug of ice in the plant's doorway
const TRAY4 = { x: 424, z: 197 };                                          // the drill's core tray: the ember lies in it, as it came up
const DERRICK4 = { x: 442, z: 197, top: 117, bore: 3, lava: 42 };          // the drill: its derrick stands over the bore and out through the roof and the ice
// The avalanche over the drill house: how high the snow-ice lies over the plain. It came down off the east ridge.
const SLIDE4 = { x0: 382, x1: 486, z0: 146, z1: 246, full: 410, high: 26, top: 38 };
// The pumps, in the open yard in front of their house: [x, z] of the middle of each.
const PUMPS4 = [[318, 382], [346, 382], [374, 382]], PUMP4 = { half: 4, high: 11 };

// The pipes. Each run: [axis, x, y, z of its first cube, length]. They are two cubes thick.
const PIPES4 = [
  ['y', 290, 47, 284, 19], ['x', 290, 66, 284, 58], ['z', 346, 66, 284, 98],      // the intake: up out of the Well, east, and south to the middle pump
  ['x', 312, 71, 387, 64], ['y', 312, 71, 387, 5],                               // the header behind the three pumps, over a man's head, and up
  ['z', 312, 74, 204, 184], ['x', 262, 74, 204, 52], ['z', 262, 74, 123, 83]      // and the long pipe to the ship, overhead
];
// The heat pipes, overhead: from the plant to the pump house, and from there to the shop and the drill. They warm up from the plant
// outward when the furnace is lit, and stay warm: a lamp every so often shows how far the heat has got. Same form as the others.
const HEAT4 = [
  ['x', 104, 76, 214, 64], ['z', 166, 76, 216, 138], ['x', 168, 76, 352, 166], ['z', 332, 76, 354, 52],      // plant to pump house
  ['z', 150, 76, 354, 32], ['x', 152, 76, 352, 16],                            // to the shop
  ['z', 338, 76, 208, 144], ['x', 340, 76, 208, 68]                            // and to the drill
];
const JOINTS4 = [[322, 66, 284, 'x'], [346, 66, 314, 'z'], [346, 66, 346, 'z']];      // the intake's three joints, which freeze

// The Meridian, as she stood on the dunes of level three and cube for cube. She is built as she lay there and turned half round:
// her bow points west, and the breach that was in her north side is in her south side here, toward the Well. Her back is set into the ridge.
// x0 to roof, door and gap are in her own numbers, as level three has them; turnX and turnZ turn those into the map's.
const SHIP4 = { x0: 184, x1: 304, zc: 460, dx: -696, dy: 46, dz: 332, floor: 58, roof: 76, door: [252, 261], gap: [452, 467], turnX: 500, turnZ: 535 };
const shipHalf4 = x => x - SHIP4.dx < 900 ? 48 : Math.round(48 - (x - SHIP4.dx - 900) * 26 / 100);      // half her width at x (her own x)
const inShip4 = (x, z) => { const X = SHIP4.turnX - Math.floor(x), Z = SHIP4.turnZ - Math.floor(z); return X >= SHIP4.x0 && X < SHIP4.x1 && Z >= SHIP4.zc - shipHalf4(X) && Z < SHIP4.zc + shipHalf4(X); };

// The nests: mounds of husk round the Well. The first three stand there from the start; she makes another each time the marshal
// finishes a piece of the work. [x, z].
const NESTS4 = [[208, 224], [300, 218], [246, 318], [190, 268], [272, 194], [300, 306], [216, 304], [236, 190], [194, 246]];
const NEST4 = { r: 7.2, core: 5.2 };
// The sleepers: each stands in a hollow inside a block of clear ice. [x, first cube of air under it, z, whose guard].
const SLEEP4 = [[122, 62, 184, 'plant'], [122, 62, 220, 'plant'], [99, 62, 182, 'plant'], [99, 62, 221, 'plant'], [60, 62, 200, 'plant'], [416, 62, 183, 'drill'], [416, 62, 211, 'drill']];
const POD4 = { half: 4, high: 13 };
// Where rime crawlers come up: pits in the ice. [x, z, group].
const BURROWS4 = [[256, 196, 'well'], [204, 282, 'well'], [310, 262, 'well'], [262, 318, 'well'], [190, 226, 'well'],
  [290, 350, 'pump'], [400, 404, 'pump'], [306, 430, 'pump'], [380, 352, 'pump'],
  [216, 140, 'ship'], [300, 144, 'ship'], [256, 160, 'ship'], [140, 196, 'west'], [134, 226, 'west'], [396, 176, 'east'], [388, 222, 'east']];
// Low bergs: lumps of glacier to go round, hide behind and climb. [x, z, half its width, half its depth, how high].
const BERGS4 = [[176, 196, 12, 8, 15], [214, 168, 8, 11, 12], [300, 172, 10, 7, 13], [352, 224, 9, 13, 16], [338, 262, 7, 8, 11], [300, 342, 9, 7, 12], [216, 346, 12, 8, 15], [168, 306, 9, 12, 14], [156, 250, 8, 9, 11],
  [150, 332, 11, 9, 14], [226, 388, 8, 12, 15], [110, 366, 12, 8, 12], [384, 344, 9, 7, 11], [408, 420, 11, 14, 18], [344, 160, 12, 10, 18], [396, 128, 14, 11, 20], [140, 150, 11, 9, 14], [96, 256, 12, 9, 13], [52, 262, 10, 12, 16], [182, 392, 7, 8, 10], [360, 200, 7, 8, 12], [424, 262, 12, 8, 14], [300, 462, 14, 9, 16]];
// Things to hide behind and break: [kind, x, z, height if not the open ground, turned?]. x, z is the corner.
const COVER4 = [
  ['crate', 226, 134], ['crate', 274, 132], ['barrel', 286, 138], ['serac', 236, 156], ['serac', 282, 164], ['sled', 250, 142],
  ['serac', 196, 200], ['serac', 222, 196], ['serac', 318, 236], ['serac', 322, 280], ['serac', 284, 326], ['serac', 226, 330], ['serac', 180, 288], ['serac', 176, 232], ['serac', 290, 186],
  ['crate', 168, 390], ['barrel', 168, 412], ['sled', 176, 414], ['crate', 210, 418], ['pipes', 128, 424], ['serac', 196, 372], ['serac', 154, 372], ['crate', 120, 440], 
  ['crate', 114, 234], ['barrel', 128, 204], ['serac', 138, 212], ['serac', 130, 166], ['crate', 124, 174], ['pipes', 66, 235], 
  ['serac', 366, 158], ['crate', 370, 212],  ['serac', 380, 168], ['serac', 372, 232], ['sled', 366, 174],
  ['crate', 330, 366], ['crate', 358, 364], ['barrel', 304, 372],  ['crate', 302, 396], ['crate', 386, 394], ['pipes', 372, 412], ['serac', 320, 336], ['serac', 362, 338], ['serac', 308, 356], ['barrel', 316, 412],
  ['barrel', 236, 240, 56], ['barrel', 276, 240, 56], ['barrel', 236, 274, 56], ['barrel', 274, 276, 56], ['barrel', 256, 222, 56], ['barrel', 254, 290, 56]
];
// Three things off the way: [x, height, z, how near, what it is, what lies there].
const SECRETS4 = [
  [256, 110, 444, 10, 'The surveyors\' cairn, on top of the south wall', ['bomber', 'medkit']],
  [118, BASE4.ground, 300, 5, 'A survey hut the glacier swallowed, inside the west wall', ['arc', 'ammo']],
  [470, BASE4.high, 112, 9, 'The slide watchers\' lookout, in the north-east corner', ['freezer', 'medkit']]
];
const MESA4 = { x0: 452, x1: 488, z0: 92, z1: 130 };                       // the shelf of ice that lookout stands on
// Steam pockets: a pit of water under a low dome of clear ice. [x, z]. One beside the south wall (the way up to the cairn), one in the west, one in the east.
const POCKETS4 = [[222, 436], [152, 216], [356, 246]];

// The ground: the first cube of air over each square. Everything under it is solid, rock below BASE4.rock and glacier above.
function hash4(x, z) { let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
function swell4(x, z) {                                                    // slow hummocks, 0 to 1
  const fx = x / 28, fz = z / 28, x0 = Math.floor(fx), z0 = Math.floor(fz), a = fx - x0, b = fz - z0, s = t => t * t * (3 - 2 * t);
  const top = hash4(x0, z0) + (hash4(x0 + 1, z0) - hash4(x0, z0)) * s(a), bot = hash4(x0, z0 + 1) + (hash4(x0 + 1, z0 + 1) - hash4(x0, z0 + 1)) * s(a);
  return top + (bot - top) * s(b);
}
// How high a wall of glacier stands over x, z: 0 where there is none.
function spoke4(x, z) {
  const dx = x - LAKE4.x, dz = z - LAKE4.z;
  for (const S of SPOKES4) {
    const along = dx * S.c + dz * S.s, off = Math.abs(dz * S.c - dx * S.s);
    if (along < SPOKE4.from - 8) continue;
    const q = Math.min(1, (along - SPOKE4.from) / 150), w = SPOKE4.thin + (SPOKE4.thick - SPOKE4.thin) * Math.max(0, q) + 5 * (swell4(x * 1.7 + 40, z * 1.7) - .5);
    const nose = along < SPOKE4.from + 10 ? Math.max(0, 1 - ((SPOKE4.from + 10 - along) / 14) ** 2) : 1;      // rounded where it begins
    if (off < w * Math.sqrt(nose)) return BASE4.spoke + Math.round(10 * Math.max(0, q)) - Math.round(3 * swell4(x * 2 + 90, z * 2));
  }
  return 0;
}
// The avalanche: 0 clear of it.
function slide4(x, z) {
  const S = SLIDE4;
  if (x < S.x0 || x > S.x1 || z < S.z0 || z > S.z1) return 0;
  const in1 = Math.min(1, (x - S.x0) / (S.full - S.x0)), side = Math.min(1, Math.min(z - S.z0, S.z1 - z) / 18), soft = v => v * v * (3 - 2 * v);
  const dip = Math.max(0, 1 - Math.hypot((x - 408) / 19, (z - 223) / 17)) * 30;      // it broke over the corner of the drill house: the edge of the roof shows
  return Math.round(-Math.min(18, dip) + (soft(in1) * S.high + Math.max(0, (x - S.full) / (S.x1 - S.full)) * (S.top - S.high)) * soft(side) + 2.5 * (swell4(x * 2.3, z * 2.3) - .5) * in1);
}
function top4(x, z) {
  const B = BASE4, edge = Math.min(x, z, 511 - x, 511 - z), between = (v, a, b) => v >= a && v <= b;
  const ramp = (far, r0, r1, low, high) => Math.round(low + (high - low) * Math.max(0, Math.min(1, (far - r0) / (r1 - r0))));
  if (edge < 18 + 6 * swell4(x * 3, z * 3)) return B.ridge - Math.round(4 * hash4(x >> 2, z >> 2));
  const lake = Math.hypot(x - LAKE4.x, z - LAKE4.z);
  if (lake < LAKE4.r) return B.lakeBed;
  if (lake < LAKE4.r + 2) return B.lakeIce;                                 // the shelf the ice rests on
  const wall = spoke4(x, z);
  if (wall) return wall;
  if (between(x, MESA4.x0, MESA4.x1) && between(z, MESA4.z0, MESA4.z1)) return B.high;
  let y = B.ground + Math.round(3 * swell4(x, z));
  for (const k in YARDS4) { const Y = YARDS4[k], off = Math.max(Y[0] - x, x - Y[1], Y[2] - z, z - Y[3], 0); if (off < 6) y = off === 0 ? B.ground : Math.min(y, B.ground + (off >> 1)); }
  for (const [bx, bz, rx, rz, high] of BERGS4) {
    const r = Math.hypot((x - bx) / rx, (z - bz) / rz) + .35 * (swell4(x * 4, z * 4) - .5);
    if (r < 1) y = Math.max(y, B.ground + Math.round(high * Math.min(1, (1 - r) * 3.2)) + 1);
  }
  y = Math.max(y, B.ground + slide4(x, z));
  if (lake < LAKE4.shore) y = Math.min(y, ramp(lake, LAKE4.r + 2, LAKE4.shore, B.lakeTop, B.ground));
  const bowl = Math.hypot(Math.max(0, Math.abs(x - BOWL4.x) - BOWL4.hx), Math.max(0, Math.abs(z - BOWL4.z) - BOWL4.hz));
  if (bowl < BOWL4.r + 12) y = Math.min(y, ramp(bowl, BOWL4.r, BOWL4.r + 12, B.bowl, B.ground + 1));
  return y;
}
// Hailers hang under ledges on the faces of the spokes. [x, y, z, outward x, outward z, valley]: the middle cube of the ledge's lower layer
// (it is 3 x 2 x 3), which way the open valley lies, and the number of that valley. There are more ledges than hailers: one that is knocked down climbs to
// another. Each is found by walking in from the valley to the face.
const HAIL4 = [];
for (const [k, side, along, y] of [[0, 1, 138, 84], [0, 1, 178, 88], [0, -1, 140, 86], [0, -1, 190, 88], [1, 1, 136, 84], [1, 1, 176, 86], [1, -1, 142, 86], [1, -1, 186, 84],
  [2, 1, 134, 84], [2, 1, 176, 88], [2, -1, 136, 86], [2, -1, 178, 84], [3, 1, 140, 86], [3, 1, 182, 84], [3, -1, 138, 84], [3, -1, 178, 88], [4, 1, 140, 84], [4, 1, 186, 86], [4, -1, 136, 86], [4, -1, 184, 84]]) {
  const S = SPOKES4[k], nx = -S.s * side, nz = S.c * side;
  for (let off = 46; off > 0; off -= .5) {
    const x = Math.round(LAKE4.x + S.c * along + nx * off), z = Math.round(LAKE4.z + S.s * along + nz * off);
    if (top4(x, z) < y + 6) continue;
    HAIL4.push([Math.round(x + nx * 1.5), y, Math.round(z + nz * 1.5), nx, nz, side > 0 ? k : (k + 4) % 5]); break;
  }
}
const HAILERS4 = [0, 3, 4, 7, 8, 11, 13, 15, 16];                          // the ledges that have a hailer on them to begin with

// Where things are for the page: [x, the first cube of air under it, z].
const LEVEL4 = {
  start: [222, SHIP4.floor + 3, 75], yaw: -Math.PI / 2,                     // at the Meridian's helm, facing the front window
  ramp: [220, SHIP4.floor + 3, 75],                                         // her helm on its dais: where the level ends
  door: [244, BASE4.bowl, 130],                                             // outside the breach in her south side
  hull: [256, BASE4.bowl, 121],                                             // where the queen stands to batter her
  cage: [142, BASE4.ground, 402],                                           // the ember cage, in its jig in the middle of the shop
  fuels: [[134, BASE4.ground, 389], [116, BASE4.ground, 172], [376, BASE4.ground, 212], [312, BASE4.ground, 400]],      // the fuel drums: in the shop, outside the plant, before the slide, in the pump yard
  dig: [384, BASE4.ground, 197],                                            // the foot of the slide, in line with the drill house's door
  drill: [412, BASE4.ground, 197],                                          // inside its door
  core: [TRAY4.x, BASE4.ground + 3, TRAY4.z],                               // the ember, in the core tray
  hall: [114, BASE4.ground, 201],                                           // outside the plant's door
  furnace: [80, BASE4.ground, 194],                                         // in front of the hearth
  lever: [346, BASE4.ground, 429],                                          // the switch in the pump house
  yard: [338, BASE4.ground, 372],                                           // the middle of the Pump Yard
  pumps: PUMPS4.map(([x, z]) => [x, BASE4.ground, z]),
  joints: JOINTS4.map(([x, y, z]) => [x + 1, y, z + 1]),
  // Names level one's code still looks for. Nothing of theirs is here, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};
