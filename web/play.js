'use strict';
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],stage=$('stage');
let softwareMode=false,missedFrames=0;
let canvas=$('game'),ctx=canvas.getContext('2d',{alpha:false});
const config=SkyfallLocal.api('/api/config'),{maps,weapons,avatars}=config;
const icons={
 case:'M3 7h18v14H3zM8 7V3h8v4M3 13h18M10 12h4v3h-4z',
 skull:'M5 16C-3 1 23-3 21 12l-2 4h-3v5H8v-5zM7 10l2 1M15 11l2-1M12 18v3',
 shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM8 11l3 3 5-6',
 pilots:'M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM1 21v-2a7 6 0 0 1 14 0v2zM16 5a3.5 3.5 0 1 1 0 7m2 2q5 1 5 7h-5',
 copy:'M8 8h13v13H8zM4 16H2V2h13v2',
 link:'M10 14l4-4m-5-1 4-4a5 5 0 0 1 7 7l-4 4m-1-1-4 4a5 5 0 0 1-7-7l4-4',
 plus:'M12 3v18M3 12h18',
 pen:'M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4',
 full:'M3 9V3h6 M15 3h6v6 M3 15v6h6 M15 21h6v-6',
 audio:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 4q7 8 0 16',
 silence:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 settings:'M9 3l.5-1h5l.6 3 2.4 1.4 3-1 2 4-2.4 2v2.6l2.2 2-2.4 3.8-3-.9-2.2 1.3-.4 2H9.6l-.5-2.7-2.4-1.4-2.7.9-2.3-4 2.3-2v-2L2 9l2.4-4 2.9.9L9 4.7zM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0',
 tiles:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 helmet:'M2 14a10 10 0 0 1 20-1h-9v4l5 1-3 3-7-2-2-5zM11 3v5M3 14l1 4h3',
 rifle:'M1 10h5l1-2h11v4H6l-4 3zM18 10h5M9 9V6h5v2M9 12l-2 5M13 12l2 5 3-1-2-4',
 x:'M5 5l14 14M5 19 19 5',
 heart:'M12 21 3 12C-3 4 8-1 12 7c4-8 15-3 9 5z',
 bolt:'M13 1 4 14h7l-1 9 10-14h-8z',
 pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 cross:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M1 12h5m12 0h5M12 1v5m0 12v5M11 12h2',
 move:'M4 12h16M12 4v16M7 8l-4 4 4 4m10-8 4 4-4 4M8 7l4-4 4 4m-8 10 4 4 4-4',
 jet:'M12 2q-6 5-4 14h8Q18 7 12 2zM8 10l-5 6v3l5-3m8-6 5 6v3l-5-3M11 19l1 3 1-3M12 9v1',
 down:'M4 7l8 8 8-8M4 20h16',
 reload:'M20 7a9 9 0 1 0 1 9M20 2v6h-6',
 swap:'M3 7h18l-5-5M21 17H3l5 5',
 discard:'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
 pickup:'M12 16V3M6 9l6-6 6 6M3 16v5h18v-5',
 grenade:'M7 7h10l2 10-4 5H9l-4-5zM9 7V2h6l5 5M7 12h10M7 17h10M12 8v13',
 bomb:'M19 14a8 8 0 1 1-8-8h3l2-3 4 3-2 4zM19 4l3-3M7 13l2-2',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M9 2h6m-3 0v3M12 9v5l3 1',
 mine:'M2 15h20v4H2zM5 15q1-6 7-6t7 6M12 2v3M3 5l3 3m15-3-3 3'
};
function icon(el,k){
 const fill=['bolt','heart','pause','tiles','rifle'].includes(k)?'currentColor':'none';
 el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
}
all('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
let soloPick=read('soloArena24','');if(!maps.some(m=>m.name===soloPick))soloPick='';
let useTeamField=read('drill','solo')==='tdm';let gunPage=0,mapIndex=0,map=maps[0],slot='weapon',avatarCategory='person',page='',beforeEdit=null;
const fields=['person','weapon','secondary','color','suit','helmet','bag','face','hair','dye','skin'];
const catalog={person:avatars.people.map((n,i)=>n+' · '+avatars.powers[i]),weapon:weapons,secondary:weapons,color:['Mint','Amber','Cobalt','Rose','Lime','Ice','Crimson','Lilac','Fern','Copper','Ruby','Navy','Olive','Ivory','Ink','Violet','Fire','Teal','Clay','Gold'],suit:avatars.suits,helmet:avatars.helmets,bag:avatars.bags,face:avatars.faces,hair:avatars.hairs,skin:avatars.skins,dye:avatars.dyes};
for(const k of fields)catalog[k].forEach((v,i)=>$(k).add(new Option(v.name||v,i)));
const lookFields=['helmet','hair','dye','skin','face','suit','color','bag'];
const looks=[
 ['Hawk',0,0,0,1,2,0,12,0],['Raven',0,3,0,2,0,9,10,3],['Beacon',9,1,1,7,0,1,1,1],
 ['Lynx',4,3,0,4,0,13,12,7],['Axel',5,10,5,1,3,4,11,1],['Ace',4,1,0,0,3,8,10,5],
 ['Surge',4,2,0,7,0,4,16,1],['Flint',4,7,2,0,0,8,5,8],['Volt',4,2,3,7,0,5,19,11],
 ['Atlas',10,4,5,3,4,1,19,3],['Scout',2,5,4,0,0,10,16,7],['Thorn',7,5,4,1,7,10,10,9],
 ['Venom',7,5,3,5,0,12,3,10],['Polar',12,1,4,2,0,2,5,8],['Lagoon',8,10,7,7,0,11,0,2],
 ['Ember',8,11,0,3,0,11,19,4],['Sunny',4,6,3,2,0,2,11,2],['Bloom',4,6,4,1,0,8,3,0],
 ['Viper',4,6,7,2,0,9,12,9],['Iris',4,6,6,2,0,12,3,3],['Blaze',6,11,1,1,0,12,19,11],
 ['Bolt',6,10,0,2,0,5,16,5],['Redline',6,1,0,4,0,12,10,10],['Ghost',11,11,0,0,0,10,10,8],
 ['Wraith',11,9,5,1,0,9,15,9],['Reaper',11,4,5,2,8,1,10,4]
].map(([name,...parts])=>({name,...Object.fromEntries(lookFields.map((k,i)=>[k,parts[i]]))}));
// Twelve base actors, each with five configurations.
lookFields.push('person');
const kits=['Patrol','Recon','Night','Rescue','Viper'];
const helmets=[4,0,9,5,1,3,13,2,12,10,8,11];
for(let i=0;i<60;i++){
 const j=i%12,person=(j>>1)+(j%2)*6,unit=Math.floor(i/12);
 const look=looks[i]||{name:kits[unit]+' '+avatars.people[person],bag:(i*5+unit)%12,color:(7*i)%20,skin:0,suit:(3*i+unit)%14,dye:0,face:i%8};
 Object.assign(look,{person,helmet:helmets[(unit*3+j)%12],hair:11,skin:[1,5,7,2,3,0,2,4,1,8,7,0][person]});
 looks[i]=look
}
catalog.look=looks.map(v=>v.name);
function avProfile(){return Object.fromEntries(fields.map(k=>[k,Number($(k).value)]))}
function applyProfile(v){
 for(const k of fields)$(k).value=catalog[k][v[k]]!=null?v[k]:k==='weapon'?1:k==='secondary'?4:0;
 if(!SkyfallConfig.activeIds.has(+$('weapon').value))$('weapon').value=97;
 if(!SkyfallConfig.activeIds.has(+$('secondary').value)||baseGun(+$('weapon').value)===baseGun(+$('secondary').value))$('secondary').value=baseGun(+$('weapon').value)===2?97:2;
 $('name').value=(v.name||'Pilot').slice(0,18);
 updateLoadout();
}
function commit(){
 const name=$('name').value.trim()||'Pilot';$('name').value=name;
 save('profile',{...avProfile(),name});$('callsign').textContent=name;
}
let previewYaw=.48,rotation=null;
const model=$('avatarCanvas');
model.onpointerdown=e=>{model.setPointerCapture(e.pointerId);rotation={id:e.pointerId,x:stagePoint(e).x,a:previewYaw}};
model.onpointermove=e=>{if(rotation?.id===e.pointerId){previewYaw=rotation.a+(stagePoint(e).x-rotation.x)*.023;paintAvatar(model,avProfile())}};
model.onlostpointercapture=()=>rotation=null;
function paintAvatar(cv,a,head=false){
 const display={...a,yaw:a.showBack?2.78:cv===model?previewYaw:head?.2:.55,color:avatars.colors[a.color],weapon:a.weapon??1,aim:cv===$('hero')?.38:0,ground:true};
 const c=cv.getContext('2d'),s=head?Math.min(cv.width,cv.height)/29:Math.min(cv.height/68,cv.width/50);
 c.clearRect(0,0,cv.width,cv.height);c.save();
 c.translate(cv.width*.5,cv.height*.5+(head?20:6)*s);c.scale(s,s);
 if(!head)oval(c,0,24,15,1.1,'#020d1777');
 rangerArt(c,display,0,head);c.restore()
}
function drawWeapon(cv,n){
 const c=cv.getContext('2d'),w=weapons[n];c.clearRect(0,0,cv.width,cv.height);if(!w)return;
 const [a,b]=gunBounds[n],sc=Math.min((cv.width-10)/(b-a),cv.height/33);
 c.save();c.translate(cv.width*.5,cv.height*.5);c.scale(sc,sc);
 c.shadowBlur=3;c.shadowColor='#aae7ed88';drawGun(c,w,-(a+b)*.5,0);c.restore();
}
function updateLoadout(){
 let a=avProfile();
 paintAvatar($('portrait'),a,true);paintAvatar($('avatarCanvas'),a);$('callsign').textContent=$('name').value;
 paintCareer();refreshGoal();
 if(page==='kit')renderAvatarChoices();
 if(page==='guns')renderGuns();
}
function choiceScroll(){
 const list=$('avatarChoices'),last=Math.max(0,list.scrollHeight-list.clientHeight);
 $('prevChoices').disabled=list.scrollTop<2;
 $('nextChoices').disabled=list.scrollTop>=last-2;
 $('choicePage').textContent=catalog[avatarCategory].length+' options'
}
$('avatarChoices').onscroll=choiceScroll;
for(const [id,d] of [['prevChoices',-1],['nextChoices',1]])$(id).onclick=()=>{
 const list=$('avatarChoices');list.scrollBy({top:d*Math.max(55,list.clientHeight*.82),behavior:'smooth'})
};
const previews=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting&&e.target.isConnected&&e.target.render){
  e.target.render();e.target.render=null;previews.unobserve(e.target)
 }
},{root:$('avatarChoices'),rootMargin:'20px'});
// Each operator has a distinct starting portrait. All styling remains editable.
function identity(i){
 const j=i%12;
 return {person:i,...(i>=24?{suit:(i*3)%14,color:(i*7)%20}:{}),helmet:i>=24?[7,12,11,10,9,8][j%6]:4,hair:11,skin:[1,5,7,2,3,0,2,4,1,8,7,0][j],
         dye:[1,2,0,10,0,3,0,5,2,0,7,4][j],face:[2,3,8,0,1,5,2,4,3,1,9,5][j]}
}
function renderAvatarChoices(){
 previews?.disconnect();
 const key=avatarCategory,a=avProfile();
 all('[data-category]').forEach(b=>b.classList.toggle('active',key===b.dataset.category));
 $('avatarChoices').replaceChildren(...catalog[key].map((v,i)=>{
  const b=document.createElement('button');b.classList.toggle('active',key==='look'?lookFields.every(k=>a[k]===looks[i][k]):i===a[key]);
  const swatches={color:avatars.colors,skin:avatars.skins,dye:avatars.dyes}[key];
  if(swatches){const d=document.createElement('div');d.className='swatch';d.style.background=swatches[i];b.append(d)}
  else{let cv=canvasOf(150,132);
   const preview=key==='look'?{...a,...looks[i]}:{...a,[key]:i};
   if(key==='hair'||key==='face'||key==='person')preview.helmet=4;if(key==='person')Object.assign(preview,identity(i));
   if(key==='bag')preview.showBack=true;
   const render=()=>paintAvatar(cv,preview,['person','helmet','hair','face'].includes(key));
   if(typeof IntersectionObserver==='undefined')render();
   else{cv.render=render;previews.observe(cv)}
   b.append(cv)}
  b.append(v.startsWith('#')?(key==='skin'?'Tone ':'Dye ')+(i+1):v);
  b.onclick=()=>{
   if(key==='look'){for(const k of lookFields)$(k).value=looks[i][k]}else $(key).value=i;
   for(const card of $('avatarChoices').children)card.classList.toggle('active',card===b);
   if(key==='person')for(const [attr,value] of Object.entries(identity(i)))$(attr).value=value;
   if(key==='hair'||key==='dye'||key==='face'&&[6,8,11,12].includes(+$('helmet').value))$('helmet').value=4;
   previewYaw=key==='bag'?2.78:.35;
   paintAvatar(model,avProfile());paintAvatar($('portrait'),avProfile(),true)
  };return b
 }));
 $('avatarChoices').scrollTop=0;requestAnimationFrame(choiceScroll);
}
const familiesUI=SkyfallConfig.arsenal;
const familyOf=id=>Math.max(0,familiesUI.findIndex(f=>f.ids.includes(id)));
const defaultSets=[null,{weapon:97,secondary:2},{weapon:3,secondary:5},{weapon:4,secondary:7}];
let activePreset=clip(+read('evoSet',1)||1,1,3);
function loadPair(i){
 const pair=read('preset'+i,defaultSets[i]);
 return SkyfallConfig.activeIds.has(pair?.weapon)&&SkyfallConfig.activeIds.has(pair?.secondary)&&baseGun(pair.weapon)!==baseGun(pair.secondary)?pair:defaultSets[i]
}
const baseGun=SkyfallConfig.baseOf;
const shortGun=id=>weapons[baseGun(id)]?.name||'Empty';
function renderGuns(){
 const a=avProfile(),other=slot==='weapon'?'secondary':'weapon';
 const {base,group,ids}=familiesUI[gunPage];
 for(let i=1;i<=3;i++){
  const pair=loadPair(i),button=$('preset'+i);
  button.classList.toggle('active',i===activePreset);
  button.textContent='Set '+i;
  button.title=shortGun(pair.weapon)+' / '+shortGun(pair.secondary)
 }
 for(const b of all('[data-slot]')){
  b.classList.toggle('active',b.dataset.slot===slot);
  b.firstElementChild.textContent=shortGun(a[b.dataset.slot])
 }
 const button=(text,active,action)=>{
  const b=document.createElement('button');b.textContent=text;b.classList.toggle('active',active);
  b.setAttribute('aria-pressed',String(active));b.onclick=action;return b
 };
 $('classes42').replaceChildren(...Object.keys(SkyfallConfig.classes).map(name=>
  button(name,group===name,()=>{gunPage=familyOf(SkyfallConfig.classes[name][0]);renderGuns()})));
 $('shelf42').replaceChildren(...SkyfallConfig.classes[group].map(id=>{
  const b=button('',base===id,()=>{gunPage=familyOf(id);renderGuns()});
  const cv=canvasOf(300,92),label=document.createElement('span');
  drawWeapon(cv,id);label.textContent=shortGun(id);
  b.append(cv,label);
  const equipped=['weapon','secondary'].findIndex(k=>baseGun(a[k])===id);
  if(equipped>=0)b.dataset.held=String(equipped+1);
  return b
 }));
 const skin=$('skin42');
 skin.replaceChildren(...ids.map(id=>{
  const w=weapons[id];return new Option(w.evo?'EVO '+w.evo+' · '+w.variant:'Standard',id)
 }));
 const saved=read('finish42.'+base,base);
 skin.value=[a[slot],a[other],saved,base].find(id=>ids.includes(id));
 const fit=$('fit42');
 skin.onchange=()=>{
  const w=weapons[+skin.value];
  setText($('model42'),shortGun(base));setText($('edition42'),group+'   /   '+w.kind);
  drawWeapon($('detailGun'),w.id);
  $('gunstats').replaceChildren(...[[w.damage+(w.pellets>1?'×'+w.pellets:''),'DMG'],[w.mag,'MAG'],[w.reload.toFixed(2)+'s','RELOAD']].map(([v,k])=>{
   const el=document.createElement('span'),b=document.createElement('b');b.textContent=v;el.append(b,k);return el
  }));
  setText($('trait42'),w.powerName||'Standard finish');
  fit.disabled=a[slot]===w.id;
  setText(fit,fit.disabled?'Equipped':baseGun(a[other])===base?'Swap slots':slot==='weapon'?'Equip primary':'Equip secondary')
 };
 skin.onchange();
 fit.onclick=()=>{
  const id=+skin.value;if(!ids.includes(id))return;
  if(baseGun(a[other])===base)$(other).value=a[slot];
  $(slot).value=id;
  save('finish42.'+base,id);
  save('preset'+activePreset,{weapon:+$('weapon').value,secondary:+$('secondary').value});
  commit();renderGuns()
 }
}
for(let i=1;i<=3;i++)$('preset'+i).onclick=()=>{
 activePreset=i;save('evoSet',i);const a=loadPair(i);$('weapon').value=a.weapon;$('secondary').value=a.secondary;
 gunPage=familyOf(a[slot]);commit();renderGuns()
};

