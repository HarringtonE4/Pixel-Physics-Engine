// The game: the player, the gun, the waves, and the loop that ties the picture, the sound and the cubes together.
// The cubes live in a worker (sim.js). This file only sends it requests (G.cmds) and reads back the latest picture of the map.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const view = $('view');
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// ---- Materials: colour, and how much a see-through one hides. The order is the one in sim.js. ----
const MATS = [['empty', '#000000'], ['wall', '#5a5560'], ['stone', '#9a948f'], ['wood', '#8a5a36'], ['sand', '#eac25e'],
  ['gunpowder', '#3f3d45'], ['ice', '#b9e4f5', .3], ['plant', '#4da344'], ['water', '#2f86d8', .11], ['oil', '#6b4312', .5],
  ['lava', '#ff6a1a'], ['acid', '#9cf02e', .35], ['ember', '#e8431f'], ['fire', '#ffae2b', .8], ['smoke', '#6d6670', .2],
  ['steam', '#eef3f5', .13], ['burning oil', '#ff8a1c'], ['TNT', '#c8342b'], ['lit TNT', '#ff5a4a'], ['glass', '#d6eef2', .05], ['dirt', '#8a5a34'], ['mud', '#553420'], ['wet sand', '#a57f3c'],
  ['metal', '#8b939e'], ['plastic', '#3a86c4'], ['hull', '#cfd3d9'], ['core', '#40d8ff'], ['turf', '#6a9a3a'], ['gore', '#8a2358'], ['red plastic', '#d2402f'], ['dark metal', '#3b404b'], ['earth', '#6f4d30'], ['leaf', '#3f8a35']
].map(([name, h, see = 0]) => ({ name, rgb: hex(h), see }));
const PAL = new Float32Array(160);
MATS.forEach((m, i) => PAL.set([...m.rgb, m.see], i * 4));
const SOUNDS = { 1: 'stone', 2: 'stone', 3: 'wood', 6: 'glass', 19: 'glass', 23: 'metal', 25: 'metal', 26: 'metal', 30: 'metal', 24: 'plastic', 29: 'plastic', 17: 'plastic', 28: 'flesh' };

// ---- The waves. Each group: seconds into the wave, what, how many, which way in (0 north, 1 north-west, 2 north-east, 3 west, 4 east). ----
const WAVES = [
  { name: 'Skitters in the treeline', groups: [[0, 'skitter', 5, 0], [6, 'skitter', 4, 1], [11, 'skitter', 5, 2]] },
  { name: 'Lancers on the ridge', groups: [[0, 'skitter', 6, 0], [3, 'lancer', 2, 1], [12, 'skitter', 5, 4], [16, 'lancer', 1, 2]] },
  { name: 'Raiders', groups: [[0, 'slinger', 2, 0], [2, 'pyro', 2, 3], [10, 'skitter', 6, 2], [14, 'cryo', 1, 1], [16, 'grenadier', 1, 0]] },
  { name: 'Wasps', groups: [[0, 'drone', 4, 0], [4, 'skitter', 8, 1], [9, 'lancer', 2, 4], [15, 'drone', 3, 3], [18, 'pyro', 1, 2]] },
  { name: 'The spitter', groups: [[0, 'spitter', 1, 0], [3, 'skitter', 7, 2], [8, 'slinger', 2, 1], [14, 'grenadier', 2, 4], [20, 'skitter', 6, 3]] },
  { name: 'The brute', groups: [[0, 'brute', 1, 0], [2, 'skitter', 8, 1], [8, 'drone', 4, 2], [14, 'lancer', 2, 3], [18, 'cryo', 2, 4]] },
  { name: 'Everything they have', groups: [[0, 'skitter', 10, 0], [2, 'brute', 1, 1], [5, 'spitter', 1, 2], [10, 'drone', 5, 3], [14, 'lancer', 3, 4], [18, 'pyro', 2, 0], [20, 'slinger', 2, 2], [24, 'grenadier', 2, 1], [30, 'skitter', 10, 4], [36, 'brute', 1, 0], [40, 'spitter', 1, 3]] }
];
const RAIDERS = new Set(['pyro', 'cryo', 'grenadier', 'slinger']);
const MOST_ALIVE = 34, LOSE_AT = .4;

// ---- Setting up ----
G.sun = unit([.42, .7, .58]);
G.state = 'title'; G.phase = 'intro'; G.intro = true; G.wave = 0; G.kills = 0; G.core = 1; G.msg = null; G.dirs = []; G.hitMark = 0; G.beamNear = 1e9;
G.sens = 1; G.field = World.makeField(); G.home = World.makeField(); G.mats = MATS;
const fail = text => { const n = $('note'); n.textContent = text; n.hidden = false; };
if (!Render.setup(view, PAL)) fail(Render.error);
for (const [name, m] of Object.entries(Models.MODELS)) Render.addModel(name, m.data);

function newPlayer() {
  const [x, y, z] = LEVEL.start;
  return { x, y, z, vx: 0, vy: 0, vz: 0, half: 1.5, tall: 9, step: 3, jump: 46, ground: false, wet: 0, fell: 0, yaw: Math.PI, pitch: 0,
    walk: 0, swing: 0, aim: 0, act: 0, kick: 0, t: 0, hp: 100, shield: 100, calm: 9, heat: 0, cool: 0, quiet: 9, venting: 0, fuel: 1.1,
    nades: 3, nadeWait: 0, pulse: 0, chill: 0, dead: false, lit: 1, crush: 0, lastHurt: 0 };
}
G.player = newPlayer();

