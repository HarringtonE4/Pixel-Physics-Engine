// Draws the picture. First the map: one ray per screen pixel walks through the cubes, and leaves behind how far it got.
// Then the characters, sparks and beams: small boxes drawn the ordinary way, hidden wherever the map is nearer.
const Render = (() => {
const W = MAPW, H = MAPH, D = MAPD, CW = W >> 4, CD = D >> 4, QX = Math.max(1, W >> 7), QZ = Math.max(1, D >> 7), NEAR = .5, FAR = 1500, ZA = (FAR + NEAR) / (FAR - NEAR), ZB = 2 * FAR * NEAR / (FAR - NEAR);
const SUNFAR = 160, SUNDOTS = 1024, SUNWIDE = 64;                 // the characters' shadows: how deep, how fine, and half how wide in cubes
const MOST_BLOBS = 24, MOST_LAMPS = 6, MOST_PARTS = 12;

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
// Sky, haze and light are shared by both programs, so a character always matches the ground it stands on.
// What can be switched on and off in Settings, one by one (the list with names is in looks.js). The shaders see them as bits of `looks`, each under its name in capitals.
const LOOKS = ['tint', 'dark', 'faint', 'casts', 'worn', 'bumps', 'marks', 'clouds', 'wind', 'through', 'ripple', 'echoes', 'beams', 'mist', 'blur'];
const look = Object.fromEntries(LOOKS.map(k => [k, true]));
const bits = () => LOOKS.reduce((v, k, i) => v | (look[k] ? 1 << i : 0), 0);
const SHARED = `
uniform int looks;
${LOOKS.map((k, i) => `#define ${k.toUpperCase()} ((looks&${1 << i})!=0)`).join('\n')}
const vec3 SUN=normalize(vec3(.42,.7,.58));
// The characters as the sun sees them: how far from it the nearest one is, over a square of the map (see sunny()). sunMapAt: its middle, and half its width.
uniform highp sampler2D sunMap;uniform vec4 sunMapAt;
const vec3 SUNR=normalize(vec3(SUN.z,0.,-SUN.x)),SUNU=cross(SUN,SUNR);
// 0 where a character stands between here and the sun. known: whether this place is on that square.
float figures(vec3 p,out bool known){
  vec3 d=p-sunMapAt.xyz;vec2 q=vec2(dot(d,SUNR),dot(d,SUNU))/max(sunMapAt.w,1.);known=CASTS&&sunMapAt.w>0.&&max(abs(q.x),abs(q.y))<.98;
  return known&&textureLod(sunMap,q*.5+.5,0.).r<.5-(dot(d,SUN)+.35)/${(2 * SUNFAR).toFixed(1)}?0.:1.;
}
uniform vec4 lamp[${MOST_LAMPS}];uniform vec3 lampCol[${MOST_LAMPS}];uniform int lamps;
// space: 0 under the forest's sky. 1 aboard a ship in low orbit: stars above, the planet turning below, no haze.
// The part over 1 is how hard the air glows as the ship starts to skim it. ptime: seconds, for the planet to turn by.
// space -1: the desert of level three. A white sun over dunes, and under the roof of the buried base (below the height called under)
// hardly any light from the sky at all: what is seen there is lit by lanterns, glowing cubes and the sun through holes in the roof.
// space -2: the ice asteroid of level four. No air: a black sky full of stars and tumbling rocks, a small hard sun. Bedrock from the
// height called under upward is glacier ice, and below it dark rock, where the mine is and little light reaches.
uniform float space,ptime,under;
// rooms: the light in the air has been worked out (light.js). air: red, green, blue, and how much open sky each place sees, for the
// box of the map from airAt, airBy wide. film: the picture is finished afterwards (see FINISH), so colours leave here as plain light.
uniform bool rooms,film;uniform highp sampler3D air;uniform vec3 airAt,airBy;
float inAir(vec3 p){vec3 q=(p-airAt)/airBy,e=min(q,1.-q);return clamp(min(e.x,e.z)*10.,0.,1.);}          // fades out toward the edge of that box
vec4 airHere(vec3 p){vec4 v=texture(air,((p-airAt)/airBy).xzy);return vec4(v.rgb*v.rgb*4.,v.a);}
float lightY=1e3;                                              // how high the thing being lit is: set before skyLight is asked
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vnoise(p)*.5+vnoise(p*2.1+7.)*.27+vnoise(p*4.3+19.)*.15+vnoise(p*8.9+3.)*.08;}
vec3 spaceSky(vec3 rd){
  float jump=clamp(space-2.,0.,1.),burn=space<2.?max(space-1.,0.):0.,limb=-.13+.07*min(burn,1.);          // limb: how far under level the planet's edge lies
  vec3 col=vec3(.004,.006,.012);
  // Stars: one small square in a few of the cells the sky is cut into, as everything here is made of squares.
  vec3 g=rd*170.,c=floor(g);float h=h31(c);
  if(h>.9955){vec3 f=abs(fract(g)-.5);col+=vec3(.75,.85,1.)*step(max(f.x,max(f.y,f.z)),.22)*(.35+.65*fract(h*917.));}
  float s=max(dot(rd,SUN),0.);col+=vec3(1.,.93,.8)*(smoothstep(.9992,.9996,s)*6.+pow(s,900.)*1.5+pow(s,40.)*.12);
  if(rd.y<limb){
    // The ground, as far below as the ship is high: seas, land, cloud, all sliding west as the ship flies east.
    float d=limb-rd.y,t=.35/(d+.02);vec2 u=rd.xz*t+vec2(ptime*.012,0.);
    float land=fbm(u*.9),cloud=fbm(u*1.7+vec2(ptime*.004,5.)),lat=fbm(u*.25+31.);
    vec3 sea=mix(vec3(.02,.09,.22),vec3(.04,.2,.34),land*1.6),ground=mix(vec3(.10,.26,.10),vec3(.34,.30,.18),smoothstep(.45,.75,lat));
    vec3 p=mix(sea,ground,smoothstep(.5,.56,land));
    p=mix(p,vec3(.92,.95,1.),smoothstep(.52,.78,cloud)*.85);
    p*=.55+.6*smoothstep(-.6,.5,SUN.x*rd.x+SUN.z*rd.z+.4);      // day, a little dimmer toward the far side
    float rim=exp(-d*9.);
    col=mix(p,vec3(.35,.62,1.),rim*.8)+vec3(.25,.5,1.)*rim*.35;
    col=mix(col,vec3(1.,.42,.12),min(burn,1.)*.35*smoothstep(.6,0.,d));
  }else{
    float air=exp(-(rd.y-limb)*26.);col+=vec3(.2,.45,1.)*air*.55;   // the thin blue line of the air
    col+=vec3(1.,.4,.1)*burn*exp(-(rd.y-limb)*5.)*.8;
  }
  if(jump>0.){
    // The jump: everything streams out of the point the bow is aimed at (east), in dashes, and at the end the sky goes white.
    float a=atan(rd.z,rd.y),r=length(rd.yz)+.02,h=h21(vec2(floor(a*38.),3.));
    float run=fract(log(r)*1.3-ptime*(1.5+h*2.)+h*7.);
    float line=step(.5,h)*smoothstep(.5,.1,abs(fract(a*38.)-.5))*smoothstep(0.,.25,run)*smoothstep(1.,.6,run);
    vec3 tunnel=vec3(.02,.04,.10)+vec3(.55,.75,1.)*line*(.5+r)+vec3(.6,.8,1.)*exp(-r*6.)*.9;
    col=mix(col,tunnel,smoothstep(0.,.5,jump))+vec3(.8,.9,1.)*smoothstep(.8,1.,jump);
  }
  return col;
}
vec3 fogOf(vec3 rd);
bool ship(){return space>.5;}
bool desert(){return space<-.5&&space>-1.5;}
bool frost(){return space<-1.5;}
float fogk(){return space>.5?.0009:desert()?(eye.y<under?.0016:.0021):frost()?.0011:.0028;}
vec3 frostSky(vec3 rd){
  vec3 col=vec3(.004,.006,.012);
  vec3 g=rd*170.,c=floor(g);float h=h31(c);
  if(h>.9945){vec3 f=abs(fract(g)-.5);col+=vec3(.75,.85,1.)*step(max(f.x,max(f.y,f.z)),.22)*(.35+.65*fract(h*917.));}
  col+=vec3(.035,.045,.07)*exp(-abs(dot(rd,normalize(vec3(.3,.8,-.52))))*5.);            // the dust of the field, in a band across the sky
  // The field: rocks near and far, each a square as the stars are, drifting slowly.
  for(int k=0;k<2;k++){
    float sc=k==0?9.:23.;vec3 q=rd*sc+vec3(ptime*(k==0?.004:.007),0.,ptime*.003)+float(k)*31.7,qc=floor(q);float r=h31(qc+3.1);
    if(r>.86){vec3 f=abs(fract(q)-.5);float size=.10+.26*fract(r*57.);if(max(f.x,max(f.y,f.z))<size){float lit=.25+.75*max(0.,dot(normalize(fract(q)-.5+rd*.4),SUN));col=mix(vec3(.16,.15,.15),vec3(.55,.6,.68),fract(r*91.))*(.25+.75*lit)*(k==0?1.:.7);}}
  }
  float s=max(dot(rd,SUN),0.);col+=vec3(1.,.96,.9)*(smoothstep(.9994,.9997,s)*7.+pow(s,1200.)*1.5+pow(s,60.)*.08);
  return col;
}
// Clouds as square as everything else, drifting slowly. much: how much of the sky they cover. thick: how solid they look.
void clouds(inout vec3 col,vec3 rd,float much,float thick,vec3 light,vec3 dark){
  if(!CLOUDS||rd.y<.015)return;
  vec2 u=rd.xz*(1.25/(rd.y+.07))*3.+vec2(ptime*.045,ptime*.018),c=floor(u*2.)*.5+.25;
  float d=vnoise(c*.34)*.62+vnoise(c*.9+11.)*.38;if(d<much)return;
  vec2 e=c+normalize(SUN.xz)*.75;float d2=vnoise(e*.34)*.62+vnoise(e*.9+11.)*.38;      // the cloud a step nearer to the sun: none there, so this side is lit
  float a=thick*smoothstep(.015,.16,rd.y)*(.55+.45*smoothstep(much,much+.10,d));
  col=mix(col,mix(light,dark,smoothstep(-.02,.12,d2-much)*.75+.2*smoothstep(much,much+.25,d)),a);
}
vec3 desertSky(vec3 rd){
  float h=rd.y;
  vec3 col=mix(vec3(.99,.86,.64),vec3(.42,.62,.84),smoothstep(-.02,.45,h));
  col=mix(col,vec3(.20,.38,.66),smoothstep(.4,1.,h)*.6);
  float s=max(dot(rd,SUN),0.);col+=vec3(1.,.9,.7)*(pow(s,90.)*1.4+pow(s,9.)*.35);
  clouds(col,rd,.60,.34,vec3(1.,.96,.88),vec3(.90,.84,.78));
  float a=atan(rd.z,rd.x);
  float r1=.035+.02*sin(a*2.+.6)+.012*sin(a*5.3+2.)+.006*sin(a*13.);                // far dunes
  col=mix(col,vec3(.86,.70,.47),smoothstep(r1+.006,r1-.004,h)*.9);
  if(h<0.)col=mix(col,vec3(.80,.63,.38),smoothstep(0.,-.1,h));
  return col;
}
vec3 sky(vec3 rd){
  if(space>.5)return spaceSky(rd);
  if(desert())return desertSky(rd);
  if(frost())return frostSky(rd);
  float h=rd.y;
  vec3 col=mix(vec3(.96,.74,.55),vec3(.27,.45,.63),smoothstep(-.05,.5,h));
  col=mix(col,vec3(.09,.19,.37),smoothstep(.35,1.,h)*.7);
  float s=max(dot(rd,SUN),0.);col+=vec3(1.,.72,.42)*(pow(s,60.)*.7+pow(s,7.)*.2);
  clouds(col,rd,.55,.82,vec3(1.02,.90,.78),vec3(.56,.55,.62));
  float a=atan(rd.z,rd.x);
  float r1=.07+.04*sin(a*3.+1.)+.022*sin(a*7.3)+.012*sin(a*17.);
  float r2=.03+.03*sin(a*5.+2.)+.016*sin(a*11.7+1.)+.008*sin(a*29.)+.004*sin(a*71.);
  col=mix(col,vec3(.45,.48,.55),smoothstep(r1+.004,r1-.004,h)*.8);
  col=mix(col,vec3(.19,.27,.27),smoothstep(r2+.003,r2-.003,h));
  if(h<0.)col=mix(col,vec3(.12,.17,.13),smoothstep(0.,-.12,h));
  return col;
}
// The colour of the haze: the sky's own, but without its hills, dunes or sun disc. Those showed on the cliffs like a reflection.
vec3 fogOf(vec3 rd){if(frost())return eye.y<under?vec3(.012,.014,.02):vec3(.035,.05,.075);if(desert())return eye.y<under?vec3(.035,.028,.02):mix(vec3(.93,.79,.58),mix(vec3(.99,.86,.64),vec3(.42,.62,.84),smoothstep(-.02,.45,rd.y))+vec3(1.,.9,.7)*pow(max(dot(rd,SUN),0.),9.)*.35,.35);return space>.5?vec3(.012,.016,.03)+vec3(.5,.18,.04)*(space<2.?max(space-1.,0.):0.)*.5:mix(vec3(.80,.66,.56),mix(vec3(.96,.74,.55),vec3(.27,.45,.63),smoothstep(-.05,.5,rd.y))+vec3(1.,.72,.42)*pow(max(dot(rd,SUN),0.),7.)*.2,.35);}
vec3 haze(vec3 col,vec3 rd,float far){float k=1.-exp(-far*fogk());return mix(col,fogOf(rd),k);}
// The light that comes from everywhere, and the colour that glowing cubes throw. Aboard the ship both are cooler and the first is dimmer.
vec3 skyLight(vec3 n){if(frost())return mix(vec3(.075,.085,.105)+n.y*vec3(.02,.024,.03),vec3(.30,.36,.47)+n.y*vec3(.10,.12,.15)+n.x*.03,smoothstep(under-6.,under+3.,lightY));if(desert())return mix(vec3(.06,.053,.05)+n.y*vec3(.026,.023,.02),vec3(.50,.47,.45)+n.y*vec3(.14,.12,.09)+n.x*.04,smoothstep(under-1.,under+4.,lightY));return space>.5?vec3(.25,.28,.35)+n.y*vec3(.05,.06,.07)-min(n.y,0.)*vec3(.03,.06,.1)+(space<2.?max(space-1.,0.)*vec3(.16,.05,.0):clamp(space-2.,0.,1.)*vec3(.10,.15,.28)):vec3(.40,.46,.58)+n.y*vec3(.10,.12,.14)+n.x*.04;}
vec3 glowLight(){return space>.5?vec3(2.3,2.4,2.7):vec3(3.4,1.9,.9);}
vec3 sunCol(){return desert()?vec3(1.4,1.22,.95):frost()?vec3(1.3,1.27,1.2):vec3(1.05,.88,.66);}
vec3 lampLight(vec3 p,vec3 n){
  vec3 sum=vec3(0);
  for(int i=0;i<${MOST_LAMPS};i++){if(i>=lamps)break;vec3 d=lamp[i].xyz-p;float l=length(d),k=max(0.,1.-l/lamp[i].w);sum+=lampCol[i]*k*k*(.35+.65*max(dot(n,d/max(l,.01)),0.));}
  return sum;
}
// The light of the sky and of glowing things at a place, from the plain values that reach everywhere. ao: how open the corner is.
void roomLight(vec3 p,vec3 n,float ao,inout vec3 skyl,inout vec3 glow){
  bool below=desert()&&p.y<under;float k=inAir(p);
  vec3 dim=space>.5?vec3(.46):below?vec3(.85):frost()?vec3(.30,.33,.40):vec3(.26,.30,.38);      // what is left where no sky is seen
  if(DARK)dim*=space>.5?.58:below?.7:frost()?.66:.6;                                             // Eric: unlit rooms darker, so that lamps and fire matter
  float far=space>.5?.55:below?.85:1.;                                                            // past the edge, where nobody knows
  vec4 v=airHere(p+n*2.6);
  skyl*=mix(vec3(far),mix(dim,vec3(1.04),v.a)*(.55+.45*ao),k);
  glow=mix(glow,v.rgb*(space>.5?1.5:frost()?1.8:below?3.:2.2)*ao,k);
}
vec3 tone(vec3 col){if(film)return min(col,vec3(30.));col=col/(1.+.18*max(col-.6,0.));return pow(clamp(col,0.,1.),vec3(1./2.2));}
float depthOf(float z){return clamp((${ZA.toFixed(6)}-${ZB.toFixed(6)}/max(z,.001))*.5+.5,0.,1.);}
`;
// Made from one text: plain, and rich (patterns and mirrors). See enrich().
// Keep the walk along the ray short: nothing with a loop of its own belongs inside it. Windows builds this by writing loops out, and with
// the mirrors inside the walk it needed over two minutes, and the page did not open.
// The rich one is made for one kind of place at a time, which leaves the card's compiler less than half the work.
const KINDS = ['forest', 'ship', 'desert', 'frost'], kindOf = () => space > .5 ? 'ship' : space < -1.5 ? 'frost' : space < -.5 ? 'desert' : 'forest';
const only = (text, kind) => text.replace('return space<-.5&&space>-1.5;', `return ${kind === 'desert'};`).replace('return space<-1.5;', `return ${kind === 'frost'};`).replaceAll('space>.5', String(kind === 'ship'));
const worldCode = kind => `#version 300 es
${kind ? '#define RICH' : ''}
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D vox,info;uniform vec3 eye,fwd;uniform mat3 cam;uniform vec2 res;
uniform float focal,time,skip;uniform bool shadows;uniform vec4 pal[40];
uniform vec4 blob[${MOST_BLOBS}];uniform int blobs;
uniform highp sampler3D stains;uniform float stainTime;            // marks of the fight (marks.js): kind, strength, when, and which 128-square
#ifdef RICH
uniform vec4 whoLow[${MOST_BLOBS}],whoHigh[${MOST_BLOBS}],whoGlow[${MOST_BLOBS}];      // each character's colours, for mirrors: legs (and how tall), head, what glows
uniform int surf;                                                // 0 plain cubes, 1 patterns, 2 patterns and mirrors
#endif
out vec4 outC;
${kind ? only(SHARED, kind) : SHARED}
const ivec3 TOP=ivec3(${W - 1},${H - 1},${D - 1});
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
  for(int i=0;i<90;i++){
    if(any(greaterThanEqual(c,TOP))||any(lessThan(c,ivec3(1))))return 1.;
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
// Soot, blood, oil and burns, in ragged quarter cubes. Returns how wet it is.
float stain(inout vec3 base,vec3 p,vec3 n,ivec3 c){
  vec4 v=texelFetch(stains,ivec3(c.x&127,c.z&127,c.y),0)*255.+.5;int kind=int(v.r);
  if(kind==0||int(v.a)!=((c.x>>7)|((c.z>>7)<<4)))return 0.;
  float k=v.g/255.*(1.-smoothstep(60.,88.,mod(stainTime-floor(v.b)+256.,256.))),h=h31(floor((p-n*.01)*4.)+53.),on=smoothstep(-.10,.10,k*1.2-.1-h);
  if(kind==1||kind==4)base=mix(base,base*.13+vec3(.006,.005,.005),on*(.70+.25*k));
  else base=mix(base,kind==2?vec3(.17,.008,.035)*(.6+.8*h):vec3(.012,.013,.02),on*.92);
  return kind==2||kind==3?on:0.;
}
// The soft shadow under each character.
float blobShade(vec3 p){
  float k=1.;
  for(int i=0;i<${MOST_BLOBS};i++){if(i>=blobs)break;vec3 d=p-blob[i].xyz;if(d.y>.5||d.y<-14.)continue;float r=blob[i].w*(1.+.05*-d.y);k*=1.-.55*smoothstep(r,r*.45,length(d.xz+SUN.xz*d.y*.5))*smoothstep(-14.,-4.,d.y);}
  return k;
}
vec2 tilt=vec2(0);                                             // how the surface leans, along the face: surface() sets it, for seams, rivets and cracks
float inSun=0.;                                                  // what light() found: how much sun falls here
vec3 light(vec3 base,vec3 p,vec3 n,ivec3 c){
  float sun=max(dot(n,SUN),0.);vec3 face=n;
#ifdef RICH
  if(BUMPS&&tilt!=vec2(0)){vec3 a=abs(n);n=normalize(n+(a.x>.5?vec3(0,tilt.y,tilt.x):a.y>.5?vec3(tilt.x,0,tilt.y):vec3(tilt,0))*.8);if(sun>0.)sun=max(dot(n,SUN),0.);base*=1.+.95*(dot(n,normalize(vec3(.3,1.,.4)))-dot(face,normalize(vec3(.3,1.,.4))));}
#endif
  if(sun>0.&&shadows)sun*=sunlight(p+face*.02);
  // A character's own shape for a shadow. The soft spot underfoot stays too: full where no sun falls, faint where the sharp one shows.
  bool known=false;float soft=1.;if(shadows){float f=figures(p,known);if(known&&sun>0.)soft=.35;sun*=f;}
  inSun=sun;
  float g=texture(info,(p+n*4.).xzy/vec3(${W},${D},${H})).g;
  lightY=p.y;
  vec3 skyl=skyLight(n),glow=g*g*glowLight();float ao=corners(c,face,p);
  if(rooms){roomLight(p,n,ao,skyl,glow);sun*=1.15;}
  return base*((skyl*ao+sun*sunCol())*mix(1.,blobShade(p),soft)+glow+lampLight(p,n));
}
#ifdef RICH
// What a mirror shows: a short look along the mirrored ray, lit simply. False: nothing near, so it shows the sky.
bool mirror(vec3 p,vec3 rd,out vec3 col,out float t){
  col=vec3(0);t=60.;
  rd+=vec3(lessThan(abs(rd),vec3(1e-4)))*2e-4;
  vec3 inv=1./rd,s=step(0.,rd),n=-rd;ivec3 c=ivec3(floor(p));float shade=0.;int m=0;t=0.;
  for(int i=0;i<48;i++){
    if(any(greaterThanEqual(c,TOP))||any(lessThan(c,ivec3(1))))break;
    bool jump=texelFetch(info,(c>>3).xzy,0).r<.5;
    if(!jump){
      vec4 v=texelFetch(vox,c.xzy,0);int k=int(v.r*255.+.5);
      if(k!=0&&(pal[k].a==0.||k==13||k==33)){m=k;shade=v.g;break;}
    }
    t=advance(c,p,rd,inv,s,jump,n);
  }
  vec3 h=p+rd*t;
  if(m==0)return false;
  vec3 b=pal[m].rgb*(.8+.4*shade);
  if(m==1&&frost()&&h.y>=under)b=vec3(.6,.78,.93);
  if(m==10||m==13||m==16||m==26||m==33){col=(m==26&&desert()?vec3(1.,.66,.26):b)*1.6;return true;}
  lightY=h.y;vec3 sl=skyLight(n),glow=vec3(0);float sun=max(dot(n,SUN),0.)*.6;
  if(rooms){roomLight(h,n,1.,sl,glow);sun*=airHere(h+n*2.6).a;}
  col=haze(b*(sl+sun*sunCol()+glow),rd,t);return true;
}
// The characters in a mirror, as soft upright shapes in their own colours. Returns how much of one is there.
// The loop only picks who covers this spot most: whatever is written in a loop is written out many times by Windows' compiler.
float echo(vec3 p,vec3 rd,float most,out vec3 col){
  float all=0.,f=1./max(dot(rd.xz,rd.xz),1e-4);int who=0;
  for(int i=0;i<12;i++){
    vec4 b=blob[i];vec2 d=b.xz-p.xz;float t=dot(d,rd.xz)*f,k=(1.-length(d-rd.xz*t)/max(b.w*.85,.01))*step(0.,t)*step(t,most+1.)*step(abs(p.y+rd.y*t-b.y-whoLow[i].w*.5+1.),whoLow[i].w*.6);
    if(k>all){all=k;who=i;}
  }
  col=vec3(0);if(all<=0.)return 0.;
  vec4 b=blob[who];float t=dot(b.xz-p.xz,rd.xz)*f,y=(p.y+rd.y*t-b.y+1.)/whoLow[who].w;
  col=mix(whoLow[who].rgb,whoHigh[who].rgb,smoothstep(.25,.7,y));
  float a=smoothstep(0.,.65,all)*smoothstep(-.08,.06,y)*smoothstep(1.12,.86,y);vec4 g=whoGlow[who];
  vec3 at=p+rd*t,gl=vec3(0);lightY=at.y;vec3 sl=skyLight(-rd);if(rooms){vec4 v=airHere(at-rd*3.);gl=v.rgb;sl*=.35+.65*v.a;}
  col=col*(sl*1.5+gl*1.6+.08)+g.rgb*g.w*smoothstep(.55,.8,y)*smoothstep(.4,1.,all);return a;
}
// Mist along the ground, in drifting patches, never higher than a marshal's knee: how much of it lies before this spot, and its colour.
vec4 mist(vec3 p,vec3 n,vec3 rd,ivec3 c,float t){
  float up=0.;                                                   // how high over the ground this spot is
  if(n.y<.5){ivec3 o=c+ivec3(n);float f=fract(p.y);up=solid(o-ivec3(0,1,0))?f:solid(o-ivec3(0,2,0))?1.+f:9.;}
  const float HIGH=1.7;if(up>=HIGH)return vec4(0);
  float patchy=smoothstep(.34,.78,vnoise(p.xz*.055+vec2(time*.05,-time*.03))*.65+vnoise(p.xz*.21-vec2(time*.11,time*.04))*.35);
  if(patchy<=0.)return vec4(0);
  float len=min((HIGH-up)/max(abs(rd.y),.02),min(t,26.)),much=1.-exp(-len*patchy*(space>.5?.075:desert()?.05:frost()?.11:.085));
  much*=smoothstep(8.,22.,t)*smoothstep(260.,120.,t);           // none right before the camera
  lightY=p.y+1.;vec3 sl=skyLight(vec3(0,1,0)),gl=vec3(0);if(rooms)roomLight(p,vec3(0,1,0),1.,sl,gl);
  return vec4((sl*.95+gl*.55+sunCol()*inSun*.25)*(desert()?vec3(1.,.85,.62):vec3(.86,.93,1.)),much*.5);
}
// The net of light that moving water throws, in quarter cubes.
float net(vec2 q){
  q=(floor(q*4.)+.5)*.25*.62;float t=time*1.1;
  float a=sin(q.x+1.4*sin(q.y*.9+t))+sin(q.y*1.1+1.3*sin(q.x*.8-t*.8)),b=sin(q.x*1.3-q.y*.7+1.2*sin(q.y*1.1-t*.9)+2.)+sin(q.y*1.2+q.x*.5+sin(q.x+t*1.2));
  float l=max(1.-abs(a)*1.5,0.)+max(1.-abs(b)*1.5,0.)*.8;return l*(.35+.65*l);
}
bool wet(vec3 p){ivec3 c=ivec3(floor(p));return mat(c)==8;}
// Where that light falls: on what stands under water, and on the walls and ceilings over it.
vec3 ripple(vec3 p,vec3 n){
  float k=0.;
  if(wet(p+n*.5))k=2.2;
  else if(n.y<.5){
    vec3 o=p+n*1.6+vec3(0,(h31(floor(p*4.-n*.1))-.5)*4.,0);      // ragged, so that it thins out upward
    if(wet(o-vec3(0,2,0)))k=.8;else if(wet(o-vec3(0,4.5,0)))k=.45;else if(wet(o-vec3(0,8,0)))k=.22;else if(n.y<-.5&&wet(o-vec3(0,13,0)))k=.18;
  }
  if(k<=0.)return vec3(0);
  vec3 a=abs(n);vec2 q=a.y>.5?p.xz:a.x>.5?vec2(p.z,p.y*.8):vec2(p.x,p.y*.8);
  vec4 v=rooms?airHere(p+n*2.6):vec4(.2,.2,.2,.5);
  return net(q)*k*(vec3(.55,.9,1.)*.75*v.a+v.rgb*1.6+sunCol()*inSun*.5+vec3(.02,.05,.06));
}
// Each material's own fine pattern, in squares a quarter of a cube wide, fading out where those would be smaller than the picture's dots.
// gloss: how much of a mirror it is, seen straight on. rough: how uneven.
// Cracks in rock and ice, drawn in quarter cubes: each runs one way in a zigzag, and thins out to nothing at its ends.
vec2 lean=vec2(0);                                             // the sides of a crack slope into it
float split(vec2 q,vec2 way){
  float x=q.x*.085+.34*vnoise(vec2(q.y*.28,3.))+.10*vnoise(vec2(q.y*1.1,8.)),id=floor(x),live=smoothstep(.50,.80,vnoise(vec2(id*7.3,q.y*.11+id*3.1)));
  if(live<=0.)return 0.;float s=(x-id-.5)/(.010+.022*live);lean+=sign(s)*smoothstep(3.,1.,abs(s))*way;return 1.-smoothstep(.5,1.,abs(s));
}
float crack(vec2 q){return max(split(q,vec2(-.5,0.)),split(vec2(q.y+q.x*.45,q.x-q.y*.3)+31.,vec2(-.2,-.45)));}
vec3 surface(int m,vec3 base,vec3 p,vec3 n,ivec3 c,float t,out float gloss,out float rough){
  gloss=rough=0.;tilt=lean=vec2(0);vec3 plainBase=base;
  float dots=.125*focal*res.y/max(t,1.),near=smoothstep(1.2,3.2,dots),wide=smoothstep(.25,.9,dots);
  if(wide<=0.)return base;
  vec3 a=abs(n),in1=p-n*.01;
  // A calm wind: gusts run over the land, and where one passes leaves and blades slide to and fro and turn to the light.
  float gust=0.;
  if(WIND&&!frost()&&!desert()&&(m==32||m==7||(m==27&&n.y>.5))){
    gust=smoothstep(.42,.85,vnoise(p.xz*.035-vec2(time*.42,time*.17)));float w=(m==27?.16:.30)*(.25+gust),s=time*1.7+p.x*.21+p.z*.16+p.y*.3;
    in1+=vec3(sin(s)+.35*sin(s*2.3+1.),m==27?0.:.4*sin(s*1.3),.6*cos(s*.9))*w;
  }
  vec2 uv=a.y>.5?in1.xz:a.x>.5?in1.zy:in1.xy,iq=floor(uv*4.);
  vec2 q=(iq+.5)*.25;                                            // where on the face, in quarter cubes
  float far=1.,h=h31(floor(in1*4.)+17.),big=h31(floor(in1*2.)+5.),k=1.,split1=0.;vec3 was=base;
  if(m==3){                                                      // wood: grain up the trunk or along the plank, and here and there a crack
    k=.70+.50*h21(vec2(iq.x*1.7,floor(uv.y*.5+h21(vec2(iq.x,3.))*7.)));if(h21(vec2(iq.x,floor(uv.y*.8)))>.9)k*=.66;
  }else if(m==27){                                               // turf: blades of several greens, now and then a flower, and bare earth where it is cut
    if(n.y>.5){k=.80+.36*h;base=mix(base,base*vec3(1.28,1.14,.62),step(.72,big)*.6);if(h31(floor(in1*4.)+91.)>.9972){base=mix(vec3(1.,.82,.30),vec3(.92,.88,1.),step(.5,big));k=1.;}}
    else{k=.75+.45*h;if(n.y<-.5||fract(p.y)<.35+.5*h21(vec2(iq.x,float(c.y))))base=vec3(.17,.09,.05);}
  }else if(m==32||m==7){k=.68+.56*h;base=mix(base,base*vec3(1.45,1.22,.55),step(.8,big)*.5);}      // leaves
  else if(m==4||m==22){k=.87+.2*h+.08*a.y*sin((p.x*.7+p.z*1.5+sin(p.x*.35)*1.6)*2.2);if(m==22)gloss=.06;}      // sand: ripples, as the wind leaves them
  else if(m==39){k=.95+.07*h;float d=vnoise(vec2(q.x*.13+q.y*.05,q.y*.34));base*=mix(vec3(.80,.88,1.),vec3(1.03),smoothstep(.25,.62,d));was=mix(was,base,wide);base=was;}      // snow: long drifts, blue in the hollows
  else if(m==20||m==31||m==21){k=.74+.46*h;if(big>.9)base=mix(base,vec3(.30,.27,.25),.65);if(m==21)gloss=.08;}      // earth, with pebbles
  else if(m==2||m==5||m==37){k=.84+.28*h;if(big>.86)k*=.82;far=.84+.30*vnoise(q*.3+3.);split1=.5;}      // stone: lighter and darker patches, and cracks
  else if(m==1){
    if(ship())k=.95+.08*h21(vec2(iq.y*3.,float(c.x)));      // the ship's frame. Bedrock never mirrors, on any level (Eric)
    else if(frost()&&p.y>=under){                                 // glacier: pressed in layers, split by deep blue cracks
      k=.94+.10*h;gloss=.10;float l=a.y>.5?vnoise(q*.16):vnoise(vec2(q.x*.05,q.y*.55+vnoise(q*.09)*3.));
      base*=mix(vec3(1),mix(vec3(1),vec3(.50,.74,.95),smoothstep(.52,.72,l)*.7),wide)*(1.+.10*wide);was=base;split1=.35;
    }
    else{k=.86+.24*h;if(big>.88)k*=.85;far=a.y>.5?.9+.2*vnoise(q*.2):(.80+.36*vnoise(vec2(q.x*.06,q.y*.42+vnoise(q*.1)*2.5)));split1=a.y>.5?0.:.45;}      // rock: laid down in bands
  }else if(m==23||m==25||m==30){                                 // metal: brushed in fine lines, with rivets
    k=.91+.15*h21(vec2(iq.y*3.1+float(c.y+c.x)*.7,a.y>.5?float(c.z):2.));
    // Plates of 8 cubes, some cut in two, each its own shade, a dark seam with a lit lip, rivets in the corners, and streaks run down the walls.
    vec2 id=floor(uv/8.),e=uv-id*8.,size=vec2(8);float cut=h21(id*1.7+4.);
    if(cut>.78){size.x=4.;id.x+=.5*step(4.,e.x);e.x=mod(e.x,4.);}else if(cut>.56){size.y=4.;id.y+=.5*step(4.,e.y);e.y=mod(e.y,4.);}
    vec2 o=min(e,size-e);
    float seam=min(o.x,o.y),own=h21(id*2.+float(m));
    far=.86+.26*own;far*=mix(1.,.5,step(seam,.25));if(seam>.25&&(e.y<.5||e.x<.5))far*=1.22;
    vec2 to=vec2(lessThan(e,size*.5))*2.-1.;                                       // toward the near edge is minus
    tilt=-to*vec2(lessThan(o,vec2(.5)))*vec2(.8)*sign(o-.25);                     // the lips of a seam lean into it, its far side leans back
    if(o.x>.5&&o.x<1.&&o.y>.5&&o.y<1.){k*=1.55;tilt=(o-.75)*4.*to*.9;}
    else tilt.y+=(h21(vec2(iq.y*3.1+own*5.,2.))-.5)*.10;                                // brushed
    if(a.y<.5)far*=1.-.26*smoothstep(.55,.8,vnoise(vec2(q.x*1.7,q.y*.16+own*9.)))*smoothstep(0.,2.,e.y);
    else far*=1.-.16*smoothstep(.5,.75,vnoise(q*.45));          // and scuffed where it is walked on
    gloss=m==30?.17:.22;rough=.006+.012*h21(vec2(iq.y,7.));
  }else if(m==24||m==29||m==17){k=.97+.05*h;gloss=.11;}          // plastic
  else if(m==36)k=.86+.22*h21(vec2(iq.x,floor(uv.y*1.5)));       // bone: long fibres
  else if(m==35)k=.72+.46*h21(vec2(iq.x+iq.y,floor(uv.y-uv.x))); // husk: woven
  else if(m==28||m==34){k=.80+.35*big;gloss=.12;}                // wet
  else k=.90+.2*h;
  if(split1>0.)far*=1.-split1*crack(q);                          // cracks, called in one place only: every call is written out again
  if(m==3)tilt.x=(h21(vec2(iq.x*1.7,5.))-.5)*.5;                 // grain
  else if(m==4||m==22)tilt=vec2(.35,.75)*a.y*-.30*cos((p.x*.7+p.z*1.5+sin(p.x*.35)*1.6)*2.2);
  else if(gloss==0.&&m!=39)tilt+=(vec2(h,big)-.5)*.34;           // rock, earth and leaves: every chip its own way
  if(gust>0.){tilt+=vec2(.35,.14)*gust*sin(time*2.6+p.x*.5+p.z*.4);k*=1.+.16*gust*(m==27?1.:.8);}
  tilt=(tilt+lean*1.6)*near;
  base=mix(was,base*k,near)*mix(1.,far,wide);
  if(FAINT)base=mix(plainBase,base,.55);                         // Eric: calmer than the first version
  // An edge worn light, only where the cube beside is empty and this face ends.
  float edge=smoothstep(3.,7.,dots);
  if(edge>0.){
    ivec3 u=a.x>.5?ivec3(0,1,0):ivec3(1,0,0),v=a.z>.5?ivec3(0,1,0):ivec3(0,0,1);vec3 f=p-vec3(c);float x=dot(f,vec3(u)),y=dot(f,vec3(v)),e=0.;const float w=.11;
    if(x<w)e=float(!solid(c-u));else if(x>1.-w)e=float(!solid(c+u));
    if(e==0.){if(y<w)e=float(!solid(c-v));else if(y>1.-w)e=float(!solid(c+v));}
    base*=1.+e*edge*(gloss>.1?.5:m==27||m==32||m==39||m==7?.10:.26);
  }
  return base;
}
#endif
void main(){
  vec2 q=(gl_FragCoord.xy*2.-res)/res.y;
  vec3 ro=eye,rd=normalize(cam*vec3(q,focal));
  rd+=vec3(lessThan(abs(rd),vec3(1e-5)))*2e-5;
  vec3 inv=1./rd,s=step(0.,rd),sum=vec3(0);float clear=1.,far=1e9,veil=1e9;
  vec3 fog=fogOf(rd);float fk=fogk();        // worked out once a ray, not once a wisp of smoke
  vec3 lo=vec3(1),hi=vec3(TOP);int hit=0;float shade=0.;
#ifdef RICH
  vec3 ice=ro,iceN=vec3(0);float iceMuch=0.;                       // the first ice the ray went through
  vec3 look=ro,along=rd,share=vec3(0);bool near=false;               // where a mirror was met, which way it shows, how much of it counts, and whether to look for things in it
#endif
  vec3 a=(lo-ro)*inv,b=(hi-ro)*inv,nr=min(a,b),fr=max(a,b);float t=max(max3(nr),skip),tf=min3(fr);
  if(t<tf){
    vec3 n=vec3(0);if(t>0.){int k=nr.x==t?0:nr.y==t?1:2;n[k]=s[k]>.5?-1.:1.;}
    ivec3 c=ivec3(clamp(floor(ro+rd*t),lo,hi-1.));int before=0;
    for(int i=0;i<460;i++){
      bool jump=texelFetch(info,(c>>3).xzy,0).r<.5;int m=0;vec4 v;vec3 n0=n;
      if(!jump){v=texelFetch(vox,c.xzy,0);m=int(v.r*255.+.5);}
      if(m!=0&&pal[m].a==0.){hit=m;shade=v.g;far=t;break;}                       // a solid cube: coloured below
      float t2=advance(c,ro,rd,inv,s,jump,n);
      if(m!=0){
        float len=min(t2,tf)-t,al=1.-exp(-pal[m].a*len);vec3 col=pal[m].rgb;
        if(m==13)col=mix(vec3(1.,.1,.01),vec3(1.,.68,.12),min(v.g*4.5,1.))*1.35;
        else if(m==11)col*=1.15;
        else col*=.75+.3*n0.y+.25*max(dot(n0,SUN),0.);
        if(before!=m&&(m==8||m==9||m==11||m==6)){           // the surface catches the sky
          vec3 p=ro+rd*t;float f=pow(1.-abs(dot(rd,n0)),3.);
          float w=n0.y>.5?.5+.5*sin(p.x*.55+time*1.3)*sin(p.z*.6-time):.3;
#ifdef RICH
          if(surf>0&&(m==8||m==9)&&clear>.4){                    // water and oil: small waves, and what stands round them upside down
            vec3 wn=n0;if(n0.y>.5)wn=normalize(n0+vec3(sin(p.x*.9+time*1.4)+.6*sin(p.z*1.7+p.x*.4-time),0.,cos(p.z*1.1-time*1.2)+.6*sin(p.x*1.9+time*.8))*(m==9?.012:.035));
            vec3 r=reflect(rd,wn),see;float g=.10+.80*pow(1.-abs(dot(rd,wn)),4.);
            bool first=max3(share)==0.;lightY=p.y;see=first?vec3(0):skyLight(r);
            see+=sunCol()*pow(max(dot(r,SUN),0.),180.)*6.;
            vec3 deep=m==8?vec3(.03,.17,.27):col*.5;
            if(rooms){vec4 v=airHere(p+n0*2.);float k=inAir(p);deep*=mix(1.,.5+.5*v.a,k);deep+=v.rgb*.25*k;}
            col=mix(deep,see,g);al=max(al,.55+.4*g);
            if(first){look=p+n0*.02;along=r;near=surf>1&&n0.y>.5&&t<260.;share=vec3(clear*al*g*exp(-t*fk));}
          }else
#endif
          {
#ifdef RICH
            if(m==6&&iceMuch==0.){ice=p;iceN=n0;iceMuch=clear;}
            if(surf>0&&m==6)col*=.90+.22*h31(floor((p-n0*.01)*4.));       // ice: frosted
#endif
            col=mix(col,vec3(.75,.78,.9),(.12+.5*f)*(m==9?.35:1.)+.1*w);al=max(al,.42+.3*f);
          }
        }
        if(before!=m&&m==19){float f=pow(1.-abs(dot(rd,n0)),2.);al=max(al,.1+.5*f);}
        if(veil>1e8&&al>.3)veil=t;
        sum+=clear*al*mix(col,fog,1.-exp(-t*fk));clear*=1.-al;
      }
      before=m;t=t2;
      if(clear<.03||t>=tf-1e-4)break;
    }
    if(hit>0){
      int m=hit;vec3 p=ro+rd*t,base=pal[m].rgb*(.80+.40*shade);
        if(m==10||m==16)base=mix(vec3(1.,.09,.005),vec3(1.,.55,.08),.5+.5*sin(time*1.7+shade*30.))*(m==16?1.25:1.05)*(.8+.25*max(n.y,0.)+.1*n.x);
        else if(m==12)base=mix(vec3(.25,.02,.01),vec3(1.,.25,.03),.45+.55*sin(time*6.+float(c.x*7+c.y*13+c.z*5)));
        else if(m==18)base=mix(vec3(.75,.05,.02),vec3(1.,.95,.8),step(.0,sin(time*28.)));
        else if(m==26)base=desert()?vec3(1.,.66,.26)*(1.25+.2*sin(time*2.1+float(c.x+c.z))):mix(vec3(.05,.55,.75),vec3(.55,1.,1.),.5+.5*sin(time*2.4+float(c.y)*.9))*1.25;      // in the desert a core is a lantern
        else{
          if(m==17&&(c.y&3)==3)base=vec3(.8,.72,.6);
          if(m==27)base*=.86+.28*fract(sin(float(c.x*13+c.z*7))*43.7);                 // patchy grass
          if(m==1&&ship()){ivec3 q=c&7;base*=(q.x==0||q.y==0||q.z==0?.74:1.)*vec3(.92,.97,1.06);}      // the ship's frame: plates with seams
          else if(m==1&&desert()){                                           // sandstone
            base*=(.85+.2*fract(sin(float(c.x*5+c.y*17+c.z*11))*17.3))*vec3(1.22,1.02,.84);
            if(p.y<under){                                                    // inside the temple: dressed blocks in courses, flagstones underfoot, and a painted band along the walls of each deck
              int u=int(under),shift=((c.y>>2)&1)*4;
              bool joint=n.y!=0.?((c.x&7)==0||(c.z&7)==0):((c.y&3)==3||(n.x!=0.?((c.z+shift)&7)==0:((c.x+shift)&7)==0));
              if(joint)base*=.72;
              else if(n.y==0.&&((c.y>=u-10&&c.y<=u-8)||(c.y>=u-36&&c.y<=u-34))){
                int g=n.x!=0.?c.z:c.x;float h=fract(sin(float((g>>1)*7+c.y*13))*43.7);
                base*=h>.5?vec3(1.3,.6,.4):h>.2?vec3(.6,.8,.85):vec3(1.25,1.05,.6);
              }
            }
          }
          else if(m==1&&frost()){
            float h=fract(sin(float(c.x*5+c.y*17+c.z*11))*17.3);
            if(c.y>=int(under)){                                               // glacier: blue ice in faint layers, white where it faces the sky
              float band=.5+.5*sin(float(c.y)*.9+float(c.x+c.z)*.11);
              base=mix(vec3(.42,.63,.86),vec3(.70,.85,.97),.55*band+.45*h);
              if(n.y>0.)base=mix(base,vec3(.90,.94,.98),.55+.25*h);
            }else base=vec3(.20,.21,.25)*(.8+.4*h);                             // the rock under it
          }
          else if(m==1)base*=.85+.2*fract(sin(float(c.x*5+c.y*17+c.z*11))*17.3);             // rough rock
#ifdef RICH
          float gloss=0.,rough=0.;if(surf>0)base=surface(m,base,p,n,c,t,gloss,rough);
          vec3 raw=base;
          if(MARKS&&surf>0){float wet=stain(base,p,n,c);if(wet>0.)gloss=max(gloss,.16*wet);}else
#endif
          if(MARKS)stain(base,p,n,c);
          base=light(base,p,n,c);
#ifdef RICH
          if(surf>0){
            if(RIPPLE&&t<150.)base+=(raw*.8+.10)*ripple(p,n)*smoothstep(150.,90.,t);
            if(THROUGH&&(m==35||(m==1&&frost()&&p.y>=under))){             // what is behind shines through: a nest from within, a glacier in the light
              vec4 v=rooms?airHere(p-n*5.):vec4(0);float thin=.35+.65*vnoise(vec2(dot(p,vec3(.9,.2,.5)),p.y*.9+dot(p,vec3(.1,0.,.4))));
              if(m==35)base+=vec3(1.,.40,.09)*thin*thin*(.20+.07*sin(time*1.5+p.x*.2+p.z*.2))+raw*v.rgb*thin*1.5;
              else base+=vec3(.25,.62,1.)*thin*(v.rgb*.6+.10*v.a+.16*max(-dot(n,SUN),0.)*airHere(p+n*2.6).a);
            }
            if(gloss>0.){
              vec3 a=abs(n),nb=BUMPS?normalize(n+(a.x>.5?vec3(0,tilt.y,tilt.x):a.y>.5?vec3(tilt.x,0,tilt.y):vec3(tilt,0))*.5):n,r=reflect(rd,n);float graze=pow(1.-abs(dot(rd,n)),4.);
              // Floors are true mirrors, near by. Walls only take a sheen from the air before them: a mirror there costs much and shows little.
              float f=n.y>.5&&gloss>.12&&surf>1&&max3(share)==0.?(gloss+(.62-gloss)*graze)*smoothstep(190.,90.,t):0.;
              if(f>.05){vec3 jit=vec3(h31(floor(p*4.)+1.),0.,h31(floor(p*4.)+3.))-vec3(.5,0.,.5);base*=1.-f;look=p+n*.02;near=true;along=normalize(r+jit*rough*2.);share=clear*exp(-t*fk)*f*mix(vec3(1),raw*1.6,.35);}
              else if(n.y>-.5){lightY=p.y;vec3 sl=skyLight(r),gl=vec3(0);if(rooms)roomLight(p+r*4.,n,1.,sl,gl);base+=(sl*.5+gl*.6)*gloss*(.35+graze);}
              base+=sunCol()*pow(max(dot(reflect(rd,nb),SUN),0.),60.)*inSun*gloss*9.;
            }
            if((m==39||(m==1&&frost()&&p.y>=under))&&t<90.&&h31(floor(p*4.)+floor(rd*26.))>.9975)base+=vec3(1.5,1.8,2.3)*(.2+inSun);      // snow glitters as you move
            if(m==32||m==7)base+=raw*sunCol()*.3*max(0.,dot(rd,SUN))*(1.-inSun);                                                       // leaves with the sun behind them
          }
#endif
        }
#ifdef RICH
        if(MIST&&surf>0&&t>8.&&t<240.&&n.y>-.5&&m!=32&&m!=7&&m!=35){vec4 v=mist(p,n,rd,c,t);base=mix(base,v.rgb,v.a);}
#endif
        if(film&&(m==10||m==12||m==16||m==18||m==26))base*=1.8;          // bright enough to glow
        sum+=clear*mix(base,fog,1.-exp(-t*fk));clear=0.;
    }
  }
  vec3 toward=rd,much=vec3(clear);
#ifdef RICH
  if(THROUGH&&surf>0&&iceMuch>0.){                                 // clear ice: bright where light comes from behind, blue in the thick of it
    vec4 v=rooms?airHere(ice-iceN*3.):vec4(0.,0.,0.,.5);float s=pow(max(dot(rd,SUN),0.),3.)*v.a;
    sum+=iceMuch*(vec3(.35,.75,1.)*(v.rgb*.55+.05*v.a)+vec3(.7,.9,1.)*s*.45)*(.7+.5*vnoise(ice.xz*.4+ice.y*.5))*exp(-dot(ice-ro,rd)*fk);
  }
  // One mirror a ray: water first, else the floor. The sky is worked out once, for the ray or for its mirror.
  if(max3(share)>0.){
    vec3 got=vec3(0),who;float reach=60.;bool wall=near&&mirror(look,along,got,reach);
    if(ECHOES&&near){float k=echo(look,along,reach,who);sum+=share*k*who;share*=1.-k;}
    if(wall)sum+=share*got;
    else if(ship()||along.y<.02||(desert()&&look.y<under)){lightY=look.y;sum+=share*(near?fogOf(along)*.8:skyLight(along));}
    else{sum+=clear*fog;toward=along;much=share;}
  }
#endif
  vec3 col=sum+much*sky(toward);
  outC=vec4(tone(col),1);
  gl_FragDepth=far>1e8?1.:depthOf(far*dot(rd,fwd));
}`;

const MESH_VERT = `#version 300 es
in vec3 aP,aN,aC;in vec2 aK;uniform mat4 part[${MOST_PARTS}];uniform vec3 eye;uniform mat3 cam;uniform vec2 res;uniform float focal;
out vec3 vP,vN,vC,vM;out float vG;flat out ivec3 vK;flat out vec3 vA,vT,vB;
void main(){
  int k=int(aK.x+.5);mat4 m=part[k&15];vK=ivec3(k&15,(k>>4)&7,k>>7);
  // Where on the model this is, in its own cubes, and the two directions along the face: for wear and bumps.
  vM=aP+vec3(.5,0.,.5);vA=aN;vec3 a=abs(aN);vT=mat3(m)*(a.x>.5?vec3(0,1,0):a.y>.5?vec3(0,0,1):vec3(1,0,0));vB=mat3(m)*(a.x>.5?vec3(0,0,1):a.y>.5?vec3(1,0,0):vec3(0,1,0));
  vP=(m*vec4(aP,1)).xyz;vN=mat3(m)*aN;vG=aK.y;vC=aC;
  vec3 d=(vP-eye)*cam;
  gl_Position=vec4(focal*d.x*res.y/res.x,focal*d.y,${ZA.toFixed(6)}*d.z-${ZB.toFixed(6)},d.z);
}`;
// The same models seen from the sun, for their shadows: only how far away they are.
const SUN_VERT = `#version 300 es
in vec3 aP,aN,aC;in vec2 aK;uniform mat4 part[${MOST_PARTS}];uniform vec4 sunMapAt;
void main(){
  const vec3 SUN=normalize(vec3(.42,.7,.58)),R=normalize(vec3(SUN.z,0.,-SUN.x)),U=cross(SUN,R);
  vec3 d=(part[int(aK.x+.5)&15]*vec4(aP,1)).xyz-sunMapAt.xyz;gl_Position=vec4(dot(d,R)/sunMapAt.w,dot(d,U)/sunMapAt.w,-dot(d,SUN)/${SUNFAR}.,1.);
}`;
const SUN_FRAG = `#version 300 es
precision mediump float;void main(){}`;
const MESH_FRAG = `#version 300 es
precision highp float;precision highp sampler3D;
uniform sampler3D info;uniform vec3 eye;uniform vec4 flash;uniform float lit,fade;
in vec3 vP,vN,vC,vM;in float vG;flat in ivec3 vK;flat in vec3 vA,vT,vB;out vec4 outC;
${SHARED}
// Wear on a model, in squares a quarter of its own cubes wide: paint scratched to bare metal, first along the edges; woven cloth; shells
// in shiny segments; bone with long fibres. tilt: how the surface leans along the face. gloss: how much it shines. near: 0 from afar.
vec3 worn(vec3 base,float near,out vec2 tilt,out float gloss){
  vec3 in1=vM-vA*.02,a=abs(vA);vec2 uv=a.x>.5?in1.yz:a.y>.5?in1.zx:in1.xy,iq=floor(uv*4.),f=fract(uv);int kind=vK.y,e=vK.z;
  float h=h31(floor(in1*4.)+float(vK.x)*7.+17.),k=1.,seed=float(vK.x)*3.7+floor(dot(in1,a)+.5)*1.3,b=.26;
  tilt=vec2(0);gloss=0.;
  float lo1=float((e&1)!=0&&f.x<b),hi1=float((e&2)!=0&&f.x>1.-b),lo2=float((e&4)!=0&&f.y<b),hi2=float((e&8)!=0&&f.y>1.-b),edge=max(max(lo1,hi1),max(lo2,hi2));
  tilt=vec2(hi1-lo1,hi2-lo2)*(kind==2?.15:.38);                  // edges are a little rounded
  if(kind==1){
    gloss=.30;float bare=edge*step(.60,h),patchy=vnoise(uv*.55+seed*5.);
    if(h21(vec2(iq.x-iq.y+seed*11.,floor((iq.x+iq.y)/7.+seed)))>.955)bare=1.;      // a scratch runs slantwise for a few squares
    if(patchy>.80&&h>.35)bare=1.;                                                  // a chip
    k=.93+.10*h-.16*smoothstep(.45,.8,vnoise(uv*.9+seed*9.+3.));                     // and grime
    float l=dot(base,vec3(.3,.6,.1));base=mix(base*k,mix(base*1.5+.022,vec3(.30,.31,.33),smoothstep(.02,.5,l))*(.85+.3*h),bare*.8);gloss+=bare*.25;tilt+=bare*(h21(iq+seed)-.5)*.3;
  }else if(kind==2){
    float w=mod(iq.x+iq.y,2.);k=(.86+.20*w)*(.84+.30*vnoise(vec2(uv.x*.9,uv.y*2.3)+seed))+.06*h;tilt+=vec2(w-.5,.5-w)*.22;base*=k;
  }else if(kind==3){
    gloss=.55;k=(.82+.26*smoothstep(0.,.9,a.y>.5?1.-abs(f.x-.5)*2.:f.y))*(.94+.12*h);tilt+=(f-.5)*.55;base*=k;
    base=mix(base,base.brg*1.15+.01,.16*vnoise(uv*1.3+seed));                                // a hint of another colour, as beetles have
  }else if(kind==4){
    gloss=.12;k=.80+.30*h21(vec2(iq.x+seed,floor(uv.y*1.3)));if(h21(vec2(floor(iq.x*.5)+seed,floor(uv.y*.7)))>.9)k*=.68;tilt.x+=(h21(vec2(iq.x,seed))-.5)*.25;base*=k;
  }else base*=.95+.1*h;
  gloss*=.35+.65*near;tilt*=near;return mix(vC*mix(1.,.97,float(kind==1)),base,near);
}
void main(){
  vec3 n=normalize(vN),rd=normalize(vP-eye),col,paint=vC,face=n;float gloss=0.,fine=4.*length(fwidth(vM));
  if(WORN&&vG<.5){vec2 tilt;paint=worn(vC,smoothstep(1.3,.45,fine),tilt,gloss);if(BUMPS)n=normalize(n+normalize(vT)*tilt.x+normalize(vB)*tilt.y);}
  if(vG>.5)col=vC*(1.2+vG*.6)*(film?1.6:1.);
  else{
    float g=texture(info,(vP+n*3.).xzy/vec3(${W},${D},${H})).g;
    lightY=vP.y;
    vec3 skyl=skyLight(n),glow=g*g*glowLight();
    if(rooms)roomLight(vP,n,1.,skyl,glow);
    bool known;float sun=dot(face,SUN)>0.?max(dot(n,SUN),0.)*lit:0.;if(sun>0.)sun*=mix(.25,1.,figures(vP+face*.3,known));      // an arm shades the chest, one raider the next
    col=paint*(skyl+sun*sunCol()+glow+lampLight(vP,n));
    if(gloss>0.){                                                // a shine: the sun's, and a little of what stands round it
      vec3 r=reflect(rd,n),sl=skyLight(r),gl=vec3(0);if(rooms)roomLight(vP+r*3.,r,1.,sl,gl);
      float f=pow(1.-max(dot(n,-rd),0.),4.);
      col+=(sl*.7+gl*.8)*gloss*(.10+.6*f)*mix(vec3(1),paint*2.,.4)+sunCol()*step(.001,sun)*lit*pow(max(dot(r,SUN),0.),vK.y==3?40.:18.)*gloss*1.1;
    }
    col+=pow(1.-max(dot(face,-rd),0.),3.)*.07;                    // a thin rim, so characters stand out from the ground
  }
  col=mix(col,flash.rgb,flash.a);
  if(fade<1.&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)>=fade*4.)discard;
  outC=vec4(tone(vG>.5?col:haze(col,rd,length(vP-eye))),1);
}`;

// The plain way to colour a model, for a graphics card that shows nothing with the code above: no shadows, haze or lamps on it.
const MESH_PLAIN = `#version 300 es
precision highp float;
uniform vec4 flash;uniform float fade;
in vec3 vP,vN,vC;in float vG;out vec4 outC;
void main(){
  vec3 n=normalize(vN),c=vC*(vG>.5?1.6:.5+.12*n.y+.85*max(dot(n,normalize(vec3(.42,.7,.58))),0.));
  c=mix(c,flash.rgb,flash.a);
  if(fade<1.&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)>=fade*4.)discard;
  outC=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);
}`;

// ---- Light beams ----
// A small sheet, a sixth as wide and high as the picture: along each line of sight a few places ask whether the sun reaches them.
// Only in shade does that show as a beam, so what is under open sky stays as clear as it was. Made for one kind of place at a time.
const airCode = kind => `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D vox,info;uniform highp sampler2D deep;uniform vec3 eye,fwd;uniform mat3 cam;uniform vec2 res;uniform float focal,time;uniform vec4 pal[40];
out vec4 outC;
${only(SHARED, kind)}
bool lit(vec3 p){
  ivec3 c=ivec3(floor(p));
  for(int i=0;i<36;i++){
    if(c.x<1||c.y<1||c.z<1||c.x>${W - 2}||c.y>${H - 2}||c.z>${D - 2})return true;
    float w=1.;ivec3 b=c;
    if(texelFetch(info,(c>>3).xzy,0).r<.5){w=8.;b=(c>>3)<<3;}
    else{int m=int(texelFetch(vox,c.xzy,0).r*255.+.5);if(m!=0&&pal[m].a==0.)return false;}
    vec3 tm=(vec3(b)+w-p)/SUN;p+=SUN*(min(tm.x,min(tm.y,tm.z))+.01);c=ivec3(floor(p));
  }
  return true;
}
void main(){
  vec2 q=(gl_FragCoord.xy*2.-res)/res.y;vec3 rd=normalize(cam*vec3(q,focal));
  float z=textureLod(deep,gl_FragCoord.xy/res,0.).r*2.-1.,far=min(${ZB.toFixed(6)}/(${ZA.toFixed(6)}-z)/dot(rd,fwd),space>.5?130.:110.);
  float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),sum=0.;
  for(int i=0;i<10;i++){
    float f=(float(i)+j)/10.;vec3 p=eye+rd*far*f;
    float shade=1.-.85*airHere(p).a*inAir(p);if(shade<.2)continue;
    if(lit(p))sum+=shade*(.65+.7*vnoise(p.xz*.09+vec2(time*.10,p.y*.07)));
  }
  float toward=.35+.9*pow(max(dot(rd,SUN),0.),4.),thick=ship()?.0075:desert()?(eye.y<under?.0062:.0022):frost()?.0040:.0085;
  outC=vec4(sunCol()*toward*(1.-exp(-sum/10.*far*thick)),1);
}`;
let airs = {}, beams = false;
// Built on the side, as the rich map is: null until it is ready, or if it did not build.
function airProgram(kind) {
  let a = airs[kind];
  if (!a) {
    const p = gl.createProgram(); a = airs[kind] = { p, u: null, t: performance.now(), bad: false };
    for (const [k, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, airCode(kind)]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); gl.flush(); return null;
  }
  if (a.u || a.bad) return a.u ? a : null;
  const side = gl.getExtension('KHR_parallel_shader_compile');
  if (side && !gl.getProgramParameter(a.p, side.COMPLETION_STATUS_KHR)) return null;
  if (gl.isContextLost()) return null;
  if (!gl.getProgramParameter(a.p, gl.LINK_STATUS)) { a.bad = true; console.warn('No light beams on this graphics card: ' + (gl.getProgramInfoLog(a.p) || gl.getAttachedShaders(a.p).map(s => gl.getShaderInfoLog(s)).join(' '))); return null; }
  a.u = locs(a.p); settle(a.p, a.u); return a;
}
// ---- The finish ----
// The picture is first drawn as plain light, with no limit to how bright. Then: what is brightest is spread out small and soft (SOFT,
// twice, near and wide), laid over the picture, and the whole brought within what a screen can show, as film does it, with the level's
// own tint (FINISH). Last, stair-stepped edges are smoothed (EDGES).
const SOFT = `#version 300 es
precision highp float;uniform sampler2D src;uniform vec2 dir,size;uniform float cut;out vec4 outC;
void main(){
  vec2 uv=gl_FragCoord.xy/size,px=dir/size;vec3 s=vec3(0);float w=0.;
  for(int i=-5;i<=5;i++){
    float k=exp(-float(i*i)*.09);vec3 c=texture(src,uv+px*float(i)).rgb;
    if(cut>0.)c=min(c*smoothstep(cut,cut*1.9,max(c.r,max(c.g,c.b))),vec3(6.));
    s+=c*k;w+=k;
  }
  outC=vec4(s/w,1);
}`;
const FINISH = `#version 300 es
precision highp float;uniform sampler2D src,near,wide,air;uniform highp sampler2D deep;uniform vec2 lens;uniform vec2 res;uniform float space;uniform bool strong,beams;out vec4 outC;
float soft(vec2 uv){                                             // how far out of focus a spot is, 0 to 1: only what lies well behind. lens: the distance that is sharp, and how strong
  float far=${ZB.toFixed(6)}/max(${ZA.toFixed(6)}-(textureLod(deep,uv,0.).r*2.-1.),1e-4);return clamp(1.15-1.5*lens.x/far,0.,1.)*lens.y;
}
vec3 curve(vec3 x){x*=.78;return clamp(x*(2.51*x+.06)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 uv=gl_FragCoord.xy/res,v=uv-.5;
  vec3 c=textureLod(src,uv,0.).rgb;
  if(lens.y>0.){
    float r=soft(uv),all=1.;
    for(int i=1;i<32;i++){                                       // a round of spots about this one. What is sharp does not smear into what is not.
      float a=float(i)*2.39996,d=sqrt(float(i)/32.);vec2 at=uv+vec2(cos(a),sin(a))*d*res.y*.011/res;
      float w=smoothstep(d-.15,d+.05,min(soft(at),r+.15));c+=min(textureLod(src,at,0.).rgb,vec3(5.))*w;all+=w;
    }
    c/=all;
  }
  c+=texture(near,uv).rgb*.34+texture(wide,uv).rgb*.30;
  if(beams)c+=texture(air,uv).rgb;
  c=curve(c*(1.-.4*dot(v,v)));
  bool ship=space>.5,desert=space<-.5&&space>-1.5,frost=space<-1.5;
  vec3 tint=ship?vec3(.97,1.,1.05):desert?vec3(1.07,.97,.86):frost?vec3(.96,1.,1.06):vec3(1.04,1.,.95);
  float full=ship||frost?1.05:desert?1.10:1.;
  if(strong){                                                    // each level more its own: the shadows take the tint most, so that white stays white
    vec3 low=ship?vec3(.80,1.,1.22):desert?vec3(1.24,.96,.70):frost?vec3(.80,1.,1.26):vec3(1.12,1.01,.80);
    tint*=mix(low,mix(vec3(1),low,.35),smoothstep(0.,.8,dot(c,vec3(.3,.6,.1))));full+=.10;
  }
  c=mix(c,c*tint,.8);c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,full),0.);
  outC=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1);
}`;
const EDGES = `#version 300 es
precision highp float;uniform sampler2D src;uniform vec2 res;out vec4 outC;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec2 p=1./res,uv=gl_FragCoord.xy*p;
  float a=L(texture(src,uv-p).rgb),b=L(texture(src,uv+p*vec2(1,-1)).rgb),c=L(texture(src,uv+p*vec2(-1,1)).rgb),d=L(texture(src,uv+p).rgb),e=L(texture(src,uv).rgb);
  float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
  vec2 g=vec2(c+d-a-b,a+c-b-d);g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)),-8.,8.)*p;
  vec3 s=.5*(texture(src,uv-g/6.).rgb+texture(src,uv+g/6.).rgb),t=s*.5+.25*(texture(src,uv-g*.5).rgb+texture(src,uv+g*.5).rgb);
  float l=L(t);outC=vec4(l<lo||l>hi?s:t,1);
}`;
let detail = true;                                               // patterns on the cubes, and mirrors (Settings)
let fine = true, can = true, film = false, page = null, soft, last, edges, SU, FU, EU;      // fine: wanted (Settings). can: this card is able to. film: done for this picture
let airTex = null, airBox = null;
function sheet(w, h, format, depth) {
  const tex = gl.createTexture(), f = gl.createFramebuffer(), all = [tex];
  const set = (t, fmt, filter) => { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  set(tex, format, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let rb = null;
  if (depth) { rb = gl.createTexture(); set(rb, gl.DEPTH_COMPONENT24, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, rb, 0); gl.bindTexture(gl.TEXTURE_2D, null); }      // the beams read it afterwards
  const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  return { w, h, tex, f, good, drop() { gl.deleteFramebuffer(f); gl.deleteTexture(tex); if (rb) gl.deleteTexture(rb); }, deep: rb };
}
// The sheets the finish is drawn on, made again when the picture changes size. False if this card can't.
function sheets(w, h) {
  if (page && page.w === w && page.h === h) return true;
  try {
    if (!soft) {
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no bright sheets');
      soft = program(VERT, SOFT); last = program(VERT, FINISH); edges = program(VERT, EDGES); SU = locs(soft); FU = locs(last); EU = locs(edges);
    }
    if (page) for (const k of page.all) k.drop();
    const part = k => [Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)), gl.RGBA16F];
    const all = [sheet(w, h, gl.RGBA16F, true), sheet(w, h, gl.RGBA8), sheet(...part(4)), sheet(...part(4)), sheet(...part(16)), sheet(...part(16)), sheet(...part(6)), sheet(...part(6))];
    page = { w, h, all, main: all[0], flat: all[1], near: [all[2], all[3]], wide: [all[4], all[5]], air: [all[6], all[7]] };
    if (!all.every(k => k.good)) throw new Error('no bright sheets');
    return true;
  } catch (e) { if (!gl.isContextLost()) { can = false; console.warn('The picture is drawn without its finish: ' + e.message); } page = null; return false; }
}
function finish() {
  const { w, h } = page, take = (unit, s) => { gl.activeTexture(gl.TEXTURE4 + unit); gl.bindTexture(gl.TEXTURE_2D, s.tex); };
  const fill = s => { gl.bindFramebuffer(gl.FRAMEBUFFER, s ? s.f : null); gl.viewport(0, 0, s ? s.w : w, s ? s.h : h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(blank);
  const a = beams && look.beams && fine && airBox ? airProgram(kindOf()) : null;
  if (a) {
    gl.useProgram(a.p); const U = a.u, v = view; how(U);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, page.main.deep); gl.uniform1i(U.deep, 8);
    gl.uniform3fv(U.eye, v.eye); gl.uniform3fv(U.fwd, v.f); gl.uniformMatrix3fv(U.cam, false, [...v.r, ...v.u, ...v.f]); gl.uniform2f(U.res, page.air[0].w, page.air[0].h);
    gl.uniform1f(U.focal, v.focal); gl.uniform1f(U.time, clock % 1000); gl.uniform1f(U.space, space); gl.uniform1f(U.under, under); fill(page.air[0]);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, null);
  }
  gl.useProgram(soft); gl.uniform1i(SU.src, 4);
  for (const [from, [a, b], cut] of [[page.main, page.near, space > .5 ? 1.45 : space > -.5 ? 1.6 : 2.3], [page.near[1], page.wide, 0]]) {
    gl.uniform2f(SU.size, a.w, a.h);
    take(0, from); gl.uniform1f(SU.cut, cut); gl.uniform2f(SU.dir, 1, 0); fill(a);
    take(0, a); gl.uniform1f(SU.cut, 0); gl.uniform2f(SU.dir, 0, 1); fill(b);
  }
  if (a) {                                                       // the beams are smoothed: each square of their sheet asked at places of its own
    gl.uniform2f(SU.size, page.air[0].w, page.air[0].h); gl.uniform1f(SU.cut, 0);
    take(0, page.air[0]); gl.uniform2f(SU.dir, .8, 0); fill(page.air[1]); take(0, page.air[1]); gl.uniform2f(SU.dir, 0, .8); fill(page.air[0]);
  }
  gl.useProgram(last); take(0, page.main); take(1, page.near[1]); take(2, page.wide[1]);
  gl.uniform1i(FU.src, 4); gl.uniform1i(FU.near, 5); gl.uniform1i(FU.wide, 6); gl.uniform2f(FU.res, w, h); gl.uniform1f(FU.space, space); gl.uniform1i(FU.strong, look.tint); gl.uniform1i(FU.beams, !!a); gl.uniform1i(FU.air, 8); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, a ? page.air[0].tex : null);
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, page.main.deep); gl.uniform1i(FU.deep, 9); gl.uniform2f(FU.lens, lens[0], look.blur ? lens[1] : 0); fill(page.flat);
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.useProgram(edges); take(0, page.flat); gl.uniform1i(EU.src, 4); gl.uniform2f(EU.res, w, h); fill(null);
}
// The light in the air, as light.js worked it out: 64 x 64 boxes of four cubes, from x, z, over the whole height.
function light(data, x, z) {
  if (!gl || gl.isContextLost()) return;
  gl.activeTexture(gl.TEXTURE3);
  if (!airTex) {
    airTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, airTex); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, 64, 64, H >> 2);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
  }
  gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, 64, 64, H >> 2, gl.RGBA, gl.UNSIGNED_BYTE, data);
  airBox = [x, 0, z];
}
function how(u) {
  const on = fine && !!airBox;
  gl.uniform1i(u.looks, bits()); gl.uniform1i(u.rooms, on); gl.uniform1i(u.film, film); gl.uniform1i(u.air, 3); gl.uniform1i(u.sunMap, 2); gl.uniform4fv(u.sunMapAt, sunAt);
  if (on) { gl.uniform3fv(u.airAt, airBox); gl.uniform3f(u.airBy, 256, H, 256); }
}

let gl, world, mesh, plainU = {}, M = {}, blank, boxVao, boxBuf, error = '';
// How models are drawn: 0 the full way, 1 plain colours, 2 plain colours in front of everything, 3 nothing worked.
let plain = 0, query = null, asked = false, counting = false, empty = 0, seen = 0, sure = false, trouble = '';
const models = new Map();

function program(vs, fs, attribs) {
  const p = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'A shader did not compile');
    gl.attachShader(p, s);
  }
  (attribs || []).forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || 'A shader did not link');
  return p;
}
const locs = p => new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(p, k) });

function setup(canvas, palette) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) { error = 'This page needs WebGL 2, which this browser does not offer.'; return false; }
  try {
    world = program(VERT, worldCode('')); plainU = locs(world); rich = {};
    mesh = program(MESH_VERT, plain ? MESH_PLAIN : MESH_FRAG, ['aP', 'aN', 'aC', 'aK']); M = locs(mesh); query = null; asked = false;
  } catch (e) { error = 'The graphics card refused the drawing code: ' + String(e.message).split('\n')[0].slice(0, 200); console.error(e); return false; }
  blank = gl.createVertexArray(); soft = page = airTex = airBox = sunProg = sunTex = stainTex = null; airs = {}; can = true;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  for (const [unit, fmt, w, h, d, filter] of [[0, gl.RG8, W, D, H, gl.NEAREST], [1, gl.RGBA8, W >> 3, D >> 3, H >> 3, gl.LINEAR]]) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_3D, 1, fmt, w, h, d);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, filter);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE);
  }
  pal = palette; settle(world, plainU);
  gl.useProgram(mesh);
  gl.uniform1i(M.info, 1);
  [boxVao, boxBuf] = array(null);
  for (const m of models.values()) [m.vao] = array(m.data);
  return true;
}
// The characters' shadows: first call sunny(), then cast() for each model, then begin(). at: the middle of the square they are drawn for.
// Marks of the fight: a box of 128 x 128 cubes over the whole height that repeats over the map. data holds all of it; only x0.. is new.
let stainTex = null, stainPack = new Uint8Array(4096), stainNow = () => G.time % 256;
function stains(data, x0, y0, z0, wx, wy, wz) {
  if (!gl || gl.isContextLost()) return;
  gl.activeTexture(gl.TEXTURE7);
  if (!stainTex) {
    stainTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, stainTex); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, 128, 128, H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    if (data && (wx < 128 || wz < 128)) return stains(data, 0, 0, 0, 128, H, 128);
  }
  if (!data) return;
  // Over the edge of the box it goes on at the other side: at most four pieces.
  for (let z = z0, zn; z < z0 + wz; z += zn) {
    zn = Math.min(z0 + wz - z, 128 - (z & 127));
    for (let x = x0, xn; x < x0 + wx; x += xn) {
      xn = Math.min(x0 + wx - x, 128 - (x & 127));
      const need = xn * zn * wy * 4; if (stainPack.length < need) stainPack = new Uint8Array(need);
      let to = 0;
      for (let y = y0; y < y0 + wy; y++) for (let k = 0; k < zn; k++, to += xn * 4) { const from = ((x & 127) + ((z & 127) + k) * 128 + y * 16384) * 4; stainPack.set(data.subarray(from, from + xn * 4), to); }
      gl.texSubImage3D(gl.TEXTURE_3D, 0, x & 127, z & 127, y0, xn, zn, wy, gl.RGBA, gl.UNSIGNED_BYTE, stainPack, 0);
    }
  }
}
let sunTex = null, sunSheet = null, sunProg = null, SN = {}, sunAt = [0, 0, 0, 0];
const SUNV = (v => v.map(q => q / Math.hypot(...v)))([.42, .7, .58]), SUNR = (v => v.map(q => q / Math.hypot(...v)))([SUNV[2], 0, -SUNV[0]]);
const SUNU = [SUNV[1] * SUNR[2] - SUNV[2] * SUNR[1], SUNV[2] * SUNR[0] - SUNV[0] * SUNR[2], SUNV[0] * SUNR[1] - SUNV[1] * SUNR[0]];
function sunny(at) {
  sunAt = [0, 0, 0, 0];
  if (!at || !look.casts || plain || !gl || gl.isContextLost()) return false;
  try {
    if (!sunProg) {
      sunProg = program(SUN_VERT, SUN_FRAG, ['aP', 'aN', 'aC', 'aK']); SN = locs(sunProg);
      sunTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sunTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SUNDOTS, SUNDOTS);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      sunSheet = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sunSheet); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sunTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no depth sheet');
    }
  } catch (e) { look.casts = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); console.warn('No character shadows on this graphics card: ' + e.message); return false; }
  // The middle moves in whole dots of the shadow sheet, so that edges do not crawl as the camera moves.
  const dot = SUNWIDE * 2 / SUNDOTS, c = [...at];
  for (const v of [SUNR, SUNU]) { const d = at[0] * v[0] + at[1] * v[1] + at[2] * v[2], by = Math.round(d / dot) * dot - d; for (let k = 0; k < 3; k++) c[k] += v[k] * by; }
  sunAt = [...c, SUNWIDE];
  gl.bindFramebuffer(gl.FRAMEBUFFER, sunSheet); gl.viewport(0, 0, SUNDOTS, SUNDOTS); gl.useProgram(sunProg); gl.uniform4fv(SN.sunMapAt, sunAt);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  return true;
}
function cast(name, mats) {
  const m = models.get(name);
  if (m) { gl.bindVertexArray(m.vao); gl.uniformMatrix4fv(SN['part[0]'], false, mats); gl.drawArrays(gl.TRIANGLES, 0, m.count); }
}
// What never changes for the map's drawing code.
function settle(p, u) { gl.useProgram(p); gl.uniform1i(u.vox, 0); gl.uniform1i(u.info, 1); gl.uniform4fv(u['pal[0]'], pal); }
// The rich way to draw the map is built on the side while the plain one is already at work, and takes over once it is ready. So the
// game opens whatever the card makes of it. If it fails, takes too long, or the page died over it last time (a note is kept while it
// is being built), the map stays plain. Pressing the switch tries again.
let rich = {}, sick = false, told = null, pal = null;
const LONG = 90000, NOTE = 'ironwood-surfaces';
const note = v => { try { v ? localStorage.setItem(NOTE, v) : localStorage.removeItem(NOTE); } catch { /* not allowed here */ } };
try { sick = !!localStorage.getItem(NOTE); } catch { /* not allowed here */ }
if (typeof addEventListener === 'function') addEventListener('pagehide', () => { if (!sick && Object.values(rich).every(r => r.u || performance.now() - r.t < 20000)) note(''); });
function giveUp(why) { sick = true; note('no'); console.warn('Surfaces stay plain on this graphics card: ' + why); told?.(); }
function enrich(kind) {
  if (sick) return null;
  let r = rich[kind];
  if (r) { if (r.u) return r; }
  else {
    const p = gl.createProgram(); r = rich[kind] = { p, u: null, t: performance.now() }; note('trying');
    for (const [k, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, worldCode(kind)]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); gl.flush();                            // asks nothing yet: asking would wait for it
    return null;
  }
  const side = gl.getExtension('KHR_parallel_shader_compile');
  if (side && !gl.getProgramParameter(r.p, side.COMPLETION_STATUS_KHR)) { if (performance.now() - r.t > LONG) giveUp('not ready in time'); return null; }
  if (gl.isContextLost()) return null;
  if (!gl.getProgramParameter(r.p, gl.LINK_STATUS)) { giveUp(gl.getProgramInfoLog(r.p) || gl.getAttachedShaders(r.p).map(s => gl.getShaderInfoLog(s)).join(' ') || 'it did not build'); return null; }
  r.u = locs(r.p); settle(r.p, r.u); note(''); r.ms = performance.now() - r.t; told?.();
  return r;
}
// Vertices are 11 numbers: place, direction it faces, colour, which part it belongs to, and how much it glows.
function array(data) {
  const v = gl.createVertexArray(), b = gl.createBuffer();
  gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [[3, 0], [3, 3], [3, 6], [2, 9]].forEach(([n, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, at * 4); });
  return [v, b];
}
// A model's own colours, for mirrors: the lower half, the upper half, and what glows.
function colours(data) {
  const s = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < data.length; i += 11) { const w = s[data[i + 10] > .5 ? 2 : data[i + 1] > 4 || (data[i + 9] & 15) === 1 ? 1 : 0]; for (let c = 0; c < 3; c++) w[c] += data[i + 6 + c]; w[3]++; }
  const of = (w, or) => w[3] ? [w[0] / w[3], w[1] / w[3], w[2] / w[3]] : or; const low = of(s[0], of(s[1], [.3, .3, .3]));
  return { low, high: of(s[1], low), glow: [...of(s[2], [0, 0, 0]), s[2][3] ? 1.4 : 0] };
}
function addModel(name, data) { const m = { data, count: data.length / 11, vao: null, hue: colours(data) }; if (gl) [m.vao] = array(data); models.set(name, m); }

// The cubes: all of them the first time, afterwards only the part that changed. changed: the 16-cube blocks that did.
// Each upload is one call with a small tightly packed copy. Many calls a frame, or calls that read a box out of the whole array
// (the "unpack skip" settings), are very slow on some graphics cards: that made the game crawl whenever fire burned.
let whole = true, pack = new Uint8Array(16 * 16 * 16 * 2), sent = 0; const boxes4 = new Array(QX * QZ).fill(null);        // sent: bytes in the last upload, for the speed readout
function send(vox, x0, z0, y0, wx, wz, wy) {
  const need = wx * wz * wy * 2;
  if (pack.length < need) pack = new Uint8Array(need);
  let to = 0;
  for (let y = y0; y < y0 + wy; y++) for (let z = z0; z < z0 + wz; z++, to += wx * 2) { const from = (x0 + z * W + y * W * D) * 2; pack.set(vox.subarray(from, from + wx * 2), to); }
  gl.texSubImage3D(gl.TEXTURE_3D, 0, x0, z0, y0, wx, wz, wy, gl.RG, gl.UNSIGNED_BYTE, pack, 0);
  sent += need;
}
function upload(vox, info, changed) {
  gl.activeTexture(gl.TEXTURE0);
  let done = whole; sent = 0;
  if (!done && changed.size) {
    // One box round the changed blocks of each 128-cube square of the map: a handful of calls, and far less to send than one box round everything.
    boxes4.fill(null);
    let cubes = 0;
    for (const k of changed) {
      const x = k % CW, z = (k / CW | 0) % CD, y = k / (CW * CD) | 0, q = (x >> 3) + (z >> 3) * QX, b = boxes4[q];
      if (!b) boxes4[q] = [x, x, z, z, y, y];
      else { if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (z < b[2]) b[2] = z; if (z > b[3]) b[3] = z; if (y < b[4]) b[4] = y; if (y > b[5]) b[5] = y; }
    }
    for (const b of boxes4) if (b) cubes += (b[1] - b[0] + 1) * (b[3] - b[2] + 1) * (b[5] - b[4] + 1) * 4096;
    if (cubes > W * D * H * .6) done = true;                                            // nearly everything: send it all, below
    else for (const b of boxes4) if (b) send(vox, b[0] * 16, b[2] * 16, b[4] * 16, (b[1] - b[0] + 1) * 16, (b[3] - b[2] + 1) * 16, (b[5] - b[4] + 1) * 16);
  }
  if (done) { gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, W, D, H, gl.RG, gl.UNSIGNED_BYTE, vox); whole = false; sent = W * D * H * 2; }
  gl.activeTexture(gl.TEXTURE1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, W >> 3, D >> 3, H >> 3, gl.RGBA, gl.UNSIGNED_BYTE, info);
}

// One picture. view: { eye, r, u, f, focal, skip }. blobs: [x, y, z, radius] of each character. lamps: [x, y, z, reach, r, g, b].
let lens = [20, 0], clock = 0, view = null, size = [2, 2], space = 0, under = 0;
function begin(v, w, h, time, shadows, blobs, lamps, mirrors = true) {
  view = v; size = [w, h]; clock = time; beams = mirrors;
  film = fine && can && !plain && sheets(w, h);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sunTex);
  if (!stainTex) stains(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, film ? page.main.f : null);
  gl.viewport(0, 0, w, h);
  const r = detail ? enrich(kindOf()) : null, U = r ? r.u : plainU;
  gl.useProgram(r ? r.p : world); gl.bindVertexArray(blank);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
  gl.uniform3fv(U.eye, v.eye); gl.uniform3fv(U.fwd, v.f);
  gl.uniformMatrix3fv(U.cam, false, [...v.r, ...v.u, ...v.f]);
  gl.uniform2f(U.res, w, h); gl.uniform1f(U.focal, v.focal); gl.uniform1f(U.time, time % 1000); gl.uniform1f(U.skip, v.skip || 0);
  how(U); gl.uniform1i(U.stains, 7); gl.uniform1f(U.stainTime, stainNow()); if (r) gl.uniform1i(U.surf, mirrors ? 2 : 1); gl.uniform1i(U.shadows, shadows); gl.uniform1f(U.space, space); gl.uniform1f(U.under, under); gl.uniform1f(U.ptime, time % 4000);
  const nb = Math.min(MOST_BLOBS, blobs.length), bl = new Float32Array(MOST_BLOBS * 4);
  const hues = r ? [new Float32Array(MOST_BLOBS * 4), new Float32Array(MOST_BLOBS * 4), new Float32Array(MOST_BLOBS * 4)] : null;
  for (let i = 0; i < nb; i++) {
    const b = blobs[i], m = hues && b[4] && models.get(b[4]); bl.set(b.slice(0, 4), i * 4);
    if (m) { hues[0].set([...m.hue.low, b[5] || 6], i * 4); hues[1].set(m.hue.high, i * 4); hues[2].set(m.hue.glow, i * 4); }
  }
  if (r) ['whoLow', 'whoHigh', 'whoGlow'].forEach((k, i) => gl.uniform4fv(U[k + '[0]'], hues[i]));
  gl.uniform4fv(U['blob[0]'], bl); gl.uniform1i(U.blobs, nb);
  const nl = Math.min(MOST_LAMPS, lamps.length), lp = new Float32Array(MOST_LAMPS * 4), lc = new Float32Array(MOST_LAMPS * 3);
  for (let i = 0; i < nl; i++) { lp.set(lamps[i].slice(0, 4), i * 4); lc.set(lamps[i].slice(4, 7), i * 3); }
  gl.uniform4fv(U['lamp[0]'], lp); gl.uniform3fv(U['lampCol[0]'], lc); gl.uniform1i(U.lamps, nl);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.useProgram(mesh); gl.depthFunc(gl.LESS);
  if (plain > 1) gl.clear(gl.DEPTH_BUFFER_BIT);
  lit = [lp, lc, nl]; frame();
}
// What the model drawing code needs to know about this picture.
let lit = null;
function frame() {
  const v = view;
  gl.uniform3fv(M.eye, v.eye); gl.uniformMatrix3fv(M.cam, false, [...v.r, ...v.u, ...v.f]);
  gl.uniform2f(M.res, size[0], size[1]); gl.uniform1f(M.focal, v.focal);
  if (plain) return;
  how(M); gl.uniform1i(M.info, 1); gl.uniform1f(M.space, space); gl.uniform1f(M.under, under);
  gl.uniform4fv(M['lamp[0]'], lit[0]); gl.uniform3fv(M['lampCol[0]'], lit[1]); gl.uniform1i(M.lamps, lit[2]);
}
// A model with one matrix per part. flash: [r, g, b, amount] laid over its colours. lit: 0 in shade to 1 in the sun. fade: 1 = whole.
// watch: this one is known to be in plain view, so the card can be asked whether any of it reached the screen.
function draw(name, mats, flash, lit = 1, fade = 1, watch = false) {
  const m = models.get(name);
  if (!m) return;
  gl.bindVertexArray(m.vao);
  gl.uniformMatrix4fv(M['part[0]'], false, mats);
  gl.uniform4fv(M.flash, flash || [0, 0, 0, 0]); gl.uniform1f(M.lit, lit); gl.uniform1f(M.fade, fade);
  counting = watch && check();
  if (counting) gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
  gl.drawArrays(gl.TRIANGLES, 0, m.count);
  if (counting) { gl.endQuery(gl.ANY_SAMPLES_PASSED); counting = false; }
}
// If nothing of the watched model reaches the screen many times in a row, the drawing code is at fault on this card: try a plainer way.
function check() {
  if (sure || plain > 2) return false;
  if (asked) {
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return false;
    asked = false;
    if (gl.getQueryParameter(query, gl.QUERY_RESULT)) { empty = 0; sure = ++seen >= 3; }
    else if (++empty >= 12) { empty = 0; plainer(); return false; }
  }
  query = query || gl.createQuery();
  return asked = true;
}
// One step plainer: first plain colours, then plain colours drawn in front of everything.
function plainer() {
  plain++;
  const x = gl.getExtension('WEBGL_debug_renderer_info'), card = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  if (plain === 1) { try { mesh = program(MESH_VERT, MESH_PLAIN, ['aP', 'aN', 'aC', 'aK']); M = locs(mesh); gl.useProgram(mesh); frame(); } catch (e) { plain = 3; } }
  trouble = (plain > 2 ? 'Characters could not be drawn on this graphics card' : 'Characters are drawn the plain way on this graphics card') + ' (' + card + ')';
  console.warn(trouble);
}
// Loose boxes already in map positions: sparks, tracers, beams.
const ident = new Float32Array(MOST_PARTS * 16); ident[0] = ident[5] = ident[10] = ident[15] = 1;
function boxes(data, count) {
  if (!count) return;
  gl.bindVertexArray(boxVao); gl.bindBuffer(gl.ARRAY_BUFFER, boxBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 11), gl.DYNAMIC_DRAW);
  gl.uniformMatrix4fv(M['part[0]'], false, ident);
  gl.uniform4fv(M.flash, [0, 0, 0, 0]); gl.uniform1f(M.lit, 1); gl.uniform1f(M.fade, 1);
  gl.drawArrays(gl.TRIANGLES, 0, count);
}
function end() { if (film) finish(); gl.disable(gl.DEPTH_TEST); }

return { look, focus(far, much) { lens = [far, much]; }, stains, sunny, cast, get detail() { return detail; }, set detail(v) { detail = v; }, again() { sick = false; rich = {}; note(''); }, get rich() { return !!(detail && !sick && rich[kindOf()]?.u); }, get sick() { return sick; }, set told(f) { told = f; }, light, noLight() { airBox = null; }, get fine() { return fine; }, set fine(v) { fine = v; }, get film() { return film; }, get space() { return space; }, set space(v) { space = v; }, get under() { return under; }, set under(v) { under = v; }, setup, upload, begin, draw, boxes, end, addModel, MOST_PARTS, get error() { return error; }, get trouble() { return trouble; }, get sent() { return sent; }, get card() { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); }, get plain() { return plain; }, plainer, get lost() { return !gl || gl.isContextLost(); }, redo() { whole = true; } };
})();
