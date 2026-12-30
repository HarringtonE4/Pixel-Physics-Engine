// The wizard: how he moves, how he looks, and where his wand points. app.js calls this; sim.js throws what the wand pours.
// One unit is one cube. He is about 8 cubes tall plus a hat, so he fits through the hut's door.
const Wizard = (() => {
const W = 128, UP = W * 128;
const HALF = 1.9, TALL = 7.8;               // his box: half the width, and the height without the hat
const STEP = 3;                             // he walks up ledges this high without jumping
const SPEED = 34, GRAVITY = 162, JUMP = 48; // cubes a second. The same gravity as everything else
const CLOSE = 26;                           // the camera comes no closer than this by itself
const LIFT = 26, MAGIC = 1.3;               // holding jump: how fast he floats up, and for how many seconds
const START = [58, 1, 84];

// What a cube is to him: 0 = he passes through it, 1 = loose grains, 2 = solid, 3 = liquid.
const FEEL = Uint8Array.of(0, 2, 2, 2, 1, 1, 2, 0, 3, 3, 3, 3, 2, 0, 0, 0, 3, 2, 2, 2, 1, 3, 1);
const MUD = 21, FLYING = 128;               // thrown cubes are drawn with this shade; they don't hold him up

const w = {
  on: false, dist: 58, far: 58, back: 58, skip: 0, stick: [0, 0], jumpHeld: false,
  x: START[0], y: START[1], z: START[2], vx: 0, vy: 0, vz: 0, ground: false, magic: MAGIC, floating: false,
  yaw: .6, walk: 0, swing: 0, rise: 0, aim: null, casting: false, wet: 0, tip: [0, 0, 0], hat: 1, glow: [1, .8, .3], trouble: ''
};
let vox = null, left = 0, jumpWas = false;

function feel(x, y, z) {
  if (x < 1 || y < 1 || z < 1 || x > 126 || y > 62 || z > 126) return 2;
  const i = (x + z * W + y * UP) * 2, f = FEEL[vox[i]] ?? 2;
  return f && f < 3 && vox[i + 1] === FLYING ? 0 : f;
}
// The hardest thing his box would touch at this place (0, 1 or 2).
function touches(x, y, z, tall = TALL) {
  let most = 0;
  const x1 = Math.ceil(x + HALF) - 1, y1 = Math.ceil(y + tall) - 1, z1 = Math.ceil(z + HALF) - 1;
  for (let Y = Math.floor(y); Y <= y1; Y++) for (let Z = Math.floor(z - HALF); Z <= z1; Z++) for (let X = Math.floor(x - HALF); X <= x1; X++) {
    const f = feel(X, Y, Z);
    if (f === 2) return 2;
    if (f === 1) most = 1;
  }
  return most;
}

function place(x = START[0], y = START[1], z = START[2]) { Object.assign(w, { x, y, z, vx: 0, vy: 0, vz: 0, rise: 0 }); }

// Something moved into him: up if that is near, else the nearest free spot. Grains only lift him slowly.
function unstick(dt) {
  const t = touches(w.x, w.y, w.z);
  if (!t) return;
  for (let k = 1; k <= STEP; k++) { const y = Math.floor(w.y) + k; if (!touches(w.x, y, w.z)) { w.rise -= y - w.y; w.y = y; w.vy = Math.max(0, w.vy); return; } }
  if (t === 1) { w.y = Math.min(53, w.y + 14 * dt); w.vy = 0; return; }
  for (let r = 1; r <= 10; r++) for (const up of [0, 3, 6, 10]) for (let a = 0; a < 16; a++) {
    const x = w.x + Math.cos(a * Math.PI / 8) * r, z = w.z + Math.sin(a * Math.PI / 8) * r, y = Math.floor(w.y) + up;
    if (!touches(x, y, z)) { w.x = x; w.y = y; w.z = z; w.vy = 0; return; }
  }
  w.y = Math.min(53, w.y + 14 * dt);        // walled in on all sides: rise until there is room
}

function along(axis, d) {
  const x = w.x + (axis ? 0 : d), z = w.z + (axis ? d : 0), now = touches(w.x, w.y, w.z);
  if (touches(x, w.y, z) <= (now === 1 ? 1 : 0)) { w.x = x; w.z = z; return; }
  if (w.ground || w.wet > .3) for (let k = 1; k <= STEP; k++) {
    const y = Math.floor(w.y) + k;
    if (touches(w.x, y, w.z) || touches(x, y, z)) continue;
    w.rise -= y - w.y; w.y = y; w.x = x; w.z = z; return;
  }
  // Caught on the edge of a doorway: slip sideways into it if it is close.
  if (!now) for (const side of [1, -1]) for (let s = .5; s <= 2; s += .5) {
    const e = side * s, ahead = Math.sign(d) * .6;
    if (touches(w.x + (axis ? e : ahead), w.y, w.z + (axis ? ahead : e))) continue;
    const n = side * Math.min(s, Math.abs(d)), X = w.x + (axis ? n : 0), Z = w.z + (axis ? 0 : n);
    if (!touches(X, w.y, Z)) { w.x = X; w.z = Z; return; }
  }
  if (axis) w.vz = 0; else w.vx = 0;
}

// One short step. go: wanted direction, up to 1 long.
function tick(dt, go, jump) {
  unstick(dt);
  let wet = 0, mud = 0;
  for (let k = 0; k < 8; k++) { const X = Math.floor(w.x), Y = Math.floor(w.y + k + .5), Z = Math.floor(w.z); if (feel(X, Y, Z) === 3) { wet++; if (vox[(X + Z * W + Y * UP) * 2] === MUD) mud++; } }
  w.wet = wet / 8;
  const speed = SPEED * (1 - .5 * w.wet) * (mud ? .5 : 1), grip = Math.min(1, dt * (w.ground ? 14 : 6));
  w.vx += (go[0] * speed - w.vx) * grip; w.vz += (go[1] * speed - w.vz) * grip;
  along(0, w.vx * dt); along(1, w.vz * dt);

  if (jump && !jumpWas && w.ground) { w.vy = JUMP; w.ground = false; }
  jumpWas = jump;
  w.floating = false;
  if (w.wet > .55) {                        // he swims: floats with head and shoulders out
    w.vy += ((jump ? 22 : (w.wet - .7) * 40) - w.vy) * Math.min(1, dt * 6);
    w.magic = MAGIC;
  } else {
    w.vy = Math.max(-90, w.vy - GRAVITY * dt);
    if (jump && !w.ground && w.vy < LIFT && w.magic > 0) { w.vy = Math.min(LIFT, w.vy + (GRAVITY + 220) * dt); w.magic -= dt; w.floating = true; }
  }
  const was = w.ground, y = w.y + w.vy * dt;
  w.ground = false;
  if (touches(w.x, w.y, w.z)) return;       // still stuck in something: unstick sees to it
  if (!touches(w.x, y, w.z)) {
    w.y = y;
    // Walking down a slope he stays on it instead of flying off every little edge.
    if (was && w.vy <= 0) for (let k = 0; k <= 2; k++) { const Y = Math.floor(y) - k; if (touches(w.x, Y - 1, w.z)) { if (!touches(w.x, Y, w.z)) { w.rise += w.y - Y; w.y = Y; w.vy = 0; w.ground = true; } break; } }
  } else if (w.vy <= 0) {
    const Y = Math.ceil(y); if (!touches(w.x, Y, w.z)) w.y = Y;
    w.vy = 0; w.ground = true; w.magic = MAGIC;
  } else w.vy = 0;
  if (w.ground) w.magic = Math.min(MAGIC, w.magic + dt * 4);
}

const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// Moves him for one picture. forward and side: -1 to 1. Returns true if he looks different from last time.
function update(ms, grid, camYaw, forward, side, jump) {
  vox = grid;
  const l = Math.max(1, Math.hypot(forward, side)), s = Math.sin(camYaw), c = Math.cos(camYaw);
  const go = [(-s * forward + c * side) / l, (-c * forward - s * side) / l], dt = 1 / 120;
  const old = [w.x, w.y, w.z, w.yaw, w.hat, w.swing, w.rise].join();
  for (left = Math.min(.1, left + ms / 1000); left >= dt; left -= dt) tick(dt, go, jump);
  const pace = Math.hypot(w.vx, w.vz), sec = ms / 1000;
  w.walk += pace * sec * .42;
  w.swing += ((w.ground ? Math.min(1, pace / 20) : .25) - w.swing) * Math.min(1, sec * 10);
  if (w.swing < .002) w.swing = 0;
  w.rise *= Math.exp(-sec * 16); if (Math.abs(w.rise) < .01) w.rise = 0;
  if (w.casting && w.aim) w.yaw = turnTo(w.yaw, Math.atan2(w.aim[0] - w.x, w.aim[2] - w.z), Math.min(1, sec * 16));
  else if (Math.hypot(...go) > .1) w.yaw = turnTo(w.yaw, Math.atan2(go[0], go[1]), Math.min(1, sec * 12));
  // The hat folds down under a low ceiling.
  let room = 0; while (room < 5 && feel(Math.floor(w.x), Math.floor(w.y + 8.6) + room, Math.floor(w.z)) !== 2) room++;
  w.hat += (Math.max(.2, room / 5) - w.hat) * Math.min(1, sec * 14); if (w.hat > .995) w.hat = 1;
  pose();
  const busy = sparkle(sec);
  return busy || w.casting || old !== [w.x, w.y, w.z, w.yaw, w.hat, w.swing, w.rise].join();
}

// ---- Camera ----
const focus = () => [w.x, w.y + w.rise + 8.5, w.z];
// How far the camera can be along `back` (from him to the camera) before something solid gets between.
function reach(back, want, ms) {
  let free = want; const flat = Math.hypot(back[0], back[2]) || 1;
  if (vox) for (const side of [0, -1.7, 1.7]) {                    // past his middle and both his shoulders
    const p = focus(); p[0] += back[2] / flat * side; p[2] -= back[0] / flat * side;
    for (let t = 2, grains = 0; t < free; t += .5) {
      const [x, y, z] = p.map((v, i) => Math.floor(v + back[i] * t));
      if (y < 1) { free = t - .5; break; }
      if (x < 1 || z < 1 || x > 126 || z > 126 || y > 62) break;
      const i = (x + z * W + y * UP) * 2, f = vox[i] === 19 ? 0 : feel(x, y, z);      // glass doesn't block the view
      grains = f === 1 ? grains + 1 : 0;
      if (f === 2 || grains > 6) { free = t - .5; break; }
    }
  }
  free = Math.max(2, free);
  w.far += (free - w.far) * (1 - Math.exp(-ms / (free < w.far ? 50 : 260)));
  if (Math.abs(free - w.far) < .02) w.far = free;
  // With a wall right behind him the camera stays back, and the picture starts past the wall.
  w.back = Math.max(w.far, Math.min(CLOSE, want)); w.skip = w.back - w.far;
  return w.far;
}

// ---- The model: small cubes, five to every two of the map's ----
const U = .4, PARTS = 6, [BODY, HAT, WAND_ARM, ARM, BOOT_L, BOOT_R] = [1, 2, 3, 4, 5, 6];
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const ROBE = rgb('#3b4cc0'), GOLD = rgb('#f2c14e'), SKIN = rgb('#eab08c'), WHITE = rgb('#f1ece6'), LEATHER = rgb('#5b3a26'), DARK = rgb('#1d1a26'), STICK = rgb('#8a5a34');
function build() {
  const out = [];
  const part = (id, fill) => {
    const m = new Map(), key = (x, y, z) => x + 40 + (y + 40) * 100 + (z + 40) * 10000;
    fill((x, y, z, c, glow = 0) => m.set(key(x, y, z), { x, y, z, c, glow }));
    for (const v of m.values()) for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = s;
      if (m.has(key(v.x + n[0], v.y + n[1], v.z + n[2]))) continue;
      const tint = .9 + .2 * ((v.x * 7 + v.y * 13 + v.z * 5 & 7) / 7);
      face(out, [v.x * U, (v.y + .5) * U, v.z * U], U / 2, a, s, v.c.map(q => q * tint), id, v.glow);
    }
  };
  const disc = (r, f) => { for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (x * x + z * z <= r * r) f(x, z); };
  part(BODY, set => {
    for (let y = 2; y <= 13; y++) disc(4.6 - (y - 2) * .16, (x, z) => {
      const fold = Math.sin(Math.atan2(x, z) * 7) > .3 && y < 8 ? .8 : 1;
      set(x, y, z, y === 2 ? GOLD : y === 8 ? (z > 0 && Math.abs(x) < 1 ? GOLD : LEATHER) : ROBE.map(v => v * fold));
    });
    for (let y = 14; y <= 19; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(z) < 4) set(x, y, z, z < 0 || (Math.abs(x) === 2 && z < 1) ? WHITE : SKIN);
    for (const x of [-1, 1]) { set(x, 17, 2, DARK); set(x, 18, 3, WHITE); }
    set(0, 16, 3, SKIN);
    for (let y = 7; y <= 15; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) <= (y - 6) / 2.4) for (let z = 2; z <= (y > 13 ? 3 : 4); z++) if (y !== 15 || x) set(x, y, z, WHITE);
  });
  part(HAT, set => {
    disc(5, (x, z) => set(x, 0, z, ROBE.map(v => v * .85)));
    for (let y = 1; y <= 11; y++) { const back = y > 5 ? Math.round((y - 5) ** 2 * .07) : 0; disc(3.4 - y * .27, (x, z) => set(x, y, z - back, y === 1 ? GOLD : (x * 5 + y * 3 + z * 11 + 88) % 13 === 0 ? GOLD : ROBE)); }
  });
  const sleeve = set => {
    for (let z = -1; z <= 5; z++) { const r = z > 3 ? 1.9 : 1.2; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (x * x + y * y <= r * r) set(x, y, z, z === 5 ? GOLD : ROBE); }
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [0, -1], [-1, 0]]) set(x, y, 6, SKIN);
  };
  part(ARM, sleeve);
  part(WAND_ARM, set => { sleeve(set); for (let z = 7; z <= 14; z++) set(0, 0, z, STICK); for (const [x, y, z] of [[0, 0, 15], [1, 0, 15], [-1, 0, 15], [0, 1, 15], [0, -1, 15], [0, 0, 16]]) set(x, y, z, GOLD, 2); });
  for (const id of [BOOT_L, BOOT_R]) part(id, set => { for (let x = -1; x <= 1; x++) for (let y = 0; y <= 2; y++) for (let z = -1; z <= (y ? 1 : 2); z++) set(x, y, z, LEATHER); });
  return new Float32Array(out);
}
// Two triangles: position, direction, colour, part, glow.
function face(out, p, h, a, s, c, part, glow) {
  const b = (a + 1) % 3, d = (a + 2) % 3;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
    const v = [...p], n = [0, 0, 0]; v[a] += s * h; v[b] += i * h; v[d] += j * h; n[a] = s;
    out.push(...v, ...n, ...c, part, glow);
  }
}

