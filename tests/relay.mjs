import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
class DurableObject { constructor(ctx,env){this.ctx=ctx;this.env=env} }
function load(name, result, fetch) {
  const src=read(name).replace(/^import .*$/gm,'').replace(/^export \{.*$/gm,'').replace('export default','const handler =').replace(/^export /gm,'');
  return Function('DurableObject','fetch',src+'\nreturn '+result)(DurableObject,fetch);
}
const Room=load('worker.js','Room');
let data=read("registry/pilots.sql");
const auth=load('accounts.js','({Accounts,accountRequest,mirror,encryptIds})',async(url,opts)=>{
  if(opts.method==='PUT'){
    const body=JSON.parse(opts.body);
    assert.equal(body.branch,'riftline-pilot-registry');
    data=atob(body.content);
    return {ok:true}
  }
  return Response.json({encoding:'base64',sha:'test',content:btoa(data)});
});
const db=new DatabaseSync(':memory:');
const sql={exec(s,...args){
  const statement=db.prepare(s);
  const rows=statement.all(...args);
  rows.toArray=()=>rows;
  return rows;
}};
async function tests({ Room, Accounts, accountRequest, mirror, encryptIds, sql, assert }) {
  const id = "f788bf93-e648-4beb-80ff-682a0497b502";
  const frames = [],closed=[];
  const socket=(host,fast=false)=>({
    deserializeAttachment:()=>({id,host,fast}), send:frame=>frames.push(frame),
    close:(code)=>closed.push(code)
  });
  let host=socket(true),guest=socket(false);
  const ctx={getWebSockets:tag=>tag==="host"?[host]:tag===id||tag==="guest"?[guest]:[]};
  const room=new Room(ctx,{});
  room.webSocketMessage(guest,"hello");
  assert(frames.pop()===JSON.stringify({from:id,msg:"hello"}),"v36 guest route");
  room.webSocketMessage(host,JSON.stringify({to:id,msg:"legacy"}));
  assert(frames.pop()==="legacy","v36 host route");
  host=socket(true,true);
  room.webSocketMessage(guest,"fast");
  assert(frames.pop()==="@"+id+"\nfast","compact guest");
  room.webSocketMessage(host,"@"+id+"\nnew");
  assert(frames.pop()==="new","compact host");
  room.webSocketMessage(host,JSON.stringify({to:"host",msg:"bad"}));
  assert(closed.pop()===1008,"invalid tag");
  room.webSocketMessage(guest,"x".repeat(200001));
  assert(closed.pop()===1009,"oversize");
  room.webSocketClose(host);
  assert(closed.pop()===4000,"host left");
  const db = new Accounts({storage:{sql,transactionSync:cb=>cb()}},{});
  const hit = (op,key="")=>db.fetch({url:"https://accounts.internal/"+op,headers:{get:()=>"Bearer "+key}});
  const created=await hit("signup"),a=await created.json();
  assert(created.status===201 && a.key.length===64 && a.session!==a.key,"signup");
  assert((await hit("login","a".repeat(64))).status===401,"bad login");
  const b=await (await hit("login",a.key)).json();
  assert(b.id===a.id&&!b.key&&b.session!==a.session,"return login");
  assert((await (await hit("me",b.session)).json()).id===a.id,"me");
  await hit("logout",b.session);
  assert((await hit("me",b.session)).status===401,"logout");
  assert((await hit("me",a.session)).status===200,"independent sessions");
  const limited=await accountRequest({url:"https://example.com/v1/account/signup",method:"POST",body:null,headers:{get:()=>"36"}},
    {AUTH_LIMIT:{limit:async()=>({success:false})}});
  assert(limited.status===429,"limit");
  const batch=await encryptIds([{id:a.id}],"ca".repeat(32));
  assert(batch[0].nonce.length===24 && batch[0].ciphertext.length===104,"sealed record");
  await mirror(batch,"TEST");
  return a;
}
const account=await tests({Room,...auth,sql,assert});
for(const value of [account.key,account.id,account.session])assert(!data.includes(value));
const check=new DatabaseSync(':memory:');
check.exec(data);
assert.equal(check.prepare('SELECT count(*) AS n FROM pilot_registry').get().n,1);
console.log('Passed relay, login, session lifecycle, throttling and public SQL checks.');
