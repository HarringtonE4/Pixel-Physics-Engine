// Level four: where things are on Pale Anchor, an asteroid of ice with an old ice mine on it. The Meridian has put down here
// to take on water. The page loads this beside level.js (every name here ends in 4, to keep clear of the other levels'), and it
// is joined in front of level4.js and sim.js for the worker that builds the map. The map is square and twice as high as levels
// one and two: 512 x 128 x 512. x runs west to east, z north to south, y is up.
// The station, the Ice Works, stands in the middle. South of it the Run leads down to the Bowl, the crater the ship sits in.
// West is the Curtain, a wall of glacier, and beyond it the Fall, where a burning rock has come down. East is the Lake, and
// north of the Lake the Header, the station's high tank, with a canyon under its dam. The Hollows, the old mine, lie under
// the ground between the Works and the Header.

// Heights, each the first cube of air. rock: below this the asteroid is rock, from here up it is glacier ice, which melts.
// ground: the open ice. hollow and roof: the floor of the mine, and the first cube of rock over its galleries.
// high: the plateau west of the canyon, and the top of the Header's walls. tank: the floor of the Header.
const BASE4 = { rock: 50, ground: 62, bowl: 56, run: 60, hollow: 24, roof: 46, lakeBed: 46, lakeIce: 54, lakeTop: 56, canyon: 56, high: 92, tank: 78, curtain: 110, ridge: 118 };

const BOWL4 = { x: 244, z: 452, hx: 44, hz: 36, r: 24 };                   // the hollow the ship stands in: flat for hx, hz each way from its middle and r beyond that
const RUN4 = { x0: 244, x1: 267, z0: 286, z1: 384 };                       // the valley the supply pipe runs down
const YARD4 = { x0: 196, x1: 315, z0: 196, z1: 287 };                      // the station's yard, level ice
const CURTAIN4 = { x0: 140, x1: 179 };                                     // the wall of glacier, right across the map
const FALL4 = { x: 70, z: 240, r: 36, pool: 22, isle: 6 };                 // the crater of the fallen rock, its pool and the island in it
const LAKE4 = { x: 410, z: 304, r: 70, shore: 84 };                        // the frozen lake, and how far out its beach reaches
const TANK4 = { x0: 390, x1: 440, z0: 70, z1: 110, hill: [370, 460, 50, 121], top: 87 };      // the Header: the water in it, the hill it is cut into, the last cube of water
const PLUG4 = { x0: 408, x1: 421, y0: 78, y1: 88, z0: 111, z1: 121 };      // the plug of ice in the Header's south wall
const FUSE4 = { x0: 372, x1: 406, z: 116, y: 91, pan: [407, 422, 112, 120] };      // the ice fuse: a groove of oil along the top of the dam, and the trough of it over the plug
const CANYON4 = { x0: 380, x1: 450, z0: 122, z1: 199 };                    // the canyon under the dam
const CHANNEL4 = { x0: 404, x1: 426, z0: 200, z1: 233, wall: [214, 220] }; // its way out to the Lake, and the wall of nest across that
const PLATEAU4 = { x0: 330, x1: 379, z0: 100, z1: 236 };                   // the high ice west of the canyon: the sump's shaft comes up in it
const STAIR4 = { x0: 334, x1: 338, z0: 206, z1: 236, high: 13 };            // the miners' stair, cut up through the plateau from its south foot. A field shuts the foot until the marshal has stood on top: whoever falls off the high ice walks back up