function selectMap(i){
 if(!maps[i])i=0;mapIndex=Number(i);map=useTeamField?maps[i].tdm:maps[i];$('choice').textContent=map.name;
 $('choose').setAttribute('aria-label','Change map, '+map.name);
 const cv=$('currentMap'),g=cv.getContext('2d');
 landscape(g,map,mapIndex,cv.width,cv.height);g.drawImage(makeTerrain(map,mapIndex,480),0,0,cv.width,cv.height);
 homeMeta()
}
let activeContinent='';
function fieldMode(team){
 useTeamField=!!team;selectMap(mapIndex)
}
function homeMeta(){
 if(window.wall44){window.wall44(mapIndex);return}
 const n=map.theme%8;
 $('backdrop').style.backgroundImage='url(geo'+(1+(map.theme>>3))+'.png)';
 $('backdrop').style.backgroundPosition=(n%2*100)+'% '+((n>>1)*100/3)+'%';
 $('homeLocation').textContent=map.region+'   /   '+map.country;
 $('locationName').textContent=map.name;
}
function fieldsPage(){
 const nav=$('regions'),grid=$('worldGrid');
 $('pageTitle').textContent='World Tour   /   '+(useTeamField?'Team':'Large');
 $('switchField').textContent=useTeamField?'View standard':'View TDM';
 $('switchField').hidden=backToDrill||returnToRoom;
 $('switchField').onclick=()=>{useTeamField=!useTeamField;fieldsPage()};
 if(!activeContinent)activeContinent=map.region;
 nav.replaceChildren();grid.replaceChildren();
 for(const key of new Set(maps.map(m=>m.region))){
  const b=document.createElement('button');b.textContent=key;
  b.classList.toggle('selected',activeContinent===key);b.onclick=()=>{activeContinent=key;fieldsPage()};nav.append(b)
 }
 maps.forEach((entry,i)=>{const m=useTeamField?entry.tdm:entry;
  if(m.region!==activeContinent)return;
  const b=document.createElement('button'),c=canvasOf(600,300);
  const g=c.getContext('2d');landscape(g,m,i,600,300);rect(g,0,0,600,300,'#20304438');g.drawImage(buildScene(m,600),0,0);b.append(c);
  b.classList.toggle('chosen',mapIndex===i&&!!(returnToRoom||soloPick));
  for(const [tag,value] of [['small',m.country+(career.fields.includes(i)?'   ✓':'')],['strong',m.name],['span',terrainTips[m.challenge]]]){
   const el=document.createElement(tag);el.textContent=value;b.append(el)
  }
  b.onclick=()=>{if(!returnToRoom){soloPick=entry.name;save('soloArena24',soloPick);save('field11',soloPick)}
  if(!backToDrill&&!returnToRoom){save('drill',drill)}selectMap(i);closePage(true)};grid.append(b)
 })
}

