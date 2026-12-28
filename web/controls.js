'use strict';
let drill=read('drill','solo'),backToDrill=false;
const terrainTips={gust:'Crosswinds',lift:'Updrafts',ice:'Slippery ice',sand:'Soft sand',surge:'Live arcs',mud:'Deep mud'};
function chooseSolo(){
 if(!soloPick){backToDrill=true;useTeamField=false;activeContinent=map.region;openPage('fields');return}
 showDrill()
}
const drills={solo:'Free for all',teams:'Two teams · timed',zombies:'Survive the waves',duel:'One expert rival',swarm:'One against seven bots',jet:'Unlimited jetpack · aerial combat',blitz:'60 seconds · unlimited ammo',grenades:'Infinite throwables · 5 opponents',arsenal:'All weapons · unlimited ammo',night:'Seven expert rivals · 2 minutes'};
if(!Object.hasOwn(drills,drill))drill='solo';
function practice44(){
 const modes={duel:{bots:1,skill:3},swarm:{bots:7,skill:2},jet:{fly:true,bots:4},blitz:{minutes:1,ammo:true},grenades:{bombs:true,bots:5,frags:12},arsenal:{allGuns:true,ammo:true},night:{bots:7,skill:3,minutes:2}};
 return {...matchPrefs(),...modes[drill]}
}
for(const n of [5,10,15,...Array.from({length:60},(_,k)=>k+1).filter(k=>![5,10,15].includes(k))])$('drillTime').add(new Option(n+' min',n));
$('drillTime').onchange=()=>{$('minutes').value=$('drillTime').value;$('minutes').onchange()};
$('drillHP').value=String(read('practiceHP',250));$('drillHP').onchange=()=>save('practiceHP',+$('drillHP').value);
function showDrill(){
 useTeamField=false;selectMap(soloPick?maps.findIndex(v=>v.name===soloPick):mapIndex);
 $('drillTime').value=$('minutes').value;
 $('drillGoal').hidden=true;
 $('drillTime').disabled=['night','blitz'].includes(drill);
 if($('drillTime').disabled)$('drillTime').value=String(practice44().minutes);
 $('practiceBombs').disabled=drill==='grenades';$('practiceBombs').checked=drill==='grenades'||read('practiceBombs',true);
 if(!Object.hasOwn(drills,drill))drill='solo';
 openPage('training');thumbnail('drillImage');setText($('botName'),map.name+' · '+terrainTips[map.challenge]);
 $('botSides').hidden=drill!=='teams';renderSides('bot');$('drillRules').textContent=drill==='solo'?worldPrefs.bots+' bots · Timed match':drills[drill];
 for(const b of all('[data-drill]'))b.classList.toggle('active',b.dataset.drill===drill)
}
$('practice').onclick=chooseSolo;
$('goBot').onclick=()=>{if(!soloPick){chooseSolo();return}save('drill',drill);save('botSize',$('botSize').value);closePage();start()};
$('botMap').onclick=()=>{backToDrill=true;activeContinent=map.region;openPage('fields')};
for(const b of all('[data-drill]'))b.onclick=()=>{drill=b.dataset.drill;showDrill()};
let soundReady=false,callSeq=0,outcome='',waveNo=0,bannerTimer,feedTimer;
function unlockVoice(){
 if(!window.speechSynthesis||!$('voice').checked||soundReady)return;
 try{const silent=new SpeechSynthesisUtterance(' ');silent.volume=0;window.speechSynthesis.speak(silent);soundReady=true}catch{}
}
function quiet(){try{window.speechSynthesis?.cancel()}catch{}}
function callout(message,final=false){
 if(!$('voice').checked||!$('sfx').checked||!window.speechSynthesis)return;
 try{
  quiet();const speech=new SpeechSynthesisUtterance(message);speech.lang='en-US';speech.pitch=.81;speech.rate=1.05;speech.volume=.94;
  const voice=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'));
  if(voice)speech.voice=voice;
  window.speechSynthesis.speak(speech)
 }catch{}
}
function winnerText(){
 if(state.winner==='Draw')return 'Match drawn';
 if(['teams','tdm','royal','teamSurvival'].includes(state.mode))return 'Team '+state.winner+' wins! Top pilot, '+state.mvp;
 if(state.mode==='zombies'&&state.winner==='Horde')return 'The horde wins';
 if(state.mode==='survival'||state.mode==='zombies')return 'The sole survivor is '+state.winner;
 return 'The winner of the match is '+state.winner
}
function announce(){
 if(state.winner){
  $('roundBanner').hidden=true;
  if(!outcome){outcome=winnerText();callout(outcome,true)}
  return
 }
 outcome='';
 if(state.wave&&state.wave!==waveNo){waveNo=state.wave;callout('Zombie wave '+waveNo)}
 const fresh=state.feed.filter(f=>f.id>callSeq);
 if(!fresh.length)return;
 callSeq=fresh.at(-1).id;
 clearTimeout(feedTimer);feedTimer=setTimeout(()=>$('killfeed').replaceChildren(),3200);
 const blood=['','First blood','Second blood','Third blood','Quad kill','Rampage'];
 const f=fresh.filter(f=>!f.zombie&&(f.first||f.streak>1)).at(-1);
 if(f&&f.killer!==state.players[0].name&&f.victim!==state.players[0].name&&$('voice').checked)callout((blood[f.streak]||f.streak+' kill streak')+'! '+f.killer,true)
}
const zoomSteps=[2,4,6,8];
let viewStep=4,lastWeapon=null,camScale=0;
function showScope(n){
 viewStep=zoomSteps.includes(n)?n:4;setText($('scope'),viewStep+'×');$('scope').title='Camera view distance · '+viewStep+'×'
}
showScope(Number(read('fixedScope39',4)));
function cycleScope(){
 showScope(zoomSteps[(zoomSteps.indexOf(viewStep)+1)%zoomSteps.length]);
 save('fixedScope39',viewStep)
}
function cycleMap(){if(gameSession&&!paused&&!editing){toggleRanks(false);$('radar').classList.toggle('big')}}
function toggleGear(open){
 if(open)$('gunRack').hidden=true;
 $('gear').hidden=!open;$('gearButton').setAttribute('aria-expanded',String(open))
}
$('scope').onclick=cycleScope;$('radar').onclick=cycleMap;$('autoReload').onclick=toggleAutoReload;
$('gearButton').onclick=()=>toggleGear($('gear').hidden);
for(const b of all('#gear button'))b.addEventListener('click',()=>toggleGear(false));
function weaponStrip(p){
 const w=weapons[p.weapon];
 if(lastWeapon!==p.weapon){
  lastWeapon=p.weapon;drawWeapon($('activeGun43'),p.weapon);
  $('switch').title=(w?.name||'Empty')+' · Switch to '+(weapons[p.spare]?.name||'empty');
 }
 updateDock(p);
 setText($('using42'),shortGun(p.weapon));
 setText($('reloadText'),p.reload>0?'Loading…':state.rules.ammo?'Unlimited':'Reload');
 $('reload').classList.toggle('low',!!w&&!state.rules.ammo&&p.ammo<=w.mag*.25);
 $('switch').disabled=p.spare<0||!!p.dead;
 $('reload').disabled=!w||state.rules.ammo||w.model==='katana';
 setText($('ammo'),w?.model==='cutter'&&p.cutterLock>0?Math.max(p.cutterLock,p.reload||0).toFixed(1)+'s':!w?'–':state.rules.ammo||w.model==='katana'?'∞':p.reload>0?p.reload.toFixed(1):p.ammo>w.mag?p.ammo+' ↑':p.ammo+'/'+w.mag);
 const item=SkyfallLocal.nearest(map,p,state.items,state.rules);
 $('pickup').hidden=!item||!!p.dead;
 if(item&&$('pickup').dataset.item!==item.id){
  $('pickup').dataset.item=item.id;
  drawWeapon($('lootIcon'),item.kind==='gun'?item.weapon:-1);
  if(config.equipment[item.kind])canister($('lootIcon').getContext('2d'),item.kind,105,40,2);
  setText($('lootName'),item.kind==='gun'?'Weapon':item.kind==='health'?'+ HP':item.power||item.kind)
 }
 announce()
}
// The centre dock always switches immediately. Extra slots have a separate drawer.
let previous42=null,seen42=null,preview42=null,swapCommand='switch',rackSignature='';
function updateDock(p){
 const full=state.rules.allGuns;
 if(seen42!==p.weapon){
  if(seen42!=null&&seen42>=0)previous42=seen42;
  seen42=p.weapon
 }
 const list=[p.weapon,p.spare,...(p.extraSlots||[])];
 const offset=list.indexOf(previous42);
 let next=p.spare;swapCommand='switch';
 if(!ArenaTune.cycle()&&previous42!=null){
  if(full&&baseGun(previous42)!==baseGun(p.weapon)){
   next=previous42;swapCommand='equip'+baseGun(next)
  }else if(!full&&offset>0){
   next=previous42;swapCommand='slot'+((p.slot+offset)%p.carried)
  }
 }
 if(preview42!==next){
  preview42=next;drawWeapon($('gunPreview'),next);
  setText($('next42'),shortGun(next));$('switch').title='Switch to '+shortGun(next)
 }
 setText($('gunCount'),p.spare<0?'No spare':'Switch');
 $('more42').hidden=p.carried<=2||!!p.dead;
 const rack=$('gunRack');
 if($('more42').hidden)rack.hidden=true;
 if(rack.hidden)return;
 const sig=[full,p.slot,...list].join('/');
 if(sig===rackSignature)return;
 rackSignature=sig;rack.classList.toggle("full42",full);rack.replaceChildren();
 const add=(name,command,active)=>{
  const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',active);
  b.onclick=()=>{rack.hidden=true;if(command&&!active)queueGear(command)};
  rack.append(b)
 };
 if(full){
  for(const [name,ids] of Object.entries(SkyfallConfig.classes)){
   const label=document.createElement('strong');label.textContent=name;rack.append(label);
   for(const id of ids)add(shortGun(id),'equip'+id,baseGun(p.weapon)===id)
  }
 }else for(let i=0;i<list.length;i++){
  const slotNum=(p.slot+i)%p.carried;
  add((slotNum+1)+'   '+shortGun(list[i]),'slot'+slotNum,i===0)
 }
 add('Close','',false)
}
$('switch').onclick=()=>{$('gunRack').hidden=true;queueGear(swapCommand)};
$('more42').onclick=()=>{
 const rack=$('gunRack');toggleGear(false);rack.hidden=!rack.hidden;
 rackSignature='';updateDock(state.players[0])
};
function startHUD(){
 previous42=seen42=preview42=null;
 poses.clear();shells.length=0;lastClip=-1;reloading=false;
 $('gunRack').hidden=true;
 lastWeapon=null;camScale=0;outcome='';waveNo=callSeq=0;quiet();unlockVoice();clearTimeout(feedTimer);clearTimeout(bannerTimer);
 $('notice').hidden=true;$('radar').classList.remove('big');$('killfeed').replaceChildren();toggleGear(false);selectEquipment('grenade');showScope(viewStep);syncAutoReload();
 $('netStatus').classList.remove('teams');$('netStatus').replaceChildren();
}
let editing=false,layout=read('layout42',{}),draft={},picked=null,drag=null;
const controls=all('#hud .control');
const hideClasses={showReload:'hide-reload',showScoreboard:'hide-scoreboard',showScope:'hide-scope',showPause:'hide-pause'};
function syncHudVisibility(){
 for(const [id,className] of Object.entries(hideClasses))$('hud').classList.toggle(className,!$(id).checked)
}
for(const id of Object.keys(hideClasses)){
 const input=$(id);input.checked=read(id,true);
 input.onchange=()=>{save(id,input.checked);syncHudVisibility()}
}
syncHudVisibility();
function position(el,settings){
 const data=settings[el.id]||{},scale=data.scale||1;
 el.style.display=data.hidden&&!editing?'none':'';
 el.style.setProperty('--scale',scale);el.classList.toggle('placed',data.x!=null);
 el.style.opacity=String(data.opacity==null?1:data.opacity);
 if(data.x==null)return;
 const marginX=(el.offsetWidth*scale/2+4)/stage.clientWidth,marginY=(el.offsetHeight*scale/2+4)/stage.clientHeight;
 el.style.setProperty('--posX',clip(data.x,marginX,1-marginX)*100+'%');
 el.style.setProperty('--posY',clip(data.y,marginY,1-marginY)*100+'%')
}
function layoutAll(){for(const el of controls)position(el,editing?draft:layout)}
function pick(el){
 if(picked)picked.classList.remove('selected');picked=el;el.classList.add('selected');
 const v=Math.round((draft[el.id]?.scale||1)*100);
 $('controlSize').value=v;setText($('controlPct'),v+'%')
 const o=Math.round((draft[el.id]?.opacity==null?1:draft[el.id].opacity)*100);
 $('controlOpacity').value=o;setText($('controlOpacityPct'),o+'%');
 $('controlVisible').checked=!draft[el.id]?.hidden
}
function editControls(){
 if(editing)return;clearInput();editing=true;
 draft=JSON.parse(JSON.stringify(layout));
 $('paused').hidden=true;$('hud').hidden=false;$('hud').classList.add('editing');
 $('hud').classList.remove(...Object.values(hideClasses));
 $('designer').hidden=false;$('pickup').hidden=false;$('radar').classList.remove('big');
 $('more42').hidden=false;
 if(!gameSession){
  setText($('using42'),shortGun(avProfile().weapon));setText($('next42'),shortGun(avProfile().secondary));setText($('gunCount'),'Switch');
  $('lobby').hidden=true;let cw=stage.clientWidth,ch=stage.clientHeight,art=getArt(map);
  ctx.drawImage(art.bg,0,0,cw,ch);ctx.drawImage(art.terrain,0,0,cw,ch);
  drawWeapon($('activeGun43'),avProfile().weapon);drawWeapon($('gunPreview'),avProfile().secondary);setText($('ammo'),'30/30');setText($('clock'),matchPrefs().minutes+':00');
  $('hp').style.width='93%';$('fuel').style.width='80%';$('minimap').getContext('2d').drawImage(art.terrain,0,0,600,320);
 }
 for(const el of controls)if('disabled'in el)el.disabled=false;
 layoutAll();pick($('movementStick'))
}
function finishEdit(keep){
 if(keep){layout=draft;save('layout42',layout)}
 editing=false;drag=null;picked.classList.remove('selected');$('designer').hidden=true;$('hud').classList.remove('editing');syncHudVisibility();layoutAll();
 if(gameSession){$('paused').hidden=false;updateHUD()}else{$('hud').hidden=true;$('lobby').hidden=false}
}
$('editSettings').onclick=$('editPause').onclick=editControls;
$('savePad').onclick=()=>finishEdit(true);$('cancelPad').onclick=()=>finishEdit(false);
$('resetPad').onclick=()=>{draft={};layoutAll();pick($('movementStick'))};
$('controlSize').oninput=e=>{
 const scale=+e.target.value/100;
 const r=picked.getBoundingClientRect(),pt=stagePoint({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
 draft[picked.id]={...draft[picked.id],scale,x:pt.x/stage.clientWidth,y:pt.y/stage.clientHeight};
 position(picked,draft);setText($('controlPct'),e.target.value+'%')
};
$('controlOpacity').oninput=e=>{
 const opacity=+e.target.value/100;
 draft[picked.id]={...draft[picked.id],opacity};
 position(picked,draft);setText($('controlOpacityPct'),e.target.value+'%')
};
$('controlVisible').onchange=e=>{
 draft[picked.id]={...draft[picked.id],hidden:!e.target.checked};
 position(picked,draft)
};
for(const el of controls){
 el.addEventListener('pointerdown',e=>{
  if(!editing)return;
  e.preventDefault();e.stopImmediatePropagation();pick(el);el.setPointerCapture(e.pointerId);
  const r=el.getBoundingClientRect(),pt=stagePoint({clientX:r.left+r.width/2,clientY:r.top+r.height/2}),at=stagePoint(e);
  drag={id:e.pointerId,x:pt.x-at.x,y:pt.y-at.y}
 },true);
 el.addEventListener('pointermove',e=>{
  if(!editing||drag?.id!==e.pointerId)return;
  e.stopImmediatePropagation();const pt=stagePoint(e);
  draft[el.id]={...draft[el.id],x:(pt.x+drag.x)/stage.clientWidth,y:(pt.y+drag.y)/stage.clientHeight};position(el,draft)
 },true);
 el.addEventListener('lostpointercapture',()=>drag=null);
 el.addEventListener('click',e=>{if(editing){e.preventDefault();e.stopImmediatePropagation()}},true)
}
addEventListener('resize',layoutAll);