// The Hollows. Each room: the first and last cube of air each way.
const ROOMS4 = {
  gallery: { x0: 262, x1: 372, z0: 176, z1: 200, y0: 24, y1: 45 },         // the cable gallery, under the north of the yard
  store: { x0: 338, x1: 372, z0: 146, z1: 171, y0: 24, y1: 41 },           // the cold store, off its north side
  sump: { x0: 348, x1: 362, z0: 207, z1: 213, y0: 24, y1: 38 },            // the passage behind the bulkhead, to the foot of the shaft
  shaft: { x0: 350, x1: 361, z0: 214, z1: 225, y0: 24, y1: 91 },           // the sump's shaft, up to the plateau
  tank: { x0: 365, x1: 377, z0: 204, z1: 232, y0: 96, y1: 121 }            // the feed tank, in a block of ice that stands on the plateau east of the shaft
};
const STRIKE4 = { x: 277, z: 183, r: 13 };                                 // where the big rock comes down: over the west end of the gallery, clear of the first pan and of the pump house
const BULKHEAD4 = { x0: 348, x1: 362, z0: 201, z1: 206, y1: 38, wall: [203, 204] };      // the doorway to the sump, and the stone that shuts it
const FEED4 = { x0: 365, x1: 366, z0: 219, z1: 221, y: 82, top: 95, plug: [362, 364], hill: [362, 379, 200, 236], high: 125, gate: 213 };      // the feed: a well down from the tank's floor to a mouth high in the shaft's east wall, stopped with ice. The block the tank is cut into. The shutter that seals the shaft's foot.
// What the charges leave: the cap and the yard under it lie in the gallery as a ramp of rubble. It starts in a notch in the
// west rim of the hole (top), is level for a few cubes (flat, at height high) and runs down east to the floor short of the first pan.
const RAMP4 = { top: 254, flat: 267, high: 52, foot: 293, half: 6 };
const PANS4 = [[300, 188], [326, 188], [352, 188]].map(([x, z]) => ({ x0: x - 5, x1: x + 5, z0: z - 4, z1: z + 4, x, z }));      // the three breaks in the cable: a shallow pan in the floor with a block of ice in it
const RACKS4 = [[344, 150], [352, 150], [360, 150], [344, 164], [352, 164], [360, 164]];      // blocks of frozen acid in the cold store: the corner of each
const BLOCK4 = 4;                                                          // a block is this many cubes each way

// The Ice Works. Each building: the outside of its walls, how high the walls stand, and its doorway (side, first and last cube).
const HOUSES4 = {
  furnace: { x0: 206, x1: 246, z0: 202, z1: 242, high: 16, door: ['s', 222, 230] },
  pumps: { x0: 270, x1: 306, z0: 202, z1: 238, high: 14, door: ['s', 284, 292] },
  bunks: { x0: 206, x1: 246, z0: 254, z1: 282, high: 12, door: ['n', 222, 230] }
};
const HEARTH4 = { x0: 220, x1: 232, z0: 206, z1: 217, fire: [224, 228, 212, 215] };      // the furnace, and the hollow in its south face where the fire lies
const PIPE4 = { x: 256, y: 68, z0: 239, z1: 385, pylons: 20, joints: [300, 340, 380] };  // the supply pipe on its pylons, and the three joints that freeze

// The Meridian, as she stood on the dunes of level three and cube for cube: her bow from the cross wall behind the bridge to the
// front window, pointing east, with the breach in her north side for a door. Her south side is backed into the ridge.
// dx, dy, dz carry level two's bridge here, as level three's SHIP3 does. floor: the first cube of air over her deck.
const SHIP4 = { x0: 184, x1: 304, zc: 460, dx: -696, dy: 46, dz: 332, floor: 58, roof: 76, door: [252, 261], gap: [452, 467] };
const shipHalf4 = x => x - SHIP4.dx < 900 ? 48 : Math.round(48 - (x - SHIP4.dx - 900) * 26 / 100);      // half her width at x
const inShip4 = (x, z) => x >= SHIP4.x0 && x < SHIP4.x1 && z >= SHIP4.zc - shipHalf4(x) && z < SHIP4.zc + shipHalf4(x);
// The miners' blasting charges, on a rack in the bunkhouse: [x, z] of the rack, and how many the mine head takes.
const CHARGES4 = { x: 236, z: 272, n: 2 };