function openPage(k){
 if(page==='kit'&&k==='guns')commit();
 $('tabs44').hidden=!['kit','guns'].includes(k);
 for(const b of all('#tabs44 button'))b.classList.toggle('active',b.dataset.page===k);
 if(k==="guns")gunPage=familyOf(avProfile()[slot]);page=k;beforeEdit={...avProfile(),name:$('name').value};
 $('home').hidden=true;$('overlay').hidden=false;
 $('pageTitle').textContent={policy:'Privacy & support',career:'Service record',roomOptions:'Room rules',fields:'Choose map',kit:'Inventory',settings:'Settings',guns:'Inventory',online:'Local network',waiting:'Match room',training:'Practice'}[k];
 all('#overlay section').forEach(s=>s.hidden=s.id!==k);
 $('switchField').hidden=k!=='fields';if(k==='career')refreshGoal();if(k==='fields'){activeContinent=map.region;$('pageTitle').textContent='Choose arena   /   '+(useTeamField?'TDM   ·   3840 × 1920':'Standard   ·   2880 × 1440');fieldsPage()}else updateLoadout();
}
function closePage(done=false){
 if(window.matchSettings44){
  window.matchSettings44=false;stage.classList.remove('inMatch44','network44');
  page='';$('overlay').hidden=true;$('home').hidden=false;$('lobby').hidden=true;$('hud').hidden=false;
  $('quickReload').checked=read('autoReload',true);$('quickPickup').checked=$('pickupMode').value==='auto';$('quickAssist').checked=$('assist').checked;
  lastFpsFrame=0;return
 }
 if(page==='fields')useTeamField=!!map.big;if(page==='waiting'){depart();return}
 if(page==='roomOptions'&&editingRoom){
  editingRoom=false;page='';$('overlay').hidden=true;$('home').hidden=false;
  if(room)scheduleSync(room,0);
  if(room)openPage('waiting');
  return
 }
 if(page==='online'){cancelForm();if(soloPick){useTeamField=drill==='tdm';selectMap(maps.findIndex(v=>v.name===soloPick))}}
 const lastEditor=page,edited=page==='guns'||page==='kit';page='';$('overlay').hidden=true;$('home').hidden=false;
 refreshGoal();if(edited){if(done||beforeEdit&&lastEditor==='guns')commit();else applyProfile(beforeEdit)}
 if(backToDrill){backToDrill=false;if(soloPick||done)showDrill();return}
 if(returnToRoom){
  returnToRoom=false;
  if(returnToOptions){returnToOptions=false;openPage('roomOptions');thumbnail('roomMapPreview');setText($('roomMapName'),map.name)}
  else showOnline()
 }
}
all('[data-page]').forEach(b=>b.onclick=()=>openPage(b.dataset.page));
all('[data-category]').forEach(b=>b.onclick=()=>{avatarCategory=b.dataset.category;previewYaw=avatarCategory==='bag'?2.78:.35;paintAvatar(model,avProfile());renderAvatarChoices()});
all('[data-slot]').forEach(b=>b.onclick=()=>{slot=b.dataset.slot;gunPage=familyOf(avProfile()[slot]);renderGuns()});
all('.done').forEach(b=>b.onclick=()=>closePage(true));
$('close').onclick=()=>closePage();
$('name').onkeydown=e=>{if(e.key==='Enter')closePage(true)};
function soundIcon(){icon($('mute'),$('sfx').checked?'audio':'silence');$('mute').setAttribute('aria-pressed',String($('sfx').checked))}
for(const key of ['drillTarget','lanTarget']){
 const select=$(key);
 for(const n of [0,40,80,120,160,200,240,280,320])select.add(new Option(n?String(n):'Time only',n));
 select.value=String(read(key,0));select.onchange=()=>save(key,+select.value)
}
$('practiceBombs').checked=read('practiceBombs',true);
$('practiceBombs').onchange=()=>save('practiceBombs',$('practiceBombs').checked);
function matchPrefs(){return {target:+$('drillTarget').value,bombs:$('practiceBombs').checked,skill:worldPrefs.skill,bots:worldPrefs.bots,ammo:worldPrefs.infinite,fly:worldPrefs.flight,playerHP:+$('drillHP').value||250,minutes:+$('minutes').value,guns:+$('gunsMax').value,frags:+$('frags').value}}
function syncAutoReload(){
 const enabled=read('reloadMode',read('autoReload',true)?'auto':'manual')==='auto';$('autoReload').classList.toggle('active',enabled);
 $('autoReload').setAttribute('aria-pressed',String(enabled));$('autoReload').title='Auto reload '+(enabled?'on':'off');
 $('reloadMode').value=enabled?'auto':'manual'
}
function setAutoReload(enabled){save('autoReload',enabled);save('reloadMode',enabled?'auto':'manual');syncAutoReload()}
function toggleAutoReload(){setAutoReload(!read('autoReload',true))}
window.syncAutoReload=syncAutoReload;
syncAutoReload();
$('reloadMode').onchange=()=>setAutoReload($('reloadMode').value==='auto');
for(const [key,min,max,def] of [['minutes',1,60,5],['gunsMax',1,4,2],['frags',0,12,3]]){
 const el=$(key);
 for(let i=min;i<=max;i++)el.add(new Option(String(i),String(i)));
 el.value=read(key,def);el.onchange=()=>save(key,+el.value)
}
for(const k of ['sfx','voice','shake','assist','zoom','feel','meter','fps']){
 const el=$(k),prop=(k==='zoom'||k==='feel'||k==='fps')?'value':'checked';el[prop]=read(k,k==='shake'?false:el[prop]);
 el.onchange=()=>{save(k,el[prop]);soundIcon();if(!$('voice').checked||!$('sfx').checked)quiet()}
}
const pickupMode=$('pickupMode');
pickupMode.value=read('pickupMode',read('autoLoot',false)?'auto':'manual');
pickupMode.onchange=()=>{save('pickupMode',pickupMode.value);save('autoLoot',pickupMode.value==='auto')};
$('mute').onclick=()=>{$('sfx').checked=!$('sfx').checked;$('sfx').onchange();ensureAudio();sound('hit')};
applyProfile(read('profile',{name:pilotAlias,weapon:97,secondary:2,person:6,hair:11,helmet:4,skin:0,face:2,color:16,suit:0}));selectMap(maps.findIndex(m=>m.name===(soloPick||read('field11','Monastery Run'))));soundIcon();

