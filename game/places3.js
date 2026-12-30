// Level three: where things are in the raiders' base, buried under the dunes of a desert world. The page loads this beside
// level.js (so every name here ends in 3, to keep clear of the other levels'), and it is joined in front of level3.js and sim.js
// for the worker that builds the map. This level's map is twice as high as the others: 1024 x 128 x 256.
// x runs west to east, z north to south, y is up. The base has two decks under one roof, and the sand lies on the roof.

// Heights. low, up: the first cube of air over the lower and the upper deck. mid: the first cube of the slab between them.
// roof: the first cube of the roof slab. sand: the first cube of sand on it. dune: about where the sand's surface lies.
// z0, z1: the first and last cube of air across the base, north to south.
const BASE3 = { low: 4, mid: 40, up: 44, roof: 80, sand: 84, dune: 108, z0: 40, z1: 215 };
// The rooms: the first and last cube of air each way.
const ROOMS3 = {
  hall: { x0: 140, x1: 539, z0: 40, z1: 215, y0: 44, y1: 79 },          // the Lantern Hall, on the upper deck
  cistern: { x0: 140, x1: 519, z0: 40, z1: 215, y0: 4, y1: 39 },        // the Cistern, under it
  shaft: { x0: 84, x1: 135, z0: 102, z1: 153, y0: 4, y1: 79 },          // the lift shaft at the west end, through both decks
  vault: { x0: 24, x1: 79, z0: 96, z1: 159, y0: 4, y1: 27 },            // the salvage vault at the foot of the shaft
  plug: { x0: 520, x1: 559, z0: 104, z1: 151, y0: 4, y1: 39 },          // the passage east out of the Cistern, choked with sand
  deep: { x0: 560, x1: 959, z0: 40, z1: 215, y0: 4, y1: 79 },           // the Engine Deep: one room the height of both decks
  control: { x0: 960, x1: 999, z0: 100, z1: 155, y0: 44, y1: 67 }       // the control room, off the east end of the gallery
};
const GALLERY3 = 20;                                                    // how wide the gallery round the Engine Deep is
// The silo in the middle of the Engine Deep, from its floor to the roof: the first and last cube of air inside it, and how thick
// its walls are. Its roof is a hatch with the dunes lying on it.
const SILO3 = { x0: 746, x1: 773, z0: 114, z1: 141, wall: 4, door: [122, 133, 17] };      // door: z from, to, and its highest cube of air (west wall)
// The glass skylight over the Lantern Hall: the hole in the roof, and the highest cube of the glass box that stands over it.
const SKY3 = { x0: 470, x1: 489, z0: 118, z1: 137, top: 115 };
// Weak points in the roof: x, z of the middle, half the width of the hole, and where the lever that opens it stands (x, y, z).
const LEAKS3 = [
  { x: 340, z: 71, r: 3, lever: [352, 44, 86] },          // by the barracks terrace: its sand makes the ramp up
  { x: 240, z: 128, r: 3, lever: [240, 44, 150] },
  { x: 420, z: 170, r: 3, lever: [404, 44, 170] },
  { x: 660, z: 128, r: 3, lever: [640, 4, 128] },         // over the floor of the Engine Deep, 76 below
  { x: 860, z: 90, r: 4, lever: [840, 4, 100] }
];
// The barracks terrace along the north wall of the Lantern Hall: x from, to, the last z of it, and the first cube of air over it.
const TERRACE3 = { x0: 300, x1: 379, z1: 63, top: 70 };
// The lift in the shaft: a platform against the east wall, between the doors of the two decks. It hangs against a hopper of sand
// on the far side of the shaft: with the hopper full the platform is up, and as the sand runs out of the hopper it sinks.
// low, high: the first cube of air over the platform at the bottom and at the top.
const LIFT3 = { x0: 104, x1: 135, z0: 112, z1: 143, low: BASE3.low, high: BASE3.up };
// The hopper: the first and last cube of the inside. hatch: the hole in its floor (x from, to, z from, to). chute: the hole in
// the roof over it that fills it again (x, z of the middle, half its width). full: how much sand counts as full.
const BIN3 = { x0: 87, x1: 98, z0: 121, z1: 134, y0: 36, y1: 61, hatch: [91, 94, 126, 129], chute: [92.5, 127.5, 3] };
BIN3.full = Math.round((BIN3.x1 - BIN3.x0 + 1) * (BIN3.z1 - BIN3.z0 + 1) * (BIN3.y1 - BIN3.y0 + 1) * .72);
// The freight stairs: from a landing by the upper door they climb west along the north wall of the shaft, on into the rock and
// up through the sand inside a bunker, and come out on the dunes by the ship's bow. One step up for each cube west of x0.
// door: the bunker's door, in its south side (x from, to, and its z).
const FREIGHT3 = { x0: 135, z0: 102, z1: 109, steps: BASE3.dune - BASE3.up, door: [61, 68, 111] };
// The mining laser in the Cistern and the tube it melts through the sand plug: the first and last cube of the bore along x and
// across z, its floor, and how high it is. The glass round it is two cubes thick. per: ticks of the map for each cube of length.
const TUBE3 = { x0: 484, x1: 597, z0: 123, z1: 132, y0: BASE3.low, high: 13, per: 34, gun: [452, BASE3.low, 128] };
// The heart of the snare, at the foot of the silo: the first cube of its plinth (x, y, z of its low corner).
const HEART3 = [757, BASE3.low, 125];
// Where the lift is worked from: by its door on each deck (x, y, z).
const LIFTPOSTS3 = [[143, BASE3.up, 108], [143, BASE3.low, 108], [121, BASE3.up, 110]];      // the last is on the landing at the foot of the freight stairs
// The stairs up to the gallery in the Engine Deep, beside its north side: they go up eastwards from x0.
const STAIRS3B = { x0: 600, z0: 60, z1: 71 };
// Sun shelters on the dunes: a metal roof on four posts, where the raiders' sentries stand out of the sun. x, z of the middle.
const SHADE3 = [[160, 128], [250, 116], [340, 138], [420, 120], [560, 128], [655, 118], [73, 128]];      // the last one stands at the Meridian's bow
const SHADE3_HALF = 9, SHADE3_Y = 123;                              // half its width, and the first cube of its roof
// Lanterns: a post with a lit head. x, z, and the first cube of air where it stands.
const LANTERNS3 = [];
for (let x = 170; x <= 520; x += 50) for (const z of [84, 172]) LANTERNS3.push([x, BASE3.up, z]);
for (let x = 180; x <= 480; x += 100) for (const z of [84, 172]) LANTERNS3.push([x, BASE3.low, z]);
for (let x = 600; x <= 920; x += 80) for (const z of [76, 180]) LANTERNS3.push([x, BASE3.low, z]);
for (let x = 620; x <= 900; x += 140) for (const z of [48, 207]) LANTERNS3.push([x, BASE3.up, z]);
LANTERNS3.push([110, BASE3.low, 110], [110, BASE3.low, 145], [50, BASE3.low, 128], [980, BASE3.up, 128]);

