// For the tests: joins places3.js, level3.js and sim.js, as the page does for level three's worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['places3.js', 'props3.js', 'level3.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src + '\nmodule.exports.L3 = { LEVEL3, BASE3, ROOMS3, SILO3, SKY3, LEAKS3, TERRACE3, LANTERNS3, SHADE3, DOORS3, doorWall3, doorSpot3, SHIP3, shipHalf3, inShip3, LIFT3, BIN3, FREIGHT3, LIFTPOSTS3, TUBE3, HEART3, markDirty, bodies: () => bodies };')(m);
module.exports = m.exports;