function updateOrientation(){stage.classList.toggle('rotated',innerHeight>innerWidth)}
function stagePoint(e){const r=stage.getBoundingClientRect();return stage.classList.contains('rotated')?{x:e.clientY-r.top,y:r.right-e.clientX}:{x:e.clientX-r.left,y:e.clientY-r.top}}
async function enterFullscreen(){try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch{}}
$('fullscreen').onclick=async()=>{if(document.fullscreenElement){try{await document.exitFullscreen()}catch{}}else await enterFullscreen()};
let gameSession=null,state=null,paused=false,shown=new Map(),camera={x:0,y:0},view={scale:1,x:0,y:0},
 keys={},touch={},mouseUsed=false,mouseX=0,mouseY=0,mouseFire=false,firePulse=false,aim=0,gearQueue=[],gearSeq=0,
 lastFrame=0,lastFpsFrame=0,prevKills=0,deadBefore=false,hudClock=0,toastTimer,roundTimer,noticeTimer,scoreSig='',feedSig='',reloadPulse=false,killToastTimer;
function toast(txt){$('gearStatus').textContent=txt;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('gearStatus').textContent='',1150)}
function clearInput(){
 keys={};touch={};mouseUsed=mouseFire=firePulse=reloadPulse=false;gearQueue=[];
 all('.thumb').forEach(t=>t.style.transform='');stickReset.forEach(fn=>fn())
}
function start(remote=null){
 fieldMode((remote?.state?.mode||drill)==='tdm');
 if(gameSession)return;
 if(matchMedia('(pointer:coarse)').matches)enterFullscreen();
 ensureAudio();clearInput();commit();startHUD();
 gearSeq=0;prevKills=0;cameraKick=0;hitMarker=0;hudClock=0;camScale=0;aim=0;scoreSig=feedSig='';clearTimeout(noticeTimer);clearTimeout(killToastTimer);lastFpsFrame=0;
 attackerCue=null;heatHits.clear();seenEffects.clear();falls.length=0;clearTimeout(fragTimer);$('fragPopup').hidden=true;$('hitflash').style.opacity='0';particles.length=0;damageNumbers.length=0;flashMap.clear();toast('');
 const v=remote||SkyfallLocal.api('/api/join',{mode:'practice',rules:practice44(),uniforms,rule:['teams','zombies'].includes(drill)?drill:'solo',format:$('botSize').value,name:$('name').value,mapIndex,profile:avProfile()});
 presetMatch=null;gameSession=remote?{online:true}:{room:v.room,token:v.token};state=v.state;
 $('extend').hidden=!!remote&&!v.host&&!v.leader;
 
 const riftBox=$('pauseTitle').parentElement.querySelector('.riftRate36');
 if(riftBox)riftBox.style.display=remote?'flex':'none';
 $('pauseTitle').textContent=remote?'Match in progress':'Paused';
 $('pause').setAttribute('aria-label',remote?'Match menu':'Pause');
 $('netStatus').hidden=true;paused=false;deadBefore=false;shown.clear();$('lobby').hidden=true;$('hud').hidden=false;
 $('paused').hidden=true;$('mapLabel').textContent=map.name+' · '+(remote?(room.host?'Host':LocalMatch.path()):map.difficulty);
 $('roundBanner').replaceChildren(map.name);let sub=document.createElement('small');sub.textContent=remote?ruleText(v):drills[drill];$('roundBanner').append(sub);$('roundBanner').hidden=false;
 clearTimeout(roundTimer);roundTimer=setTimeout(()=>$('roundBanner').hidden=true,1100);$('roundBanner').hidden=true;
 Object.assign(timings,{since:performance.now(),frames:0,fps:0,peak:0,slow:0,samples:0,duration:0});$('perf').hidden=!$('meter').checked;setText($('perf'),'');getArt(map);resize();layoutAll();let p=state.players[0];camera={x:p.x,y:p.y-20};aim=p.aim;updateHUD();lastFrame=performance.now();
}
$('minute').onclick=()=>{pause(false);queueGear('extend1')};
$('five').onclick=()=>{pause(false);queueGear('extend5')};
$('extendKills').onclick=()=>{pause(false);queueGear('extendKills')};
$('settings44').onclick=()=>{
 if(!gameSession||!paused)return;
 window.matchSettings44=true;stage.classList.add('inMatch44');stage.classList.toggle('network44',!!gameSession.online);
 $('hud').hidden=true;$('lobby').hidden=false;openPage('settings');
 $('pageTitle').textContent=gameSession.online?'Settings · Match live':'Settings · Paused';
 document.querySelector('[data-pane=video42]').click()
};
function pause(v){
 if(window.matchSettings44)return;
 toggleRanks(false);
 if(!gameSession)return;
 if(v){
 const cap=state.rules.target||0;
 $('extendKills').hidden=state.mode!=='tdm'||!cap||!!state.winner;
 $('extendKills').textContent=cap===320?'Time only':'+40 → '+(cap+40);
 diagnostics();$('quickReload').checked=read('autoReload',true);$('quickPickup').checked=$('pickupMode').value==='auto';$('quickAssist').checked=$('assist').checked}else{
 timings.since=0;timings.frames=0;
 if(gameSession?.online&&room?.diag)room.diag.prevFrame=null
 }paused=v;$('gunRack').hidden=true;toggleGear(false);$('radar').classList.remove('big');clearInput();$('paused').hidden=!paused;$('reviveCount').hidden=true;$('netStatus').hidden=v;lastFrame=performance.now()
}
function leave(){
 toggleRanks(false);
 trackCareer(state);flushCareer();refreshGoal();quiet();
 if(gameSession?.online){depart();return}
 if(gameSession)SkyfallLocal.api('/api/leave',gameSession);
 gameSession=state=null;paused=false;clearInput();$('hud').hidden=true;$('lobby').hidden=false;
 updateLoadout()
}
$('quickReload').onchange=()=>setAutoReload($('quickReload').checked);$('quickPickup').onchange=()=>{$('pickupMode').value=$('quickPickup').checked?'auto':'manual';$('pickupMode').onchange()};$('quickAssist').onchange=()=>{$('assist').checked=$('quickAssist').checked;$('assist').dispatchEvent(new Event('change'))};$('pause').onclick=()=>pause(true);$('resume').onclick=()=>pause(false);$('leave').onclick=leave;




