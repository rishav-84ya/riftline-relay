import assert from 'node:assert/strict';
import {Match} from '../server/match.js';
for(const mode of ['teams','solo']){
 const code='567896',m=new Match(code);let now=1e6,id=0;
 const peers=Array.from({length:9},()=>({frames:[],reply(_,v){if(v.state)this.frames.push(v)},end(){}}));
 const call=(p,action,args={})=>m.receive(p,{code,protocol:41,action,key:p.key,rid:++id,round:1,...args},now);
 for(const format of ['5v5','1v1v1','4v3'])assert.equal(call(peers[0],'create',{mode:'teams',format}).status,400);
 call(peers[0],'create',{mode,format:mode==='teams'?'4v4':'auto',rules:{maxPlayers:10}});
 for(const p of peers.slice(1,8))call(p,'join');
 assert.equal(m.world.players.size,8);assert.equal(call(peers[8],'join').status,409);
 call(peers[0],'start');
 for(let k=1;k<=180;k++){
  now+=1000/30;
  for(const p of peers.slice(0,8))call(p,'sync',{riftTag:k,echo:p.frames.at(-1)?.stamp,input:{seq:k,fire:k===180,move:k===180?1:0}});
  m.tick(now)
 }
 for(const p of peers.slice(0,8)){
  assert.equal(p.frames.length,90);
  const list=p.frames.at(-1).state.players;
  assert.equal(list.length,8);assert(list.every(q=>q.hp===250&&q.maxHp===250));
  if(mode==='teams')for(const t of [0,1])assert.equal(list.filter(q=>q.team===t).length,4)
 }
 now+=170;m.tick(now);for(const p of m.world.players.values()){assert(!p.input.fire);assert(!p.input.move)}
 console.log('PASS',mode,'8 seats, 250 HP, 9th denied, invalid teams rejected, 90 snapshots per client, held inputs released')
}
