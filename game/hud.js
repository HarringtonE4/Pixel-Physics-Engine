// Everything drawn over the picture: the crosshair, health and shields, the gun's heat, the compass,
// the reactor's state, bars over enemies, where a hit came from, and the words in the middle of the screen.
const Hud = (() => {
const canvas = document.getElementById('hud'), c = canvas.getContext('2d');
const TEAL = '#35e0e6', RED = '#ff4a3a', AMBER = '#ffb020', WHITE = '#f2f5f7', BLUE = '#4aa8ff', DIM = 'rgba(8,14,20,.55)';
let W = 2, H = 2, S = 1, t = 0, card = "";
// What the gun is pointing at, and what that material does. One entry per material of sim.js.
const TRAITS = { 1: ['Bedrock', 'nothing breaks it'], 2: ['Stone', 'chips slowly, stops bullets'], 3: ['Wood', 'splinters and burns'], 4: ['Sand', 'pours'], 6: ['Ice', 'cracks and melts'], 8: ['Water', 'puts out fire'],
  9: ['Oil', 'burns'], 10: ['Lava', 'burns everything'], 11: ['Acid', 'eats almost anything'], 16: ['Burning oil', 'keep out'], 17: ['TNT', 'one bullet sets it off'], 19: ['Glass', 'shatters'], 20: ['Loose dirt', 'slides'],
  23: ['Metal', 'bullets spark off it'], 24: ['Plastic', 'bullets go through, fire melts it'], 25: ['Hull plate', 'holds against bullets'], 26: ['Reactor', 'keep this whole'], 27: ['Turf', 'blasts dig it out'],
  29: ['Fuel barrel', 'shoot it and stand back'], 30: ['Metal', 'bullets spark off it'], 31: ['Earth', 'blasts dig it out'], 32: ['Leaves', 'burn fast, hide nothing from a beam'],
  33: ['Energy field', 'nothing gets through while it has power'], 34: ['Brood', 'the inside of a nest: it burns'], 35: ['Husk', 'the dry skin of a nest: it catches fire easily'],
  36: ['Bone', 'breaks more easily than stone, and acid eats it'], 37: ['Acid crust', 'ground the acid has baked hard: acid eats it only slowly'],
  38: ['Frozen acid', 'harmless while it is cold: warm it and it runs as acid'], 39: ['Snow', 'slides like sand and melts to water'] };
const font = (px, bold = 600) => { c.font = `${bold} ${Math.round(px * S)}px Rajdhani, "Segoe UI", system-ui, sans-serif`; };
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

// Where a place on the map is on the screen: [x, y, how far in front].
function project(p) {
  const m = G.cam, d = [p[0] - m.eye[0], p[1] - m.eye[1], p[2] - m.eye[2]];
  const x = d[0] * m.r[0] + d[1] * m.r[1] + d[2] * m.r[2], y = d[0] * m.u[0] + d[1] * m.u[1] + d[2] * m.u[2], z = d[0] * m.f[0] + d[1] * m.f[1] + d[2] * m.f[2];
  return [W / 2 + m.focal * x / Math.max(z, .01) * H / 2, H / 2 - m.focal * y / Math.max(z, .01) * H / 2, z];
}
// A bar with slanted ends. k: how full, 0 to 1.
function bar(x, y, w, h, k, col, back = DIM) {
  const s = h * .5;
  const shape = (x0, x1) => { c.beginPath(); c.moveTo(x0 + s, y); c.lineTo(x1 + s, y); c.lineTo(x1, y + h); c.lineTo(x0, y + h); c.closePath(); };
  shape(x, x + w); c.fillStyle = back; c.fill();
  if (k > 0) { shape(x, x + w * Math.min(1, k)); c.fillStyle = col; c.fill(); }
}
function edges(col, a) {
  if (a <= .01) return;
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .28, W / 2, H / 2, Math.max(W, H) * .72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col);
  c.globalAlpha = Math.min(1, a); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
}
function label(text, x, y, px, col = WHITE, align = 'left', bold = 600) {
  font(px, bold); c.textAlign = align; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(text, x + 1.5 * S, y + 1.5 * S); c.fillStyle = col; c.fillText(text, x, y);
}

function draw(dt, fps) {
  const ratio = Math.min(devicePixelRatio || 1, 2), cw = Math.round(canvas.clientWidth * ratio), ch = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  W = canvas.clientWidth; H = canvas.clientHeight; S = clamp(H / 820, .62, 1.5); t += dt;
  c.clearRect(0, 0, W, H);
  if (G.state === 'title') return;
  const P = G.player, cx = W / 2, cy = H / 2;

  // What the screen's edges say: hurt, shield hit, standing in something.
  edges('rgba(190,10,0,.85)', (G.flashHurt || 0) * .9 + (P.hp < 35 && !P.dead ? .28 + .14 * Math.sin(t * 6) : 0));
  edges('rgba(60,150,255,.7)', (G.flashShield || 0) * .7);
  if (G.hazard) edges(G.hazard === 'acid' ? 'rgba(130,255,30,.75)' : 'rgba(255,120,10,.75)', .55 + .2 * Math.sin(t * 14));
  if (P.chill > 0) edges('rgba(160,225,255,.8)', Math.min(1, P.chill) * .6);
  if (P.dead) { c.fillStyle = 'rgba(30,0,0,.45)'; c.fillRect(0, 0, W, H); }

  // Bars over enemies that were just hit or are in the sights.
  const target = G.aim && G.aim.who;
  for (const e of G.enemies) {
    if (e.shown <= 0 && e !== target) continue;
    const p = project([e.x, e.y + e.tall + 1.5, e.z]);
    if (p[2] < 1) continue;
    const w = (e.T.big ? 90 : 52) * S, x = p[0] - w / 2, y = p[1] - 8 * S;
    bar(x, y, w, 5 * S, e.hp / e.top, e.T.armor < 1 && !(e.type === 'brute' && e.state === 'tired') ? AMBER : RED);
    if (e.topShield) bar(x, y - 6 * S, w, 4 * S, Math.max(0, e.shield) / e.topShield, BLUE);
    if (e === target) { const weak = Enemies.WEAK[e.type]; label(e.name + (weak ? '  \u00b7  weak to ' + (weak === 'shock' ? 'electricity' : weak === 'pulse' ? 'the pulse' : weak) : ''), p[0], y - (e.topShield ? 11 : 5) * S, 14, WHITE, 'center'); }
  }
  // Things to pick up.
  for (const k of G.pickups) {
    const p = project([k.x, k.y + 4, k.z]);
    if (p[2] < 1 || p[2] > 160) continue;
    c.fillStyle = k.kind === 'medkit' ? '#44e06a' : G.BELT[k.kind] ? G.BELT[k.kind].col : AMBER;
    c.beginPath(); c.moveTo(p[0], p[1] + 6 * S); c.lineTo(p[0] - 5 * S, p[1] - 3 * S); c.lineTo(p[0] + 5 * S, p[1] - 3 * S); c.fill();
    if ((G.ALTS[k.kind] || k.kind === 'plasma') && p[2] < 60) label((k.kind === 'plasma' ? 'Plasma cutter' : G.ALTS[k.kind].name).toUpperCase(), p[0], p[1] - 9 * S, 12, k === G.offer ? WHITE : 'rgba(242,245,247,.7)', 'center', 700);
  }
  // Where to go.
  if (G.goal && !G.goal.vague) {
    const p = project(G.goal.p), on = p[2] > 1 && p[0] > 30 && p[0] < W - 30 && p[1] > 30 && p[1] < H - 30;
    const far = Math.hypot(G.goal.p[0] - P.x, G.goal.p[2] - P.z);
    let x = p[0], y = p[1];
    if (!on) { const a = -wrap(Math.atan2(G.goal.p[0] - P.x, G.goal.p[2] - P.z) - P.yaw); x = cx + Math.sin(a) * W * .4; y = cy - Math.cos(a) * H * .36; }
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.strokeStyle = TEAL; c.lineWidth = 2 * S; const q = (7 + Math.sin(t * 4) * 1.5) * S; c.strokeRect(-q, -q, q * 2, q * 2); c.restore();
    label(`${G.goal.label}  ${Math.round(far / 10)} m`, x, y - 18 * S, 15, TEAL, 'center');
  }

  if (!P.dead) {
    // The crosshair. It opens up as the gun gets hot and while moving.
    const open = (6 + P.heat * 9 + P.swing * 5 + (P.ground ? 0 : 6) + P.kick * 3) * S, len = 7 * S, col = target ? RED : WHITE;
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 4 * S; c.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(cx + dx * open, cy + dy * open); c.lineTo(cx + dx * (open + len), cy + dy * (open + len)); }
      c.stroke(); c.strokeStyle = col; c.lineWidth = 2 * S;
    }
    c.fillStyle = col; c.fillRect(cx - S, cy - S, 2 * S, 2 * S);
    // Heat, as an arc under it.
    const r = 30 * S, a0 = Math.PI * .25, a1 = Math.PI * .75;
    c.lineWidth = 4 * S; c.lineCap = 'butt';
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
    if (P.heat > .01) {
      c.strokeStyle = P.venting ? (Math.sin(t * 20) > 0 ? RED : AMBER) : P.heat > .75 ? RED : P.heat > .45 ? AMBER : TEAL;
      c.beginPath(); c.arc(cx, cy, r, a1 - (a1 - a0) * P.heat, a1); c.stroke();
    }
    if (P.venting) label('VENTING', cx, cy + r + 20 * S, 14, AMBER, 'center');
    const tr = !target && G.aim && G.aim.far < 90 && (G.mission && G.mission.traits && G.mission.traits[G.aim.m] || TRAITS[G.aim.m]);
    if (tr) { c.globalAlpha = .8; label(tr[0].toUpperCase(), cx + 46 * S, cy + 3 * S, 13, WHITE, 'left', 700); label(tr[1], cx + 46 * S, cy + 18 * S, 13, 'rgba(242,245,247,.75)'); c.globalAlpha = 1; }
    // A hit: a cross. Wider and red for a kill, amber for a weak spot.
    if (G.hitMark > 0) {
      const k = G.hitKind === 3 ? 1.5 : 1, a = 5 * S * k, b = 11 * S * k;
      c.strokeStyle = G.hitKind === 3 ? RED : G.hitKind === 2 ? AMBER : WHITE; c.lineWidth = 2.2 * S; c.globalAlpha = Math.min(1, G.hitMark * 8);
      c.beginPath(); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { c.moveTo(cx + dx * a, cy + dy * a); c.lineTo(cx + dx * b, cy + dy * b); } c.stroke(); c.globalAlpha = 1;
    }
    // Where the last hits came from.
    for (const d of G.dirs) {
      const a = -wrap(Math.atan2(d.x - P.x, d.z - P.z) - P.yaw) - Math.PI / 2;
      c.strokeStyle = `rgba(255,60,40,${Math.min(1, d.t * 1.5)})`; c.lineWidth = 7 * S;
      c.beginPath(); c.arc(cx, cy, 86 * S, a - .28, a + .28); c.stroke();
    }
    if (G.prompt) {
      // The key's box grows with the key's name, and the bar with the words.
      const y = cy + 74 * S, key = G.prompt[0];
      font(16, 700); const kw = key ? Math.max(20 * S, c.measureText(key).width + 10 * S) : 0;
      font(16, 600); const tw = c.measureText(G.prompt[1]).width, w = Math.max(200 * S, kw + tw + (key ? 28 : 20) * S), x0 = cx - w / 2;
      c.fillStyle = DIM; c.fillRect(x0, y - 17 * S, w, 26 * S);
      if (key) { c.fillStyle = TEAL; c.fillRect(x0 + 6 * S, y - 13 * S, kw, 18 * S); label(key, x0 + 6 * S + kw / 2, y + 2 * S, 16, '#041018', 'center', 700); }
      label(G.prompt[1], x0 + (key ? 14 * S + kw : 10 * S), y + 2 * S, 16, WHITE, 'left');
    }
  }

  // Bottom left: shields over health.
  const bx = 28 * S, by = H - 30 * S;
  bar(bx, by - 34 * S, 250 * S, 11 * S, P.shield / 100, BLUE);
  bar(bx - 5.5 * S, by - 20 * S, 250 * S, 15 * S, P.hp / 100, P.hp < 35 ? RED : '#e9eef2');
  c.fillStyle = 'rgba(8,12,18,.8)';                           // health mends only up to the next of these marks
  for (const k of [1 / 3, 2 / 3]) { const x = bx - 5.5 * S + 250 * S * k; c.beginPath(); c.moveTo(x + 7.5 * S, by - 20 * S); c.lineTo(x + 9.5 * S, by - 20 * S); c.lineTo(x + 2 * S, by - 5 * S); c.lineTo(x, by - 5 * S); c.fill(); }
  label('SHIELD', bx + 262 * S, by - 25 * S, 12, BLUE); label(String(Math.ceil(P.hp)), bx + 256 * S, by - 6 * S, 20, WHITE, 'left', 700);

  // Bottom right: the gun's heat, grenades, the pulse.
  const rx = W - 28 * S;
  if (G.has.gun) label(G.mainGun().name, rx, by - 40 * S, 13, P.gun === 0 ? WHITE : 'rgba(242,245,247,.5)', 'right', P.gun === 0 ? 700 : 600);
  if (P.alt) {
    const A = G.ALTS[P.alt.kind], on = P.gun === 1, y = by - 62 * S;
    c.fillStyle = on ? 'rgba(255,176,32,.9)' : DIM; c.fillRect(rx - 236 * S, y - 15 * S, 236 * S, 20 * S);
    label(A.name.toUpperCase(), rx - 8 * S, y, 15, on ? '#041018' : WHITE, 'right', 700);
    label(String(P.alt.ammo), rx - 228 * S, y, 15, on ? '#041018' : AMBER, 'left', 700);
    label(Keys.short(on ? 'gun1' : 'gun2'), rx - 244 * S, y, 13, WHITE, 'right', 700);
  }
  if (G.has.gun) {
  bar(rx - 236 * S, by - 34 * S, 230 * S, 13 * S, P.heat, P.venting ? RED : P.heat > .75 ? RED : P.heat > .45 ? AMBER : TEAL);
  label(P.venting ? 'VENTING' : P.heat > .75 && !G.has.cutter ? 'BURNING ROUNDS' : 'HEAT', rx - 244 * S, by - 23 * S, 12, P.venting || P.heat > .75 ? RED : TEAL, 'right');
  if (!G.has.cutter) { c.fillStyle = 'rgba(8,12,18,.8)'; c.fillRect(rx - 236 * S + 230 * S * .75 - 4 * S, by - 34 * S, 2 * S, 13 * S); }      // past this mark the machine gun's rounds burn
  } else label('NO GUN', rx, by - 24 * S, 13, 'rgba(242,245,247,.5)', 'right', 600);
  if (G.has.nades) for (let k = 0; k < 5; k++) { c.fillStyle = k < P.nades ? AMBER : DIM; c.beginPath(); c.arc(rx - 12 * S - k * 20 * S, by - 6 * S, 6.5 * S, 0, 7); c.fill(); }
  // The special belt, over the guns: a slot for each kind with how many there are, and the name of the one in hand.
  const sy = by - (P.alt ? 98 : 74) * S, held = G.BELT[P.special];
  if (G.has.belt) G.KINDS.forEach((q, k) => {
    const on = q === P.special, n = P.belt[q], x = rx - (3 - k) * 38 * S - 34 * S, t = on ? Math.max(0, 1 - (G.time - (P.specialAt || -9)) * 3) : 0;
    c.fillStyle = on ? 'rgba(8,12,18,.85)' : DIM; c.fillRect(x, sy - 15 * S, 34 * S, 22 * S);
    if (on) { c.strokeStyle = n ? WHITE : 'rgba(242,245,247,.5)'; c.lineWidth = (2 + 3 * t) * S; c.strokeRect(x, sy - 15 * S, 34 * S, 22 * S); }
    c.globalAlpha = n ? 1 : .3; c.fillStyle = G.BELT[q].col; c.beginPath(); c.arc(x + 10 * S, sy - 4 * S, 6 * S, 0, 7); c.fill();
    label(String(n), x + 27 * S, sy + 1 * S, 15, WHITE, 'right', 700); c.globalAlpha = 1;
  });
  if (G.has.belt) label(held.name.toUpperCase(), rx - 156 * S, sy + 1 * S, 13, P.belt[P.special] ? held.col : 'rgba(242,245,247,.5)', 'right', 700);
  if (G.has.belt) label(Keys.short('special') + ' THROW   WHEEL SWITCH', rx, sy - 20 * S, 11, 'rgba(242,245,247,.6)', 'right', 600);
  if (G.has.nades) label(Keys.short('grenade'), rx - 112 * S, by - 1 * S, 14, WHITE, 'right', 700);
  const px = rx - 160 * S, py = by - 6 * S, ready = P.melee <= 0;
  c.strokeStyle = DIM; c.lineWidth = 4 * S; c.beginPath(); c.arc(px, py, 9 * S, 0, 7); c.stroke();
  c.strokeStyle = ready ? TEAL : 'rgba(53,224,230,.45)'; c.beginPath(); c.arc(px, py, 9 * S, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, P.melee / 1.1))); c.stroke();
  label(Keys.short('melee').slice(0, 3), px, py + 5 * S, 13, ready ? WHITE : 'rgba(242,245,247,.5)', 'center', 700);

  // Top middle: the compass, with a mark for every enemy.
  const cw2 = Math.min(460 * S, W * .5), top = 26 * S, span = Math.PI * .75;
  c.fillStyle = DIM; c.fillRect(cx - cw2 / 2, top - 13 * S, cw2, 22 * S);
  c.save(); c.beginPath(); c.rect(cx - cw2 / 2, top - 16 * S, cw2, 30 * S); c.clip();
  for (const [name, a] of [['N', Math.PI], ['NE', Math.PI * .75], ['E', Math.PI / 2], ['SE', Math.PI / 4], ['S', 0], ['SW', -Math.PI / 4], ['W', -Math.PI / 2], ['NW', -Math.PI * .75]]) {
    const off = -wrap(a - P.yaw);
    if (Math.abs(off) < span) label(name, cx + off / span * cw2 / 2, top + 4 * S, name.length > 1 ? 11 : 15, name.length > 1 ? 'rgba(242,245,247,.5)' : WHITE, 'center');
  }
  c.restore();
  for (const e of G.enemies) {
    const off = clamp(-wrap(Math.atan2(e.x - P.x, e.z - P.z) - P.yaw), -span, span), x = cx + off / span * cw2 / 2, big = e.T.big ? 1.6 : 1;
    c.fillStyle = e.idle ? AMBER : RED; c.globalAlpha = clamp(1.3 - e.far / 220, .35, 1);
    c.beginPath(); c.moveTo(x, top + 15 * S); c.lineTo(x - 4 * S * big, top + (15 + 7 * big) * S); c.lineTo(x + 4 * S * big, top + (15 + 7 * big) * S); c.fill();
  }
  c.globalAlpha = 1;
  if (G.goal) { const off = clamp(-wrap(Math.atan2(G.goal.p[0] - P.x, G.goal.p[2] - P.z) - P.yaw), -span, span), x = cx + off / span * cw2 / 2; c.fillStyle = TEAL; c.fillRect(x - 2 * S, top - 13 * S, 4 * S, 5 * S); }
  c.fillStyle = WHITE; c.fillRect(cx - S, top - 15 * S, 2 * S, 6 * S);

  // Top left: what to do now. Top right: what is carried, the nest, and the generator while it is being broken.
  if (G.opened && G.stageNow) {
    label(G.stageNow.title.toUpperCase(), 28 * S, 34 * S, 20, WHITE, 'left', 700);
    const dead = G.nest.filter(n => !n.alive).length, note = G.mission && G.mission.note ? G.mission.note() : null;
    if (G.mission) { if (note) label(note, 28 * S, 54 * S, 14, 'rgba(242,245,247,.75)'); }
    else label(`Nests destroyed  ${dead} / ${G.nest.length}`, 28 * S, 54 * S, 14, dead === G.nest.length ? TEAL : 'rgba(242,245,247,.75)');
  }
  let ry = 30 * S;
  if (G.has.cell && !G.lit) { label('POWER CELL', rx, ry, 14, TEAL, 'right', 700); ry += 18 * S; }
  if (G.has.heavy) { label(G.has.cutter ? 'STRONGER BEAM' : 'HEAVY ROUNDS', rx, ry, 14, AMBER, 'right', 700); ry += 18 * S; }
  if (G.rescue && !G.rescue.aboard) {
    const left = Math.max(0, G.RESCUE.eta - G.rescue.t), down = G.rescue.landed;
    label(down ? 'RESCUE SHIP ON THE PAD' : G.rescue.held ? 'RESCUE SHIP HOLDING OFF' : 'RESCUE SHIP  ' + Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), rx, ry + 2 * S, 18, down ? TEAL : G.rescue.held ? RED : AMBER, 'right', 700);
    if (!down) bar(rx - 190 * S, ry + 9 * S, 184 * S, 8 * S, 1 - left / G.RESCUE.eta, AMBER);
    ry += (down ? 22 : 34) * S;
    if (G.rescue.held) { label('until the siege mech is destroyed', rx, ry - 6 * S, 13, RED, 'right', 600); ry += 16 * S; }
  }
  if (G.gen.hp > 0 && G.gen.hp < G.gen.top && (G.gen.hit > 0 || Math.hypot(P.x - LEVEL.generator[0], P.z - LEVEL.generator[2]) < 60)) {
    label('GENERATOR', rx, ry, 14, G.gen.hit > 0 ? RED : 'rgba(242,245,247,.8)', 'right');
    bar(rx - 190 * S, ry + 7 * S, 184 * S, 10 * S, G.gen.hp / G.gen.top, '#40d8ff');
  }
  // The boss: its name and two bars across the top, armour over health.
  const boss = G.enemies.find(e => e.T.boss && !e.dead);
  if (boss) {
    const w = Math.min(W * .5, 520 * S), x = cx - w / 2, y = 64 * S;
    label(boss.name.toUpperCase(), cx, y - 6 * S, 16, WHITE, 'center', 700);
    if (boss.plate > 0) { bar(x, y, w, 7 * S, boss.plate / boss.topPlate, '#d2c7ab'); label('ARMOUR', x - 8 * S, y + 7 * S, 11, 'rgba(242,245,247,.8)', 'right'); }
    bar(x, y + 10 * S, w, 10 * S, boss.hp / boss.top, RED);
  }
  if (G.alarm && G.alarm.state === 'ringing') { label('ALARM  0:' + String(Math.ceil(G.alarm.t)).padStart(2, '0') + '  SHOOT THE LAMP', rx, ry + 2 * S, 16, RED, 'right', 700); ry += 24 * S; }
  if (G.pylon) G.pylon.forEach((p, n) => {
    const q = LEVEL.pylons[n];
    if (p.hp <= 0 || !(p.hit > 0 || (p.hp < p.top && Math.hypot(P.x - q[0], P.z - q[2]) < 50))) return;
    label(G.mission && G.mission.pylonName || 'SHIELD PYLON', rx, ry, 14, p.hit > 0 ? RED : 'rgba(242,245,247,.8)', 'right');
    bar(rx - 190 * S, ry + 7 * S, 184 * S, 10 * S, p.hp / p.top, '#40d8ff');
    ry += 30 * S;
  });
  if (G.mission && G.mission.hud) G.mission.hud({ c, label, bar, S, W, H, cx, rx, ry, TEAL, RED, AMBER, WHITE });      // another level's own read-outs
  if (Render.trouble) label(Render.trouble, 28 * S, H - 14 * S, 11, 'rgba(255,255,255,.55)');
  if (G.debug) {
    label(`${Math.round(fps)} frames/s   picture ${Math.round((G.scale || 1) * (G.res || 1) * 100)}%   game ${(G.ms || 0).toFixed(1)} ms   frame ${(G.ms2 || 0).toFixed(1)} ms   map ${(G.cost || 0).toFixed(1)} ms x ${Math.round(G.rate || 0)}/s   sent ${Math.round(Render.sent / 1024)} KB   fire ${G.count ? G.count[13] : 0}   smoke ${G.count ? G.count[14] : 0}   flying ${G.flying || 0}   foes ${G.enemies.length}`, 28 * S, 76 * S, 12, 'rgba(255,255,255,.8)');
    label(card ||= Render.card, 28 * S, 92 * S, 11, 'rgba(255,255,255,.6)');
  }

  // A card on the left the first time a kind of enemy turns up.
  if (G.tips.length) {
    const tip = G.tips[0], a = clamp(Math.min(tip.t * 3, (8 - tip.t) * 2), 0, 1), w = Math.min(330 * S, W * .34), x = 28 * S - (1 - a) * 40, y = H * .36;
    font(15); const words = tip.text.split(' '), lines = []; let line = '';
    for (const word of words) { if (c.measureText(line + ' ' + word).width > w - 28 * S && line) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word; }
    lines.push(line);
    c.globalAlpha = a;
    c.fillStyle = 'rgba(8,14,20,.72)'; c.fillRect(x, y, w, (44 + lines.length * 19) * S);
    c.fillStyle = RED; c.fillRect(x, y, 3 * S, (44 + lines.length * 19) * S);
    label(tip.note ? 'FIELD NOTE' : 'NEW HOSTILE', x + 14 * S, y + 18 * S, 11, tip.note ? TEAL : RED, 'left', 700); label(tip.title.toUpperCase(), x + 96 * S, y + 19 * S, 17, WHITE, 'left', 700);
    lines.forEach((l, k) => label(l, x + 14 * S, y + (42 + k * 19) * S, 15, 'rgba(242,245,247,.88)'));
    c.globalAlpha = 1;
  }
  if (G.phase === 'intro' && !P.dead) label(Keys.short('sprint') + ' sprint     ' + Keys.short('jump') + ' jump     ' + Keys.short('crouch') + ' crouch     ' + Keys.short('melee') + ' kinetic pulse', cx, H - 26 * S, 15, 'rgba(242,245,247,.8)', 'center');

  // A read-out (story.js): who speaks, and the line being said, over the bottom of the screen.
  const told = typeof Story !== 'undefined' && Story.now;
  if (told && !P.dead) {
    const a = clamp(told.t * 5, 0, 1), wide = Math.min(W * .62, 620 * S), y = H - 46 * S;
    font(19, 600); const lines = []; let text = '';
    for (const word of told.text.split(' ')) { if (text && c.measureText(text + ' ' + word).width > wide - 40 * S) { lines.push(text); text = word; } else text = text ? text + ' ' + word : word; }
    lines.push(text);
    const high = (34 + lines.length * 24) * S, top = y - high;
    c.globalAlpha = .9; c.fillStyle = 'rgba(8,14,20,.78)'; c.fillRect(cx - wide / 2, top, wide, high); c.fillStyle = TEAL; c.fillRect(cx - wide / 2, top, 3 * S, high);
    for (let k = 0; k < 14; k++) c.fillRect(cx + wide / 2 - (20 + k * 5) * S, top + 15 * S - Math.abs(Math.sin(t * 9 + k * 1.7)) * 7 * S, 2.5 * S, 2 * S + Math.abs(Math.sin(t * 9 + k * 1.7)) * 9 * S);      // the voice, as a row of bars
    label(told.title.toUpperCase(), cx - wide / 2 + 18 * S, top + 19 * S, 12, TEAL, 'left', 700);
    c.globalAlpha = a; lines.forEach((l, k) => label(l, cx - wide / 2 + 18 * S, top + (43 + k * 24) * S, 19, WHITE)); c.globalAlpha = 1;
  }
  // The words in the middle.
  if (G.msg) {
    const m = G.msg, a = clamp(Math.min(m.t * 4, (m.dur - m.t) * 2), 0, 1), y = H * .24;
    c.globalAlpha = a;
    if (m.big) {
      const wide = Math.min(W * .7, 560 * S);
      c.fillStyle = TEAL; c.fillRect(cx - wide / 2 * a, y + 12 * S, wide * a, 2 * S);
      label(m.big.toUpperCase(), cx, y, 44, WHITE, 'center', 700);
    }
    if (m.small) {                                         // a line too long for the screen is broken into as many lines of even length as it needs, at spaces
      font(19); let lines = [m.small];
      const full = c.measureText(m.small).width;
      if (full > W * .88) {
        lines = []; let rest = m.small;
        for (let n = Math.ceil(full / (W * .8)); n > 1; n--) {
          const mid = rest.length / n; let cut = -1;
          for (let k = 0; k < rest.length; k++) if (rest[k] === ' ' && (cut < 0 || Math.abs(k - mid) < Math.abs(cut - mid))) cut = k;
          if (cut < 0) break;
          lines.push(rest.slice(0, cut)); rest = rest.slice(cut + 1);
        }
        lines.push(rest);
      }
      lines.forEach((t, k) => label(t, cx, y + ((m.big ? 36 : 0) + k * 22) * S, 19, m.big ? 'rgba(242,245,247,.9)' : AMBER, 'center'));
    }
    c.globalAlpha = 1;
  }
}
return { draw, project };
})();
