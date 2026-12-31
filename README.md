# Pixel Physics Engine

A falling-pixel physics engine in the style of Noita, in 3D. The world is a glass box of 128 x 64 x 128 small cubes, and every cube follows the rules of its material. It runs in a web page and uses no libraries.

- 20 materials to pour, including sand, water, oil, lava, acid, gunpowder, TNT, glass, dirt, mud and wet sand
- Water that settles into puddles and levels out through pipes
- Fire, melting, dissolving and explosions
- Loose pieces that fall, tip over, tumble and break
- Building blocks such as walls, towers, arches, stairs and roofs, and a castle to explore
- A wizard who runs, jumps, floats and pours materials from a wand

## Ironwood, a game on the engine

`game/` holds a third-person shooter built on the same rules. Level one is a journey across five areas, each entered on one side and left on the far side: out of a crashed ship and past a skitter nest that has to be burned out, through a tunnel an ancient worm bored under a ridge, across a forest with nest mounds and a buried cargo pod, over a river gorge and through a raider camp and its energy gate, across a boneyard to a second bore that has fallen in and must be dug open, and up a hill to a rescue beacon inside a walled stronghold. A shield dome covers the stronghold until three pylons are brought down: one on a wooden tower, one in a pond of acid, one in a cave off the second bore. The map is 1,024 x 64 x 256 cubes and all of it can be shot, burned, frozen, dug, dissolved or blown apart. Stone, metal, glass, wood and plastic each break their own way, and trees fall when their trunks are cut. The trees are tall, with crowns that start well above head height, so there is room to walk and to see under them. The gorge is too wide and its far rim too high to jump: a winch house upstream runs a drawbridge out, a leaning giant of a tree can be cut down across the gap, or the river can be frozen into a path to a ledge on the far side. The worm's ribs are bone, which stands like stone but breaks more easily. The melee attack is a kinetic pulse that throws enemies back, digs earth and breaks through wood, ice and bone. Two families of enemy live on the level. Skitters come in three kinds, each hatching from its own kind of nest: the biter from mounds, the spitter that lobs acid from acid blisters, and the flyer that drops acid from hives on spires of bone. Raiders come in three kinds too: the rifleman, the flame thrower whose tanks go up when it dies, and the laser sniper, whose red line stops moving just before its beam of fire. A few big machines and beasts are bosses. Each kind of enemy has a weakness (the pulse, acid, fire or electricity) that does double damage to it, and electricity runs through any pool of water or acid. Every nest wears a dry husk that burns: a flame, a spark, a blast or rounds from a hot gun on the outside burn through to the brood, and a hive also comes down if its spire is cut. A spitter or a flyer that dies spills its acid: it eats a dish into the ground, bakes it to a crust, and stands there as a pool for about a quarter of a minute. A gun found on the ground is taken at once if the player carries only the machine gun; otherwise it waits until the player swaps it for the one carried. The stronghold has turrets on its gate towers and an alarm mast whose lamp can be shot out before it calls for help. Lighting the beacon calls a rescue ship a minute out, waves of raiders, and a siege mech that keeps the ship from landing while it lives: while the ship waits, destroying the mech is the objective and the marker is on it. The raiders and the mech come down in drop pods: a red ring marks where each will land, and a raider pod stays where it fell, as cover for either side. The end screen gives a rating from the time taken, the times the player went down, three secrets, the nests destroyed and the alarm. Going down ends the mission, on every level: it starts again from the beginning on a fresh map. Every key can be changed on the start screen. Run it like the test map, from inside `game/`.

