// Run against Wrangler local or an explicitly selected test preview. Node 24.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
const target=process.env.V41_URL||'ws://127.0.0.1:8741';
if(!/^(ws:\/\/127\.0\.0\.1:\d+|wss:\/\/[\w-]+-riftline-relay\.officialtips527\.workers\.dev)$/.test(target))throw Error('Test servers only');
const n=Number(process.argv[2]||2);
assert(Number.isInteger(n)&&n>=2&&n<=8);
const files=['config','wire','cloud'].map(f=>readFileSync(new URL('../web/'+f+'.js',import.meta.url),'utf8')).join('\n');
function client(){
 const metrics={bytes:0,opens:0};
 const ctx={performance,metrics,crypto,atob,btoa,setTimeout,clearTimeout,localStorage:{getItem:()=>null},
   WebSocket:class extends WebSocket{
     constructor(url){
       super(target+new URL(url).pathname);metrics.opens++;metrics.ws=this;
       this.addEventListener('message',e=>metrics.bytes+=Buffer.byteLength(e.data));
     }
   }};
 const request=runInNewContext(files+'\n;const codec=RiftCodec();CloudMatch.push=v=>metrics.push?.(v);(a,d)=>CloudMatch.request(a,{...d,lootVer:codec.revision()},codec.receive)',ctx);
 return {request,metrics};
}
const all=Array.from({length:n},client),owner=all[0];
const first=await owner.request('create',{name:'Leader',mode:process.env.TEAMS?'teams':'solo',format:process.env.TEAMS?(n/2)+'v'+(n/2):'auto',rules:{bombs:true,fly:true,ammo:true},profile:{weapon:2}});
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
   const input={seq:k,fire:true,move:Math.sin(k/13+i),aim:Math.sin(k/20+i)*3,jet:k%37<14};
   if(k%45===1)Object.assign(input,{command:'use:grenade',commandId:k});
   jobs.push(c.request('sync',{...auth(c),input,riftTag:tag,echo:c.stamp,idle:prev[i]?at-prev[i]:0,fx:c.fx||0}).then(v=>{
     if(v.simTime<=seen[i])return;
     assert.equal(v.host,false);assert.equal(v.state.players.length,n);
     assert(v.state.players.every(q=>q.maxHp===250));
     if(process.env.TEAMS)for(const team of [0,1])assert.equal(v.state.players.filter(q=>q.team===team).length,n/2);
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
console.log(JSON.stringify({mode:process.env.TEAMS?"teams":"solo",target,players:n,elapsed:+elapsed.toFixed(2),ticksPerSec:+(1000*gaps.length/gaps.reduce((a,b)=>a+b,0)).toFixed(2),tickMs:stats(gaps),ticksOver50:gaps.filter(n=>n>50).length,inputToSnapshotMs:stats(lag),clientUpdateMs:stats(times.flat()),bytesPerSecond:bytes,opens:all.map(c=>c.metrics.opens),errors,shots},null,2));
await Promise.all(all.map(c=>c.request('leave',auth(c))));
assert(!errors&&shots>0&&gaps.length>400&&all.every(c=>c.metrics.opens===1));