// The sleepers: each stands in a hollow inside a block of clear ice. [x, first cube of air under it, z].
const SLEEP4 = [[150, 62, 236], [164, 62, 252], [172, 62, 230], [156, 62, 266], [108, 62, 204], [98, 62, 282], [318, 24, 181], [338, 24, 196]];
const POD4 = { half: 4, high: 13 };
// Where rime crawlers come up: pits in the ice. [x, z, group].
const BURROWS4 = [[236, 372, 'run'], [276, 352, 'run'], [246, 318, 'run'], [214, 262, 'yard'], [300, 262, 'yard'], [258, 222, 'yard'], [120, 250, 'west'], [104, 226, 'west'], [92, 262, 'west'], [196, 236, 'ember'], [190, 252, 'ember'],
  [296, 180, 'mine'], [322, 196, 'mine'], [348, 180, 'mine'], [396, 150, 'nest'], [420, 170, 'nest'], [436, 144, 'nest'], [408, 186, 'nest'], [334, 290, 'lake'], [482, 336, 'lake'], [400, 382, 'lake'], [246, 394, 'ship'], [230, 390, 'ship'], [284, 392, 'ship'], [270, 380, 'ship']];
// Things to hide behind and break, all over the map: [kind, x, z, height if not the open ground, turned?]. x, z is the corner.
// A serac is a pillar of glacier ice: it breaks and it melts. Crates and sleds are the miners'. A barrel goes off when it is holed.
// Six barrels stand on the Lake's ice: one of them under the queen, or beside her, is a hole in her floor.
const COVER4 = [
  ['crate', 236, 402], ['crate', 272, 403], ['barrel', 226, 398], ['serac', 292, 400], ['serac', 216, 404],
  ['serac', 248, 388], ['crate', 261, 383], ['sled', 260, 362, 0, 1], ['serac', 248, 348], ['barrel', 263, 345], ['serac', 265, 316], ['crate', 246, 304], ['serac', 266, 291],
  ['serac', 234, 356], ['serac', 279, 334], ['serac', 232, 310], ['serac', 281, 300],
  ['crate', 250, 246], ['barrel', 266, 270], ['pipes', 248, 276], ['sled', 252, 207], ['crate', 310, 250], ['crate', 198, 246], ['barrel', 311, 276], ['pipes', 252, 284],
  ['serac', 188, 211], ['serac', 187, 279],
  ['serac', 130, 221], ['serac', 132, 255], ['crate', 114, 252], ['serac', 119, 203], ['serac', 121, 277],
  ['crate', 308, 178, 24], ['crate', 331, 177, 24], ['crate', 360, 178, 24], ['pipes', 286, 197, 24],
  ['serac', 341, 172], ['crate', 356, 166], ['serac', 366, 142], ['crate', 340, 128], ['barrel', 360, 134], ['serac', 346, 108],
  ['serac', 332, 275], ['serac', 330, 323], ['crate', 336, 314],
  ['barrel', 380, 280, 56], ['barrel', 440, 284, 56], ['barrel', 384, 336, 56], ['barrel', 436, 330, 56], ['barrel', 412, 262, 56], ['barrel', 410, 348, 56]
];
// Three things off the way: [x, height, z, how near, what it is, what lies there].
const SECRETS4 = [
  [152, BASE4.curtain - 2, 246, 10, 'The surveyors\' cairn, on top of the Curtain', ['bomber', 'medkit']],
  [161, BASE4.ground, 300, 5, 'A survey hut the glacier swallowed, inside the Curtain', ['arc', 'ammo']],
  [462, BASE4.high + 8, 150, 8, 'The dam keeper\'s lookout, on the canyon\'s east rim', ['freezer', 'medkit']]
];
// The nests in the canyon: mounds the flood drowns. [x, z].
const NESTS4 = [[398, 140], [430, 150], [412, 172], [392, 186], [438, 184]];
const TOWER4 = { x: 410, z: 304, half: 4, top: 64 };                       // the intake tower in the middle of the Lake
const LAKE_BLOCKS4 = [], LAKE_BLOCK_Y4 = 59;                                                  // (blocks of frozen acid stood on the intake tower for the queen's fight: taken out)
// Hailers hang under ledges: on the Curtain's east face either side of the crack, from the roof of the cable gallery, and on the
// east wall of the canyon and its channel. [x, y, z] is the middle cube of the ledge's lower layer (it is 3 x 2 x 3), and the last
// word says which way the wall it stands out from lies.
const HAIL4 = [[181, 96, 224, 'w'], [181, 98, 262, 'w'], [318, 44, 194, 'up'], [346, 44, 181, 'up'], [449, 84, 150, 'e'], [449, 86, 186, 'e'], [425, 80, 226, 'e']];
// Steam pockets: a pit of water under a low dome of clear ice. [x, z]. One on the Run, one in the Fall's crater, one in the canyon under the dam.
const POCKETS4 = [[264, 330], [104, 243], [388, 132]];

