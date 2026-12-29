// No DOM or Android bridge. Every active room has its own mutable simulation.
import '../web/config.js';
import '../web/physics.js';
import '../web/engine.js';
import '../web/wire.js';

const E=globalThis.SkyfallLocal.online, S=globalThis.SkyfallConfig.squads;
const {wire}=globalThis.RiftCodec();
const teamModes=new Set(['teams']);
const fail=(error,status=409)=>({error,status});
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
const bounded=(n,min,max,other=0)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):other;
export const STEP=1000/30;
export class Match {
  constructor(code){
    this.code=code;
    this.seats=new Map();
    this.controls=Object.create(null);
    this.revision=0;
  }
  get limit(){
    const r=this.world;
    return r.format==='auto'?r.rules.maxPlayers:S.total(r.format);
  }
  place(p,t){
    const r=this.world;
    if(r.format==='auto')return;
    const sizes=S.sizes(r.format), list=[...r.players.values()];
    const free=i=>list.filter(q=>q.squad===i).length<sizes[i];
    if(p.squad==null)p.squad=sizes.findIndex((_,i)=>free(i));
    if(!Number.isInteger(t)||t<0||t>=sizes.length)return;
    if(t===p.squad||free(t)){p.squad=t;delete p.wants;return}
    const other=list.find(q=>q.squad===t&&q.wants===p.squad);
    if(!other){p.wants=t;return}
    other.squad=p.squad;p.squad=t;delete p.wants;delete other.wants;
  }
  release(seat,now){
    const r=this.world,p=seat.p;
    this.seats.delete(p.secret);delete this.controls[p.secret];delete p.secret;
    if(this.owner===p)this.owner=this.seats.values().next().value?.p;
    if(r.stage==='playing'){
      r.takeovers.push({id:p.voiceId,name:p.name,at:now});
      Object.assign(p,{bot:true,name:'BOT · '+p.name.slice(0,12),input:{},think:0,brain:null,
        seen:null,trigger:false,buffer:0,latency:0});
    }else r.players.delete(p.id);
    if(!this.seats.size){this.world=null;this.prior=[]}
  }
  close(socket,now){
    const seat=this.seats.get(socket.key);
    if(seat?.socket===socket){
      seat.socket=null;seat.pending=seat.stream=null;seat.lost=now;
      delete this.controls[socket.key];
    }
  }
  expire(now){
    for(const seat of this.seats.values()){
      if(now-seat.last>8500 || (seat.lost!=null && now-seat.lost>5000) || now-this.created>7200000){
        this.release(seat,now);
        seat.socket?.end(4002,'Seat expired');
      }
    }
  }
  // Network events only queue controls. No client can advance the clock.
  receive(socket,d,now){
    if(!d||typeof d!=='object'||!count(d.rid)||d.protocol!==41||d.code!==this.code)
      return fail('V41 room or protocol mismatch.',400);
    // A lobby clock can run up to 500 ms after a reconnect deadline.
    // Enforce the same deadlines before renewing a seat or checking capacity.
    this.expire(now);
    let r=this.world;
    const fresh=d.action==='create'||d.action==='join';
    const settings=(fresh||d.action==='configure')?{...d,format:typeof d.format==='string'?d.format:'auto'}:null;
    if(d.action==='create'||d.action==='configure'){
      if(d.mode!=null&&!['solo','teams'].includes(d.mode))return fail('Choose Free for all or Teams.',400);
      if(d.mode==='teams'&&!['1v1','2v2','3v3','4v4'].includes(settings.format))return fail('Use balanced teams of one to four.',400);
    }
    if(fresh){
      if(socket.key)return fail('Already seated.');
      if(d.action==='create'){
        if(r)return fail('PIN in use. Create another room.');
        r=this.world=E.createOnline(this.code,d.mapIndex,d.mode,now,d.rules);
        E.configureOnline(r,settings);
        if(settings.format==='auto')r.format='auto';
        this.created=now;
      }
      if(!r)return fail('Check the room PIN.',404);
      if(r.stage!=='waiting')return fail('Match in progress.');
      if(r.players.size>=this.limit)return fail('Room full.');
      const key=crypto.randomUUID();
      const p=E.addPilot(r,{name:d.name,profile:d.profile},key,now);
      this.place(p);this.owner??=p;
      this.seats.set(key,{p,socket,stamps:[],last:now});socket.key=key;
    }
    if(!r)return fail('Room closed.',404);
    const seat=this.seats.get(fresh?socket.key:d.key);
    if(!seat||socket.key&&socket.key!==d.key&&!fresh)return fail('Join the room again.',403);
    if(seat.socket!==socket){
      if(socket.key||d.action!=='sync')return fail('Invalid session.',403);
      const old=seat.socket;
      seat.socket=socket;socket.key=d.key;seat.pending=seat.stream=null;seat.pressure=0;seat.slow=false;seat.delay=seat.echo=0;seat.stamps=[];seat.inFlight=[];seat.nextSend=0;seat.lost=null;
      old?.end(4001,'Seat resumed');
    }
    const p=seat.p;seat.last=now;
    if(d.action==='timing'&&r.stage==='playing'&&(!seat.timed||now-seat.timed>=1000)){
      seat.timed=now;return {protocol:41,periods:this.periods.slice(this.cursor%1800).concat(this.periods.slice(0,this.cursor%1800))};
    }
    if(d.action==='leave'){this.release(seat,now);return {ok:true}}
    if(d.action==='configure'||d.action==='start'){
      if(p!==this.owner)return fail('Leader only.',403);
      if(r.stage!=='waiting')return fail('Match already started.');
      if(d.action==='configure'){
        const cap=teamModes.has(d.mode)?S.sizes(settings.format).reduce((a,b)=>a+b,0):
          Number.isInteger(d.rules?.maxPlayers)?bounded(d.rules.maxPlayers,2,8):8;
        if(cap<r.players.size)return fail('Too many players for these settings.');
        E.configureOnline(r,settings);
      }else{
        if(r.players.size<(r.format==='auto'?2:this.limit))return fail('Waiting for players.');
        this.controls=Object.create(null);r.takeovers=[];this.prior=[];this.revision++;
        this.sendPhase=0;let group=0;for(const s of this.seats.values()){
          s.tag=s.fireEdge=s.reloadEdge=s.extendAt=0;s.pending=s.stream=null;s.stamps=[];s.inFlight=[];s.pressure=0;s.slow=false;s.delay=s.nextSend=s.lastSend=s.echo=0;
          s.sendPhase=group++%2;s.p.ack=0;s.p.ackAt=0;
        }
        E.startRound(r,now);this.gap=0;this.periods=[];this.cursor=0;
      }
    }else if(d.action==='sync'){
      if(r.stage==='waiting')this.place(p,d.pick);
      else if(d.round===r.round&&count(d.riftTag)){
        if(d.riftTag<=seat.tag)return fail('Stale input',429);
        seat.tag=d.riftTag;
        this.input(seat,d,now);
        // Coalesce within a tick. The client retires all older pending polls.
        seat.pending=d;
        seat.stream={rid:0,round:r.round,riftTag:d.riftTag,lootVer:d.lootVer,fx:d.fx};
        return null;
      }
    }else if(!fresh)return fail('Invalid action',400);
    const v=this.view(seat,d,now);
    if(fresh)v.key=p.secret;
    return v;
  }
  input(seat,d,now){
    const p=seat.p,r=this.world,i=d.input||{},old=this.controls[p.secret];
    const edge=type=>{
      const k=type+'Edge',pulse=count(i[k])>seat[k];
      if(pulse)seat[k]=i[k];
      return pulse||i[type]===true||!!(old?.at>r.now&&old[type]);
    };
    if(d.echo>seat.echo&&seat.stamps.includes(d.echo)){
      seat.echo=d.echo;
      const roundTrip=bounded(now-d.echo,0,420);
      // Switch to alternate ticks under sustained backpressure, with hysteresis.
      seat.pressure=bounded((seat.pressure||0)+(roundTrip>310?1:roundTrip<220?-1:0),0,5);
      if(seat.pressure===5)seat.slow=true;
      if(!seat.pressure)seat.slow=false;
      seat.delay=seat.delay?seat.delay*.8+roundTrip*.2:roundTrip;
      while(seat.inFlight.length&&seat.inFlight[0]<=d.echo)seat.inFlight.shift();
      const delay=now-d.echo-bounded(d.idle,0,65);
      if(delay>=0&&delay<350)p.latency=Math.min(200,p.latency==null?delay:p.latency*.78+delay*.22);
    }
    let command=typeof i.command==='string'?i.command.slice(0,20):'';
    if(command.startsWith('preset'))command='';
    if(command.startsWith('extend')){
      if(p!==this.owner||now<seat.extendAt||r.time>=3600)command='';
      else if(count(i.commandId)>p.commandAck)seat.extendAt=now+1000;
    }
    // A brief button tap and a release can both arrive before the next tick.
    this.controls[p.secret]={at:now,seq:count(i.seq),round:r.round,command,commandId:count(i.commandId),
      move:bounded(i.move,-1,1),aim:bounded(i.aim,-Math.PI*2,Math.PI*2,null),
      thrust:bounded(i.thrust,0,1,1),autoLoot:i.autoLoot===true,autoReload:i.autoReload!==false,
      jet:i.jet===true,drop:i.drop===true,fire:edge('fire'),reload:edge('reload')};
  }
  view(seat,d,now){
    const r=this.world,p=seat.p,active=r.stage==='playing';
    const v={protocol:41,stamp:now,code:r.code,round:r.round,phase:r.stage,mapIndex:r.mapIndex,
      rules:r.rules,mode:r.mode,format:r.format,uniforms:r.uniforms,limit:this.limit,
      addresses:'V44 · Test server',host:!active&&p===this.owner};
    if(!active){
      v.roster=[...r.players.values()].map((q,i)=>({
        name:q.name,person:q.person,wants:q.wants,hair:q.hair,dye:q.dye,skin:q.skin,face:q.face,
        bag:q.bag,helmet:q.helmet,suit:q.suit,color:q.color,weapon:0,me:p===q,host:q===this.owner,
        team:r.format==='auto'?i%2:q.squad
      }));
      return v;
    }
    v.simTime=r.now;v.tickGap=this.gap;v.leader=p===this.owner;
    const s=v.state=E.snapshot(r,p);
    seat.stamps.push(now);if(seat.stamps.length>24)seat.stamps.shift();
    if(r.takeovers.length)s.takeovers=r.takeovers.filter(t=>now-t.at<6500);
    if(d.riftTag&&d.round===r.round){
      const a=s.items;
      if(!this.prior||a.length!==this.prior.length||a.some((o,i)=>{
        const b=this.prior[i];
        return b.id!==o.id||b.x!==o.x||b.ground!==!!o.ground||b.ammo!==o.ammo||o.ground&&b.y!==o.y;
      })){
        this.prior=a.map(({id,x,y,ammo,ground})=>({id,x,y,ammo,ground:!!ground}));this.revision++;
      }
      s.lootVer=this.revision;
      if(d.lootVer===this.revision){
        const air=[];let i=0;
        for(const item of a){
          if(s.rules.allGuns&&item.kind==='gun')continue;
          if(!item.ground)air.push(i,Math.round(item.y*10));
          i++;
        }
        if(air.length)s.air=air;
        s.items=null;
      }
      if(count(d.fx))s.effects=s.effects.filter(e=>e.id>d.fx||['puff','blast','heal'].includes(e.kind));
    }
    return v;
  }
  tick(now){
    const r=this.world;if(!r)return;
    this.expire(now);
    if(!this.world||r.stage!=='playing')return;
    this.gap=now-r.now;
    if(this.periods.length<1800)this.periods.push(this.gap);
    else this.periods[this.cursor++%1800]=this.gap;
    // Expire held actions independently of seat lifetime. Preserve aim and reliable commands.
    for(const seat of this.seats.values()){
      const i=this.controls[seat.p.secret];
      if(!i)continue;
      if(now-i.at>120)i.fire=false;
      if(now-i.at>160){i.move=0;i.jet=i.drop=false;i.thrust=0}
    }
    E.advance(r,this.controls,now);
    this.sendPhase^=1;
    if(r.stage==='waiting'){
      for(const p of r.players.values())if(p.bot)r.players.delete(p.id);
    }
    for(const seat of this.seats.values()){
      // Stream at the simulation cadence despite irregular phone input. Bound
      // unsolicited output if the client stalls or loses connectivity.
      const d=seat.pending||(now-seat.last<350&&r.stage==='playing'&&seat.stream);
      if(!d||!seat.socket)continue;
      // The WebSocket cannot discard data once sent. Bound frames in flight
      // per recipient; continue processing inputs at the full tick rate.
      // Keep a sparse probe for temporary stalls and never suppress the lobby.
      if(r.stage==='playing'){
        const wide=r.players.size>=6;
        if(wide&&seat.sendPhase!==this.sendPhase)continue;
        const large=wide||seat.slow;
        const window=bounded(Math.ceil((seat.delay||0)/(large?66:33))+1,large?3:6,large?7:12);
        if(now<seat.nextSend||(seat.inFlight.length>=window&&now-seat.lastSend<320))continue;
        seat.lastSend=now;
        seat.nextSend=now+(large&&!wide?58:0);
        seat.inFlight.push(now);
        if(seat.inFlight.length>12)seat.inFlight.shift();
      }
      seat.pending=null;
      seat.socket.reply(d.rid,this.view(seat,d,now),true);
    }
  }
}
export function encode(rid,v,small=false){
  return rid+'\n'+wire(v,small&&v.phase==='playing');
}
