const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{box,step,at,count,typeAt,cell}=S;
const stat=t=>{let c=0,top=0,floor=0,x0=999,x1=0,h={};for(let i=0;i<cell.length;i++)if((cell[i]&255)==t){c++;const y=i>>14,x=i&127;top=Math.max(top,y);if(y==1)floor++;h[y]=(h[y]||0)+1;x0=Math.min(x0,x);x1=Math.max(x1,x)}return`${S.NAMES[t]} ${c} top ${top} wide ${x1-x0+1} by height ${Object.values(h).slice(0,8).join(',')}`};
const until=n=>{let k=0;while(k<n&&(k<5||S.awakeBlocks())){step();k++}return k};
const pour=(t,n,h=12)=>{for(let k=0;k<n;k++){S.stroke({x:64,y:h,z:64,r:3,t,n:k});step()}};
for(const m of['lava','water','sand','dirt','mud']){S.clear();pour(T[m],80,m=='sand'||m=='dirt'?24:12);console.log(m,'poured: settles in',until(3000),stat(T[m]))}
S.clear();pour(T.dirt,80,24);until(500);console.log('before',stat(T.dirt));pour(T.water,60,30);const k=until(3000);console.log('wet in',k,stat(T.dirt),'|',stat(T.mud),'|',stat(T.water));
pour(T.lava,30,26);until(3000);console.log('lava on it',stat(T.dirt),'|',stat(T.mud),'| stone',count[T.stone]);
S.clear();box(20,1,20,40,40,30,T.stone);box(22,2,22,29,40,28,0);box(31,2,22,38,40,28,0);box(22,2,22,38,5,28,0);box(22,2,22,29,36,28,T.lava);const lv=(x,z)=>{let y=60;while(y>0&&typeAt(at(x,y,z))!=T.lava)y--;return y};let q=0;for(;q<3000&&Math.abs(lv(25,25)-lv(34,25))>1;q++)step();console.log('lava u-tube',lv(25,25),lv(34,25),'ticks',q);
const c=new Int32Array(22);for(const w of cell)c[w&255]++;console.log('counts',c.every((n,i)=>n==count[i]));
