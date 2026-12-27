function riftPose(r,q,now){
  const n=r.net36,log=n?.poses;
  if(!log||log.length<2)return null;
  const delay=Math.min(145,Math.max(40,r.interval+8+1.6*n.jitter));
  const t=now-n.offset-delay;
  let j=1;
  while(j<log.length-1&&log[j].t<t)j++;
  const a=log[j-1],b=log[j];
  const from=a.players.find(x=>x.id===q.id),to=b.players.find(x=>x.id===q.id);
  if(!from||!to||from.dead||to.dead||from.deaths!==q.deaths||to.deaths!==q.deaths||
     from.falling||to.falling||Math.hypot(to.x-from.x,to.y-from.y)>160)return null;
  const f=Math.min(1,Math.max(0,(t-a.t)/(b.t-a.t))),extra=Math.max(0,Math.min(.065,(t-b.t)/1000));
  const angle=to.aim-from.aim;
  return {x:from.x+(to.x-from.x)*f+to.vx*extra,
          y:from.y+(to.y-from.y)*f+to.vy*extra,
          aim:from.aim+Math.atan2(Math.sin(angle),Math.cos(angle))*f,
          stride:from.stride+(to.stride-from.stride)*f+to.vx*extra*.045}
}
