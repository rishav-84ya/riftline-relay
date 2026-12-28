'use strict';
// Inputs use ordered sequence numbers. Actions carry a monotonically increasing
// command ID and remain queued until the match acknowledges them.
const Squad=SkyfallConfig.squads;
const multi=Array.from({length:9},(_,n)=>Array(n+2).fill(1).join('v'));
const formats=['auto',...multi,...Array.from({length:25},(_,n)=>(1+Math.floor(n/5))+'v'+(1+n%5))];
function formatLabel(f){
 if(f==='auto')return 'Auto teams';
 const sizes=f.split('v').map(Number);
 return sizes.length>2?sizes.length+' teams · '+sizes[0]+' player'+(sizes[0]===1?'':'s')+' each':f
}
for(const id of ['teamSize','botSize'])for(const f of formats)$(id).add(new Option(f==='auto'&&id==='botSize'?'2v2 balanced':formatLabel(f),f));
for(const f of formats)$('roomTeamSize').add(new Option(formatLabel(f),f));
if(formats.includes(read('botSize','auto')))$('botSize').value=read('botSize','auto');
const uniforms=Squad.bands(read('uniforms',[2,6]));
function renderSides(prefix){
 const select=$(prefix==='bot'?'botSize':prefix==='room'?'roomTeamSize':'teamSize'),wrap=$(prefix+'Sides');
 let sizes=select.value==='auto'?[2,2]:select.value.split('v').map(Number);
 const palette=[2,6,0,1,3,4,5,7,8,9];
 const boxes=sizes.map((n,t)=>{
  const row=document.createElement('div'),chip=document.createElement('button');
  chip.style.color=avatars.colors[uniforms[t]];chip.textContent='● '+Squad.letter(t);chip.title='Change team color';
  chip.onclick=()=>{do{uniforms[t]=palette[(palette.indexOf(uniforms[t])+1)%palette.length]}while(uniforms.some((c,j)=>j!==t&&c===uniforms[t]));save('uniforms',uniforms);renderSides(prefix)};
  row.append(chip);
  if(sizes.length===2)for(let i=1;i<=5;i++){
   const b=document.createElement('button');b.textContent=i;b.classList.toggle('active',n===i);
   b.onclick=()=>{sizes[t]=i;select.value=sizes.join('v');renderSides(prefix)};
   row.append(b)
  }
  return row
 });
 const count=document.createElement('select');
 count.setAttribute('aria-label','Team count and players per team');
 count.add(new Option('2 teams','2v2'));
 for(const f of multi){
  const n=f.split('v').length;
  count.add(new Option(n+' teams · 1 player each',f))
 }
 count.value=sizes.length===2?'2v2':select.value;
 count.onchange=()=>{select.value=count.value;renderSides(prefix)};
 wrap.replaceChildren(...boxes,count)
}
function capacity(v){return v.format==='auto'?2:v.limit}
function ruleText(v){
 const name=v.mode==='tdm'?'TDM':v.mode==='royal'?'Team Royal':v.mode==='teamSurvival'?'Team Survival':v.mode==='teams'?(v.format==='auto'?'Teams':v.format):v.mode==='survival'?'Survivor':'Free for all';
 const r=v.rules;
 return name+(v.mode==='tdm'?(r.target?' to '+r.target:' timed'):'')+' · '+(r.playerHP||100)+' HP · '+r.minutes+' min · '+(r.allGuns?'All':r.guns)+' guns · '+(r.bombs?'∞':r.frags)+' frags'+(r.ammo?' · ∞ ammo':'')+(r.fly?' · ∞ flight':'')
}
for(const [id,n,max,base] of [['maxPlayers',2,10,null],['lanTime',1,60,'minutes'],['lanGuns',1,4,'gunsMax'],['lanFrags',0,12,'frags']]){
 for(let k=n;k<=max;k++)$(id).add(new Option(String(k),String(k)));
 $(id).value=base?$(base).value:read(id,10);
 $(id).onchange=()=>{save(base||id,+$(id).value);if(base)$(base).value=$(id).value}
}
function ruleLocks(){
 $('lanGuns').disabled=$('allGuns').checked;$('lanFrags').disabled=$('freeBombs').checked
}
for(const id of ['freeAmmo','freeFly','freeBombs','allGuns']){
 $(id).checked=read(id,id==='freeBombs');$(id).onchange=()=>{save(id,$(id).checked);ruleLocks()}
}
$('lanHP').value=String(read('lanHP',100));$('lanHP').onchange=()=>save('lanHP',+$('lanHP').value);
function lanPrefs(){
 return {...matchPrefs(),target:+$('lanTarget').value,playerHP:+$('lanHP').value||100,minutes:+$('lanTime').value,guns:+$('lanGuns').value,frags:+$('lanFrags').value,maxPlayers:+$('maxPlayers').value,ammo:$('freeAmmo').checked,fly:$('freeFly').checked,bombs:$('freeBombs').checked,allGuns:$('allGuns').checked}
}
function openRoomOptions(editing=false){
 editingRoom=editing;returnToRoom=!editing;openPage('roomOptions');
 if(editing&&room?.roomInfo){
  const v=room.roomInfo;rule=v.mode==='tdm'?'tdm':'solo';useTeamField=v.mode==='tdm';selectMap(v.mapIndex);
  $('lanTarget').value=String(v.rules.target||0);$('lanHP').value=String(v.rules.playerHP||100);$('teamSize').value=v.format||'auto';$('lanTime').value=v.rules.minutes;$('lanGuns').value=v.rules.guns;$('lanFrags').value=v.rules.frags;
  $('freeAmmo').checked=v.rules.ammo;$('freeFly').checked=v.rules.fly;$('freeBombs').checked=v.rules.bombs;$('allGuns').checked=v.rules.allGuns;
  $('maxPlayers').value=v.limit;
  for(const b of all('[data-rule]')){b.classList.toggle('active',b.dataset.rule===rule);b.setAttribute('aria-pressed',String(b.dataset.rule===rule))}
 }
 const fixed=rule==='tdm';$('lanLimit').hidden=fixed;$('lanGoal').hidden=!fixed;
 $('roomTeamSize').value=$('teamSize').value;
 if(fixed&&!/^([1-5])v([1-5])$/.test($('roomTeamSize').value))$('roomTeamSize').value='2v2';
 $('maxPlayers').disabled=fixed;
 if(!editing)$('maxPlayers').value=fixed?Squad.total($('roomTeamSize').value):read('maxPlayers',10);
 if(!editing){$('lanTime').value=$('minutes').value;$('lanGuns').value=$('gunsMax').value;$('lanFrags').value=$('frags').value}
 $('roomSides').hidden=!fixed;if(fixed)renderSides('room');
 thumbnail('roomMapPreview');setText($('roomMapName'),map.name);
 setText($('capHint'),fixed?'Team count and squad sizes set room capacity.':'All guns gives you one of each model.');
 ruleLocks()
}
$('options').onclick=()=>openRoomOptions(false);
$('rulesDone').onclick=async()=>{
 if(!editingRoom){closePage();return}
 try{
  const format=rule==='tdm'?teamFormat():'auto';$('teamSize').value=format;
  await requestRoom('configure',{...auth(room),mode:rule,format,uniforms,mapIndex,rules:lanPrefs()});
  editingRoom=false;closePage();scheduleSync(room,0);openPage('waiting');thumbnail('matchPreview');setText($('matchMap'),map.name);setText($('matchRules'),ruleText({mode:rule,rules:lanPrefs(),format}))
 }catch(e){setText($('capHint'),e.message);$('capHint').classList.add('warn')}
};
let room=null,returnToRoom=false,returnToOptions=false,editingRoom=false,rule='solo',formSerial=0,homeMap=0,copyTimer;
$('editRoom').onclick=()=>{if(room?.host)openRoomOptions(true)};
function teamFormat(){return page==='roomOptions'?$('roomTeamSize').value:$('teamSize').value}
$('roomTeamSize').onchange=()=>{renderSides('room');$('maxPlayers').value=Squad.total($('roomTeamSize').value)};
$('roomMapPick').onclick=()=>{returnToOptions=true;returnToRoom=true;openPage('fields')};
const statusText=(id,message,bad=false)=>{setText($(id),message);$(id).classList.toggle('warn',bad)};
function pickRule(next){
 rule=(next==='tdm')?'tdm':'solo';const teams=rule==='tdm';$('lanLimit').hidden=teams;$('lanGoal').hidden=!teams;fieldMode(teams);thumbnail('arenaPreview');thumbnail('roomMapPreview');
 if(!teams)$('maxPlayers').value=read('maxPlayers',10);
 if(teams){
  if($('teamSize').value==='auto')$('teamSize').value='2v2';
  if(!/^([1-5])v([1-5])$/.test($('roomTeamSize').value)&&!multi.includes($('roomTeamSize').value))$('roomTeamSize').value='2v2';

 }
 const prefix=page==='roomOptions'?'room':'host';
 $('hostSides').hidden=prefix==='room'||!teams;$('roomSides').hidden=prefix!=='room'||!teams;
 if(page==='roomOptions')$('maxPlayers').disabled=teams;
 renderSides(prefix);
 if(page==='roomOptions'){if(teams){$('maxPlayers').value=Squad.total($('roomTeamSize').value)}else $('maxPlayers').value=read('maxPlayers',10)}
 if(page==='online')statusText('roomError',
  rule==='royal'?'One life · Last team inside the shrinking ring wins':
  rule==='teamSurvival'?'Respawns until the final 15% · Teams inside the shrinking ring':
  teams?'Pick a squad · Tap a letter to change its color':
  'Up to '+$('maxPlayers').value+' players · Timed match');
 for(const b of all('[data-rule]')){
  b.classList.toggle('active',b.dataset.rule===rule);
  b.setAttribute('aria-pressed',String(b.dataset.rule===rule))
 }
}
all('[data-rule]').forEach(b=>b.onclick=()=>pickRule(b.dataset.rule));
function thumbnail(id){
 const c=$(id),g=c.getContext('2d'),a=getArt(map);
 g.drawImage(a.bg,0,0,c.width,c.height);g.drawImage(a.terrain,0,0,c.width,c.height)
}
function savedSeat(){
 const seat=read('seat11',null);
 return seat?.until>Date.now()&&seat.key&&seat.ip?seat:null
}
function saveSeat(r){
 if(r.host||!LocalMatch.address()||r.storedAt&&performance.now()-r.storedAt<2000)return;
 r.storedAt=performance.now();
 save('seat11',{...auth(r),ip:LocalMatch.address(),until:Date.now()+(LocalMatch.mode()==="online"?5000:43000),seq:r.seq})
}
$('resumeSeat').onclick=async()=>{
 const s=savedSeat();if(!s||room){$('resumeSeat').hidden=true;return}
 const serial=++formSerial;
 setBusy(true);homeMap=mapIndex;statusText('roomError','Restoring your seat…');
 try{
  LocalMatch.restore(s.ip);
  const v=await requestRoom('sync',{...auth(s),input:{}});
  if(serial!==formSerial)return;
  useTeamField=v.mode==='tdm';selectMap(v.mapIndex);
  room={...auth(s),signature:'',seq:s.seq||0,host:false,rtt:0};
  arrive(room,v);scheduleSync(room,30)
 }catch(e){
  if(serial!==formSerial)return;
  if([403,404].includes(e.status))save('seat11',null);
  $('resumeSeat').hidden=!savedSeat();statusText('roomError',e.message,true)
 }finally{if(serial===formSerial)setBusy(false)}
};
function showOnline(){
 $('resumeSeat').hidden=!savedSeat();
 openPage('online');pickRule(rule);$('pageTitle').textContent=LocalMatch.mode()==='online'?'Play online':'Play locally';
 thumbnail('arenaPreview');setText($('arenaName'),map.name);
 paintAvatar($('miniMe'),avProfile(),true);setText($('onlineName'),$('name').value);

 setBusy(false)
}
// Play with friend: pick internet or local, then the usual create / join screen.
const friendMenu=document.createElement('div');friendMenu.hidden=true;friendMenu.id='friendMenu';
friendMenu.style.cssText='position:fixed;inset:0;z-index:50;background:#07121ef2;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:clamp(5px,2.2vh,13px);padding:10px 0;overflow-y:auto;touch-action:pan-y';
function friendButton(text,pick){const b=document.createElement('button');b.textContent=text;b.className='friendPick';b.style.cssText='width:min(90%,360px);padding:clamp(9px,3vh,14px);min-height:42px;flex-shrink:0;border-radius:12px;border:2px solid #ffca33;background:#14283a;color:#fff;font:700 18px Arial';b.onclick=()=>{friendMenu.hidden=true;pick?.()};friendMenu.append(b)}
function chooseNet(mode,peer=false){
 LocalMatch.setMode(mode,peer);const online=mode==='online';
 document.querySelector('.hostPanel h3').textContent=online?'Create online room':'Create local room';
 document.querySelector('.joinPanel h3').textContent=online?'Join online room':'Join local room';
 document.querySelector('.joinGuide').textContent=online?'Play from anywhere with internet. Enter your friend’s six-digit PIN.':'Join the host’s hotspot or the same Wi-Fi, then enter the six-digit PIN.';
 showOnline();$('pageTitle').textContent=online?'Online · V44 server':'Play locally'
}
friendButton('Play online · Server',()=>chooseNet('online'));
const preview=document.createElement('details');
preview.style.cssText='flex-shrink:0;width:min(90%,360px);color:#c4d9eb;font:14px/1.4 system-ui;text-align:center';
preview.innerHTML='<summary>V44 test server · Change address</summary><label>Use the same preview on both phones<input id="preview41" type="url" spellcheck="false" aria-label="Cloudflare preview URL" style="display:block;width:100%;font:14px system-ui;padding:8px;user-select:text"></label><button type="button" class="plate">Save server</button><div role="status"></div>';
const endpoint=preview.querySelector('input');
endpoint.value='https://'+CloudMatch.host();
preview.querySelector('button').onclick=()=>{
 const ok=CloudMatch.configure(endpoint.value);
 if(ok)endpoint.value='https://'+CloudMatch.host();
 preview.querySelector('div').textContent=ok?'Saved on this phone.':'Use a Riftline workers.dev preview URL.'
};
friendMenu.append(preview);
friendButton('Play locally (hotspot / Wi-Fi)',()=>chooseNet('local'));
friendButton('Back');
document.body.append(friendMenu);
$('playOnline').onclick=()=>{if(room)showOnline();else friendMenu.hidden=false};
const sharePin=document.createElement('button');sharePin.className='plate';sharePin.textContent='Copy WhatsApp invite';
$('invite').after(sharePin);
sharePin.onclick=async()=>{
 const text='Join my Riftline room! Open Riftline > Multiplayer > '+LocalMatch.inviteMode()+' > enter PIN '+room.code;
 try{await navigator.clipboard.writeText(text)}catch{const t=document.createElement('textarea');t.value=text;document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();if(!ok){statusText('roomStatus','Send this PIN: '+room.code);return}}
 statusText('roomStatus','Copied. Paste it in WhatsApp.')
};
$('pickArena').onclick=()=>{returnToRoom=true;openPage('fields')};
$('changeName').onclick=()=>{returnToRoom=true;openPage('kit')};
function setBusy(busy){
 for(const el of all('#online button,#joinCode'))el.disabled=busy;
}
function cancelForm(){formSerial++;setBusy(false)}
function cleanCode(text){return text.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)}
$('joinCode').oninput=()=>{$('joinCode').value=cleanCode($('joinCode').value)};
const requestRoom=LocalMatch.request;
function auth(r){return {key:r.key,code:r.code,round:r.round}}
function release(r){requestRoom('leave',auth(r),true).catch(()=>{})}
function stripInvite(){
 if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search);
}
async function enterRoom(action){
 if(room||gameSession||$('createRoom').disabled)return;
 const code=cleanCode($('joinCode').value);
 if(action==='join'&&!/^[0-9]{6}$/.test(code)){
  statusText('roomError','Enter the six-digit room PIN.',true);$('joinCode').focus();return
 }
 ensureAudio();unlockVoice();commit();setBusy(true);homeMap=mapIndex;
 const serial=++formSerial;
 statusText('roomError',action==='join'?'Joining room…':'Creating room…');
 try{
  const result=await requestRoom(action,{rules:lanPrefs(),code,mapIndex,uniforms,format:$('teamSize').value,mode:rule,name:$('name').value,profile:avProfile()});
  if(serial!==formSerial){release(result);return}
  stripInvite();$('joinCode').value='';setBusy(false);
  save('seat11',null);room={...auth(result),host:result.host,lastOK:performance.now(),signature:'',seq:0,rtt:0};
  useTeamField=result.mode==='tdm';selectMap(result.mapIndex);arrive(room,result);scheduleSync(room,400);
 }catch(e){if(serial!==formSerial)return;setBusy(false);statusText('roomError',e.message,true)}
}
$('createRoom').onclick=()=>enterRoom('create');
$('joinForm').onsubmit=e=>{e.preventDefault();enterRoom('join')};
$('quitRoom').onclick=()=>depart();
function endPlay(){
 flushCareer();
 if(editing)finishEdit(false);quiet();
 gameSession=state=null;refreshGoal();paused=false;clearInput();clearTimeout(roundTimer);
 $('hud').hidden=true;$('lobby').hidden=false;$('roundBanner').hidden=true;shown.clear();
 updateLoadout()
}
function depart(reason=''){
 save('seat11',null);const old=room;room=null;clearTimeout(copyTimer);if(old){clearTimeout(old.timer);release(old)}
 if(gameSession)endPlay();
 page='';closePage();useTeamField=drill==='tdm';selectMap(soloPick?maps.findIndex(m=>m.name===soloPick):homeMap);
 if(reason){showOnline();statusText('roomError',reason,true)}
}
function showWaiting(r,v){
 r.roomInfo={mapIndex:v.mapIndex,mode:v.mode,format:v.format,limit:v.limit,rules:v.rules,uniforms:v.uniforms};
 if(editingRoom||returnToRoom)return;
 const changed=mapIndex!==v.mapIndex||useTeamField!==(v.mode==='tdm');
 if(changed){useTeamField=v.mode==='tdm';selectMap(v.mapIndex)}
 const first=changed||page!=='waiting'||gameSession;
 if(gameSession)endPlay();
 if(first){
  openPage('waiting');thumbnail('matchPreview');setText($('matchMap'),map.name);setText($('roomCode'),r.code);sharePin.hidden=LocalMatch.mode()!=='online';setText($('lanIP'),v.host?v.addresses:v.hostAddress||v.addresses);
  setText($('matchRules'),ruleText(v));r.signature='';
 }
 const signature=JSON.stringify([v.mode,v.format,v.uniforms,v.roster]);
 if(r.signature!==signature){
  r.signature=signature;
  const teams=['teams','tdm','royal','teamSurvival'].includes(v.mode);
  const slots=teams?Squad.sizes(v.format):[0,0];
  $('roster').style.gridTemplateColumns='repeat('+Math.min(slots.length,5)+',minmax(0,1fr))';
  $('roster').classList.toggle('many',slots.length>2);
  $('roster').replaceChildren(...slots.map((_,t)=>{
   const col=document.createElement('div');
   if(teams){
    const me=v.roster.find(q=>q.me),h=document.createElement('button');
    h.style.color=h.style.borderColor=avatars.colors[v.uniforms[t]];
    const full=v.roster.filter(q=>q.team===t).length>=slots[t];
    h.textContent=(me.team===t?'✓ ':me.wants===t?'Asked ':full?'Swap ':'Join ')+Squad.letter(t);
    h.onclick=()=>{r.pick=t;scheduleSync(r,0)};
    col.append(h)
   }
   v.roster.forEach((q,i)=>{
    if((teams?q.team:i%2)!==t)return;
    const card=document.createElement('div'),cv=canvasOf(98,98),name=document.createElement('b'),tag=document.createElement('small');
    const color=teams?v.uniforms[t]:avatars.colors.indexOf(q.color);
    paintAvatar(cv,{...q,color},true);card.style.borderLeftColor=avatars.colors[color];
    name.textContent=q.name+(q.wants!=null?' → '+Squad.letter(q.wants):'');name.title=name.textContent;tag.textContent=[q.me?'You':'',q.host?(LocalMatch.mode()==='online'?'Leader':'Host'):''].filter(Boolean).join(' · ');
    card.append(cv,name,tag);col.append(card)
   });
   return col
  }))
 }
 $('editRoom').hidden=!v.host;
 $('launch').hidden=!v.host;$('launch').disabled=v.roster.length<capacity(v)||r.starting;
 setText($('launch'),r.starting?'Starting…':'Start match');
 r.hint=v.roster.length<capacity(v)?v.roster.length+' / '+v.limit+' · Invite '+(capacity(v)-v.roster.length)+' more':v.host?v.roster.length+' / '+v.limit+' ready':(LocalMatch.mode()==='online'?'Waiting for the leader':'Waiting for the host');
 if(!r.copied)statusText('roomStatus',r.hint);
}
async function copyRoom(link){
 const value=room.code;
 try{await navigator.clipboard.writeText(value);statusText('roomStatus','Copied')}catch{statusText('roomStatus',value)}
}
$('copyCode').onclick=()=>copyRoom(false);$('invite').onclick=()=>copyRoom(true);
$('launch').onclick=()=>{
 if(!room||room.starting)return;
 ensureAudio();unlockVoice();room.starting=true;$('launch').disabled=true;setText($('launch'),'Starting…');
 if(!room.inFlight)scheduleSync(room,0)
};
function leaveLostLAN(){
 document.getElementById('rift-panel36')?.close?.();
 depart();toast('LAN connection lost · Back in lobby')
}
setInterval(()=>{
 if(!room||room.host||!gameSession?.online)return;
 const local=LocalMatch.mode()==='local';
 if(performance.now()-room.lastOK>(local?3500:8500)){
   if(local)leaveLostLAN();else depart('Connection lost. The game returned to the lobby.')
 }
},250);
function showTakeovers(r,s){
 if(!s.takeovers?.length)return;
 const seen=r.notices||(r.notices=new Set());
 const names=[];
 for(const notice of s.takeovers){
   if(seen.has(notice.id))continue;
   seen.add(notice.id);names.push(notice.name)
 }
 if(!names.length)return;
 const el=$('takeover');
 el.textContent=names.join(', ')+(names.length===1?' left. A bot took over.':' left. Bots took over.');
 el.hidden=false;
 clearTimeout(el.timer);el.timer=setTimeout(()=>{el.hidden=true},3800)
}
function arrive(r,v){
 if(LocalMatch.mode()==='online')r.host=v.phase==='waiting'&&v.host===true;
 if(v.state)window.RiftRate.update();
 if(v.phase==='waiting'){r.net36=null;window.RiftRate.panel($('launch'))}
 r.round=v.round;r.lastOK=performance.now();r.stamp=v.stamp;r.failures=0;saveSeat(r);
 if(v.state)trackCareer(v.state);
 if(v.phase==='waiting'){r.latest=null;showWaiting(r,v);return}
 const s=v.state;
 const received=performance.now();
 r.previous=r.latest;
 const gap=clip(received-r.received||33,12,185);
 r.interval=r.interval ? .8*r.interval+.2*gap : gap;

 r.latest=s;r.received=received;
 if(!gameSession){
  if(typeof selectMap==='function'){
    useTeamField=s.mode==='tdm';
    if(mapIndex!==s.mapIndex||map!== (useTeamField?maps[s.mapIndex].tdm:maps[s.mapIndex]))selectMap(s.mapIndex)
  }
  r.seenFX=0;r.diag={reply:[],rtt:[],host:[],frame:[],timeouts:0,resets:0,starved:0,peak:0,switches:0,frameMax:0,updateMax:0,hostMax:0};
  RiftMotion.reset(r);r.notices=new Set();r.seq=0;
  $('takeover').hidden=true;
  start(v);gearSeq=s.commandAck||0;r.received=performance.now();
 }
 showTakeovers(r,s);
 if(gearQueue.length&&s.commandAck>=gearQueue[0].commandId){
  gearQueue.shift();if(s.commandMessage)toast(s.commandMessage)
 }
}
// Wake the sender on control edges. The native socket never queues stale polls.
function urgentInput(){
 if(!room||!gameSession?.online||room.latest?.countdown||room.latest?.winner)return;
 if(room.net36){room.urgent=true;scheduleSync(room,0);return}
 if(room.inFlight)room.urgent=true;
 else scheduleSync(room,Math.max(0,12-(performance.now()-(room.sent||0))))
}
function scheduleSync(r,delay){
 if(room!==r)return;
 clearTimeout(r.timer);r.timer=setTimeout(()=>syncRoom(r),Math.max(0,delay))
}
// A server tick can arrive between two input polls. Both paths feed the same
// prediction and interpolation history, but only replies measure input latency.
CloudMatch.push=v=>{
 const r=room;
 if(!r?.net36||!gameSession?.online||LocalMatch.mode()!=='online'||r.code!==v.code||
    v.round!==r.round||v.phase!=='playing'||v.simTime<=r.stamp)return;
 acceptSnapshot(r,v,r.net36,r.round,null,null)
};
function acceptSnapshot(r,v,net,round,now,id){
    if(v.phase==='playing'&&(!v.state||!Array.isArray(v.state.players)))throw Error('Missing snapshot');
    if(v.phase!=='playing'||v.round!==round)r.net36=null;
    const end=performance.now(),lag=now===null?null:end-now;
    if(lag!==null)r.rtt=r.rtt ? .75*r.rtt+.25*lag : lag;
    if(r.diag){
     diagPush(r.diag.reply,end-r.lastOK);diagPush(r.diag.rtt,lag);
     if(v.tickGap)diagPush(r.diag.host,v.tickGap);
     r.diag.updateMax=Math.max(r.diag.updateMax,end-r.lastOK);
     r.diag.hostMax=Math.max(r.diag.hostMax,v.tickGap||0);
     const route=LocalMatch.path();
     if(r.diag.route&&r.diag.route!==route){
       net.poses=[];net.renderAt=undefined;net.jitter=0;r.rtt=lag;r.diag.switches++;
       if(typeof setText==='function'&&typeof map!=='undefined')setText($('mapLabel'),map.name+' · '+route);
       if(r.lastRendered)r.bridge={at:end,from:r.lastRendered.players}
     }
     r.diag.route=route
    }
    if(end-r.lastOK>700){
      if(gameSession){
        if(r.lastRendered&&v.round===round)r.bridge={at:end,from:r.lastRendered.players};
        toast('Reconnected')
      }
    }
    arrive(r,v);if(id!==null)net.applied=id;
    if(room===r&&r.net36&&Number.isFinite(v.stamp)){
      const log=net.poses||(net.poses=[]),prev=log[log.length-1],stamp=v.simTime??v.stamp;
      if(prev&&(stamp-prev.t>600||stamp<prev.t-250)){log.length=0;net.renderAt=undefined}
      if(!log.length||prev.t<stamp){
        const offset=end-stamp;
        net.offset=log.length ? Math.min(offset,net.offset+.12) : offset;
        const jitter=log.length ? Math.abs((end-prev.got)-(stamp-prev.t)) : 0;
        net.jitter=.85*(net.jitter||0)+.15*jitter;
        log.push({t:stamp,got:end,players:v.state.players});
        if(log.length>32)log.shift()
      }
    }
    if(!r.net36)scheduleSync(r,gameSession?33:500);
}
function riftTick(r) {
  const now=performance.now();
  const net=r.net36||(r.net36={pending:0,last:0,applied:0,sent:0,epoch:0});
  const lan=LocalMatch.mode()==='local';
  const fast=LocalMatch.fast();
  // Bound the number of outstanding replies but allow a full RTT of inputs
  // to be in transit. The native Java executor is strictly serial.
  const limit=!fast?1:lan?12:Math.min(22,Math.max(8,Math.ceil(r.rtt/33)+6));
  // If old updates are missing, keep a low-rate probe going even when
  // the normal window is full. Never queue extra native requests.
  if(net.pending>=limit&&(!fast||net.pending>=limit+12||now-net.sent<100)){
    scheduleSync(r,fast?12:40);return
  }
  const gap=r.urgent?15:net.busyUntil>now?55:33;
  if(now-net.sent<gap){scheduleSync(r,gap-(now-net.sent));return}
  const id=++net.last, round=r.round;
  const active=!paused&&(!r.failures||now-r.lastOK<700)&&!r.latest.countdown&&!r.latest.winner;
  const input=active?{...takeInput(),...gearQueue[0]}:{};
  input.seq=r.seq=(r.seq||0)+1;
  RiftMotion.record(r,input,now);
  const tag=net.epoch=Math.max(net.epoch+1,Date.now());
  // Repeat short taps across three datagrams. The host consumes each edge once.
  if(active){
    for(const type of ['fire','reload']){
      const edge=type+'Edge';
      if(type==='fire'?firePulse:reloadPulse)net[edge]={id:tag,until:now+90};
      if(type==='fire'&&!input.fire)net[edge]=null;
      if(net[edge]?.until>=now)input[edge]=net[edge].id
    }
  }
  const payload={...auth(r),input,fx:r.seenFX||0,echo:r.stamp,idle:Math.max(0,now-r.lastOK),riftTag:tag};
  r.sent=net.sent=now;r.urgent=false;net.pending++;
  if(active)firePulse=reloadPulse=false;
  scheduleSync(r,net.busyUntil>now?55:33);
  const current=()=>room===r&&net===r.net36&&r.round===round&&id>net.applied;
  return Promise.resolve().then(()=>requestRoom('sync',payload)).then(v=>{
    if(!current())return;
    acceptSnapshot(r,v,net,round,now,id);
  }).catch(e=>{
    if(!current())return;
    const at=performance.now();
    if(e.status===403||e.status===404||at-r.lastOK>44000){
      depart(e.message);return
    }
    if(e.status===429){net.busyUntil=at+750;return}
    if(r.diag)r.diag.timeouts++;
    if(fast&&net.pending>1)return;

    if(net.pending===1||at-r.lastOK>500){
      r.failures=(r.failures||0)+1;
      // A failed reply must not erase a held joystick or an unacknowledged
      // command. Cancel stale actions only after a sustained interruption.
      if(at-r.lastOK>700){gearQueue=[];firePulse=reloadPulse=false}
      scheduleSync(r,Math.min(700,120*r.failures))
    }
  }).finally(()=>{
    net.pending--;
    if(room===r&&r.net36===net&&!r.failures&&net.pending<limit){
      const wait=(r.urgent?16:33)-(performance.now()-net.sent);
      if(wait<=0||!fast)scheduleSync(r,Math.max(0,wait))
    }
  })
}


