# Pixel Physics Engine

A falling-pixel physics engine in the style of Noita, in 3D. The world is a glass box of 128 x 64 x 128 small cubes, and every cube follows the rules of its material. It runs in a web page and uses no libraries.

- 20 materials to pour, including sand, water, oil, lava, acid, gunpowder, TNT, glass, dirt, mud and wet sand
- Water that settles into puddles and levels out through pipes
- Fire, melting, dissolving and explosions
- Loose pieces that fall, tip over, tumble and break
- Building blocks such as walls, towers, arches, stairs and roofs, and a castle to explore
- A wizard who runs, jumps, floats and pours materials from a wand

## Ironwood, a game on the engine

`game/` holds a third-person shooter built on the same rules. Level one is a journey across five areas, each entered on one side and left on the far side: out of a crashed ship, through a tunnel an ancient worm bored under a ridge, across a forest with nest mounds and a buried cargo pod, over a stream and through a raider camp and its energy gate, across a boneyard to a second bore that has fallen in and must be dug open, and up a hill to a rescue beacon. The map is 1,024 x 64 x 256 cubes and all of it can be shot, burned, frozen, dug, dissolved or blown apart. Stone, metal, glass, wood and plastic each break their own way, and trees fall when their trunks are cut. Lighting the beacon calls a rescue ship, and waves of enemies until it lands and the player gets aboard. Every key can be changed on the start screen. Run it like the test map, from inside `game/`.

| File | What it does |
|---|---|
| `index.html` | The page, its screens and the list of controls |
| `sim.js` | The game's copy of the simulation: a larger map, more materials, and the requests under "The shooter" |
| `level.js` | The map's size and level one: the ground, the route, and the pieces it is built from (worm bore, ribs, bridge, bunker, mounds, pod, shed, gate, beacon, hanging loads, props, trees) |
| `game.js` | The player, the gun, the objectives, checkpoints and the main loop |
| `enemies.js` | The six kinds of enemy and how each behaves |
| `keys.js` | Which key or mouse button does what, the list where the player changes it, and remembering the choice |
| `world.js` | What bodies ask of the cubes: collisions, lines of sight, the way to the player |
| `render.js` | Drawing: the cubes by ray, then the characters and effects |
| `models.js` | The characters, built from small cubes, and how they move |
| `fx.js`, `hud.js`, `audio.js` | Sparks and beams, the interface, and the sound |
| `test-level.cjs`, `test-game.cjs` | Tests, run with Node.js |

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
