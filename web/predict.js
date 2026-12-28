'use strict';
// The client owns presentation only. Damage, ammo, collisions and command
// acceptance still come from the host. No score or position is sent as input.
const RiftMotion=(()=>{
 function terrain(r,s,base){
   if(!s.gates?.length)return base;
   const mask=s.gates.map(g=>g.open?0:1).join('');
   if(r.terrain?.base===base&&r.terrain.mask===mask)return r.terrain.blocks;
   const blocks=base.slice();
   for(const k of ['zones','width','height','pads','water'])blocks[k]=base[k];
   for(const g of s.gates)if(!g.open)blocks.push([g.x,g.y,g.w,g.h]);
   r.terrain={mask,base,blocks};return blocks
 }
 function move(p,input,seconds,blocks,time){
   if(seconds<=0)return;
   const n=Math.ceil(seconds*120),h=seconds/n;
   for(let i=0;i<n;i++)ArenaPhysics.step(p,input,h,blocks,time-h*i)
 }
 function record(r,input,at){
   const a=r.history38||(r.history38=[]);
   a.push({at,seq:input.seq,move:input.move,jet:input.jet,thrust:input.thrust,drop:input.drop});
   while(a.length>40||a[0].at<at-950)a.shift()
 }
 function reset(r){
   r.bridge=null;r.follow=null;r.lastRendered=null;r.history38=[];r.thrown=new Map();r.flown=new Map();r.shotCues=null
 }
 function predict(r,s,q,input,dt,now,blocks){
   let f=r.follow;
   const locked=q.dead||q.falling||q.rescue>0||s.countdown||s.winner;
   if(locked||!f||f.deaths!==q.deaths||f.match!==s.matchId){
     r.follow=locked?null:{match:s.matchId,deaths:q.deaths,last:s,body:{...q},dx:0,dy:0};
     return locked?{...q}:{...q,aim:Number.isFinite(input.aim)?input.aim:q.aim}
   }
   const p=f.body;
   // Integrate local touch every render, even while the next reply is in flight.
   move(p,input,dt,blocks,s.time);
   p.aim=input.aim;
   if(f.last!==s){
     f.last=s;
     const a=r.history38||[];
     const next={...q};
     let pos=a.length-1;
     while(pos>=0&&a[pos].seq>s.ack)pos--;
     // Project the acknowledged snapshot to the input timeline, then replay
     // subsequent control changes exactly once. Never pull towards an old
     // position every frame while waiting for the next snapshot.
     let t=r.received-(r.host?0:Math.min(420,r.rtt||0));
     if(pos>=0&&a[pos].seq===s.ack)t=a[pos].at+Math.min(80,s.heldMs||0);
     t=clip(t,now-480,now);
     let control=a[pos]||a[0]||input;
     for(let i=Math.max(0,pos+1);i<a.length;i++){
       const end=clip(a[i].at,t,now);
       move(next,control,(end-t)*.001,blocks,s.time);
       t=end;control=a[i]
     }
     const live=Math.max(t,now-Math.min(dt*1000,16));
     move(next,control,(live-t)*.001,blocks,s.time);
     move(next,input,(now-live)*.001,blocks,s.time);
     const dx=next.x-p.x,dy=next.y-p.y;
     const error=Math.hypot(dx,dy);
     if(r.diag)r.diag.peak=Math.max(r.diag.peak,error);
     if(error>360||f.stuck>20){
       if(r.diag)r.diag.resets++;
       f.stuck=0;
       Object.assign(p,next);f.dx=f.dy=0
     }else{
       // A timestamp quantised to a host tick is uncertain by several
       // pixels. Ignore that deadband instead of rocking the camera.
       const trim=(d,v)=>Math.sign(d)*Math.max(0,Math.abs(d)-1.6-Math.abs(v)*.009);
       const resting=p.ground&&next.ground&&!input.move&&!input.jet&&Math.abs(next.vx)<2&&Math.abs(p.vx)<2;
       f.dx=resting&&Math.abs(dx)<5?0:trim(dx,next.vx);
       f.dy=resting&&Math.abs(dy)<3?0:trim(dy,next.vy);
       if(Math.abs(dy)>18&&Math.abs(next.vy-p.vy)>220&&Math.sign(input.move||0)===Math.sign(control.move||0)&&!!input.jet===!!control.jet)p.vy=next.vy;
       p.fuel=next.fuel;p.exhausted=next.exhausted
     }
     p.weapon=q.weapon;p.infiniteFly=q.infiniteFly;p.rush=q.rush
   }
   const dist=Math.hypot(f.dx,f.dy);
   if(dist>.15){
     const rate=dist>80?9:4;
     const k=Math.min(1-Math.exp(-rate*dt),(dist>80?260:92)*dt/dist);
     const vx=p.vx,vy=p.vy,ground=p.ground,x=p.x,y=p.y;
     ArenaPhysics.slide(p,f.dx*k,f.dy*k,blocks);
     // A small network correction should not cancel jet velocity or running.
     p.vx=vx;p.vy=vy;if(ground&&y===p.y)p.ground=true;
     f.stuck=dist>80&&Math.hypot(p.x-x,p.y-y)<.01?(f.stuck||0)+1:0;
     f.dx=x===p.x?0:f.dx*(1-k);f.dy=y===p.y?0:f.dy*(1-k)
   }
   return {...q,x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,jet:p.jet,
     aim:input.aim,crouch:p.crouch,fuel:p.fuel,stride:p.stride}
 }
 function launch(r,p,cmd,aim,now){
   if(!r||!p||p.dead||!cmd.command.startsWith('use:')||r.latest?.countdown||r.latest?.winner)return;
   const kind=cmd.command.slice(4),e=SkyfallConfig.equipment[kind];
   if(!e||!p.inventory?.[kind]||now-(r.tossAt??-1000)<190)return;
   r.tossAt=now;
   const speed=(e.speed||790)*.62,toss=kind!=='mine'&&kind!=='timed';
   const b={kind,x:p.x,y:p.y-12,vx:toss?Math.cos(aim)*speed+p.vx*.25:0,
     vy:toss?Math.sin(aim)*speed-150+p.vy*.2:0,charged:p.inventory.charged===kind,time:e.timer};
   (r.thrown||(r.thrown=new Map())).set(cmd.commandId,{b,at:now,last:now})
 }
 function fly(b,dt,blocks){
   if(b.cloud||!Number.isFinite(b.vx)||!Number.isFinite(b.vy)||dt<=0)return;
   const n=Math.ceil(dt*120),h=dt/n;
   for(let i=0;i<n;i++){
     b.vy+=500*h;ArenaPhysics.slide(b,b.vx*h,b.vy*h,blocks,8,8,8);
     if(b.ground)b.vx*=.8
   }
   b.time-=dt
 }
 function devices(r,s,now,age,blocks){
   const out=[];
   for(const d of s.devices||[]){
     const b={...d},mine=d.thrower===s.voiceId;
     const a=mine?r.thrown?.get(d.throwSeq):null;
     if(!r.host)fly(b,Math.min(.14,age+(mine ? .0005*r.rtt : 0)),blocks);
     if(a&&!b.cloud){
       if(!a.ack)a.ack=now;
       if(now-a.ack<115){
         fly(a.b,clip((now-a.last)*.001,0,.09),blocks);a.last=now;
         const w=1-(now-a.ack)/115;
         b.x+=(a.b.x-b.x)*w;b.y+=(a.b.y-b.y)*w
       }else r.thrown.delete(d.throwSeq)
     }
     out.push(b)
   }
   if(r.thrown)for(const [seq,a] of r.thrown){
     if(a.ack&&now-a.ack<115)continue;
     if(s.commandAck>=seq||now-a.at>550||a.b.time<=0){r.thrown.delete(seq);continue}
     fly(a.b,clip((now-a.last)*.001,0,.09),blocks);a.last=now;out.push(a.b)
   }
   return out
 }
 // Smooth each projectile on its own timeline. Identifiers are scoped to this
 // round, independent of list order and new bullets replacing expired ones.
 function blocked(x,y,ux,uy,d,blocks){
   for(let j=Math.min(d,4);d>0;j=Math.min(d,j+4)){
     const a=x+ux*j,b=y+uy*j;
     if(a<0||b<0||a>blocks.width||b>blocks.height)return true;
     for(const t of ArenaPhysics.nearby(blocks,a,b))
       if(a>=t[0]&&a<=t[0]+t[2]&&b>=t[1]&&b<=t[1]+t[3])return true;
     if(j>=d)break
   }
   return false
 }
 function rounds(r,s,players,now,age,blocks){
   const memo=r.flown||(r.flown=new Map());
   if(!s.bullets.length){memo.clear();return []}
   const out=[];
   for(const b of s.bullets){
     if(b.kind==='cutter'){
       out.push({...b,...ArenaPhysics.projectDisc(b,age,blocks),life:Math.max(0,b.life-age)});continue
     }
     const w=SkyfallConfig.weapons[b.style],v=Math.hypot(b.vx,b.vy);
     if(!w||!v||!b.trace){out.push(b);continue}
     const a=Math.min(.115,age,b.life),ux=b.vx/v,uy=b.vy/v;
     const tx=b.x+b.vx*a,ty=b.y+b.vy*a;
     const ageAtHost=Math.max(0,w.life-b.life);
     let z=memo.get(b.trace);
     if(!z||now-z.at>240||z.style!==b.style){
       let x=tx,y=ty,d=(ageAtHost+a)*v;
       // Only attach the FIRST frame to the rendered gun. A free projectile
       // never follows subsequent turns, recoil or player movement.
       if(ageAtHost<=.095&&(a<.05||players.some(p=>p.id==="you"&&p.voiceId===b.shooter))){
         const p=players.find(p=>p.voiceId===b.shooter);
         if(p&&!p.dead&&(b.hand?p.off:p.weapon)===b.style){
           const tip=ArenaPhysics.muzzle(p,w,!!b.hand);
           if(ux*tip.dx+uy*tip.dy>.94&&Math.hypot(b.x-ux*ageAtHost*v-tip.x,b.y-uy*ageAtHost*v-tip.y)<125){
             d=Math.min(6,d);
             x=tip.x+ux*d;y=tip.y+uy*d;
             if(blocked(tip.ox,tip.oy,tip.dx,tip.dy,tip.reach,blocks))continue
           }
         }
       }
       z={at:now,x,y,d,style:b.style};memo.set(b.trace,z)
     }else{
       const elapsed=clip((now-z.at)*.001,0,.085);
       // Respect the prediction horizon. If an old snapshot arrives after a
       // newer extrapolated point, let the bolt slow down without reversing.
       const step=Math.min(elapsed,Math.max(0,(r.received+115-z.at)*.001));
       const x=z.x+b.vx*step,y=z.y+b.vy*step;
       const ex=tx-x,ey=ty-y,err=Math.hypot(ex,ey);
       const blend=Math.min(1-Math.exp(-step*19),.65*v*step/Math.max(.001,err));
       const X=x+blend*ex,Y=y+blend*ey,dx=X-z.x,dy=Y-z.y,dist=Math.hypot(dx,dy);
       z.at=now;
       if(dist>.01&&blocked(z.x,z.y,dx/dist,dy/dist,dist,blocks))z.hit=true;
       if(!z.hit){z.x=X;z.y=Y;z.d+=dist}
       else if((b.x-z.x)*ux+(b.y-z.y)*uy>10){
         // A confirmed packet clears a false visual wall contact.
         z.x=b.x;z.y=b.y;z.hit=false
       }
     }
     if(!z.hit&&b.life>a)out.push({...b,x:z.x,y:z.y,trail:z.d})
   }
   for(const [id,z] of memo)if(z.at!==now)memo.delete(id);
   return out
 }
 return {terrain,record,predict,reset,launch,devices,rounds}
})();
