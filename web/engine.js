(function(root){
'use strict';
const {activeIds,baseOf,arsenal,weapons,maps,avatars,equipment,squads}=root.SkyfallConfig;
const {step}=root.ArenaPhysics;
const rooms=new Map(), colors=avatars.colors, W=2880,H=1440,DT=1/120;
const teamModes=new Set(['teams','tdm','royal','teamSurvival']);
function randomId(n){let out='';for(let i=0;i<n;i++)out+=Math.floor(Math.random()*16).toString(16);return out;}
function index(v,arr){return Number.isInteger(v)&&v>=0&&v<arr.length?v:0}
function profile(v={}){if(!v||typeof v!=='object')v={};return {person:index(v.person,avatars.people),hair:index(v.hair,avatars.hairs),skin:index(v.skin,avatars.skins),dye:index(v.dye,avatars.dyes),face:index(v.face,avatars.faces),bag:index(v.bag,avatars.bags),color:index(v.color,avatars.colors),helmet:index(v.helmet,avatars.helmets),suit:index(v.suit,avatars.suits),weapon:activeIds.has(v.weapon)?v.weapon:97,secondary:activeIds.has(v.secondary)?v.secondary:2}}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rand=(a,b)=>a+Math.random()*(b-a);
const code=()=>randomId(6).toUpperCase();
const token=()=>randomId(24);
function spawn(p){
 const z=p.room.zone;
 const others=[...p.room.players.values()].filter(q=>q!==p&&!q.dead);
 p.buffer=0;p.charge=0;p.mend=0;p.arcDelay=0;p.history=[];p.historyIndex=0;p.hits??=0;p.headshots??=0;p.best??=0;
 const spots=p.room.map.spots.map(([x,y])=>{
  const danger=p.room.devices.some(d=>Math.hypot(d.x-x,d.y-y)<180);const spacing=Math.min(820,...others.map(q=>Math.hypot(q.x-x,q.y-y)));
  return {x,y,score:spacing-(z?Math.max(0,Math.hypot(x-p.room.map.width/2,y-p.room.map.height/2)-z.radius+26)*60:0)-(danger?1100:0)+rand(0,94)};
 });
 const teamSpawns=p.room.mode==='tdm'&&p.room.teamSpawns?.[p.team],teamSpawn=teamSpawns?.[p.teamSpawnIndex%teamSpawns.length];
 const human=p.zombie&&p.room.mode==='zombies'?[...p.room.players.values()].find(q=>!q.bot&&!q.zombie&&!q.dead):null;
 const nearbyZombie=human&&spots.filter(v=>{const d=Math.hypot(v.x-human.x,v.y-human.y);return d>190&&d<720})
  .sort((a,b)=>{
   const rank=v=>Math.abs(Math.hypot(v.x-human.x,v.y-human.y)-430)
    +(clear(p.room.map,human,v,13)?0:300)
    +others.filter(q=>q.zombie).reduce((n,q)=>n+Math.max(0,150-Math.hypot(q.x-v.x,q.y-v.y)),0);
   return rank(a)-rank(b)
  })[0];
 const chosen=teamSpawn?spots.slice().sort((a,b)=>(Math.hypot(a.x-teamSpawn[0],a.y-teamSpawn[1])-a.score*.15)-(Math.hypot(b.x-teamSpawn[0],b.y-teamSpawn[1])-b.score*.15))[0]:nearbyZombie||(p.room.practice&&!p.bot&&!p.deaths?spots.find(v=>v.x>540&&v.x<1230&&v.y>420&&v.y<1000):null)||spots.sort((a,b)=>b.score-a.score)[0];
 const {x,y}=chosen;
 Object.assign(p,{boost:0,falling:0,swapLock:0,rescue:0,rush:0,fury:0,zoneHit:0,infiniteFly:p.room.rules.fly,x,y,prevX:x,prevY:y,vx:0,vy:0,maxHp:p.zombie?100:(p.room.practice&&p.bot?100:p.room.rules.playerHP||100),hp:p.zombie?100:(p.room.practice&&p.bot?100:p.room.rules.playerHP||100),fuel:100,exhausted:false,stride:0,
  weapon:p.loadout,ammo:weapons[p.loadout].mag,spare:p.room.rules.guns>1?p.secondary:-1,spareAmmo:p.room.rules.guns>1?weapons[p.secondary].mag:0,slot:0,reserve:p.room.rules.guns>=3&&baseOf(p.loadout)!==0&&baseOf(p.secondary)!==0?[{weapon:0,ammo:weapons[0].mag}]:[],grenadeLimit:p.room.rules.frags,cutterLock:Math.max(0,p.cutterLock||0),tossLock:0,
  trigger:false,buffer:0,reload:0,cool:0,shield:1.6,ground:true,inventory:Object.fromEntries(Object.entries(equipment).map(([k,v])=>[k,k==='grenade'?p.room.rules.frags:v.count])),
  powerClock:12,powerUsed:false,streak:0,dead:0,aim:x<p.room.map.width/2?0:Math.PI,jet:false,crouch:false,drop:0,shotSeq:0,think:0,lift:false,brain:null,floodClock:0});
 if(p.room.rules.allGuns){
  const ids=[p.secondary,...arsenal.map(f=>f.base).filter(id=>id!==baseOf(p.weapon)&&id!==baseOf(p.secondary))];
  pack(p,ids.map(weapon=>({weapon,ammo:weapons[weapon].mag})))
 }
 if(p.room.rules.bombs)p.inventory.grenade=Math.max(1,p.inventory.grenade);
}
// The current slot is live. Store the remaining slots in next-cycle order.
function stash(p){
 return p.spare<0?[]:[{weapon:p.spare,ammo:p.spareAmmo},...p.reserve]
}
function pack(p,list){
 const [next,...rest]=list;
 p.spare=next?.weapon??-1;p.spareAmmo=next?.ammo??0;p.reserve=rest
}
function rotate(p,n=1){
 const list=[{weapon:p.weapon,ammo:p.ammo},...stash(p)];
 const next=list.slice(n).concat(list.slice(0,n));
 Object.assign(p,next.shift());pack(p,next);p.slot=(p.slot+n)%list.length;
 p.buffer=0;p.reload=0;p.cool=Math.max(.075,p.cool)
}
function limits(raw={}){
 const check=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d;
 return {target:[40,80,120,160,200,240,280,320].includes(raw?.target)?raw.target:0,playerHP:[100,150,200,300,500,1000].includes(raw?.playerHP)?raw.playerHP:100,maxPlayers:check(raw?.maxPlayers,2,10,10),ammo:raw?.ammo===true,fly:raw?.fly===true,bombs:raw?.bombs===true,allGuns:raw?.allGuns===true,minutes:check(raw?.minutes,1,60,3),guns:raw?.allGuns===true?arsenal.length:check(raw?.guns,1,4,2),frags:check(raw?.frags,0,12,3)}
}
function gatesFor(mapIndex){return (maps[mapIndex].gates||[]).map(([x,y,w,h,period,openDuration],id)=>({id,block:[x,y,w,h],period,openDuration,elapsed:0,open:false}))}
function roomMap(mapIndex,gates,mode){
 const base=mode==="tdm"?maps[mapIndex].tdm:maps[mapIndex],map={...base,courseIndex:mapIndex,platforms:base.platforms.slice(),radar:null};
 map.platforms.pads=base.platforms.pads;map.platforms.water=base.platforms.water;map.platforms.zones=base.zones;map.platforms.width=base.width;map.platforms.height=base.height;for(const gate of gates)if(!gate.open)map.platforms.push(gate.block);
 return map
}
function player(r,name,bot=false,appearance={}){const av=profile(appearance);if(bot){av.person=(r.next*5+2)%avatars.people.length;av.color=(r.next+1)%colors.length;av.weapon=arsenal[(r.next*7+r.mapIndex*3)%arsenal.length].base;av.face=r.next%10;av.bag=(r.next+1)%12;av.helmet=(r.next*3)%14;av.suit=r.next%14;av.hair=11;av.skin=r.next%10;av.dye=r.next%12}const p={id:token(),voiceId:code()+code(),name,bot,color:colors[av.color],person:av.person,skin:av.skin,dye:av.dye,hair:av.hair,helmet:av.helmet,suit:av.suit,face:av.face,bag:av.bag,weapon:av.weapon,loadout:av.weapon,secondary:baseOf(av.secondary)===baseOf(av.weapon)?(baseOf(av.weapon)===9?0:9):av.secondary,commandAck:0,commandMessage:"",room:r,kills:0,deaths:0,last:Date.now(),input:{},signals:[]};r.next++;spawn(p);r.players.set(p.id,p);return p}
function newRoom(practice,mapIndex,opts){const rules=limits(opts),mi=index(mapIndex,maps),gates=gatesFor(mi);let k;do{k=code()}while(rooms.has(k));const r={version:7,uniforms:squads.bands(),alpha:1,acc:0,code:k,practice,mapIndex:mi,map:roomMap(mi,gates),gates,messages:[],feed:[],eventSeq:0,format:"auto",scores:[0,0],mode:"solo",players:new Map(),bullets:[],effects:[],items:[],devices:[],lootClock:10,next:0,rules,time:rules.minutes*60,winner:null,reset:0};resetZone(r);rooms.set(k,r);return r;}
// Route around solid geometry. The navigation grid is shared by all bots on a map.
const routes=new WeakMap();
function blocked(map,x,y,pad=0){
 return root.ArenaPhysics.nearby(map.platforms,x,y).some(([l,t,w,h])=>x+pad>l&&x-pad<l+w&&y+(pad?23:0)>t&&y-(pad?32:0)<t+h)
}
function clear(map,a,b,pad=0){

 const dx=b.x-a.x,dy=b.y-a.y;
 // Short pickup rays can only hit the current cell's padded collider set.
 const blocks=Math.abs(dx)<=48&&Math.abs(dy)<=32?root.ArenaPhysics.nearby(map.platforms,a.x,a.y):map.platforms;
 for(const [x,y,w,h] of blocks){
  const l=x-pad,r=x+w+pad,t=y-(pad?23:0),bottom=y+h+(pad?32:0);
  if(Math.max(a.x,b.x)<=l||Math.min(a.x,b.x)>=r||Math.max(a.y,b.y)<=t||Math.min(a.y,b.y)>=bottom)continue;
  const enterX=dx?((dx>0?l:r)-a.x)/dx:0,leaveX=dx?((dx>0?r:l)-a.x)/dx:1;
  const enterY=dy?((dy>0?t:bottom)-a.y)/dy:0,leaveY=dy?((dy>0?bottom:t)-a.y)/dy:1;
  if(Math.max(0,enterX,enterY)<Math.min(1,leaveX,leaveY))return false
 }
 return true;
}
function waypoint(map,p,q){
 if(!map.gates.length&&map.courseIndex!=null)map=map.big?maps[map.courseIndex].tdm:maps[map.courseIndex];if(clear(map,p,q,13))return q;
 let nodes=routes.get(map);
 if(!nodes){
  nodes=new Map();
  for(let x=40;x<map.width-12;x+=40)for(let y=40;y<map.height-74;y+=40){
   if(!blocked(map,x,y,14))nodes.set(y*8192+x,{x,y,links:[]})
  }
  // Each deck plus the pilot is wider and taller than this 40 px grid step.
  for(const [k,n] of nodes)for(const off of [40,-40,327680,-327680])if(nodes.has(k+off))n.links.push(nodes.get(k+off));
  routes.set(map,nodes)
 }
 // A direct cell lookup is usually sufficient. Scan only when the closest cell is solid.
 const nearest=v=>{
  const x=40*clamp(Math.round(v.x/40),1,Math.floor((map.width-13)/40)),y=40*clamp(Math.round(v.y/40),1,Math.floor((map.height-75)/40));
  const direct=nodes.get(y*8192+x);if(direct)return direct;
  let dist=Infinity,a;for(const n of nodes.values()){
   const d=(n.x-v.x)**2+(n.y-v.y)**2;if(d<dist){dist=d;a=n}
  }return a
 };
 // Reuse the breadth-first search queue and tag visited cells per query.
 const start=nearest(p),end=nearest(q),queue=nodes.queue||(nodes.queue=new Array(nodes.size));
 if(start===end)return q;
 const tag=nodes.tag=(nodes.tag||0)+1;
 queue[0]=end;end.parent=null;end.tag=tag;
 let count=1;
 for(let j=0;j<count&&start.tag!==tag;j++){
  const node=queue[j];
  for(const n of node.links)if(n.tag!==tag){n.parent=node;n.tag=tag;queue[count++]=n}
 }
 if(start.tag!==tag)return q;
 let next=start.parent;
 for(let n=0;n<7&&next.parent&&clear(map,p,next.parent,13);n++)next=next.parent;
 return next
}
function intercept(p,q,speed,skill){
 const dx=q.x-p.x,dy=q.y-p.y,vx=q.vx||0,vy=q.vy||0;
 const a=speed*speed-vx*vx-vy*vy,b=dx*vx+dy*vy,c=dx*dx+dy*dy;
 const disc=b*b+a*c;
 let t=a>1&&disc>=0?(b+Math.sqrt(disc))/a:Math.sqrt(c)/speed;
 return Math.min(.48,Math.max(0,t))*(skill===3?.95:.71)
}
function botInput(p,r){
 const level=r.practice?(r.skill??2):3;
 p.think-=DT;
 if(!p.brain||p.think<=0||p.brain.q.dead){
  const targets=[...r.players.values()].filter(q=>q!==p&&!q.dead&&!allies(r,p,q.id));
  if(!targets.length)return {};
  const last=p.brain?.q,score=new Map(targets.map(t=>[t,Math.hypot(t.x-p.x,t.y-p.y)+(clear(r.map,p,t)?0:350)+t.hp/t.maxHp*120-(t===last?100:0)]));
  targets.sort((a,b)=>score.get(a)-score.get(b));
  const q=targets[0],d=Math.hypot(q.x-p.x,q.y-p.y),canSee=clear(r.map,p,q);
  let dest=q, best=Infinity;
  if(!p.zombie&&(!canSee||p.hp<p.maxHp*.55||!p.ammo))for(const item of r.items){if(item.life<=0||outside(r,item))continue;const useful=item.power||item.kind==='health'&&p.hp<p.maxHp*.65||item.kind==='gun'&&(p.weapon<0||p.ammo===0||weapons[item.weapon]?.damage>weapons[p.weapon]?.damage);if(!useful)continue;const distance=Math.hypot(item.x-p.x,item.y-p.y);if(distance<best&&distance<420){best=distance;dest=item}}
  if(!p.zombie&&p.hp<p.maxHp*.4){const med=r.items.filter(i=>i.kind==='health'&&i.life>0&&!outside(r,i)).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(med)dest=med}
  if(outside(r,p))dest={x:r.map.width/2,y:r.map.height/2};
  if(['volcanic','flood'].includes(r.map.biome)&&p.y>r.floodY-100)dest={x:p.x,y:Math.max(60,r.floodY-160)};
  if(r.hazard&&Math.hypot(p.x-r.hazard.x,p.y-r.hazard.y)<r.hazard.radius+35)dest={x:clamp(p.x+(p.x<r.hazard.x?-200:200),30,r.map.width-30),y:Math.max(60,p.y-100)};
  const goal=waypoint(r.map,p,dest);
  p.think=level===3?rand(.15,.25):rand(.22,.36);
  const dx=goal.x-p.x,dy=goal.y-p.y;
  let move=Math.abs(dx)>15?Math.sign(dx):0;
  if(!p.zombie&&canSee&&goal===q&&Math.abs(dy)<85&&d<210)move=d<77?-move:0;
  if(!p.zombie&&canSee&&goal===q&&(p.hp<p.maxHp*.3||p.ammo===0)&&d<420)move=-Math.sign(q.x-p.x);
  p.lift=p.fuel>4&&(p.y>r.map.height-120||dy<-23||dy<8&&p.vy>130);
  // Newly spotted enemies are not shot instantly.
  if(!canSee||p.seen!==q){p.seen=canSee?q:null;p.react=[.45,.33,.23,.16][level]}
  const hit=p.hp<(p.lastHp??p.hp);p.lastHp=p.hp;
  if(!p.zombie&&canSee&&goal===q&&d<420&&p.hp>=p.maxHp*.3){
   if(!p.strafe||Math.random()<.3)p.strafe=Math.random()<.5?-1:1;
   if(d>=90)move=d>300?Math.sign(dx):p.strafe
  }
  if(!p.zombie&&canSee&&p.fuel>30&&(hit||Math.random()<[.04,.08,.12,.16][level]))p.lift=true;
  // Unstick: if barely moving while not in a firefight, jet and try the other way.
  p.stuck=p.at&&Math.hypot(p.x-p.at.x,p.y-p.at.y)<14?(p.stuck||0)+1:0;p.at={x:p.x,y:p.y};
  if(p.stuck>2&&!(canSee&&d<420)){p.lift=p.fuel>4;move=(p.stuck%8<4?1:-1)*(Math.sign(dx)||1)}
  // Predict visibly incoming hazards at the bot's decision rate, never every tick.
  if(!p.zombie&&level>=2){
   // Conserve fuel near ceilings. Reverse a strafe before falling into a gap.
   if(p.lift&&p.vy<0&&blocked(r.map,p.x,p.y-38,3))p.lift=false;
   if(move&&p.ground&&p.fuel<12&&!outside(r,p)&&
      !r.map.platforms.some(([x,y,w])=>x<=p.x+move*50&&x+w>=p.x+move*50&&y>=p.y+21&&y<p.y+145))move=0;
   let threat=null,soon=level===3?.49:.34;
   for(const d of r.devices){
    if(d.cloud||d.kind==='mine'||d.time<0||d.time>soon)continue;
    const t=d.time, x=d.x+d.vx*t,y=d.y+d.vy*t+250*t*t;
    const radius=equipment[d.kind].radius*(d.charged?1.25:1);
    if((x-p.x)**2+(y-p.y)**2<(radius+30)**2){threat={x,y};soon=t}
   }
   for(const b of r.bullets){
    if(b.kind!=='cutter'){
     if(level<3||b.owner===p.id||allies(r,p,b.owner)||p.fuel<15||p.y<100)continue;
     const eta=(p.x-b.x)/b.vx;
     if(eta>.18&&eta<.32&&eta<b.life&&Math.abs(b.y+b.vy*eta-p.y)<26&&Math.random()<.38)p.lift=true;
     continue
    }
    const dx=p.x-b.x,dy=p.y-b.y,eta=(dx*b.vx+dy*b.vy)/(b.vx*b.vx+b.vy*b.vy);
    if(eta<.03||eta>soon||eta>b.life||Math.hypot(dx-b.vx*eta,dy-b.vy*eta)>72)continue;
    threat={x:b.x,y:b.y};soon=eta
   }
   if(threat&&!outside(r,p)){
    move=p.x<90?1:p.x>r.map.width-90?-1:p.x<threat.x?-1:1;
    p.lift=p.fuel>6&&p.y>70&&threat.y>=p.y-35
   }
  }
  p.brain={q,move:move*(p.zombie?1:[.7,.77,.9,.97][level]),drop:dy>95,
   error:p.zombie?0:rand(-1,1)*[.2,.13,.08,.05][level],fire:canSee&&(p.zombie?d<58:d<[500,620,740,860][level]&&Math.random()<[.55,.68,.78,.88][level])};
 }
 p.react=Math.max(0,(p.react||0)-DT);
 const {q,move,drop,error,fire}=p.brain,w=weapons[p.weapon];
 const distance=Math.hypot(q.x-p.x,q.y-p.y),speed=w?.velocity||960;
 const lead=p.zombie||level===1?0:intercept(p,q,speed,level);
 if(fire&&w&&!p.zombie&&distance>70&&level>=2){
   // Re-evaluate sight between decisions without re-running the path finder.
   if((p.sightCheck=(p.sightCheck||0)-DT)<=0||p.sightTarget!==q){
     p.sightTarget=q;p.sightCheck=.07;
     p.openSight=clear(r.map,{x:p.x,y:p.y-9},{x:q.x+(q.vx||0)*lead,y:q.y-7+(q.vy||0)*lead})
   }
 }else p.openSight=true;
 const heading=Math.atan2(q.y-p.y+(q.vy||0)*lead-(w?.model==='cannon'?132.5*lead*lead:0),q.x+(q.vx||0)*lead-p.x)+error,delta=heading-p.aim;
 let safe=p.openSight!==false;
 if(fire&&w?.model==='cutter'&&!p.zombie){
  safe=safe&&distance>130;
  const ux=Math.cos(p.aim),uy=Math.sin(p.aim);
  for(const mate of r.players.values()){
   if(mate===p||mate.dead||!allies(r,mate,p.id))continue;
   const x=mate.x-p.x,y=mate.y-p.y,along=x*ux+y*uy;
   if(along>=0&&along<distance&&Math.abs(x*uy-y*ux)<44){safe=false;break}
  }
 }
 return {move,jet:p.lift,drop,aim:p.aim+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-16*DT)),fire:safe&&fire&&!p.react&&Math.cos(delta)>.9,reload:p.ammo===0||(!fire&&level>=2&&p.ammo<w?.mag*.26&&distance>240),autoLoot:true,autoReload:true}
}
const weaponByName=new Map(weapons.map(w=>[w.name,w]));
function activeGun(p){return p&&!p.zombie?weapons[p.weapon]:null}
function poweredTick(p){
 const gun=activeGun(p);if(!gun?.evo)return;
 if(gun.base===0&&p.hp<p.maxHp){p.mend=(p.mend||0)+3*DT;if(p.mend>=1){p.mend-=1;p.hp=Math.min(p.maxHp,p.hp+1)}}
 if(gun.base===6&&p.ammo<gun.mag){
  p.charge=(p.charge||0)+DT*3;
  if(p.charge>=1){p.charge-=1;p.ammo++}
 }
}
// Keeps exactly one fighter per side on the field; the rest wait their turn.
function gauntlet(r){
 const key=r.matchId||r.round,all=[...r.players.values()];
 const fresh=all.filter(p=>p.gauntlet!==key),on=new Set(all.filter(p=>p.gauntlet===key&&!p.benched&&p.dead<500).map(p=>p.team));
 for(const p of fresh){p.gauntlet=key;p.benched=on.has(p.team);if(p.benched)p.dead=999;else on.add(p.team)}
 for(const n of all)if(n.benched&&!on.has(n.team)){on.add(n.team);n.benched=false;n.dead=0;spawn(n);event(r,{kind:'bonus',bonus:'YOUR TURN',target:n.voiceId,x:n.x,y:n.y,life:1.5})}
}
function knock(r,p,amount,owner){
 const a=r.players.get(owner);if(a&&a!==p&&!p.dead)ArenaPhysics.slide(p,(Math.sign(p.x-a.x)||1)*Math.min(14,2+amount*.3),0,r.map.platforms)
}
let solid=(x,y,l,t,w,h)=>x>=l&&x<=l+w&&y>=t&&y<=t+h;
if(typeof document!=="undefined")try{solid=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0, 1, 11, 1, 96, 6, 124, 124, 124, 124, 124, 124, 1, 127, 3, 2, 1, 0, 7, 7, 1, 3, 104, 105, 116, 0, 0, 10, 33, 1, 31, 0, 32, 0, 32, 2, 102, 32, 0, 32, 2, 32, 4, 160, 101, 113, 32, 1, 32, 3, 102, 113, 32, 1, 32, 3, 32, 5, 160, 101, 113, 11]))).exports.hit}catch{}
root.worldWasm=solid;
function hitBox(x,y,a){return solid(x,y,a[0],a[1],a[2],a[3])}
function event(r,e){r.effects.push({id:++r.eventSeq,...e});if(r.effects.length>100)r.effects.shift()}
function allies(r,p,owner){
 return (teamModes.has(r.mode)||r.mode==='zombies')&&p.team!==undefined&&p.team===r.players.get(owner)?.team;
}
function gatesStep(r){
 for(const gate of r.gates||[]){
  gate.elapsed=(gate.elapsed+DT)%gate.period;
  const timedOpen=gate.elapsed>=gate.period-gate.openDuration;
  const [x,y,w,h]=gate.block,occupied=[...r.players.values()].some(p=>!p.dead&&p.x+13>x&&p.x-13<x+w&&p.y+23>y&&p.y-32<y+h);
  const open=timedOpen||occupied;
  if(open===gate.open)continue;
  gate.open=open;
  const {pads,water,width,height,zones}=r.map.platforms;
  r.map.platforms=open?r.map.platforms.filter(a=>a!==gate.block):[...r.map.platforms,gate.block];
  Object.assign(r.map.platforms,{pads,water,width,height,zones});r.map.radar=null;routes.delete(r.map)
 }
}
function damage(r,p,amount,owner,source,head=false,instant=false){
 const friendly=owner!==p.id&&allies(r,p,owner);
 if(p.dead||(!instant&&((p.shield>0&&owner!==p.id)||friendly)))return;
 if(!instant)knock(r,p,amount,owner);
 if(source==='Lava'&&p.person%12===0)return;if(head)amount=Math.ceil(amount*(r.players.get(owner)?.person%12===11?2.6:2.1));const killer=r.players.get(owner),attack=weaponByName.get(source),guard=activeGun(p);
 if(guard?.evo===1&&killer&&killer!==p)amount=Math.max(1,Math.round(amount*.85));
 if(guard?.base===10&&(attack?.model==='cannon'||!attack&&source!=='Zone'&&source!=='Arc'&&source!=='Claws'))amount=Math.ceil(amount*.58);
 if(head&&attack?.base===3)amount=Math.ceil(amount*1.22);
 if(attack?.base===4&&killer&&!killer.dead&&killer!==p&&killer.weapon===attack.id)killer.hp=Math.min(killer.maxHp,killer.hp+Math.ceil(Math.min(p.hp,amount)*.18));
 if(instant)amount=p.hp;
 p.hp=Math.max(0,p.hp-amount);
 if(killer&&killer!==p&&!friendly){killer.hits++;if(head)killer.headshots++}
 event(r,{kind:'hit',burn:source==='Lava',head,x:p.x,y:p.y,color:p.color,life:.35,owner:killer?.voiceId,target:p.voiceId,damage:amount});
 if(!instant&&!p.hp&&p.person%12===10&&!p.powerUsed&&!p.zombie){p.powerUsed=true;p.hp=Math.ceil(p.maxHp*.25);p.shield=2;return}if(!p.hp){p.off=null;p.deaths++;p.jet=false;p.dead=r.mode==='royal'||(r.mode==='zombies'&&p.zombie)||['royal','survival','teamSurvival'].includes(r.mode)&&r.zone?.final?999:r.mode==='tdm'?3:2;
  if(source!=="Fall"&&p.y<r.map.height-60&&!p.zombie&&p.weapon>=0&&r.items.length<60){const g=p.weapon;r.items.push({id:token(),kind:'gun',weapon:g,ammo:weapons[g].mag,lock:p.id,x:p.x,y:p.y,life:10})}
  if(killer&&killer!==p&&!friendly){killer.kills++;if(!killer.dead&&killer.person%12===5)killer.hp=Math.min(killer.maxHp,killer.hp+Math.ceil(killer.maxHp*.15));killer.streak++;killer.best=Math.max(killer.best,killer.streak);if(['teams','tdm'].includes(r.mode)){r.scores[killer.team]++;if(r.mode==='tdm'&&r.rules.target&&r.scores[killer.team]>=r.rules.target&&r.winningTeam==null)r.winningTeam=killer.team}r.feed.push({id:++r.eventSeq,killer:killer.name,streak:killer.streak,first:!r.feed.length,zombie:!!killer.zombie,victim:p.name,weapon:source||'Equipment'});r.feed=r.feed.slice(-5);}
  const evo=attack?.tint?attack:null,tint=evo?.tint||Object.values(equipment).find(v=>v.name===source)?.color;event(r,{kind:'death',owner:killer?.voiceId,bonus:friendly?'ally':'',evo:evo?.id,person:p.person,target:p.voiceId,x:p.x,y:p.y,color:p.color,tint,life:.65});

 }
}
const capacity=(p,k)=>k==='grenade'?p.grenadeLimit:equipment[k].count;
function nearest(map,p,items,rules=p.room?.rules||{}){return items.filter(v=>v.life!==0&&(v.power||v.kind==='health'&&p.hp<(p.maxHp||100)||v.kind==='gun'&&!rules.allGuns||equipment[v.kind]&&(rules.bombs?p.inventory.charged!==v.kind:p.inventory[v.kind]<capacity(p,v.kind)))&&Math.hypot(p.x-v.x,p.y-v.y)<85&&clear(map,p,v)).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0]}
// One host clock controls shrinking, damage and the last-life phase.
function resetZone(r){
 r.duration=r.rules.minutes*60;r.time=r.duration;
 r.zone=['survival','royal','teamSurvival'].includes(r.mode)?{radius:Math.hypot(W,H)/2,stage:1,final:false,until:r.duration*.2}:null
 r.floodY=r.map.height+1
}
// Radius whose circle keeps this share of the standard map safe.
function ringRadius(safe){
 let lo=0,hi=Math.hypot(W,H)/2;
 const halfH=H/2,halfW=W/2;
 for(let i=0;i<14;i++){
  const r=(lo+hi)/2,a=Math.min(halfW,r),b=Math.min(a,Math.sqrt(Math.max(0,r*r-halfH*halfH)));
  const integral=x=>(x*Math.sqrt(Math.max(0,r*r-x*x))+r*r*Math.asin(Math.min(1,x/r)))/2;
  if(b*halfH+integral(a)-integral(b)<safe*halfW*halfH)lo=r;else hi=r
 }
 return hi
}
function zoneStep(r){
 const z=r.zone;if(!z)return;
 const elapsed=clamp(1-r.time/r.duration,0,1),start=.2,span=.6,bounds=[1320,815,420,142];
 const f=clamp((elapsed-start)/span,0,1),phase=Math.min(2,Math.floor(f*3)),k=f*3-phase,smooth=k*k*(3-2*k);
 z.radius=Math.min(z.radius,ringRadius(1-Math.min(.5,elapsed)));
 z.stage=Math.max(1,Math.min(3,Math.floor(Math.max(0,elapsed-start)/.2)+1));
 const next=elapsed<start?start:Math.min(.8,start+z.stage*.2);
 z.until=Math.max(0,(next-elapsed)*r.duration);
 if(['royal','survival','teamSurvival'].includes(r.mode)&&elapsed>=.85)z.final=true
}
function hazardStep(r){r.hazard=null}
function electric(r,p){
 if(p.shield||r.map.challenge!=='surge')return;
 p.arcDelay=Math.max(0,(p.arcDelay||0)-DT);
 if(p.arcDelay)return;
 for(const [x,y,w,h,k,off] of r.map.zones){
  if(p.x>=x&&p.x<=x+w&&p.y+23>y&&p.y<y+h&&root.ArenaPhysics.pulse(r.time,off)<1.35){
   p.arcDelay=.72;damage(r,p,12,p.id,'Arc');return
  }
 }
}
function outside(r,p){return !!r.zone&&(p.x-r.map.width/2)**2+(p.y-r.map.height/2)**2>r.zone.radius**2}
function victory(a,b){return b.hp-a.hp||b.kills-a.kills||a.deaths-b.deaths}
function collect(r,p){
 if(p.dead||p.zombie||p.falling)return;
 for(const a of r.items){
  if(a.life<=0)continue;
  const d=(a.x-p.x)**2+(a.y-p.y)**2;
  if(a.lock===p.id){if(d<90**2)continue;delete a.lock}
  if(d>(p.input.autoLoot||a.power||a.kind==='health'?65:36)**2||!clear(r.map,p,a))continue;
  if(a.power){
   command(r,p,'pickup',a);break
   continue
  }
  if(equipment[a.kind]){
   if(p.input.autoLoot&&(r.rules.bombs?p.inventory.charged!==a.kind:p.inventory[a.kind]<capacity(p,a.kind)))command(r,p,'pickup',a);
   continue
  }
  if(a.kind==='health'){
   if(p.hp>=(p.maxHp||100))continue;
   command(r,p,'pickup',a);continue
  }
  if(a.kind!=='gun'||r.rules.allGuns)continue;
  if(p.input.autoLoot&&(p.weapon<0||p.ammo===0)&&a.weapon!==p.weapon){command(r,p,'pickup',a);break;}
  const slot=p.weapon===a.weapon?'ammo':p.spare===a.weapon?'spareAmmo':null;
  const held=slot?p:p.reserve.find(g=>g.weapon===a.weapon);
  if(held){
   if(weapons[a.weapon]?.model==='katana'||r.rules.ammo||a.ammo<=0)continue;
   const amt=Math.min(a.ammo,weapons[a.weapon].mag*10-held[slot||'ammo']);
   if(amt<=0)continue;
   held[slot||'ammo']+=amt;if(slot==='ammo')p.reload=0;
   a.ammo-=amt;if(!a.ammo)a.life=0;
   event(r,{kind:'bonus',target:p.voiceId,bonus:'+'+amt+' ammo',x:p.x,y:p.y,life:.4})
  }
 }
}
function well(r,p,i){
 return false; // bottom pit removed












}