// ---- The cubes, in their worker ----
let worker = null, held = null, fresh = false, info = null;
const changed = new Set();
async function connect() {
  try {
    const parts = await Promise.all(['level.js', 'sim.js'].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f + ' did not load'); return r.text(); })));
    worker = new Worker(URL.createObjectURL(new Blob([parts[0], '\n', parts[1]], { type: 'text/javascript' })));
  } catch (e) { fail('The map could not start: ' + e.message); return; }
  worker.onerror = e => fail('The map stopped: ' + (e.message || 'unknown error'));
  worker.onmessage = ({ data: m }) => {
    if (held) worker.postMessage({ v: held.v, f: held.f }, [held.v.buffer, held.f.buffer]);
    held = m; World.vox = m.v; info = m.f; fresh = true;
    for (const k of m.changed) changed.add(k);
    G.count = m.count; G.tick = m.tick; G.cost = m.cost; G.rate = m.rate; G.flying = m.flying;
    const core = m.core / m.coreTop;
    if (core < G.core - .001 && G.state === 'play') { G.coreHit = 2.5; if (G.time - (G.alarmAt || -99) > 7) { G.alarmAt = G.time; Sound.alarm(); } }
    G.core = core;
    for (const b of m.events) onBlast(b);
    crush(m.moving);
    if (!G.ready) { G.ready = true; $('go').disabled = false; $('go').textContent = 'Start'; G.player.y = World.floorAt(G.player.x, G.player.z, 14, 9); }
  };
}
const tell = m => { if (worker) worker.postMessage(m); };

// ---- Keys and mouse ----
const keys = new Set();
let fireHeld = false, aimHeld = false, lookX = 0, lookY = 0, locked = false, free = false, mouseAt = [.5, .5];
function lock() {
  try { const p = view.requestPointerLock(); if (p && p.catch) p.catch(() => { free = true; }); } catch { free = true; }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === view;
  if (locked) free = false;
  else if (G.state === 'play' && !free) pause(true);
});
document.addEventListener('pointerlockerror', () => { free = true; });
addEventListener('keydown', e => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.state === 'play') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyP' || (e.code === 'Escape' && free)) { if (G.state === 'play') pause(true); else if (G.state === 'pause') pause(false); }
  if (e.code === 'KeyM') { Sound.volume = Sound.volume ? 0 : .7; $('vol').value = Sound.volume * 100; }
  if (G.state !== 'play') return;
  if (e.code === 'KeyE') use();
  if (e.code === 'KeyQ') pulse();
  if (e.code === 'KeyG') grenade();
  if (e.code === 'KeyR') vent();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); fireHeld = aimHeld = false; });
view.addEventListener('mousedown', e => {
  if (G.state !== 'play') return;
  if (!locked && !free) lock();
  if (e.button === 0) fireHeld = true;
  if (e.button === 2) aimHeld = true;
  e.preventDefault();
});
addEventListener('mouseup', e => { if (e.button === 0) fireHeld = false; if (e.button === 2) aimHeld = false; });
addEventListener('mousemove', e => {
  mouseAt = [e.clientX / innerWidth, e.clientY / innerHeight];
  if (G.state !== 'play' || (!locked && !free)) return;
  lookX += e.movementX || 0; lookY += e.movementY || 0;
});
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') pause(true); });

// ---- Screens ----
function show(id) { for (const s of ['title', 'pause', 'end']) $(s).hidden = s !== id; }
function begin() {
  if (!G.ready) return;
  Sound.start();
  G.state = 'play'; show(null); lock();
  tell({ paused: false });
  Sound.music(true, 0);
  if (G.phase === 'intro' && !G.msg) say('Ironwood', 'The ship is down. Open the cargo door when you are ready.', 6);
}
function pause(on) {
  if (on && G.state === 'play') { G.state = 'pause'; show('pause'); tell({ paused: true }); Sound.music(false); Sound.beam(-1); if (locked) document.exitPointerLock(); }
  else if (!on && G.state === 'pause') { G.state = 'play'; show(null); tell({ paused: false }); Sound.music(true, G.level || 0); lock(); }
}
function finish(won, why) {
  if (G.state !== 'play') return;
  G.state = won ? 'won' : 'lost';
  Sound.music(false); Sound.beam(-1); won ? Sound.win() : Sound.lose();
  $('endTitle').textContent = won ? 'The ship is safe' : why === 'core' ? 'The reactor is gone' : 'You are down';
  $('endText').textContent = won ? `All ${WAVES.length} waves beaten. Kills: ${G.kills}. Reactor at ${Math.round(clamp((G.core - LOSE_AT) / (1 - LOSE_AT), 0, 1) * 100)}%. Time: ${clock(G.time)}.`
    : `You reached wave ${G.wave} of ${WAVES.length}. Kills: ${G.kills}. Time: ${clock(G.time)}.`;
  $('retry').hidden = won || G.wave < 1;
  $('retry').textContent = 'Retry wave ' + G.wave;
  setTimeout(() => { show('end'); if (locked) document.exitPointerLock(); }, won ? 1500 : 1800);
}
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
// A new game, or the same wave again on a fresh map.
function restart(fromWave) {
  tell({ level: true, paused: false });
  G.enemies.length = G.shots.length = G.pickups.length = 0; G.cmds.length = 0; G.dirs.length = 0; Fx.clear();
  G.player = newPlayer(); G.core = 1; G.coreHit = 0; G.msg = null; G.shake = 0; queue = [];
  if (!fromWave) { G.kills = 0; G.time = 0; G.wave = 0; G.phase = 'intro'; G.intro = true; }
  else { G.wave = fromWave - 1; G.phase = 'opening'; G.intro = true; G.clock = 5; G.cmds.push({ k: 'door' }); say('Wave ' + fromWave, 'Again, from the top.', 4); }
  G.state = 'play'; show(null); lock(); Sound.start(); Sound.music(true, 0);
}
$('go').onclick = begin;
$('resume').onclick = () => pause(false);
$('retry').onclick = () => restart(G.wave);
$('again').onclick = () => restart(0);
$('restart').onclick = () => restart(0);
$('vol').oninput = e => { Sound.volume = e.target.value / 100; };
$('sens').oninput = e => { G.sens = e.target.value / 100; };
function say(big, small, secs = 4) { G.msg = { big, small, t: 0, dur: secs }; }
G.say = say;