window.addEventListener('keydown',e=>{
 if(window.matchSettings44){if(e.code==='Escape')closePage();return}
 if(editing){if(e.code==='Escape')finishEdit(false);return}
 if(e.code==='Escape'&&showRanks){toggleRanks(false);return}
 if(e.code==='Escape'&&!e.repeat&&gameSession&&!$('gear').hidden){toggleGear(false);return}
 if(e.code==='Escape'&&!e.repeat&&gameSession&&$('radar').classList.contains('big')){cycleMap();return}
 if(e.code==='Escape'&&!e.repeat){if(gameSession)pause(!paused);else if(page)closePage();return}
 if(!gameSession||paused||/^(INPUT|SELECT)$/.test(e.target.tagName))return;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 keys[e.code]=true;
 if(e.repeat)return;
 if(e.code==='KeyZ')cycleScope();if(e.code==='Tab'){e.preventDefault();cycleMap()}
 if(e.code==='KeyR')reloadPulse=true;
 const act={KeyQ:'switch',Digit1:'slot0',Digit2:'slot1',Digit3:'slot2',Digit4:'slot3',KeyX:'dropGun',KeyE:'pickup',KeyG:'use:grenade',KeyB:'use:bomb',KeyT:'use:timed',KeyM:'use:mine'}[e.code];if(act)queueGear(act)
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',()=>{clearInput();urgentInput()});
for(const ev of ['pagehide','orientationchange'])window.addEventListener(ev,()=>{clearInput();urgentInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gameSession){pause(true);urgentInput()}});
stage.addEventListener('wheel',e=>{if(!gameSession||paused||editing)return;e.preventDefault();if(Math.abs(e.deltaY)>1&&performance.now()-lastWheel>220){queueGear('switch');lastWheel=performance.now()}},{passive:false});
let lastWheel=-999;
function queueGear(command){if(gameSession&&!paused&&!editing&&gearQueue.length<7){const cmd={command,commandId:++gearSeq};
 if(gameSession.online&&command.startsWith('use:')){
   cmd.aim=takeInput().aim;RiftMotion.launch(room,shown.get('you'),cmd,cmd.aim,performance.now())
 }
 gearQueue.push(cmd);urgentInput()}}
all('[data-command]').forEach(b=>b.onclick=()=>queueGear(b.dataset.command));
let lastThrowPointer=-Infinity;
$('throw').addEventListener('pointerdown',e=>{if(editing||paused||!gameSession||$('throw').disabled)return;e.preventDefault();e.stopPropagation();lastThrowPointer=performance.now();ensureAudio();queueGear($('throw').dataset.command)});
$('throw').onclick=e=>{if(performance.now()-lastThrowPointer>500&&e.detail===0&&e.pointerType!=='touch'&&e.pointerType!=='mouse'&&e.pointerType!=='pen')queueGear($('throw').dataset.command)};
let selectedEquipment='grenade';
const equipmentNames={spark:'Spark',nova:'Nova',echo:'Echo',grenade:'Grenade',bomb:'Bomb',timed:'Timer',smoke:'Smoke',cluster:'Cluster',mine:'Mine'};
const equipmentIcons={spark:'grenade',nova:'grenade',echo:'grenade',grenade:'grenade',bomb:'bomb',timed:'timer',smoke:'skull',cluster:'bomb',mine:'mine'};
function selectEquipment(kind){
 if(!equipmentNames[kind])return;
 selectedEquipment=kind;$('throw').dataset.command='use:'+kind;$('throw').dataset.kind=kind;
 $('throw').setAttribute('aria-label','Throw '+equipmentNames[kind]);
 setText($('throwName'),equipmentNames[kind]);
 icon($('throw').querySelector('i'),equipmentIcons[kind]);
 for(const b of all('#gear [data-kind]'))b.classList.toggle('active',b.dataset.kind===kind)
}
function drawThrowPreview(p,angle){
 if(p.dead||!['grenade','bomb','smoke','cluster','spark','nova','echo'].includes(selectedEquipment))return;
 const speed=(config.equipment[selectedEquipment].speed||790)*.62,step=.033,steps=Math.ceil((config.equipment[selectedEquipment]?.timer||.8)/step);
 let x=p.x,y=p.y-12;
 let vx=Math.cos(angle)*speed+p.vx*.25,vy=Math.sin(angle)*speed-150+p.vy*.2;
 const points=[];
 for(let i=0;i<steps;i++){
  const nx=x+vx*step,ny=y+vy*step;
  if(ny>map.height||map.platforms.some(([l,t,w,h])=>nx>=l&&nx<=l+w&&ny>=t&&ny<=t+h))break;
  x=nx;y=ny;vy+=500*step;points.push([x,y])
 }
 if(!points.length)return;
 ctx.save();ctx.fillStyle='#ffd27a';ctx.globalAlpha=.72;
 for(let i=0;i<points.length-1;i+=2){ctx.beginPath();ctx.arc(points[i][0],points[i][1],2.2,0,Math.PI*2);ctx.fill()}
 const [tx,ty]=points[points.length-1];
 ctx.globalAlpha=.95;ctx.strokeStyle='#fff0c2';ctx.lineWidth=2;
 ctx.beginPath();ctx.arc(tx,ty,6,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore()
}
for(const b of all('#gear [data-kind]'))b.addEventListener('click',()=>{selectEquipment(b.dataset.kind);toggleGear(false)});
const stickReset=[];

function heldButton(id,key){let el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();ensureAudio();el.setPointerCapture(e.pointerId);touch[key]=true;if(key==='reload'){reloadPulse=true;urgentInput()}});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,()=>touch[key]=false)}
heldButton('reload','reload');
// V41.1. Stick travel maps to an intent shared by prediction, LAN and the server.
// The profile changes control sensitivity without altering server speed limits.
const stickProfiles={
 precision:{dead:.13,edge:.98,top:.72,lift:.84,aimZone:.22,tau:.059,moveTau:.042,slop:.012},
 balanced:{dead:.13,edge:.90,top:.82,lift:.90,aimZone:.19,tau:.051,moveTau:.028,slop:.015},
 fast:{dead:.06,edge:.76,top:1,lift:1,aimZone:.13,tau:.018,moveTau:.017,slop:.004}
};
function stickAngle(v){return Math.atan2(Math.sin(v),Math.cos(v))}
function settleAim(dt){
 // Integrate once per rendered frame. Reading input for network packets must
 // never accelerate the sticks or change the aim between identical samples.
 if(touch.moveGoal!=null){
  touch.move+=(touch.moveGoal-touch.move)*(1-Math.exp(-dt/touch.moveTau));
  if(Math.abs(touch.moveGoal-touch.move)<.001)touch.move=touch.moveGoal
 }
 if(touch.aimTarget!=null&&!mouseUsed){
  const d=stickAngle(touch.aimTarget-aim);
  const response=touch.aimTau/(1+Math.min(4,Math.abs(d)*5));
  aim=stickAngle(aim+d*(1-Math.exp(-dt/response)));
  if(Math.abs(d)<.0005){aim=touch.aimTarget;touch.aimTarget=null}
 }
 if(!touch.fire||!$('assist').checked||!state){
  touch.pull=0;touch.lock=null;return
 }
 const p=shown.get('you')||state.players.find(q=>q.id==='you');
 const cone=worldPrefs.assistCone;
 let best=Infinity,offset=0,lock=null;
 if(p&&!p.dead&&cone>0)for(const enemy of state.players){
  if(enemy.id==='you'||enemy.dead||enemy.shield>0||(p.team>=0&&p.team===enemy.team))continue;
  const view=shown.get(enemy.id)||enemy;const dx=view.x-p.x,dy=view.y-p.y,dist=Math.hypot(dx,dy);
  if(dist>850||dist<12)continue;
  const diff=stickAngle(Math.atan2(dy,dx)-aim);
  if(Math.abs(diff)>=cone)continue;
  const cost=Math.abs(diff)-(touch.lock===enemy.id?cone*.24:0);
  if(cost<best){best=cost;offset=diff;lock=enemy.id}
 }
 touch.lock=lock;
 const pull=lock==null?0:offset*.42*(1-(offset/cone)**2);
 const old=touch.pull||0;
 touch.pull=old+(pull-old)*(1-Math.exp(-dt/.055))
}
function joystick(id,isAim){
 const el=$(id),thumb=el.querySelector('.thumb');
 let active=null,cx,cy,scale,radius,rotated,feel,lastX,lastY;
 stickReset.push(()=>{const old=active;active=null;if(old!==null&&el.hasPointerCapture(old))el.releasePointerCapture(old);thumb.style.transform='';el.classList.remove('shooting')});
 function move(e){
  let dx=(e.clientX-cx)/scale,dy=(e.clientY-cy)/scale;
  if(rotated)[dx,dy]=[dy,-dx];
  const dist=Math.hypot(dx,dy);
  if(dist>radius){dx*=radius/dist;dy*=radius/dist}
  const knob=isAim ? .6 : .78;thumb.style.transform='translate3d('+(dx*knob)+'px,'+(dy*knob)+'px,0)';
  if(isAim){
   // Hold direction in the centre. Require a wider deflection to start
   // tracking again so crossing the centre cannot generate a stray angle.
   if(dist>=radius*feel.aimZone){
    const target=Math.atan2(dy,dx);
    const d=stickAngle(target-aim);
    if(!touch.tracking||Math.abs(d)>.72){
     aim=target;touch.aimTarget=null;touch.pull=0;touch.lock=null
    }else{
     const prior=touch.aimTarget??aim;
     if(Math.abs(stickAngle(target-prior))>feel.slop){
      touch.aimTarget=target;touch.aimTau=feel.tau
     }
    }
    touch.tracking=true;mouseUsed=false
   }else if(dist<radius*feel.aimZone*.78){
    touch.tracking=false;touch.aimTarget=null;touch.pull=0;touch.lock=null
   }
   const edge=dist+1e-6>=radius;
   if(edge&&!touch.fire)firePulse=true;
   if(!edge)firePulse=false;
   touch.fire=edge;el.classList.toggle('shooting',edge)
  }else{
   const x=dx/radius,y=dy/radius;
   const u=clip((Math.abs(x)-feel.dead)/(feel.edge-feel.dead),0,1);
   const goal=Math.sign(x)*feel.top*u*(.66+.34*u);
   touch.moveTau=feel.moveTau;
   // Preserve instant stop and reversal. Smooth acceleration only.
   if(!goal||!touch.move||touch.move*goal<0)touch.move=.25*goal;
   touch.moveGoal=goal;
   touch.jet=y<-(touch.jet ? .22 : .34);
   touch.thrust=touch.jet?feel.lift*clip((-y-.22)/.67,.20,1):0;
   touch.drop=y>(touch.drop ? .33 : .56)&&y>Math.abs(x)*.9
  }
 }
 el.addEventListener('pointerdown',e=>{
  if(active!==null||paused||editing)return;
  e.stopPropagation();
  e.preventDefault();active=e.pointerId;lastX=e.clientX;lastY=e.clientY;try{el.setPointerCapture(active)}catch{}
  feel=stickProfiles[$('feel').value]||stickProfiles.balanced;
  if(globalThis.ArenaTune)feel=globalThis.ArenaTune.profile(feel,viewStep);
  const r=el.getBoundingClientRect();
  rotated=stage.classList.contains('rotated');
  cx=r.left+r.width/2;cy=r.top+r.height/2;
  scale=(rotated?r.height:r.width)/el.offsetWidth||1;radius=el.clientWidth*(isAim ? .50 : .34);
  move(e);
  if(isAim)mouseUsed=false
  urgentInput()
 });
 function track(e){
  if(e.pointerId!==active||lastX===e.clientX&&lastY===e.clientY)return;
  if(e.pointerType==='mouse'&&e.buttons===0){clearInput();urgentInput();return;}
  lastX=e.clientX;lastY=e.clientY;
  const previous=touch.fire,jet=touch.jet,sign=Math.sign(touch.move||0),prevAim=aim;
  move(e);
  if(previous!==touch.fire||isAim&&touch.fire&&Math.cos(prevAim-aim)<.91||!isAim&&(jet!==touch.jet||sign!==Math.sign(touch.move)))urgentInput()
 }
 el.addEventListener('pointermove',track);window.addEventListener('pointermove',e=>{if(e.target!==el&&!el.contains(e.target))track(e)});
 if('onpointerrawupdate' in window)el.addEventListener('pointerrawupdate',track);
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(ev,e=>{
  if(e.pointerId!==active)return;
  active=null;thumb.style.transform='';
  if(isAim){
   touch.pull=0;touch.lock=null;
   touch.aimTarget=null;touch.tracking=false;touch.fire=false;firePulse=false;el.classList.remove("shooting")
  }
  else{touch.move=0;touch.moveGoal=null;touch.jet=false;touch.thrust=0;touch.drop=false}
  urgentInput()
 },true)
}
joystick('movementStick',false);joystick('aimStick',true);
function takeInput(){
 const p=shown.get('you')||state?.players.find(q=>q.id==='you');
 if(mouseUsed&&p&&!touch.fire)aim=Math.atan2(mouseY-(p.y*view.scale+view.y),mouseX-(p.x*view.scale+view.x));
 let a=aim;
 const firing=!!(touch.fire||firePulse||mouseFire||keys.KeyF);
 if(touch.fire&&$('assist').checked)a=stickAngle(aim+(touch.pull||0));
 const flight=!!(keys.KeyW||keys.Space||keys.ArrowUp);
 return {autoLoot:$('pickupMode').value==='auto',autoReload:$('reloadMode').value==='auto',move:touch.move||Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),
  aim:a,jet:flight||!!touch.jet,thrust:flight?1:(touch.thrust||0),
  drop:!!(keys.KeyS||keys.ArrowDown||touch.drop),fire:firing,reload:!!(keys.KeyR||touch.reload||reloadPulse)}
}
let screenW,screenH,vignette,drawBudget=360000,slowFrames=0,fastFrames=0;
// Maintain full-rate input and simulation. Reduce only the backing texture if frames slip.

