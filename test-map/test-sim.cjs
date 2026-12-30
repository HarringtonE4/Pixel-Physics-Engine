const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{box,at,step,typeAt,count}=S;const run=n=>{for(let i=0;i<n;i++)step()};
const real=t=>{let n=0;for(const c of S.cell)if((c&255)==t)n++;return n};
const part=process.argv[2];
if(part=='rules'){
 S.clear();for(let t=0;t<2000;t++){for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]])S.put(at(63+a,58,63+b),T.sand);step()}run(200);
 const ht=(x,z)=>{let y=1;while(typeAt(at(x,y,z))==T.sand)y++;return y-1};let a=0,d=0;while(ht(64+a,64))a++;while(ht(64+d,64+d))d++;console.log('pile h',ht(64,64),'axis',a,'diag',(d*1.41).toFixed(0),'awake',S.awakeBlocks());
 S.clear();box(56,1,56,72,17,72,T.water);let s=0;while(S.awakeBlocks()&&s<3000){step();s++}console.log('water settles',s,'count',real(T.water));
 S.clear();box(1,1,1,1,1,1,T.water);box(20,1,20,60,8,60,T.stone);box(21,2,21,59,5,59,T.water);box(21,5,21,59,6,59,T.oil);box(38,6,38,40,7,40,T.fire);const o=real(T.oil);s=0;while((real(T.oil)+real(T['burning oil']))&&s<600){step();s++}console.log('oil slick',o,'gone at',s);
}
if(part=='sleep'){let bad=0,bangs=0;for(let q=0;q<10;q++){const h=[];for(const k of[true,false]){let z=q*7919+3;const r=n=>{z=Math.imul(z^z>>>13,0x5bd1e995)+77|0;return(z>>>3)%n};S.clear();S.setSkip(k);for(let j=0;j<60;j++){const x=1+r(110),y=1+r(45),w=1+r(110);box(x,y,w,x+3+r(14),y+2+r(10),w+3+r(14),2+r(17))}S.put(at(1+r(120),1+r(60),1+r(120)),T['lit TNT']);run(330);h.push(require('crypto').createHash('md5').update(Buffer.from(S.cell.buffer)).digest('hex'))}if(h[0]!=h[1])bad++;bangs+=S.bangs()}console.log('sleep mismatches of 10:',bad,'explosions',bangs)}
if(part=='map'){S.buildMap();const st=[...count];const T0=[];for(let t=0;t<1500;t++){const s=performance.now();step();T0.push(performance.now()-s)}const x=T0.slice(100).sort((a,b)=>a-b);
 console.log('start->1500');console.log('map idle: median ms',x[x.length>>1].toFixed(2),'p95',x[x.length*.95|0].toFixed(2),'awake',S.awakeBlocks());S.NAMES.forEach((n,i)=>console.log(' ',n,st[i],'->',count[i],real(i)==count[i]?'':'COUNT WRONG'))
 for(let i=0;i<3;i++){}
 // plug
 for(let z=62;z<70;z++)for(let y=14;y<30;y++)for(let x=95;x<101;x++)S.put(at(x,y,z),0);const st0=count[T.stone];run(1500);console.log('plug pulled: lava',st[T.lava],'->',count[T.lava],'stone +',count[T.stone]-st0,'water',count[T.water],'steam',count[T.steam]);
 box(72,1,99,73,4,102,T.fire);S.put(at(73,1,100),T.fire);let g=0;while(count[T.gunpowder]&&g<800){step();g++}run(2000);console.log('fuse gone at',g,'wood',st[T.wood],'->',count[T.wood],'plant',count[T.plant]);}
if(part=='speed'){S.buildMap();box(20,5,20,108,50,108,T.water);const x=[];for(let t=0;t<200;t++){const s=performance.now();step();x.push(performance.now()-s)}x.sort((a,b)=>a-b);console.log('flood: median',x[100].toFixed(1),'max',x[199].toFixed(1));const s=performance.now();for(let i=0;i<10;i++){S.info.fill(0);S.refresh()}}
