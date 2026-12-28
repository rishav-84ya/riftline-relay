'use strict';
globalThis.RiftCodec = function(){
 let lootCache;
 // Positions are independent snapshots. Only acknowledged loot can be reused.
 const schema={
  players:'id voiceId name team bot color skin hair dye face bag helmet suit zombie x y vx vy aim crouch ground jet stride hp maxHp shield dead fuel infiniteFly kills deaths streak weapon spare slot person boost falling rush fury rescue carried ammo spareAmmo reload inventory grenadeLimit shotSeq cutterLock drop launch exhausted off cool offCool offAmmo extraSlots',
  bullets:'x y vx vy kind life style bounces trace shooter hand',
  items:'id power kind x y weapon ammo',
  devices:'kind x y time armed cloud charged vx vy id thrower throwSeq',
  effects:'id person bonus kind x y life owner target weapon aim zombie color damage radius heal head burn tint evo hand dual'
 };
 const rows=Object.entries(schema).map(([name,fields])=>[name,fields.split(' ')]);
 // Sub-pixel precision is invisible; fewer digits means smaller packets.
 const scale={x:10,y:10,vx:1,vy:1};
 // Compact, independently decodable snapshots. Missing a datagram never
 // invalidates the next player, projectile or equipment update.
 const stateKeys='restart hazard floodY zone matchId victor stats rules wave mvp mode scores stepped room practice mapIndex difficulty commandAck commandMessage items devices gates messages feed voiceId time winner reset players bullets effects countdown ack heldMs lootVer takeovers air'.split(' ');
 const frameKeys='protocol stamp format limit code host mapIndex mode phase round state simTime tickGap answer38'.split(' ');
 const ruleKeys='target playerHP maxPlayers ammo fly bombs allGuns minutes guns frags'.split(' ');
 const bagKeys='spark nova echo smoke cluster grenade bomb timed mine charged'.split(' ');
 const packFields=(obj,keys)=>keys.map(k=>obj[k]);
 function unpackFields(values,keys){
   const obj={};for(let i=0;i<keys.length;i++)obj[keys[i]]=values[i];return obj
 }
 // Each ballistic record is exactly 15 bytes (20 Base64 characters).
 // Keep the text envelope for existing relays and the native Android bridge.
 // Every frame is self-contained. Cutters retain their full bounce counts.
 function boltPack(list,slots){
   if(list.length<4||list.length>512||typeof btoa!=='function')return null;
   const bytes=new Uint8Array(list.length*15),v=new DataView(bytes.buffer);
   let i=0;
   for(const b of list){
     const tag=b.trace*32+(slots.get(b.shooter)||0)*2+(b.hand||0);
     if(b.kind==='cutter'||b.bounces||b.x<0||b.y<0||b.x>6553||b.y>6553||
        Math.abs(b.vx)>3276||Math.abs(b.vy)>3276||b.life<0||b.life>65||
        b.style>255||!Number.isSafeInteger(tag)||tag>4294967295)return null;
     v.setUint16(i,Math.round(10*b.x));v.setUint16(i+2,Math.round(10*b.y));
     v.setInt16(i+4,Math.round(10*b.vx));v.setInt16(i+6,Math.round(10*b.vy));
     v.setUint16(i+8,Math.round(1000*b.life));v.setUint8(i+10,b.style);
     v.setUint32(i+11,tag);i+=15
   }
   return btoa(String.fromCharCode.apply(null,bytes))
 }
 function boltRead(text,players){
   if(!text.length||text.length>10240||text.length%20)throw Error('Invalid projectile frame');
   const str=atob(text),bytes=new Uint8Array(str.length);
   if(str.length!==text.length*3/4)throw Error('Invalid projectile length');
   for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
   const v=new DataView(bytes.buffer),out=[];
   for(let i=0;i<bytes.length;i+=15){
     const tag=v.getUint32(i+11),slot=Math.floor((tag%32)/2)-1,style=v.getUint8(i+10);
     out.push({x:v.getUint16(i)*.1,y:v.getUint16(i+2)*.1,vx:v.getInt16(i+4)*.1,vy:v.getInt16(i+6)*.1,
       life:v.getUint16(i+8)*.001,style,bounces:0,trace:Math.floor(tag/32),hand:tag%2,
       shooter:players[slot]?.voiceId,kind:SkyfallConfig.weapons[style]?.model||'bolt'})
   }
   return out
 }
 function wire(v,small){
  const s=v.state;
  if(!s)return JSON.stringify(v);
  const compact={...s,wire:12};
  for(const [name,fields] of rows){
   let list=s[name];if(list===null)continue;
   if(name==='items')list=list.filter(a=>!((s.rules.allGuns&&a.kind==='gun')));
   if(small&&name==='bullets'){
    // Public player index, hand, shot and pellet in a single integer. Each
    // packet is independent. Never put a private player token in a projectile.
    if(!list.length){compact.bullets=[];continue}
    const slots=new Map(s.players.map((p,i)=>[p.voiceId,i+1]));
    compact.bullets=boltPack(list,slots)||list.map(b=>[Math.round(b.x*10),Math.round(b.y*10),Math.round(b.vx),Math.round(b.vy),Math.round(b.life*1000),b.style,b.bounces||0,
      (b.trace||0)*32+(slots.get(b.shooter)||0)*2+(b.hand||0)]);
    continue
   }
   if(small&&name==='effects'){
    compact.effects=list.map(e=>{
      if(e.kind==='shot')return ['s',e.id,e.owner,e.weapon,Math.round(e.x*10),Math.round(e.y*10),Math.round(e.aim*1000),e.hand,+!!e.dual,+!!e.zombie];
      if(e.kind==='impact')return ['i',e.id,Math.round(e.x),Math.round(e.y),e.color];
      return e
    });
    continue
   }
   compact[name]=list.map(value=>fields.map(key=>{
    const n=value[key];
    if(small&&key==='inventory'&&n)return packFields(n,bagKeys);
    return typeof n==='number'&&!Number.isInteger(n)?Math.round(n*(scale[key]||1000))/(scale[key]||1000):n
   }))
  }
  if(small){
   compact.rules=packFields(s.rules,ruleKeys);
   compact.time=Math.round(s.time*1000)*.001;
   return JSON.stringify([13,...packFields({...v,state:packFields(compact,stateKeys)},frameKeys)])
  }
  return JSON.stringify({...v,state:compact})
 }
 function receive(raw){
  let v=JSON.parse(raw);
  const small=Array.isArray(v)&&v[0]===13;
  if(small){
    v=unpackFields(v.slice(1),frameKeys);
    v.state=unpackFields(v.state,stateKeys);v.state.wire=12;
    v.state.rules=unpackFields(v.state.rules,ruleKeys)
  }
  const s=v.state;
  if(s?.wire===12){
   for(const [name,fields] of rows){
    if(!s[name])continue;
    if(small&&name==='bullets'&&typeof s[name]==='string'){
      s[name]=boltRead(s[name],s.players);continue
    }
    s[name]=s[name].map(row=>{
    if(small&&name==='bullets'){
      const [x,y,vx,vy,life,style,bounces,tag=0]=row;
      const trace=Math.floor(tag/32),slot=Math.floor((tag%32)/2)-1,hand=tag%2;
      const shooter=s.players[slot]?.voiceId;
      return {x:x/10,y:y/10,vx,vy,life:life/1000,style,bounces,trace,shooter,hand,kind:SkyfallConfig.weapons[style]?.model||'bolt'}
    }
    if(small&&name==='effects'){
      if(!Array.isArray(row))return row;
      if(row[0]==='i')return {kind:'impact',id:row[1],x:row[2],y:row[3],color:row[4]};
      const [,id,owner,weapon,x,y,a,hand,dual,zombie]=row;
      return {kind:'shot',id,owner,weapon,x:x/10,y:y/10,aim:a/1000,hand,dual:!!dual,zombie:!!zombie}
    }
    const out={};
    for(let i=0;i<fields.length;i++)out[fields[i]]=row[i];
    if(small&&out.inventory)out.inventory=unpackFields(out.inventory,bagKeys);
    return out
   })
   }
  }
  if(s&&Number.isSafeInteger(s.lootVer)){
   if(s.items===null){
     if(!lootCache||lootCache.rev!==s.lootVer||lootCache.match!==s.matchId)throw Error('Expired item cache');
     s.items=lootCache.items;
     if(s.air?.length){
       s.items=s.items.slice();
       for(let i=0;i<s.air.length;i+=2){
         const j=s.air[i];if(s.items[j])s.items[j]={...s.items[j],y:s.air[i+1]*.1}
       }
     }
   }else if(!lootCache||lootCache.match!==s.matchId||s.lootVer>=lootCache.rev){
     lootCache={rev:s.lootVer,match:s.matchId,items:s.items}
   }
  }
  return v
 }
 return {wire,receive,clear:()=>{lootCache=null},revision:()=>lootCache?.rev}
};
