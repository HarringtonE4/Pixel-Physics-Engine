// The campaign save by itself (save.js), with a stand-in for the browser's storage. Run: node test-save.cjs
const assert = require('assert');
const box = {};
global.localStorage = { getItem: k => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); } };
const load = () => { delete require.cache[require.resolve('./save.js')]; return require('./save.js'); };

let S = load();
assert(!S.started && S.open(1) && !S.open(2) && S.next(4) === 1, 'a new save: only mission one is open');
S.visit(1);
assert(S.started && S.next(4) === 1);
let n = S.win(1, { rating: 'B', time: 900, clean: true, kit: { nades: 3 }, more: true });
assert(n.first && n.rating && n.time, 'the first win sets both records');
assert(S.open(2) && !S.open(3) && S.next(4) === 2 && S.kit(2).nades === 3, 'mission two is open, and Continue leads there');
n = S.win(1, { rating: 'C', time: 800, clean: true, more: true });
assert(!n.first && !n.rating && n.time && S.record(1).rating === 'B' && S.record(1).time === 800 && S.record(1).wins === 2, 'a worse rating does not replace a better one, a quicker time does');
n = S.win(1, { rating: 'S', time: 100, clean: false, more: true });
assert(!n.rating && !n.time && S.record(1).rating === 'B' && S.record(1).time === 800, 'a debug run sets no records');
n = S.win(2, { rating: 'S', time: 50, clean: false, more: true });
assert(n.first && S.open(3) && !S.record(2).rating && S.next(4) === 3, 'a debug run still opens the next mission');
S.visit(1);
assert(S.next(4) === 1, 'Continue goes back to the mission last begun');

S = load();                                                     // the page is opened again
assert(S.record(1).rating === 'B' && S.record(1).time === 800 && S.open(3) && !S.open(4) && S.next(4) === 1, 'it is all still there');
S.setDebug('open', true); assert(S.open(4));
S.setDebug('god', true);
S = load(); assert(S.debug.open && S.debug.god, 'the debug switches are kept too');
S.reset(); assert(!S.started && !S.record(1) && S.debug.god, 'reset forgets the wins and keeps the switches');
S.setDebug('open', false); assert(!S.open(2));
S.win(3, { clean: false, more: true }); assert(S.open(3) && !S.open(2) && S.open(4) && S.next(4) === 4, 'a mission finished out of turn stays open, and opens the one after it');

box['ironwood-campaign'] = '{"v":1,"done":{"1":{"rating":"<b>","time":"x"},"x":3,"2":null},"at":9,"kit":7}'; S = load();
assert(S.record(1) && !S.record(1).rating && !S.record(1).time && S.open(2) && !S.open(3) && S.next(4) === 2, 'a damaged save is read as far as it makes sense');
box['ironwood-campaign'] = 'not json'; S = load(); assert(!S.started, 'an unreadable save is a new save');

global.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }; S = load();
S.win(1, { rating: 'A', time: 10, clean: true, more: true });
assert(!S.stored && S.open(2), 'without storage it still works until the page closes');
const ride = S.carry(); S = load(); S.restore(ride); assert(S.open(2) && S.record(1).rating === 'A', 'and rides across a reload of the page');
console.log('save: all good');