function command(r,p,c,chosen){
 if(/^preset\d{1,3}:\d{1,3}$/.test(c)&&teamModes.has(r.mode)&&!r.rules.allGuns){const [a,b]=c.slice(6).split(':').map(Number);if(!activeIds.has(a)||!activeIds.has(b)||baseOf(a)===baseOf(b))return;p.buffer=0;p.loadout=a;p.secondary=b;if(!p.dead){p.weapon=a;p.ammo=weapons[a].mag;p.spare=r.rules.guns>1?b:-1;p.spareAmmo=weapons[b].mag;p.slot=0;p.reserve=r.rules.guns>=3&&baseOf(a)!==0&&baseOf(b)!==0?[{weapon:0,ammo:weapons[0].mag}]:[];p.reload=0}return}
 if(c==='extendKills'){
  if((!r.practice&&p!==r.players.values().next().value)||r.mode!=='tdm'||!r.rules.target||r.winner)return;
  r.rules.target=r.rules.target===320?0:r.rules.target+40;
  p.commandMessage=r.rules.target?'Target raised to '+r.rules.target:'Time only';return
 }
 if(c==='extend1'||c==='extend5'){
  if(!r.practice&&p!==r.players.values().next().value)return;
  const n=c==='extend5'?5:1;if(r.zone?.final){p.commandMessage='Final stand';return}r.time+=n*60;r.duration+=n*60;p.commandMessage='+'+n+' min';return
 }
 if(r.rules.allGuns&&/^equip[0-9]{1,3}$/.test(c)){
  const id=Number(c.slice(5)),n=stash(p).findIndex(v=>baseOf(v.weapon)===id);
  if(n>=0){rotate(p,n+1);p.commandMessage=''}
  return
 }
 if(c==='switch'||/^slot[0-3]$/.test(c)){
  const count=1+stash(p).length;
  const n=c==='switch'?1:(+c[4]-p.slot+count)%count;
  if(count<2||c!=='switch'&&+c[4]>=count||!n)return;
  rotate(p,n);p.commandMessage='';return
 }
 if(c==='dropGun'){
  if(r.rules.allGuns){p.commandMessage='All weapons equipped';return}
  if(p.weapon<0||r.items.length>=60){p.commandMessage='No weapon to drop or arena full.';return}
  r.items.push({id:token(),kind:'gun',weapon:p.weapon,ammo:p.ammo,lock:p.id,x:p.x,y:p.y,life:10});
  const list=stash(p);Object.assign(p,list.shift()||{weapon:-1,ammo:0});pack(p,list);
  p.buffer=0;p.slot=0;p.reload=0;p.cool=.12;p.commandMessage='Weapon dropped';return;
 }
 if(c==='dual'){
  if(p.off){p.off=null;p.offCool=0;p.commandMessage='Single gun';return}
  const ok=w=>w&&!['cutter','katana'].includes(w.model);
  const item=r.items.find(v=>v.kind==='gun'&&ok(weapons[v.weapon])&&(p.x-v.x)**2+(p.y-v.y)**2<4624);
  if(!item||p.zombie||!ok(weapons[p.weapon])){p.commandMessage='Move closer to a gun.';return}
  p.off={weapon:item.weapon,ammo:item.ammo+2*weapons[item.weapon].mag};p.offCool=0;r.items=r.items.filter(v=>v!==item);p.commandMessage='Dual '+weapons[item.weapon].name;return
 }
 if(c==='pickup'){
  const item=chosen||nearest(r.map,p,r.items);
  if(item?.power){
   if(item.power==='boost'){if(p.boost){p.commandMessage='Boost already charged.';return}p.boost=1}
   else if(item.power==='armor')p.shield=Math.max(6,p.shield);
   else if(item.power==='rush')p.rush=10;
   else if(item.power==='fury')p.fury=9;
   r.items=r.items.filter(a=>a!==item);event(r,{kind:'bonus',target:p.voiceId,bonus:item.power,x:p.x,y:p.y,life:.45});p.commandMessage='Picked up '+item.power;return
  }
  if(item&&item.kind==='gun'&&item.weapon===p.weapon&&!r.rules.ammo&&weapons[p.weapon]?.model!=='katana'){
   const count=Math.min(item.ammo,10*weapons[p.weapon].mag-p.ammo);
   if(count>0){p.ammo+=count;p.reload=0;item.ammo-=count;if(!item.ammo)r.items=r.items.filter(a=>a!==item)}
   p.commandMessage=count>0?'+'+count+' rounds':'Ammo full';return
  }
  if(!item){p.commandMessage='Move closer to a supply or weapon.';return}
  if(item.kind==='health'){if(p.hp>=(p.maxHp||100)){p.commandMessage='Health full.';return}const heal=Math.min(50,(p.maxHp||100)-p.hp);p.hp+=heal;event(r,{kind:'heal',heal,x:p.x,y:p.y,life:.5,color:'#57ffac'})}
  else if(item.kind==='gun'){if(p.weapon>=0&&1+stash(p).length<r.rules.guns){
    const list=[{weapon:p.weapon,ammo:p.ammo},...stash(p)];
    const start=(list.length-p.slot)%list.length;pack(p,list.slice(start).concat(list.slice(0,start)));p.slot=list.length;
   }else if(p.weapon>=0)r.items.push({id:token(),kind:'gun',weapon:p.weapon,ammo:p.ammo,lock:p.id,x:p.x,y:p.y,life:10});p.buffer=0;p.weapon=item.weapon;p.ammo=item.ammo;p.reload=0;p.cool=.1;}
  else if(r.rules.bombs&&equipment[item.kind]){
   p.inventory.charged=item.kind;r.items=r.items.filter(v=>v!==item);
   p.commandMessage=equipment[item.kind].name+' +25% radius';
   event(r,{kind:'bonus',target:p.voiceId,bonus:p.commandMessage,x:p.x,y:p.y,life:.42});return
  }
  else {if(!equipment[item.kind]||p.inventory[item.kind]>=capacity(p,item.kind)){p.commandMessage='Equipment inventory full.';return}p.inventory[item.kind]++;}
  r.items=r.items.filter(v=>v!==item);p.commandMessage='Picked up '+(item.kind==='gun'?weapons[item.weapon].name:item.kind==='health'?'Health':equipment[item.kind].name);return;
 }
 if(c.startsWith('use:')){
  const kind=c.slice(4),e=equipment[kind];if(!Object.hasOwn(equipment,kind)||!p.inventory[kind]||r.devices.length>=40){p.commandMessage='Equipment unavailable';return}
  if(p.tossLock>0){p.commandMessage='';return}p.tossLock=.19;if(!r.rules.bombs)p.inventory[kind]--;const toss=!['timed','mine'].includes(kind);
  const speed=(e.speed||790)*.62;
  const charged=p.inventory.charged===kind;if(charged)delete p.inventory.charged;
  r.devices.push({id:token(),kind,charged,owner:p.id,thrower:p.voiceId,throwSeq:p.commandAck,x:p.x,y:p.y-12,vx:toss?Math.cos(p.aim)*speed+p.vx*.25:0,vy:toss?Math.sin(p.aim)*speed-150+p.vy*.2:0,time:e.timer,life:30,armed:false});
  p.commandMessage=e.name+' deployed';
 }
}
function shuffle(a){
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// One copy of every ID per cycle. Deal one card from each family per
// pass. Alternate the first family if a pass boundary would repeat it.
function nextGun(r){
 if(!r.gunBag?.length){
  const rows=root.SkyfallConfig.arsenal.map(f=>({base:f.base,ids:shuffle(f.ids.slice())}));
  const order=[];let last=r.lastGunFamily;
  while(rows.some(v=>v.ids.length)){
    const a=shuffle(rows.filter(v=>v.ids.length));
    if(a.length>1&&a[0].base===last)[a[0],a[1]]=[a[1],a[0]];
    for(const f of a){last=f.base;order.push(f.ids.pop())}
  }
  r.gunBag=order.reverse()
 }
 const id=r.gunBag.pop();r.lastGunFamily=weapons[id].base??id;return id
}
function spawnDrop(r,gun){
 const spots=r.map.spots;
 if(!spots.length||r.items.length>=52)return;
 const start=Math.floor(Math.random()*spots.length);
 let point;
 for(let i=0;i<spots.length;i++){
   const v=spots[(start+i)%spots.length],x=v[0],y=v[1];
   if(r.zone&&outside(r,{x,y}))continue;
   if(!point)point=v;
   if(!r.items.some(a=>Math.abs(x-a.x)<66&&Math.abs(y-a.y)<84)){point=v;break}
 }
 if(!point)return;
 const [x,ground]=point;
 let y=ground;
 // Start above the chosen platform, below any intervening ceiling.
 for(let i=0;i<(gun?16:5)&&y>25;i++){
   if(r.map.platforms.some(([a,b,w,h])=>x+9>a&&x-9<a+w&&y-20<b+h&&y+3>b))break;
   y-=10
 }
 const types=['health','health','health',...Object.keys(equipment)];
 const power=!gun&&Math.random()<.22?['boost','armor','rush','fury'][Math.floor(Math.random()*4)]:null;
 const kind=gun?'gun':power?'power':types[Math.floor(Math.random()*types.length)];
 const weapon=gun?nextGun(r):0;
 r.items.push({id:token(),kind,power,weapon,ammo:weapons[weapon].mag,x,y,life:gun?10:15})
}
function updateEquipment(r){
 let live=0;
 for(const obj of r.items)if(obj.y<r.map.height-10&&(obj.life-=DT)>0)r.items[live++]=obj;
 r.items.length=live;
 for(const i of r.items){if(i.ground)continue;i.vy=i.kind==="gun"?900:Math.min(400,(i.vy||0)+500*DT);root.ArenaPhysics.slide(i,0,i.vy*DT,r.map.platforms,9,10,13);if(i.ground&&i.kind==="gun")i.life=Math.min(i.life,7)}
 if(!r.rules.allGuns&&(r.gunClock-=DT)<=0){
  r.gunClock+=.99;spawnDrop(r,true)
 }
 if((r.lootClock-=DT)<=0){
  r.lootClock=1.43;spawnDrop(r,false)
 }
 if((r.collectClock=(r.collectClock||0)-DT)<=0){r.collectClock=1/30;for(const p of r.players.values())collect(r,p);}
 const remaining=[];
 for(const d of r.devices){
  const base=equipment[d.kind],e=d.charged?{...base,radius:base.radius*1.25}:base;d.life-=DT;if(d.life<=0||d.y>r.map.height-10)continue;
  if(!d.cloud){
   d.vy+=500*DT;root.ArenaPhysics.slide(d,d.vx*DT,d.vy*DT,r.map.platforms,8,8,8);
   if(d.ground)d.vx*=.8;
   d.time-=DT;if(d.time<=0)d.armed=true;
   if(!d.armed||d.kind==='mine'&&![...r.players.values()].some(p=>!p.dead&&(p.id===d.owner||!allies(r,p,d.owner))&&Math.hypot(p.x-d.x,p.y-d.y)<40&&clear(r.map,d,p))){remaining.push(d);continue}
   if(d.kind==='smoke'){d.cloud=true;d.life=4;d.vx=d.vy=0}
   if(d.kind==='echo'&&!d.echoed)remaining.push({...d,id:token(),echoed:true,vx:0,vy:0,time:.68,armed:false});
   if(d.kind==='cluster'){
    for(const vx of [-195,0,195])remaining.push({...d,id:token(),kind:'grenade',vx,vy:-146,time:.44,armed:false,life:2});
   }
  }
  if(d.cloud){remaining.push(d);d.pulse=(d.pulse||0)-DT;if(d.pulse>0)continue;d.pulse=.04}
  else event(r,{kind:'blast',x:d.x,y:d.y,radius:e.radius,color:e.color,life:.55});
  for(const p of r.players.values()){
   if(p.dead)continue;
   const dist=Math.hypot(p.x-d.x,p.y-d.y);
   if(dist>=e.radius||!clear(r.map,d,p))continue;
   const lethal=['grenade','spark','nova','echo','cluster','bomb'].includes(d.kind);
   damage(r,p,lethal||d.cloud?150:Math.round(e.damage*(1-.45*dist/e.radius)),d.owner,e.name,false,lethal)
  }
 }r.devices=remaining;
}
function blast(r,b,radius){
 event(r,{kind:b.kind==='puff'?'puff':'blast',x:b.x,y:b.y,radius,color:b.color,life:.5});
 for(const q of r.players.values()){
  if(q.id===b.owner||q.dead||allies(r,q,b.owner))continue;
  const d=Math.hypot(q.x-b.x,q.y-b.y);
  if(d<radius&&clear(r.map,b,q))damage(r,q,Math.ceil(b.damage*(1-.7*Math.max(0,d-24)/radius)),b.owner,b.weapon)
 }
}
function shoot(r,p,w,second=false){
 const kind=p.zombie?'katana':w.model;
 // Rewind targets only. The shooter, bore and first flight segment all use
 // the same current pose, even at high RTT or immediately after crouching.
 const delay=(!r.practice&&kind==='bolt')?
  Math.max(0,Math.min(12,Math.round((p.latency||0)*.06))):0;
 if(!r.rules.ammo&&kind!=='katana')p.ammo--;
 p.cool=p.zombie ? .92 :w.delay*(p.fury>0?.58:1);p.shotSeq++;
 const tip=root.ArenaPhysics.muzzle(p,w,second,0,!!p.off);
 event(r,{kind:'shot',hand:second?1:0,dual:!!p.off,owner:p.voiceId,x:tip.ox,y:tip.oy,aim:p.aim,weapon:p.weapon,life:.22,color:p.color,zombie:p.zombie});
 const release=r.eventSeq;
 if(kind==='cutter')p.cutterLock=5;
 if(kind==='katana'){
  for(const q of r.players.values()){
   if(p===q||q.dead||allies(r,q,p.id))continue;
   const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
   if(d<(p.zombie?59:95)&&(d<26||Math.cos(Math.atan2(dy,dx)-p.aim)>.28)&&clear(r.map,p,q))damage(r,q,p.zombie?22:w.damage,p.id,p.zombie?'Claws':w.name)
  }
  return
 }
 for(let j=0;j<w.pellets;j++){
  const a=p.aim+rand(-w.spread,w.spread);
  r.bullets.push({delay,lead:tip.reach,boreX:tip.x,boreY:tip.y,x:tip.ox,y:tip.oy,
   trace:release*16+j,shooter:p.voiceId,hand:second?1:0,vx:Math.cos(a)*w.velocity,vy:Math.sin(a)*w.velocity,life:w.life,damage:Math.round(w.damage*(w.base===8&&!p.ground?1.24:w.base===9&&p.hp<=p.maxHp*.4?1.4:1)),owner:p.id,color:w.paint,tint:w.tint,style:w.id,weapon:w.name,kind,bounces:0});
 }
}
// Sweep the full path on the authoritative 120 Hz clock, including the release.
function runCutter(r,b){
 if(b.ticks==null){b.ticks=600;b.cleared=false}
 // The first sweep also travels to the mouth of the disc launcher.
 const speed=Math.max(1,Math.hypot(b.vx,b.vy)),flight=DT+(b.lead||0)/speed;
 b.lead=0;
 const steps=Math.ceil(speed*flight/4);
 for(let j=0;j<steps;j++){
  if(root.ArenaPhysics.discStep(b,flight/steps,r.map.platforms)){
   event(r,{kind:'impact',x:b.x,y:b.y,color:b.color,life:.14});
  }
  for(const q of r.players.values()){
   const touch=Math.abs(q.x-b.x)<25&&b.y>q.y-(q.crouch?32:44)&&b.y<q.y+35;
   if(q.id===b.owner&&!b.cleared){
    if(!touch||b.bounces)b.cleared=true;
    else continue
   }
   if(!q.dead&&touch)damage(r,q,q.hp,b.owner,b.weapon,false,true)
  }
 }
 b.life=--b.ticks*DT;
 if(!b.ticks){
  event(r,{kind:'blast',x:b.x,y:b.y,radius:160,color:b.color,life:.55});
  for(const p of r.players.values())if(!p.dead&&Math.hypot(p.x-b.x,p.y-b.y)<=160&&clear(r.map,b,p))damage(r,p,p.hp,b.owner,b.weapon,false,true)
 }
}

function projectiles(r){
 for(const b of r.bullets){
  if(b.kind==="cutter"){runCutter(r,b);continue}
  const rewind=b.delay||0;
  if(rewind)b.delay--;
  const cannon=b.kind==='cannon',rocket=b.kind==='rocket',flame=b.kind==='flame';
  if(cannon||b.kind==='bow')b.vy+=DT*(cannon?265:120);
  if(flame)b.vy-=DT*125;
  // First travel along the barrel, then fan pellets out from its end.
  // Every shot advances exactly one tick after release, independent of RTT.
  const startX=b.x,startY=b.y,lead=b.lead||0;
  const barrel=lead?Math.ceil(lead/3):0;
  const flight=Math.max(1,Math.ceil(Math.max(Math.abs(b.vx),Math.abs(b.vy))*DT/5));
  b.lead=0;
  for(let j=1;j<=barrel+flight&&b.life>0;j++){
   const x=b.x,y=b.y;
   if(j<=barrel){
    b.x=startX+(b.boreX-startX)*j/barrel;b.y=startY+(b.boreY-startY)*j/barrel
   }else{b.x+=b.vx*DT/flight;b.y+=b.vy*DT/flight}
   let wall;for(const a of root.ArenaPhysics.nearby(r.map.platforms,b.x,b.y))if(hitBox(b.x,b.y,a)){wall=a;break}
   if(wall||b.x<0||b.x>r.map.width||b.y<0||b.y>r.map.height){
    b.x=x;b.y=y;
    if(!flame)event(r,{kind:'impact',x,y,color:b.color,life:.25});
    b.life=0;break
   }
   for(const q of r.players.values()){
    if(q.id===b.owner||allies(r,q,b.owner)||q.dead||q.shield>0)continue;
    const back=rewind?Math.min(rewind,q.history.length):0;
    const body=back?q.history[(q.historyIndex+13-back)%13]:q;
    if(!body||body.shield>0)continue;
    if(Math.abs(body.x-b.x)<16&&Math.abs(body.y-4+(body.crouch?6:0)-b.y)<27-(body.crouch?6:0)){
     if(!cannon&&!rocket&&b.kind!=='puff'){damage(r,q,b.damage,b.owner,b.weapon,!flame&&b.y<body.y-(body.crouch?1:13));}
     b.life=0;break
    }
   }
  }
  b.life-=DT;
  if(b.kind==='puff'&&b.life<=0)blast(r,b,82);
  if((cannon||rocket)&&b.life<=0)blast(r,b,cannon?132:158)
 }
 if(r.bullets.length){let n=0;for(const b of r.bullets)if(b.life>0)r.bullets[n++]=b;r.bullets.length=n}
}
function wave(r,n){
 for(const [id,p] of r.players)if(p.zombie)r.players.delete(id);
 r.wave=n;
 for(let i=0;i<Math.min(10,1+n*2);i++){
  const z=player(r,'Walker '+(i+1),true);
  z.zombie=true;z.team=1;z.weapon=z.loadout=0;z.color='#9bd16a';z.shield=.6;z.hp=45+Math.min(n,8)*14;z.ammo=1;spawn(z)
 }
}
function spreadTeamSpawns(map,count){
 const used=[],points=map.spots;
 return Array.from({length:count},(_,team)=>{
  const target=-Math.PI/2+team*Math.PI*2/count;
  let best=null,bestScore=Infinity;
  for(const point of points){
   const [x,y]=point,angle=Math.atan2(y-map.height/2,x-map.width/2);
   const delta=Math.atan2(Math.sin(angle-target),Math.cos(angle-target));
   const radius=Math.hypot(x-map.width/2,y-map.height/2);
   const spacing=used.reduce((sum,prior)=>sum+Math.max(0,190-Math.hypot(x-prior[0],y-prior[1]))*5,0);
   const score=Math.abs(delta)*900+Math.abs(radius-820)+spacing;
   if(score<bestScore){best=point;bestScore=score}
  }
  if(best)used.push(best);
  return best?[best]:[]
 })
}
function setTeams(r){
 if(!!r.map.big!==(r.mode==="tdm"))r.map=roomMap(r.mapIndex,r.gates,r.mode);
 r.matchId=token();r.victor=null;r.winningTeam=null;resetZone(r);
 let n=0;const teamCounts=[];
 const sizes=squads.sizes(r.format),slots=sizes.flatMap((k,i)=>Array(k).fill(i));
 r.scores=sizes.map(()=>0);
 r.teamSpawns=r.mode==='tdm'&&sizes.length>2?spreadTeamSpawns(r.map,sizes.length):r.map.teamSpawns||null;
 for(const p of r.players.values()){
  p.team=teamModes.has(r.mode)?(r.format==='auto'?n%2:(p.squad??slots[n])):-1;
  p.teamSpawnIndex=p.team<0?0:(teamCounts[p.team]||0);if(p.team>=0)teamCounts[p.team]=p.teamSpawnIndex+1;
  delete p.wants;
  if(p.team>=0)p.color=colors[r.uniforms[p.team]];
  n++;p.cutterLock=0;p.kills=p.deaths=p.commandAck=p.hits=p.best=p.headshots=0;p.commandMessage='';p.input={};p.dead=1;
 }
 for(const p of r.players.values())spawn(p)
}
function results(r){
 if(r.mode==='tdm'&&r.winningTeam==null&&r.rules.target&&r.scores.some(score=>score>=r.rules.target))r.winningTeam=r.scores.findIndex(score=>score>=r.rules.target);
 if(r.mode==='tdm'&&r.winningTeam!=null)r.winner=squads.letter(r.winningTeam);
 else if(r.time>0&&['teams','tdm','solo'].includes(r.mode))return;

 const rank=[...r.players.values()].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths);
 const alive=rank.filter(q=>!q.dead),teams=teamModes.has(r.mode);
 if(r.mode==='zombies'){
  const human=rank.find(p=>!p.bot);
  if(r.time<=0)r.winner=human.dead?'Horde':human.name;
  else if(!human.dead&&alive.length===1){
   wave(r,r.wave+1);human.hp=Math.min(human.maxHp||100,human.hp+30)
  }
 }else if(r.mode==='survival'){
  if(r.time<=0){
   const ranked=alive.sort(victory),best=ranked[0];
   r.winner=!best||ranked[1]&&!victory(best,ranked[1])?'Draw':best.name;
  }else if(r.zone?.final&&alive.length<=1&&!rank.some(p=>p.dead>0&&p.dead<500))r.winner=alive[0]?.name||'Draw';
 }else if(r.mode==='royal'||r.mode==='teamSurvival'){
  if(r.mode==='royal')gauntlet(r);
  const teamsAlive=[...new Set([...r.players.values()].filter(p=>!p.dead).map(p=>p.team))],pending=rank.some(p=>p.dead>0&&p.dead<500);
  if((r.zone?.final||r.mode==='royal')&&teamsAlive.length<=1&&!pending){
   r.winner=teamsAlive.length?squads.letter(teamsAlive[0]):'Draw'
  }else if(r.time<=0){
   const totals=r.scores.map((_,team)=>rank.filter(p=>p.team===team).reduce((sum,p)=>sum+(p.dead?0:p.hp*1000)+p.kills,0));
   const best=Math.max(...totals),i=totals.indexOf(best);
   r.winner=i===totals.lastIndexOf(best)?squads.letter(i):'Draw'
  }
 }else if(r.time<=0&&!r.winner){
  const best=Math.max(...r.scores),i=r.scores.indexOf(best);
  r.winner=teams?(i===r.scores.lastIndexOf(best)?squads.letter(i):'Draw'):
   (rank.length&&rank.filter(p=>p.kills===rank[0].kills).length===1?rank[0].name:'Draw')
 }
 if(r.winner){
  if(!teams){
   const best=r.mode==='survival'?alive[0]:r.mode==='zombies'?r.players.values().next().value:rank[0];
   const won=r.mode==='survival'?r.winner!=='Draw'&&!!alive[0]:r.mode==='zombies'?!best.dead:
    r.winner!=='Draw'&&r.winner===best.name;
   r.victor=won?best.voiceId:null
  }
  r.mvp=(teams?rank.find(p=>squads.letter(p.team)===r.winner):rank[0])?.name;
  r.reset=7
 }
}

