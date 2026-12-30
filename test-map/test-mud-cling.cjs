const S=require(process.argv[2]);const{step,count,cell,stroke}=S;const D=20,M=21;
const st=t=>{let c=0,high=0,top=0,far=0;for(let i=0;i<cell.length;i++)if((cell[i]&255)==t){c++;const y=i>>14;if(y>2)high++;top=Math.max(top,y);far=Math.max(far,Math.hypot((i&127)-64,(i>>7&127)-64))}return`${c} (above 2nd layer ${high}, top ${top}, farthest ${far.toFixed(0)})`};
const pour=(t,n,h)=>{for(let k=0;k<n;k++){stroke({x:64,y:h,z:64,r:3,t,n:k});step()}};const rest=()=>{let k=0;while(k<3000&&(k<5||S.awakeBlocks())){step();k++}return k};
S.clear();pour(D,80,24);rest();pour(M,60,28);let k=rest();console.log(process.argv[2],'mud on heap: dirt',st(D),'mud',st(M),'settled',k);
S.clear();pour(D,80,24);rest();pour(8,60,30);k=rest();console.log('  water on heap: dirt',st(D),'mud',st(M),'settled',k);
S.clear();S.put(S.at(64,41,64),M);k=0;while(k<999&&(cell[S.at(64,1,64)]&255)!=M){step();k++}console.log('  falls 40 cubes in',k);
S.clear();pour(M,80,14);k=rest();console.log('  mud on bare floor',st(M),'settled',k);