// Where each part is now. Matrices are 4 by 4, column by column; the first is for the sparks, which are in map places already.
const mats = new Float32Array(16 * (PARTS + 1)); mats[0] = mats[5] = mats[10] = mats[15] = 1;
function setPart(id, [x, y, z], yaw, down = 0, tall = 1) {
  const sa = Math.sin(yaw), ca = Math.cos(yaw), sp = Math.sin(down), cp = Math.cos(down);
  mats.set([ca, 0, -sa, 0, sp * sa * tall, cp * tall, sp * ca * tall, 0, sa * cp, -sp, ca * cp, 0, x, y, z, 1], id * 16);
}
function pose() {
  const s = Math.sin(w.yaw), c = Math.cos(w.yaw), y0 = w.y + w.rise, bob = Math.abs(Math.sin(w.walk)) * .35 * w.swing, sw = Math.sin(w.walk) * w.swing;
  const from = (x, y, z) => [w.x + c * x + s * z, y0 + y, w.z - s * x + c * z];
  setPart(BODY, from(0, bob, 0), w.yaw, .1 * w.swing);
  setPart(HAT, from(0, 19 * U + bob, .75 * w.swing), w.yaw, .1 * w.swing, w.hat);
  setPart(BOOT_L, from(.8, Math.max(0, Math.cos(w.walk)) * .7 * w.swing, sw * 1.5), w.yaw);
  setPart(BOOT_R, from(-.8, Math.max(0, -Math.cos(w.walk)) * .7 * w.swing, -sw * 1.5), w.yaw);
  setPart(ARM, from(1.5, 5 + bob, 0), w.yaw + .25, w.floating ? .1 : 1.15 + sw * .6);
  const sh = from(-1.5, 5 + bob, .2);
  let yaw = w.yaw - .15, down = w.floating ? 1.3 : .35 - sw * .3;
  if (w.casting && w.aim) { const d = w.aim.map((v, i) => v - sh[i]); yaw = Math.atan2(d[0], d[2]); down = Math.max(-1.2, Math.min(.6, -Math.atan2(d[1], Math.hypot(d[0], d[2])) - .25)); }
  setPart(WAND_ARM, sh, yaw, down);
  // The tip, pulled back if the wand pokes into something.
  const m = WAND_ARM * 16;
  for (let L = 16.8 * U; L >= 0; L -= .5) { w.tip = sh.map((v, i) => v + mats[m + 8 + i] * L + mats[m + 4 + i] * U / 2); const f = feel(...w.tip.map(Math.floor)); if (f === 0 || f === 3) break; }
}

