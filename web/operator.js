'use strict';
// Paint the face at portrait resolution once. Limb angles and pose stay live.
const texCache=new Map(),fabrics=['#52684c','#506270','#cdd9ce','#484959','#3f688c','#a2412b','#eff4e4','#30605d','#a23950','#292d41','#a96534','#cc9048','#424954','#95825e'];
// Material colors are computed once per equipped palette, never baked into a team color.
const chargedMaterials=new Map();
function lightFor(p){
 const w=p.zombie?null:config.weapons[p.weapon];
 if(!w?.paint)return null;
 const id=w.id+'/'+p.skin+'/'+p.dye+'/'+(p.teamSkin||'');
 let m=chargedMaterials.get(id);
 if(m)return m;
 const hue=w.tint||w.paint;
 const mix=(a,b,t)=>{
  const channels=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t));
  return '#'+channels.map(v=>v.toString(16).padStart(2,'0')).join('')
 };
 const natural=p.teamSkin||avatars.skins[p.skin]||avatars.skins[0],root=avatars.dyes[p.dye]||avatars.dyes[0];
 m={id,hue,white:mix(hue,'#ffffff',.86),hot:mix(hue,'#ffffff',.57),
   shade:mix(hue,'#090e21',.66),hair:mix(root,hue,.52),skin:mix(natural,hue,p.teamSkin?.18:.45),
   cheek:mix(natural,'#fff4df',.16)};
 if(chargedMaterials.size>100)chargedMaterials.delete(chargedMaterials.keys().next().value);
 chargedMaterials.set(id,m);return m
}
function luminousFill(c,x,y,u,v,stops){
 const g=c.createLinearGradient(x,y,u,v);
 for(const [at,col] of stops)g.addColorStop(at,col);
 return g
}

