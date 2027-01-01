// Level two: where things are aboard the Meridian. The page loads this beside level.js (so every name here ends in 2, to keep
// clear of level one's), and it is joined in front of level2.js and sim.js for the worker that builds the ship.
// The ship lies along x: the stern and its hangar in the west, the bridge in the bow in the east. z runs across it, y is up.

// The hull. x0 to x1: stern wall to the tip of the bow. zc: its middle line. half: half its width (outer faces).
// floor: the first cube of air over the deck. roof: the first cube of the roof slab. keel: the lowest cube of the hull.
// bow: where the sides start to draw in. cut: the first and last x of the gap where the machines sawed the ship in two.
const SHIP2 = { x0: 24, x1: 1000, zc: 128, half: 48, floor: 12, roof: 30, top: 32, keel: 3, bow: 900, cut: [485, 551] };
const shipHalf2 = x => x < SHIP2.bow ? SHIP2.half : Math.round(SHIP2.half - (x - SHIP2.bow) * 26 / 100);
// Is this place inside the hull? Between the two halves of the ship there is no hull at all.
const inShip2 = (x, y, z) => inCrown2(x, y, z) && y < CROWN2.roof + 2 || x >= SHIP2.x0 && x < SHIP2.x1 && (x < SHIP2.cut[0] - 5 || x > SHIP2.cut[1] + 5) && y >= SHIP2.keel && y < SHIP2.top && Math.abs(z - SHIP2.zc + .5) < shipHalf2(x);
// The rooms that hold air, stern to bow: name, first and last x of the inside. The locks either side of the Cut hold none.
const ROOMS2 = [['the hangar', 26, 157], ['the cargo spine', 162, 307], ['the garden', 312, 455], ['engineering', 580, 735], ['the foundry', 740, 875], ['the bridge', 880, 998], ['the crown', 834, 966]];
// The crown: a round room on the ship's back, over the bridge and the end of the foundry. x, z: its middle. r: out to the outer face
// of its wall. y: the first cube of air over its floor. roof: the first cube of its roof. Its floor slab is the ship's own roof.
const CROWN2 = { x: 900, z: 128, r: 66, y: 33, roof: 58, oculus: 24 };
const crownFar2 = (x, z) => Math.hypot(x - CROWN2.x, z - CROWN2.z);
const inCrown2 = (x, y, z) => y > SHIP2.top - 1 && crownFar2(x, z) < CROWN2.r;
const roomAt2 = (x, y = 12) => y > SHIP2.top - 2 && Math.abs(x - CROWN2.x) < CROWN2.r ? 6 : ROOMS2.findIndex((r, n) => n < 6 && x >= r[1] - 2 && x <= r[2] + 2);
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
  // The cargo spine has two storeys: a pit down to the keel plates in the middle, and a gallery along each wall. x and z: the pit.
  // low, up: the first cube of air over the pit's floor and over the galleries. notch: the stretch of the north gallery the machines
  // cut away, too wide to jump. bridge: the footbridge over the pit, which is the only way onto the far end of the north gallery.
  hold: { x0: 182, x1: 289, z0: 106, z1: 149, low: 4, up: 16, notch: [197, 238], bridge: [244, 251], sump: [252, 272, 112, 143] },
  key: [276.5, 19, 92.5],                                    // the command key, on the cargo master's desk
  cage: [262, 289, 82, 105],                                 // on the north gallery, at its far end
  keyDoor: [308, 128],
  // The raiders' cutter: the pane of the garden's glass roof it sets down on (x and z of the roof beams at that pane's corner).
  // It stands on the beams, 22 long, and cuts its way in through the middle of the pane: the hole is 6 by 6, at x + 6 and z + 6.
  cutter: [400, 112],
  loft: [291, 306, 166, 173, 20],                            // the block the ballast hopper stands on: x from, to, z from, to, the height of its top
  armoury: { x: 468, wall: 96, fuse: 112 },                  // in the lock before the Cut: its wall, and where the powder trail to the charge ends
  // The Cut. The machines' saw is still jammed in it: a disc on edge across the gap, too tall to climb, its middle far below the
  // ship. x: the faces of it. cy and r: the height of its middle and how big it is round. The only way over is round its rim.
  saw: { x0: 515, x1: 521, cz: 128, cy: -12, r: 74 },
  // What floats there, to jump along: x from, to, z from, to, the height of its top (the first cube of air), and what it is.
  // North about: five pieces, and the third carries an air tank. South about: three, further apart, and no air.
  debris: [
    [490, 503, 84, 97, 12, 'deck'], [488, 502, 48, 61, 15, 'engine'], [508, 530, 18, 34, 13, 'tank'], [535, 549, 46, 59, 16, 'deck'], [533, 546, 83, 97, 12, 'hold'],
    [491, 503, 166, 178, 14, 'hold'], [506, 526, 208, 223, 16, 'cabin'], [536, 548, 170, 182, 12, 'deck']
  ],
  lips: [[480, 490, 118, 138, 12], [546, 555, 118, 138, 12]],   // the two stubs of deck under the doors, the same way
  tank: [519.5, 13, 23.5],                                   // the air tank
  relays: [[615.5, 14, 105.5], [660.5, 15, 116.5], [708.5, 6, 160.5]],     // in the coolant pool, on the catwalk over the reactor, in the crawlway
  hatch: [694, 150],                                         // the way down to the crawlway
  bowField: [736, 128],
  fabs: [[770, 100], [806, 156], [846, 100]],                // the fabricators in the foundry
  // The melt: the trench the machines cut down the middle of the foundry, with a causeway across its middle and their acid vat
  // standing on the causeway. low: the first cube of air over the trench's floor.
  melt: { x0: 750, x1: 866, z0: 112, z1: 144, low: 4, cause: [804, 811], vat: [804, 134, 811, 143] },
  helm: [976.5, 15, 128.5],
  // The stairs from the bridge up to the crown, one along each side wall: x of the first step, z from, to. Two cubes of x to a step. Just one square
  // of the path field wide, its middle in the middle, with two-cube rails on the next squares' middles: machines keep to the middle of it.
  stairs: [[886, 91, 97], [886, 159, 165]],
  // Power cells: the corner of each one's 3 x 3 foot, the height it stands at, and 1 if its jar is cracked (that one arcs by itself).
  cells: [[104, 12, 125, 1], [142, 12, 152, 0], [624, 12, 96, 1], [606, 12, 156, 0], [606, 12, 162, 0], [784, 4, 128, 0], [840, 4, 122, 1], [890, 12, 116, 0], [890, 12, 140, 0],
    [260, 5, 126, 0], [214, 4, 103, 1], [264, 16, 156, 0],
    [890, 33, 118, 0], [907, 33, 118, 0], [890, 33, 135, 0], [907, 33, 135, 0]],                      // the cargo spine: in the sump, under the gap in the north gallery, by the turret on the south gallery
  // Steam: the pipes, as the two ends of each one's middle line, and the sight glasses on them: x, y, z, the way the steam blows
  // (x and z), and which way the pipe runs there (0 along x, 1 up, 2 along z).
  pipes: [[129, 12, 172, 129, 29, 172], [593, 12, 83, 593, 29, 83], [689, 12, 83, 689, 29, 83], [657, 12, 172, 657, 29, 172], [801, 12, 83, 801, 29, 83], [833, 12, 172, 833, 29, 172], [200, 9, 148, 274, 9, 148]],
  steam: [[129, 16, 172, 0, -1, 1], [593, 16, 83, 0, 1, 1], [689, 16, 83, 0, 1, 1], [657, 16, 172, 0, -1, 1], [801, 16, 83, 0, 1, 1], [833, 16, 172, 0, -1, 1], [216, 9, 148, 0, -1, 0], [262, 9, 148, 0, -1, 0]],
  // Names level one's code still looks for. Nothing of theirs is aboard, so they sit where nothing can reach them.
  cell: [-99, -99, -99], generator: [-99, -99, -99], console: [-99, -99, -99], winch: [-99, -99, -99], locker: [-99, -99, -99], alarm: [-99, -99, -99], nest: [],
  pylons: [[-99, -99, -99], [-99, -99, -99], [-99, -99, -99]]
};
LEVEL2.pylons = LEVEL2.relays;                                // the relays are hurt the way level one's pylons are
// What the worker reports on with every picture, in this order (see marks in level2.js): how much is left of each, 0 to 1.
const WATCH2 = { emitters: [0, 1], key: 2, relays: [3, 4, 5], fabs: [6, 7, 8], helm: 9, cells: 10, steam: 10 + LEVEL2.cells.length, rods: 10 + LEVEL2.cells.length + LEVEL2.steam.length };     // cells, steam, rods (the lit rod inside each cell's jar): the first of each. After the rods: the reactor, then every light
