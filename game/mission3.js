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
const seen = { leaks: [], silo: 0, sky: 0, lamps: [] };
let M = null;                                                  // this journey's own state
const fresh = () => ({ journey: G.posts, t: 0, inside: false, pulled: LEAKS3.map(() => false), silo: false, skyGone: false, heat: 0, sun: false, gasp: 0, out: LANTERNS3.map(() => false), sparks: [] });
const state = () => { if (!M || M.journey !== G.posts) { M = fresh(); look(); } return M; };
const look = () => { Render.space = -1; Render.under = B.sand; };

// ---- Lanterns ----
// A lantern is a lit core in a glass case. Break the case and the core lets go: the light goes out, what is left of the glass
// flies apart, and sparks spit from the post for a few seconds. The sparks are embers: they light whatever will burn.
const rand = (a, b) => a + Math.random() * (b - a);
const lampMid = l => [l[0] + 1, l[1] + 14, l[2] + 1];
function breakLantern(n, m, P) {
  const mid = lampMid(LANTERNS3[n]), far = Math.hypot(P.x - mid[0], P.y - mid[1], P.z - mid[2]);
  m.out[n] = true;
  cmd({ k: 'fill', x: mid[0], y: mid[1], z: mid[2], r: 3.6, t: 0, only: 26 });                                   // the core is spent
  cmd({ k: 'smash', x: mid[0], y: mid[1], z: mid[2], r: 3.6, d: [0, 1, 0], force: .5, chance: 1 });               // and the rest of the glass goes
  cmd({ k: 'gibs', x: mid[0], y: mid[1], z: mid[2], n: 14, t: 12, v: [0, .35, 0], wide: .9, size: 1.5 });
  Fx.burst(mid, 44, { c: [1, .92, .55], c2: [1, .6, .2], speed: 34, up: 10, life: .8, size: .22 }); Fx.light(mid, 60, [2.6, 1.9, .9], .45);
  Sound.hit('glass', far * .25); Sound.zap(far * .5);
  m.sparks.push({ p: mid, t: rand(2.5, 4), next: 0 });
  if (far < 70) tipOnce('lantern', 'Lanterns', 'A lantern is a lit core in a glass case. Break the glass and it goes out in a shower of sparks, which light anything that burns. The dark is cover for both sides.');
}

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
  traits: { 1: ['Bedrock', 'the rock the base is cut from: nothing breaks it'], 4: ['Sand', 'it slides to rest at a slope you can walk up'], 19: ['Glass', 'it holds the desert up until somebody breaks it'], 26: ['Lantern', 'a lit core in a glass case: break the glass and it goes out in sparks'] },

  enter() { M = null; seen.leaks = []; seen.silo = 0; seen.sky = 0; seen.lamps = []; look(); },
  leave() { Render.under = 0; },

  report(m) {
    const k = m.marks;
    if (!k || m.epoch !== (G.epoch || 0)) return;
    seen.leaks = k.slice(1, 1 + k[0]); seen.silo = k[1 + k[0]]; seen.sky = k[2 + k[0]]; seen.lamps = k.slice(4 + k[0], 4 + k[0] + k[3 + k[0]]);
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
    // ---- The sun ----
    // On the dunes the suit soaks up the sun: about twelve seconds of it, and then it burns. Any shade stops the clock, and so does
    // the base. Shade is whatever stands between the player's head and the sun.
    const head = [P.x, P.y + P.tall - 1, P.z], s = G.sun;
    m.sun = P.y >= B.sand - 2 && !P.dead && World.sees(head, [head[0] + s[0] * 60, head[1] + s[1] * 60, head[2] + s[2] * 60]);
    m.heat = Math.max(0, Math.min(1, m.heat + (m.sun ? dt / 12 : -dt / 4)));
    if (m.sun && m.heat > .45) tipOnce('sun', 'The sun', 'Out here your suit takes about twelve seconds of sun before it starts to burn. Shade cools it again. The sun is high, so only something overhead will do: the raiders\' sun shelters, the tower, or the base itself.');
    if (m.heat >= 1 && m.sun) { G.hurt(15 * dt, null, 'sun'); if ((m.gasp -= dt) < 0) { m.gasp = 1.1; Sound.hurt(); } }
    // ---- Lanterns ----
    for (let n = 0; n < LANTERNS3.length; n++) if (!m.out[n] && seen.lamps[n] < .8) breakLantern(n, m, P);
    for (let k = m.sparks.length - 1; k >= 0; k--) {           // a broken one spits for a moment
      const q = m.sparks[k];
      if ((q.next -= dt) < 0) {
        q.next = rand(.08, .35);
        Fx.burst(q.p, 5, { c: [1, .92, .55], c2: [.7, .85, 1], speed: 22, up: 6, life: .5, size: .18 }); Fx.light(q.p, 34, [1.8, 1.4, .8], .1);
        if (Math.random() < .3) cmd({ k: 'gibs', x: q.p[0], y: q.p[1], z: q.p[2], n: 2, t: 12, v: [0, .25, 0], wide: .7, size: 1 });
        if (Math.random() < .4) Sound.zap(Math.hypot(P.x - q.p[0], P.z - q.p[2]) * .6);
      }
      if ((q.t -= dt) < 0) m.sparks.splice(k, 1);
    }
    // The lanterns nearest the eye light what is round them.
    const e = GAME.cam.eye, far = l => Math.hypot(l[0] - e[0], (l[1] + 14 - e[1]) * 2, l[2] - e[2]);
    const near = LANTERNS3.filter((l, n) => !m.out[n] && World.mat(l[0], l[1] + 13, l[2]) === 26).sort((a, b) => far(a) - far(b)).slice(0, 5);
    for (const l of near) Fx.glow([l[0] + 1, l[1] + 15, l[2] + 1], 84, [2.1, 1.4, .66]);
    Sound.music(G.state === 'play', 0);
  },

  ending(won, clock) { return won ? ['Level three', 'There is no end to this map yet.'] : ['You are down', `Time ${clock(G.time)}.`]; },
  hud({ label, bar, S, H, cx, RED, AMBER, TEAL }) {
    const m = state();
    if (m.heat > .02) {
      const col = m.heat >= 1 ? RED : m.sun ? AMBER : TEAL;
      label(m.heat >= 1 ? 'SUIT OVERHEATING  FIND SHADE' : m.sun ? 'SUN' : 'COOLING', cx, H * .74, 13, col, 'center', 700);
      bar(cx - 80 * S, H * .74 + 6 * S, 160 * S, 7 * S, m.heat, col);
    }
  }
};
mission.state = state;
GAME.missions[3] = mission;
})();
