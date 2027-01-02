// Level three: where things are in the temple under the dunes of a desert world, which the raiders have made their base. The
// page loads this beside level.js (so every name here ends in 3, to keep clear of the other levels'), and it is joined in front
// of level3.js and sim.js for the worker that builds the map. This level's map is square and twice as high as the others:
// 512 x 128 x 512. x runs west to east, z north to south, y is up.
// The temple is a block of eight rooms on two decks under one roof, with the desert lying on the roof. West of it is the shaft of
// the sand lift, east of it the Sanctum, a room the height of both decks. Over it all is a basin of dunes ringed by cliffs.

// Heights. low, up: the first cube of air over the lower and the upper deck. mid: the first cube of the slab between them.
// roof: the first cube of the roof slab. sand: the first cube of sand on it. dune: about where the sand's surface lies.
// x0, x1, z0, z1: the first and last cube of air of the temple block each way.
const BASE3 = { low: 4, mid: 24, up: 28, roof: 50, sand: 54, dune: 78, x0: 140, x1: 339, z0: 80, z1: 430 };
// The rooms: the first and last cube of air each way.
const ROOMS3 = {
  // The upper deck: the temple proper.
  sun: { x0: 232, x1: 339, z0: 80, z1: 189, y0: 28, y1: 49 },           // the Hall of the Sun, under the oculus
  kings: { x0: 140, x1: 227, z0: 80, z1: 189, y0: 28, y1: 49 },         // the Gallery of Kings
  court: { x0: 140, x1: 339, z0: 194, z1: 300, y0: 28, y1: 49 },        // the Great Court: the lift's upper door is in its west wall
  cells: { x0: 140, x1: 339, z0: 305, z1: 430, y0: 28, y1: 49 },        // the priests' cells, now the raiders' barracks
  // The lower deck: the undercroft.
  foot: { x0: 140, x1: 203, z0: 194, z1: 300, y0: 4, y1: 23 },          // the Weighing Hall, at the foot of the lift
  crypt: { x0: 140, x1: 339, z0: 80, z1: 189, y0: 4, y1: 23 },          // the Crypt of the builders
  cistern: { x0: 208, x1: 339, z0: 194, z1: 300, y0: 4, y1: 23 },       // the Cistern, where the raiders' mining laser stands
  stores: { x0: 140, x1: 339, z0: 305, z1: 430, y0: 4, y1: 23 },        // the Granary, now the raiders' stores
  // Round the block.
  shaft: { x0: 84, x1: 135, z0: 230, z1: 281, y0: 4, y1: 49 },          // the lift shaft at the west side, through both decks
  vault: { x0: 24, x1: 79, z0: 224, z1: 287, y0: 4, y1: 19 },           // the salvage vault at the foot of the shaft
  plug: { x0: 340, x1: 369, z0: 232, z1: 279, y0: 4, y1: 23 },          // the passage east out of the Cistern, choked with sand
  deep: { x0: 370, x1: 479, z0: 150, z1: 360, y0: 4, y1: 49 },          // the Sanctum: one room the height of both decks
  control: { x0: 400, x1: 449, z0: 106, z1: 145, y0: 28, y1: 43 },      // the control room, off the north side of the Sanctum's gallery
  stair: { x0: 430, x1: 453, z0: 361, z1: 412, y0: 28, y1: 49 },        // the Stair of the Sun: a hall off the south side of the gallery, the builders' way up to the dunes
  strong: { x0: 118, x1: 137, z0: 204, z1: 225, y0: 4, y1: 17 }         // the strongroom, off the Weighing Hall: where the raiders lock up their power cores
};
// Doorways between rooms: the box of air cut through the wall (x0, y0, z0, x1, y1, z1).
const DOOR_H3 = 15;                                                     // how high a doorway is: its last cube of air above its first
const WAYS3 = [
  [228, 28, 96, 231, 28 + DOOR_H3, 111],       // sun - kings, at the north end
  [296, 28, 190, 311, 28 + DOOR_H3, 193],      // sun - court, at the east end
  [150, 28, 190, 165, 28 + DOOR_H3, 193],      // kings - court, at the west end
  [176, 28, 301, 191, 28 + DOOR_H3, 304],      // court - cells
  [288, 28, 301, 303, 28 + DOOR_H3, 304],
  [136, 28, 240, 139, 28 + DOOR_H3, 271],      // the lift's upper door
  [136, 4, 240, 139, 4 + DOOR_H3, 271],        // the lift's lower door
  [150, 4, 190, 165, 4 + DOOR_H3, 193],        // foot - crypt
  [150, 4, 301, 165, 4 + DOOR_H3, 304],        // foot - stores
  [250, 4, 190, 265, 4 + DOOR_H3, 193],        // crypt - cistern
  [250, 4, 301, 265, 4 + DOOR_H3, 304],        // stores - cistern
  [80, 4, 248, 83, 4 + 13, 263],               // vault - shaft
  [418, 28, 146, 431, 28 + 13, 149]            // control room - gallery
];
const GALLERY3 = 16;                                                    // how wide the gallery round the Sanctum is
// The silo in the middle of the Sanctum, from its floor to the roof: the first and last cube of air inside it, and how thick
// its walls are. Its roof is a hatch with the dunes lying on it.
const SILO3 = { x0: 411, x1: 438, z0: 242, z1: 269, wall: 4, door: [250, 261, 17] };      // door: z from, to, and its highest cube of air (west wall)
// The Stair of the Sun. Its lower flight fell long ago: what is left starts at a doorway in the hall's west wall, well above
// the floor, and climbs west inside the rock to a stair house on the dunes. door: the great door in the hall's roof (the hole:
// x from, to, z from, to); the sand it lets in lies as a ramp from the floor up past the doorway. way: the doorway (its z from,
// to, and the first cube of air over its sill). x0: where the first step is; steps: how many, one cube up for each cube west.
// out: the stair house's door on the dunes, in its south side (x from, to).
const EXIT3 = { door: [430, 453, 394, 409], way: [379, 386, 38], x0: 405, steps: 42, lever: [426, BASE3.up, 355] };
EXIT3.top = EXIT3.way[2] + EXIT3.steps;                                  // the first cube of air at the head of the stairs
EXIT3.out = [EXIT3.x0 - EXIT3.steps - 9, EXIT3.x0 - EXIT3.steps - 2];
// The strongroom's door, in the west wall of the Weighing Hall: its z from, to, and the x of the shutter. A field stands behind
// the shutter until the quartermaster's key drops it. core: the stand the power cores are on (x, y, z).
const STRONG3 = { door: [210, 219], x: 139, core: [124, BASE3.low, 214] };
// The oculus over the Hall of the Sun: the hole in the roof, and the highest cube of the glass box that stands over it.
// A field stands round the box until the relays that feed it are broken.
const SKY3 = { x0: 276, x1: 295, z0: 125, z1: 144, top: 91, deep: 13 };      // deep: how much of the sand round it can follow the glass in
// The field relays on the dunes, one toward each side of the basin: a mast with a lit head in a glass case. x, z, and the first cube of air where it stands.
const RELAYS3 = [[190, 94, 72], [286, 79, 460], [404, 100, 92]];        // on the north mesa, behind the temple gate in the south, and on the east mesa
const RELAY_NAMES3 = ['in the blockhouse on the mesa in the north, up its ramp of sand: the door is on the far side', 'in the blockhouse behind the temple gate in the south: the door is on its east side', 'in the blockhouse on the mesa in the east, up the ramp on its south side: the door is on the far side'];
// Each relay stands in a blockhouse of rock with a roof and one doorway, so that nobody breaks it from across the basin.
// The side its doorway is in, for each relay: 'n', 's', 'e' or 'w'. RELAY_HIGH3: how high the relay stands, HOUSE3: half the
// blockhouse's width inside, and how high its room is.
const RELAY_DOORS3 = ['n', 'e', 'n'], RELAY_HIGH3 = 12, HOUSE3 = { half: 12, high: 15, wall: 3 };
// Weak points in the roof: x, z of the middle, half the width of the hole, and where the lever that opens it stands (x, y, z).
const LEAKS3 = [
  { x: 228, z: 222, r: 3, lever: [250, 28, 238] },        // by the terrace in the Great Court: its sand makes the ramp up
  { x: 184, z: 136, r: 3, lever: [204, 28, 132] },        // the Gallery of Kings, between the fallen column and the roof fall
  { x: 202, z: 268, r: 3, lever: [222, 28, 284] },        // over the roof fall that cuts the court in two: its sand makes a way over
  { x: 392, z: 205, r: 3, lever: [402, 4, 224] },         // four over the floor of the Sanctum, round the silo
  { x: 458, z: 205, r: 3, lever: [448, 4, 224] },
  { x: 392, z: 306, r: 3, lever: [402, 4, 288] },
  { x: 458, z: 306, r: 3, lever: [448, 4, 288] }
];
// Guard rooms: small rooms cut into the outer walls of the undercroft, each behind a metal shutter. The raiders who come for the
// mining laser come out of these: the room turns a corner at the back, and they come round it. x: the middle of the door.
// y: the first cube of air over its floor. side: -1 in a north wall, 1 in a south wall. wall: the z of the shutter.
const DOORS3 = [{ x: 286, y: BASE3.low, side: -1, wall: 79 }, { x: 286, y: BASE3.low, side: 1, wall: 431 }, { x: 160, y: BASE3.low, side: -1, wall: 79 }];
const doorWall3 = d => d.wall;
// Where the k-th raider stands inside guard room d before the shutter goes up: x, z.
const doorSpot3 = (d, k) => [d.x + 11 + (k % 3) * 4, d.wall + d.side * (9 + (k > 2 ? 2 : 0))];      // round the corner at the back, out of sight of the door
// The terrace along the north wall of the Great Court: x from, to, the last z of it, and the first cube of air over it.
const TERRACE3 = { x0: 196, x1: 259, z0: 194, z1: 213, top: 40 };
// The lift in the shaft: a platform against the east wall, between the doors of the two decks. It hangs against a hopper of sand
// on the far side of the shaft: with the hopper full the platform is up, and as the sand runs out of the hopper it sinks.
// low, high: the first cube of air over the platform at the bottom and at the top.
const LIFT3 = { x0: 104, x1: 135, z0: 240, z1: 271, low: BASE3.low, high: BASE3.up };
// The hopper: the first and last cube of the inside. hatch: the hole in its floor (x from, to, z from, to). chute: the hole in
// the roof over it that fills it again (x, z of the middle, half its width). full: how much sand counts as full.
const BIN3 = { x0: 88, x1: 97, z0: 251, z1: 260, y0: 31, y1: 45, hatch: [91, 94, 254, 257], chute: [92.5, 255.5, 3] };      // small and high: three loads of it must find room on the shaft's floor
BIN3.full = Math.round((BIN3.x1 - BIN3.x0 + 1) * (BIN3.z1 - BIN3.z0 + 1) * (BIN3.y1 - BIN3.y0 + 1) * .72);
// The freight stairs: from a landing by the upper door they climb west along the north wall of the shaft, on into the rock and
// up through the sand inside a bunker, and come out on the dunes north of the ship. One step up for each cube west of x0.
// door: the bunker's door, in its south side (x from, to, and its z).
const FREIGHT3 = { x0: 135, z0: 230, z1: 237, steps: BASE3.dune - BASE3.up, door: [75, 82, 239] };
// The mining laser in the Cistern and the tube it melts through the sand plug: the first and last cube of the bore along x and
// across z, its floor, and how high it is. The glass round it is two cubes thick. per: ticks of the map for each cube of length.
const TUBE3 = { x0: 320, x1: 392, z0: 251, z1: 260, y0: BASE3.low, high: 13, per: 50, gun: [296, BASE3.low, 256] };
// The heart of the snare, at the foot of the silo: the first cube of its plinth (x, y, z of its low corner).
const HEART3 = [422, BASE3.low, 253];
// Where the lift is worked from: by its door on each deck (x, y, z).
const LIFTPOSTS3 = [[143, BASE3.up, 236], [143, BASE3.low, 236], [121, BASE3.up, 238]];      // the last is on the landing at the foot of the freight stairs
// The stairs up to the gallery in the Sanctum, beside its north side: they go up eastwards from x0.
const STAIRS3B = { x0: 386, z0: 166, z1: 177 };
// Sun shelters on the dunes: a metal roof on four posts, where the raiders' sentries stand out of the sun. x, z of the middle.
const SHADE3 = [[172, 346], [236, 404], [286, 346], [300, 262], [236, 262], [240, 176], [336, 176], [366, 262], [176, 290]];
const SHADE3_HALF = 9, SHADE3_Y = BASE3.dune + 14;                  // half its width, and the first cube of its roof
// Rock that stands out of the dunes. Mesas: x, z of the middle, half its size each way, and the first cube of air on its flat top.
const MESAS3 = [[190, 72, 30, 22, 94], [404, 96, 22, 26, 100], [92, 150, 20, 24, 97], [466, 452, 16, 14, 98], [150, 440, 18, 14, 93]];
// The temple gate in the south: two towers with a stone across them, and the row of column tops that runs north from it over
// the temple's long axis. x of the gap's middle, the z of the towers, and the first cube of air on top of them.
const GATE3 = { x: 286, z: 436, top: 102 };
// Arches of rock on the dunes: the only natural shade. x, z of the middle, 'x' or 'z' for the way the stone across the top runs,
// how long it is, and how high its underside is over the plain.
const ARCHES3 = [[206, 322, 'x', 22, 14], [262, 388, 'z', 20, 13], [212, 204, 'x', 20, 15], [342, 158, 'z', 22, 14], [366, 216, 'x', 20, 13], [362, 330, 'z', 22, 15], [150, 214, 'z', 18, 12], [372, 96, 'x', 18, 13], [228, 100, 'z', 18, 13]];
// Thin rocks that stand out of the dunes: x, z, how thick at the foot, how high over the plain.
const HOODOOS3 = [[176, 214, 6, 10], [326, 236, 7, 13], [350, 176, 6, 9], [210, 370, 7, 12], [398, 352, 6, 10], [128, 198, 5, 8], [440, 330, 6, 11], [100, 440, 5, 9], [300, 56, 6, 10], [250, 470, 5, 9], [456, 150, 6, 12]];
// Heaps of sand on the dunes: x, z, how high above the plain, and how steep (1: as steep as sand lies; .5: a long low dune).
const DUNES3 = [[190, 96, 19, 1], [150, 250, 12, .5], [330, 310, 14, .5], [200, 440, 10, .5], [440, 180, 11, .5], [360, 110, 9, .5], [70, 420, 12, .5], [404, 124, 24, 1],
  [120, 112, 16, .4], [384, 334, 15, .4], [330, 58, 14, .4], [226, 330, 10, .35], [442, 402, 14, .5]];      // the last lies over the great door of the Stair of the Sun
