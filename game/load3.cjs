// For the tests: joins places3.js, level3.js and sim.js, as the page does for level three's worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['places3.js', 'props3.js', 'level3.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src + '\nmodule.exports.L3 = { LEVEL3, BASE3, ROOMS3, SILO3, SKY3, LEAKS3, TERRACE3, LANTERNS3, SHADE3, DOORS3, doorWall3, doorSpot3, SHIP3, shipHalf3, inShip3, LIFT3, BIN3, FREIGHT3, LIFTPOSTS3, TUBE3, HEART3, RELAYS3, SANDWALLS3, BLOCKED3, BARS3, WAYS3, POSTS3, CACHES3, SECRETS3, IDOL3, FALLS3, EXIT3, STRONG3, KEEP3, RELAY_DOORS3, HOUSE3, RELAY_HIGH3, ARCHES3, HOODOOS3, FROM3, MESAS3, DRIFTS3, CELLS3, STAIRS3B, GALLERY3, GATE3, duneTop3, markDirty, bodies: () => bodies };')(m);
module.exports = m.exports;
