import {Match} from './server/match.js';
for (const delay of [25,85,130,175,200,225,260,330,450]){
 const code='234564',m=new Match(code);let n=0,now=1e6;
 const gaps=[],queue=[];let previous=0;
 function phone(lag){
   let stamp=0;
   const p={reply(_,v){if(!v.state)return;queue.push({due:now+lag,fn(){stamp=v.stamp}});if(lag===delay/2){if(previous&&now>1005000)gaps.push(now-previous);previous=now}},end(){}};
   p.enqueue=()=>{const echo=stamp;queue.push({due:now+lag,fn:()=>send(p,'sync',{echo,riftTag:n+1,input:{seq:n+1}})})};return p
 }
 const a=phone(10),b=phone(delay/2);
 const send=(p,action,d={})=>m.receive(p,{code,action,rid:++n,key:p.key,round:1,protocol:41,...d},now);
 send(a,'create',{mode:'tdm',format:'1v1'});send(b,'join');send(a,'start');
 for(let k=1;k<510;k++){
  now=1e6+Math.round(k*1000/30);const instant=now;
  for(const item of queue.filter(x=>x.due<=instant).sort((a,b)=>a.due-b.due)){now=item.due;item.fn();queue.splice(queue.indexOf(item),1)}
  now=instant;
  a.enqueue();b.enqueue();m.tick(now)
 }
 console.log(delay,Number((1000*gaps.length/gaps.reduce((s,t)=>s+t,0)).toFixed(1)),gaps.sort((a,b)=>a-b)[Math.floor(gaps.length*.95)],gaps.at(-1))
}
