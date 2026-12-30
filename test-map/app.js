// The page: draws the cubes, reads the mouse, and tells the simulation (sim.js) what to do.
{
const W = 128, H = 64, D = 128, UP = W * D;
const $ = id => document.getElementById(id);

// Order matches the materials in sim.js. see: how much a see-through cube hides (0 = solid).
const M = [
  ['empty', '#000000'], ['wall', '#4b4553'], ['stone', '#9a948f'], ['wood', '#96623a'], ['sand', '#eac25e'],
  ['gunpowder', '#3f3d45'], ['ice', '#b9e4f5', .3], ['plant', '#4da344'], ['water', '#2f86d8', .11], ['oil', '#6b4312', .5],
  ['lava', '#ff6a1a'], ['acid', '#9cf02e', .35], ['ember', '#e8431f'], ['fire', '#ffae2b', .8], ['smoke', '#6d6670', .2],
  ['steam', '#eef3f5', .13], ['burning oil', '#ff8a1c'], ['TNT', '#c8342b'], ['lit TNT', '#ff5a4a'], ['glass', '#d6eef2', .05], ['dirt', '#8a5a34'], ['mud', '#553420'], ['wet sand', '#a57f3c']].map(([name, hex, see = 0], id) => ({ id, name, hex, see,
    rgb: [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) }));
const BAR = [4, 8, 9, 10, 2, 3, 7, 6, 11, 20, 21, 22, 5, 17, 19, 13, 14, 15, 16, 12];     // the material bar; keys 1 to 9 pick the first nine
const POURS = new Set([4, 5, 8, 9, 10, 11, 16, 20, 21, 22]);                      // these start above the surface, the rest on it
const THIN = new Set([0, 13, 14, 15]);                                // the pointer passes through these

const state = { mat: 4, size: 3, lift: 10, rise: 0, tool: 'pour', block: 0, turned: 0, loose: false, drop: 0 };     // lift: height for things that pour, rise: for the rest
const BLOCKS = KIT.blocks;                                            // building blocks, from kit.js
const height = () => state.tool === 'build' ? 'drop' : POURS.has(state.mat) ? 'lift' : 'rise';
const cam = { x: 64, y: 14, z: 64, yaw: 0.62, pitch: 0.62, dist: 195 };
let slice = false, cut = 64, cutAxis = 2, cutSide = 1, names = true, blocks = false, paused = false, slow = false;
let vox = null, info = null, freshVox = false, redraw = true, stats = null;

// ---- Simulation worker ----
let sim;
function connect(w) {
  sim = w;
  w.onmessage = ({ data }) => {
    if (vox) w.postMessage({ v: vox, f: info }, [vox.buffer, info.buffer]);
    vox = data.v; info = data.f; stats = data; freshVox = redraw = true;
    $('msg').hidden = true;
    if (!shownStats || performance.now() - shownStats > 250) showStats();
  };
}
let shownStats = 0;
try {
  const w = new Worker('sim.js');
  w.onerror = () => { if (!vox) fetch('sim.js').then(r => r.text()).then(t => connect(new Worker(URL.createObjectURL(new Blob([t], { type: 'text/javascript' })))))
    .catch(() => { $('msg').textContent = 'The simulation could not start in this browser.'; }); };
  connect(w);
} catch { $('msg').textContent = 'The simulation could not start in this browser.'; }

// ---- Drawing: one ray per screen pixel walks through the grid ----
const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const FRAG = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D vox,info;uniform vec3 eye,lo,hi,ballCol;uniform vec4 ball;uniform mediump sampler3D shape;uniform vec3 boxLo,boxHi;uniform mat3 cam;uniform vec2 res,mid;
uniform float focal,time;uniform vec3 wizard;uniform float skip;uniform bool showBlocks,shadows;uniform vec4 pal[23];
out vec4 outC;
const vec3 SUN=normalize(vec3(.5,.95,.3)),GLASS0=vec3(1),GLASS1=vec3(127,63,127);
int mat(ivec3 c){return int(texelFetch(vox,c.xzy,0).r*255.+.5);}
bool solid(ivec3 c){int m=mat(c);return m!=0&&pal[m].a==0.;}
float min3(vec3 v){return min(v.x,min(v.y,v.z));}
float max3(vec3 v){return max(v.x,max(v.y,v.z));}
// Moves to the next cube, or over a whole empty 8-cube brick. Returns the distance reached.
float advance(inout ivec3 c,vec3 ro,vec3 rd,vec3 inv,vec3 s,bool jump,out vec3 n){
  ivec3 b=jump?(c>>3)<<3:c;float w=jump?8.:1.;
  vec3 tm=(vec3(b)+s*w-ro)*inv;float t=min3(tm);
  if(jump)c=clamp(ivec3(floor(ro+rd*t)),b,b+7);
  int a=tm.x==t?0:tm.y==t?1:2;
  n=vec3(0);n[a]=s[a]>.5?-1.:1.;
  c[a]=s[a]>.5?b[a]+int(w):b[a]-1;
  return t;
}
float sunlight(vec3 p){
  vec3 inv=1./SUN,s=vec3(1),n;ivec3 c=ivec3(floor(p));
  for(int i=0;i<110;i++){
    if(any(greaterThanEqual(c,ivec3(127,63,127)))||any(lessThan(c,ivec3(1))))return 1.;
    bool jump=texelFetch(info,(c>>3).xzy,0).r<.5;
    if(!jump&&solid(c))return 0.;
    advance(c,p,SUN,inv,s,jump,n);
  }
  return 1.;
}
float corners(ivec3 c,vec3 n,vec3 p){
  ivec3 o=c+ivec3(n),u=abs(n.x)>.5?ivec3(0,1,0):ivec3(1,0,0),v=abs(n.z)>.5?ivec3(0,1,0):ivec3(0,0,1);
  vec3 f=p-vec3(c);float a=dot(f,vec3(u)),b=dot(f,vec3(v));
  float l=float(solid(o-u)),r=float(solid(o+u)),d=float(solid(o-v)),t=float(solid(o+v));
  float ld=float(solid(o-u-v)),lt=float(solid(o-u+v)),rd=float(solid(o+u-v)),rt=float(solid(o+u+v));
  float A=l+d+max(ld,l*d),B=r+d+max(rd,r*d),C=l+t+max(lt,l*t),E=r+t+max(rt,r*t);
  return 1.-.2*mix(mix(A,B,a),mix(C,E,a),b);
}
// The wizard's shadow: a tall egg between this point and the sun.
float wizardShade(vec3 p){
  vec3 k=vec3(.55,.17,.55),o=(p-wizard-vec3(0,5.6,0))*k,d=SUN*k;float a=dot(d,d),b=dot(o,d),h=b*b-a*(dot(o,o)-1.);
  return h>0.&&-b+sqrt(h)>0.?1.-.85*smoothstep(0.,.25*a,h):1.;
}
vec3 light(vec3 base,vec3 p,vec3 n,ivec3 c){
  float sun=max(dot(n,SUN),0.);
  if(sun>0.&&shadows)sun*=sunlight(p+n*.02)*wizardShade(p);
  float g=texture(info,(p+n*4.).xzy/vec3(128,128,64)).g;
  vec3 sky=vec3(.50,.45,.56)+n.y*vec3(.12,.12,.13)+n.x*.05;
  vec3 col=base*(sky*corners(c,n,p)+sun*vec3(.98,.88,.72)+g*g*vec3(3.4,1.35,.35));
  float q=length(p.xz-ball.xz)-ball.w-.5;
  if(ball.w>0.&&n.y>.5&&p.y<ball.y)col=mix(col,ballCol,.7*smoothstep(.6,.2,abs(q)));
  if(showBlocks&&texelFetch(info,(c>>3).xzy,0).b>.5){
    vec3 e=abs(fract(p/16.)-.5);e*=1.-abs(n);
    col=mix(col,vec3(1.,.62,.05),max3(e)>.47?.9:.16);
  }
  return col;
}
vec3 backdrop(vec2 q){return mix(vec3(.17,.075,.15),vec3(.29,.16,.27),clamp(q.y*.6+.5,0.,1.))*(1.-.18*dot(q,q));}
void main(){
  vec2 q=(gl_FragCoord.xy*2.-res)/res.y-mid;
  vec3 ro=eye,rd=normalize(cam*vec3(q,focal));
  rd+=vec3(lessThan(abs(rd),vec3(1e-5)))*2e-5;
  vec3 inv=1./rd,s=step(0.,rd),bg=backdrop(q),sum=vec3(0);float clear=1.,far=1e9;
  vec3 a=(lo-ro)*inv,b=(hi-ro)*inv,nr=min(a,b),fr=max(a,b);float t=max(max3(nr),skip),tf=min3(fr);
  if(t<tf){
    vec3 n=vec3(0);if(t>0.){int k=nr.x==t?0:nr.y==t?1:2;n[k]=s[k]>.5?-1.:1.;}
    ivec3 c=ivec3(clamp(floor(ro+rd*t),lo,hi-1.));int before=0;bool hit=false;
    for(int i=0;i<330;i++){
      bool jump=texelFetch(info,(c>>3).xzy,0).r<.5;int m=0;vec4 v;ivec3 c0=c;vec3 n0=n;
      if(!jump){v=texelFetch(vox,c.xzy,0);m=int(v.r*255.+.5);}
      if(m!=0&&pal[m].a==0.){
        vec3 p=ro+rd*t,base=pal[m].rgb*(.78+.44*v.g);far=t;hit=true;
        if(m==10||m==16)base=mix(vec3(1.,.09,.005),vec3(1.,.55,.08),.5+.5*sin(time*1.7+v.g*30.))*(m==16?1.25:1.05)*(.8+.25*max(n.y,0.)+.1*n.x);
        else if(m==12)base=mix(vec3(.25,.02,.01),vec3(1.,.25,.03),.45+.55*sin(time*6.+float(c.x*7+c.y*13+c.z*5)));
        else if(m==18)base=mix(vec3(.75,.05,.02),vec3(1.,.95,.8),step(.0,sin(time*28.)));
        else{
          if(m==17&&(c.y&3)==3)base=vec3(.8,.72,.6);              // a pale band every few cubes
          base=light(base,p,n,c);
        }
        sum+=clear*base;clear=0.;break;
      }
      float t2=advance(c,ro,rd,inv,s,jump,n);
      if(m!=0){
        float len=min(t2,tf)-t,al=1.-exp(-pal[m].a*len);vec3 col=pal[m].rgb;
        if(m==13)col=mix(vec3(1.,.1,.01),vec3(1.,.68,.12),min(v.g*4.5,1.))*1.35;
        else if(m==11)col*=1.15;
        else col*=.75+.3*n0.y+.25*max(dot(n0,SUN),0.);
        if(before!=m&&(m==8||m==9||m==11||m==6)){           // the surface catches the sky
          vec3 p=ro+rd*t;float f=pow(1.-abs(dot(rd,n0)),3.);
          float w=n0.y>.5?.5+.5*sin(p.x*.55+time*1.3)*sin(p.z*.6-time):.3;
          col=mix(col,vec3(.75,.78,.9),(.12+.5*f)*(m==9?.35:1.)+.1*w);al=max(al,.42+.3*f);
          if(far>1e8)far=t;
        }
        if(before!=m&&m==19){                               // a faint pane, brighter seen edge on
          float f=pow(1.-abs(dot(rd,n0)),2.);
          al=max(al,.1+.5*f);if(far>1e8)far=t;
        }
        sum+=clear*al*col;clear*=1.-al;
      }
      before=m;t=t2;
      if(clear<.03||t>=tf-1e-4)break;
    }
    if(!hit&&clear>=.03){
      vec3 p=ro+rd*tf;
      if(fr.y==tf&&rd.y<0.){                                 // the floor of the box
        vec2 g=abs(fract(p.xz/16.)-.5);vec2 g1=abs(fract(p.xz)-.5);
        vec3 base=vec3(.56,.47,.45)*(max(g.x,g.y)>.49?.8:1.)*(max(g1.x,g1.y)>.46?.95:1.);
        sum+=clear*light(base,vec3(p.x,1.,p.z),vec3(0,1,0),ivec3(floor(p.x),0,floor(p.z)));clear=0.;far=min(far,tf);
      }
    }
    // Edges of the glass box
    for(int k=0;k<2;k++){
      float te=k==0?tf:max3(nr);if(te<=0.||(k==1&&clear<0.))continue;
      vec3 p=ro+rd*te,e=min(p-lo,hi-p);float mid=e.x+e.y+e.z-min3(e)-max3(e);
      float w=.5*te/focal*3.2/res.y+.12;
      float line=smoothstep(w,w*.4,mid);
      if(k==0&&far<tf-.01)line=0.;
      vec3 edge=vec3(.95,.85,.9);
      if(k==0)bg=mix(bg,edge,line*.5);else{sum=mix(sum,edge,line*.6);clear*=1.-line*.6;sum+=clear*.012*vec3(1);}
    }
  }
  vec3 col=sum+clear*bg;
  if(boxHi.x>0.){                                           // where a building block will go
    vec3 a=(boxLo-ro)*(1./rd),b=(boxHi-ro)*(1./rd),t0=min(a,b),t1=max(a,b);float tb=max(max(t0.x,t0.y),t0.z),te=min(min(t1.x,t1.y),t1.z);
    if(te>max(tb,0.)&&tb<far+.6){
      ivec3 size=ivec3(boxHi-boxLo),c=ivec3(clamp(floor(ro+rd*max(tb,0.)-boxLo),vec3(0),vec3(size-1)));float t=max(tb,0.);
      vec3 n=vec3(0);{int k=t0.x==tb?0:t0.y==tb?1:2;n[k]=s[k]>.5?-1.:1.;}
      for(int i=0;i<60;i++){                                 // walk through the block to the first filled cube
        if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,size))||t>far+.6)break;
        if(texelFetch(shape,c+1,0).r>.5){
          vec3 g=ro+rd*t-boxLo-vec3(c);float m=1.;ivec3 N=ivec3(n);
          for(int k=0;k<3;k++)if(abs(n[k])<.5){               // lines where the shape has an edge
            ivec3 o=ivec3(0);o[k]=1;
            if(texelFetch(shape,c+1+o,0).r<.5||texelFetch(shape,c+1+o+N,0).r>.5)m=min(m,1.-g[k]);
            if(texelFetch(shape,c+1-o,0).r<.5||texelFetch(shape,c+1-o+N,0).r>.5)m=min(m,g[k]);
          }
          col=mix(col,ballCol*(.62+.3*n.y+.12*n.x),m<.2?.2:.72);if(m<.2)col=mix(col,ballCol,.9);
          break;
        }
        t=advance(c,ro-boxLo,rd,inv,s,false,n);
      }
    }
  }
  if(ball.w>0.){                                            // where the next cubes will appear
    vec3 o=ro-ball.xyz;float r=ball.w+.5,B=dot(o,rd),h=B*B-dot(o,o)+r*r;
    if(h>0.){float tb=-B-sqrt(h);if(tb>0.&&tb<far+r*2.){vec3 n=(o+rd*tb)/r;float f=1.-abs(dot(n,rd));col=mix(col,ballCol,(.16+.7*f*f)*(tb<far?1.:.35));}}
  }
  col=col/(1.+.18*max(col-.6,0.));
  outC=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1);
}`;

const canvas = $('c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let U = {}, prog, shown = null;
function showShape(way) {
  if (shown === way) return;
  shown = way;
  const a = new Uint8Array(8000), { dims: [w, h, d], mask } = way;
  for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (mask[x + w * (z + d * y)]) a[x + 1 + 20 * (y + 1 + 20 * (z + 1))] = 255;
  gl.activeTexture(gl.TEXTURE2); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 20, 20, 20, gl.RED, gl.UNSIGNED_BYTE, a);
}
function setupGL() {
  prog = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  U = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) });
  gl.bindVertexArray(gl.createVertexArray());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [unit, fmt, w, h, d, filter] of [[0, gl.RG8, W, D, H, gl.NEAREST], [1, gl.RGBA8, 16, 16, 8, gl.LINEAR]]) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, w, h, d);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, filter);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
  }
  gl.activeTexture(gl.TEXTURE2);                                       // the shape of the block about to be set down, with an empty rim
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, 20, 20, 20);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.NEAREST);
  shown = null;
  gl.uniform1i(U.vox, 0); gl.uniform1i(U.info, 1); gl.uniform1i(U.shape, 2);
  gl.uniform4fv(U['pal[0]'], M.flatMap(m => [...m.rgb, m.see]));
  Wizard.setup(gl, M.flatMap(m => [...m.rgb, m.see]));
  freshVox = !!vox; redraw = true;
}
if (gl) {
  setupGL();
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', setupGL);
} else $('msg').textContent = 'This page needs WebGL 2, which this browser does not offer.';

const FOCAL = 2.6;
// The middle of the scene sits in the space the panels leave free. Measured in half window heights.
let mid = [0, 0];
function centre() {
  const w = innerWidth, h = innerHeight, low = $('bottom').offsetHeight + 12, left = w > 1000 ? $('side').offsetWidth + 12 : 0;
  const high = w <= 520 ? $('top').offsetHeight + 12 : 0;
  mid = [left / h, (low - Math.min(high, h * .4)) / h]; redraw = true;
}
let basis;
function look() {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  const far = Wizard.on ? Wizard.back : cam.dist * Math.max(1 / (1 - Math.abs(mid[1]) * .45), 1.3 / (innerWidth / innerHeight - mid[0]));
  const f = [-cp * sy, -sp, -cp * cy], r = [cy, 0, -sy], u = [-sp * sy, cp, -sp * cy];
  basis = { f, r, u, eye: (Wizard.on ? Wizard.focus() : [cam.x, cam.y, cam.z]).map((v, i) => v - f[i] * far) };
  if (slice) {
    const [ex, , ez] = [f[0], 0, f[2]];
    if (Math.abs(ex) > Math.abs(ez) * (cutAxis === 0 ? .8 : 1.25)) cutAxis = 0;
    else if (Math.abs(ez) > Math.abs(ex) * (cutAxis === 2 ? .8 : 1.25)) cutAxis = 2;
    cutSide = f[cutAxis] < 0 ? 1 : -1;
  }
}
function bounds() {
  const lo = [1, 1, 1], hi = [127, 63, 127];
  if (slice) { if (cutSide > 0) hi[cutAxis] = 127 - cut; else lo[cutAxis] = 1 + cut; }
  return [lo, hi];
}

// Lowers the picture's resolution only when the graphics card really can't keep up.
// It looks at the middle value of many frames, so one long pause (loading, switching tabs) never counts,
// and it takes back any step that didn't make the picture faster.
function makeSharpness() {
  let scale = 1, gaps = [], sum = 0, slow = 0, quiet = 0, before = null, holdUntil = 0, wait = 8000, clock = 0, raised = false;
  return {
    get scale() { return scale; }, fps: 60,
    pause() { gaps = []; sum = slow = 0; quiet = 1000; },      // ignore the next second
    frame(gap) {
      clock += gap;
      if (quiet > 0) { quiet -= Math.min(gap, 250); return; }
      gaps.push(gap); sum += gap;
      if (gaps.length < 40 && !(sum > 1500 && gaps.length >= 5)) return;
      const ms = gaps.sort((a, b) => a - b)[gaps.length >> 1];
      gaps = []; sum = 0; this.fps = 1000 / ms;
      if (before) {                                            // did the last step down help?
        const { ms: old, scale: was } = before; before = null;
        if (ms > old * .9) { scale = was; holdUntil = clock + 60000; slow = 0; return; }
      }
      if (ms > 26) {
        if (raised) { wait = Math.min(wait * 2, 120000); raised = false; }
        if (++slow >= 2 && clock > holdUntil && scale > .4) {
          before = { ms, scale };
          scale = Math.max(.4, scale * Math.max(.6, Math.sqrt(18 / ms)));
          slow = 0; holdUntil = clock; this.retry = clock + wait;
        }
      } else {
        slow = 0;
        if (scale < 1 && ms < 19 && clock > (this.retry || 0)) { scale = Math.min(1, scale * 1.15); raised = true; this.retry = clock + 1500; }
      }
    }
  };
}
const sharp = makeSharpness();
sharp.pause();
document.addEventListener('visibilitychange', () => sharp.pause());
let lastFrame = 0;
function draw(now) {
  requestAnimationFrame(draw);
  move(now);
  if (!vox || !gl || gl.isContextLost()) { sharp.pause(); lastFrame = now; return; }
  if (paused) sharp.pause(); else sharp.frame(now - lastFrame);
  const scale = sharp.scale;
  lastFrame = now;
  if (paused && !redraw) return;
  redraw = false;
  const k = Math.min(devicePixelRatio || 1, 1.5) * scale;
  const w = Math.max(2, Math.round(canvas.clientWidth * k)), h = Math.max(2, Math.round(canvas.clientHeight * k));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  if (freshVox) {
    freshVox = false;
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, W, D, H, gl.RG, gl.UNSIGNED_BYTE, vox);
    gl.activeTexture(gl.TEXTURE1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 16, 16, 8, gl.RGBA, gl.UNSIGNED_BYTE, info);
  }
  look();
  const [lo, hi] = bounds(), b = basis;
  gl.uniform3fv(U.eye, b.eye); gl.uniform3fv(U.lo, lo); gl.uniform3fv(U.hi, hi);
  gl.uniformMatrix3fv(U.cam, false, [...b.r, ...b.u, ...b.f]);
  gl.uniform2f(U.res, w, h); gl.uniform2f(U.mid, ...mid); gl.uniform1f(U.focal, FOCAL); gl.uniform1f(U.time, now / 1000 % 1000);
  gl.uniform1i(U.showBlocks, blocks); gl.uniform1i(U.shadows, scale > .45);
  const erase = brush.erase, show = brush.at && state.tool !== 'turn' && !turning;
  gl.uniform4f(U.ball, ...(show ? brush.at.map(v => v + .5) : [0, 0, 0]), show && !brush.box ? state.size : 0);
  const box = show && brush.box;
  if (box) showShape(box.way);
  gl.uniform3fv(U.boxLo, box ? box.lo : [0, 0, 0]); gl.uniform3fv(U.boxHi, box ? box.lo.map((v, i) => v + box.dims[i]) : [0, 0, 0]);
  gl.uniform3fv(U.ballCol, erase || (box && !box.fits) ? [1, .12, .1] : M[box ? BLOCKS[state.block].t : state.mat].rgb.map(v => Math.min(1, v * 1.2 + .12)));
  gl.uniform1f(U.skip, Wizard.on ? Wizard.skip : 0); gl.uniform3f(U.wizard, Wizard.x, Wizard.y + Wizard.rise, Wizard.z);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  Wizard.draw(b, lo, hi, w, h, mid, FOCAL, scale > .45);
  placeTags();
}

// ---- Labels ----
const TAGS = [['1. Sand hopper', 26, 52, 24], ['2. Pool', 98, 18, 14], ['Erase this plug', 98, 31, 66], ['3. Lava bowl', 98, 34, 108],
  ['4. Wooden hut', 22, 33, 100], ['5. Light the fuse here', 72, 4, 100], ['6. TNT tower', 55, 38, 63], ['7. Joined tanks', 61, 43, 13]].map(([t, x, y, z]) => {
  const el = document.createElement('span'); el.textContent = t; $('tags').append(el); return { el, p: [x, y, z] };
});
let emptied = false;
function placeTags() {
  const { eye, r, u, f } = basis, w = innerWidth, h = innerHeight, [lo, hi] = bounds();
  for (const { el, p } of TAGS) {
    const d = p.map((v, i) => v - eye[i]), dot = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], depth = dot(f);
    const on = names && !emptied && depth > 1 && p.every((v, i) => v >= lo[i] && v <= hi[i]);
    el.hidden = !on;
    if (!on) continue;
    const x = w / 2 + (dot(r) / depth * FOCAL + mid[0]) * h / 2, y = h / 2 - (dot(u) / depth * FOCAL + mid[1]) * h / 2;
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}

// ---- Pointing ----
function ray(px, py) {
  look();
  const { f, r, u, eye } = basis, h = innerHeight;
  const x = (px * 2 - innerWidth) / h - mid[0], y = (h - py * 2) / h - mid[1];
  const d = [0, 1, 2].map(i => r[i] * x + u[i] * y + f[i] * FOCAL), l = Math.hypot(...d);
  return { o: eye, d: d.map(v => v / l || 1e-6) };
}
function pick({ o, d }, seeThrough = false, skipFlying = false) {              // seeThrough: a liquid behind glass counts, the glass in front of it does not
  let pane = null;
  if (!vox) return null;
  const [lo, hi] = bounds();
  let near = Wizard.on ? Wizard.skip + Wizard.far * .3 : 0, far = 1e9, axis = -1;      // with the wizard, skip what is right by the camera
  for (let i = 0; i < 3; i++) {
    const a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i];
    if (Math.min(a, b) > near) { near = Math.min(a, b); axis = i; }
    far = Math.min(far, Math.max(a, b));
  }
  if (near >= far) return null;
  const c = o.map((v, i) => Math.min(hi[i] - 1, Math.max(lo[i], Math.floor(v + d[i] * near)))), s = d.map(Math.sign);
  const n = [0, 0, 0]; if (axis >= 0) n[axis] = -s[axis];
  for (let guard = 0; guard < 400; guard++) {
    const m = vox[(c[0] + c[2] * W + c[1] * UP) * 2];
    if (!THIN.has(m) && !(skipFlying && vox[(c[0] + c[2] * W + c[1] * UP) * 2 + 1] === 128)) {       // 128: the shade of a cube in flight
      if (!seeThrough || (m !== 19 && !pane)) return { c, n };
      if (m !== 19) return m >= 8 && m <= 11 ? { c, n, inside: true } : pane;
      pane = pane || { c: [...c], n: [...n] };
    }
    const t = c.map((v, i) => (v + (s[i] > 0 ? 1 : 0) - o[i]) / d[i]), a = t[0] <= t[1] && t[0] <= t[2] ? 0 : t[1] <= t[2] ? 1 : 2;
    c[a] += s[a]; n.fill(0); n[a] = -s[a];
    if (c[a] < lo[a] || c[a] >= hi[a]) return pane || { c, n };        // the floor or a glass wall
  }
  return null;
}
const inBox = p => p.map((v, i) => Math.round(Math.min([126, 62, 126][i], Math.max(1, v))));

const SOAKS = new Set([0, 8, 9, 10, 11, 13, 14, 15, 16, 21]);          // gases and liquids make room for a block
const placed = [];                                                     // blocks set down so far, so that the next ones can line up with them
function fitsAt({ dims: [w, h, d], mask }, [X, Y, Z]) {
  if (X < 1 || Y < 1 || Z < 1 || X + w > 127 || Y + h > 63 || Z + d > 127) return false;
  for (let y = 0, i = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++, i++)
    if (mask[i] && !SOAKS.has(vox[(X + x + (Z + z) * W + (Y + y) * UP) * 2])) return false;
  return true;
}
// Works out where the block goes: flat against the side you point at, lined up with blocks close by.
function fitBlock(line) {
  const h = pick(line);
  if (!h) { brush.at = brush.box = null; return; }
  const b = BLOCKS[state.block], way = b.ways[state.turned % b.ways.length], { dims } = way, max = [127, 63, 127];
  const base = b.middle && placed.findLast(p => p.middle && Math.abs(p.dims[0] - dims[0]) < 5 && h.c.every((c, i) => c >= p.lo[i] && c < p.lo[i] + p.dims[i]));
  if (base && !state.drop) {                                           // round pieces and pillars stack on the one you point at
    const at = [0, 1, 2].map(i => i === 1 ? base.lo[1] + base.dims[1] : base.lo[i] + Math.floor((base.dims[i] - dims[i]) / 2));
    brush.at = at; brush.box = { lo: at, dims, way, fits: fitsAt(way, at) };
    if (brush.box.fits) return;
  }
  const lo = h.c.map((c, i) => {
    const v = h.n[i] > 0 ? c + 1 : h.n[i] < 0 ? c - dims[i] : 1 + 2 * Math.round((c - (dims[i] - 1) / 2 - 1) / 2);
    return Math.min(max[i] - dims[i], Math.max(1, v + (i === 1 ? state.drop : 0)));
  });
  // Along each direction: where it is now, or level with, centred on, or end to end with a block nearby.
  const reach = dims.map((v, i) => i === 1 ? v / 2 : Math.max(4, v / 4)), ways = lo.map((v, i) => [[v, reach[i] + 1]]);
  for (const p of placed) {
    const under = h.c.every((c, i) => c >= p.lo[i] && c < p.lo[i] + p.dims[i]);
    if (!under && !lo.every((v, i) => v < p.lo[i] + p.dims[i] + reach[i] && v + dims[i] + reach[i] > p.lo[i])) continue;
    for (let i = 0; i < 3; i++) {
      if (h.n[i] || (i === 1 && state.drop)) continue;
      const mid = p.lo[i] + Math.floor((p.dims[i] - dims[i]) / 2), near = (v, end) => { const far = Math.abs(v - lo[i]); if (far <= reach[i]) { if (end) ways[i][0][2] ||= v === ways[i][0][0]; ways[i].push([v, far, end, p]); } };
      near(p.lo[i]);
      if (i === 1) continue;
      near(mid); near(p.lo[i] + p.dims[i] - dims[i]);
      near(p.lo[i] - dims[i], true); near(p.lo[i] + p.dims[i], true);
    }
  }
  const spots = [], best = ways.map(w => w.sort((p, q) => p[1] - q[1]).filter((v, i, a) => a.findIndex(o => o[0] === v[0] && !o[2] === !v[2] && o[3] === v[3]) === i).slice(0, 16));
  for (const [x, a, m, p] of best[0]) for (const [y, c] of best[1]) for (const [z, e, n, q] of best[2]) if (!(m && n)) spots.push([[x, y, z], a + c + e - (p && p === q && p.lo[1] === y && (m || n) ? 6 : 0)]);     // in line with the block it touches comes first
  spots.sort((p, q) => p[1] - q[1]);
  const tried = [...new Map(spots.map(([p]) => [p.join(), p])).values()];
  let at = null;                                                      // resting on something uneven, it moves up until it clears it
  for (let up = 0; up <= (h.n[1] > 0 ? 8 : 0) && !at; up++) at = tried.map(p => [p[0], p[1] + up, p[2]]).find(p => fitsAt(way, p));
  brush.at = at || lo; brush.box = { lo: at || lo, dims, way, fits: !!at };
}
let building = false;
const remember = (lo, dims, middle) => { placed.push({ lo, dims, middle }); if (placed.length > 400) placed.shift(); };
function setDown() {
  const { box } = brush;
  if (!box || !box.fits) return;
  sim.postMessage({ block: KIT.piece(state.block, state.turned, box.lo, state.loose) });
  remember(box.lo, box.dims, BLOCKS[state.block].middle);
}

const brush = { at: null, box: null, down: false, erase: false, plane: 0, px: 0, py: 0 };
let turning = false, quickErase = false;
function aim() {
  const line = ray(brush.px, brush.py);
  brush.erase = state.tool === 'erase' || quickErase;
  if (state.tool === 'build' && !quickErase) { fitBlock(line); return; }
  brush.box = null;
  if (jetting()) {                                             // the wand's stream goes where you point
    const h = pick(line, POURS.has(state.mat), true);
    brush.at = h && inBox(h.c.map((v, i) => v + h.n[i]));
    return;
  }
  if (brush.down && !brush.erase) {                            // while pouring, slide along one level
    const t = (brush.plane - line.o[1]) / line.d[1];
    if (t > 0 && t < 900) brush.at = inBox(line.o.map((v, i) => v + line.d[i] * t - (i === 1 ? 0 : .5)));
    brush.at[1] = brush.plane;
    return;
  }
  const h = pick(line, !brush.erase && POURS.has(state.mat));
  if (!h) { brush.at = null; return; }
  if (h.inside && !brush.erase) {                              // pour into the tank, above what is in it
    let y = h.c[1];
    while (y < 62 && vox[(h.c[0] + h.c[2] * W + y * UP) * 2]) y++;
    brush.at = inBox([h.c[0] - h.n[0] * (state.size + 1), y + state[height()], h.c[2] - h.n[2] * (state.size + 1)]);
    return;
  }
  brush.at = inBox(h.c.map((v, i) => brush.erase ? v : v + h.n[i] * (state.size + 1) + (i === 1 ? state[height()] : 0)));
}
// The wizard's wand throws loose things in a stream. Solid things, erasing and building work at the spot you point at.
const SETS = new Set([2, 3, 6, 7, 12, 17, 18, 19]);
const jetting = () => Wizard.on && state.tool === 'pour' && !brush.erase && !SETS.has(state.mat);
let jetOn = false;
function sendJet() {
  const on = brush.down && !!brush.at && jetting();
  if (on) sim.postMessage({ jet: { from: Wizard.tip, to: brush.at.map(v => v + .5), t: state.mat, n: state.size * 2, arc: state.lift } });
  else if (jetOn) sim.postMessage({ jet: null });
  jetOn = on;
}
function sendBrush() {
  if (!sim) return;
  if (Wizard.on) sendJet();
  if (jetting()) { sim.postMessage({ brush: null }); return; }
  if (!brush.down || !brush.at) { sim.postMessage({ brush: null }); return; }
  const [x, y, z] = brush.at;
  sim.postMessage({ brush: { x, y, z, r: state.size, t: state.mat, erase: brush.erase} });
}

const fingers = new Map();
let spread = 0, middle = null;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  canvas.focus({ preventScroll: true });
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  brush.px = e.clientX; brush.py = e.clientY;
  if (fingers.size > 1 || e.button || state.tool === 'turn') {
    brush.down = building = false; turning = e.button === 1 || (e.button === 2 && e.shiftKey) ? 'pan' : 'turn'; spread = 0; middle = null;
    canvas.classList.add('turning');
  } else {
    quickErase = e.shiftKey; brush.down = false; aim();
    if (brush.box) building = true;
    else if (brush.at) { brush.plane = brush.at[1]; brush.down = true; }
  }
  sendBrush(); redraw = true;
});
canvas.addEventListener('pointermove', e => {
  const was = fingers.get(e.pointerId);
  if (was) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  redraw = true;
  if (turning && was) {
    fly = null;
    if (fingers.size > 1) {
      const [a, b] = [...fingers.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (spread) { zoom(spread / gap); turn(mid[0] - middle[0], mid[1] - middle[1]); }
      spread = gap; middle = mid;
    } else if (turning === 'pan') pan(e.clientX - was[0], e.clientY - was[1]);
    else turn(e.clientX - was[0], e.clientY - was[1]);
    return;
  }
  if (turning) return;
  brush.px = e.clientX; brush.py = e.clientY;
  if (!brush.down) quickErase = e.shiftKey;
  aim();
  if (brush.down) sendBrush();
});
const lift = e => {
  if (building && e.type === 'pointerup') { aim(); setDown(); }
  building = false;
  fingers.delete(e.pointerId);
  if (!fingers.size) { turning = false; quickErase = false; canvas.classList.remove('turning'); }
  spread = 0; brush.down = false; sendBrush();
  if (e.pointerType === 'touch') brush.at = brush.box = null;
  redraw = true;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', () => { if (!brush.down) brush.at = brush.box = null; redraw = true; });
canvas.addEventListener('wheel', e => { e.preventDefault(); fly = null; zoom(Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * .0012)); }, { passive: false });
addEventListener('blur', () => { held.clear(); if (brush.down) { brush.down = false; sendBrush(); } });

function turn(dx, dy) { cam.yaw -= dx * .006; cam.pitch = Math.min(1.5, Math.max(Wizard.on ? -.35 : .06, cam.pitch + dy * .006)); redraw = true; }
function zoom(k) { if (Wizard.on) { Wizard.dist = Math.min(150, Math.max(18, Wizard.dist * k)); redraw = true; return; } cam.dist = Math.min(330, Math.max(30, cam.dist * k)); redraw = true; }
function pan(dx, dy) {
  if (Wizard.on) { turn(dx, dy); return; }
  const { r, u } = basis, k = cam.dist / innerHeight * .8;
  ['x', 'y', 'z'].forEach((a, i) => { cam[a] = Math.min([127, 60, 127][i], Math.max(1, cam[a] - (r[i] * dx - u[i] * dy) * k)); });
  redraw = true;
}

// ---- The wizard ----
let wizardAt = '';
function moveWizard(dt) {
  const on = Wizard.on, key = k => on && held.has(k) ? 1 : 0, [sx, sy] = on ? Wizard.stick : [0, 0];
  const side = key('d') - key('a') + sx, forward = key('w') - key('s') + sy;
  Wizard.casting = on && brush.down && !!brush.at || on && building;
  Wizard.beam = !jetting();
  Wizard.aim = brush.at && brush.at.map(v => v + .5);
  Wizard.glow = brush.erase ? [1, .15, .1] : M[state.tool === 'build' ? BLOCKS[state.block].t : state.mat].rgb.map(v => Math.min(1, v * 1.2 + .1));
  if (on && side && !brush.down && !turning) cam.yaw -= side * dt * .0006;      // the view swings round after him
  if (Wizard.update(dt, vox, cam.yaw, forward, side, on && (held.has(' ') || Wizard.jumpHeld))) redraw = true;
  const spot = [Wizard.x, Wizard.y, Wizard.z].map(v => +v.toFixed(1));
  if (spot.join() !== wizardAt) { wizardAt = spot.join(); sim.postMessage({ wizard: spot }); }
  if (!on) return;
  fly = null;
  const was = Wizard.far; look();
  if (Wizard.reach(basis.f.map(v => -v), Wizard.dist, dt) !== was) redraw = true;
  if (brush.down) { aim(); sendBrush(); redraw = true; }
}
function playWizard(on) {
  if (Wizard.on === on) return;
  if (!on) { Object.assign(cam, { x: Wizard.x, y: Math.min(60, Wizard.y + 8), z: Wizard.z, dist: Math.max(80, Wizard.dist), pitch: Math.max(.2, cam.pitch) }); }
  if (brush.down) { brush.down = false; sendBrush(); }
  Wizard.on = on; held.clear(); fly = null; Wizard.stick = [0, 0];
  if (on) { Wizard.yaw = cam.yaw + Math.PI; cam.pitch = Math.min(.5, cam.pitch); if (state.tool === 'turn') state.tool = 'pour'; }
  $('wizard').setAttribute('aria-pressed', on); $('touch').hidden = !on;
  sync();
}
$('wizard').onclick = () => playWizard(!Wizard.on);
document.addEventListener('click', e => { if (Wizard.on && e.detail && !/SUMMARY/.test(e.target.tagName)) canvas.focus({ preventScroll: true }); });   // so Space jumps instead of pressing the button again
{
  const pad = $('pad'), knob = pad.firstElementChild; let finger = null;
  const slide = e => {
    const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, l = Math.max(1, Math.hypot(x, y));
    Wizard.stick = [x / l, y / l]; knob.style.transform = `translate(${x / l * 36}px,${-y / l * 36}px)`;
  };
  const drop = e => { if (e.pointerId === finger) { finger = null; Wizard.stick = [0, 0]; knob.style.transform = ''; } };
  pad.onpointerdown = e => { finger = e.pointerId; try { pad.setPointerCapture(finger); } catch {} slide(e); };
  pad.onpointermove = e => { if (e.pointerId === finger) slide(e); };
  pad.onpointerup = pad.onpointercancel = drop;
  $('jump').onpointerdown = () => { Wizard.jumpHeld = true; };
  $('jump').onpointerup = $('jump').onpointercancel = $('jump').onpointerleave = () => { Wizard.jumpHeld = false; };
}

// ---- Camera moves ----
let fly = null, lastMove = 0;
const held = new Set();
function move(now) {
  const dt = Math.min(50, now - lastMove); lastMove = now;
  if (vox) moveWizard(dt);
  if (held.size) {
    const s = dt * .1, f = basis?.f; fly = null;
    if (held.has('arrowleft')) turn(s * 2.4, 0); if (held.has('arrowright')) turn(-s * 2.4, 0);
    if (held.has('arrowup')) turn(0, s * 2); if (held.has('arrowdown')) turn(0, -s * 2);
    if (f && !Wizard.on) for (const [key, a, b] of [['w', 1, 0], ['s', -1, 0], ['a', 0, -1], ['d', 0, 1]]) if (held.has(key)) {
      const l = Math.hypot(f[0], f[2]) || 1;
      cam.x = Math.min(127, Math.max(1, cam.x + (f[0] / l * a - f[2] / l * b) * s));
      cam.z = Math.min(127, Math.max(1, cam.z + (f[2] / l * a + f[0] / l * b) * s)); redraw = true;
    }
  }
  if (!fly) return;
  const k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 1 - Math.exp(-dt / 160);
  let left = 0;
  for (const key in fly) { const d = fly[key] - cam[key]; cam[key] += d * k; left += Math.abs(d); }
  if (left < .1) fly = null;
  redraw = true;
}

// ---- Panels ----
const cube = m => {
  const mix = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
  const o = m.see && m.see < .3 ? .75 : 1;
  return `<svg viewBox="0 0 30 33" aria-hidden="true" opacity="${o}"><path d="M15 1 29 9 15 17 1 9z" fill="${mix(m.hex, 1.18)}"/><path d="M1 9 15 17V32L1 24z" fill="${mix(m.hex, .92)}"/><path d="M29 9 15 17V32l14-8z" fill="${mix(m.hex, .68)}"/></svg>`;
};
const title = s => s[0].toUpperCase() + s.slice(1);
$('mats').innerHTML = BAR.map((id, i) => `<button id="m${id}" data-m="${id}"${i < 9 ? ` title="Key ${i + 1}"` : ''}>${cube(M[id])}${title(M[id].name)}</button>`).join('');
$('mats').onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.m); };
// A small drawing of a block, seen from above one corner.
function drawIcon(el, { t, ways: [{ dims: [w, h, d], mask }] }) {
  const g = el.getContext('2d'), s = Math.min(56 / ((w + d) * .87), 62 / (h + (w + d) * .5)), hex = M[t].hex;
  const on = (x, y, z) => x < w && y < h && z < d && mask[x + w * (z + d * y)];
  const P = (x, y, z) => [30 + (x - z - (w - d) / 2) * .87 * s, 33 + ((x + z - (w + d) / 2) * .5 + h / 2 - y) * s];
  const face = (k, ...v) => {
    g.fillStyle = g.strokeStyle = '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
    g.beginPath(); v.forEach(p => g.lineTo(...P(...p))); g.closePath(); g.fill(); g.stroke();
  };
  g.lineWidth = .6;
  for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (on(x, y, z)) {
    const X = x + 1, Y = y + 1, Z = z + 1;
    if (!on(x, Y, z)) face(1.22, [x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]);
    if (!on(x, y, Z)) face(.95, [x, Y, Z], [X, Y, Z], [X, y, Z], [x, y, Z]);
    if (!on(X, y, z)) face(.66, [X, Y, z], [X, Y, Z], [X, y, Z], [X, y, z]);
  }
}
$('kit').innerHTML = BLOCKS.map((b, i) => `<button id="b${i}" data-b="${i}"${i < 9 ? ` title="Key ${i + 1}"` : ''}><canvas width="60" height="66" aria-hidden="true"></canvas>${b.name}</button>`).join('');
BLOCKS.forEach((b, i) => drawIcon($('b' + i).firstChild, b));
$('kit').onclick = e => { const b = e.target.closest('button'); if (b) build(+b.dataset.b); };
function build(i) { if (state.block !== i) state.turned = 0; state.block = i; state.tool = 'build'; sync(); $('b' + i).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
$('rotate').onclick = () => { state.turned++; redraw = true; if (brush.at) aim(); };
$('loose').onclick = () => { state.loose = !state.loose; sync(); };
function choose(m) { state.mat = m; if (state.tool !== 'pour') state.tool = 'pour'; sync(); $('m' + m).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function sync() {
  for (const id of BAR) $('m' + id).setAttribute('aria-pressed', id === state.mat);
  const build = state.tool === 'build';
  $('mats').hidden = $('sizeBox').hidden = build; $('kit').hidden = $('kitRow').hidden = !build;
  BLOCKS.forEach((_, i) => $('b' + i).setAttribute('aria-pressed', i === state.block));
  $('loose').setAttribute('aria-pressed', !state.loose);
  for (const t of ['pour', 'build', 'erase', 'turn']) $('t-' + t).setAttribute('aria-pressed', t === state.tool);
  $('size').value = $('sizeOut').value = state.size;
  $('lift').value = $('liftOut').value = state[height()];
  redraw = true;
}
for (const t of ['pour', 'build', 'erase', 'turn']) $('t-' + t).onclick = () => { state.tool = t; sync(); };
$('size').oninput = e => { state.size = +e.target.value; sync(); };
$('lift').oninput = e => { state[height()] = +e.target.value; sync(); };
const toggle = (id, on) => { $(id).setAttribute('aria-pressed', on); redraw = true; return on; };
const acts = {
  pause: () => { paused = toggle('pause', !paused); $('pause').textContent = paused ? 'Play' : 'Pause'; sim.postMessage({ paused }); showStats(); },
  once: () => { if (!paused) acts.pause(); sim.postMessage({ once: true }); },
  slow: () => { slow = toggle('slow', !slow); sim.postMessage({ speed: slow ? .2 : 1 }); },
  slice: () => { slice = toggle('slice', !slice); $('cutBox').hidden = !slice; },
  names: () => { names = toggle('names', !names); },
  blocks: () => { blocks = toggle('blocks', !blocks); },
  castle: () => {
    const pieces = CASTLE_MAP.pieces(); Wizard.place(...CASTLE_MAP.START); cam.yaw = 0; cam.pitch = .3; playWizard(true);      // outside the gate, facing it
    placed.length = 0; emptied = true; redraw = true;
    for (const p of pieces) if (p.block >= 0) remember([p.x, p.y, p.z], [p.w, p.h, p.d], BLOCKS[p.block].middle);
    sim.postMessage({ map: 'empty', pieces });
  },
  reset: () => { Wizard.place(); placed.length = 0; emptied = false; sim.postMessage({ map: 'stations' }); redraw = true; },
  empty: () => { Wizard.place(); placed.length = 0; emptied = true; sim.postMessage({ map: 'empty' }); redraw = true; }
};
for (const id in acts) $(id).onclick = acts[id];
$('cut').oninput = e => { cut = +e.target.value; redraw = true; };

const TRIES = [
  // Newest first: put new things to try at the top.
  ['Walk round a castle', 'A map with a moat, trees and a castle. Go over the bridge, up the stairs, along the walls and onto the roof of the keep.', 'walk'],
  ['Play the wizard', 'W A S D to run, Space to jump, hold it to float. Hold the mouse button and his wand pours where you point.', 'wizard'],
  ['Storm a castle', 'The same castle map, seen from above. Set TNT against it, or pour lava inside.', 'castle', { x: 64, y: 10, z: 66, yaw: .5, pitch: .55, dist: 215 }],
  ['Build a castle', 'Press Empty first for room. Blocks line up with the ones next to them, and F turns them.', 'wall', { x: 57, y: 6, z: 78, yaw: -.1, pitch: .65, dist: 125 }],
  ['Build a house', 'Click to set down blocks, F turns them. With Glue off they only rest on each other. Empty gives you more room.', 'build', { x: 57, y: 6, z: 82, yaw: -.1, pitch: .7, dist: 95 }],
  ['Make a sandcastle', 'Pour wet sand. It stands steep and holds its shape. Water also turns dry sand wet.', 22, { x: 57, y: 6, z: 82, yaw: -.1, pitch: .7, dist: 95 }],
  ['Make mud', 'Pour a heap of dirt here, then pour water on it. Lava or fire dries mud back into dirt.', 20, { x: 58, y: 8, z: 36, yaw: .3, pitch: .5, dist: 95 }],
  ['Pull the lava plug', 'Hold Erase on the plug. Lava runs into the pool and turns to stone and steam.', 'erase', { x: 98, y: 18, z: 62, yaw: -.75, pitch: .6, dist: 120 }],
  ['Topple the tower', 'Erase through one side near the bottom. It leans over the gap and falls.', 'erase', { x: 52, y: 16, z: 63, yaw: -1.25, pitch: .3, dist: 105 }],
  ['Cut the hopper\'s legs', 'Erase the two on one side and it tips over. Erase all four and it smashes on the floor.', 'erase', { x: 26, y: 20, z: 24, yaw: .7, pitch: .2, dist: 120 }],
  ['Fill the joined tanks', 'Pour water into any one. It rises to the same height in all three.', 8, { x: 61, y: 23, z: 13, yaw: 3.45, pitch: .4, dist: 95 }],
  ['Blow up the tower', 'Hold Fire on the TNT in its doorway. It goes off after a second.', 13, { x: 55, y: 14, z: 63, yaw: .12, pitch: .22, dist: 115 }],
  ['Blast a wall', 'Put TNT against the pool or the hopper, then touch it with Fire.', 17, { x: 98, y: 10, z: 24, yaw: -.6, pitch: .5, dist: 125 }],
  ['Drop a stone chunk', 'Draw a shape in the air. It falls when you let go, and from high up it breaks. Height sets how high.', 2, { x: 58, y: 12, z: 36, yaw: .3, pitch: .55, dist: 120 }, 20],
  ['Float some wood', 'Wood and ice float in the pool, stone sinks.', 3, { x: 98, y: 8, z: 24, yaw: 0, pitch: .55, dist: 105 }, 8],
  ['Watch the hopper drain', 'Sand builds a nearly round cone.', null, { x: 26, y: 16, z: 26, yaw: .7, pitch: .35, dist: 110 }],
  ['Light the fuse', 'The fire runs along the gunpowder to a heap by the hut, which blows the wall in.', 13, { x: 48, y: 8, z: 100, yaw: .25, pitch: .5, dist: 115 }],
  ['Put the hut out', 'Pour water on the flames.', 8, { x: 24, y: 14, z: 100, yaw: .5, pitch: .6, dist: 110 }],
  ['Pour oil, then sand, in the pool', 'Oil floats and sand sinks. Slice helps you see.', 9, { x: 98, y: 8, z: 24, yaw: 0, pitch: .55, dist: 105 }],
  ['Water the roof plants', 'They grow into the water.', 8, { x: 30, y: 24, z: 100, yaw: 1.1, pitch: .6, dist: 90 }],
  ['Pour acid on stone', 'It eats into the pool rim until it is used up.', 11, { x: 98, y: 12, z: 46, yaw: 0, pitch: .7, dist: 80 }],
  ['Put ice in the lava', 'It melts, and the meltwater hardens lava into stone, which sinks.', 6, { x: 98, y: 26, z: 102, yaw: 0, pitch: .8, dist: 90 }]
];
$('tries').innerHTML = TRIES.map(([a, b], i) => `<button id="try${i}" data-i="${i}">${a}<small>${b}</small></button>`).join('');
$('tries').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const [, , pickWhat, view, rise] = TRIES[b.dataset.i];
  if (innerWidth <= 860) $('tryBox').open = false;
  if (pickWhat === 'wizard') { playWizard(true); return; }
  if (pickWhat === 'walk') { acts.castle(); return; }
  if (pickWhat === 'castle') { acts.castle(); choose(17); }
  playWizard(false);
  const turns = Math.round((cam.yaw - view.yaw) / (2 * Math.PI)) * 2 * Math.PI;
  fly = { ...view, yaw: view.yaw + turns };
  if (pickWhat === 'wall') build(4);
  else if (pickWhat === 'build') build(state.block);
  else if (pickWhat === 'erase') { state.tool = 'erase'; state.size = Math.max(state.size, 4); sync(); } else if (pickWhat && pickWhat !== 'castle') { if (rise) state.rise = rise; choose(pickWhat); }
};
$('counts2').innerHTML = [['Left drag', 'pour'], ['Shift + left drag', 'erase'], ['Right drag', 'turn'], ['Wheel', 'zoom'], ['W A S D', 'move the view'],
  ['V', 'play the wizard, or stop'], ['As the wizard', 'W A S D runs, Space jumps and floats, arrows turn the view'],
  ['1 to 9', 'pick a material or block'], ['B', 'build with blocks'], ['F', 'turn a block'], ['[ and ]', 'brush size'], ['Q and E', 'pour height'], ['P, then .', 'pause, then step'], ['X', 'slice'], ['R', 'reset'],
  ['On a touch screen', 'two fingers turn and zoom']].map(([a, b]) => `<dt style="color:var(--sun)">${a}</dt><dd style="margin:0 0 4px">${b}</dd>`).join('');
$('tryBox').open = innerWidth > 1000 && innerHeight > 700;

function showStats() {
  if (!stats) return;
  shownStats = performance.now();
  const total = stats.count.slice(2).reduce((a, b) => a + b, 0);
  $('read').innerHTML = paused ? `<b>Paused</b> at tick ${stats.tick}` : `<span><b>${Math.round(stats.rate)}</b> ticks a second, <b>${stats.cost.toFixed(1)}</b> ms each</span> <span><b>${Math.round(sharp.fps)}</b> frames a second, <b>${Math.round(sharp.scale * 100)}%</b> sharp</span> <span>${total.toLocaleString('en')} cubes</span> <span>${stats.blocks} of 256 blocks active</span>` + (Wizard.trouble ? `<span>Wizard ${Wizard.trouble.replace(/[&<>]/g, ' ')}</span>` : '');
  if ($('countBox').open) $('counts').innerHTML = BAR.filter(i => stats.count[i] || (i === 17 && stats.count[18])).map(i => `<dt>${title(M[i].name)}</dt><dd>${(stats.count[i] + (i === 17 ? stats.count[18] : 0)).toLocaleString('en')}</dd>`).join('');
}
$('countBox').ontoggle = showStats;

// ---- Keys ----
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), onControl = /INPUT|BUTTON|SUMMARY/.test(e.target.tagName);
  if (onControl && (k === ' ' || k === 'enter' || k.startsWith('arrow'))) return;
  if (/^(arrow.*|[wasd])$/.test(k)) { held.add(k); e.preventDefault(); return; }
  if (k === 'v') { if (!e.repeat) playWizard(!Wizard.on); return; }
  if (k === ' ' && Wizard.on) { held.add(k); e.preventDefault(); return; }
  const n = +k;
  if (state.tool === 'build' && n >= 1 && n <= 9) build(n - 1);
  else if (state.tool === 'build' && k === 'f') $('rotate').click();
  else if (k === 'b') { state.tool = state.tool === 'build' ? 'pour' : 'build'; sync(); }
  else if (n >= 1 && n <= 9) choose(BAR[n - 1]);
  else if (k === '[' || k === ']') { state.size = Math.min(8, Math.max(1, state.size + (k === ']' ? 1 : -1))); sync(); }
  else if (k === 'q' || k === 'e') { state[height()] = Math.min(40, Math.max(0, state[height()] + (k === 'e' ? 2 : -2))); sync(); }
  else if (k === ' ') { e.preventDefault(); if (!e.repeat) acts.pause(); }
  else if (k === 'p') { if (!e.repeat) acts.pause(); }
  else if (k === '.') acts.once();
  else if (k === 'x') acts.slice();
  else if (k === 'r') acts.reset();
  else return;
  if (brush.at) aim();
});
addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
addEventListener('resize', centre);
new ResizeObserver(centre).observe($('bottom'));

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ ...state, cam, wizard: Wizard.on }));
const start = d => { if (d?.cam) { Object.assign(cam, d.cam); for (const k of ['mat', 'size', 'lift', 'rise', 'tool']) if (k in d) state[k] = d[k]; if (d.wizard) playWizard(true); } sync(); };
hot?.ready ? hot.ready(start) : start(hot?.data);
requestAnimationFrame(draw);
}