// The ground: the first cube of air over each square. Everything under it is solid, rock below BASE4.rock and glacier above.
function hash4(x, z) { let h = Math.imul(x | 0, 0x9E3779B1) ^ Math.imul(z | 0, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
function swell4(x, z) {                                                    // slow hummocks, 0 to 1
  const fx = x / 28, fz = z / 28, x0 = Math.floor(fx), z0 = Math.floor(fz), a = fx - x0, b = fz - z0, s = t => t * t * (3 - 2 * t);
  const top = hash4(x0, z0) + (hash4(x0 + 1, z0) - hash4(x0, z0)) * s(a), bot = hash4(x0, z0 + 1) + (hash4(x0 + 1, z0 + 1) - hash4(x0, z0 + 1)) * s(a);
  return top + (bot - top) * s(b);
}
function top4(x, z) {
  const B = BASE4, edge = Math.min(x, z, 511 - x, 511 - z), between = (v, a, b) => v >= a && v <= b;
  const ramp = (far, r0, r1, low, high) => Math.round(low + (high - low) * Math.max(0, Math.min(1, (far - r0) / (r1 - r0))));
  if (edge < 18 + 6 * swell4(x * 3, z * 3)) return B.ridge - Math.round(4 * hash4(x >> 2, z >> 2));
  if (between(x, CURTAIN4.x0, CURTAIN4.x1)) return B.curtain - Math.round(3 * swell4(x * 2 + 90, z * 2));
  const H = TANK4.hill;
  if (between(x, H[0], H[1]) && between(z, H[2], H[3])) return between(x, TANK4.x0, TANK4.x1) && between(z, TANK4.z0, TANK4.z1) ? B.tank : B.high;
  if (between(x, PLATEAU4.x0, PLATEAU4.x1) && between(z, PLATEAU4.z0, PLATEAU4.z1)) return B.high;
  if (x > CANYON4.x1 && between(z, H[2], CHANNEL4.z1)) return B.high + 8;
  if (between(x, CANYON4.x0, CANYON4.x1) && between(z, CANYON4.z0, CANYON4.z1)) return B.canyon;
  if (between(z, CHANNEL4.z0, CHANNEL4.z1) && between(x, CANYON4.x0, CANYON4.x1)) return between(x, CHANNEL4.x0, CHANNEL4.x1) ? B.canyon : x < CHANNEL4.x0 ? B.high : B.high + 8;
  let y = B.ground + Math.round(3 * swell4(x, z));
  const lake = Math.hypot(x - LAKE4.x, z - LAKE4.z);
  if (lake < LAKE4.r) return B.lakeBed;
  if (lake < LAKE4.r + 2) return B.lakeIce;                                 // the shelf the ice rests on
  if (lake < LAKE4.shore) y = Math.min(y, ramp(lake, LAKE4.r + 2, LAKE4.shore, B.lakeTop, B.ground));
  const bowl = Math.hypot(Math.max(0, Math.abs(x - BOWL4.x) - BOWL4.hx), Math.max(0, Math.abs(z - BOWL4.z) - BOWL4.hz));
  if (bowl < BOWL4.r + 12) y = Math.min(y, ramp(bowl, BOWL4.r, BOWL4.r + 12, B.bowl, B.ground + 1));
  const fall = Math.hypot(x - FALL4.x, z - FALL4.z);
  if (fall < FALL4.isle) return B.rock + 5;
  if (fall < FALL4.r) y = Math.min(y, ramp(fall, FALL4.pool + 2, FALL4.r, B.rock, B.ground + 1));
  if (between(x, YARD4.x0, YARD4.x1) && between(z, YARD4.z0, YARD4.z1)) return B.ground;
  if (between(z, RUN4.z0, RUN4.z1)) { const off = Math.max(RUN4.x0 - x, x - RUN4.x1, 0); if (off < 4) y = Math.min(y, B.run + (off >> 1)); }
  return y;
}

// Where things are for the page: [x, the first cube of air under it, z].
const LEVEL4 = {
  start: [278, SHIP4.floor + 3, SHIP4.zc], yaw: Math.PI / 2,                // at the Meridian's helm, facing the front window
  ramp: [280, SHIP4.floor + 3, SHIP4.zc],                                   // her helm on its dais: where the level ends
  door: [256, BASE4.bowl, SHIP4.zc - 52],                                   // outside the breach in her north side
  charges: [CHARGES4.x + 2, BASE4.ground, CHARGES4.z - 4],                  // in front of the rack of blasting charges, in the bunkhouse
  stair: [(STAIR4.x0 + STAIR4.x1) >> 1, BASE4.ground, STAIR4.z1 + 5],       // the foot of the miners' stair
  hose: [256, BASE4.bowl, 400],                                             // where the hose from the pipe's end lies
  board: [262, BASE4.ground, 262],                                          // the works' board, in the yard
  cage: [214, BASE4.ground, 234],                                           // the ember cage, in the furnace hall
  furnace: [226, BASE4.ground, 221],                                        // in front of the hearth
  pumps: [288, BASE4.ground, 212],                                          // the pump lever
  core: [FALL4.x, BASE4.rock + 5, FALL4.z],                                 // the burning core of the fallen rock, on its island
  crack: [182, BASE4.ground, 243],                                          // the crack in the Curtain's east face: the place to start a tunnel
  breaker: [366, BASE4.hollow, 188],                                        // the breaker, at the east end of the cable gallery
  racks: [352, BASE4.hollow, 158],                                          // the cold store's racks
  bulkhead: [355, BASE4.hollow, 198],                                       // in front of the stone bulkhead
  feed: [352, BASE4.hollow, 224],                                           // the feed valve, at the foot of the shaft
  shaftTop: [355, BASE4.high, 232],                                         // the plateau at the head of the shaft
  fuse: [369, BASE4.high, 116],                                             // the near end of the ice fuse
  fuel2: [268, BASE4.hollow, 196],                                          // and the one in the cable gallery
  fuel: [239, BASE4.ground, 232],                                           // the fuel drum in the furnace hall
  //                                         // the plateau at the head of the shaft
  plug: [414, BASE4.canyon, 126],                                           // under the Header's plug of ice
  valve: [TOWER4.x, TOWER4.top + 1, TOWER4.z],                              // the valve, on top of the intake tower
  strike: [STRIKE4.x, BASE4.ground, STRIKE4.z],
  wayIn: [RAMP4.top - 2, BASE4.ground, STRIKE4.z], wayOut: [RAMP4.flat + 8, BASE4.hollow + 16, STRIKE4.z],      // the head and the middle of the rubble ramp the charges leave
  joints: PIPE4.joints.map(z => [PIPE4.x, PIPE4.y, z]),
  // Names level one's code still looks for. Nothing of theirs is here, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};