function pace(dt){
 if(dt<=0||dt>.08)return;
 if(worldPrefs.quality!=='auto')return;
 const budget=1/(gameSession?.online?(window.RiftRate.rate()||60):$('fps').value==='auto'?(window.RiftRate?.automatic()||60):Math.min(Number($('fps').value)||60,60));
 if(dt>Math.max(.012,1.35*budget)){slowFrames++;fastFrames=0}else{slowFrames=Math.max(0,slowFrames-.4);fastFrames++}
 if(slowFrames>=9&&drawBudget>225000){
  slowFrames=fastFrames=0;drawBudget=Math.max(225000,Math.round(drawBudget*.78));resize()
 }else if(fastFrames>900&&drawBudget<480000&&!touch.fire&&!mouseFire&&!keys.KeyF){
  fastFrames=0;drawBudget=Math.min(480000,drawBudget+40000);resize()
 }
}
function resize(){
 updateOrientation();screenW=stage.clientWidth;screenH=stage.clientHeight;
 const d=Math.min(devicePixelRatio||1,1.5,Math.sqrt(drawBudget/Math.max(1,screenW*screenH)));
 const width=Math.round(screenW*d),height=Math.round(screenH*d);
 if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
 ctx.setTransform(d,0,0,d,0,0);
 vignette=ctx.createRadialGradient(screenW/2,screenH/2,Math.min(screenW,screenH)*.25,screenW/2,screenH/2,Math.hypot(screenW,screenH)*.6);
 vignette.addColorStop(0,'#07121c00');vignette.addColorStop(1,'#23362218')
}addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize);resize();

function setText(el,txt){txt=String(txt);if(el.textContent!==txt)el.textContent=txt}
let presetUntil=0,presetDeath=-1,presetMatch=null;
function matchPreset(p){const panel=$('matchPreset');if(!state.practice||gameSession?.online||state.winner||paused){panel.hidden=true;return}if(presetMatch!==state.matchId||p.deaths!==presetDeath){presetMatch=state.matchId;presetDeath=p.deaths;presetUntil=performance.now()+3000;panel.replaceChildren();const h=document.createElement('strong');h.textContent='';panel.append(h);for(let i=1;i<=3;i++){const a=loadPair(i);const b=document.createElement('button');b.textContent='Set '+i;b.title=b.textContent;b.onclick=e=>{e.stopPropagation();queueGear('preset'+a.weapon+':'+a.secondary);presetUntil=0;panel.hidden=true};panel.append(b)}}panel.hidden=showRanks||state.rules.allGuns||performance.now()>=presetUntil||!!p.deaths&&!p.dead;}
let showRanks=false,scoreRound='',finalSeen='',tableKey='';
function toggleRanks(show){
 showRanks=show;$('standings').hidden=!show;$('scoreboard').setAttribute('aria-expanded',String(show));
 if(show){$('radar').classList.remove('big');toggleGear(false);$('gunRack').hidden=true;tableKey='';$('rows').scrollTop=0}
}
$('scoreboard').onclick=()=>{if(!editing&&!paused&&gameSession){toggleRanks(!showRanks);drawRanks()}};
$('hideRanks').onclick=()=>toggleRanks(false);
function drawRanks(){
 const p=state.players[0],teams=['teams','tdm','royal','teamSurvival'].includes(state.mode);
 const survival=['royal','teamSurvival'].includes(state.mode),duel=teams&&state.scores.length===2;
 const scores=survival?state.scores.map((_,i)=>state.players.filter(v=>v.team===i&&!v.dead).length):state.scores;
 const team=i=>SkyfallConfig.squads.letter(i);
 if(scoreRound!==state.matchId){toggleRanks(false);scoreRound=state.matchId;finalSeen=''}
 if(state.winner&&finalSeen!==state.matchId&&!paused){finalSeen=state.matchId;toggleRanks(true)}
 const order=(a,b)=>(state.mode==='survival'?Number(!!a.dead)-Number(!!b.dead)||b.hp-a.hp:0)||b.kills-a.kills||a.deaths-b.deaths;
 const sorted=state.players.slice().sort((a,b)=>order(a,b)||a.name.localeCompare(b.name));
 const place=1+sorted.filter(v=>v.kills>p.kills||v.kills===p.kills&&v.deaths<p.deaths).length;
 const left=$('leftScore'),right=$('rightScore');
 left.classList.toggle('mySide',teams&&p.team===0);right.classList.toggle('mySide',teams&&(duel?p.team===1:true));
 left.style.background=teams&&duel?(p.team===0?'#145bbc':'#a51e34'):'';
 right.style.background=teams&&duel?(p.team===1?'#145bbc':'#a51e34'):'';
 const z=state.mode==='zombies';
 setText(left,duel?'A  '+scores[0]:teams?'TOP '+Math.max(...scores):z?'W '+state.wave:state.mode==='survival'?sorted.filter(v=>!v.dead).length+' left':'#'+place);
 setText(right,duel?scores[1]+'  B':teams?team(p.team)+' '+scores[p.team]:p.kills+' / '+p.deaths);
 setText($('score'),state.mode==='tdm'?(state.rules.target?'TO '+state.rules.target:'TIMED'):survival?'ALIVE':teams?'TEAM':'K / D');
 if(!showRanks)return;
 setText($('scoreTitle'),state.winner?(state.winner==='Draw'?'Draw':teams?'Team '+state.winner+' wins':state.winner+' wins'):map.name);
 setText($('scoreCaption'),(teams?scores.map((n,i)=>team(i)+' '+n).join('   ·   ')+(survival?' alive':''):z?'Wave '+state.wave:drills[state.mode]?.split(' · ')[0]||'Standings')+(state.winner?(state.practice?'    /    Next in ':'    /    Lobby in ')+Math.ceil(state.restart||0)+'s':''));
 const summary=$('matchStats');
 summary.hidden=false;
 const xp=career.current?.id===state.matchId?Math.max(0,rankXP()-career.current.startXP):0;
 setText(summary,'BEST STREAK  '+(state.stats?.best||0)+'     •     HEADSHOTS  '+(state.stats?.headshots||0)+'     •     +'+xp+' XP');
 const key=sorted.map(v=>[v.id,v.team,v.kills,v.deaths,v.dead>0].join('/')).join('|');if(tableKey===key)return;
 tableKey=key;
 const rows=$('rows'),y=rows.scrollTop;rows.replaceChildren();
 sorted.forEach((v,i)=>{
  const row=document.createElement('div');row.className='resultRow'+(v.id==='you'?' mine':'');
  const number=1+sorted.filter(q=>order(q,v)<0).length;
  const side=pilotSide(v,p,state.mode);
  if(teams)row.style.borderLeft='4px solid '+sideStyles[side].edge;
  for(const text of [number,(teams?(side===0?'YOU ':side===1?'ALLY ':'ENEMY ')+team(v.team)+'  ·  ':'')+v.name+(v.id==='you'&&!teams?'  (you)':''),v.kills,v.deaths,(v.kills/Math.max(1,v.deaths)).toFixed(2)]){
   const cell=document.createElement('span');cell.textContent=text;row.append(cell)
  }
  rows.append(row)
 });rows.scrollTop=y
}