| File | What it does |
|---|---|
| `index.html` | The page, its screens and the list of controls |
| `sim.js` | The game's copy of the simulation: a larger map, more materials, and the requests under "The shooter" |
| `level.js` | The map's size and level one: the ground, the route, and the pieces it is built from (worm bore, ribs, the gorge with its drawbridge, winch house and giants, bunker, mounds, pod, shed, gate, pylons, the fort and its shield dome, the alarm mast, beacon, hanging loads, props, trees) |
| `game.js` | The player, the gun, the objectives, checkpoints and the main loop |
| `enemies.js` | The kinds of enemy, the turret and the siege mech, and how each behaves |
| `keys.js` | Which key or mouse button does what, the list where the player changes it, and remembering the choice |
| `world.js` | What bodies ask of the cubes: collisions, lines of sight, the way to the player |
| `render.js` | Drawing: the cubes by ray, then the characters and effects |
| `models.js` | The characters, built from small cubes, and how they move |
| `fx.js`, `hud.js`, `audio.js` | Sparks and beams, the interface, and the sound |
| `places2.js`, `level2.js` | Level two's places, and its map: the carrier Meridian, built in the same worker in place of level one |
| `mission2.js` | Level two's objectives, who lives where, hull breaches, suit air and the airlocks |
| `mechs.js` | Level two's own machines, the scrapper and the overseer, and their models |
| `places3.js`, `level3.js` | Level three's places (rooms, doorways, the big pieces in each room, who stands where), and its map: an old temple under the dunes of a desert basin. This map is square and twice as high as the others (512 x 128 x 512), so the page loads again when changing to or from it |
| `props3.js` | Level three's pieces: the big ones that lie across each room (fallen columns, roof falls, tombs, settling tanks, grain bins, the priests' cells), and 33 kinds of scatter to hide behind and destroy, put down where places3.js leaves room |
| `dwellers3.js` | Level three's own enemies: the burrower (swims under loose sand), the Dredge (armoured until falling sand chokes it; it rams, slams, drags, throws shells, and a sand hatch opened over it takes a quarter of its health), the sunback (hunts the warmest thing it sees, raiders included), the bonekite (a glider that stoops on whoever is out on the dunes) and the raider overseer (a shielded officer who carries the strongroom's key and throws bombs onto whoever he cannot see) |
| `mission3.js` | Level three's mission: its fifteen objectives, the field relays, the lift, the overseer's key and the power core, the mining laser, the way out, the sun, the lanterns and the ending |
| `test-level.cjs`, `test-game.cjs`, `test-level2.cjs` | Tests, run with Node.js (`load.cjs` and `load2.cjs` join the files the way the page does) |

Level two (third pass) follows on from the rescue: the ship sets down in the hangar of the carrier Meridian, in low orbit, and the carrier is overrun by machines. The way leads from the stern to the bow through seven areas: the hangar, the cargo spine, a garden under a glass roof, the Cut where the machines have sawn the ship in two, engineering, a foundry and the bridge. Only the outer shell cannot be broken (the keel, the ribs and the roof). Everything inside it is metal or plastic and can be shot, blown or cut apart: the deck plating, the walls across the ship, galleries, stairs and cranes, and what is cut off from the deck falls. A lancer's beam and the overseer's cut through whatever the player stands behind, scrappers drive up and over what is in their way, and a player who cuts through a wall instead of opening its door has still got past it. The hull plates and windows break too: a hole right through the hull empties the room of air, drags out whatever is not bolted down, puts out fires, and is closed after a few seconds by an emergency field. Crouching locks the player's boots to the deck. Out in the Cut there is no air and little weight. The raiders follow the rescue ship up and blow their way in through the garden's glass roof, and from then on raiders and machines fight each other as well as the player. Several things aboard are puzzles made of the engine's own materials: fabricators that build machines out of a ceramic crucible of molten metal, which can be cracked, burst, or quenched from the coolant pipe overhead; an open glass bin of ballast sand that pours into a slope up to what is hidden in it; a powder trail the raiders laid to a charge on the armoury wall and never lit; cargo pods hung from two clamps over whoever stands beneath. Two rooms have two levels. The cargo spine is a pit cut down to the keel plates with a gallery along each wall, steps between them, and a footbridge across; the key is up on the far gallery, and a stretch of that gallery is missing. The foundry has a trench down its middle with a causeway over it, and on the causeway a glass vat of acid that floods whichever side it is broken on. Power cells stand about the ship: break one's glass jar and it lets go a bolt into everything near and through any water or acid it stands in, with a spray of sparks; the cracked ones arc by themselves every few seconds. Steam pipes have sight glasses: break one and the pipe empties into the room, scalding flesh and blinding machines, and the steam comes down again as water. On the bridge stands the overseer, bolted to the deck in front of the helm: it sweeps the room with a cutting beam at chest height, which a crouch or a pillar keeps off, and calls scrappers while it lives. With the helm taken the bridge has to be held for a minute while the jump drive spins up; the level ends as the ship jumps, with a rating from S to C on the end card. The level is chosen on the title screen, or reached with "Continue" after level one. `game.js` plays any level after the first as a "mission" (`GAME.missions`), so both levels share the player, the guns and the enemies.

