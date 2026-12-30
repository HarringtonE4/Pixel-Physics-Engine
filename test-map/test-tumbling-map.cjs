const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{box,step,at,count,typeAt,cell}=S;const which=process.argv[2];
const recount=()=>{const c=new Int32Array(S.NAMES.length);for(let i=0;i<cell.length;i++)c[cell[i]&255]++;for(const d of S.debrisList())c[d.t]++;return S.NAMES.map((n,i)=>c[i]-count[i]&&i>1?n+':'+(c[i]-count[i]):'').join('')||'ok'};
S.buildMap();const st=Array.from(count);
if(which=='legs2'){for(let k=0;k<30;k++)step();box(10,1,8,13,20,11,0);box(10,1,37,13,20,40,0)}
if(which=='legs4')for(const[x,z]of[[10,8],[39,8],[10,37],[39,37]])box(x,1,z,x+3,24,z+3,0);
if(which=='tower')S.put(at(55,3,58),T.fire),box(53,1,57,57,3,60,T.fire);
if(which=='towercut')box(48,8,56,58,14,70,0);
if(which=='fuse')box(72,1,99,73,4,102,T.fire);
const ms=[];let most=0,last=0,cubes=0;const N=+process.argv[3]||900;for(let k=0;k<N;k++){const q=performance.now();step();ms.push(performance.now()-q);const b=S.bodyList();if(b.length)last=k;most=Math.max(most,b.length);cubes=Math.max(cubes,b.reduce((a,b)=>a+b.n,0))}
const late=ms.slice(-60).sort((a,b)=>a-b);ms.sort((a,b)=>a-b);
console.log(which,'| bodies most',most,'cubes',cubes,'last tick',last,'bangs',S.bangs(),'| changes',S.NAMES.map((n,i)=>i>1&&count[i]!=st[i]?n+' '+st[i]+'>'+count[i]:'').filter(x=>x).join(', '),'| recount',recount(),'| ms med',ms[N>>1].toFixed(1),'p95',ms[N*.95|0].toFixed(1),'max',ms[N-1].toFixed(0),'late',late[30].toFixed(1),'awake',S.awakeBlocks(),'chunks',S.chunkList().length);
