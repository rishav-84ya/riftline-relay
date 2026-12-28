import assert from 'node:assert/strict';
import { Match, encode } from '../server/match.js';
const code='132435',m=new Match(code);
let rid=0,now=200000;
function phone(){
 const {receive}=RiftCodec();
 return {frames:[],reply(id,v,small){
   const raw=encode(id,v,small);
   assert(![...m.seats.keys()].some(k=>raw.includes(k)));
   this.frames.push(receive(raw.slice(raw.indexOf('\n')+1)));
 },end(){this.closed=true}};
}
function send(p,action,fields={}){
 return m.receive(p,{code,protocol:41,rid:++rid,action,key:p.key,round:1,...fields},now);
}
const a=phone(),b=phone();
assert.equal(send(b,'join').status,404);
assert.equal(send(a,'create',{mode:'tdm',format:'1v1',name:'One',rules:{ammo:true,bombs:true}}).host,true);
assert.equal(send(a,'start').status,409);
assert.equal(send(b,'join',{name:'Two'}).host,false);
assert.equal(send(phone(),'join').status,409);
assert.equal(send(b,'start').status,403);
assert.equal(send(b,'configure',{mode:'solo'}).status,403);
assert.equal(send(b,'sync',{key:a.key}).status,403);
assert.equal(send(a,'start').host,false);
const r=m.world,[p,q]=r.players.values();
assert.notEqual(p.team,q.team);
const tick=ms=>{now+=ms;m.tick(now)};
for(let i=0;i<78;i++)tick(100/3);
const input=(s,k,i)=>send(s,'sync',{riftTag:k,echo:s.frames.at(-1)?.stamp,input:{seq:k,...i}});
const start=r.now;
assert.equal(input(b,2,{move:99,hp:99999,x:50000,fire:true,aim:0,commandId:1,command:'use:grenade'}),null);
assert.equal(input(b,1,{move:-1}).status,429);
assert.equal(r.now,start);
tick(34);
assert(q.x<50000&&q.hp===250&&q.maxHp===250&&q.input.move===1);
assert.equal(q.commandAck,1);assert.equal(r.devices.length,1);
assert.equal(b.frames.at(-1).state.ack,2);
assert(q.shotSeq>0);
input(b,3,{commandId:1,command:'use:grenade'});tick(34);
assert.equal(r.devices.length,1);
const n=b.frames.length;
tick(34);assert.equal(b.frames.length,n+1);
tick(370);assert.equal(q.input.fire,undefined);
console.log('PASS roles, capacity, clock ownership, command deduplication, stale inputs, firing, unsolicited snapshots, stale control release');
const seat=a.key;
m.close(a,now);tick(1000);
const replacement=phone();
assert.equal(send(replacement,'sync',{key:seat}).state.players[0].name,'One');
assert(!p.bot);
m.close(replacement,now);q.kills=2;p.kills=5;
for(let i=0;i<155;i++){input(b,10+i,{});tick(34)}
assert(p.bot&&p.kills===5&&q.kills===2&&m.owner===q);
assert.equal(send(phone(),'sync',{key:seat}).status,403);
assert.equal(b.frames.at(-1).state.takeovers[0].name,'One');
for(let i=0;i<36;i++)tick(33);
assert(p.brain||p.dead);
r.winner='Draw';r.reset=.01;tick(34);
assert.equal(send(b,'sync').host,true);assert.equal(r.players.size,1);
assert.equal(send(b,'leave').ok,true);assert(!m.world);
console.log('PASS resume, creator disconnect, bot AI, score retention, expired token, lobby transfer and empty room cleanup');
for(let index=0;index<SkyfallConfig.maps.length;index++){
 for(const mode of ['solo','tdm']){
  const h=phone(),g=phone();
  send(h,'create',{mode,mapIndex:index,format:'1v1',profile:{weapon:12}});
  send(g,'join');send(h,'start');
  const room=m.world;
  assert.equal(room.mapIndex,index);
  assert.equal(room.map.width,(mode==='tdm'?SkyfallConfig.maps[index].tdm:SkyfallConfig.maps[index]).width);
  send(h,'leave');
  for(let i=0;i<110;i++){input(g,i+1,{fire:true,move:.5,jet:true,aim:1});tick(34)}
  assert.equal(g.frames.at(-1).state.players.length,2);
  assert(g.frames.at(-1).state.players.every(x=>Number.isFinite(x.x+x.y)));
  send(g,'leave');
 }
}
console.log('PASS',SkyfallConfig.maps.length*2,'authoritative solo and TDM maps with creator replaced by bot');

// Withhold one player's echo. Inputs and peers must continue to progress.
const v=phone(),w=phone();
send(v,'create',{mode:'solo'});send(w,'join');send(v,'start');
for(let i=1;i<=60;i++){
 send(v,'sync',{riftTag:i,input:{seq:i,move:1}});
 input(w,i,{});tick(33);
}
assert(v.frames.length<=12&&w.frames.length===60);
const last=v.frames.length;
input(v,61,{});tick(34);
assert.equal(v.frames.length,last+1);
assert.equal(v.frames.at(-1).simTime,now);
console.log('PASS slow recipient bounded, unaffected peer, newest state on recovery');