Level three is an old temple under the dunes of a desert world, which the raiders have made their base. The map is a square basin ringed by rock cliffs, with mesas, arches of rock, a temple gate and the tops of buried columns standing out of the sand. The Meridian lies at its west side: she is level two's bridge, cube for cube, and the level starts and ends at her helm. On the dunes the sun burns, and only something overhead gives shade: a raiders' shelter, or an arch. The way in is the oculus, a glass window in the temple's roof, but a field stands round it until three relays are broken, one toward each side of the basin: on the north mesa, up a ramp of sand, behind the gate in the south, and on the east mesa. Each relay stands in a plated blockhouse with a guard inside, a turret by the door and a blast wall behind the door, so it cannot be shot from outside. Under the sand are eight rooms on two low decks (the Hall of the Sun, the Gallery of Kings, the Great Court and the priests' cells above; the Weighing Hall, the Crypt, the Cistern and the Granary below), then the Sanctum, which is the height of both. Nothing runs straight: a fallen column, a roof fall, a tomb or a row of grain bins lies across every room, so the way winds round their ends. Sand lies in the corners already, and in three of them the roof cracked long ago, so a heap stands to the roof and is fed from the dunes. Each room is named, with what it was to its builders and is to the raiders, the first time the player walks in. An idol stands in a shrine at the back of the cells: take what lies by it and a hatch over the shrine's door lets the desert in. Stretches of the outer walls are old masonry with the desert behind them: shoot or blast a hole and the sand comes in, and wherever sand comes in it slides to a slope that can be walked up, so a heap under a roof hatch becomes a ramp. In this level the bedrock the temple is cut from breaks too, about as hard as stone is elsewhere, and the old masonry is half as hard: a grenade against a roof lets the dunes in. What the level cannot do without stays solid (`KEEP3` in places3.js): the map's floor and cliffs, the lift shaft, the strongroom, the blockhouses, the wall between the temple and the Sanctum, and the stair out. Plasma (the plasma cutter, and the raider sniper's laser) burns away the sand or glass it strikes and fuses the sand round the hole to glass. Raiders who join a fight come out of guard rooms in the walls or down a teleport beam. From the oculus the way goes to a lift that hangs against a hopper of sand (empty the hopper and it sinks, fill it from the dunes and it rises), down to the undercroft, where the mining laser in the Cistern has no power core: the raiders' overseer in the Granary carries the key to the strongroom by the lift, and a core from its rack goes in the laser. The laser then melts a tube of glass through a plug of sand while raiders come out of the guard rooms for it (they go for the laser itself, and throw bombs at a player they cannot see). Through the tube is the Sanctum: up to its control room, into the silo to break what holds the ship, and out by the Stair of the Sun, a hall whose great roof door lets a dune in as a ramp up to the doorway where the builders' stair goes on to the dunes. Then back to the ship, which then needs a part fetched from the vault at the foot of the lift; her drive wakes only while the player stands at the helm. `node test-level3.cjs` builds the map and checks that it stands; `leak`, `exit`, `rock`, `lift`, `tube`, `wall`, `relay`, `trap` and `plasma` after it also test a sand hatch, the great door's ramp and the stair out, what breaks and what holds, the lift with a rider, the laser's tube with a walker, the old masonry, the relays with the oculus's field, the idol's trap, and plasma on sand.

`game/sim.js` started as a copy of `test-map/sim.js`. A fix to one does not reach the other by itself.

## Run it

The page has to come from a web server, because browsers don't start its simulation from a file opened directly. With Python installed:

```
cd test-map
python3 -m http.server 8000
```

Then open http://localhost:8000 in a browser with WebGL 2. The controls are listed under "Controls" on the page.

## Files in `test-map/`

| File | What it does |
|---|---|
| `index.html` | The page and its layout |
| `app.js` | Drawing, camera, mouse and keyboard controls |
| `sim.js` | The simulation: materials and all their rules |
| `kit.js` | The building blocks |
| `castle-map.js` | The castle map |
| `wizard.js` | The wizard's movement, looks and camera |
| `test-*.cjs` | Tests, run with Node.js |

## Tests

Run the one that covers what you changed, from inside `test-map/`:

```
node test-sim.cjs rules
node test-castle.cjs
node test-wizard.cjs
```

A few tests take the simulation file as an argument, for example `node test-burning.cjs ./sim.js`. Most tests print measurements to read rather than a pass or fail.

## How this repository is updated

The test map and the game are worked on in a Claude project, and Claude copies each change here with `sync-from-project.sh`.
