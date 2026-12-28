'use strict';
// V41 test transport. A lobby leader has the same gameplay path as every other pilot.
const CloudMatch=(()=>{
 const defaultHost='riftline-v43-light-test-riftline-relay.officialtips527.workers.dev';
 const storage='rift43-preview',allowed=/^[a-z0-9-]{1,48}-riftline-relay\.officialtips527\.workers\.dev$/;
 let link=null,id=0,pin='';
 function host(){
   const name=localStorage.getItem(storage);
   return allowed.test(name)?name:defaultHost
 }
 function configure(raw){
   const name=raw.trim().toLowerCase().replace(/^https:\/\//,'').replace(/\/$/,'')||defaultHost;
   if(!allowed.test(name)||name.split('.')[0].length>63)return false;
   localStorage.setItem(storage,name);return true
 }
 const error=(message,status=503)=>Object.assign(Error(message),{status});
 function dispose(c,why){
   if(link===c)link=null;
   for(const p of c.pending.values())p.reject(why);
   c.pending.clear();try{c.ws.close()}catch{}
 }
 function open(code,receive){
   const ws=new WebSocket('wss://'+host()+'/v41/room/'+code);
   const c=link={ws,pending:new Map(),code};
   ws.onopen=()=>{
     c.heard=performance.now();
     // After a reconnect, transmit only the most recent movement. Retire
     // older tick promises when that snapshot arrives.
     let latest;
     for(const p of c.pending.values())if(p.tick)latest=p;else p.send();
     latest?.send()
   };
   ws.onmessage=e=>{
     c.heard=performance.now();
     const n=e.data.indexOf('\n'),rid=Number(e.data.slice(0,n)),p=c.pending.get(rid);
     if(!rid&&link===c){
       try{CloudMatch.push?.(receive(e.data.slice(n+1)))}catch(e){console.warn('V41 snapshot',e.message)}
       return
     }
     if(!p)return;
     let v;
     try{v=receive(e.data.slice(n+1))}catch{p.reject(error('Invalid V41 frame'));return}
     if(v.error){p.reject(error(v.error,v.status));return}
     if(!v.ok&&v.protocol!==41){p.reject(error('V43 server required.',403));return}
     // Resolve newest first. riftTick ignores superseded replies.
     p.resolve(v);
     if(p.tick)for(const [k,q] of c.pending)if(k<rid&&q.tick)q.resolve(v);
   };
   ws.onclose=e=>dispose(c,error(e.reason||'V43 server unavailable. Check the test preview.',[4001,4002].includes(e.code)?403:503));
   ws.onerror=()=>dispose(c,error('V41 preview unavailable. Check the server address.'));
   return c
 }
 async function request(action,data,receive){
   const fresh=action==='join'||action==='create';
   const code=action==='create'?String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000):data.code;
   if(!/^\d{6}$/.test(code))throw error('Invalid PIN.',400);
   if(fresh&&link)dispose(link,error('Changed rooms.'));
   if(action==='leave'&&(!link||link.code!==code))return {ok:true};
   if(link&&link.code!==code)throw error('Room changed.',403);
   if(link&&link.ws.readyState>=2)dispose(link,error('Reconnecting.'));
   const c=link||open(code,receive),ws=c.ws,rid=++id,tick=!!data.riftTag;
   if(tick&&(ws.bufferedAmount>24576||c.pending.size>=28))throw error('Busy',429);
   const body=JSON.stringify({...data,action,code,protocol:41,rid});
   try{
     const v=await new Promise((ok,no)=>{
       const finish=fn=>v=>{clearTimeout(timer);c.pending.delete(rid);fn(v)};
       // A late movement reply must not tear down a healthy room.
       const timer=setTimeout(()=>{
         const why=error('V43 server timed out.');
         if(tick&&ws.readyState===1&&performance.now()-c.heard<4000)p.reject(why);
         else dispose(c,why)
       },tick?(ws.readyState===0?4800:1800):8000);
       const p={tick,resolve:finish(ok),reject:finish(no),send(){
         try{ws.send(body)}catch{dispose(c,error('Network interrupted.'))}
       }};
       c.pending.set(rid,p);
       if(ws.readyState===1)p.send()
     });
     pin=code;return v
   }catch(e){
     if(fresh||e.status===403||e.status===404)dispose(c,e);
     throw e
   }finally{if(action==='leave'){pin='';dispose(c,error('Left room.'))}}
 }
 return {request,host,configure,address:()=>pin}
})();