// ---- The camera ----
const cam = { eye: [128, 40, 60], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], focal: 1.45, skip: .3, back: 13, aimK: 0 };
G.cam = cam;
function camera(dt) {
  const P = G.player, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), sp = Math.sin(P.pitch), cp = Math.cos(P.pitch);
  cam.f = [cp * sy, sp, cp * cy]; cam.r = [-cy, 0, sy]; cam.u = [-sp * sy, cp, -sp * cy];
  cam.aimK = mix(cam.aimK, P.aiming ? 1 : 0, Math.min(1, dt * 10));
  const k = cam.aimK, head = [P.x, P.y + P.tall * .9, P.z], side = mix(2.7, 2.2, k), up = mix(1.3, .7, k), back = mix(13, 7, k);
  const hs = World.ray(head, cam.r, side + 1), s = hs ? Math.max(0, hs.t - 1) : side, hu = World.ray(head, [0, 1, 0], up + 1), h = hu ? Math.max(0, hu.t - 1) : up;
  const pivot = [head[0] + cam.r[0] * s, head[1] + h, head[2] + cam.r[2] * s], away = [-cam.f[0], -cam.f[1], -cam.f[2]];
  const hb = World.ray(pivot, away, back + 1.2), d = hb ? Math.max(.6, hb.t - 1.2) : back;
  cam.back = d < cam.back ? d : mix(cam.back, d, Math.min(1, dt * 5));
  const q = G.shake * .9, j = () => (Math.random() - .5) * q;
  cam.eye = [pivot[0] + away[0] * cam.back + j(), pivot[1] + away[1] * cam.back + j(), pivot[2] + away[2] * cam.back + j()];
  cam.focal = mix(cam.focal, mix(P.sprint ? 1.32 : 1.45, 2.15, k), Math.min(1, dt * 8));
  cam.head = head;
}
// Before the game starts the camera circles the ship.
function orbit(t) {
  const a = t * .07 + 2.2, eye = [128 + Math.cos(a) * 92, 44, 150 + Math.sin(a) * 92], f = unit([128 - eye[0], 14 - eye[1], 160 - eye[2]]);
  const r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  cam.eye = eye; cam.f = f; cam.r = [r[0], 0, r[2]]; cam.u = u; cam.focal = 1.5;
}
// What the middle of the screen points at: the place, and the enemy if there is one.
function aimAt() {
  const P = G.player, f = cam.f, e0 = cam.eye, lead = (cam.head[0] - e0[0]) * f[0] + (cam.head[1] - e0[1]) * f[1] + (cam.head[2] - e0[2]) * f[2] + 1.5;
  const o = [e0[0] + f[0] * lead, e0[1] + f[1] * lead, e0[2] + f[2] * lead], hit = World.ray(o, f, 420);
  let t = hit ? hit.t : 420, who = null;
  for (const e of G.enemies) { const tb = World.hitBox(o, f, e, .25); if (tb >= 0 && tb < t) { t = tb; who = e; } }
  return { p: [o[0] + f[0] * t, o[1] + f[1] * t, o[2] + f[2] * t], who, far: t + lead };
}
const muzzle = () => Models.point('hero', G.player, 2, [1.5, 0, 16]);