function diagPush(list,v){
 if(!Number.isFinite(v)||v<0)return;
 if(list.length>=240)list.shift();list.push(v)
}
function riftPose(r,q,now,blocks){
  const n=r.net36,log=n?.poses;
  if(!log||log.length<2)return null;
  const delay=Math.min(155,Math.max(61,r.interval+17+1.6*n.jitter));
  const target=now-n.offset-delay;
  if(n.renderAt!==now){
    const elapsed=now-n.renderAt;
    const delta=target-n.cursor;
    n.cursor=!(elapsed>=0)||Math.abs(delta)>450?target:n.cursor+clip(delta,elapsed*.956,elapsed*1.044);
    n.renderAt=now
  }
  const t=n.cursor;
  let j=1;
  while(j<log.length-1&&log[j].t<t)j++;
  const a=log[j-1],b=log[j];
  const from=a.players.find(x=>x.id===q.id),to=b.players.find(x=>x.id===q.id);
  if(!from||!to||from.dead||to.dead||from.deaths!==q.deaths||to.deaths!==q.deaths||
     from.falling||to.falling||Math.hypot(to.x-from.x,to.y-from.y)>Math.min(340,160+Math.max(0,b.t-a.t-70)*.6))return null;
  const f=clip((t-a.t)/(b.t-a.t),0,1);
  const gap=clip((t-b.t)/1000,0,.235);
  const extra=gap<.055?gap:.055+.075*(1-Math.exp(-13.333*(gap-.055)));
  const angle=to.aim-from.aim;
  const sample={x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f,
   aim:from.aim+Math.atan2(Math.sin(angle),Math.cos(angle))*f,
   stride:from.stride+(to.stride-from.stride)*f+to.vx*extra*.045};
  if(extra>0){
   // Coast across a short gap with collision checks. Do not send this
   // presentation position back to the host or use it for damage.
   const v={...to};
   const steps=Math.ceil(extra*60);
   for(let i=0;i<steps;i++)ArenaPhysics.slide(v,v.vx*extra/steps,v.vy*extra/steps,blocks);
   sample.x=v.x;sample.y=v.y;
   if(gap>=.235&&r.diag&&n.dry!==now){n.dry=now;r.diag.starved++}
  }
  const views=n.views||(n.views=new Map()),old=views.get(q.id);
  if(old&&old.deaths===q.deaths&&now-old.at<260){
   const dt=clip(now-old.at,0,42)*.001;
   const dx=sample.x-old.x,dy=sample.y-old.y,d=Math.hypot(dx,dy);
   const max=dt*(Math.max(425,Math.hypot(to.vx,to.vy),Math.hypot(from.vx,from.vy))+105);
   if(d>max&&d<340){sample.x=old.x+dx*max/d;sample.y=old.y+dy*max/d}
  }
  views.set(q.id,{at:now,x:sample.x,y:sample.y,deaths:q.deaths});
  return sample
}


