'use strict';
window.worldReady=()=>{
 if(!gameSession){selectMap(mapIndex);if(page==='fields')fieldsPage();if(page==='training')thumbnail('drillImage');if(page==='online')thumbnail('arenaPreview')}
};
function applyWorld(){
 document.body.classList.toggle('noMotion',!worldPrefs.motion);
 drawBudget=worldPrefs.quality==='eco'?320000:worldPrefs.quality==='sharp'?850000:360000;
 resize()
}
for(const el of all('[data-pref]')){
 const k=el.dataset.pref,t=typeof worldPrefs[k],attr=t==='boolean'?'checked':'value';
 el[attr]=worldPrefs[k];
 el.onchange=()=>{worldPrefs[k]=t==='number'?Number(el.value):el[attr];save('world',worldPrefs);applyWorld()}
}
$('switchPilot').onclick=()=>{flushCareer();quiet();closePage();clearInput();window.pickPilot44()};
$('userLabel').textContent=pilotAlias==='Guest'?'Guest slot':'Local profile  /  '+pilotAlias;
addEventListener('pagehide',flushCareer);
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(gameSession&&state)trackCareer(state);flushCareer();clearInput()}});

applyWorld();worldReady();refreshGoal();

// The Android WebView may intercept top-level reloads. Rebind the existing UI.
window.restorePilot44=()=>{
 clearTimeout(writeTimer);careerDirty=false;writeTimer=null;
 for(const key of Object.keys(career))delete career[key];
 Object.assign(career,{kills:0,hits:0,headshots:0,deaths:0,best:0,matches:0,wins:0,lanWins:0,fields:[],arenas:0,contracts:0,bonus:0,base:0,vaultEdition:true},read('service9',{}));
 Object.assign(worldPrefs,{bots:3,skill:2,infinite:false,flight:false,trigger:.48,assistCone:.15,look:.055,quality:'auto',discGuide:true,bearing:true,motion:true},read('world',{}));
 for(const el of all('[data-pref]')){
  const key=el.dataset.pref;el[typeof worldPrefs[key]==='boolean'?'checked':'value']=worldPrefs[key]
 }
 for(const id of ['sfx','voice','shake','assist','meter',...Object.keys(hideClasses),'freeAmmo','freeFly','freeBombs','allGuns']){
  const el=$(id);el.checked=read(id,id==='freeBombs'||id in hideClasses||id!=='shake'&&el.defaultChecked)
 }
 const prefs={zoom:'1',fps:'auto',feel:'balanced',pickupMode:'manual',minutes:5,frags:3,gunsMax:2,swap42:'last',botSize:'auto',maxPlayers:8,lanHP:250,lanTarget:0,drillTarget:0};
 for(const [key,d] of Object.entries(prefs)){
  const el=$(key);el.value=read(key,d);if(el.selectedIndex<0)el.value=d
 }
 $('drillHP').value=read('practiceHP',250);$('lanTime').value=$('minutes').value;$('lanGuns').value=$('gunsMax').value;$('lanFrags').value=$('frags').value;
 const tuning=read('tuning42',{});
 for(const el of all('#sliders42 input')){el.value=tuning[el.id.slice(5)]??100;el.oninput()}
 RiftRate.clearPilot();activePreset=clip(+read('evoSet',1)||1,1,3);slot='weapon';avatarCategory='person';
 layout=read('layout42',{});syncHudVisibility();layoutAll();syncAutoReload();ruleLocks();
 showScope(+read('fixedScope39',4));drill=read('drill','solo');if(!Object.hasOwn(drills,drill))drill='solo';
 soloPick=read('soloArena24','');useTeamField=false;backToDrill=false;
 $('userLabel').textContent=pilotAlias==='Guest'?'Guest slot':'Local profile / '+pilotAlias;
 applyProfile(read('profile',{name:pilotAlias,weapon:97,secondary:2,person:6,hair:11,helmet:4,skin:0,face:2,suit:0}));
 selectMap(maps.findIndex(m=>m.name===(soloPick||read('field11','Monastery Run'))));
 soundIcon();applyWorld();refreshGoal()
};

(()=>{
 let timer,index=mapIndex,active=false;
 const layer=$('weather44'),back=$('backdrop'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const visible=()=>!document.hidden&&!$('home').hidden&&!$('lobby').hidden&&$('access').hidden&&!gameSession;
 function paint(){
   const m=maps[index],n=m.theme%8;
   back.style.backgroundImage='url(geo'+(1+(m.theme>>3))+'.png)';
   back.style.backgroundPosition=(n%2*100)+'% '+((n>>1)*100/3)+'%';
   $('homeLocation').textContent=m.region+'   /   '+m.country;
   $('locationName').textContent=m.name;
   layer.replaceChildren();
   if(!worldPrefs.motion||reduced.matches)return;
   const kind=['lantern','snow','leaf','sand','spark','sand','spark','spark','sand','leaf','sand','leaf','leaf','snow','snow','spark'][m.theme];
   layer.className=kind;
   const count={snow:24,leaf:12,lantern:6,sand:16,spark:8}[kind];
   for(let j=0;j<count;j++){
    const dot=document.createElement('i');
    dot.style.cssText='left:'+((j*37+9)%100)+'%;--d:'+(5+(j*3%7))+'s;--lag:-'+((j*2.73)%9)+'s;--size:'+(0.55+(j%4)*.18);
    if(kind==='sand')dot.style.top=(44+(j*13)%48)+'%';
    layer.append(dot)
   }
 }
 function next(){index=(index+1)%maps.length;paint()}
 function sync(){
  clearInterval(timer);active=visible();layer.replaceChildren();if(!active)return;
  paint();if(worldPrefs.motion&&!reduced.matches)timer=setInterval(next,8500)
 }
 window.wall44=i=>{index=i;sync()};
 $('next44').onclick=()=>{index=(index+1)%maps.length;sync()};
 const obs=new MutationObserver(sync);
 for(const el of [$('home'),$('lobby'),$('access')])obs.observe(el,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',sync);reduced.addEventListener?.('change',sync);
 document.querySelector('[data-pref=motion]').addEventListener('change',sync);
 sync()
})();
