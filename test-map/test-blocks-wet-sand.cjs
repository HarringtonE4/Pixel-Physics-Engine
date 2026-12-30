const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{step,count,cell,stroke,place,at,typeAt}=S;const W=22;
const st=t=>{let c=0,top=0,x0=999,x1=0;for(let i=0;i<cell.length;i++)if((cell[i]&255)==t){c++;top=Math.max(top,i>>14);x0=Math.min(x0,i&127);x1=Math.max(x1,i&127)}return`${S.NAMES[t]} ${c} top ${top} wide ${x1-x0+1}`};
const pour=(t,n,h)=>{for(let k=0;k<n;k++){stroke({x:64,y:h,z:64,r:3,t,n:k});step()}};const rest=(m=1500)=>{let k=0;while(k<m&&(k<5||S.awakeBlocks())){step();k++}return k};
S.clear();pour(W,80,30);let k=rest();console.log('wet sand poured',st(W),'settled',k);
S.clear();pour(4,80,24);rest();const a=st(4);pour(8,60,30);k=rest();console.log('sand',a,'+ water:',st(4),'|',st(W),'|',st(8),'settled',k);
const B=(x,y,z,w,h,d,t,loose)=>place({x,y,z,w,h,d,t,loose});
for(const loose of[false,true]){S.clear();
 // posts, a roof of planks, a pane
 const ok=[[50,50],[64,50],[50,60],[64,60]].map(([x,z])=>B(x,1,z,2,16,2,3,loose));for(const z of[49,53,57,61])ok.push(B(50,17,z,16,1,4,3,loose));ok.push(B(54,1,50,8,8,1,19,loose));ok.push(B(54,18,53,8,4,4,2,loose));ok.push(B(54,18,53,8,4,4,2,loose));
 k=rest();console.log(loose?'loose':'glued','house placed',ok.map(v=>+v).join(''),st(3),st(2),st(19),'settled',k,'bodies',S.bodyList().length,'pieces',S.chunkList().length);
 for(let y=1;y<17;y++)for(let z=60;z<62;z++)for(let x=50;x<52;x++)S.put(at(x,y,z),0);k=rest();console.log('  one post erased:',st(3),st(2),'settled',k)}
S.clear();for(let y=0;y<8;y++)B(60,1+y*4,60,8,4,4,2,true);k=rest();const s=st(2);S.stroke({x:60,y:3,z:62,r:4,t:0,erase:true,n:0});k=rest();console.log('loose stack of 8',s,'after a bite at the foot',st(2),'settled',k);
S.clear();S.box(30,1,30,90,12,90,2);S.box(32,2,32,88,12,88,0);S.box(32,2,32,88,8,88,8);const w=count[8];B(50,2,50,8,4,4,2,true);B(60,4,50,16,1,4,3,true);k=rest();console.log('block and plank in water: water',w,count[8],st(3),'settled',k);
S.clear();B(60,30,60,16,1,4,3,true);B(80,30,60,8,8,1,19,true);k=rest();console.log('dropped plank and pane',st(3),st(19),'settled',k);
const c=new Int32Array(23);for(const v of cell)c[v&255]++;console.log('counts',c.every((n,i)=>n==count[i]));