// Sand that lay in the temple before anybody opened anything: x, z, the floor it lies on, and how high the heap is.
const DRIFTS3 = [
  [286, 135, 28, 7], [236, 186, 28, 8], [300, 112, 28, 4], [336, 186, 28, 6],                               // the Hall of the Sun: under the oculus's cracked rim, and in the corners
  [224, 136, 28, 6], [176, 186, 28, 6], [144, 186, 28, 7],                                                 // the Gallery of Kings
  [336, 198, 28, 8], [144, 296, 28, 7], [240, 297, 28, 5], [220, 198, 28, 4],                              // the Great Court
  [336, 310, 28, 8], [250, 426, 28, 7], [336, 426, 28, 6],                                                 // the cells
  [200, 198, 4, 5], [144, 296, 4, 4],                                                                      // the Weighing Hall
  [336, 84, 4, 9], [144, 84, 4, 6], [230, 186, 4, 5], [300, 84, 4, 4],                                     // the Crypt
  [212, 198, 4, 6], [212, 296, 4, 5],                                                                      // the Cistern
  [336, 426, 4, 9], [144, 426, 4, 6], [240, 310, 4, 4],                                                    // the Granary
  [374, 154, 4, 10], [475, 356, 4, 12], [475, 154, 4, 7]                                                   // the Sanctum
];
// Where the roof has let go long since: a crack in it with the desert above, and under the crack a heap of sand that reaches
// the roof. Take sand from the heap and more comes down. x, z of the crack (upper deck).
const FALLS3 = [[143, 83], [336, 83], [143, 416]];
// The idol in the shrine at the back of the cells, and the builders' trap for whoever goes up to it: a hatch in the roof over
// the shrine's door. x, z of the idol's stand; the hatch (x, z of the middle, half its width).
const IDOL3 = { x: 320, z: 420, trap: { x: 330, z: 391, r: 3 } };
// Old masonry with the desert behind it: a stretch of an outer wall built of stone blocks where the rest is living rock. Break
// it and the sand behind comes in, and goes on coming from the dunes above. along: 'x' for a north or south wall, 'z' for an
// east or west one. at: the first cube of the room's air beside it. from, to: along the wall. side: -1 if the sand is on the
// low side (north or west), 1 if on the high side. decks: which decks have masonry there.
const SANDWALLS3 = [
  { along: 'x', at: 80, side: -1, from: 252, to: 275, decks: ['up'] },         // the Hall of the Sun, north wall
  { along: 'z', at: 339, side: 1, from: 110, to: 133, decks: ['up'] },         // the Hall of the Sun, east wall
  { along: 'z', at: 140, side: -1, from: 142, to: 165, decks: ['up', 'low'] }, // the Gallery of Kings, west wall between two kings, and the Crypt under it
  { along: 'z', at: 339, side: 1, from: 200, to: 223, decks: ['up'] },         // the Great Court, east wall
  { along: 'x', at: 430, side: 1, from: 228, to: 251, decks: ['up'] },         // the cells, south wall
  { along: 'x', at: 430, side: 1, from: 180, to: 203, decks: ['low'] },        // the Granary, south wall
  { along: 'z', at: 140, side: -1, from: 352, to: 375, decks: ['up', 'low'] }, // the cells, west wall, and the Granary under it
  { along: 'z', at: 339, side: 1, from: 340, to: 363, decks: ['low'] }         // the Granary, east wall
];
// Doorways the builders walled up: a panel of stone blocks in a wall between two rooms (the box it fills). Break it for a short cut.
const BLOCKED3 = [[204, 4, 240, 207, 4 + DOOR_H3, 255], [228, 28, 160, 231, 28 + DOOR_H3, 175]];      // Weighing Hall - Cistern; Gallery of Kings - Hall of the Sun
// The big things that lie across the rooms, so that nobody walks straight through one: kind, the box it fills on the floor
// (x0, z0, x1, z1), and the deck. column: a fallen column of stone drums. rubble: a fall of the roof, rock that nothing shifts.
// tomb: a long tomb of stone blocks. tank: a settling tank, stone walls with water in it. bins: a row of grain bins of stone,
// full of what the grain has turned to. wall: a wall of the builders' masonry.
const BARS3 = [
  ['column', 140, 116, 196, 124, 'up'], ['rubble', 176, 140, 227, 152, 'up'],                              // the Gallery of Kings
  ['column', 232, 116, 266, 124, 'up'], ['rubble', 290, 160, 339, 172, 'up'],                              // the Hall of the Sun
  ['rubble', 196, 214, 208, 300, 'up'], ['column', 270, 194, 278, 262, 'up'], ['column', 300, 232, 339, 240, 'up'],      // the Great Court: the roof fall cuts it in two
  ['rubble', 212, 305, 226, 330, 'up'],                                                                    // the passage along the cells
  ['tomb', 196, 120, 207, 189, 'low'], ['tomb', 228, 80, 239, 150, 'low'], ['tomb', 300, 110, 311, 189, 'low'],          // the Crypt
  ['tank', 236, 212, 330, 221, 'low'], ['tank', 236, 273, 330, 282, 'low'],                                // the Cistern: the laser stands between the two
  ['bins', 196, 305, 211, 384, 'low'], ['bins', 236, 350, 251, 430, 'low'],                                // the Granary
  ['wall', 168, 236, 172, 262, 'low']                                                                      // the Weighing Hall: the wall behind the scales
];
// The cells: a passage along the north side of the room (z0 to wall - 1), a wall of masonry with a door into each cell, and
// the cells behind it in two rows, front and back. split: the x of the walls between cells. mid: the z of the wall between the
// rows. Each wall is three blocks thick, from the number given.
const CELLS3 = { wall: 331, mid: 380, split: [179, 219, 259, 299], front: [156, 196, 236, 276, 316], back: [146, 206, 226, 286, 326], side: 360, sideBack: 404, door: 8 };
// The columns of the Hall of the Sun, and the kings of the Gallery: x, z of each one's low corner.
const PILLARS3 = [];
for (const x of [244, 262, 306, 324]) for (const z of [92, 110, 150, 172]) PILLARS3.push([x, z]);
const KINGS3 = [[150, 82], [174, 82], [142, 132], [142, 166], [219, 128], [200, 180]];

