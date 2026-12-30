// For the tests: joins places2.js, level2.js and sim.js, as the page does for level two's worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['places2.js', 'level2.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src + '\nmodule.exports.L2 = { LEVEL2, SHIP2, ROOMS2, WALLS2, WATCH2, TARGETS, BAYS, VENTS, FIELDS, CLIMBED, held, passable, bodies: () => bodies };')(m);
module.exports = m.exports;
