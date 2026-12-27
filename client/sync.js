function riftTick(r) {
  const now=performance.now();
  const net=r.net36||(r.net36={pending:0,last:0,applied:0,sent:0,epoch:0});
  const lan=LocalMatch.mode()==='local';
  const limit=net.serialUntil>now ? 1 : lan ? 2 : 5;
  if(net.pending>=limit){scheduleSync(r,10);return}
  const gap=r.urgent?16:33;
  if(now-net.sent<gap){scheduleSync(r,gap-(now-net.sent));return}
  const id=++net.last, round=r.round;
  const active=!paused&&!r.failures&&!r.latest.countdown&&!r.latest.winner;
  const input=active?{...takeInput(),...gearQueue[0]}:{};
  input.seq=r.seq=(r.seq||0)+1;
  const tag=net.epoch=Math.max(net.epoch+1,Date.now());
  const payload={...auth(r),input,echo:r.stamp,idle:Math.max(0,now-r.lastOK),riftTag:tag};
  r.sent=net.sent=now;r.urgent=false;net.pending++;
  if(active)firePulse=reloadPulse=false;
  scheduleSync(r,33);
  const current=()=>room===r&&net===r.net36&&r.round===round&&id>net.applied;
  return Promise.resolve().then(()=>requestRoom('sync',payload)).then(v=>{
    if(!current())return;
    if(v.phase==='playing'&&(!v.state||!Array.isArray(v.state.players)))throw Error('Missing snapshot');
    if(v.phase!=='playing'||v.round!==round)r.net36=null;
    const end=performance.now(),lag=end-now;
    r.rtt=r.rtt ? .75*r.rtt+.25*lag : lag;
    if(r.failures){
      r.predicted?.clear();r.latest=null;clearInput();
      if(gameSession)toast('Reconnected')
    }
    arrive(r,v);net.applied=id;
    if(r.net36&&Number.isFinite(v.stamp)){
      const log=net.poses||(net.poses=[]),prev=log[log.length-1];
      if(prev&&v.stamp-prev.t>500)log.length=0;
      if(!log.length||prev.t<v.stamp){
        const offset=end-v.stamp;
        net.offset=log.length ? Math.min(offset,net.offset+1) : offset;
        const jitter=log.length ? Math.abs((end-prev.got)-(v.stamp-prev.t)) : 0;
        net.jitter=.85*(net.jitter||0)+.15*jitter;
        log.push({t:v.stamp,got:end,players:v.state.players});
        if(log.length>16)log.shift()
      }
    }
    if(!r.net36)scheduleSync(r,gameSession?33:500);
  }).catch(e=>{
    if(!current())return;
    const at=performance.now();
    if(e.status===403||e.status===404||at-r.lastOK>44000){
      depart(e.message);return
    }
    net.serialUntil=at+5000;
    if(net.pending===1||at-r.lastOK>500){
      r.failures=(r.failures||0)+1;clearInput();
      firePulse=reloadPulse=false;
      scheduleSync(r,Math.min(700,120*r.failures))
    }
  }).finally(()=>{net.pending--})
}
