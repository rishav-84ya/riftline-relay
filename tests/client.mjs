import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const load=name=>readFileSync(new URL('../client/'+name+'.js',import.meta.url),'utf8');
async function test(mode,delay,errors=false){
let time=0,next=0,pending=[],max=0,applied=0,last=0,sent=0,discarded=0;
const r={round:1,latest:{},seq:0,stamp:0,lastOK:0,interval:33};
const env={LocalMatch:{mode:()=>mode},performance:{now:()=>time},Date:{now:()=>1700000000000+time},room:r,paused:false,gearQueue:[],takeInput:()=>({move:1}),auth:()=>({round:1}),scheduleSync:(rr,ms)=>{next=time+ms},requestRoom:(_,d)=>new Promise((resolve,reject)=>{pending.push({at:time+delay(++sent),resolve,reject,id:sent,d});max=Math.max(pending.length,max)}),arrive:(rr,v)=>{if(v.id<=last)throw Error('Regression');last=v.id;applied++;rr.lastOK=time;rr.latest=v.state;rr.stamp=v.stamp;rr.failures=0},clearInput(){},toast(){},gameSession:true};
const tick=Function(...Object.keys(env),`let firePulse=false,reloadPulse=false;${load('sync')};return riftTick`)(...Object.values(env));
for(time=0;time<10000;time++){
 for(const p of pending.filter(p=>p.at===time)){
   pending.splice(pending.indexOf(p),1);
   if(errors&&p.id%7===0)p.reject(Error('simulated failure'));
   else {if(p.id<last)discarded++;p.resolve({phase:'playing',id:p.id,round:1,stamp:p.at-40,state:{players:[]}})}
   for(let k=0;k<10;k++)await Promise.resolve()
 }
 if(next<=time){tick(r);for(let k=0;k<10;k++)await Promise.resolve()}
}
return {mode,sent,max,applied,discarded,last,lag:r.rtt}
}
function layoutTest(ui){
  const results=[];
  for(const [width,height] of [[320,568],[568,320],[640,360],[812,375],[960,540],[1280,720]]){
    let regions=[],label;
    const doc={createElement:()=>({style:{},offsetWidth:226,offsetHeight:19}),
      getElementById:()=>null,body:{append:x=>label=x},
      querySelectorAll:()=>regions.map(b=>({getBoundingClientRect:()=>b}))};
    const setup=Function('document','window','innerWidth','innerHeight','localStorage','paused','room',ui+'\nreturn window.RiftRate');
    const rate=setup(doc,{addEventListener(){}},width,height,{getItem:k=>k.includes('stats')?'1':'60'},false,{host:false,rtt:90});
    regions=[{left:0,right:width,width,top:0,bottom:65,height:65}];
    rate.frame(1,true);rate.frame(1010,true);
    if(label.hidden||parseFloat(label.style.top)<65)throw Error('Top controls intersect');
    const y=label.style.top;
    regions[0].bottom=height;regions[0].height=height;
    rate.frame(2020,true);
    if(!label.hidden)throw Error('Must hide in crowded layout');
    results.push([width,height,y])
  }
  for(const cap of [30,45,60,90,120,0]){
    const rate=Function('document','window','localStorage',ui+'\nreturn window.RiftRate')({getElementById:()=>null},{addEventListener(){}},{getItem:k=>k.includes('fps')?String(cap):null});
    let draws=0;
    for(let i=0;i<1200;i++)draws+=+rate.frame(i*1000/120,true);
    if(draws!==(cap||120)*10)throw Error('Cap mismatch')
  }
  return results
}
const net=await test('online',()=>100);
const lan=await test('local',()=>70);
const mixed=await test('online',n=>n%5===0?185:80);
const drops=await test('online',()=>120,true);
assert(net.applied>=295&&net.max<=5);
assert(lan.applied>=250&&lan.max<=2);
assert(mixed.discarded>50&&mixed.applied>=230);
assert(drops.applied>50);
console.table([net,lan,mixed,drops]);
console.table(layoutTest(load('ui')));
