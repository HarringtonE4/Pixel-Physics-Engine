// Level three: the buried raider base. The Meridian has been pulled out of her jump and down onto a desert world, and what holds
// her there is somewhere under the dunes. This file is the level's "mission": its stages and what it does each frame. The map
// itself is built by level3.js in the worker; places3.js says where things are.
// So far this is the bare map, to see how it runs: the base, the sand on its roof, and levers that let the sand in.
(() => {
const { G, say, tipOnce } = GAME;
const L = LEVEL3, B = BASE3;
const cmd = (...m) => G.cmds.push(...m);

const STAGES = [
  { id: 'in', title: 'Find a way into the base', hint: 'The raiders live under the sand, out of the sun. A glass skylight stands out of the dunes to the east. Break the glass and the desert pours in after it: ride the sand down.' },
  { id: 'look', title: 'Test map: try the sand', hint: 'Nobody lives here yet. Red levers open hatches in the roof and let the sand in. The far hall has a silo with a lever inside it: pull it and ride the sand up.' }
];

// What the worker last said: which weak points are open, and the silo's hatch.
const seen = { leaks: [], silo: 0, sky: 0 };
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, inside: false, pulled: LEAKS3.map(() => false), silo: false, skyGone: false });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); look(); } return M; };
const look = () => { Render.space = -1; Render.under = B.sand; };

const mission = {
  files: ['places3.js', 'level3.js', 'sim.js'],
  tall: true,                                                  // the map is twice as high as the others: the page loads afresh for it
  draft: true,                                                 // not a level yet: nobody is sent on here from level two
  PLACES: L, STAGES, POSTS: [], AMBUSHES: [], CACHES: [], CHECKS: [], SECRETS: [],
  lead: 'Level three, so far only its map. The Meridian has been pulled out of her jump and down onto a desert world. The raiders\' base lies under the dunes, out of the sun: two decks under a roof of rock, with the desert lying on the roof. Wherever the roof is opened, the sand comes in.',
  loading: 'Loading the desert',
  intro: ['The dunes', 'This is the bare map of level three, to see how it runs. T shows the speed readout.'],
  space: -1,
  orbit: [150, 108, 128, 86, 126],                             // the title screen's camera: round the ship's bow on the dunes
  traits: { 1: ['Bedrock', 'the rock the base is cut from: nothing breaks it'], 4: ['Sand', 'it slides to rest at a slope you can walk up'], 19: ['Glass', 'it holds the desert up until somebody breaks it'], 26: ['Lantern', 'shoot the post and the light comes down'] },

  enter() { M = null; seen.leaks = []; seen.silo = 0; seen.sky = 0; look(); },
  leave() { Render.under = 0; },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    seen.leaks = k.slice(1, 1 + k[0]); seen.silo = k[1 + k[0]]; seen.sky = k[2 + k[0]];
  },

  usable(P, near) {
    const m = state();
    for (let n = 0; n < LEAKS3.length; n++) { const v = LEAKS3[n].lever; if (!m.pulled[n] && near(v, 7) && Math.abs(P.y - v[1]) < 10) return ['leak' + n, 'Open the sand hatch']; }
    if (!m.silo && near(L.siloLever, 7) && Math.abs(P.y - L.siloLever[1]) < 10) return ['silo', 'Open the silo\'s roof'];
    return null;
  },
  use(id) {
    const m = state();
    if (id.startsWith('leak')) {
      const n = +id.slice(4), l = LEAKS3[n];
      m.pulled[n] = true; cmd({ k: 'act', what: 'leak', n });
      Sound.door(); say('', 'The hatch is open. The desert is coming in.', 3);
      tipOnce('leak', 'Sand', 'Sand slides until it lies at a slope you can walk up. A heap under a hatch grows until the dune above has emptied into it: against a wall or a ledge it becomes a ramp.');
    } else if (id === 'silo') {
      m.silo = true; cmd({ k: 'act', what: 'silo' });
      Sound.door(); say('The silo is filling', 'Stay on top of the sand and it carries you up to the dunes.', 5);
    }
    return true;
  },

  done(P) {
    const m = state();
    if (!G.opened) { G.opened = true; G.intro = false; }
    if (P.y < B.roof - 2) m.inside = true;
    return [m.inside];
  },
  goal(S, P) {
    if (S.id === 'in') return { p: L.skylight, label: 'Skylight' };
    return null;
  },
  note() {
    const P = G.player, deck = P.y >= B.sand ? 'on the dunes' : P.y >= B.up - 1 ? 'upper deck' : 'lower deck';
    return `Test map  ${deck}  x ${Math.round(P.x)}  height ${Math.round(P.y)}`;
  },

  tick(dt, P) {
    const m = state();
    m.t += dt;
    if (G.phase === 'intro' && Math.hypot(P.x - L.start[0], P.z - L.start[2]) > 30) G.phase = 'out';
    if (seen.sky && !m.skyGone) {                              // the skylight has shattered: the desert goes in after it
      m.skyGone = true;
      const far = Math.hypot(P.x - L.skylight[0], P.z - L.skylight[2]);
      Sound.hit('glass', far * .2); Sound.boom(4, far); G.shake = Math.max(G.shake, far < 60 ? .5 : .15);
      Fx.burst(L.skylight, 50, { c: [.84, .93, .95], speed: 30, up: 10, life: .9, size: .3, glow: 0 });
      if (!m.inside) say('The skylight has gone', 'The desert is pouring into the hall below. Go down with it.', 5);
    }
    // The lanterns nearest the eye light what is round them.
    const e = GAME.cam.eye, far = l => Math.hypot(l[0] - e[0], (l[1] + 14 - e[1]) * 2, l[2] - e[2]);
    const near = LANTERNS3.filter(l => World.mat(l[0], l[1] + 13, l[2]) === 26).sort((a, b) => far(a) - far(b)).slice(0, 5);
    for (const l of near) Fx.glow([l[0] + 1, l[1] + 15, l[2] + 1], 84, [2.1, 1.4, .66]);
    Sound.music(G.state === 'play', 0);
  },

  ending(won, clock) { return won ? ['Level three', 'There is no end to this map yet.'] : ['You are down', `Time ${clock(G.time)}.`]; },
  hud() {}
};
mission.state = state;
GAME.missions[3] = mission;
})();
