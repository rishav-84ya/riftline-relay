import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Match,encode} from '../server/match.js';
const cfg=readFileSync(new URL('../web/config.js',import.meta.url),'utf8');
const data=cfg.slice(cfg.indexOf('const maps='),cfg.indexOf('const equipment='));
assert.equal(createHash('sha256').update(data).digest('hex'),'2aa5e005e3b98899e27d965edc1dcadf322d2052f73a5ead4f2671af01146f6c');
const {baseOf,activeIds,arsenal}=SkyfallConfig;
assert.equal(new Set(arsenal.map(f=>f.base)).size,20);
assert.equal(activeIds.size,128);
assert(!activeIds.has(48)&&!activeIds.has(132));
for(const allGuns of [false,true]){
 const code='492422',m=new Match(code);
 let now=900000,rid=0;
 const phone=()=>{
  const {receive}=RiftCodec();
  return {reply(id,v,small){const s=encode(id,v,small);this.last=receive(s.slice(s.indexOf('\n')+1))},end(){}}
 };
 const a=phone(),b=phone();
 const send=(socket,action,data={})=>m.receive(socket,{rid:++rid,action,code,protocol:41,round:1,key:socket.key,...data},now);
 send(a,'create',{mode:'teams',format:'1v1',rules:{allGuns,guns:3},profile:{weapon:132,secondary:48}});
 send(b,'join',{profile:{weapon:98,secondary:2}});
 send(a,'start');
 const [x,y]=m.world.players.values();
 const tick=()=>m.tick(now+=34);
 for(let n=0;n<80;n++)tick();
 assert(activeIds.has(x.weapon)&&activeIds.has(x.spare));
 const input=(seq,command)=>{send(b,'sync',{riftTag:seq+1,input:{command,seq:seq+1,commandId:seq}});tick()};
 assert.equal(y.weapon,98);
 send(a,"sync",{riftTag:1,input:{seq:1}});send(b,"sync",{riftTag:1,input:{seq:1}});tick();
 if(allGuns){
  const held=[y.weapon,y.spare,...y.reserve.map(v=>v.weapon)];
  assert.equal(held.length,20);assert.equal(new Set(held.map(baseOf)).size,20);
  input(1,'equip6');assert.equal(y.weapon,6);
  input(2,'equip97');assert.equal(y.weapon,98);
 }else{
  assert.deepEqual(b.last.state.players[0].extraSlots,[0]);
  assert(!a.last.state.players[1].extraSlots);
  input(1,'slot2');assert.equal(y.weapon,0);
  input(2,'slot0');assert.equal(y.weapon,98);
  const before=y.weapon;
  input(3,'preset48:129');assert.equal(y.weapon,before);
  m.world.items=[{kind:'gun',id:'test',x:y.x,y:y.y,weapon:121,ammo:4,life:10}];
  input(4,'pickup');assert.equal(y.weapon,121);
 }
}
console.log('PASS V41.1 map bytes, 20 unique families, EVO switching, slot privacy, retired IDs and ground pickup on the server');