// Lanterns: a post with a lit head. x, z, and the first cube of air where it stands.
const LANTERNS3 = [];
for (const [x, z] of [[256, 104], [316, 104], [256, 180], [316, 146], [158, 100], [210, 124], [158, 172], [170, 212], [240, 284], [330, 284], [186, 226], [160, 322], [250, 322], [322, 322]]) LANTERNS3.push([x, BASE3.up, z]);
for (const [x, z] of [[172, 212], [172, 284], [160, 100], [240, 172], [322, 100], [228, 212], [228, 284], [322, 240], [160, 322], [270, 322], [322, 400]]) LANTERNS3.push([x, BASE3.low, z]);
for (const [x, z] of [[390, 186], [460, 186], [390, 330], [460, 330]]) LANTERNS3.push([x, BASE3.low, z]);
for (const [x, z] of [[376, 256], [474, 200], [474, 312]]) LANTERNS3.push([x, BASE3.up, z]);
LANTERNS3.push([110, BASE3.low, 238], [110, BASE3.low, 273], [50, BASE3.low, 256], [440, BASE3.up, 126]);

// The Meridian: the bow of the ship of level two, bridge and all, lying on the dunes at the west side with the rest of her under
// the cliff behind. It is that level's bridge cube for cube, moved by dx, dy, dz: x0, x1 are its first cube and the one past its
// last, zc its centre line, floor the first cube of air over the deck and roof the first cube of the roof (level two's 12 and 30).
// door: the breach in her north side, facing the bunker (x from, to). gap: the hole in the front window (z from, to).
const SHIP3 = { x0: 4, x1: 124, zc: 330, dx: -876, dy: 62, dz: 202, floor: 74, roof: 92, door: [72, 81], gap: [322, 337] };
const shipHalf3 = x => x - SHIP3.dx < 900 ? 48 : Math.round(48 - (x - SHIP3.dx - 900) * 26 / 100);      // half her width at x, as level two has it
const inShip3 = (x, z) => x >= SHIP3.x0 && x < SHIP3.x1 && z >= SHIP3.zc - shipHalf3(x) && z < SHIP3.zc + shipHalf3(x);