// ---- The gun ----
const TRACE = [1, .8, .45];
function fire() {
  const P = G.player, m = muzzle(), a = G.aim;
  let d = unit([a.p[0] - m[0], a.p[1] - m[1], a.p[2] - m[2]]);
  if (d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2] < .5) d = cam.f;
  const wide = (P.aiming ? .005 : .016) + P.heat * .02 + (P.swing > .3 ? .007 : 0) + (P.ground ? 0 : .015), sx = (rand() + rand() - 1) * wide, sy = (rand() + rand() - 1) * wide;
  d = unit([d[0] + cam.r[0] * sx + cam.u[0] * sy, d[1] + cam.r[1] * sx + cam.u[1] * sy, d[2] + cam.r[2] * sx + cam.u[2] * sy]);
  const hit = World.ray(m, d, 420);
  let t = hit ? hit.t : 420, who = null;
  for (const e of G.enemies) { const tb = World.hitBox(m, d, e, .12); if (tb >= 0 && tb < t) { t = tb; who = e; } }
  const end = [m[0] + d[0] * t, m[1] + d[1] * t, m[2] + d[2] * t];
  if (who) {
    const shielded = who.shield > 0, r = Enemies.damage(who, 10, d, end);
    G.hitMark = r === 3 ? .35 : .14; G.hitKind = r;
    Fx.burst(end, shielded ? 5 : 4, shielded ? { c: [.3, .6, 1], speed: 14, life: .25, size: .18 } : { c: who.T.col, c2: who.T.gore === 28 ? [.6, .1, .3] : [1, .8, .3], speed: 16, dir: [-d[0], .3, -d[2]], life: .4, size: .22, glow: who.T.gore === 28 ? 0 : 1 });
    if (G.time - (G.lastHitSound || 0) > .07) { G.lastHitSound = G.time; Sound.hit(shielded ? 'shield' : who.T.gore === 28 ? 'flesh' : 'metal', 0); }
    if (!shielded && who.T.gore === 28 && Math.random() < .35) G.cmds.push({ k: 'gibs', x: end[0], y: end[1], z: end[2], n: 1, t: 28, v: [d[0] * .2, .1, d[2] * .2], wide: .15, size: .5 });
  } else if (hit) {
    G.cmds.push({ k: 'shoot', c: hit.c, d, n: hit.n, power: 1 });
    const c = MATS[hit.m].rgb, out = [hit.n[0] * .8 - d[0] * .3, hit.n[1] * .8 - d[1] * .3 + .3, hit.n[2] * .8 - d[2] * .3], hard = hit.m === 23 || hit.m === 25 || hit.m === 30 || hit.m === 26;
    Fx.burst(end, hard ? 5 : 3, hard ? { c: [1, .85, .4], speed: 26, dir: out, life: .3, size: .14 } : { c, speed: 13, dir: out, life: .45, size: .24, glow: 0 });
    if (G.time - (G.lastHitSound || 0) > .09) { G.lastHitSound = G.time; Sound.hit(SOUNDS[hit.m] || 'dirt', t); }
  }
  Fx.tracer([m[0] + d[0] * 2, m[1] + d[1] * 2, m[2] + d[2] * 2], end, TRACE, .1, .06);
  Fx.cube(m, .55 + rand(.3), [1, .9, .6], 2);
  Fx.light(m, 16, [1.6, 1.2, .6], .06);
  Sound.shot();
  P.kick = 1; P.pitch += .004 + rand(.004); P.yaw += rand(-.003, .003); G.shake = Math.max(G.shake, .1);
}
function vent() {
  const P = G.player;
  if (P.venting > 0 || P.heat < .12) return;
  P.venting = .45 + P.heat * .9; P.ventFrom = P.heat; P.ventFor = P.venting; Sound.vent();
}
function grenade() {
  const P = G.player;
  if (P.dead || P.nades < 1 || P.nadeWait > 0) return;
  P.nades--; P.nadeWait = .8;
  const m = muzzle(), f = cam.f;
  G.shots.push({ kind: 'grenade', foe: false, x: m[0], y: m[1] + 1, z: m[2], vx: f[0] * 88 + P.vx * .5, vy: f[1] * 88 + 24, vz: f[2] * 88 + P.vz * .5, g: 115, life: 1.7, r: .5 });
  Sound.throwIt();
}
// The kinetic pulse: everything loose in front of the player is thrown away from them.
function pulse() {
  const P = G.player;
  if (P.dead || P.pulse > 0) return;
  P.pulse = 7;
  const f = cam.f, p = [P.x + f[0] * 2, P.y + P.tall * .6, P.z + f[2] * 2];
  G.cmds.push({ k: 'pulse', x: p[0], y: p[1], z: p[2], r: 18, d: f, force: 1.1 });
  Enemies.shove(p, f, 22, 1, 16);
  for (let k = 0; k < 40; k++) { const a = rand(6.283), s = rand(.2, .8); Fx.burst([p[0] + f[0] * 3, p[1], p[2] + f[2] * 3], 1, { c: [.3, .95, 1], speed: 60, dir: [f[0] * 1.2 + cam.r[0] * Math.cos(a) * s + cam.u[0] * Math.sin(a) * s, f[1] * 1.2 + cam.u[1] * Math.sin(a) * s, f[2] * 1.2 + cam.r[2] * Math.cos(a) * s + cam.u[2] * Math.sin(a) * s], wide: .05, life: .35, size: .3, g: 0 }); }
  Fx.light(p, 30, [.5, 1.6, 2], .3); Sound.pulse(); G.shake = Math.max(G.shake, .45);
}
function use() {
  const P = G.player, s = LEVEL.panel;
  if (G.phase === 'intro' && Math.hypot(P.x - s[0], P.z - s[2]) < 13) {
    G.cmds.push({ k: 'door' });
    G.phase = 'opening'; G.clock = 6;
    Sound.door(); Sound.alarm();
    say('Door opening', 'They heard that. Hold the ramp and keep them off the reactor.', 5);
  }
}

