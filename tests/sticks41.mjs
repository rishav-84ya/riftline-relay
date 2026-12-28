import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const play=readFileSync(new URL('../web/play.js',import.meta.url),'utf8');
const distance=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function controller(profile='balanced',source=play){
 const handlers={},global={},nodes={},make=id=>nodes[id]??={
  clientWidth:200,offsetWidth:200,classList:{toggle(){},remove(){},contains(){return false}},
  querySelector:()=>({style:{}}),getBoundingClientRect:()=>({left:-100,top:-100,width:200,height:200}),
  setPointerCapture(){},addEventListener(k,f){(handlers[id+k]??=[]).push(f)}
 };
 const self={x:0,y:0,team:0,id:'you'},ctx={window:{addEventListener(k,f){(global[k]??=[]).push(f)}},
  $:make,stage:make('stage'),keys:{},touch:{},mouseUsed:false,mouseFire:false,firePulse:false,reloadPulse:false,
  paused:false,editing:false,aim:0,worldPrefs:{trigger:.48,assistCone:.15},
  state:{players:[self]},shown:new Map([['you',self]]),urgentInput(){},ensureAudio(){},clip:(v,a,b)=>Math.max(a,Math.min(b,v))};
 make('feel').value=profile;make('assist').checked=false;
 runInNewContext(source.slice(source.indexOf('const stickReset=[]'),source.indexOf('let screenW,screenH')),ctx);
 const active=new Set();
 function stick(right,x,y,end=false){
  const id=right?'aimStick':'movementStick',r=right?100:68;
  const ev=end?'pointerup':active.has(id)?'pointermove':'pointerdown';
  const event={pointerType:'touch',pointerId:right?2:1,clientX:x*r,clientY:y*r,preventDefault(){},stopPropagation(){}};
  for(const h of (end?global[ev]:handlers[id+ev])||[])h(event);
  if(end)active.delete(id);else active.add(id);
 }
 return {ctx,stick,aim:(a,r=.8)=>stick(true,r*Math.cos(a),r*Math.sin(a)),tick:(hz=60)=>{ctx.settleAim(1/hz);return ctx.takeInput()}};
}
function evaluate(source){
 const runs=[];
 for(const hz of [30,60,90,120]){
  const a=controller('balanced',source);a.aim(0);
  let energy=0;
  for(let i=0;i<2*hz;i++){
   a.aim(.036*Math.sin(2*Math.PI*i*11/hz)+.012*Math.cos(2*Math.PI*i*7/hz));
   energy+=a.tick(hz).aim**2;
  }
  const jitter=Math.sqrt(energy/(2*hz))*180/Math.PI;
  a.stick(false,1,0);let v;for(let i=0;i<hz;i++)v=a.tick(hz);
  const full=v.move;
  a.stick(false,.5,0);for(let i=0;i<hz;i++)v=a.tick(hz);
  const half=v.move;
  a.stick(false,0,0,true);assert.equal(a.tick(hz).move,0);
  a.aim(3.135);a.tick(hz);a.aim(-3.135);
  assert(Math.abs(distance(a.tick(hz).aim,Math.PI))<.02);
  a.aim(-1.57);assert(Math.abs(distance(a.tick(hz).aim,-1.57))<.01);
  runs.push({hz,rmsDegrees:+jitter.toFixed(3),full:+full.toFixed(3),half:+half.toFixed(3)});
 }
 return runs;
}
if(import.meta.main){
 const results=evaluate(play);
 const baseline=process.argv[2]?evaluate(readFileSync(process.argv[2],'utf8')):null;
 console.log(JSON.stringify({baseline,results},null,2));
 for(const [i,r] of results.entries()){
  assert(r.rmsDegrees<1&&r.full===.82&&r.half<.4);
  if(baseline)assert(r.rmsDegrees<baseline[i].rmsDegrees*.65);
 }
 for(const profile of ['balanced','precision','fast']){
  const a=controller(profile);a.aim(1);a.tick();a.stick(true,-.06,0);assert.equal(a.tick().aim,1);
  a.stick(true,0,0,true);assert.equal(a.tick().fire,false);
  for(let i=0;i<1440;i++){
   const t=i*Math.PI/180;a.aim(t);const v=a.tick();
   assert(Math.abs(v.aim)<=Math.PI&&Math.abs(distance(v.aim,t))<.08);
  }
  a.stick(true,0,0,true);a.aim(0);a.tick();
  a.ctx.$('assist').checked=true;
  a.ctx.state.players.push({x:200,y:14,team:1,id:'A'},{x:200,y:-15,team:1,id:'B'});
  for(let i=0;i<60;i++){
   a.aim(0,1);a.ctx.state.players[2].y=i%2?-13:-15;a.tick();
   assert.equal(a.ctx.touch.lock,'A');
  }
 }
}
