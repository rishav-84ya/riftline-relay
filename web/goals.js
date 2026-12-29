'use strict';
const worldPrefs={bots:3,skill:2,infinite:false,flight:false,trigger:.48,assistCone:.15,look:.055,quality:'auto',discGuide:true,bearing:true,motion:true,...read('world',{})};
const challenges=[['hits',10,'Land 10 hits'],['kills',3,'Get 3 eliminations'],['matches',2,'Finish 2 matches'],['headshots',2,'Land 2 headshots'],['kills',5,'Get 5 eliminations'],['matches',3,'Finish 3 matches']];
career.contracts??=0;career.bonus??=0;career.base??=0;
function goal(){
 const [key,total,title]=challenges[career.contracts%challenges.length];
 return {title,count:Math.min(total,Math.max(0,career[key]-career.base)),total,reward:100+25*(career.contracts%challenges.length)}
}
function advanceGoal(){
 const g=goal();if(g.count<g.total)return;
 career.bonus+=g.reward;career.contracts++;
 career.base=career[challenges[career.contracts%challenges.length][0]];
 if(typeof toast==='function')toast('Contract complete   +'+g.reward+' XP')
}
function refreshGoal(){
 const g=goal(),meter=g.count+' / '+g.total;
 $('missionName').textContent=g.title;$('missionCount').textContent=meter+'   ·   +'+g.reward+' XP';
 $('missionBar').style.width=100*g.count/g.total+'%';
 $('tourStats').textContent='Contract '+(career.contracts+1)+'   /   '+g.title+'   ·   '+meter+'   /   '+career.arenas+' of 16 arenas completed';
 $('record').textContent='Lv '+(1+Math.floor(rankXP()/250))+'    ·    '+rankXP()+' XP'
}