// ---- Sparks: at the wand while it works, and under him while he floats ----
let sparks = [], due = 0;
const rand = k => (Math.random() - .5) * k;
function sparkle(sec) {
  for (const p of sparks) { p.life -= sec; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * sec; }
  sparks = sparks.filter(p => p.life > 0);
  if (w.casting || w.floating) for (due += sec * 70; due > 1; due--) {
    if (sparks.length > 160) break;
    if (w.floating) sparks.push({ p: [w.x + rand(3), w.y + rand(.5), w.z + rand(3)], v: [rand(6), -10 + rand(6), rand(6)], life: .4, size: .28, c: GOLD });
    if (w.casting) {
      sparks.push({ p: w.tip.map(v => v + rand(.6)), v: [rand(9), rand(9) + 3, rand(9)], life: .3, size: .2, c: w.glow });
      if (w.beam && w.aim) { const t = Math.random(); sparks.push({ p: w.tip.map((v, i) => v + (w.aim[i] - v) * t + rand(.8)), v: [rand(4), rand(4), rand(4)], life: .25, size: .26, c: w.glow }); }
    }
  }
  return sparks.length > 0;
}

// ---- Drawing: over the finished picture. Each pixel looks back to the camera through the cubes, so he can stand behind things ----
const VERT = `#version 300 es
in vec3 aP,aN,aC;in vec2 aK;uniform mat4 part[7];uniform vec3 eye;uniform mat3 cam;uniform vec2 res,mid;uniform float focal;uniform vec3 gem;
out vec3 vP,vN,vC;out float vG;
void main(){
  mat4 m=part[int(aK.x)];vP=(m*vec4(aP,1)).xyz;vN=normalize(mat3(m)*aN);vG=aK.y;vC=aK.y>1.5?gem:aC;
  vec3 d=(vP-eye)*cam;
  gl_Position=vec4((focal*d.x+mid.x*d.z)*res.y/res.x,focal*d.y+mid.y*d.z,(d.z*600.5-600.)/599.5,d.z);
}`;
const FRAG = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D vox,info;uniform vec3 eye,lo,hi;uniform vec4 pal[32];uniform bool shadows;uniform float skip;
in vec3 vP,vN,vC;in float vG;out vec4 outC;
const vec3 SUN=normalize(vec3(.5,.95,.3));
int mat(ivec3 c){return int(texelFetch(vox,c.xzy,0).r*255.+.5);}
// The side of a cube a ray leaves by, as a step to the next cube. Plain sums only: some graphics cards refuse anything cleverer in a loop.
vec3 leave(vec3 tm,float t){float x=tm.x<=t?1.:0.,y=x<.5&&tm.y<=t?1.:0.;return vec3(x,y,1.-x-y);}
void main(){
  vec3 n=normalize(vN),base=vC;
  float g=textureLod(info,vP.xzy/vec3(128,128,64),0.).g;
  // Towards the sun: is he in the shade?
  float sun=max(dot(n,SUN),0.);
  if(sun>0.&&shadows&&vG<.5){
    vec3 ro=vP+n*.05,inv=1./SUN;ivec3 c=ivec3(floor(ro));float shade=1.;
    for(int i=0;i<100;i++){
      int m=mat(c);if(i>0&&m!=0&&pal[m].a==0.)shade=0.;
      vec3 tm=(vec3(c)+1.-ro)*inv;c+=ivec3(leave(tm,min(tm.x,min(tm.y,tm.z)))+.5);
      if(shade<.5||c.x>126||c.y>62||c.z>126)break;
    }
    sun*=shade;
  }
  vec3 sky=vec3(.50,.45,.56)+n.y*vec3(.12,.12,.13)+n.x*.05;
  vec3 col=vG>.5?base*1.6+.15:base*(sky+sun*vec3(.98,.88,.72)+g*g*vec3(3.4,1.35,.35));
  // From the camera to here: what is in front?
  vec3 rd=normalize(vP-eye);rd=vec3(abs(rd.x)<1e-5?2e-5:rd.x,abs(rd.y)<1e-5?2e-5:rd.y,abs(rd.z)<1e-5?2e-5:rd.z);
  float len=length(vP-eye);vec3 inv=1./rd,s=step(0.,rd),a=(lo-eye)*inv,b=(hi-eye)*inv,nr=min(a,b),fr=max(a,b);
  float t=max(max(nr.x,max(nr.y,nr.z)),skip),clear=1.,hidden=0.;vec3 sum=vec3(0);
  if(t<len&&t<min(fr.x,min(fr.y,fr.z))){
    ivec3 c=ivec3(clamp(floor(eye+rd*t),lo,hi-1.)),c0=ivec3(lo),c1=ivec3(hi);int before=0;
    for(int i=0;i<330;i++){
      int m=mat(c);vec3 tm=(vec3(c)+s-eye)*inv;float t2=min(tm.x,min(tm.y,tm.z)),see=pal[m].a;
      if(m!=0&&see==0.){hidden=len-t<2.5?1.:2.;break;}
      if(m!=0){float al=1.-exp(-see*(min(t2,len)-t));if(m!=before&&m==8)al=max(al,.35);sum+=clear*al*pal[m].rgb*.9;clear*=1.-al;}
      before=m;t=t2;vec3 go=leave(tm,t2)*(s*2.-1.);c+=ivec3(sign(go));
      if(t>=len-.02||c.x<c0.x||c.y<c0.y||c.z<c0.z||c.x>=c1.x||c.y>=c1.y||c.z>=c1.z)break;
    }
  }
  // Behind something: a faint pattern of him shows through.
  if(hidden>1.5&&(vG>.5||mod(floor(gl_FragCoord.x/2.)+floor(gl_FragCoord.y/2.),2.)>.5))hidden=1.;
  if(hidden>.5&&hidden<1.5)discard;
  col=sum+clear*col;col=col/(1.+.18*max(col-.6,0.));
  outC=hidden>1.5?vec4(.62,.58,.95,1):vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1);
}`;
// The plain way, for a graphics card that can't do the above: no shadows on him, and he shows in front of everything.
const PLAIN = `#version 300 es
precision highp float;
in vec3 vP,vN,vC;in float vG;out vec4 outC;
void main(){vec3 n=normalize(vN),c=vC*(vG>.5?1.6:.55+.12*n.y+.9*max(dot(n,normalize(vec3(.5,.95,.3))),0.));outC=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);}`;
let gl, prog, level = 0, palette = null, query = null, asked = false, blank = 0, sure = false, vao, buf, bufSparks, vaoSparks, solidCount, app = {}, loc = {};
// Called after app.js has set up its own program, and again if the graphics card was reset.
function setup(g, colours) {
  gl = g; palette = colours; query = null; asked = sure = false; blank = 0;
  app = { prog: gl.getParameter(gl.CURRENT_PROGRAM), vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING) };
  makeProgram();
  const model = build(); solidCount = model.length / 11;
  const array = data => {
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[3, 0], [3, 3], [3, 6], [2, 9]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, at * 4); });
    return [v, b];
  };
  [vao, buf] = array(model); [vaoSparks, bufSparks] = array(null);
  gl.bindVertexArray(app.vao); gl.useProgram(app.prog);
}
// Makes the shader for this level (0 = full, 1 = plain). If the card refuses one, goes on to the next and remembers why.
function makeProgram() {
  for (prog = null; level < 2 && !prog; level += prog ? 0 : 1) {
    const p = gl.createProgram(); let why = '';
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, level ? PLAIN : FRAG]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) why += gl.getShaderInfoLog(s) || 'did not compile';
    }
    ['aP', 'aN', 'aC', 'aK'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) why += gl.getProgramInfoLog(p) || 'did not link';
    if (gl.isContextLost()) return;
    if (why) { note(why); continue; }
    prog = p;
  }
  if (!prog) return;
  gl.useProgram(prog); loc = {};
  for (const n of ['part[0]', 'eye', 'cam', 'res', 'mid', 'focal', 'gem', 'vox', 'info', 'lo', 'hi', 'pal[0]', 'shadows', 'skip']) loc[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(loc.vox, 0); gl.uniform1i(loc.info, 1); gl.uniform4fv(loc['pal[0]'], palette);
  gl.useProgram(app.prog);
}
function note(why) {
  const x = gl.getExtension('WEBGL_debug_renderer_info'), card = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  w.trouble = `${level ? 'could not be drawn' : 'drawn the plain way'}. ${why.trim().split('\n')[0].slice(0, 160)} (${card})`;
  console.warn('Wizard ' + w.trouble, why);
}
// Counts whether any pixel of him really reached the screen. If none does several times over, the shader is at fault: use the plain one.
function check(onScreen) {
  if (sure) return false;
  if (asked) {
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return false;
    asked = false;
    if (gl.getQueryParameter(query, gl.QUERY_RESULT)) { sure = true; return false; }
    if (++blank >= 6) { blank = 0; note('no part of him reached the screen'); level++; makeProgram(); if (!prog) return false; }
  }
  if (!onScreen) return false;
  query = query || gl.createQuery(); return asked = true;
}
function draw({ eye, r, u, f }, lo, hi, width, height, mid, focal, shadows) {
  if (!prog || !vox) return;
  const d = [w.x - eye[0], w.y + 5 - eye[1], w.z - eye[2]], dot = v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], deep = dot(f);
  const counting = check(deep > 3 && deep < 300 && Math.abs((focal * dot(r) / deep + mid[0]) * height / width) < .8 && Math.abs(focal * dot(u) / deep + mid[1]) < .8);
  if (!prog) return;
  gl.useProgram(prog); gl.bindVertexArray(vao);
  gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(loc['part[0]'], false, mats); gl.uniform3fv(loc.eye, eye); gl.uniformMatrix3fv(loc.cam, false, [...r, ...u, ...f]);
  gl.uniform2f(loc.res, width, height); gl.uniform2f(loc.mid, ...mid); gl.uniform1f(loc.focal, focal);
  gl.uniform3fv(loc.gem, w.glow); gl.uniform3fv(loc.lo, lo); gl.uniform3fv(loc.hi, hi); gl.uniform1i(loc.shadows, shadows); gl.uniform1f(loc.skip, w.on ? w.skip : 0);
  if (counting) gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
  gl.drawArrays(gl.TRIANGLES, 0, solidCount);
  if (counting) gl.endQuery(gl.ANY_SAMPLES_PASSED);
  if (sparks.length) {
    const out = [];
    for (const p of sparks) for (let a = 0; a < 3; a++) for (const s of [-1, 1]) face(out, p.p, p.size * Math.min(1, p.life * 5), a, s, p.c, 0, 1);
    gl.bindVertexArray(vaoSparks); gl.bindBuffer(gl.ARRAY_BUFFER, bufSparks); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, out.length / 11);
  }
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(app.vao); gl.useProgram(app.prog);
}

return Object.assign(w, { update, place, focus, reach, setup, draw, touches });
})();
if (typeof module !== 'undefined') module.exports = Wizard;