const LEVEL3 = {
  start: [98, SHIP3.floor + 3, SHIP3.zc], yaw: Math.PI / 2,     // at the Meridian's helm, facing the front window and the dunes beyond it
  ship: { x0: SHIP3.x0, x1: SHIP3.x1 - 1, z0: SHIP3.zc - 48, z1: SHIP3.zc + 47, y: SHIP3.floor },
  skylight: [(SKY3.x0 + SKY3.x1 + 1) / 2, SKY3.top, (SKY3.z0 + SKY3.z1 + 1) / 2],
  exitLever: EXIT3.lever,                                  // the lever that opens the great door of the Stair of the Sun
  strong: [STRONG3.x + 2, BASE3.low, (STRONG3.door[0] + STRONG3.door[1] + 1) / 2],      // in front of the strongroom's door
  core: [STRONG3.core[0] + 1, BASE3.low, STRONG3.core[2] + 1],      // the power cores on their stand
  tower: [(SILO3.x0 + SILO3.x1 + 1) / 2, BASE3.dune + 16, (SILO3.z0 + SILO3.z1 + 1) / 2],
  laser: [288, BASE3.low, 246],                            // the lever that starts the mining laser
  lens: [308, BASE3.low + 6.5, 256.5],                     // where its beam leaves it
  control: [425, BASE3.up, 112],                           // the lever in the control room that drops the silo's shield
  heart: [HEART3[0] + 3, BASE3.low + 9, HEART3[2] + 3],    // the middle of the snare's heart
  ramp: [100, SHIP3.floor + 3, SHIP3.zc],                  // the helm on its dais: where she is started from
  coil: [36, BASE3.low, 256],                              // the drive coil, in the salvage vault
  // Names level one's code still looks for. Nothing of theirs is here, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};

// Bedrock breaks in this level, but not everywhere: what must stand for the level to work does not. Boxes (x0, y0, z0, x1, y1,
// z1): the lift's shaft with its hopper, chute and freight stairs; the sand plug the laser cuts its tube through; the silo; the
// strongroom's shell; the Stair of the Sun's stairs and stair house. Besides these, the lowest three cubes of the map and
// everything within KEEP_EDGE3 of its edge (the cliffs) never break.
const KEEP_EDGE3 = 40;
const KEEP3 = [
  [FREIGHT3.x0 - FREIGHT3.steps - 14, 0, ROOMS3.shaft.z0 - 5, ROOMS3.shaft.x1 + 1, 127, ROOMS3.shaft.z1 + 5],
  [ROOMS3.plug.x0 - 4, 0, ROOMS3.plug.z0 - 4, ROOMS3.plug.x1 + 4, BASE3.sand - 1, ROOMS3.plug.z1 + 4],
  [SILO3.x0 - SILO3.wall, 0, SILO3.z0 - SILO3.wall, SILO3.x1 + SILO3.wall, BASE3.sand - 1, SILO3.z1 + SILO3.wall],
  [ROOMS3.strong.x0 - 4, 0, ROOMS3.strong.z0 - 4, ROOMS3.strong.x1 + 2, ROOMS3.strong.y1 + 4, ROOMS3.strong.z1 + 4],
  [EXIT3.x0 - EXIT3.steps - 14, EXIT3.way[2] - 4, EXIT3.way[0] - 4, ROOMS3.stair.x0 - 1, 127, EXIT3.way[1] + 4],
  [ROOMS3.cistern.x1 + 8, 0, 0, ROOMS3.deep.x0 - 8, BASE3.sand - 1, 511],      // the heart of the wall between the temple and the Sanctum: the only way through is the tube
  ...RELAYS3.map(([x, y, z]) => [x - HOUSE3.half - HOUSE3.wall + 1, BASE3.sand, z - HOUSE3.half - HOUSE3.wall + 1, x + HOUSE3.half + HOUSE3.wall, y + HOUSE3.high + HOUSE3.wall - 1, z + HOUSE3.half + HOUSE3.wall])      // the blockhouses over the relays
];

// ---- Who and what is where ----
// The deck a spot is on says from what height to look down for its floor: out: the open dunes or the top of a rock. sun: under a
// sun shelter. ship: in the Meridian. up, low: the two decks (up also finds the terrace and the Sanctum's gallery).
// ctl: the control room. vault: the salvage vault.
const FROM3 = { out: 124, sun: SHADE3_Y - 2, ship: SHIP3.roof - 2, up: BASE3.roof - 2, low: BASE3.mid - 2, ctl: 42, vault: 18, strong: 16 };
RELAYS3.forEach((r, n) => { FROM3['house' + n] = r[1] + HOUSE3.high - 2; });      // inside each relay's blockhouse: under its roof
// Who lives where: kind, x, z, group, deck, and 1 for one who keeps to its spot.
const POSTS3 = [
  // On the dunes: sentries out of the sun under the shelters, the raiders' camp on the processional way, the guard on each relay.
  ['slinger', 238, 406, 'sun1', 'sun', 1], ['slinger', 232, 400, 'sun1', 'sun'],
  ['slinger', 280, 428, 'gate', 'out'], ['pyro', 292, 428, 'gate', 'out'], ['sniper', 270, 440, 'gate', 'out', 1], ['slinger', 281, 455, 'gate', 'house1', 1], ['slinger', 292, 466, 'gate', 'house1', 1], ['turret', 310, 468, 'gate', 'out', 1],
  ['slinger', 282, 350, 'camp', 'sun'], ['slinger', 290, 342, 'camp', 'sun'], ['pyro', 286, 316, 'camp', 'out'], ['turret', 286, 372, 'camp', 'out', 1],
  ['slinger', 242, 178, 'sun2', 'sun', 1], ['sniper', 236, 172, 'sun2', 'sun', 1],
  ['sniper', 172, 62, 'mesa', 'out', 1], ['slinger', 208, 84, 'mesa', 'out'], ['slinger', 190, 91, 'mesa', 'out'], ['slinger', 185, 67, 'mesa', 'house0', 1], ['pyro', 196, 77, 'mesa', 'house0', 1], ['turret', 200, 54, 'mesa', 'out', 1],
  ['slinger', 392, 112, 'mesa2', 'out'], ['sniper', 425, 82, 'mesa2', 'out', 1], ['slinger', 404, 150, 'mesa2', 'out'], ['slinger', 399, 87, 'mesa2', 'house2', 1], ['pyro', 410, 97, 'mesa2', 'house2', 1], ['turret', 414, 74, 'mesa2', 'out', 1],
  // Burrowers in the open sand, bonekites overhead, sunbacks basking well away from any shade.
  ['burrower', 150, 384, 'dune1', 'out'], ['burrower', 252, 302, 'dune2', 'out'], ['burrower', 322, 296, 'dune2', 'out'], ['burrower', 232, 122, 'dune3', 'out'], ['burrower', 330, 96, 'dune3', 'out'],
  ['burrower', 384, 300, 'dune4', 'out'], ['burrower', 204, 250, 'dune4', 'out'], ['burrower', 334, 256, 'plug', 'low'],
  ['kite', 200, 380, 'kite1', 'out'], ['kite', 214, 392, 'kite1', 'out'], ['kite', 196, 120, 'kite2', 'out'], ['kite', 420, 104, 'kite5', 'out'], ['kite', 388, 96, 'kite5', 'out'], ['kite', 360, 220, 'kite3', 'out'], ['kite', 372, 232, 'kite3', 'out'], ['kite', 150, 290, 'kite4', 'out'], ['kite', 136, 262, 'kite4', 'out'],
  ['sunback', 340, 400, 'bask1', 'out'], ['sunback', 140, 180, 'bask2', 'out'], ['sunback', 436, 176, 'bask3', 'out'],
  // The Hall of the Sun: the watch under the oculus.
  ['slinger', 252, 140, 'sky', 'up'], ['slinger', 318, 124, 'sky', 'up'], ['pyro', 276, 178, 'sky', 'up'],
  // The Gallery of Kings.
  ['slinger', 170, 104, 'kings', 'up'], ['slinger', 212, 136, 'kings', 'up'], ['sniper', 150, 176, 'kings', 'up', 1],
  // The Great Court: the east end, the middle under the terrace, the terrace itself, and the guard on the lift.
  ['slinger', 320, 214, 'court', 'up'], ['slinger', 290, 252, 'court', 'up'], ['turret', 240, 262, 'mid', 'up', 1], ['slinger', 230, 284, 'mid', 'up'], ['slinger', 256, 246, 'mid', 'up'],
  ['sniper', 232, 204, 'terrace', 'up', 1], ['slinger', 212, 204, 'terrace', 'up'],
  ['slinger', 160, 226, 'door', 'up'], ['pyro', 172, 282, 'door', 'up'], ['turret', 158, 256, 'door', 'up', 1],
  // The cells.
  ['slinger', 200, 350, 'cells', 'up'], ['slinger', 240, 356, 'cells', 'up'], ['pyro', 280, 350, 'cells', 'up'], ['slinger', 168, 398, 'cells2', 'up'], ['sniper', 320, 352, 'cells2', 'up', 1],
  // The undercroft.
  ['slinger', 184, 216, 'foot', 'low'], ['slinger', 190, 284, 'foot', 'low'],
  ['slinger', 176, 100, 'crypt', 'low'], ['pyro', 216, 170, 'crypt', 'low'], ['slinger', 270, 124, 'crypt', 'low'],
  ['slinger', 176, 404, 'stores', 'low'], ['slinger', 224, 330, 'stores', 'low'],
  // The quartermaster keeps to the east end of the Granary, behind the bins, with his guard.
  ['warden', 304, 392, 'overseer', 'low'], ['slinger', 290, 372, 'overseer', 'low'], ['pyro', 318, 378, 'overseer', 'low'], ['slinger', 276, 404, 'overseer', 'low', 1],
  ['slinger', 224, 232, 'pool', 'low'], ['turret', 274, 264, 'pool', 'low', 1], ['pyro', 224, 268, 'pool', 'low'], ['slinger', 300, 204, 'pool', 'low'],
  // The Sanctum: the silo's keeper and its guns on the floor, a watch on the gallery, and the crew of the control room.
  ['dredge', 424, 304, 'keeper', 'low'], ['slinger', 398, 212, 'keeper', 'low'], ['slinger', 398, 300, 'keeper', 'low'], ['turret', 452, 204, 'keeper', 'low', 1],
  ['sniper', 472, 256, 'gallery', 'up', 1], ['slinger', 424, 352, 'gallery', 'up'], ['turret', 446, 158, 'gallery', 'up', 1],
  ['slinger', 412, 128, 'control', 'ctl'], ['slinger', 438, 128, 'control', 'ctl']
];
// What lies about: kind, x, z, deck.
const CACHES3 = [
  ['medkit', 70, 312, 'ship'], ['ammo', 172, 346, 'sun'], ['medkit', 286, 344, 'sun'], ['plasma', 240, 174, 'sun'], ['ammo', 366, 262, 'sun'], ['medkit', 176, 290, 'sun'],
  ['ammo', 322, 150, 'up'], ['medkit', 150, 152, 'up'], ['arc', 250, 204, 'up'], ['medkit', 150, 290, 'up'], ['ammo', 160, 396, 'up'], ['bomber', 280, 410, 'up'], ['medkit', 240, 350, 'up'],
  ['medkit', 196, 290, 'low'], ['ammo', 270, 100, 'low'], ['plasma', 131, 209, 'strong'], ['ammo', 222, 290, 'low'], ['medkit', 320, 320, 'low'], ['ammo', 176, 420, 'low'],
  ['medkit', 376, 300, 'low'], ['ammo', 470, 256, 'low'], ['medkit', 406, 140, 'ctl'], ['bomber', 444, 140, 'ctl'], ['ammo', 60, 256, 'vault'], ['medkit', 30, 238, 'vault']
];
// Places noted in passing, for the end screen: x, z, name, deck, and about how high the player stands there.
const CHECKS3 = [[190, 84, 'the north mesa', 'out', 94], [286, 446, 'the temple gate', 'out', 79], [404, 104, 'the east mesa', 'out', 100], [286, 150, 'the Hall of the Sun', 'up', 28], [152, 256, 'the lift', 'up', 28], [152, 256, 'the Weighing Hall', 'low', 4],
  [284, 240, 'the mining laser', 'low', 4], [392, 256, 'the Sanctum', 'low', 4], [425, 126, 'the control room', 'ctl', 28], [EXIT3.out[0] + 4, 396, 'the head of the Stair of the Sun', 'out', 80], [88, 330, 'the Meridian', 'ship', SHIP3.floor + 3], [52, 256, 'the vault', 'vault', 4]];
// Secrets: x, y, z, how near, its name, what is there.
const SECRETS3 = [[204, 40, 204, 7, 'The quartermaster\'s shelf, up on the terrace of the Great Court', ['bomber', 'medkit']], [326, 4, 176, 8, 'A king\'s burial chamber, behind the last tomb of the Crypt', ['freezer', 'ammo']],
  [IDOL3.x + 1, 28, IDOL3.z - 4, 6, 'The idol of the sun, in the shrine at the back of the cells', ['arc', 'medkit']]];