async function syncRoom(r){
 if(r!==room||r.inFlight)return;
 if(gameSession?.online&&!r.host&&!r.starting&&r.latest&&!r.latest.winner){
   return riftTick(r)
 }
 r.net36=null;
 r.inFlight=true;r.urgent=false;const before=r.sent=performance.now();
 const action=r.starting?'start':'sync';
 const active=gameSession&&!r.failures&&!paused&&!r.latest?.countdown&&!r.latest?.winner;
 const input=active?{...takeInput(),...gearQueue[0],seq:++r.seq}:{seq:++r.seq};
 if(active)firePulse=reloadPulse=false;
 let retry=false;
 try{
  const pick=r.pick;const v=await requestRoom(action,{...auth(r),input,pick,echo:r.stamp,idle:Math.max(0,before-r.lastOK)});
  if(room!==r)return;
  if(r.pick===pick)delete r.pick;if(action==='start')r.starting=false;
  if(r.failures){RiftMotion.reset(r);r.latest=null;r.rtt=0;if(gameSession)toast('Reconnected')}
  const lag=Math.min(320,performance.now()-before);r.rtt=r.rtt ? .75*r.rtt+.25*lag : lag;
  arrive(r,v);
 }catch(e){
  if(room!==r)return;
  if(action==='start'){r.starting=false;$('launch').disabled=false;setText($('launch'),'Start match')}
  if(e.status===404||e.status===403||performance.now()-r.lastOK>44000){depart(e.message);return}
  retry=true;r.failures=(r.failures||0)+1;
  if(gameSession)clearInput();
  if(!gameSession)statusText('roomStatus',e.status?e.message:'Reconnecting…',true);
  firePulse=false;
 }finally{
  r.inFlight=false;
  if(room===r)scheduleSync(r,r.starting?0:retry?Math.min(700,120*r.failures):gameSession?Math.max(3,(r.urgent?12:33)-(performance.now()-before)):500)
 }
}
// Apply immediate local locomotion between authoritative snapshots. Other pilots
// coast briefly, then hold position rather than continuing on a stale input.
function onlineFrame(dt,now,input){
 const r=room,s=r.latest,age=clip((now-r.received)/1000,0,.18);
 if(r.diag&&dt>0){
   // requestAnimationFrame timestamps include stalls hidden by the physics clamp.
   const elapsed=r.diag.prevFrame==null?dt*1000:now-r.diag.prevFrame;
   r.diag.prevFrame=now;diagPush(r.diag.frame,elapsed);
   r.diag.frameMax=Math.max(r.diag.frameMax,elapsed)
 }
 if(now-r.lastOK>750){
  const bar=$('netStatus');bar.hidden=false;bar.classList.remove('teams');
  setText(bar,'Reconnecting · '+Math.max(0,Math.ceil(((LocalMatch.mode()==='local'?3500:8500)-(now-r.lastOK))/1000))+'s');
  // Hold the last rendered image rather than snapping back to the
  // stale host coordinates while reconnecting.
  return r.lastRendered||s
 }
 const blocks=RiftMotion.terrain(r,s,map.platforms);
 const players=s.players.map(q=>{
   if(q.id==='you')return RiftMotion.predict(r,s,q,input,dt,now,blocks);
   if(q.dead||q.falling||q.rescue>0||s.countdown||s.winner)return q;
   const sample=riftPose(r,q,now,blocks);
   if(sample)return {...q,...sample};
   const from=r.previous?.players.find(p=>p.id===q.id);
   if(!from||from.dead||from.deaths!==q.deaths||Math.hypot(from.x-q.x,from.y-q.y)>160)return q;
   const f=clip(age*1000/(r.interval||33),0,1),extra=clip(age-r.interval/1000,0,.07);
   const angle=q.aim-from.aim;
   return {...q,x:from.x+(q.x-from.x)*f+q.vx*extra,y:from.y+(q.y-from.y)*f+q.vy*extra,
     stride:from.stride+(q.stride-from.stride)*f,aim:from.aim+Math.atan2(Math.sin(angle),Math.cos(angle))*f}
 });
 // Only blend surviving remote players after a connection gap. The host
 // still decides collisions, hits and the outcome of each action.
 if(r.bridge){
   const t=clip((now-r.bridge.at)/410,0,1);
   if(t>=1||s.winner||s.countdown)r.bridge=null;
   else for(let i=0;i<players.length;i++){
      const q=players[i];
      if(q.id==='you'||q.dead||q.falling||q.rescue>0)continue;
      const old=r.bridge.from.find(p=>p.id===q.id);
      if(!old||old.dead||old.deaths!==q.deaths||Math.hypot(q.x-old.x,q.y-old.y)>750)continue;
      const f=t*t*(3-2*t);
      players[i]={...q,x:old.x+(q.x-old.x)*f,y:old.y+(q.y-old.y)*f}
   }
 }
 const bar=$('netStatus');if(!bar.hidden){bar.hidden=true;bar.classList.remove('teams')}
 const devices=RiftMotion.devices(r,s,now,age,blocks);
 return r.lastRendered={...s,players,devices,bullets:RiftMotion.rounds(r,s,players,now,age,blocks)};
}
window.addEventListener('pagehide',()=>{if(room&&!room.host){room.storedAt=0;saveSeat(room)}flushCareer()});
window.RiftRate=(()=>{
  let cap=-1,stats=true,deadline=0,frames=0,updates=0,begin=0,readout;
  try{
    const saved=Number(localStorage.getItem('rift.fps38')||-1);
    if([-1,0,30,45,60,90,120].includes(saved))cap=saved;
    stats=localStorage.getItem('rift.stats36')!=='0'
  }catch{}
  let pilot=null,busy=false;
  const accountURL=()=> "https://"+CloudMatch.host()+"/v1/account/";
  function showPanel(){
    if(document.getElementById("rift-panel36"))return;
    const dialog=document.createElement('dialog');
    dialog.id='rift-panel36';
    dialog.style.cssText='color-scheme:dark;position:fixed;inset:0;margin:auto;padding:0;width:min(640px,94vw);height:fit-content;max-width:94vw;max-height:88vh;border:1px solid #3b5366;border-radius:18px;background:#0a1522;color:#fff;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;box-sizing:border-box';
    const root=document.createElement('div');
    dialog.setAttribute('aria-label','Match settings');
    dialog.append(root);
    const view=root.attachShadow({mode:"open"});
    view.innerHTML='<style>'+
      '*{box-sizing:border-box} :host{font:15px/1.45 system-ui,sans-serif;color:#edf5ff;text-align:left;text-transform:none;letter-spacing:0;display:block} '+
      'header,footer,.line{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap} header,section{padding:14px 18px} '+
      'header{border-bottom:1px solid #27384c;background:#102237;position:sticky;top:0;z-index:1} h2,h3,p{margin:0} h2{font-size:19px} h3{font-size:16px} p{color:#b3c6da;font-size:13px;margin:5px 0 10px} '+
      'main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)} section+section{border-left:1px solid #24394e} '+
      '@media(max-width:540px){main{display:block}section+section{border-top:1px solid #24394e;border-left:0}} '+
      'button,input,select{font:inherit;min-height:44px;border-radius:10px;border:1px solid #41546b;background:#14263b;color:inherit;padding:8px 12px;max-width:100%;min-width:0;touch-action:manipulation} '+
      'select,input[type=password],textarea{display:block;width:100%;margin:7px 0 12px} label{display:flex;gap:8px;align-items:center;flex-wrap:wrap} input[type=checkbox]{accent-color:#4fe4d0;width:20px} '+
      'button{font-weight:650;cursor:pointer} button.primary{background:#5ee6c7;color:#052422;border-color:#5ee6c7} button:disabled{opacity:.6} '+
      'textarea{font:14px/1.5 monospace;background:#14263b;color:#fff;resize:none;word-break:break-all;user-select:text;border:1px solid #617c95;border-radius:8px;padding:8px} '+
      '[hidden]{display:none!important}output{display:block;overflow-wrap:anywhere;color:#78e4d3;margin-top:10px;font-size:13px} :focus-visible{outline:2px solid #fbc665;outline-offset:2px} '+
      '</style><header><h2>Match settings</h2><button id="done">Done</button></header><main>'+
      '<section><h3>Frame rate</h3><p>Auto adjusts to your display and sustained performance. Choose a fixed rate to override it.</p>'+
      '<select id="cap" aria-label="Frame rate"></select><label><input type="checkbox" id="stats">Show match stats</label>'+
      '<p>See FPS, game updates and round-trip time when space is available.</p></section>'+
      '<section><h3>Pilot account</h3><p id="intro">Guest play is always available. Create a pilot or use your private pilot key.</p>'+
      '<div id="signedOut"><input type="password" id="key" placeholder="Pilot key" aria-label="Private pilot key" autocomplete="off" maxlength="64">'+
      '<footer><button class="primary" id="login">Sign in</button><button id="signup">Create pilot</button></footer></div>'+
      '<div id="signedIn" hidden><div id="save" hidden><p>Save this key privately now. It is shown once and gives access to your pilot.</p>'+
      '<textarea id="secret" readonly rows="4" aria-label="New private pilot key"></textarea><button id="copy">Copy key</button></div>'+
      '<footer><button id="use">Use pilot name</button><button id="logout">Sign out</button></footer></div>'+
      '<output id="note" role="status"></output></section></main>';
    const el=id=>view.getElementById(id);
    for(const x of [-1,30,45,60,90,120,0])el('cap').add(new Option(x===-1?'Auto (recommended)':x?x+' FPS':'Display max',String(x)));
    el('cap').value=String(cap);el('stats').checked=stats;
    el('cap').onchange=()=>{cap=+el('cap').value;deadline=last=span=good=slow=0;samples.length=0;try{localStorage.setItem('rift.fps38',cap)}catch{}};
    el('stats').onchange=()=>{stats=el('stats').checked;if(readout)readout.hidden=true;lastHUD='';try{localStorage.setItem('rift.stats36',stats?'1':'0')}catch{}};
    function render(){
      if(pilot&&pilot.expires<=Date.now())pilot=null;
      el('signedIn').hidden=!pilot;el('signedOut').hidden=!!pilot;
      el('use').disabled=!!gameSession||!!room;
      el('intro').textContent=pilot?'Pilot '+pilot.id.slice(0,8)+' · signed in on this device. Choose your name before joining.':'Guest play is always available. Create a pilot or enter your private pilot key.';
    }
    async function account(action){
      if(busy)return;
      const key=action==='login'?el('key').value.trim():pilot?.session;
      if(action==='login'&&!/^[a-f0-9]{64}$/.test(key)){el('note').textContent='Enter all 64 characters of your pilot key.';return}
      busy=true;el('note').textContent='Connecting…';
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9500);
      try{
        const headers={'X-Rift-Client':'36'};
        if(key)headers.Authorization='Bearer '+key;
        const res=await fetch(accountURL()+action,{method:'POST',headers,credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
        if(!res.headers.get('content-type')?.includes('application/json'))throw Error('service');
        const data=await res.json();
        if(!res.ok){el('note').textContent=data.error||'Request failed';return}
        el('key').value='';el('secret').value=data.key||'';el('save').hidden=!data.key;
        pilot=action==='logout'?null:{id:data.id,session:data.session,expires:data.expires};
        render();el('note').textContent=pilot?'Signed in.':'Signed out.';
      }catch{el('note').textContent='Account service unavailable. You can still play as a guest.'}
      finally{clearTimeout(timer);busy=false}
    }
    for(const kind of ['signup','login','logout'])el(kind).onclick=()=>account(kind);
    el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('secret').value);el('note').textContent='Key copied. Keep it private.'}catch{el('secret').select();el('note').textContent='Select and copy the key.'}};
    el('use').onclick=()=>{if(!pilot||room||gameSession)return;const name=document.getElementById('name');if(name){name.value='Pilot-'+pilot.id.slice(0,8);name.dispatchEvent(new Event('input',{bubbles:true}));el('note').textContent='Pilot name applied.'}};
    el('done').onclick=()=>{if(!busy)dialog.close()};
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
    dialog.onclose=()=>{el('secret').value=el('key').value='';dialog.remove()};
    for(const type of ['pointerdown','touchstart','keydown','click'])dialog.addEventListener(type,e=>e.stopPropagation());
    render();document.body.append(dialog);dialog.showModal()
  }
  function panel(target){
    if(!target?.parentElement||target.parentElement.querySelector('.riftRate36'))return;
    const btn=document.createElement('button');
    btn.type='button';btn.className='riftRate36';
    btn.textContent='Pilot · FPS';
    btn.style.cssText='position:static;align-items:center;justify-content:center;display:inline-flex;flex:0 1 auto;align-self:center;min-width:0;max-width:100%;min-height:44px;height:auto;white-space:normal;padding:6px 12px;line-height:1.2;font:600 14px system-ui;color:#74efcf;background:#102539;border:1px solid #447a79;border-radius:12px;box-sizing:border-box;transform:none;touch-action:manipulation';
    btn.onclick=e=>{e.stopPropagation();showPanel()};
    target.before(btn)
  }
  function place(node){
    if(document.getElementById('rift-panel36')||paused){node.hidden=true;return}
    node.hidden=false;
    const w=node.offsetWidth,h=node.offsetHeight;
    const blocks=Array.from(document.querySelectorAll('#hud :is(button,select,input,[role=button],[id*="score" i],[id*="stick" i],[id*="minimap" i],#netStatus,#combatStack,#roundBanner,#mapLabel,[id*="health" i],[id*="timer" i],[id*="ammo" i])'))
      .map(x=>x.getBoundingClientRect()).filter(b=>b.width&&b.height);
    for(const y of [10,innerHeight-h-10,38,innerHeight-h-38]){
      for(const x of [(innerWidth-w)/2,12,innerWidth-w-12]){
        if(x<8||x+w>innerWidth-8||y<8||y+h>innerHeight-8)continue;
        if(blocks.some(b=>b.left<x+w+5&&b.right>x-5&&b.top<y+h+5&&b.bottom>y-5))continue;
        node.style.left=x+'px';node.style.top=y+'px';return
      }
    }
    node.hidden=true
  }
  // Sample every vsync, including skipped frames. Downshift under sustained
  // load, and wait through several good windows before raising the rate.
  let auto=60,last=0,span=0,samples=[],slow=0,good=0,refresh=60;
  function measure(now){
    const gap=now-last;last=now;
    if(gap<=0||gap>250){samples.length=0;span=0;return}
    samples.push(gap);span+=gap;
    if(span<1500)return;
    samples.sort((a,b)=>a-b);
    const native=1000/samples[Math.floor(samples.length*.22)];
    const achieved=1000*samples.length/span;
    const modes=[30,50,60,72,75,90,100,120,144];
    const hz=modes.reduce((a,b)=>Math.abs(native-b)<Math.abs(native-a)?b:a);
    if(hz>=50)refresh=hz;
    const high=Math.min(120,refresh),low=Math.max(30,Math.round(refresh/Math.ceil(refresh/40)));
    const middle=refresh>=100?Math.round(refresh/2):refresh>=85?45:low;
    let target=auto;
    if(auto>high)target=high;
    if(achieved<auto*.83){slow++;good=0}
    else if(achieved>=auto*1.13&&achieved>refresh*.9){good++;slow=0}
    else{good=0;slow=0}
    if(slow>=2)target=auto>middle?middle:low;
    if(good>=4)target=auto<middle?middle:high;
    if(target!==auto){auto=target;deadline=0;good=slow=0}
    samples.length=0;span=0
  }
  function rate(){return cap===-1?auto:cap}
  let lastWidth=0,lastHUD='';
  function frame(now,online,soloAuto=false){
    if(!online&&readout){readout.hidden=true;lastHUD=''}
    if(!online&&!soloAuto){
      if(readout)readout.hidden=true;
      deadline=begin=frames=updates=last=span=0;samples.length=0;lastHUD="";return true
    }
    if(readout&&(paused||document.getElementById('rift-panel36'))){readout.hidden=true;lastHUD=''}
    if(paused||editing){last=deadline=begin=frames=updates=0;return false}
    if(cap===-1||soloAuto)measure(now);
    const limit=soloAuto?auto:rate();
    // Auto at display refresh should accept every vsync. A second timer
    // would turn a small callback variation into a whole missing frame.
    const fullRate=(soloAuto||cap===-1)&&limit>=refresh&&refresh<=120;
    if(!fullRate&&limit&&now+Math.min(3,1000/limit*.16)<deadline)return false;
    const step=limit?1000/limit:0;
    deadline=fullRate?0:(deadline&&now-deadline<step?deadline:now)+step;
    if(stats&&online){
      if(!begin)begin=now;
      frames++;
      if(now-begin>=1000){
        if(!readout){
          readout=document.createElement('div');
          readout.style.cssText='position:fixed;z-index:9999;top:2px;left:50%;pointer-events:none;color:#acffdc;background:#0d182de0;font:bold 11px monospace;padding:3px 7px;white-space:nowrap;border-radius:6px';
          document.body.append(readout)
        }
        const k=1000/(now-begin);
        const caption=Math.round(frames*k)+' FPS'+(cap===-1?' Auto':'')+' · '+Math.round(updates*k)+'/s · '+(room?.host?'Host':LocalMatch.path()+' '+Math.round(room?.rtt||0)+' ms');
        const hud=[innerWidth,innerHeight,$('gear')?.hidden,$('standings')?.hidden,$('takeover')?.hidden,$('matchPreset')?.hidden,$('reviveCount')?.hidden].join('/');
        readout.textContent=caption;
        if(!lastWidth||caption.length>lastWidth||hud!==lastHUD){
          lastWidth=caption.length;lastHUD=hud;place(readout)
        }
        frames=updates=0;begin=now
      }
    }else {begin=frames=updates=0}
    return true
  }
  function mount(){
    const name=document.getElementById('name');
    if(name)panel(name.closest('label')||name);
    window.addEventListener('resize',()=>{if(readout&&!readout.hidden)place(readout)});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  return {panel,frame,rate,getCap:()=>cap,setCap(n){
    if(![-1,0,30,45,60,90,120].includes(n))return;
    cap=n;deadline=last=span=good=slow=0;samples.length=0;
    try{localStorage.setItem('rift.fps38',cap)}catch{}
  },automatic:()=>auto,update(){updates++}}
})();