function tick(r){

 if(!r.players.size){rooms.delete(r.code);return;}
 if(r.winner){r.reset-=DT;if(r.reset<=0){if(!r.practice){r.stage='waiting';r.winner=null;return}resetZone(r);r.hazard=null;r.winner=null;r.bullets=[];r.effects=[];r.feed=[];r.items=[];r.devices=[];r.lootClock=1;r.scores=[0,0];setTeams(r);if(r.mode==="zombies"){r.players.values().next().value.team=0;wave(r,1)}seedLoot(r)}return}
 r.time-=DT;if(r.zone)zoneStep(r);hazardStep(r);gatesStep(r);
 if(r.effects.length){
  let live=0;
  for(const e of r.effects)if((e.life-=DT)>0)r.effects[live++]=e;
  r.effects.length=live
 }
 for(const p of r.players.values()){
  if(p.dead>0){p.cutterLock=Math.max(0,(p.cutterLock||0)-DT);if(p.dead>500)continue;p.dead-=DT;if(p.dead<1e-8)spawn(p);continue}
  const i=p.bot?botInput(p,r):p.input;
  poweredTick(p);
  if(!p.zombie&&(p.powerClock-=DT)<=0){p.powerClock=24;const ability=p.person%12;if(ability===3)p.shield=4;if(ability===4)p.rush=5;if(ability===7){p.fuel=100;p.boost=5}if(ability===9)p.fury=5;if(ability===1||ability===6||ability===0){for(const q of r.players.values())if(q!==p&&!q.dead&&!allies(r,q,p.id)&&Math.hypot(q.x-p.x,q.y-p.y)<100){if(ability===1){q.vx*=.1;q.vy*=.1}else damage(r,q,Math.ceil(q.maxHp*.12),p.id,'EVO power')}}if(ability===2)p.shield=1.5;if(ability===8)p.rescue=1;event(r,{kind:'blast',x:p.x,y:p.y,radius:75,color:p.color,life:.35});}
  p.cutterLock=Math.max(0,p.cutterLock-DT);p.tossLock=Math.max(0,p.tossLock-DT);p.shield=Math.max(0,p.shield-DT);p.cool=Math.max(0,p.cool-DT);
  p.aim=Number.isFinite(i.aim)?i.aim:p.aim;
  if(!r.practice){
   const row=p.history[p.historyIndex]||(p.history[p.historyIndex]={});
   row.crouch=p.crouch;row.x=p.x;row.y=p.y;row.shield=p.shield;p.historyIndex=(p.historyIndex+1)%13
  }
  p.prevX=p.x;p.prevY=p.y;
  p.rush=Math.max(0,p.rush-DT);p.fury=Math.max(0,p.fury-DT);p.swapLock=Math.max(0,p.swapLock-DT);
  if(p.falling){well(r,p,i);continue}
  if(p.rescue>0){p.rescue-=DT;step(p,{...i,jet:true,thrust:1},DT,r.map.platforms,r.time)}
  else step(p,i,DT,r.map.platforms,r.time);

  electric(r,p);if(p.dead)continue;
  if(p.rescue<=0&&well(r,p,i))continue;
  if(outside(r,p)){
   p.zoneHit-=DT;
   if(p.zoneHit<=0){p.zoneHit=.5;if(p.shield<=0)damage(r,p,[0,3,6,11][r.zone.stage],p.id,'Zone');if(p.dead)continue}
  }
  
  if(p.bot&&!p.zombie&&p.think>.12&&(p.weapon===0||p.weapon===9)&&r.items.some(v=>v.kind==='gun'&&v.weapon!==0&&v.weapon!==9&&(p.x-v.x)**2+(p.y-v.y)**2<4624))command(r,p,'pickup');
  const w=weapons[p.weapon];if(!w)continue;if(r.rules.ammo){p.ammo=w.mag;p.reload=0}else if(p.reload>0){p.reload-=DT;if(p.reload<=0){p.ammo=w.mag;p.reload=0}}
  if((i.reload||p.ammo===0&&i.autoReload!==false)&&p.reload===0&&p.ammo<w.mag)p.reload=w.reload;
  if(i.fire&&!p.trigger&&p.cool<=.065&&p.reload===0)p.buffer=.075;
  else p.buffer=i.fire?Math.max(0,(p.buffer||0)-DT):0;
  p.trigger=!!i.fire;
  if((w.model!=='cutter'||!p.cutterLock)&&(i.fire||p.buffer>0)&&p.cool===0&&p.reload===0&&p.ammo>0){shoot(r,p,w);p.buffer=0}
  p.offCool=Math.max(0,(p.offCool||0)-DT);
  if(p.off&&i.fire&&!p.zombie&&p.offCool===0&&!['cutter','katana'].includes(w.model)){
   const o=weapons[p.off.weapon],keep=[p.weapon,p.ammo,p.cool,p.aim];
   p.weapon=p.off.weapon;p.ammo=p.off.ammo;shoot(r,p,o,true);
   p.off.ammo=p.ammo;p.offCool=p.cool;[p.weapon,p.ammo,p.cool,p.aim]=keep;if(p.off.ammo<=0)p.off=null
  }
 }
 projectiles(r);updateEquipment(r);results(r);
}
function state(r,p){return {restart:r.reset,hazard:r.hazard,floodY:r.floodY,zone:r.zone,matchId:r.matchId||(r.matchId=token()),victor:r.victor,stats:{hits:p.hits,headshots:p.headshots,best:p.best},rules:r.rules,wave:r.wave,mvp:r.mvp,mode:r.mode,scores:r.scores,stepped:r.stepped,room:r.code,you:p.id,practice:r.practice,mapIndex:r.mapIndex,difficulty:r.map.difficulty,commandAck:p.commandAck,commandMessage:p.commandMessage,items:r.items,devices:r.devices,gates:(r.gates||[]).map(g=>({id:g.id,x:g.block[0],y:g.block[1],w:g.block[2],h:g.block[3],open:g.open,seconds:Math.max(0,g.open?g.period-g.elapsed:g.period-g.openDuration-g.elapsed)})),messages:r.messages,feed:r.feed,voiceId:p.voiceId,time:Math.max(0,r.time),winner:r.winner,reset:r.reset,players:[...r.players.values()].map(q=>({boost:q.boost,falling:q.falling,rush:q.rush,fury:q.fury,rescue:q.rescue,infiniteFly:q.infiniteFly,streak:q.streak,zombie:q.zombie,team:q.team,id:q===p?'you':q.voiceId,voiceId:q.voiceId,voice:q.voice===true,face:q.face,bag:q.bag,person:q.person,skin:q.skin,dye:q.dye,hair:q.hair,helmet:q.helmet,suit:q.suit,weapon:q.weapon,off:weapons[q.weapon]&&!q.zombie&&!['katana','cutter'].includes(weapons[q.weapon].model)?q.off?.weapon:undefined,shotSeq:q.shotSeq,cool:q===p?q.cool:0,offCool:q===p?q.offCool||0:0,offAmmo:q===p?q.off?.ammo:0,cutterLock:q.cutterLock,crouch:q.crouch,ground:q.ground,drop:q.drop,launch:q.launch,exhausted:q.exhausted,name:q.name,bot:q.bot,color:q.color,x:q.prevX+(q.x-q.prevX)*r.alpha,y:q.prevY+(q.y-q.prevY)*r.alpha,stride:q.stride,extraSlots:q===p&&!r.rules.allGuns&&q.reserve.length?q.reserve.map(v=>v.weapon):undefined,slot:q.slot,carried:q.weapon<0?0:1+Number(q.spare>=0)+q.reserve.length,grenadeLimit:q.grenadeLimit,spare:q.spare,spareAmmo:q.spareAmmo,vx:q.vx,vy:q.vy,hp:q.hp,maxHp:q.maxHp||100,fuel:q.fuel,ammo:q.ammo,inventory:q===p?q.inventory:undefined,reload:q.reload,shield:q.shield,dead:q.dead,aim:q.aim,jet:q.jet,kills:q.kills,deaths:q.deaths})),bullets:r.bullets.map(({x,y,color,vx,vy,kind,life,tint,style,bounces,trace,shooter,hand})=>({x,y,color,vx,vy,kind,life,tint,style,bounces,trace,shooter,hand})),effects:r.effects}}

