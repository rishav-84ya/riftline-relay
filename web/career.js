'use strict';
// Keep one per-device service record. Match IDs plus authoritative counters
// make repeats, missed polls and returning to the current match idempotent.
const ranks=[['Recruit',0],['Corporal',100],['Sergeant',300],['Lieutenant',750],['Captain',1500],['Major',3000],['Colonel',5500],['General',9000],['Marshal',15000]];
const awards=[
 ['cross','First strike','1 kill','kills',1],['shield','Victor','1 win','wins',1],
 ['skull','Unbroken','3 kill streak','best',3],['rifle','Sharpshooter','25 headshots','headshots',25],
 ['pilots','Squad ace','3 LAN wins','lanWins',3],['tiles','Pathfinder','3 arenas finished','arenas',3],
 ['skull','Rampage','5 kill streak','best',5],['rifle','Veteran','250 kills','kills',250],['tiles','World tour','16 arenas finished','arenas',16]
];
const career={kills:Math.max(0,Number(read('kills',0))||0),hits:0,headshots:0,deaths:0,best:0,matches:0,wins:0,lanWins:0,fields:[],arenas:0,...read('service9',{})};
if(!career.vaultEdition){
 career.vaultEdition=true;
 delete career.history;
 if(career.arenas<7){career.arenas=0;career.fields=[]}
}
let careerDirty=false,writeTimer;
function rankXP(){return (career.bonus||0)+career.kills*10+career.headshots*3+career.wins*50+career.matches*15+career.lanWins*40+career.arenas*100+career.best*20}
function rankAt(x){let i=0;while(i<ranks.length-1&&ranks[i+1][1]<=x)i++;return i}
function flushCareer(){
 if(careerDirty){save('service9',career);careerDirty=false}
}
function trackCareer(s){
 if(!s?.matchId||!s.stats)return;
 const p=s.players[0],initial=career.current?.id!==s.matchId;
 if(initial)career.current={id:s.matchId,startXP:rankXP(),kills:0,deaths:0,hits:0,headshots:0,closed:false};
 const run=career.current;if(run.closed)return;
 if(!s.winner&&!initial&&run.kills===p.kills&&run.deaths===p.deaths&&run.hits===s.stats.hits)return;
 const oldXP=rankXP(),oldMedals=awards.filter(a=>career[a[3]]>=a[4]);
 for(const k of ['kills','deaths','hits','headshots']){
  const n=(k==='kills'||k==='deaths')?p[k]:s.stats[k];
  if(Number.isSafeInteger(n)&&n>run[k]){career[k]+=n-run[k];run[k]=n}
 }
 career.best=Math.max(career.best,s.stats.best||0);
 if(s.winner){
  run.closed=true;career.matches++;
  const teams=['teams','tdm','royal','teamSurvival'].includes(s.mode);
  const won=teams?s.winner===SkyfallConfig.squads.letter(p.team):s.victor===p.voiceId;
  if(won){career.wins++;if(!s.practice)career.lanWins++}
  if(!career.fields.includes(s.mapIndex))career.fields.push(s.mapIndex);
  career.arenas=career.fields.length;



 }
 advanceGoal();careerDirty=true;
 if(run.closed)flushCareer();
 else if(!writeTimer)writeTimer=setTimeout(()=>{writeTimer=null;flushCareer()},300);
 if(!initial&&gameSession){
  const medals=awards.filter(a=>career[a[3]]>=a[4]&&!oldMedals.includes(a));
  if(rankAt(rankXP())>rankAt(oldXP))toast('Promoted · '+ranks[rankAt(rankXP())][0]);
  else if(medals.length)toast('Medal · '+medals[0][1])
 }
}
function paintCareer(){
 const xp=rankXP(),n=rankAt(xp),rank=ranks[n],next=ranks[n+1];
 $('record').textContent=rank[0]+' · '+xp+' XP';
 if(page!=='career')return;
 paintAvatar($('careerArt'),avProfile());
 $('careerName').textContent=$('name').value;
 $('grade').textContent=rank[0];
 $('gradeXP').textContent=next?xp+' / '+next[1]+' XP  ·  '+next[0]:xp+' XP  ·  Max rank';
 $('xpFill').style.width=(next?(xp-rank[1])/(next[1]-rank[1])*100:100)+'%';
 const node=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;return e};
 const stats=[['Matches',career.matches],['Wins',career.wins],['Kills',career.kills],['Deaths',career.deaths],['Hits',career.hits],['Headshots',career.headshots],['Best streak',career.best],['K / D',career.deaths?(career.kills/career.deaths).toFixed(2):'—']];
 $('numbers').replaceChildren(...stats.map(([label,value])=>{const d=node('div','');d.append(node('strong',value),node('small',label));return d}));
 $('medals').replaceChildren(...awards.map(([symbol,name,req,key,goal])=>{
  const e=node('div',''),pic=node('i',''),info=node('span',''),count=career[key];
  icon(pic,symbol);e.classList.toggle('earned',count>=goal);info.append(node('b',name),node('small',req),node('em',count>=goal?'Earned':Math.min(count,goal)+' / '+goal));e.append(pic,info);return e
 }));
 $('medalCount').textContent=awards.filter(a=>career[a[3]]>=a[4]).length+' / '+awards.length;

}
const timings={since:0,frames:0,fps:0,peak:0,slow:0,samples:0,duration:0};
function telemetry(now,delta){
 if(delta<=0||delta>1500)return;
 timings.samples++;timings.frames++;timings.duration+=delta;
 if(delta>25)timings.slow++;
 timings.peak=Math.max(timings.peak,delta);
 if(!timings.since)timings.since=now-delta;
 if(now-timings.since<500)return;
 timings.fps=Math.round(1000*timings.frames/(now-timings.since));
 timings.since=now;timings.frames=0;
 if($('meter').checked)setText($('perf'),timings.fps+' FPS'+(gameSession.online?' · '+Math.round(room.rtt)+' ms':''))
}
function diagnostics(){
 const fps=timings.duration?Math.round(timings.samples*1000/timings.duration):0;
 const el=$('sessionInfo'),d=gameSession.online&&room?.diag;
 let line=fps+' avg FPS · '+timings.slow+' / '+timings.samples+' frames over 25 ms';
 if(d){
   const pct=(a,k=.95)=>a.length?Math.round(a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*k)]):'–';
   const path=room.host?'Host':LocalMatch.path();
   line+='\n'+path+' · frame p95 '+pct(d.frame)+' / max '+Math.round(d.frameMax)+' ms';
   if(!room.host){
     line+='\nReply median '+pct(d.rtt,.5)+' / p95 '+pct(d.rtt)+' ms';
     line+='\nUpdate gap p95 '+pct(d.reply)+' ms · simulation tick p95 '+pct(d.host)+' ms';
     line+='\nTimeouts '+d.timeouts+' · hard corrections '+d.resets;
     line+='\nMax update gap '+Math.round(d.updateMax)+' ms · tick max '+Math.round(d.hostMax)+' ms';
     line+='\nRoute changes '+d.switches+' · stalled frames '+d.starved;
   }
 }
 el.style.whiteSpace='pre-line';el.textContent=line
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(playerPrefix+key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(playerPrefix+key,JSON.stringify(value))}catch{document.getElementById('diskError').hidden=false}}