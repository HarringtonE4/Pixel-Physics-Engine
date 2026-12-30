const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{box,step,at,count,typeAt,cell}=S;
const recount=()=>{const c=new Int32Array(S.NAMES.length);for(let i=0;i<cell.length;i++)c[cell[i]&255]++;for(const d of S.debrisList())c[d.t]++;return S.NAMES.map((n,i)=>c[i]-count[i]&&i>1?n+':'+(c[i]-count[i]):'').join('')||'ok'};
const only=process.argv[2];
const run=(name,build,ticks,t,act)=>{if(only&&!name.includes(only))return;S.clear();build();const n0=count[t];let ms=[],most=0,first=-1,end=0,kinds=0;for(let k=0;k<ticks;k++){if(act)act(k);const q=performance.now();step();ms.push(performance.now()-q);const b=S.bodyList().length;if(b&&first<0)first=k;if(b)end=k;most=Math.max(most,b)}
 let y0=99,y1=0,x0=999,x1=0;for(let i=0;i<cell.length;i++)if((cell[i]&255)==t){const y=i>>14,x=i&127;y0=Math.min(y0,y);y1=Math.max(y1,y);x0=Math.min(x0,x);x1=Math.max(x1,x)}
 ms.sort((a,b)=>a-b);console.log(name,'|',T.stone!==undefined?n0:'','->',count[t],'bodies most',most,'from',first,'to',end,'| y',y0,y1,'x',x0,x1,'| recount',recount(),'| awake',S.awakeBlocks(),'| ms',ms[ticks>>1].toFixed(2),ms[ticks*.95|0].toFixed(2),ms[ticks-1].toFixed(1))};
run('cube drops flat 5',()=>box(60,6,60,68,14,68,T.stone),200,T.stone);
run('leaning T tips',()=>{box(60,1,60,63,20,63,T.wood);box(60,20,60,85,23,63,T.wood)},400,T.wood);
run('plank half off a ledge',()=>{box(40,1,50,60,12,70,T.stone);box(50,12,58,84,14,62,T.wood)},400,T.wood);
run('stone high breaks',()=>box(55,40,55,67,52,67,T.stone),400,T.stone);
run('glass pane low',()=>box(55,9,55,67,21,57,T.glass),400,T.glass);
run('pillar undercut',()=>{box(60,1,60,68,40,68,T.stone);box(60,1,60,65,6,68,0)},500,T.stone);
run('wood into water',()=>{box(30,1,30,90,20,90,T.stone);box(32,2,32,88,20,88,0);box(32,2,32,88,14,88,T.water);box(50,30,55,54,34,75,T.wood)},600,T.wood);
run('stone into water',()=>{box(30,1,30,90,20,90,T.stone);box(32,2,32,88,20,88,0);box(32,2,32,88,14,88,T.water);box(50,22,55,58,30,63,T.TNT)},600,T.TNT);
run('on sand',()=>{box(40,1,40,90,8,90,T.sand);box(60,14,60,68,22,64,T.stone)},400,T.stone);
run('burning log falls',()=>{box(50,20,50,70,25,55,T.wood);box(50,19,50,70,20,55,T.fire)},700,T.wood);