// ---- The player ----
G.hurt = (amount, from, kind) => {
  const P = G.player;
  if (P.dead || G.god || G.state !== 'play') return;
  P.calm = 0;
  const loud = amount > 2 || G.time - P.lastHurt > .3;
  if (loud) P.lastHurt = G.time;
  if (from && from.x !== undefined) { const old = G.dirs.find(d => d.from === from); if (old) old.t = 1; else G.dirs.push({ from, x: from.x, z: from.z, t: 1 }); }
  G.hazard = kind === 'fire' || kind === 'acid' ? kind : G.hazard;
  let left = amount;
  if (P.shield > 0) {
    const s = Math.min(P.shield, left);
    P.shield -= s; left -= s; G.flashShield = Math.min(1, (G.flashShield || 0) + .15 + s / 40);
    if (P.shield <= 0) { Sound.shieldDown(); G.flashShield = 1; } else if (loud) Sound.hit('shield', 0);
  }
  if (left > 0) {
    P.hp -= left; G.flashHurt = Math.min(1, (G.flashHurt || 0) + .12 + left / 30);
    if (loud) { Sound.hurt(); G.shake = Math.max(G.shake, Math.min(.8, .2 + left / 40)); }
    if (P.hp <= 0) { P.hp = 0; P.dead = true; Fx.burst([P.x, P.y + 5, P.z], 30, { c: [.8, .85, .9], c2: [.1, .8, .85], speed: 26, up: 10, life: .9, size: .3, glow: 0 }); finish(false, 'down'); }
  }
};
const HAZARD = { 13: [26, 'fire'], 16: [38, 'fire'], 10: [110, 'fire'], 11: [34, 'acid'], 12: [10, 'fire'] };
function playerStep(dt) {
  const P = G.player, sens = .0023 * G.sens * mix(1, .55, cam.aimK);
  P.t += dt;
  if (P.dead) { World.move(P, dt, 0, 0, 0, false, 0); return; }
  let turn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
  if (free && !locked) turn += mouseAt[0] < .08 ? 1 : mouseAt[0] > .92 ? -1 : 0;
  P.yaw += -lookX * sens + turn * dt * 2.2;
  P.pitch = clamp(P.pitch - lookY * sens + ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 1.5, -1.25, 1.3);
  lookX = lookY = 0;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), mz = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  let gx = sy * mz - cy * mx, gz = cy * mz + sy * mx;
  const l = Math.hypot(gx, gz);
  if (l > 1) { gx /= l; gz /= l; }
  const firing = fireHeld && !P.venting;
  P.aiming = aimHeld;
  P.sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && mz > 0 && !P.aiming && !firing;
  const speed = (P.sprint ? 52 : P.aiming ? 21 : 34) * (P.chill > 0 ? .5 : 1), jump = keys.has('Space'), bx = P.x, bz = P.z;
  World.move(P, dt, gx, gz, speed, jump, P.fuel > 0 ? 1 : 0);
  const moved = Math.hypot(P.x - bx, P.z - bz);
  P.walk += moved * .55; P.swing = mix(P.swing, clamp(moved / dt / 34, 0, 1.4), Math.min(1, dt * 10));
  if (P.jetting) {
    P.fuel -= dt;
    Fx.burst([P.x, P.y + 4, P.z], 2, { c: [.4, .9, 1], c2: [1, .8, .4], speed: 14, dir: [0, -2, 0], wide: .4, life: .3, size: .25 });
    if (Math.random() < dt * 12) Sound.whoosh(0);
  } else if (P.ground) P.fuel = Math.min(1.1, P.fuel + dt * .8);
  if (P.fell) { if (P.fell > 78) G.hurt((P.fell - 78) * .9, null, 'fall'); P.fell = 0; }
  if (P.y < 1.2) { P.y = World.floorAt(P.x, P.z, 60, P.tall); P.vy = 0; }

  // The gun: every shot heats it. Let go and it cools; overheat and it locks until it has vented.
  P.kick = Math.max(0, P.kick - dt * 9); P.aim = P.pitch; P.quiet += dt; P.cool -= dt;
  if (P.venting > 0) {
    P.venting -= dt; P.heat = Math.max(0, P.ventFrom * P.venting / P.ventFor);
    if (Math.random() < dt * 30) Fx.burst(muzzle(), 1, { c: [.8, .85, .9], speed: 6, up: 6, life: .5, size: .3, glow: 0, g: -10 });
    if (P.venting <= 0) { P.venting = 0; P.heat = 0; }
  } else if (fireHeld) {
    if (P.cool <= 0) {
      fire(); P.cool = Math.max(P.cool, -dt) + 1 / 11.5; P.heat += .042; P.quiet = 0;
      if (P.heat >= 1) { P.heat = 1; P.venting = P.ventFor = 2; P.ventFrom = 1; Sound.hot(); Sound.vent(); say('', 'Gun overheated', 1.5); }
    }
  } else { P.cool = Math.max(P.cool, 0); if (P.quiet > .35) P.heat = Math.max(0, P.heat - dt * .5); }

  // Shields come back when nothing has hit them for a while. Health does not.
  P.calm += dt; P.pulse = Math.max(0, P.pulse - dt); P.nadeWait = Math.max(0, P.nadeWait - dt); P.chill = Math.max(0, P.chill - dt); P.crush -= dt;
  if (P.calm > 4 && P.shield < 100) { if (P.shield <= 0) Sound.shieldUp(); P.shield = Math.min(100, Math.max(P.shield, 0) + dt * 30); }
  G.hazard = null;
  for (const up of [.5, 3, 6]) { const hz = HAZARD[World.mat(Math.floor(P.x), Math.floor(P.y + up), Math.floor(P.z))]; if (hz) G.hurt(hz[0] * dt, null, hz[1]); }
  P.lit = mix(P.lit, World.ray([P.x, P.y + 6, P.z], G.sun, 70) ? .25 : 1, Math.min(1, dt * 6));

  for (let k = G.pickups.length - 1; k >= 0; k--) {
    const p = G.pickups[k];
    p.t += dt;
    if (p.y > 1 && !World.feel(Math.floor(p.x), Math.floor(p.y - .2), Math.floor(p.z))) p.y -= 20 * dt;
    if (Math.hypot(p.x - P.x, p.z - P.z) > 4.2 || Math.abs(p.y - P.y - 3) > 8) continue;
    if (p.kind === 'medkit') { if (P.hp >= 100) continue; P.hp = Math.min(100, P.hp + 45); say('', 'Health restored', 2); }
    else { if (P.nades >= 5) continue; P.nades = Math.min(5, P.nades + 2); say('', 'Grenades', 2); }
    Sound.pickup(); G.pickups.splice(k, 1);
  }
}
G.drop = (kind, x, y, z) => { G.pickups.push({ kind, x, y, z, t: rand(6) }); if (G.pickups.length > 8) G.pickups.shift(); };

