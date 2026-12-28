// Run against Wrangler local or an explicitly selected test preview. Node 24.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {controller} from './sticks41.mjs';
const target='ws://127.0.0.1:8741',n=2;
const trial=Number(process.argv[2]);
assert([1,2].includes(trial));
// Model two ordered network paths on loopback. A delayed packet cannot be
// overtaken by later packets on the same WebSocket.
function lane(pilot){
 let deadline=0,i=0;
 const queue=[];
 function drain(){
  while(queue.length&&queue[0].at<=performance.now())queue.shift().fn();
  if(queue.length)setTimeout(drain,Math.max(1,queue[0].at-performance.now()));
 }
 return fn=>{
  const now=performance.now();i++;
  const delay=trial===1?45+pilot*5:50+pilot*10+[0,15,0,4,20,6][i%6]+(i%57===0?125:0);
  deadline=Math.max(now+delay,deadline+.1);
  queue.push({at:deadline,fn});
  if(queue.length===1)setTimeout(drain,deadline-now)
 }
}
const files=['config','wire','cloud'].map(f=>readFileSync(new URL('../web/'+f+'.js',import.meta.url),'utf8')).join('\n');
function client(_,slot){
 const up=lane(slot),down=lane(slot);
 const metrics={bytes:0,opens:0};
 const ctx={performance,metrics,crypto,atob,btoa,setTimeout,clearTimeout,localStorage:{getItem:()=>null},
   WebSocket:class {
     constructor(url){
       const ws=this.ws=new WebSocket(target+new URL(url).pathname);
       metrics.opens++;
       ws.onmessage=e=>down(()=>{metrics.bytes+=Buffer.byteLength(e.data);this.onmessage?.(e)});
       ws.onopen=e=>this.onopen?.(e);
       ws.onclose=e=>down(()=>this.onclose?.(e));
       ws.onerror=e=>this.onerror?.(e);
     }
     get readyState(){return this.ws.readyState}
     get bufferedAmount(){return this.ws.bufferedAmount}
     send(body){up(()=>{if(this.ws.readyState===1)this.ws.send(body)})}
     close(){this.ws.close()}
   }};
 const request=runInNewContext(files+'\n;const codec=RiftCodec();CloudMatch.push=v=>metrics.push?.(v);(a,d)=>CloudMatch.request(a,{...d,lootVer:codec.revision()},codec.receive)',ctx);
 return {request,metrics,stick:controller(),slot};
}
const all=Array.from({length:n},client);if(trial===2)all.reverse();const owner=all[0];
const first=await owner.request('create',{name:'Leader',mode:'solo',rules:{bombs:true,fly:true,playerHP:1000,ammo:true},profile:{weapon:2}});
const pin=first.code;
owner.key=first.key;
const auth=c=>({code:pin,key:c.key,round:1});
// Maintain lobby seats while the remaining WebSocket handshakes complete,
// just like the application's waiting screen.
const lobby=setInterval(()=>{
  for(const c of all)if(c.key)c.request('sync',{...auth(c),round:0}).catch(()=>{});
},500);
try{
 await Promise.all(all.slice(1).map(async(c,k)=>{
   const i=k+1;
   c.key=(await c.request('join',{code:pin,name:'Guest'+i,profile:{weapon:i%8}})).key;
 }));
}finally{clearInterval(lobby)}
const start=await owner.request('start',auth(owner));
assert.equal(start.host,false);
const keep=setInterval(()=>{for(const c of all)c.request('sync',auth(c)).catch(()=>{})},450);
await sleep(2750);clearInterval(keep);
const warm=(await owner.request('timing',auth(owner))).periods.length;
let seq=0, tag=Date.now(),before=performance.now(),errors=0,shots=0;
const lag=[],jobs=[],seen=all.map(()=>0),times=all.map(()=>[]),prev=all.map(()=>0);
all.forEach((c,i)=>{
 c.metrics.bytes=0;
 c.metrics.push=v=>{
  if(v.simTime<=seen[i])return;
  const t=performance.now();
  if(prev[i])times[i].push(t-prev[i]);
  prev[i]=t;seen[i]=v.simTime;c.stamp=v.stamp;
  for(const e of v.state.effects)c.fx=Math.max(c.fx||0,e.id);
 };
});
function send(){
 const k=++seq;tag++;
 for(const [i,c] of all.entries()){
   const at=performance.now();
   const a=c.stick;
   a.stick(false,.85*Math.sin(k/13+c.slot),k%37<14?-.68:0);
   a.aim(Math.sin(k/20+c.slot)*3+.012*Math.sin(k*3.7),1);
   a.tick(60);
   const input={...a.tick(60),seq:k};
   assert(Math.abs(input.move)<=.821&&Math.abs(input.aim)<=Math.PI);
   if(k%45===1)Object.assign(input,{command:'use:grenade',commandId:k});
   jobs.push(c.request('sync',{...auth(c),input,riftTag:tag,echo:c.stamp,idle:prev[i]?at-prev[i]:0,fx:c.fx||0}).then(v=>{
     if(v.simTime<=seen[i])return;
     assert.equal(v.host,false);assert.equal(v.state.players.length,n);
     assert.equal(v.state.players[0].id,'you');
     const t=performance.now();
     if(prev[i])times[i].push(t-prev[i]);
     prev[i]=t;seen[i]=v.simTime;c.stamp=v.stamp;lag.push(t-at);
     if(v.state.players[0].shotSeq>0)shots++;
     for(const e of v.state.effects)c.fx=Math.max(c.fx||0,e.id);
   }).catch(e=>{if(!errors++)console.error(e)}));
 }
}
const timer=setInterval(send,33);
await sleep(16000);clearInterval(timer);await Promise.all(jobs);
const elapsed=(performance.now()-before)/1000;
const bytes=all.map(c=>Math.round(c.metrics.bytes/elapsed));
const gaps=(await owner.request('timing',auth(owner))).periods.slice(warm);
function stats(a){
 const v=[...a].sort((x,y)=>x-y);
 const q=k=>+v[Math.ceil(v.length*k)-1].toFixed(2);
 return {n:v.length,median:q(.5),p95:q(.95),p99:q(.99),max:q(1)};
}
console.log(JSON.stringify({trial,creator:owner.slot,target,players:n,elapsed:+elapsed.toFixed(2),ticksPerSec:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(2),tickMs:stats(gaps),ticksOver50:gaps.filter(n=>n>50).length,inputToSnapshotMs:stats(lag),clientUpdateMs:stats(times.flat()),creatorGap:stats(times[0]),joinerGap:stats(times[1]),bytesPerSecond:bytes,opens:all.map(c=>c.metrics.opens),errors,shots},null,2));
await Promise.all(all.map(c=>c.request('leave',auth(c))));
assert(!errors&&shots>0&&gaps.length>400&&all.every(c=>c.metrics.opens===1));