function headArt(p,expression,back){
 const power=lightFor(p),detail=p.yaw!=null?8:3;
 const key=[detail,power?.id,p.person,p.team,p.hair,p.face,p.helmet,p.skin,p.dye,p.color,p.teamSkin,p.matchLook,p.zombie,expression,back].join('/');
 if(texCache.has(key))return texCache.get(key);
 const pad=power?5:0;
 const tile=canvasOf((42+2*pad)*detail,(40+2*pad)*detail),c=tile.getContext('2d');c.translate((22+pad)*detail,(20+pad)*detail);c.scale(detail,detail);
 const ink='#170f1b',lip='#7d3535',skin=p.zombie?'#92b775':(p.teamSkin||avatars.skins[p.skin]),dye=avatars.dyes[p.dye],accent=p.color;
 const who=p.person||0,female=who>=6;
 const h=p.helmet,k=p.hair===11?[1,10,0,1,8,7,3,9,5,8,2,3][who%12]:p.hair,F=p.face,metal=['#36434d','#6b2639','#454333','#233339','#c49872','#646957','#332f44','#2b3047','#d29431','#526440','#b18948','#343541','#344456','#796449'][h];
 c.scale(female?.94:1,1);
 const skinLight=power&&luminousFill(c,-8,-1,9,4,[[0,power.hue],[.2,power.skin],[.56,power.cheek],[.8,power.skin],[1,power.hue]]);
 const hairLight=power&&luminousFill(c,-2,-14,0,3,[[0,power.white],[.13,power.hue],[.44,power.hair],[.77,power.shade],[1,power.hue]]);
 const helmetLight=power&&luminousFill(c,-11,-12,7,0,[[0,power.hot],[.23,power.hue],[.56,metal],[1,power.shade]]);
 const spill=power&&luminousFill(c,-6,-8,4,9,[[0,power.hue+'62'],[.38,power.hue+'00'],[.75,power.hue+'00'],[1,power.hue+'c5']]);
 c.lineJoin=c.lineCap='round';
 const path=(s,f,l=ink,w=.62)=>{
  if(typeof Path2D==='undefined')return;
  let a=new Path2D(s);
  const face=power&&f===skin, hair=power&&(f===dye||s.startsWith('M-10 -4 L-14')||s.startsWith('M-10 -2 Q-3'));
  const hat=power&&(f===metal||s.startsWith('M-12 -1 Q-13'));
  if(f){c.fillStyle=face?skinLight:hair?hairLight:hat?helmetLight:f;c.fill(a)}
  if(l){c.lineWidth=w;c.strokeStyle=l;c.stroke(a)}
  if(face||hair||hat){
   c.save();c.clip(a);
   if(face){c.fillStyle=spill;c.fill(a)}
   c.shadowColor=power.hue;c.shadowBlur=detail*1.7;
   c.lineWidth=face?2.3:2.55;c.strokeStyle=power.hue;c.stroke(a);
   c.lineWidth=face?.92:1.07;c.strokeStyle=power.hot;c.stroke(a);c.restore()
  }
 };
 const L=(x,y,X,Y,col=ink,w=.5)=>line(c,x,y,X,Y,col,w);
 const disk=(x,y,r,col)=>oval(c,x,y,r,r,col);
 if([3,6,9].includes(k)&&!back){
  path('M-7 -7 Q-19 -14 -19 0 Q-18 6 -21 9 Q-16 9 -14 6 L-15 9 Q-10 6 -12 -1 L-5 -3Z',dye);
  path('M-17 -4 Q-14 -9 -9 -6 Q-17 -6 -18 3Z','#ffffff39',null);
  if(k===9)for(let j=0;j<4;j++){disk(-16+j%2,2+j*3,2.4,power?power.hue:dye);L(-17,1+j*3,-15,2+j*3,'#ffffff4a')}
  if(k===6)path('M6 -7 Q16 -9 15 3 L17 9 Q9 9 7 4Z',dye)
 }
 if(k===5||k===8)path('M-9 -8 Q-13 -2 -13 9 L-8 7 L-9 10 L8 9 L9 -4Z',dye);
 path('M-10 -2 C-10 -15 9 -15 10 -4 L10.2 3 Q11 7 5 10 Q2 12 -3 9 L-8 5Z',skin,ink,.88);
 path('M-9 -3 Q-6 7 4 10.4 Q-1 11 -7 6 L-9 2Z','#741c2849',null);
 path('M-7 0 C-13 -5 -13 5 -7 5 L-6 4',skin);
 path('M-10 1 Q-9 -1 -8 2 L-9 3',null,lip,.5);
 disk(-9,4.6,1,ink);disk(-9,4.45,.62,'#ffda68');
 if(!back){
  for(let i=0;i<2;i++){
   c.save();c.translate(i?7.3:.1,1.4);c.scale(i?.61:.83,female?.84:.73);
   if(expression===2)path('M-3 1 Q0 0 3 1',null,ink,.94);
   else {
    path('M-3.4 -1.5 Q0 -2 2.9 -.4 Q3.2 2.2 1 2.5 Q-2.5 3 -3.4 -1.5Z','#fff8ed',ink,.48);
    oval(c,.65,.45,1.7,2.06,ink);oval(c,.7,.5,1.3,1.6,p.zombie?'#eb483c':'#895637');
    oval(c,.88,.2,1.04,1.48,ink);disk(.2,-.45,.48,'white');
    path('M-4.4 -2.5 L-3 -1.9 Q-.6 -2.4 3 -.6 Q-1 -1.7 -2.7 -.8Z',ink,ink,.42);
   }
   c.scale(i?-1:1,1);
   path(expression===1?'M-3 -3.7 Q-.4 -2.8 3 -1.6 L2 -1.3 Q0 -1.8 -3 -3.7Z':'M-3.6 -3.8 Q-2 -4.6 2.7 -2 L2 -1.8 Q-2 -3.4 -3.6 -3.8Z',ink,ink,.4);
   c.restore()
  }
  path('M4.2 2 L5 4.1 L3.6 4.55',null,'#7b3a38',.5);
  oval(c,-2.3,4.3,2,.72,'#df56533a');
  if(expression===4)path('M0 6 Q4 3 7 6 Q6 11 1 9Z','#72243a',ink,.7);else if(expression===1||p.zombie)path('M.6 7.3 Q3 4.8 6 6 L7 7.8 Q3 6.9 .6 7.3Z','#fffbeb',lip,.63);
  else if(F===1||expression===3)path('M-.5 5.6 Q3.4 6.5 7 5.7 Q4 11 -.5 5.6Z','#fffdf6',lip,.67);
  else path('M.5 6.1 Q3.5 7.2 6.8 6.25 Q4 8.8 .5 6.1Z','#fff8ec',lip,.55);
  if(F===2||F===5||F===7||F===9)for(let j=0;j<(F===5?3:2);j++)L(-5+j*1.6,4,-4+j*1.6,5.7,F===2?ink:F===5?accent:F===7?'#516749':'#c63021',1);
  if(F===3)L(-4,-1,-1,5,'#a2453c',.74);
  if(F===4)for(let n=0;n<6;n++)disk(-3+n*.88,4.3+(n%2)*.8,.22,'#a54c30');
  if(F===8)path('M-5 -1 L10 -1 L9 3 Q6 5 4 1 Q-2 6 -5 -1Z','#273142')
 }
 if(!back&&!female&&[0,1,3,4].includes(who)){
  const beard=who===3?'#747577':dye;
  if(who!==4)path('M-7 3 Q-1 9 3 8 L8 8 L10 5 Q10 11 4 11 Q-3 11 -7 3Z',beard,ink,.36);
  path('M-2 6 Q3 3 8 5.6 L8 6.4 L3 5.8 L-2 7Z',beard,ink,.25)
 }
 if(k!==11){
  path(back?'M-11 2 Q-13 -12 0 -12 Q12 -12 11 3 Q10 10 0 10 Q-10 9 -11 2Z':'M-11 -.5 Q-14 -12 -2 -12 Q10 -14 11 -3 L8 -4 L9 -2 Q5 -3 5 -7 Q2 -2 -4 -2 L-2 -4 Q-6 -3 -6 3 L-8 1 L-9 -1Z',dye);
  if(!back){
   if(k===2||k===7||k===4)path('M-10 -4 L-14 -12 L-6 -10 L-8 -16 L0 -12 L4 -17 L5 -11 L12 -13 L9 -6 L4 -7 L0 -4',k===4?accent:dye);
   if(k===0||k===8||k===5)path('M8 -8 Q6 0 -5 -1 L-2 -3 Q-5 -2 -9 -2 Q-5 -12 8 -8Z',dye);
   if(k===10||k===1)path('M-10 -2 Q-3 -5 5 -6 L10 -4 Q9 -12 1 -12 L-8 -8Z',k===10?ink:dye,null);
   path('M-10 -6 Q-6 -12 2 -10 Q-7 -8 -8 -5Z','#ffffff32',null);
   path('M-4 -5 Q2 -6 6 -9 Q1 -5 -4 -5Z','#ffffff47',null)
  }
 }
 if(power&&!back&&k!==11){
  c.save();c.shadowBlur=detail*1.3;c.shadowColor=power.hue;
  path('M-10.2 -5.5 Q-7.2 -11 2.8 -10.65 Q-5.9 -9.2 -10.2 -5.5Z',power.hot,null);
  path('M-7.6 -5.7 Q-2 -9 6.5 -9 Q.5 -8.25 -7.6 -5.7Z',power.hue,null);
  if([2,4,7].includes(k))path('M-6 -13.9 L-.3 -10.3 L3.7 -15.3 L1.2 -9.3 L-2.1 -9.4Z',power.white,null);
  c.restore()
 }
 if(h===0){
  const clothBand=p.matchLook?'#35434b':accent;
  path('M-11 -6 L-18 -9 L-15 -6 L-19 -4 L-11 -3Z',clothBand);
  path('M-11 -6 Q-3 -9 10.8 -7 L11 -4 Q-2 -6 -11 -3Z',clothBand);
  L(-9,-5.5,0,-7,'#ffffff85',.48)
 }else if(h!==4){
  if(h===1)path('M-12 -4 Q-17 -12 -4 -12 Q7 -16 11 -6 Q1 -8 -12 -4Z',metal);
  else if(h===13)path('M-13 -6 L-8 -12 L4 -14 L10 -7 L17 -5 L15 -3 L-15 -3 L-17 -5Z',metal);
  else path('M-12 -1 Q-13 -13 -2 -13 Q10 -14 11 -4 L12 -2 Q0 -5 -6 -2 L-8 0Z',shade(c,0,-13,0,13,metal,'#202936'),ink,.86);
  path('M-10 -6 Q-7 -14 4 -11 Q-4 -11 -10 -6Z','#ffffff4d',null);
  if([2,9].includes(h))path('M-3 -4 L14 -4 L17 -2 L7 -2Z',metal);
  if(h===7)for(const x of [-9,7])path('M'+x+' -8 q-3 -5 0 -8 q0 4 4 6Z','#df4352');
  if(h===3||h===9)for(let j=0;j<2;j++){disk(j*6-1,-6,3,ink);disk(j*6-1,-6,2,h===3?'#70f2a1':'#c4dadb')}
  if(!back&&[6,8,11,12].includes(h)){
   path('M-8 -2 Q2 -4 11 -2 L11 3 Q6 5 -5 4Z',shade(c,0,-2,0,7,'#94e2ee','#233344'));
   L(-2,-2,1,3,'#ffffff99',1.9);L(1,-2,4,3,'#ffffff77',.65);
   if(h!==12)path('M-8 1 L0 5 L11 4 L9 10 L2 11 L-7 7Z',h===11?'#ede7d8':metal);
   if(h===8)disk(4,7,3,ink);
   if(h===11)for(let i=1;i<6;i++)L(i,8,i,10,ink,.46)
  }
  if(h===10)path('M-11 -8 Q-6 -19 8 -14 L7 -10 Q1 -14 -11 -8Z','#b7393f');
  if(h!==13)rounded(c,-9,-4,3.4,3,1,accent,ink)
 }
 if(F===6||[3,8,9].includes(h)){
  rounded(c,-11,-1,4,6,1.8,'#35414a',ink);L(-9,4,-4,8,ink,.8);L(-4,8,0,8,ink,1.2)
 }
 if(back&&[3,6,9].includes(k))path('M-4 -6 Q5 -8 4 6 L6 13 L0 10 L-4 14Z',dye);
  // Draw the light in face space so the eyes blink and turn with the fighter.
 if(power&&!back){
  const visor=[6,8,11,12].includes(h)||F===8;
  c.save();
  c.shadowColor=power.hue;c.shadowBlur=detail*1.55;
  if(visor){
   // The eye emitters are visible through the tinted visor.
   path('M-3.7 .3 L2.8 1.2 L2.1 2.4 L-2 2.1 Z',power.hue,power.hot,.32);
   path('M5.3 1.2 L9.8 .15 L9.1 2 L6 2.45 Z',power.hue,power.hot,.32);
   L(-2.3,1,1.9,1.68,power.white,.66);L(6,1.67,9,.95,power.white,.66);
  }else if(expression!==2){
   for(let side=0;side<2;side++){
    c.save();c.translate(side?7.3:.1,1.4);c.scale(side?.61:.83,female?.84:.73);
    const lens='M-3.25 -1.32 Q-.5 -1.77 2.75 -.25 Q3.18 2.04 1 2.4 Q-2.18 2.79 -3.25 -1.32Z';
    path(lens,power.hue,power.shade,.32);
    path('M-2.85 -.87 Q-.2 -.73 2.56 .06 Q2.53 1.76 .82 1.92 Q-1.94 1.96 -2.85 -.87Z',power.hot,null);
    oval(c,.53,.45,1.14,1.42,power.white);
    oval(c,.48,.38,.56,1.2,'#ffffff');
    c.restore()
   }
   // A narrow glint falls off before reaching the nose or the hairline.
   const flare=luminousFill(c,-5,0,3,0,[[0,power.hue+'00'],[.52,power.hue],[.72,'#ffffff'],[1,power.hue+'00']]);
   path('M-5 1.2 L.5 1.16 L3 1.72 L.45 1.8 Z',flare,null);
  }
  if(!visor){
   path('M-6.4 1.65 L-4 2.85 L-3.6 4.23 L-1.7 5.9 L-4.56 4.7 L-4.9 3.55Z',power.hue,null);
   L(-5.95,2.15,-4.5,3.2,power.white,.36);
   L(9.28,3.55,8.5,4.9,power.hot,.56)
  }
  c.restore()
 }
 if(power){
  // Small local bloom from the painted head silhouette, cached with the face.
  const lit=canvasOf(tile.width,tile.height),g=lit.getContext('2d');
  g.shadowColor=power.hue+'ce';g.shadowBlur=detail*2.6;
  g.drawImage(tile,0,0);
  if(texCache.size>=64)texCache.delete(texCache.keys().next().value);
  texCache.set(key,lit);return lit
 }

 if(texCache.size>=64)texCache.delete(texCache.keys().next().value);
 texCache.set(key,tile);return tile
}
const movingParts=new Map(),poses=new Map();
function rangerArt(c,p,recoil=0,portrait=false){
 const dir=Math.cos(p.aim)<0?-1:1,preview=p.yaw!=null;
 const angle=Math.atan2(Math.sin(p.aim),dir*Math.cos(p.aim));
 const power=lightFor(p);
 const back=preview&&Math.cos(p.yaw)<0,ink='#101522',cloth=fabrics[p.suit],skin=power?.skin||p.teamSkin||avatars.skins[p.skin],trim=power?.hue||p.color;
 const t=performance.now()/1000;

 // Animation springs are visual only. They never delay input or change hitboxes.
 let pose=poses.get(p.id);
 if(preview||!pose||pose.deaths!==p.deaths||t-pose.last>.25){
  pose={last:t,duck:p.crouch?1:0,air:+!p.ground,roll:0,speed:0,vy:0,hit:0,hp:p.hp,ground:p.ground,deaths:p.deaths,land:0,head:angle};
  if(!preview)poses.set(p.id,pose)
 }
 const elapsed=Math.min(.08,t-pose.last),follow=1-Math.exp(-elapsed*18);
 if(p.ground&&!pose.ground)pose.land=Math.min(1,Math.max(0,pose.vy)/400);
 if(p.hp<pose.hp)pose.hit=1;
 pose.last=t;pose.hp=p.hp;pose.ground=p.ground;pose.vy=p.vy||0;
 pose.air+=(+!p.ground-pose.air)*follow;
 pose.roll+=((p.vx||0)*dir*.00052-pose.roll)*follow;
 pose.speed+=(Math.min(1,Math.abs(p.vx||0)/240)-pose.speed)*follow;
 pose.head+=(angle-pose.head)*follow;
 pose.land*=Math.exp(-elapsed*14);pose.hit*=Math.exp(-elapsed*16);
 const raw=p.stride||0;
 if(pose.phase==null||Math.abs(raw-pose.phase)>2.4)pose.phase=raw;
 else pose.phase+=(raw-pose.phase)*(1-Math.exp(-elapsed*48));
 const motion=pose.speed,phase=pose.phase*dir,walk=(1-pose.air)*motion*Math.sin(phase);
 const breath=preview?0:Math.sin(t*3.4+(p.skin||0))*.47*(1-motion);
 pose.duck+=((p.crouch&&p.ground?1:0)-pose.duck)*(1-Math.exp(-elapsed*34));
 const bob=pose.duck*12+breath+walk*walk*1.05+pose.land*3.5+pose.air*.35*Math.sin(t*5);
 const tilt=pose.roll-pose.hit*.16;
 // High-resolution vector art in the locker, bounded bitmap layers in motion.
 function layer(key,x,y,w,h,draw){
  if(preview){draw();return}
  let pic=movingParts.get(key);
  if(!pic){
   const output=c;
   pic=canvasOf(w*3,h*3);c=pic.getContext('2d');c.scale(3,3);c.translate(-x,-y);
   c.lineCap=c.lineJoin='round';draw();c=output;
   if(movingParts.size>=72)movingParts.delete(movingParts.keys().next().value);
   movingParts.set(key,pic)
  }
  c.drawImage(pic,x,y,w,h)
 }
 c.save();c.scale(preview?(Math.sin(p.yaw)<0?-1:1):dir,1);c.lineCap=c.lineJoin='round';
 const stroke=(a,b,d,e,col,n)=>{line(c,a,b,d,e,ink,n+1.5);line(c,a,b,d,e,col,n)};
 const shape=(points,f)=>poly(c,points,f,ink,.8);
 const block=(x,y,w,h,f)=>rounded(c,x,y,w,h,.85,f,ink);
 for(let j of [1,-1]){
  const side=j===1,air=pose.air;
  const heel=j*3.7+j*walk*8.6+air*((side?1:-1)*2-tilt*26);
  const lift=Math.max(0,Math.cos(phase)*j*motion)*6.2*(1-air)+air*(side?5.8:2.1)*(p.jet?1:.68);
  // Two equal leg segments. Solve the knee from the hip and planted boot.
  const dx=heel-j*3,dy=16-lift-bob,len=Math.max(1,Math.hypot(dx,dy));
  const bend=Math.sqrt(Math.max(0,8.7*8.7-.25*len*len));
  const knee=j*3+dx*.5+bend*dy/len,ky=3+bob+dy*.5-bend*dx/len;
  stroke(j*3,3+bob,knee,ky,side?'#31353b':cloth,6.8);
  stroke(knee,ky,heel,19-lift,side?'#222a33':'#35434c',5.3);
  block(knee-2.6,ky-2,5.7,4.4,'#343840');
  if(power){
   line(c,j*3,4+bob,knee,ky,power.hue,2.6);
   line(c,knee,ky,heel,18-lift,power.hue,2.3);
   line(c,knee,ky,heel,18-lift,power.hot,.78);
   line(c,knee-1.5,ky,knee+1.5,ky,power.white,.95)
  }
  c.save();c.translate(heel,19-lift);c.rotate(lift*.07);
  layer('boot',-5,-5,13,10,()=>{shape([[-3,-3],[2,-3],[3,0],[6,1],[6,3.4],[-3,3.4]],'#24242c');line(c,-2,2.5,5,2.5,'#836749',1);line(c,-1,-1,1,-1,'#a39683',.8)});
  if(power){line(c,-2,2.4,5,2.4,power.hue,1.3);line(c,2,1.9,5,1.9,power.white,.5)}
  if(p.jet){
   const len=14+Math.sin(t*46+j)*4+Math.min(9,Math.abs(p.vy)*.02);
   c.rotate(-tilt*.8-lift*.07);
   poly(c,[[-5,3],[0,len+12],[5,3]],'#ff541589');
   poly(c,[[-3,4],[0,len+7],[3,4]],config.weapons[p.weapon]?.tint||'#ff8124');poly(c,[[-2,4],[0,len*.7+3],[2,4]],'#fcffce')
  }
  c.restore()
 }
 c.save();c.translate(0,bob);c.rotate(tilt);
 function packArt(x){
  const bag=p.bag,fc=['#58624a','#4c5777','#eae7df','#796550','#ae423c','#346655','#e99939','#6b4a40','#bad5d8','#586188','#353440','#c89745'][bag];
  block(x-5,-12,10,16,fc);block(x-4,-5,8,7,'#172538');
  if(bag===2){rect(c,x-1,-5,2,6,'#e93644');rect(c,x-3,-3,6,2,'#e93644')}
  else{rect(c,x-2.5,-4,5,1.6,trim);rect(c,x-2.5,-1,5,1,fc)}
  for(let j of [-1,1]){block(x+j*5-1.5,-10,3,13,bag%2?'#758080':fc);if(bag===5||bag===9)line(c,x+j*5,-10,x+6*j,-17,ink,1)}
 }
 layer('vest'+p.suit+'/'+p.bag+'/'+trim,-16,-19,32,27,()=>{
 if(!back)packArt(-7);
 shape([[-7,-12],[-3,-14],[5,-13],[8,-9],[6,3],[-7,3]],luminousFill(c,-6,-13,4,3,[[0,'#93a7ae'],[.27,cloth],[1,'#182738']]));
 shape([[-7,-11],[-3,-13],[-1,-10],[-3,-5],[-6,-6]],'#28394b');
 line(c,-6,-11,-3,-12,power?.hot||'#dae5ed',.76);
 line(c,4,-12,7,-9,'#f5fbff90',1);
 shape([[-5,-11],[5,-10],[6,-3],[4,1],[-4,1],[-6,-6]],luminousFill(c,0,-11,0,1,[[0,'#556d7d'],[.46,'#253644'],[1,'#101827']]));
 line(c,-3.8,-7.7,4.7,-7.3,'#7f95a4',.6);
 line(c,-2,-10,-2,-6,'#0a1c27',.7);
 for(let j=-1;j<2;j++)block(j*3.35-1.5,-6,3.3,5,cloth);
 block(-6.6,1,13,3.4,'#24242c');rect(c,0,1.6,3,1.8,'#b79a6a');
 line(c,-4,-10,5,-9,trim,1.7);
 if(power){
  line(c,-5,-10,5,-9,power.white,.56);
  line(c,-4.5,-5.6,-4.5,-2,power.hue,1.1);
  line(c,4.2,-5.6,4.2,-2,power.hue,1.1)
 }
 if(back)packArt(0);
 });
 const blink=!preview&&(t+(p.skin||0)*.51)%3.8<.11;
 c.save();c.translate(.6,preview?-20:-19.3);const headScale=preview?.86:.75;c.scale(headScale,headScale);c.rotate(.31*pose.head-tilt*.72-pose.hit*.12+(preview?0:Math.sin(phase)*motion*.042));
 if(!preview&&(heatHits.get(p.id)||0)>performance.now())glow(c,-5,0,23,'#ff5016df');
 if([3,5,6,8,9].includes(p.hair)&&[0,4].includes(p.helmet)){
  const v=pose.speed+pose.air+pose.hit;
  poly(c,[[-7,-6],[-14,-6],[-14-5*v,8-9*v+Math.sin(t*16)*v*2],[-7,2]],power?.hair||avatars.dyes[p.dye],power?.hot||ink,1)
 }
 if(p.accent43)glow(c,0,0,23,p.accent43+'cc');
 const face=headArt(p,pose.hit>.18?4:recoil?1:blink?2:preview&&p.face===1?3:0,back);
 if(power)c.drawImage(face,-27,-25,52,50);else c.drawImage(face,-22,-20,42,40);
 c.restore();
 c.restore(); // the body leans independently of the aim axis
 if(!back&&!portrait){
  const w=weapons[p.weapon],unarmed=p.zombie||!w;
  const reload=p.reload&&w?.reload?Math.sin(Math.PI*clip(p.reload/w.reload,0,1)):0;
  const gun=w?.rig||{scale:.4,fore:10,muzzle:22};
  const other=!unarmed&&p.off!=null?weapons[p.off]:null;
  const a=angle-(w?.model==='katana'?recoil*.44:0),cs=Math.cos(a),sn=Math.sin(a);
  const basis=ArenaPhysics.mount(p.aim,p.crouch,!!other);
  const originX=dir*basis.x,originY=basis.y;
  pose.kick=Math.max(recoil,(pose.kick||0)*Math.exp(-elapsed*29));
  const dist=basis.reach-pose.kick*.55;
  const joint=(l,d)=>[originX+l*cs-d*sn,originY+l*sn+d*cs];
  const grip=joint(dist,2.6),fore=joint(dist+gun.fore*(1-.64*reload),2.4+reload*4);
  function arm(side,target){
   const sx=side?3.4:-4.2,sy=-8+bob,[x,y]=target;
   const dx=x-sx,dy=y-sy,L=Math.max(1,Math.hypot(dx,dy));
   const bend=Math.sqrt(Math.max(0,9.8**2-L*L*.25));
   const ex=(sx+x)*.5-dy/L*bend,ey=(sy+y)*.5+dx/L*bend;
   stroke(sx,sy,ex,ey,side?'#203044':cloth,5.4);
   stroke(ex,ey,x,y,skin,4.1);
   oval(c,sx,sy,3.5,3.35,side?'#1c2d40':'#46596c');
   line(c,sx-2,sy-2,sx+1.3,sy-2.4,power?.hot||'#c0dfed',.8);
   line(c,sx,sy-1.4,ex,ey-1.3,'#ffffff38',.85);
   if(power){
    line(c,ex,ey,x,y,power.hue,3.25);
    line(c,ex,ey-.8,x,y-.8,power.hot,1.1);
    line(c,x+(ex-x)*.28,y+(ey-y)*.28,x,y,power.white,.67)
   }
   stroke(ex,ey,ex+(x-ex)*.4,ey+(y-ey)*.4,'#273744',4.9);
   if(!side)line(c,sx-1,sy,sx+(ex-sx)*.6,sy+(ey-sy)*.6,trim,2.1)
  }
  function hand([x,y]){
   if(p.accent43)glow(c,x,y,11,p.accent43+'dd');
   c.save();c.translate(x,y);c.rotate(a);rounded(c,-2.95,-2.1,5.9,4.9,1.8,'#263140',ink);
   for(let i=0;i<3;i++)line(c,.4,-.95+i*1.05,2,-.95+i*1.05,power?.hot||skin,.75);
   line(c,-1.6,-1.4,.7,-2.1,power?.hot||skin,1.45);
   c.restore()
  }
  if(unarmed){
   for(let s of [1,0]){let pt=p.zombie?joint(12+s*5,4*s):[s?7:-8,bob+2];arm(s,pt);hand(pt)}
  }else{
   function held(weapon,mount,second,kick){
    const reach=mount.reach-kick*.55;
    const ox=dir*mount.x,oy=mount.y;
    const target=[ox+reach*cs-2.4*sn,oy+reach*sn+2.4*cs];
    const rig=weapon.rig;
    if(other)arm(second?1:0,target);else arm(1,fore);
    c.save();c.translate(ox,oy);c.rotate(a);
    drawGun(c,weapon,reach,3.5*rig.scale,rig.scale);
    if(!second&&reload>.05&&weapon.mag>1)rounded(c,reach+2,3+reload*6,3,6,1,'#293749',ink);
    c.restore();
    if(!other){hand(fore);arm(0,target)}
    hand(target);
    const flash=flashMap.get(p.id+(second?'/off':''));
    if(!preview&&flash){
      flash.x=p.x+mount.x+mount.dx*(reach+rig.muzzle);
      flash.y=p.y+mount.y+mount.dy*(reach+rig.muzzle);flash.a=p.aim
    }
   }
   if(other){
     const f=flashMap.get(p.id+'/off');
     pose.leftKick=Math.max(f?Math.min(2.6,f.life*33):0,(pose.leftKick||0)*Math.exp(-elapsed*29));
     held(other,ArenaPhysics.mount(p.aim,p.crouch,true,true),true,pose.leftKick)
   }
   held(w,basis,false,pose.kick)
  }
 }
 c.restore()
}
