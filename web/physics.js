(function(root){
'use strict';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
// Each immutable arena gets a small table of local colliders. Include 64
// units around each cell for the body's extent and its swept movement.
const partitions=new WeakMap();
function nearby(blocks,x,y){
 if(x<0||x>=blocks.width||y<0||y>=blocks.height||!blocks.width||blocks.length<10)return blocks;
 const stride=Math.ceil(blocks.width/128);let table=partitions.get(blocks);
 if(!table){
  table=Array.from({length:stride*Math.ceil(blocks.height/128)},(_,i)=>{
   const a=(i%stride)*128,b=Math.floor(i/stride)*128;
   return blocks.filter(([x,y,w,h])=>x+w>=a-64&&x<=a+192&&y+h>=b-64&&y<=b+192)
  });
  partitions.set(blocks,table)
 }
 return table[(x>>7)+(y>>7)*stride]
}
// Axis-separated swept contacts. Positions are at the belt, 23 units above the soles.
function slide(p,dx,dy,blocks,rx=13,head=32,foot=23){
 const ox=p.x,oy=p.y,W=blocks.width||2880,H=blocks.height||1440;
 if(Math.abs(dx)+rx<=64&&Math.abs(dy)+Math.max(head,foot)<=64)blocks=nearby(blocks,ox,oy);
 let x=clamp(ox+dx,rx,W-rx),y=clamp(oy+dy,head,H-foot);
 if(dx)for(const [l,t,w,h] of blocks){
  if(oy+foot<=t||oy-head>=t+h)continue;
  if(dx>0&&ox+rx<=l&&x+rx>l)x=l-rx;
  if(dx<0&&ox-rx>=l+w&&x-rx<l+w)x=l+w+rx;
 }
 let grounded=false;p.footing=false;
 for(const [l,t,w,h] of blocks){
  if(x+rx<=l||x-rx>=l+w)continue;
  if(dy>=0&&oy+foot<=t&&y+foot>=t){y=t-foot;grounded=true;p.footing=x>=l+16&&x<=l+w-16}
  if(dy<0&&oy-head>=t+h&&y-head<t+h)y=t+h+head;
 }
 if(Math.abs(x-ox-dx)>.00001)p.vx=0;
 if(grounded||Math.abs(y-oy-dy)>.00001)p.vy=0;
 p.x=x;p.y=y;p.ground=grounded;
}
function pulse(t,offset){return (t+offset*1.5)%6}
function step(p,i,dt,blocks,clock=0){
 let surface='',wind=0,lift=0;
 if(blocks.zones)for(const [x,y,w,h,key,offset] of blocks.zones){
  if(p.x<x||p.x>x+w||p.y+21<y||p.y-15>y+h)continue;
  const beat=pulse(clock,offset);
  if(key==='gust')wind=(beat<3?1:-1)*138;
  if(key==='lift'&&beat<3.5)lift=-245;
  surface=key;break
 }
 const glide=p.ground&&surface==='ice',drag=p.ground&&(surface==='mud'||surface==='sand');
 const prior=p.vx,gun=p.zombie?null:root.SkyfallConfig?.weapons[p.weapon],boost=gun?.evo===2?1.18:1;
 const m=clamp(Number(i.move)||0,-1,1),speed=p.zombie?221:p.bot?312:p.rush>0?511:397;
 p.vx+=(m*speed*boost-p.vx)*(1-Math.exp(-(p.bot?(p.ground?(m?15:23):(m?9:7)):p.ground?(m*p.vx<0?42:m?39:48):(m*p.vx<0?35:m?30:36))*dt));
 if(glide)p.vx=prior+(p.vx-prior)*.095;
 if(!m&&Math.abs(p.vx)<.6)p.vx=0;
 if(!i.jet||p.fuel>26)p.exhausted=false;
 p.jet=!!i.jet&&!p.exhausted&&p.fuel>0;
 if(p.jet){
  // Map the upper part of the stick to continuous thrust. Keyboard and bots keep full lift.
  const thrust=Number.isFinite(i.thrust)?clamp(i.thrust,0,1):1;
  const rate=p.bot?(p.vy>0?6.4:3.8):(p.vy>0?21:15);
  p.vy+=((p.bot?-388:-467*thrust*(gun?.base===11?1.19:1))-p.vy)*(1-Math.exp(-dt*rate));
  p.fuel=p.infiniteFly?100:Math.max(0,p.fuel-21*dt*(gun?.evo===3?.65:1));if(!p.fuel)p.exhausted=true
 }else{
  p.fuel=Math.min(100,p.fuel+(p.ground?48:9)*dt*(gun?.base===7?2:1));
  p.launch=Math.max(0,(p.launch||0)-dt);
  if(!p.bot&&p.vy<0&&!p.launch)p.vy*=Math.exp(-(i.drop?28:15)*dt);
  p.vy=Math.min(560,p.vy+(i.drop?1950:890)*dt)
 }
 const w=blocks.water,wet=!!w&&p.x>w[0]&&p.x<w[0]+w[2]&&p.y+23>w[1]&&p.y+23<=w[1]+w[3]+2;
 if(lift&&!i.drop&&!p.jet)p.vy=Math.max(-330,p.vy-1600*dt);
 slide(p,(p.vx*(wet?.6:drag?(surface==='mud'?.49:.68):1)+wind)*dt,p.vy*dt,blocks);
 if(p.ground&&blocks.pads?.some(([x,y])=>Math.abs(p.x-x)<26&&Math.abs(p.y-y)<6)){p.vy=-640;p.ground=false;p.launch=.45}
 p.crouch=!!(i.drop&&p.ground&&!p.bot&&!p.jet);p.stride=(p.stride||0)+(p.ground?p.vx*dt*.045:0);
 return p
}
// The same swept ricochet motion drives gameplay, previews and LAN rendering.
function discStep(b,dt,blocks){
  const vx=b.vx,vy=b.vy;
  slide(b,vx*dt,vy*dt,blocks,10,10,10);
  const hitX=vx&&!b.vx,hitY=vy&&!b.vy;
  if(hitX||hitY){
   const turn=(++b.bounces%2?1:-1)*.29;
   let a=Math.atan2(hitY?-vy:vy,hitX?-vx:vx)+turn;
   const speed=Math.hypot(vx,vy);
   b.vx=Math.cos(a)*speed;b.vy=Math.sin(a)*speed;
   if(hitX)b.vx=-Math.sign(vx)*Math.abs(b.vx);
   if(hitY)b.vy=-Math.sign(vy)*Math.abs(b.vy);
   return true
  }
  return false
}
function projectDisc(b,seconds,blocks){
 const copy={x:b.x,y:b.y,vx:b.vx,vy:b.vy,bounces:b.bounces||0};
 const ticks=Math.round(Math.min(seconds,b.life)*120);
 const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)/480));
 for(let j=0;j<ticks*n;j++)discStep(copy,1/(120*n),blocks);
 return copy
}
// World-space trigger and bore geometry shared by the engine, hands,
// muzzle flashes and reticle. Both hands rotate through the same full circle.
function mount(aim,crouch,dual,second=false){
 const dx=Math.cos(aim),dy=Math.sin(aim);
 const offset=dual?(second?-1:1)*(4.8+6.4*dy*dy):0;
 const x=dual?-dy*offset:11.8*dy*dy;
 const y=-9+(crouch?12:0)+dx*offset;
 const reach=dual?(second?11:7.6):8;
 return {dx,dy,x,y,reach,gripX:x+dx*reach,gripY:y+dy*reach}
}
// The point where the projectile leaves the visible barrel. The initial
// collision sweep still checks the entire bore so a long gun cannot skip cover.
function muzzle(p,w,second=false,kick=0,dual=p.off!=null){
 const m=mount(p.aim,p.crouch,dual,second),reach=m.reach-.55*kick+w.rig.muzzle;
 const ox=p.x+m.x,oy=p.y+m.y;
 return {x:ox+m.dx*reach,y:oy+m.dy*reach,ox,oy,dx:m.dx,dy:m.dy,reach}
}
root.ArenaPhysics={mount,muzzle,step,slide,nearby,pulse,discStep,projectDisc};
})(globalThis);