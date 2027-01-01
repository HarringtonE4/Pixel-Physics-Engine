// For the tests: joins places4.js, level4.js and sim.js, as the page does for level four's worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['places4.js', 'level4.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src + '\nmodule.exports.L4 = { LEVEL4, BASE4, BOWL4, LAKE4, SPOKES4, YARDS4, HOUSES4, HEARTH4, DOOR_ICE4, TRAY4, DERRICK4, SLIDE4, HEAT4, PUMPS4, PUMP4, PIPES4, JOINTS4, SHIP4, inShip4, shipHalf4, NESTS4, SLEEP4, BURROWS4, BERGS4, COVER4, SECRETS4, POCKETS4, HAIL4, HAILERS4, top4, spoke4, state4, markDirty, bodies: () => bodies };')(m);
module.exports = m.exports;
