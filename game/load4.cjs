// For the tests: joins places4.js, level4.js and sim.js, as the page does for level four's worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['places4.js', 'level4.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src + '\nmodule.exports.L4 = { LEVEL4, BASE4, ROOMS4, BOWL4, RUN4, YARD4, CURTAIN4, FALL4, LAKE4, TANK4, PLUG4, FUSE4, CANYON4, CHANNEL4, PLATEAU4, STAIR4, COVER4, SECRETS4, LAKE_BLOCKS4, LAKE_BLOCK_Y4, STRIKE4, RAMP4, BULKHEAD4, FEED4, PANS4, RACKS4, HOUSES4, HEARTH4, PIPE4, SHIP4, SLEEP4, BURROWS4, NESTS4, TOWER4, HAIL4, POCKETS4, CHARGES4, SHIP4, inShip4, shipHalf4, top4, state4, markDirty, bodies: () => bodies };')(m);
module.exports = m.exports;