// The local match advances on the render clock. No independent polling timer or prediction.
function runFrame(r,elapsed){
 r.acc+=clamp(elapsed,0,.1);
 r.stepped=false;while(r.acc+1e-10>=DT){r.stepped=true;tick(r);r.acc-=DT}
 r.alpha=clamp(r.acc/DT,0,1);
}
function response(v){return JSON.parse(JSON.stringify(v))}
function api(url,data={}){
 if(url==='/api/config')return {W,H,maps,weapons,avatars,equipment,iceServers:[]};
 if(url==='/api/join'){
  if(data.mode!=='practice')throw Error('Use Play LAN for multiplayer.');
  rooms.clear();const r=newRoom(true,data.mapIndex,data.rules),p=player(r,String(data.name||'Pilot').trim().slice(0,18)||'Pilot',false,data.profile);
  r.skill=clamp(+data.rules?.skill||2,1,3);
  r.mode=['zombies','survival','teams','tdm','royal','teamSurvival'].includes(data.rule)?data.rule:'solo';
  r.uniforms=squads.bands(data.uniforms);
  resetZone(r);if(r.mode==='zombies'){p.team=0;wave(r,1)}
  else{
   r.format=data.format&&data.format!=='auto'?squads.sizes(data.format).join('v'):'auto';
   const count=teamModes.has(r.mode)&&r.format!=='auto'?squads.total(r.format):r.mode==='solo'?1+clamp(+data.rules?.bots||3,1,7):4;
   ['Echo','Nova','Vex','Odin','Iris','Rook','Ace','Mako','Hex'].slice(0,count-1).forEach(n=>player(r,n,true));setTeams(r)
  }
  seedLoot(r);
  return response({token:p.id,room:r.code,state:state(r,p)});
 }
 const r=rooms.get(data.room),p=r?.players.get(data.token);
 if(!p)throw Error('Match ended. Start a new practice round.');
 if(url==='/api/leave'){rooms.delete(r.code);return {ok:true}}
 if(url==='/api/input'){
  p.last=Date.now();
  applyInput(r,p,data);
  if(Number.isFinite(data.elapsed))runFrame(r,data.elapsed);
  return state(r,p);
 }
 if(url==='/api/signals')return {signals:[]};
 throw Error('Online features require a multiplayer server.');
}
// Online worlds are persisted without circular references. The server owns timing,
// health, ammo, inventory and score. Only control samples come from the browser.
function repack(r){
 const {map,players,...data}=r;
 return JSON.stringify({...data,players:[...players.values()].map(({room,...p})=>p)});
}
function unpack(text){
 const r=JSON.parse(text);r.map=roomMap(r.mapIndex,r.gates||[],r.mode);
 r.players=new Map(r.players.map(p=>[p.id,{...p,room:r}]));return r
}
function createOnline(k,m,mode,now,opts){
 const r=newRoom(false,m,opts);rooms.delete(r.code);r.code=k;
 r.mode=['teams','survival','tdm','royal','teamSurvival'].includes(mode)?mode:'solo';r.map=roomMap(r.mapIndex,r.gates,r.mode);r.scores=[0,0];r.stage='waiting';r.now=now;r.round=0;
 return r;
}
function configureOnline(r,data){
 r.rules=limits(data.rules);
 r.mode=['teams','survival','tdm','royal','teamSurvival'].includes(data.mode)?data.mode:'solo';
 r.mapIndex=index(data.mapIndex,maps);r.gates=gatesFor(r.mapIndex);r.map=roomMap(r.mapIndex,r.gates,r.mode);
 r.format=teamModes.has(r.mode)?data.format==='auto'?'2v2':squads.sizes(data.format).join('v'):'auto';
 r.uniforms=squads.bands(data.uniforms);r.scores=teamModes.has(r.mode)?squads.sizes(r.format).map(()=>0):[0,0];
 if(teamModes.has(r.mode)){
  const sizes=squads.sizes(r.format),counts=sizes.map(()=>0);
  for(const p of r.players.values()){
   let team=Number.isInteger(p.squad)&&p.squad>=0&&p.squad<sizes.length&&counts[p.squad]<sizes[p.squad]?p.squad:-1;
   if(team<0)team=sizes.map((size,i)=>({i,count:counts[i],size})).filter(v=>v.count<v.size).sort((a,b)=>a.count-b.count)[0]?.i??-1;
   p.squad=team;counts[team]++;delete p.wants
  }
 }else for(const p of r.players.values()){delete p.squad;delete p.wants}
}
function addPilot(r,data,key,now){
 const roster=[...r.players.values()];
 const raw=typeof data.name==='string'?data.name:'';
 const base=raw.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/gu,'').trim().slice(0,18)||'Pilot';
 let name=base;
 for(let n=2;roster.some(q=>q.name===name);n++)name=base.slice(0,15)+' '+n;
 const av=profile(data.profile);
 const p=player(r,name,false,av);p.secret=key;p.last=now;
 if(roster.some(q=>q.color===p.color))p.color=colors.find(c=>!roster.some(q=>q.color===c));
 return p;
}
function startRound(r,now){
 resetZone(r);r.round++;r.stage='playing';r.time=r.rules.minutes*60;r.winner=null;r.winningTeam=null;r.scores=[0,0];r.now=now;
 r.startAt=now+2600;r.bullets=[];r.items=[];r.devices=[];r.effects=[];r.feed=[];r.acc=0;r.lootClock=6;
 setTeams(r);seedLoot(r);
}
function seedLoot(r){
 r.gunBag=[];r.gunClock=.20;r.lootClock=1.25;
 for(let j=0;j<6;j++)spawnDrop(r,false)
}
function applyInput(r,p,data){
 p.input={autoLoot:data.autoLoot===true,autoReload:data.autoReload!==false,move:clamp(Number(data.move)||0,-1,1),jet:data.jet===true,thrust:Number.isFinite(data.thrust)?clamp(data.thrust,0,1):1,drop:data.drop===true,
  aim:Number.isFinite(data.aim)?data.aim:p.aim,fire:data.fire===true,reload:data.reload===true};
 if(Number.isSafeInteger(data.commandId)&&data.commandId>p.commandAck&&typeof data.command==='string'){
  p.commandAck=data.commandId;p.commandMessage='';
  if((!p.dead||data.command.startsWith("extend")||data.command.startsWith("preset"))&&!r.winner){p.aim=p.input.aim;command(r,p,data.command)}
  else p.commandMessage='Unavailable while respawning or between rounds.';
 }
}
function advance(r,controls,now){
 now=Math.max(now,r.now);
 if(r.stage==='playing'&&now>r.startAt){
  let dt=Math.max(0,(now-Math.max(r.now,r.startAt))/1000);
  for(const p of r.players.values()){
   const i=controls[p.secret];
   if(!i||i.round!==r.round||now-i.at>350)p.input={};
   else {applyInput(r,p,i);p.ack=i.seq;p.ackAt=i.at}
  }
  // A disconnected room never burns through minutes of physics on a single request.
  if(dt>.5&&!r.winner)r.time-=dt-.5;
  dt=Math.min(dt,.5);
  while(dt>1e-8&&r.stage==='playing'){const step=Math.min(.1,dt);runFrame(r,step);dt-=step}
 }
 r.now=now;
}
function snapshot(r,p){
 const s=state(r,p); delete s.you;
 s.players.sort((a,b)=>Number(b.id==='you')-Number(a.id==='you'));
 s.countdown=Math.max(0,(r.startAt-r.now)/1000);s.ack=p.ack||0;s.heldMs=Math.max(0,r.now-(p.ackAt||r.now));
 return s;
}
root.SkyfallLocal={api,nearest,online:{repack,unpack,createOnline,configureOnline,addPilot,startRound,advance,snapshot}};

})(globalThis);