function updateHUD(){
 const p=state.players[0];matchPreset(p);if(state.practice)trackCareer(state);includeMechanical(p);
 for(const k of ['hp','fuel']){$(k).style.width=Math.min(100,k==='hp'?100*p.hp/(p.maxHp||100):p[k])+'%';setText($(k+'N'),k==='fuel'&&state.rules.fly?'∞':Math.round(p[k]))}
 let t=Math.ceil(state.time);setText($('clock'),Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
 if(p.dead)$('gunRack').hidden=true;const rev=$('reviveCount');rev.hidden=!(p.dead>0&&p.dead<500&&!state.winner&&!paused);if(!rev.hidden){
  setText(rev,'RESPAWN IN  '+Math.ceil(p.dead));
  rev.style.setProperty('--remaining',100*Math.min(1,p.dead/(state.mode==='tdm'?3:2))+'%')
 }
 $('dropGun').disabled=p.weapon<0||state.rules.allGuns;weaponStrip(p);
 for(const b of all('#gear [data-kind]')){const n=p.inventory[b.dataset.kind];setText(b.querySelector('b'),state.rules.bombs?(p.inventory.charged===b.dataset.kind?'∞+':'∞'):n);b.disabled=!n||!!p.dead}
 const selectedCount=p.inventory[selectedEquipment]||0;
 $('throw').disabled=!!p.dead||!state.rules.bombs&&!selectedCount;
 setText($('throw').querySelector('b'),state.rules.bombs?(p.inventory.charged===selectedEquipment?'∞+':'∞'):selectedCount);
 if(p.kills>prevKills){sound('kill',0,.65)}prevKills=p.kills;
 const rosterNow=state.players;






 const bar=$('netStatus');
 if(!gameSession.online||bar.classList.contains('teams'))bar.hidden=true;
 drawRanks();
 const z=state.zone,badge=$('ringClock'),status=$('powers'),warn=$('danger');
 badge.hidden=!z;
 if(z)setText(badge,(z.final?'LAST LIFE':'RING '+z.stage+'/3')+'  ·  '+Math.ceil(z.until)+'s');
 const buffs=[p.boost?'JET':null,p.rush>0?'RUN '+Math.ceil(p.rush):'',p.fury>0?'RPM '+Math.ceil(p.fury):'',p.shield>0?'ARM '+Math.ceil(p.shield):''].filter(Boolean);
 status.hidden=!buffs.length||!!p.dead;setText(status,buffs.join('  +  '));
 const out=z&&Math.hypot(p.x-map.width/2,p.y-map.height/2)>z.radius;
 warn.hidden=!!p.dead||(!out&&!p.falling);
 if(!warn.hidden)setText(warn,p.falling?(p.boost||p.infiniteFly?'HOLD UP TO BOOST':'NO BOOST')+'  ·  '+p.falling.toFixed(1)+' s':(p.x>map.width/2?'← ':'')+'RETURN TO RING'+(p.x<=map.width/2?' →':''));
 $('notice').hidden=true;
 const mm=$('minimap'),m=mm.getContext('2d');m.clearRect(0,0,mm.width,mm.height);m.save();m.scale(mm.width/map.width,mm.height/map.height);
 if(!map.radar){
  map.radar=canvasOf(mm.width,mm.height);const g=map.radar.getContext('2d');
  g.scale(mm.width/map.width,mm.height/map.height);for(const a of map.platforms)rect(g,a[0],a[1],a[2],a[3],'#bbd0dd')
 }
 m.drawImage(map.radar,0,0,map.width,map.height);
 if(state.zone){m.beginPath();m.arc(map.width/2,map.height/2,state.zone.radius,0,Math.PI*2);m.lineWidth=6;m.strokeStyle='#ff443d';m.stroke()}
 for(const [zx,zy,zw,zh,key] of map.zones)rect(m,zx,zy,zw,Math.max(zh,42),key==='surge'?'#ff9355':'#58ccd3');
 for(const gate of state.gates||[]){m.fillStyle=gate.open?'#6cf6ba':'#ff6d61';m.fillRect(gate.x,gate.y,gate.w,gate.h)}
 for(const b of state.bullets)if(b.kind==='cutter'){
  const s=map.width*.008;poly(m,[[b.x-s,b.y],[b.x,b.y-s],[b.x+s,b.y],[b.x,b.y+s]],'#ff8e1e','#fff',4)
 }
 for(const q of rosterNow)if(!q.dead&&q.id!=='you')radarBadge(m,q,p,state.mode,map.width*.017);
 if(!p.dead)radarBadge(m,p,p,state.mode,map.width*.022)
 m.restore();
}
let padHeard=false;
// Match zoom changes the viewport only. Leave hitboxes and game coordinates alone.
function scopeWidth(step){return ({2:630,4:930,6:1170,8:1420})[step]||930}
function viewScale(cw,ch,span,zoom,m){
 return Math.max(cw/m.width,ch/m.height,Math.min(cw/span,ch/(span*.515))*zoom)
}
function drawAnimated(q,now){drawPilot(q)}
function drawCutterWarnings(now){
 if(!worldPrefs.discGuide)return;
 const me=shown.get('you');if(!me||me.dead)return;
 ctx.save();
 for(const b of state.bullets){
  if(b.kind!=='cutter')continue;
  const radius=b.life<=.65?160:0;
  if(radius){
   // Freeze the warning on the predicted blast centre, not the moving disc.
   const end=ArenaPhysics.projectDisc(b,b.life,map.platforms);
   const near=(me.x-end.x)**2+(me.y-end.y)**2<radius*radius;
   ctx.save();ctx.translate(end.x,end.y);
   ctx.fillStyle=near?'#ff173128':'#ff951510';ctx.strokeStyle=near?'#ff4269':'#ffb63e';
   ctx.lineWidth=2.4;ctx.setLineDash([11,8]);ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.setLineDash([]);ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,20,-Math.PI/2,-Math.PI/2+Math.PI*2*b.life/.65);ctx.stroke();
   ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('!',0,6);ctx.restore()
  }
  const dx=me.x-b.x,dy=me.y-b.y,eta=(dx*b.vx+dy*b.vy)/(b.vx*b.vx+b.vy*b.vy);
  if(eta<0||eta>Math.min(.46,b.life)||Math.hypot(dx-b.vx*eta,dy-b.vy*eta)>67)continue;
  const at=ArenaPhysics.projectDisc(b,eta,map.platforms);
  if(Math.hypot(at.x-me.x,at.y-me.y)>76)continue;
  ctx.save();ctx.translate(me.x,me.y);ctx.rotate(Math.atan2(-dy,-dx));
  for(let j=0;j<2;j++){
   const x=48+j*10+4*Math.sin(now*.022);
   poly(ctx,[[x+9,-10],[x,0],[x+9,10],[x+14,10],[x+5,0],[x+14,-10]],'#ff5232','#57112a',1)
  }
  ctx.restore()
 }
 ctx.restore()
}
function frame(now){
 requestAnimationFrame(frame);
 const adaptive=gameSession&&!gameSession.online&&$('fps').value==='auto';
 if(window.RiftRate&&!window.RiftRate.frame(now,gameSession?.online,adaptive))return;
 if(!gameSession||paused||editing)return;
 if(!adaptive&&!gameSession.online){
 const fpsLimit=Number($('fps').value)||60,frameInterval=1000/fpsLimit;
 if(lastFpsFrame&&now<lastFpsFrame+frameInterval-1)return;
 // Advance by whole intervals so 90/120Hz screens still average the chosen rate.
 lastFpsFrame=!lastFpsFrame||now-lastFpsFrame>2*frameInterval?now:lastFpsFrame+frameInterval;
 }
 telemetry(now,now-lastFrame);let dt=clip((now-lastFrame)/1000,0,.085);lastFrame=now;
 pace(dt);settleAim(dt);
 const input=takeInput();let cmd;
 if(gameSession.online)state=onlineFrame(dt,now,input);
 else{
  cmd=gearQueue.shift();
  state=SkyfallLocal.api('/api/input',{...gameSession,...input,...cmd,elapsed:dt});
  if(state.stepped){firePulse=false;reloadPulse=false}
  if(cmd)toast(state.commandMessage);
 }
 if(state.players[0].dead&&!deadBefore){clearInput();urgentInput()}
 hudClock-=dt;if(hudClock<=0||cmd||deadBefore!==!!state.players[0].dead||lastWeapon!==state.players[0].weapon){updateHUD();hudClock=1/10}
 if(poses.size>40)for(const id of poses.keys())if(!state.players.some(q=>q.id===id))poses.delete(id);shown.clear();for(const p of state.players)shown.set(p.id,p);
 if(gameSession.online)previewTrigger(shown.get('you'),input,now);
 processFX();
 const me=shown.get('you'),launched=!!me&&!me.dead&&me.vy<-560;if(launched&&!padHeard)sound('pad',0,1.6);padHeard=launched;
 const cw=screenW,ch=screenH,zoom=Number($('zoom').value)||1;
 const span=scopeWidth(viewStep);
 const target=viewScale(cw,ch,span,zoom,map);
 camScale=camScale?camScale+(target-camScale)*(1-Math.exp(-dt*14)):target;
 let sc=camScale;
 const art=getArt(map),self=shown.get('you'),p=self;
 // Hold the last view through death and reset once on the next spawn.
 if(!self.dead&&(deadBefore||Math.hypot(camera.x-p.x-(camera.peekX||0),camera.y-p.y-(camera.peekY||0))>360)){
   Object.assign(camera,{x:p.x,y:p.y-20,peekX:0,peekY:0,lead:0})
 }
 deadBefore=!!self.dead;
 if(!self.dead){
 camera.lead=(camera.lead||0)+(p.vx*worldPrefs.look-(camera.lead||0))*(1-Math.exp(-dt*15));
 // Add a smooth look ahead only for deliberate stick aim. Use the raw
 // stick so aim assist never drags the camera onto a different target.
 const look=touch.tracking&&!self.dead&&worldPrefs.look>0;
 const peek=look?Math.min(.045,worldPrefs.look*.66):0;
 const response=1-Math.exp(-dt*8);
 camera.peekX=(camera.peekX||0)*(1-response)+response*peek*cw/sc*Math.cos(aim);
 camera.peekY=(camera.peekY||0)*(1-response)+response*peek*ch/sc*Math.sin(aim);
 camera.x+=(p.x+camera.lead+camera.peekX-camera.x)*(1-Math.exp(-dt*20));
 camera.y+=(p.y-20+camera.peekY-camera.y)*(1-Math.exp(-dt*18));
 

 }
 const x=clip(cw/2-camera.x*sc,cw*.93-map.width*sc,cw*.07),y=clip(ch/2-camera.y*sc,ch*.9-map.height*sc,ch*.1);view={scale:sc,x,y};cameraKick*=Math.exp(-dt*18);
 const bump=!self.dead&&$('shake').checked?Math.min(1,cameraKick*.2):0;const tx=x,ty=y-bump;
 const bw=cw*1.17,bh=ch*1.15;
 ctx.drawImage(art.bg,-(bw-cw)*clip(-x/Math.max(1,map.width*sc-cw),0,1),-(bh-ch)*clip(-y/Math.max(1,map.height*sc-ch),0,1),bw,bh);rect(ctx,0,0,cw,ch,'#02060c73');











 ctx.save();ctx.translate(tx,ty);ctx.scale(sc,sc);
 const l=Math.max(0,Math.floor(-tx/sc)-1),u=Math.max(0,Math.floor(-ty/sc)-1);
 const tw=Math.min(map.width-l,Math.ceil(cw/sc)+4),th=Math.min(map.height-u,Math.ceil(ch/sc)+4);
 decks(ctx,map,l,u,tw,th);



 vaultFX(ctx,now,l,u,tw,th);if(state.hazard){const h=state.hazard;ctx.beginPath();ctx.arc(h.x,h.y,h.radius,0,Math.PI*2);ctx.fillStyle=h.active?'#ff782888':'#ff203033';ctx.fill();ctx.strokeStyle='#ff5757';ctx.lineWidth=3;ctx.stroke();}if(['volcanic','flood'].includes(map.biome)&&state.floodY<map.height){const hy=state.floodY;rect(ctx,0,hy,map.width,map.height-hy,map.biome==='volcanic'?'#ff4818aa':'#168bd477');ctx.beginPath();for(let xx=0;xx<=map.width;xx+=24)ctx.lineTo(xx,hy+Math.sin(xx*.04+now*.006)*5);ctx.strokeStyle=map.biome==='volcanic'?'#ffca55':'#a9f7ff';ctx.lineWidth=4;ctx.stroke();}drawGates(state.gates);for(const [px,py] of map.platforms.pads||[]){const t=(now*.002)%1;rect(ctx,px-24,py+18,48,5,'#35f0c8');line(ctx,px-9,py+12-t*14,px,py+4-t*14,'#bafff0',3);line(ctx,px,py+4-t*14,px+9,py+12-t*14,'#bafff0',3)}for(const b of state.bullets)if(b.x*sc+x>-80&&b.x*sc+x<cw+80&&b.y*sc+y>-80&&b.y*sc+y<ch+80)drawBullet(b,now);
 {const F=6000,W=map.width,H=map.height;rect(ctx,-F,-F,W+2*F,F,'#000');rect(ctx,-F,H,W+2*F,F,'#000');rect(ctx,-F,0,F,H,'#000');rect(ctx,W,0,F,H,'#000')}
 drawCutterWarnings(now);drawGear(-x/sc-48,-y/sc-48,(cw-x)/sc+48,(ch-y)/sc+48);for(const q of shown.values())if(q.x*sc+x>-100&&q.x*sc+x<cw+100&&q.y*sc+y>-100&&q.y*sc+y<ch+100){drawAnimated(q,now)}drawEffects(dt,l-60,u-60,l+tw+60,u+th+60);
 
 drawFalls(now);
 // Team identity is shown solely by skin tone; no overhead dots.
 if(!self.dead&&(!$('gear').hidden||now-lastThrowPointer<145))drawThrowPreview(self,input.aim);
 if(p&&!self.dead){const hue43=weapons[p.weapon]?.paint||'#dcfaff',a=input.aim,bore=ArenaPhysics.mount(a,p.crouch,p.off!=null),ax=p.x+bore.x,ay=p.y+bore.y,crossX=ax+Math.cos(a)*75,crossY=ay+Math.sin(a)*75;line(ctx,ax+Math.cos(a)*39,ay+Math.sin(a)*39,crossX,crossY,hue43+'88',1);ctx.strokeStyle=hitMarker>0?'#ffda85':hue43;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(crossX,crossY,7,0,Math.PI*2);ctx.stroke();line(ctx,crossX-11,crossY,crossX-4,crossY,hue43);line(ctx,crossX+4,crossY,crossX+11,crossY,hue43);line(ctx,crossX,crossY-11,crossX,crossY-4,hue43);line(ctx,crossX,crossY+4,crossX,crossY+11,hue43);if(hitMarker>0){for(let i=0;i<4;i++){let a2=Math.PI/4+i*Math.PI/2;line(ctx,crossX+Math.cos(a2)*5,crossY+Math.sin(a2)*5,crossX+Math.cos(a2)*14,crossY+Math.sin(a2)*14,'#fff2c1',2)}}}hitMarker=Math.max(0,hitMarker-dt);ctx.restore();
 // Subtle vignette keeps attention on the battlefield.
 bearing(ctx,p,cw,ch,sc,x,y);if(drawBudget>600000)rect(ctx,0,0,cw,ch,vignette);
}
requestAnimationFrame(frame);
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&gameSession&&!paused&&!editing){mouseUsed=true;const pt=stagePoint(e);mouseX=pt.x;mouseY=pt.y}});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0&&gameSession&&!paused&&!editing){mouseUsed=mouseFire=firePulse=true;const pt=stagePoint(e);mouseX=pt.x;mouseY=pt.y}});
for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{if(e.pointerType==='mouse')mouseFire=false});

// Dual-gun button: appears beside a gun on the ground, or while two guns are held.
const dualBtn=document.createElement('button');dualBtn.id='dual42';dualBtn.hidden=true;
dualBtn.style.cssText='position:absolute;right:22%;top:42%;z-index:6;pointer-events:auto;touch-action:none;padding:8px 14px;border-radius:12px;border:2px solid #ffdc57;background:#0c1926dd;color:#fff;font:700 14px Arial';
$('hud').append(dualBtn);
dualBtn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();queueGear('dual')});
setInterval(()=>{const p=state?.players?.[0];if(!p||p.dead){dualBtn.hidden=true;return}
 const near=state.items?.some(v=>v.kind==='gun'&&weapons[v.weapon]?.model!=='cutter'&&(p.x-v.x)**2+(p.y-v.y)**2<4624);
 dualBtn.hidden=paused||editing||showRanks||p.off==null&&!near;dualBtn.textContent=p.off==null?'Dual +':'Single'},150);