// ---- Things in flight: grenades, bombs, bolts of ice, stones, stings, and the supply pod ----
function shotsStep(dt) {
  const P = G.player;
  for (let k = G.shots.length - 1; k >= 0; k--) {
    const s = G.shots[k];
    s.life -= dt; s.vy -= s.g * dt;
    const step = [s.vx * dt, s.vy * dt, s.vz * dt], l = Math.hypot(...step) || 1e-6, d = [step[0] / l, step[1] / l, step[2] / l], o = [s.x, s.y, s.z];
    const hit = World.ray(o, d, l + .3);
    let t = hit ? hit.t : l + 1, who = null;
    if (s.foe) { const tp = P.dead ? -1 : World.hitBox(o, d, P, s.r); if (tp >= 0 && tp < t && tp <= l) { t = tp; who = P; } }
    else if (s.kind === 'grenade') for (const e of G.enemies) { const tb = World.hitBox(o, d, e, s.r); if (tb >= 0 && tb < t && tb <= l) { t = tb; who = e; } }
    let gone = s.life <= 0;
    if (who || (hit && t <= l + .3)) {
      const at = [o[0] + d[0] * Math.max(0, t - .4), o[1] + d[1] * Math.max(0, t - .4), o[2] + d[2] * Math.max(0, t - .4)];
      s.x = at[0]; s.y = at[1]; s.z = at[2];
      if ((s.kind === 'grenade' || s.kind === 'pod') && !who) {            // these bounce, or settle
        const n = hit.n, into = s.vx * n[0] + s.vy * n[1] + s.vz * n[2];
        if (s.kind === 'pod') { gone = true; land(s, at, d, hit, null); }
        else { s.vx = (s.vx - 1.5 * into * n[0]) * .55; s.vy = (s.vy - 1.5 * into * n[1]) * .55; s.vz = (s.vz - 1.5 * into * n[2]) * .55; if (Math.abs(into) > 20) Sound.hit('metal', Math.hypot(at[0] - P.x, at[2] - P.z)); }
      } else { gone = true; land(s, at, d, hit, who); }
    } else { s.x += step[0]; s.y += step[1]; s.z += step[2]; if (gone) land(s, [s.x, s.y, s.z], d, null, null); }
    if (s.x < 1 || s.z < 1 || s.x > 255 || s.z > 255 || s.y < 0 || s.y > 400) gone = true;
    if (gone) { G.shots.splice(k, 1); continue; }
    // How it looks on the way.
    if (s.kind === 'ice') { Fx.cube([s.x, s.y, s.z], .55, [.6, .9, 1], 2); if (Math.random() < dt * 40) Fx.burst([s.x, s.y, s.z], 1, { c: [.7, .92, 1], speed: 3, life: .4, size: .2, g: 10 }); }
    else if (s.kind === 'zap') Fx.beam([s.x - d[0] * 2.5, s.y - d[1] * 2.5, s.z - d[2] * 2.5], [s.x, s.y, s.z], [1, .25, .15], .16, 2.5);
    else if (s.kind === 'pod') Fx.burst([s.x, s.y + 3, s.z], 2, { c: [1, .7, .3], speed: 8, up: 12, life: .5, size: .4 });
    else if (s.kind === 'grenade' && Math.random() < dt * 30) Fx.burst([s.x, s.y, s.z], 1, { c: [1, .3, .2], speed: 1, life: .25, size: .16, g: 0 });
  }
}
function land(s, at, d, hit, who) {
  const P = G.player, far = Math.hypot(at[0] - P.x, at[1] - P.y - 5, at[2] - P.z);
  if (s.kind === 'grenade') G.cmds.push({ k: 'boom', x: at[0], y: at[1], z: at[2], r: 6.5, who: 1 });
  else if (s.kind === 'bomb') G.cmds.push({ k: 'boom', x: at[0], y: at[1], z: at[2], r: 4.6, who: 2 });
  else if (s.kind === 'ice') {
    G.cmds.push({ k: 'fill', x: at[0], y: at[1], z: at[2], r: 2.7, t: 6 });
    Fx.burst(at, 16, { c: [.7, .92, 1], speed: 18, life: .5, size: .25 }); Sound.hit('glass', far);
    if (far < 6) { G.hurt(s.dmg, s.from, 'ice'); P.chill = 2.6; }
  } else if (s.kind === 'slug') {
    if (who) G.hurt(s.dmg, s.from, 'slug');
    else if (hit) { G.cmds.push({ k: 'smash', x: at[0] + d[0], y: at[1] + d[1], z: at[2] + d[2], r: 1.5, d, force: .5, chance: .8 }, { k: 'gibs', x: at[0], y: at[1], z: at[2], n: 3, t: 2, v: [-d[0] * .15, .1, -d[2] * .15], wide: .12, size: .5 }); Sound.hit('stone', far); }
    Fx.burst(at, 6, { c: MATS[2].rgb, speed: 14, life: .4, size: .25, glow: 0 });
  } else if (s.kind === 'zap') {
    if (who) G.hurt(s.dmg, s.from, 'zap');
    Fx.burst(at, 4, { c: [1, .4, .2], speed: 14, life: .25, size: .16 });
  } else if (s.kind === 'pod') {
    G.drop('medkit', at[0] - 2.5, at[1] + 1, at[2]); G.drop('ammo', at[0] + 2.5, at[1] + 1, at[2]);
    if (s.more) G.drop('medkit', at[0], at[1] + 1, at[2] + 3);
    G.cmds.push({ k: 'pulse', x: at[0], y: at[1], z: at[2], r: 7, force: .5 });
    Fx.burst(at, 30, { c: [.6, .5, .4], speed: 26, up: 10, life: .8, size: .4, glow: 0 }); Sound.stomp(far * .5);
    say('', 'Supplies are down by the ramp', 3);
  }
}

