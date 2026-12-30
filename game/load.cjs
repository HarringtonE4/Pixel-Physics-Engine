// For the tests: joins level.js and sim.js, as the page does for its worker, and hands back the simulation.
const fs = require('fs'), path = require('path');
const src = ['level.js', 'sim.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const m = { exports: {} };
new Function('module', src)(m);
module.exports = m.exports;
