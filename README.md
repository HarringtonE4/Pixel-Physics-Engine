# Pixel Physics Engine

A falling-pixel physics engine in the style of Noita, in 3D. The world is a glass box of 128 x 64 x 128 small cubes, and every cube follows the rules of its material. It runs in a web page and uses no libraries.

- 20 materials to pour, including sand, water, oil, lava, acid, gunpowder, TNT, glass, dirt, mud and wet sand
- Water that settles into puddles and levels out through pipes
- Fire, melting, dissolving and explosions
- Loose pieces that fall, tip over, tumble and break
- Building blocks such as walls, towers, arches, stairs and roofs, and a castle to explore
- A wizard who runs, jumps, floats and pours materials from a wand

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

The test map is worked on in a Claude project, and Claude copies each change here with `sync-from-project.sh`.
