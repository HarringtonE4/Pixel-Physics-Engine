// Floating wood while water and sand are poured next to it, and while TNT goes off in the pool.
const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{step,typeAt,at}=S;S.buildMap();S.stroke({x:98,y:20,z:18,r:3,t:T.wood});
const y=()=>{let s=0,n=0;for(let b=1;b<40;b++)for(let c=8;c<46;c++)for(let a=76;a<120;a++)if(typeAt(at(a,b,c))==T.wood){s+=b;n++}return s/n};
let p,turn=0,mv=0,d0=0;for(let k=0;k<900;k++){if(k>100&&k<500){S.stroke({x:84,y:24,z:18,r:2,t:k<300?T.water:T.sand,n:k})}step();const q=y();if(k>60&&p!==undefined&&Math.abs(q-p)>.01){mv++;const d=Math.sign(q-p);if(d0&&d!=d0)turn++;d0=d}p=q}console.log('poured beside float: moves',mv,'reversals',turn);
