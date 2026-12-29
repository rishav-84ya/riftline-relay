import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Match } from '../server/match.js';
const code='123456';
for (const elapsed of [5000,5001]) {
  const m=new Match(code);
  const host={end(){}}, guest={end(){}}, resume={end(){}};
  let rid=0;
  const call=(peer,action,time,key=peer.key)=>m.receive(peer,
    {protocol:41,code,action,key,rid:++rid,mode:'solo',rules:{maxPlayers:2}},time);
  call(host,'create',10000);
  call(guest,'join',10000);
  m.close(guest,10100);
  // No housekeeping tick before this request.
  const result=call(resume,'sync',10100+elapsed,guest.key);
  if(elapsed===5000) assert.equal(resume.key,guest.key);
  else {
    assert.equal(result.status,403);
    assert(call({end(){}},'join',15102).key);
  }
}
const read=p=>readFileSync(p,'utf8');
const host=read('web/cloud.js').match(/defaultHost='([^']+)'/)[1];
const src=read('worker.js').replace(/^import .*$/gm,'').replace(/^export \{.*$/gm,'')
  .replace('export default','const handler =').replace(/^export /gm,'');
const worker=Function('DurableObject',src+'\nreturn handler')(class {});
const get=(path,h=host,headers={})=>worker.fetch(new Request('https://'+h+path,{headers}),{
  MATCHES41:{idFromName:pin=>pin,get:pin=>({fetch:()=>new Response(pin)})}
});
const info=await (await get('/v41/health')).json();
assert.deepEqual([info.build,info.protocol,info.maxPlayers],[44,41,8]);
assert.equal((await get('/v41/health','riftline-relay.officialtips527.workers.dev')).status,403);
assert.equal((await get('/v41/room/12345')).status,404);
assert.equal((await get('/v41/room/'+code)).status,426);
assert.equal(await (await get('/v41/room/'+code,host,{Upgrade:'websocket'})).text(),code);
console.log('PASS reconnect deadlines, lobby capacity, V44 preview routing and protocol');
