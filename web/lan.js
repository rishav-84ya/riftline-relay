'use strict';
// Only offline LAN rooms run a phone-hosted world. Online actions use CloudMatch.
const LocalMatch=(()=>{
 const E=SkyfallLocal.online,S=SkyfallConfig.squads,teamModes=new Set(['teams','tdm','royal','teamSurvival']);
 let parked=false,parkUI,revision=0,priorLoot=[],lastCheck=0;
 let world,hostKey,controls,addresses,clientIP='',counter=0,hostTimer;
 function stopClock(){clearInterval(hostTimer);hostTimer=undefined}
 function finish(){
   stopClock();world=null;parked=false;DirectLAN.clear();
   if(netMode==='local')Phone.stopHost();
   parkUI?.close();parkUI?.remove();parkUI=null
 }
 function replaceWithBot(r,p,now){
   if(p.bot)return;
   const name=p.name,seat=p.secret;
   delete controls[seat];delete p.secret;
   DirectLAN.forget(seat);
   // Keep the player's identity, current life, score, equipment and team.
   Object.assign(p,{bot:true,name:'BOT · '+name.slice(0,12),input:{},think:0,brain:null,seen:null,trigger:false,buffer:0,latency:0});
   const notices=r.takeovers||(r.takeovers=[]);
   notices.push({id:p.voiceId,name,at:now})
 }
 function park(r,p,now){
   replaceWithBot(r,p,now);parked=true;
   const box=parkUI=document.createElement('dialog');
   box.style.cssText='margin:auto;max-width:min(88vw,420px);border:1px solid #5285a0;border-radius:16px;padding:22px;background:#0b1b2b;color:white;font:16px/1.5 sans-serif';
   box.innerHTML='<strong>Bot playing in your place</strong><p>Your phone is still hosting. Keep the game open until the round ends so your friends can finish.</p><button class="plate">End match for everyone</button>';
   box.oncancel=e=>e.preventDefault();
   box.querySelector('button').onclick=finish;
   document.body.append(box);box.showModal()
 }
 function reap(r,now){
   if(now-lastCheck<200)return;
   lastCheck=now;
   if(!r.winner)for(const p of r.players.values()){
     if(!p.bot&&p.secret!==hostKey&&now-p.last>(netMode==='local'?3500:8500))replaceWithBot(r,p,now)
   }
 }
 function tickWorld(){
   const r=world;if(!r)return;
   if(r.stage==='playing'){
     const now=Date.now();reap(r,now);
     r.peakStep=Math.max(r.peakStep||0,now-r.now);
     if(now-r.now>=9)E.advance(r,controls,now)
   }
   if(parked&&(r.stage!=='playing'||![...r.players.values()].some(p=>!p.bot)))finish()
 }
 function startClock(){stopClock();hostTimer=setInterval(tickWorld,16)}
 const pending=new Map();
 const fail=(error,status=409)=>({error,status});
 let netMode='online';
 function handle(d,local=false){
  const now=Date.now();
  if(!world||!d||d.code!==world.code)return fail('Check the room PIN.',404);
  const r=world;
  const list=()=>Array.from(r.players.values());
  let fixed=['teams','tdm','royal','teamSurvival'].includes(r.mode)&&r.format!=='auto';
  let sizes=S.sizes(r.format),limit=fixed?S.total(r.format):r.rules.maxPlayers;
  const vacancy=t=>list().filter(p=>p.squad===t).length<sizes[t];
  if(fixed)for(const q of list())if(q.squad==null)q.squad=sizes.findIndex((_,t)=>vacancy(t));
  function remove(p){
   DirectLAN.forget(p.secret);r.players.delete(p.id);delete controls[p.secret];
   r.bullets=r.bullets.filter(b=>b.owner!==p.id);
   r.devices=r.devices.filter(b=>b.owner!==p.id);
  }
  if(r.stage==='waiting'){
   for(const q of list())if(q.bot||q.secret!==hostKey&&now-q.last>45000)remove(q)
  }else reap(r,now);
  if(r.stage==='playing'&&(r.players.size<2||['teams','tdm','royal','teamSurvival'].includes(r.mode)&&new Set(list().map(q=>q.team)).size<2))r.stage='waiting';
  let p=list().find(q=>!q.bot&&q.secret===d.key);
  let joining=false;
  if(d.action==='join'){
   if(r.stage!=='waiting')return fail('Match in progress.');
   if(r.players.size>=limit)return fail('Room full.');
   p=E.addPilot(r,{name:d.name,profile:d.profile||{}},Phone.token(),now);joining=true;if(fixed)p.squad=sizes.findIndex((_,t)=>vacancy(t))
  }
  if(!p||(!local&&p.secret===hostKey))return fail('Join the room again.',403);
  p.last=now;
  if(d.action==='leave'){
   if(r.stage==='playing'&&!r.winner){
    if(local){
     if(list().some(q=>q!==p&&!q.bot))park(r,p,now);else finish()
    }else replaceWithBot(r,p,now)
   }else if(local)finish();else remove(p);
   return {ok:true}
  }
  if(d.action==='start'){
   if(!local||p.secret!==hostKey)return fail('Host only.',403);
   if(r.players.size<(fixed?limit:2))return fail('Waiting for more players.');
   if(r.stage==='waiting'){controls=Object.create(null);r.takeovers=[];priorLoot=[];revision++;E.startRound(r,now)}
  }
  if(d.action==='configure'){
   if(!local||p.secret!==hostKey)return fail('Host only.',403);
   if(r.stage!=='waiting')return fail('Room settings are locked after the match starts.');
   const nextMode=['teams','tdm','royal','teamSurvival'].includes(d.mode)?d.mode:'solo';
   const nextFormat=teamModes.has(nextMode)?d.format==='auto'?'2v2':S.sizes(d.format).join('v'):'auto';
   const requestedLimit=Number(d.rules?.maxPlayers),nextLimit=teamModes.has(nextMode)?S.total(nextFormat):Number.isInteger(requestedLimit)?Math.max(2,Math.min(8,requestedLimit)):8;
   if(r.players.size>nextLimit)return fail('Room has '+r.players.size+' players. Increase its capacity before applying these rules.');
   E.configureOnline(r,d);
   fixed=['teams','tdm','royal','teamSurvival'].includes(r.mode)&&r.format!=='auto';
   sizes=S.sizes(r.format);limit=fixed?S.total(r.format):r.rules.maxPlayers
  }
  if(d.action==='sync'){
   // Step with the previous input before accepting a different direction.
   // New controls must not be applied retroactively to the entire stalled interval.
   if(r.stage==='playing'&&now-r.now>=9)E.advance(r,controls,now);
   const gated=Number.isSafeInteger(d.riftTag)&&!local&&r.stage==='playing'&&d.round===r.round;
   if(gated&&p.lastRiftTag>=d.riftTag&&p.lastRiftRound===r.round){
     d={...d,round:null,input:{},echo:null}
   }else if(gated){p.lastRiftTag=d.riftTag;p.lastRiftRound=r.round}
   const stamps=p.riftStamps||(p.riftStamps=[]);
   // A full team requires consent from a member requesting the reverse move.
   const t=d.pick;
   if(fixed&&r.stage==='waiting'&&Number.isInteger(t)&&t>=0&&t<sizes.length){
    if(t===p.squad)delete p.wants;
    else if(vacancy(t)){p.squad=t;delete p.wants}
    else{
     const peer=list().find(q=>q.squad===t&&q.wants===p.squad);
     if(peer){peer.squad=p.squad;p.squad=t;delete peer.wants;delete p.wants}
     else p.wants=t
    }
   }
   // The previous timestamp was minted by this host. Subtract the client's idle
   // time between polls, clamp outliers, and smooth before compensating shots.
   if(!local&&p.stamp&&stamps.includes(d.echo)){
    const delay=now-d.echo-Math.min(65,Math.max(0,Number(d.idle)||0));
    if(delay>=0&&delay<350)p.latency=Math.min(200,p.latency==null?delay:p.latency*.78+delay*.22)
   }
   p.stamp=now;stamps.push(now);if(stamps.length>20)stamps.shift();
   const i=d.input||{},old=controls[p.secret];
   const pending=old&&old.round===d.round&&old.at>r.now&&now-old.at<120;
   for(const type of ['fire','reload']){
     const edge=type+'Edge',value=i[edge];
     if(d.round===r.round&&Number.isSafeInteger(value)&&value>(p[edge]||0)){
       p[edge]=value;i[type]=true
     }
   }
   if(d.round===r.round&&!(old?.round===r.round&&Number.isSafeInteger(d.riftTag)&&old.tag>d.riftTag))controls[p.secret]={tag:d.riftTag,at:now,round:d.round,seq:Number.isSafeInteger(i.seq)?i.seq:0,
    autoLoot:i.autoLoot===true,autoReload:i.autoReload!==false,move:Number(i.move)||0,jet:i.jet===true,thrust:i.thrust,drop:i.drop===true,fire:i.fire===true||!!(pending&&old.fire),
    reload:i.reload===true||!!(pending&&old.reload),aim:Number.isFinite(i.aim)?i.aim:null,
    command:typeof i.command==='string'?i.command.slice(0,20):'',commandId:i.commandId};
  }
  if(r.stage==='playing'&&now-r.now>=9)E.advance(r,controls,now);
  const v={protocol:42,stamp:p.stamp,rules:r.rules,format:r.format,uniforms:r.uniforms,limit,code:r.code,host:p.secret===hostKey,
   mapIndex:r.mapIndex,mode:r.mode,phase:r.stage,round:r.round,addresses,
   roster:r.stage==='playing'?undefined:list().map((q,i)=>({name:q.name,person:q.person,wants:q.wants,hair:q.hair,dye:q.dye,skin:q.skin,face:q.face,bag:q.bag,helmet:q.helmet,suit:q.suit,
    color:q.color,weapon:0,me:p===q,host:q.secret===hostKey,
    team:r.stage==='playing'?q.team:fixed?q.squad:i%2}))};
  if(joining||d.action==='create')v.key=p.secret;

  if(!local&&d.offer38)
    v.answer38=DirectLAN.signal(p.secret,d.offer38,false);
  if(r.stage==='playing'){
   const s=v.state=E.snapshot(r,p);
   v.simTime=r.now;
   // Measured by the host clock. No wall-clock synchronisation is needed.
   v.tickGap=r.peakStep||0;
   if(!local&&d.riftTag)r.peakStep=0;
   if(r.takeovers?.length)s.takeovers=r.takeovers.filter(x=>now-x.at<6500);
   if(!local&&d.v38===1){
    // Only omit loot after this guest explicitly acknowledged the same revision.
    // Items move during spawn, but usually remain still for hundreds of updates.
    const a=s.items;
    let changed=a.length!==priorLoot.length;
    for(let i=0;!changed&&i<a.length;i++){
     const prev=priorLoot[i],obj=a[i];
     changed=prev.id!==obj.id||prev.x!==obj.x||prev.ground!==!!obj.ground||prev.ammo!==obj.ammo||obj.ground&&prev.y!==obj.y
    }
    if(changed){
     priorLoot=a.map(({id,x,y,ammo,ground})=>({id,x,y,ammo,ground:!!ground}));revision++
    }
    s.lootVer=revision;
    if(d.lootVer===revision){
      // Preserve reliable loot snapshots while sending only moving heights
      // between revisions. Index against the filtered list used by wire().
      const motion=[];let i=0;
      for(const item of a){
        if(s.rules.allGuns&&item.kind==='gun')continue;
        if(!item.ground)motion.push(i,Math.round(item.y*10));
        i++
      }
      if(motion.length)s.air=motion;
      s.items=null
    }
    if(d.round===r.round&&d.riftTag){
     delete v.rules;delete v.addresses;delete v.uniforms;
     // Only omit one-shot effects that this guest has drawn already. Area
     // effects keep their lifetime, and other guests keep independent acks.
     if(d.v39===1&&Number.isSafeInteger(d.fx)&&d.fx>0)
       s.effects=s.effects.filter(e=>e.id>d.fx||e.kind==='puff'||e.kind==='blast'||e.kind==='heal')
    }
   }
  }
  return v
 }
 const codec=RiftCodec(),{wire,receive}=codec;
 window.receiveLan=(raw,busy=false)=>{
  try{
   const d=JSON.parse(raw);
   if(d.action==='join'&&d.protocol!==42)return JSON.stringify(fail('Install the same Riftline build on all phones.'));
   if(!['join','leave','sync'].includes(d.action))return JSON.stringify(fail('Unknown action',403));
   const v=handle(d);
   if(busy&&d.riftTag&&v.state)return JSON.stringify(fail('Network busy',429));
   return wire(v,d.v39===1&&d.riftTag&&v.phase==='playing'&&d.round===v.round)
  }catch(e){return JSON.stringify(fail('Invalid request'))}
 };
 window.lanReply=(id,raw)=>{
  const ok=pending.get(id);if(!ok)return;
  pending.delete(id);try{ok(receive(raw))}catch{ok(fail('Invalid host reply.'))}
 };
 async function request(action,data){
  if(parked)throw Error('Your phone is still hosting a match.');
  if(action==='join'||action==='create'){DirectLAN.clear();codec.clear()}
  if(netMode==='online')return CloudMatch.request(action,{...data,lootVer:codec.revision()},receive);
  if(action==='sync'&&!world){
    data={...data,v38:1,v39:1,lootVer:codec.revision(),offer38:DirectLAN.offer()}
  }
  if(action==='create'){
   world=null;
   addresses=Phone.host();if(!addresses)throw Error('Turn on hotspot or connect to Wi-Fi first.');
   const pin=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
   hostKey=Phone.token();world=E.createOnline(pin,data.mapIndex,data.mode,Date.now(),data.rules);
   controls=Object.create(null);
   if(data.mode==='tdm'||data.mode==='teams'){world.format=data.format==='auto'?'auto':S.sizes(data.format).join('v');world.uniforms=S.bands(data.uniforms)}
   E.addPilot(world,data,hostKey,Date.now());startClock();return handle({action,code:pin,key:hostKey},true)
  }
  let v;
  if(world)v=handle({...data,action},true);
  else{
   if(action==='join')clientIP='';
   
   if(netMode==='local'){
    if(action==='join')clientIP='';
    if((clientIP||action!=='join')&&!/^\d{1,3}(\.\d{1,3}){3}$/.test(clientIP))throw Error('Rejoin using the room PIN.');
   }
   v=await new Promise(resolve=>{
    const id=++counter;
    const direct=action==='sync'&&data.riftTag&&DirectLAN.active();
    const timer=setTimeout(()=>{pending.delete(id);resolve(fail('Host timed out.',503))},direct?475:9000);
    pending.set(id,result=>{clearTimeout(timer);resolve(result)});
    let body=JSON.stringify({...data,action,protocol:42});
    if(data.offer38&&body.length>2900)body=JSON.stringify({...data,offer38:undefined,action,protocol:42});
    if(direct&&DirectLAN.send(id,body))return;
    Phone.request(id,clientIP,body,action==='leave')
   });
   if(action==='leave'||action==='join'&&v.error){DirectLAN.clear()}
   if(action==='join'&&!v.error)
     DirectLAN.start(false);
   if(v.answer38)DirectLAN.accept(v.answer38)
  }
  if(action==='join'&&!v.error&&v.protocol!==42)throw Error('Install the same Riftline build on all phones.');
  if(action==='join'&&!v.error)clientIP=netMode==='local'?v.hostAddress||v.addresses?.split(' / ')[0]||'':String(data.code);
  if(v.error)throw Object.assign(Error(v.error),{status:v.status});
  return v
 }
 return {request,fast:()=>netMode==='online'||DirectLAN.active(),
  inviteMode:()=>netMode==='local'?'Play locally (hotspot / Wi-Fi)':'Play online · Server',
  path:()=>netMode==='online'?'Server':DirectLAN.active()?'Direct':'LAN',
  address:()=>netMode==="online"?CloudMatch.address():clientIP,restore:ip=>{DirectLAN.clear();clientIP=ip;netMode=/^\d{6}$/.test(ip)?'online':'local'},setMode:(m,peer=false)=>{netMode=m;clientIP=''},mode:()=>netMode}
})();
window.lanBack=()=>{
 if(editing)finishEdit(false);
 else if(window.matchSettings44)closePage();
 else if(gameSession)pause(!paused);
 else if(page)closePage();
 else return false;
 return true
};