// ---- What the map does back ----
let lastBoom = -1;
function onBlast(b) {
  if (G.state !== 'play' && G.state !== 'won' && G.state !== 'lost') return;
  const P = G.player, c = [P.x, P.y + 5, P.z], d = [c[0] - b.x, c[1] - b.y, c[2] - b.z], far = Math.hypot(...d) || 1, reach = b.r * 2.3 + 3;
  if (G.time - lastBoom > .05) { lastBoom = G.time; Sound.boom(b.r, far); }
  G.shake = Math.max(G.shake, clamp(b.r / 5 * (1 - far / (b.r * 14)), 0, 1.3));
  Fx.light([b.x, b.y, b.z], b.r * 8, [3, 1.7, .6], .4);
  Fx.burst([b.x, b.y, b.z], Math.min(50, 12 + b.r * 5), { c: [1, .7, .25], c2: [1, .95, .7], speed: b.r * 10, up: 6, life: .7, size: .3 });
  if (far < reach && G.state === 'play') {
    const k = 1 - far / reach;
    G.hurt(b.r * 13 * k * (b.who === 1 ? .5 : 1), b, 'blast');
    P.vx += d[0] / far * 60 * k; P.vz += d[2] / far * 60 * k; P.vy = Math.max(P.vy, 32 * k); if (k > .3) P.ground = false;
  }
  Enemies.blast(b);
}
// Pieces of the map that are falling or tumbling hurt whoever they land on.
function crush(moving) {
  if (G.state !== 'play' || !moving) return;
  const P = G.player;
  for (let k = 0; k < moving.length; k += 5) {
    const x = moving[k], y = moving[k + 1], z = moving[k + 2], r = Math.min(6, moving[k + 3] * .7), v = moving[k + 4];
    if (v < .35) continue;
    for (const e of G.enemies) if ((e.crushAt || 0) < G.time && Math.hypot(e.x - x, e.y + e.tall / 2 - y, e.z - z) < r + e.half) { e.crushAt = G.time + .5; Enemies.damage(e, v * 70, null, null); }
    if (P.crush <= 0 && Math.hypot(P.x - x, P.y + 4.5 - y, P.z - z) < r + P.half) { P.crush = .6; G.hurt(v * 30, { x, z }, 'crush'); }
  }
}

// ---- The waves ----
let queue = [];
function startWave(n) {
  G.wave = n; G.phase = 'wave'; G.intro = false; G.waveT = 0;
  queue = WAVES[n - 1].groups.map(([at, what, count, gate]) => ({ at, what, left: count, gate, next: 0 }));
  say('Wave ' + n, WAVES[n - 1].name, 4.5);
  Sound.wave();
  G.home.start(128, 12, 174);
}
function director(dt) {
  const P = G.player;
  G.prompt = null; G.goal = null;
  if (G.phase === 'intro') {
    const s = LEVEL.panel;
    G.goal = { p: s, label: 'Door switch' };
    if (Math.hypot(P.x - s[0], P.z - s[2]) < 13) G.prompt = ['E', 'Lower the ramp'];
  } else if (G.phase === 'opening') { if ((G.clock -= dt) < 0) startWave(G.wave + 1); }
  else if (G.phase === 'wave') {
    G.waveT += dt;
    let left = 0;
    for (const g of queue) {
      left += g.left;
      if (!g.left || G.waveT < g.at || G.waveT < g.next || G.enemies.length >= MOST_ALIVE) continue;
      const [gx, gz] = LEVEL.spawns[g.gate], along = gz < 20 ? [1, 0] : [0, 1], j = rand(-7, 7), inward = gz < 20 ? [0, 1] : [gx < 128 ? 1 : -1, 0], deep = rand(0, 6);
      const type = RAIDERS.has(g.what) ? 'raider' : g.what;
      Enemies.spawn(type, RAIDERS.has(g.what) ? g.what : null, gx + along[0] * j + inward[0] * deep, gz + along[1] * j + inward[1] * deep);
      g.left--; g.next = G.waveT + (g.what === 'skitter' ? .35 : .9);
    }
    G.left = left;
    if (!left && !G.enemies.length) {
      if (G.wave >= WAVES.length) { G.phase = 'done'; say('The ship is safe', 'Nothing else is coming.', 6); finish(true); }
      else {
        G.phase = 'rest'; G.clock = 14;
        say('Wave ' + G.wave + ' beaten', 'Supplies are on the way. Catch your breath.', 4);
        const [x, , z] = LEVEL.drop[(G.wave - 1) % LEVEL.drop.length];
        G.shots.push({ kind: 'pod', foe: false, x: x + rand(-3, 3), y: 62, z: z + rand(-3, 3), vx: 0, vy: -30, vz: 0, g: 30, life: 9, r: 1, more: G.wave >= 4 });
      }
    }
  } else if (G.phase === 'rest') { if ((G.clock -= dt) < 0) startWave(G.wave + 1); }
  if (G.phase !== 'intro' && G.core < LOSE_AT) finish(false, 'core');
  // How busy the music is.
  const heat = G.phase === 'wave' ? clamp(.3 + G.enemies.length / 22, 0, 1) : G.phase === 'opening' ? .3 : 0;
  G.level = mix(G.level || 0, heat, Math.min(1, dt * .8));
  Sound.music(G.state === 'play', G.level);
}