const LEVEL3 = {
  start: [78, 110, 128], yaw: Math.PI / 2,                 // on the dunes beside the ship, facing east
  ship: { x0: 10, x1: 58, z0: 114, z1: 141, y: 108 },      // what shows of the Meridian, held down on the sand
  skylight: [(SKY3.x0 + SKY3.x1 + 1) / 2, SKY3.top, (SKY3.z0 + SKY3.z1 + 1) / 2],
  siloLever: [SILO3.x1 - 2, BASE3.low, 128],
  tower: [(SILO3.x0 + SILO3.x1 + 1) / 2, 124, (SILO3.z0 + SILO3.z1 + 1) / 2],
  laser: [444, BASE3.low, 120],                            // the lever that starts the mining laser
  lens: [464, BASE3.low + 6.5, 128.5],                     // where its beam leaves it
  control: [990, BASE3.up, 128],                           // the lever in the control room that drops the silo's shield
  heart: [HEART3[0] + 3, BASE3.low + 9, HEART3[2] + 3],    // the middle of the snare's heart
  ramp: [64, 108, 128],                                    // by the Meridian's bow: where she is started from
  coil: [36, BASE3.low, 128],                              // the drive coil, in the salvage vault
  // Names level one's code still looks for. Nothing of theirs is here, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};
