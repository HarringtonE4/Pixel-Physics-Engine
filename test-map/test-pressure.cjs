const S=require('./sim.js');const T=Object.fromEntries(S.NAMES.map((n,i)=>[n,i]));const{box,step,at,count,typeAt}=S;
const lv=(x,z,t=T.water)=>{let y=60;while(y>0&&typeAt(at(x,y,z))!=t)y--;return y};
const until=(f,m)=>{let k=0;while(k<m&&!f()){step();k++}return k};
S.buildMap();const w0=count[T.water];const tr=[];for(let k=0;k<900;k++){if(k%60==0)tr.push([lv(53,13),lv(62,13),lv(69,13)].join('/'));step()}console.log('tanks each second',tr.join(' '),'end',lv(53,13),lv(62,13),lv(69,13),'water',w0,count[T.water],'awake',S.awakeBlocks());
// U tube
S.clear();box(20,1,20,40,40,30,T.stone);box(22,2,22,29,40,28,0);box(31,2,22,38,40,28,0);box(22,2,22,38,5,28,0);box(22,2,22,29,36,28,T.water);const u0=count[T.water];let k=until(()=>S.awakeBlocks()==0,3000);console.log('u-tube left',lv(25,25),'right',lv(34,25),'ticks',k,'water',u0,count[T.water]);
// long 1-wide pipe
S.clear();box(20,1,20,90,5,24,T.stone);box(22,2,22,88,3,23,0);box(18,1,18,28,30,28,T.stone);box(19,5,19,27,30,27,0);box(80,1,18,90,30,28,T.stone);box(81,5,19,89,30,27,0);box(22,2,22,88,3,23,0);box(22,2,22,23,5,23,0);box(87,2,22,88,5,23,0);const p0=count[T.water];box(19,5,19,27,26,27,T.water);k=until(()=>S.awakeBlocks()==0,4000);console.log('60-long thin pipe: left',lv(24,24),'right',lv(84,24),'ticks',k,'water',count[T.water]);
// stream from high tank must not teleport
S.clear();box(20,30,20,40,45,40,T.stone);box(21,31,21,39,45,39,0);box(20,1,20,22,30,22,T.stone);box(21,31,21,39,44,39,T.water);box(39,32,30,40,33,31,0);let a=[];for(let i=0;i<5;i++){a.push(lv(25,25));for(let j=0;j<60;j++)step()}console.log('leaking tank level each second',a.join(' '));
S.clear();let t=performance.now(),mx=0;box(5,1,5,120,3,120,T.stone);box(5,3,5,120,30,120,T.stone);box(7,3,7,118,30,118,0);box(7,3,7,60,28,118,T.water);const X=[];for(let i=0;i<300;i++){const q=performance.now();step();X.push(performance.now()-q)}X.sort((a,b)=>a-b);console.log('147k dam break median',X[150].toFixed(0),'p95',X[285].toFixed(0),'max',X[299].toFixed(0),'levels',lv(10,60),lv(115,60));