// ---- One frame ----
const sharp = (() => {                         // lowers the picture's resolution when frames come slowly, and raises it again
  let scale = 1, gaps = [], sum = 0, slow = 0, quiet = 1500, hold = 0, clockT = 0;
  return {
    get scale() { return scale; }, fps: 60, rest() { gaps = []; sum = slow = 0; quiet = 1000; },
    frame(gap) {
      clockT += gap;
      if (quiet > 0) { quiet -= Math.min(gap, 250); return; }
      gaps.push(gap); sum += gap;
      if (gaps.length < 30 && !(sum > 1200 && gaps.length >= 4)) return;
      const ms = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      gaps = []; sum = 0; this.fps = 1000 / ms;
      if (ms > 24) { if (++slow >= 2 && scale > .35) { scale = Math.max(.35, scale * Math.max(.6, Math.sqrt(17 / ms))); slow = 0; hold = clockT + 6000; } }
      else { slow = 0; if (scale < 1 && ms < 18 && clockT > hold) { scale = Math.min(1, scale * 1.12); hold = clockT + 2500; } }
    }
  };
})();
const scratch = new Float32Array(16 * 12), NONE = [0, 0, 0, 0];
let last = 0, fieldAt = 0, homeAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last, dt = Math.min(.05, gap / 1000), now0 = performance.now();
  last = now;
  if (!World.vox || Render.lost) { sharp.rest(); return; }
  const playing = G.state === 'play';
  if (playing || G.state === 'won' || G.state === 'lost') {
    G.time += playing ? dt : 0;
    G.beamNear = 1e9;
    playerStep(dt);
    camera(dt);
    G.aim = aimAt();
    if (playing) { Enemies.update(dt); director(dt); }
    shotsStep(dt);
    Sound.beam(G.beamNear < 1e8 && playing ? G.beamNear : -1);
    Fx.update(dt);
    G.shake = Math.max(0, G.shake - dt * 2.2);
    G.hitMark = Math.max(0, G.hitMark - dt); G.coreHit = Math.max(0, (G.coreHit || 0) - dt);
    G.flashHurt = Math.max(0, (G.flashHurt || 0) - dt * 1.4); G.flashShield = Math.max(0, (G.flashShield || 0) - dt * 2.5);
    for (let k = G.dirs.length - 1; k >= 0; k--) { const d = G.dirs[k]; if (d.from && d.from.x !== undefined) { d.x = d.from.x; d.z = d.from.z; } if ((d.t -= dt * .7) <= 0) G.dirs.splice(k, 1); }
    if (G.msg && (G.msg.t += dt) > G.msg.dur) G.msg = null;
    // The way to the player, worked out a little each frame.
    G.field.work(700); G.home.work(250);
    const P = G.player;
    if (!G.field.busy && G.time - fieldAt > .3 && (P.ground || P.wet > .3)) { fieldAt = G.time; G.field.start(P.x, P.y + 1, P.z); }
    if (!G.home.busy && G.time - homeAt > 5) { homeAt = G.time; G.home.start(128, 12, 174); }
    if (G.cmds.length || playing) { tell({ cmds: G.cmds, walkers: [[P.x, P.y, P.z, P.half, P.tall]] }); G.cmds = []; }
  } else if (G.state === 'title') orbit(now / 1000);
  else camera(0);

  G.ms = mix(G.ms || 0, performance.now() - now0, .05);
  if (playing) sharp.frame(gap); else sharp.rest();
  const k = Math.min(devicePixelRatio || 1, 1.5) * sharp.scale * (G.res || 1);
  const w = Math.max(2, Math.round(view.clientWidth * k)), h = Math.max(2, Math.round(view.clientHeight * k));
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  if (fresh) { Render.upload(World.vox, info, changed); changed.clear(); fresh = false; }

  const P = G.player, eye = cam.eye, seen = b => (b.x - eye[0]) * cam.f[0] + (b.y - eye[1]) * cam.f[1] + (b.z - eye[2]) * cam.f[2] > -12;
  const blobs = [], inGame = G.state !== 'title';
  if (inGame && !P.dead) blobs.push([P.x, P.y + 1, P.z, 2.4]);
  const near = G.enemies.filter(seen).sort((a, b) => a.far - b.far);
  for (const e of near) blobs.push([e.x, e.y + 1, e.z, e.T.blob]);
  Fx.build();
  Render.begin(cam, w, h, now / 1000, sharp.scale > .5, blobs, Fx.lamps(eye, 6));
  if (inGame && !P.dead) Render.draw('hero', Models.mats('hero', P, scratch), G.flashHurt > .5 ? [1, .2, .1, .3] : G.flashShield > .3 ? [.3, .6, 1, G.flashShield * .5] : NONE, P.lit, clamp((cam.back - 1.5) / 3, .25, 1));
  for (const e of near) Render.draw(e.model, Models.mats(e.model, e, e.mats), [e.flashC[0], e.flashC[1], e.flashC[2], e.flash * .75], e.lit, clamp((G.time - e.born) * 2.5, .1, 1));
  for (const p of G.pickups) Render.draw(p.kind, Models.mats(p.kind, { x: p.x, y: p.y + .6 + Math.sin(p.t * 3) * .5, z: p.z, yaw: p.t * 1.5 }, scratch), NONE, 1);
  for (const s of G.shots) {
    const m = s.kind === 'grenade' ? 'grenade' : s.kind === 'bomb' ? 'bomb' : s.kind === 'slug' ? 'rock' : s.kind === 'pod' ? 'ammo' : null;
    if (m) Render.draw(m, Models.mats(m, { x: s.x, y: s.y, z: s.z, yaw: s.life * 9 }, scratch, s.kind === 'pod' ? 2.4 : s.kind === 'slug' ? .7 : 1), NONE, 1);
  }
  Render.boxes(Fx.data, Fx.count);
  Render.end();
  Hud.draw(dt, sharp.fps);
  G.ms2 = mix(G.ms2 || 0, performance.now() - now0, .05);
}
show('title');
connect();
requestAnimationFrame(frame);

// For tests and for trying things out from the console.
window.GAME = {
  G, cam, begin, restart, startWave, pause, finish, say,
  spawn: (what, x, z) => Enemies.spawn(RAIDERS.has(what) ? 'raider' : what, RAIDERS.has(what) ? what : null, x, z),
  fire: on => { fireHeld = on; }, aim: on => { aimHeld = on; }, key: (code, on) => { on ? keys.add(code) : keys.delete(code); },
  use, pulse, grenade, vent, tell, get free() { return free; }, set free(v) { free = v; }
};
})();
