// Level two: where things are aboard the Meridian. The page loads this beside level.js (so every name here ends in 2, to keep
// clear of level one's), and it is joined in front of level2.js and sim.js for the worker that builds the ship.
// The ship lies along x: the stern and its hangar in the west, the bridge in the bow in the east. z runs across it, y is up.

// The hull. x0 to x1: stern wall to the tip of the bow. zc: its middle line. half: half its width (outer faces).
// floor: the first cube of air over the deck. roof: the first cube of the roof slab. keel: the lowest cube of the hull.
// bow: where the sides start to draw in. cut: the first and last x of the gap where the machines sawed the ship in two.
const SHIP2 = { x0: 24, x1: 1000, zc: 128, half: 48, floor: 12, roof: 30, top: 32, keel: 3, bow: 900, cut: [485, 551] };
const shipHalf2 = x => x < SHIP2.bow ? SHIP2.half : Math.round(SHIP2.half - (x - SHIP2.bow) * 26 / 100);
// Is this place inside the hull? Between the two halves of the ship there is no hull at all.
const inShip2 = (x, y, z) => x >= SHIP2.x0 && x < SHIP2.x1 && (x < SHIP2.cut[0] - 5 || x > SHIP2.cut[1] + 5) && y >= SHIP2.keel && y < SHIP2.top && Math.abs(z - SHIP2.zc + .5) < shipHalf2(x);
// The rooms that hold air, stern to bow: name, first and last x of the inside. The locks either side of the Cut hold none.
const ROOMS2 = [['the hangar', 26, 157], ['the cargo spine', 162, 307], ['the garden', 312, 455], ['engineering', 580, 735], ['the foundry', 740, 875], ['the bridge', 880, 998]];
const roomAt2 = x => ROOMS2.findIndex(r => x >= r[1] - 2 && x <= r[2] + 2);
// The walls across the ship: x of the first of their four cubes, and what stands in the doorway (0 nothing, 1 a field that has to be opened).
const WALLS2 = [[158, 1], [308, 1], [456, 1], [476, 1], [556, 0], [576, 1], [736, 1], [876, 1]];
const DOOR2 = { z0: 121, z1: 134, top: 25 };                  // every doorway: across, and its highest cube of air

const LEVEL2 = {
  // The rescue ship from level one, down in the hangar with its tail to the open stern. The player starts inside it.
  pod: { x0: 44, x1: 86, z0: 116, z1: 140, y: 15 },     // y: the first cube of air over its floor
  mouth: { z0: 104, z1: 151, top: 27 },                      // the hangar's open end, shut to air by a field
  start: [58, 16, 128], yaw: -Math.PI / 2,                    // facing the tail door, and the open stern beyond it
  panel: [48.5, 19, 119.5],                                  // the switch that lowers its ramp
  booth: [150.5, 20, 88.5],                                  // the hangar's control booth, on the gallery: the switch for the inner door
  gallery: [100, 157, 82, 99, 18],                           // x from, to, z from, to, the height of its deck
  key: [286.5, 15, 92.5],                                    // the command key, on the cargo master's desk
  cage: [268, 304, 84, 110],
  keyDoor: [308, 128],
  loft: [225, 240, 166, 173, 20],                            // the block the ballast hopper stands on: x from, to, z from, to, the height of its top
  armoury: { x: 468, wall: 96, fuse: 112 },                  // in the lock before the Cut: its wall, and where the powder trail to the charge ends
  wreck: [506, 522, 70, 84, 15],                             // a piece of the ship adrift in the Cut: x from, to, z from, to, the height of its floor                                       // the door the key opens
  gantry: [468.5, 12, 164.5],                                // the console that runs the gantry out over the Cut
  beams: [[485, 494, 96, 104, 9], [505, 512, 92, 100, 8], [524, 532, 97, 105, 8], [542, 551, 96, 104, 9]],   // what is left of the keel in the gap, to jump along: x from, to, z from, to, top
  relays: [[615.5, 14, 105.5], [660.5, 15, 116.5], [708.5, 6, 160.5]],     // in the coolant pool, on the catwalk over the reactor, in the crawlway
  hatch: [694, 150],                                         // the way down to the crawlway
  bowField: [736, 128],
  fabs: [[770, 100], [806, 156], [846, 104]],                // the fabricators in the foundry
  helm: [976.5, 15, 128.5],
  // Names level one's code still looks for. Nothing of theirs is aboard, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};
LEVEL2.pylons = LEVEL2.relays;                                // the relays are hurt the way level one's pylons are
// What the worker reports on with every picture, in this order (see marks in level2.js): how much is left of each, 0 to 1.
const WATCH2 = { emitters: [0, 1], key: 2, relays: [3, 4, 5], fabs: [6, 7, 8], helm: 9 };
