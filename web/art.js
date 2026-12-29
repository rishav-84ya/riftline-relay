const artCache=new Map(),particles=[],damageNumbers=[],seenEffects=new Set(),flashMap=new Map();
let cameraKick=0,hitMarker=0,localShotTime=-1000,audioCtx=null,localFireCooldown=0,lastHP=100,lastKill=0;
const clip=(v,a,b)=>Math.min(b,Math.max(a,v));
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function canvasOf(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;if(typeof softwareMode!=='undefined'&&softwareMode)c.getContext('2d',{willReadFrequently:true});return c}
function poly(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function oval(c,x,y,rx,ry,fill){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
function line(c,x,y,x2,y2,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
function rounded(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
function shade(c,x,y,w,h,top,bottom){const g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g}
function glow(c,x,y,r,color){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');oval(c,x,y,r,r,g)}
// Each gun is drawn around its trigger. The same profile is used at all scales.
const gunCache=new Map(), boltCache=new Map();
const gunBounds=SkyfallConfig.weapons.map(w=>[[0,9].includes(w.base??w.id)?-9:-26,w.rig.end+1]);
function drawGun(c,w,x=0,y=0,scale=1){
 if(!w)return;
 let pic=gunCache.get(w.id);
 if(!pic){
  pic=canvasOf(336,120);const g=pic.getContext('2d');g.scale(3,3);g.translate(30,20);
  forge(g,w);gunCache.set(w.id,pic)
 }
 c.drawImage(pic,x-30*scale,y-20*scale,112*scale,40*scale)
}
const falls=[],grenadeTiles=new Map();
let flashTimer=0,fragTimer=0;
function flashEdge(){
 const edge=$('hitflash');clearTimeout(flashTimer);
 edge.style.transition='none';edge.style.opacity='1';
 flashTimer=setTimeout(()=>{edge.style.transition='opacity 300ms ease-out';edge.style.opacity='0'},75)
}
function elimination(e){
 const victim=state.players.find(q=>q.voiceId===e.target),killer=state.players.find(q=>q.voiceId===e.owner);
 const mine=e.owner===state.voiceId,down=e.target===state.voiceId,accident=e.target===e.owner||!killer;
 if(victim&&falls.length<14){
  const face={...victim,id:'out'+e.id,ground:false,jet:false,vx:0,vy:0,hp:0,crouch:false,dead:0};
  const tile=canvasOf(208,188),c=tile.getContext('2d');c.translate(104,94);c.scale(2,2);
  rangerArt(c,face,0,false);
  poses.delete(face.id);
  falls.push({tile,x:e.x,y:e.y,d:killer&&killer!==victim?Math.sign(e.x-killer.x)||1:1,color:e.tint||victim.color,at:performance.now()})
 }
 if(!mine&&!down)return;
 const good=mine&&!down&&!e.bonus;
 const name=String((down?killer:victim)?.name||'Pilot').slice(0,16);
 const badge=$('fragPopup');
 const emoji=accident?'💥':e.bonus?'⚠️':good?'🎯':'💀';
 const text=accident?'Eliminated':e.bonus?'Friendly fire · '+name:good?'You eliminated '+name:name+' eliminated you';
 const icon=document.createElement('span');
 icon.textContent=emoji;icon.setAttribute('aria-hidden','true');
 const label=document.createElement('b');label.textContent=text;
 badge.classList.toggle('win',good);
 badge.replaceChildren(icon,label);badge.hidden=false;
 // Restart only on a new confirmed elimination. Repeated state packets and
 // damage ticks cannot reset the same banner.
 badge.getAnimations?.().forEach(a=>a.cancel());
 if(badge.animate)badge.animate([
   {opacity:0,transform:'translateY(-7px)'},
   {opacity:1,transform:'translateY(0)',offset:.09},
   {opacity:1,transform:'translateY(1px)',offset:.7},
   {opacity:0,transform:'translateY(7px)'}
 ],{duration:1950,easing:'linear',fill:'forwards'});
 clearTimeout(fragTimer);fragTimer=setTimeout(()=>{badge.hidden=true},1960);
 if(!accident&&!e.bonus)callout(good?'Target down':name+' got you')
}
function drawFalls(now){
 for(let i=falls.length-1;i>=0;i--){
  const f=falls[i],t=Math.max(0,(now-f.at)/740);
  if(t>=1){falls.splice(i,1);continue}
  const x=f.x+f.d*52*t,y=f.y-94*t+116*t*t;
  ctx.save();ctx.translate(x,y);ctx.rotate(f.d*t*1.64);
  ctx.globalAlpha=Math.min(1,(1-t)*2.5);
  ctx.drawImage(f.tile,-52,-47,104,94);
  ctx.restore();
  if(t>.38){
   const a=(t-.38)/.62;
   ctx.save();ctx.globalAlpha=1-a;
   for(let j=0;j<10;j++){
    const dx=Math.cos(j*2.4),dy=Math.sin(j*2.4),px=x+dx*a*52,py=y+dy*a*34-a*46;
    line(ctx,px,py,px-dx*9,py-dy*10+6,j%3?f.color:'#f1ffff',3)
   }
   ctx.restore()
  }
 }
}
function saw(c,x,y,r,now){
 c.save();c.translate(x,y);c.scale(r/15,r/15);c.rotate(now*.019);
 const teeth=[];
 for(let j=0;j<12;j++){
  const a=j*Math.PI/6;
  for(const [d,k] of [[10,0],[15,.12],[12,.35]])teeth.push([Math.cos(a+k)*d,Math.sin(a+k)*d])
 }
 poly(c,teeth,'#e8f5ff','#0c1828',1);
 oval(c,0,0,10,10,'#364e6b');oval(c,0,0,8,8,'#ff5e16');
 for(let a=0;a<6;a++)oval(c,Math.cos(a*1.047)*6,Math.sin(a*1.047)*6,1.4,1.4,'#142335');
 oval(c,0,0,4,4,'#091321');oval(c,0,0,2,2,'#fff2a8');c.restore()
}
function canister(c,k,x,y,scale=1,spin=0){
 let pic=grenadeTiles.get(k);
 if(!pic){
  const e=config.equipment[k],col=e?.color||'#8be6cc',ink='#07121e';
  pic=canvasOf(144,144);const g=pic.getContext('2d');g.translate(72,72);g.scale(3,3);
  g.lineCap='round';g.lineJoin='round';
  if(k==='mine'){
   rounded(g,-17,-2,34,12,4,'#4e5864',ink);rounded(g,-11,-8,22,10,5,ink,col);
   line(g,-11,4,11,4,col,2);oval(g,0,-5,3,3,'#ff5844')
  }else{
   const wide=k==='bomb'||k==='cluster',tube=['smoke','timed','spark'].includes(k),r=wide?13:10;
   g.strokeStyle='#dbe3cd';g.lineWidth=1.8;g.beginPath();g.arc(-8,-14,4.4,0,Math.PI*2);g.stroke();
   rounded(g,-5,-15,10,8,2,'#5d6975',ink);
   const steel=g.createLinearGradient(-r,0,r,0);
   for(const [t,f] of [[0,'#192632'],[.26,'#728578'],[.6,'#344641'],[1,ink]])steel.addColorStop(t,f);
   rounded(g,-r,-10,r*2,25,tube?4:r-1,steel,ink);
   for(const j of [-4,2,8])line(g,-r+1,j,r-1,j,ink,1.45);
   if(!tube)for(const j of [-.45,.36])line(g,j*r,-8,j*r,13,ink,1.35);
   poly(g,[[-4,-17],[6,-17],[14,-8],[16,4],[13,4],[10,-6],[4,-13],[-4,-13]],'#bec5b8',ink);
   line(g,-r+1,-5,r-1,-5,col,2.5);line(g,-r+2,9,r-2,9,col,2);
   if(['nova','spark','echo','cluster','timed'].includes(k)){
    rounded(g,-7,-4,14,12,3,ink,col);
    g.font='bold 10px sans-serif';g.textAlign='center';g.fillStyle=col;g.fillText(({spark:'I',nova:'II',echo:'III',cluster:'C',timed:'T'})[k],0,5)
   }else line(g,-r+3,-1,-r+3,5,'#efffcaa0',1.4)
  }
  grenadeTiles.set(k,pic)
 }
 c.save();c.translate(x,y);c.rotate(spin);c.scale(scale,scale);c.drawImage(pic,-24,-24,48,48);c.restore()
}

function forge(c,w){
 const n=w.base??w.id,{end:E,body:B}=w.rig,T=w.evo,A=w.paint,I='#0b121d',D='#253547',M='#64798a',L='#dfeaf0';
 c.lineCap='round';c.lineJoin='round';
 const shape=(p,f)=>poly(c,p,f,I,1),box=(x,y,z,h,f)=>rounded(c,x,y,z,h,Math.min(1,h*.22),f,I);
 const disc=(x,y,r,col)=>{oval(c,x,y,r,r,I);oval(c,x,y,r-.9,r-.9,col)};
 const rail=(x,y,z,h,f)=>{box(x,y,z,h,f);line(c,x+1,y+.8,x+z-1,y+.8,'#ffffff94',.58)};
 const vents=(x,y,count)=>{for(let i=0;i<count;i++)line(c,x+i*3,y,x+i*3+1.4,y-3,I,1.15)};
 const optic=(x,len)=>{box(x+4,-12,6,5,D);rail(x,-15,len,4.8,D);box(x+len-4,-16,5,7,M);line(c,x+len,-15,x+len,-10,T?A:'#ef783e',1.6);rect(c,x+2,-13,len-7,.85,A)};
 const mag=(x,h,slant)=>{shape([[x,0],[x+6,0],[x+6+slant,h],[x+slant,h]],D);line(c,x+slant+1,h-2,x+slant+5,h-2,A,1.4)};
 if(w.model==='cutter'){
  shape([[-25,-10],[-14,-10],[-5,-7],[23,-11],[44,-11],[51,-6],[17,2],[6,2],[3,11],[-5,10],[-3,0],[-17,-3],[-23,4]],D);
  rail(-20,-9,14,4,M);rail(-5,-7,31,8,D);vents(3,-2,5);
  line(c,-18,-6,27,-6,A,1.8);mag(13,9,3);
  saw(c,36,-3,14,0);rail(22,-13,27,4,M);rail(20,4,29,4,D);
  line(c,26,6,46,6,A,1.75);return
 }
 if(![0,9].includes(n)&&!['uzi','puff'].includes(w.shape)){
  if([2,5,11].includes(n)||w.shape==='mp'){
   line(c,-24,-6,-6,-6,I,3);line(c,-24,3,-6,-4,I,2.7);line(c,-24,-6,-6,-6,M,1.1);box(-25,-8,3,13,D)
  }else{
   shape([[-24,-8],[-11,-8],[-4,-6],[-2,-1],[-12,0],[-21,5],[-24,4]],n===4||n===7?'#835037':D);
   rail(-25,-9,3,15,M);shape([[-20,-6],[-12,-6],[-9,-4],[-20,0]],A)
  }
 }
 shape([[-3,-2],[4,-1],[1,10],[-5,10]],D);line(c,-3,8,0,8,A,1.5);
 rail(0,-5.5,E,4,M);rail(E-5,-6.6,5,6,D);rect(c,E-1.7,-5.4,1.5,3.9,A);
 shape([[-6,-8],[B-5,-8],[B,-5],[B-2,-.5],[10,-.5],[5,2],[-5,1]],D);
 if(w.shape)switch(w.shape){
  case 'ak':
    shape([[-25,-7],[-14,-9],[-5,-6],[-5,-2],[-22,5],[-25,5]],A);
    rail(14,-9,22,8,A);rail(-6,-10,20,6,M);line(c,18,-7,32,-7,L,.65);
    shape([[6,0],[13,0],[14,7],[20,13],[15,16],[9,10]],D);
    line(c,10,2,13,10,M,1.4);line(c,13,10,17,13,M,1.4);rail(E-10,-12,2,7,D);break;
  case 'm4':
    rail(-23,-9,13,10,A);box(-18,-6,6,3,D);mag(7,13,3);rail(14,-10,25,9,A);
    vents(17,-5,7);rail(24,-1,4,8,D);box(-4,-14,19,6,D);box(-1,-13,12,3,M);box(41,-10,2,6,M);break;
  case 'mp':
    rail(-9,-10,33,9,M);rail(15,-10,13,9,A);rail(29,-6,10,4,D);
    mag(11,16,-1);disc(1,-6,2,A);line(c,-22,-4,-7,-4,A,1.3);box(32,-10,2,5,D);break;
  case 'uzi':
    box(-10,-10,32,12,A);rail(-10,-11,33,4,M);box(-8,-14,4,4,D);box(17,-14,4,4,D);
    mag(-3,15,-2);vents(6,-2,5);rail(22,-7,9,6,D);line(c,-6,-4,2,-4,I,1.5);break;
  case 'belt':
    rail(-5,-12,34,11,A);rail(28,-8,23,8,D);vents(31,-3,6);box(4,-1,18,14,D);box(6,3,14,8,A);
    for(let i=0;i<6;i++)rail(8+i*2,-6+i*.65,2,7,'#ebb651');
    line(c,41,0,34,12,M,2);line(c,41,0,48,11,M,2);box(4,-16,16,4,D);break;
  case 'rotor':
    rail(-11,-12,31,16,D);disc(7,-3,11,M);disc(7,-3,7,A);disc(7,-3,4,I);
    for(let i=0;i<4;i++)rail(18,-11+i*4.2,48,3.8,i%2?M:D);
    for(const x of [19,34,59])rail(x,-13,5,20,A);
    rail(-3,-16,18,4,A);box(12,5,9,8,D);break;
  case 'long':
    rail(-21,-9,54,7,A);optic(-5,28);mag(5,8,-1);
    rail(32,-6,43,4,D);rail(67,-7,11,7,M);line(c,33,-2,29,10,M,1.7);line(c,33,-2,39,10,M,1.7);
    shape([[-22,-4],[-10,-4],[-18,3],[-22,3]],D);break;
  case 'scatter':
    rail(5,-10,45,6,M);rail(8,-4,40,6,D);rail(15,-5,21,9,A);vents(18,1,5);
    box(-6,-10,17,9,A);box(E-5,-11,5,14,M);mag(5,10,2);break;
  case 'puff':
    disc(8,-5,12,D);disc(8,-5,9,A);disc(6,-8,3,L);box(16,-12,13,15,A);
    shape([[26,-9],[36,-15],[37,7],[26,1]],M);rail(35,-16,3,24,A);
    disc(-4,-1,5,M);disc(-4,-1,3,A);box(9,4,8,5,D);break
 }
 else switch(n){
  case 0:rail(-7,-9,29,6,A);box(-6,-11,4,2,M);vents(11,-4,3);box(8,-2,8,4,D);break;
  case 1:mag(9,12,4);rail(15,-9,22,8,A);vents(20,-4,5);box(0,-11,9,4,M);break;
  case 2:mag(8,13,-2);rail(-7,-10,28,7,A);box(19,-8,10,10,D);box(20,1,4,6,M);vents(9,-5,3);break;
  case 3:mag(6,7,0);optic(-6,25);rail(15,-7.5,30,6,A);vents(21,-3,6);rail(E-14,-6.6,14,6,M);line(c,39,-1,43,7,D,2);break;
  case 4:rail(12,-2,36,4,D);rail(17,-3,19,7,A);vents(20,2,5);rail(-4,-8,17,5,M);break;
  case 5:mag(6,10,2);rail(10,-8,23,7,A);vents(14,-3,4);box(-3,-12,11,5,D);box(30,-7,3,10,M);break;
  case 6:rail(-7,-10,35,8,A);box(5,0,16,11,D);box(7,2,12,7,M);vents(9,7,3);rail(29,-8,19,8,D);vents(32,-3,5);line(c,42,0,45,8,M,2);break;
  case 7:optic(-2,19);rail(10,-5,30,6,A);mag(4,8,-1);rail(51,-6,16,5,D);break;
  case 8:mag(-14,11,-3);rail(-20,-9,46,8,A);box(-9,-12,21,5,D);rail(-6,-11,14,2,M);vents(13,-3,4);break;
  case 9:rail(-4,-10,31,5,A);disc(5,-4,6,M);disc(5,-4,3,D);box(14,-4,13,4,D);box(-8,-10,4,4,M);break;
  case 10:rail(1,-12,E-4,15,A);disc(8,1,10,D);disc(8,1,6,A);disc(8,1,3,M);rail(E-8,-13,8,18,D);vents(23,-4,5);break;
  case 11:rail(-6,-10,29,7,A);mag(-2,13,-3);box(15,-3,6,9,D);vents(9,-5,3);break
 }
 line(c,-4,-6,6,-6,T?A:L,1.3);
 if(!T)return;
 const x=B*.47; c.shadowColor=A;c.shadowBlur=5;
 if(T===1){
  for(let i=0;i<3;i++){let a=x+4*i;shape([[a,-7],[a+2,-11-i],[a+5,-11-i],[a+3,-7]],A)}
  line(c,4,-2,E-5,-2,A,1.3)
 }else if(T===2){
  for(const sign of [-1,1]){
   const y=-3.5+sign*6;shape([[B-8,-3],[B-2,y],[E-1,y+sign*2],[E-6,y-sign*1.5]],A);
   line(c,B-2,y,E-6,y,L,.8)
  }
 }else{
  for(let j=0;j<3;j++){let a=E-6-j*3.6;rail(a,-10+j,2.2,13-j*2,A)}
  shape([[-7,-6],[-10,-15],[3,-9],[10,-8],[5,-4]],A);
  line(c,-7,-12,4,-7,L,.8)
 }
 disc(4,-4,4.6,I);disc(4,-4,4,A);disc(4,-4,2,L);
 line(c,x,-4,E-3,-4,A,1.5);line(c,x,-4,E-3,-4,L,.48);
 c.shadowBlur=0
}
function getArt(m){const i=config?.maps.findIndex(v=>v.name===m.name)??0,index=Math.max(0,i),key=m.name+'/'+m.width;if(!artCache.has(key)){if(artCache.size>=1)artCache.delete(artCache.keys().next().value);let bg=canvasOf(960,480);landscape(bg.getContext('2d'),{...m,sky:m.sky||['#193646','#5d8a8d','#1f4049'],mountains:m.mountains||['#41646b','#36535d','#243b46']},index,960,480);const soft=canvasOf(320,160);soft.getContext('2d').drawImage(bg,0,0,320,160);bg.getContext('2d').drawImage(soft,0,0,960,480);artCache.set(key,{bg,terrain:makeTerrain(m,index)})}return artCache.get(key)}
function drawMapThumbnail(el,m,i){const c=canvasOf(480,242),g=c.getContext('2d');landscape(g,m,i,480,242);g.drawImage(makeTerrain(m,i,480),0,0,480,242);c.setAttribute('aria-hidden','true');el.append(c)}
// Offsets into the original sound reel, per-model tuning and short release tails.
let cries,samples,loadingAudio,mix,pan=0,playing=0,lastClip=-1,reloading=false;
const shells=[];
function includeMechanical(p){
 if(lastClip!==p.weapon&&lastClip!==-1&&p.weapon>=0)playFoley(0,.19,1.19,.41);
 if(p.reload>0&&!reloading)playFoley(0,.18,.73,.72);
 if(!p.reload&&reloading&&lastClip===p.weapon)playFoley(0,.19,1.32,.53);
 lastClip=p.weapon;reloading=p.reload>0
}
const profiles=[
 [6,.32,1.31],[2,.48,.89],[6,.28,1.46],[8,1.45,1.13],[4,.73,.77],
 [2,.38,1.18],[4,.42,.97],[6,.63,.77],[2,.33,1.32],[14,.66,1.31],
 [8,1.72,.74],[6,.27,1.65],[12,.22,2.1],[12,.87,1.35],[14,.25,.68],
 [8,1.07,.93],[14,1,.86],[8,1.6,1.01],[4,.34,1.43],[0,.15,.68],[2,.49,1.03]
];
function prepareSamples(){
 if(!audioCtx||loadingAudio)return;
 fetch('./cries.mp3').then(r=>r.arrayBuffer()).then(b=>audioCtx.decodeAudioData(b)).then(b=>cries=b).catch(()=>{});
 loadingAudio=fetch('./foley.mp3').then(r=>r.arrayBuffer()).then(b=>audioCtx.decodeAudioData(b)).then(b=>samples=b).catch(()=>{loadingAudio=null})
}
function playFoley(at,len,rate,gain,delay=0,bank=samples){
 if(!bank||!$('sfx').checked||playing>=24||gain<.012)return;
 const src=audioCtx.createBufferSource(),g=audioCtx.createGain(),now=audioCtx.currentTime+delay;
 src.buffer=bank;src.playbackRate.value=rate;
 src.connect(g);
 if(Math.abs(pan)>.06&&audioCtx.createStereoPanner){
  const stereo=audioCtx.createStereoPanner();stereo.pan.value=pan;g.connect(stereo);stereo.connect(mix)
 }else g.connect(mix);
 playing++;src.onended=()=>{playing--};
 g.gain.setValueAtTime(gain,now);g.gain.setValueAtTime(gain,now+.58*len/rate);
 g.gain.exponentialRampToValueAtTime(.001,now+len/rate);
 src.start(now,Math.max(0,at-.01),len)
}
function sampleShot(w,level){
 if(!w)return;const [at,len,rate]=profiles[w.sound??w.base??w.id]||profiles[0];
 const family=w.sound??w.base??w.id;
 if(w.evo)playFoley(12,.13,.89+w.evo*.13+family*.018,level*.23,.015);
 playFoley(at,len,rate*(.975+Math.random()*.05),level*(at===12?1.85:.64));
 if(family===4)playFoley(8,.52,1.14,.49*level);
 if(w.model==='cutter')playFoley(12,.8,.62,.7*level);if(family===10)playFoley(4,.7,.73,level*.43,.049);
 if(family===3)playFoley(2,.76,1.11,level*.6)
}
function boltArt(w){
 let pic=boltCache.get(w.id);if(pic)return pic;
 pic=canvasOf(144,56);const c=pic.getContext('2d');c.scale(2,2);c.translate(58,14);
 const a=w.paint,n=w.sound??w.base??w.id,k=w.evo,len=13+n*1.65;
 c.lineCap=c.lineJoin='round';const beam=(x,y,X,Y,d=2,col=a)=>line(c,x,y,X,Y,col,d);
 if(k){glow(c,0,0,13,a+'a8');c.shadowBlur=4;c.shadowColor=a}
 if(k===0)beam(-len,0,0,0,2);
 if(k===1){beam(-len-11,0,1,0,3);beam(-len,0,0,0,1,'#fff')}
 if(k===2)for(let j of [-1,1]){beam(-len-8,4*j,-4,j);beam(-len+1,5*j,-len+6,5*j,1)}
 if(k===3){for(let i=0;i<4;i++){let x=-i*len/4;beam(x,i%2?3:0,x-len/4,i%2?0:3,2.6)}beam(-len,0,-len-8,0)}
 const form=p=>poly(c,p,a,'#0b182a',.7);
 switch(n){
  case 0:oval(c,0,0,5,3,a);break;
  case 1:form([[7,0],[-2,-4],[-6,0],[-2,4]]);break;
  case 2:beam(-3,-3,2,-1);beam(-3,3,2,1);break;
  case 3:form([[10,0],[-8,-3],[-4,0],[-8,3]]);break;
  case 4:form([[0,-4],[4,0],[0,4],[-4,0]]);break;
  case 5:form([[-3,-4],[6,0],[-3,4],[-1,0]]);break;
  case 6:form([[-5,-4],[3,-4],[6,0],[3,4],[-5,4]]);break;
  case 7:for(let j of [-1,1])beam(-7,4*j,6,0,2.5);beam(-4,0,7,0);break;
  case 8:for(let i=0;i<2;i++)for(let j of [-1,1])beam(-6+5*i,4*j,5*i,0);break;
  case 9:oval(c,0,0,5,5,a);oval(c,0,0,3,3,'#1b2345');break;
  case 10:oval(c,0,0,7,7,a);for(let j of [-1,1])beam(-7,j*6,0,j*4,2.5);break;
  case 11:form([[6,-3],[3,3],[-5,3],[-2,-3]]);break
 }
 beam(-1,0,1,0,1.55,'#fff');boltCache.set(w.id,pic);return pic
}
function drawBullet(b,now){
 if(b.kind==='cutter'){
  const col=b.life<1?'#ff3047':'#ff9717';
  const tail=clip(5-b.life,0,.043);
  line(ctx,b.x,b.y,b.x-b.vx*tail,b.y-b.vy*tail,col+'68',10);
  saw(ctx,b.x,b.y,16,now);
  ctx.save();ctx.textAlign='center';ctx.font='bold 12px sans-serif';
  rounded(ctx,b.x-11,b.y-34,22,15,4,'#131821',col);ctx.fillStyle='#fff';ctx.fillText(Math.ceil(b.life),b.x,b.y-22);ctx.restore();return
 }
 const w=config.weapons[b.style];if(!w)return;
 ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
 // Crop the source instead of drawing a full tracer through the pilot.
 const len=Math.min(58,Math.max(0,b.trail??((w.life-b.life)*w.velocity)));
 ctx.drawImage(boltArt(w),(58-len)*2,0,(len+14)*2,56,-len,-14,len+14,28);ctx.restore()
}

// All effects are edits of the bundled recording. Limit overlapping transients.
function ensureAudio(){
 if(!$('sfx').checked)return;
 try{
  if(!audioCtx){
   audioCtx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
   mix=audioCtx.createDynamicsCompressor();
   mix.threshold.value=-14;mix.knee.value=11;mix.ratio.value=6;
   mix.attack.value=.004;mix.release.value=.12;mix.connect(audioCtx.destination)
  }
  prepareSamples();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})
 }catch{}
}
function sound(kind,weapon=0,volume=1){
 if(!samples||!$('sfx').checked)return;
 if(kind==='shot')sampleShot(config.weapons[weapon],volume);
 else if(kind==='kill'){playFoley(0,.25,.58,volume);playFoley(0,.23,1.14,volume*.8,.095)}
 else playFoley(0,.115,1.7,volume*.45)
}
function perspective(e){
 const self=shown.get('you');
 if(!self)return 1;
 const x=e.x-self.x,y=e.y-self.y;
 pan=clip(x/480,-.93,.93);
 return Math.max(0,1-Math.hypot(x,y)/870)
}
function burst(x,y,col,count=9,angle=null){for(let i=0;i<Math.round(count*.8)&&particles.length<(typeof drawBudget!=='undefined'&&drawBudget<500000?52:96);i++){let a=angle===null?Math.random()*Math.PI*2:angle+(Math.random()-.5)*1.4,s=35+Math.random()*160;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.15+Math.random()*.45,max:.6,color:col,size:1+Math.random()*2.5})}}
// Predict the sensory cue only. The authoritative shot and hit still come
// from the simulation. Match confirmations by weapon and hand, in shot order.
function previewTrigger(p,input,now){
 const r=room;
 if(!r)return;
 if(!p||p.dead||state.countdown||state.winner||p.zombie||p.falling||now-r.lastOK>350){
   r.shotCues=null;return
 }
 let q=r.shotCues;
 if(!q||q.life!==p.deaths||q.match!==state.matchId)
   q=r.shotCues={life:p.deaths,match:state.matchId,hands:[{},{}]};
 for(let hand=0;hand<2;hand++){
   const id=hand?p.off:p.weapon,w=config.weapons[id],h=q.hands[hand];
   if(h.id!==id){h.id=id;h.pending=[];h.next=0}
   if(!w||w.model==='katana'||w.model==='cutter')continue;
   const cap=Math.max(180,Math.min(690,(r.rtt||35)*2+105));
   while(h.pending.length&&now-h.pending[0]>cap)h.pending.shift();
   if(!input.fire||now<h.next||(!hand&&(p.reload>0||input.reload)))continue;
   const rounds=hand?p.offAmmo:p.ammo;
   if(!state.rules.ammo&&!(rounds>h.pending.length))continue;
   const cool=hand?p.offCool:p.cool;
   if(!h.pending.length&&cool>0&&cool*1000>now-r.received+(r.host?0:r.rtt||0)+12)continue;
   const delay=Math.ceil(w.delay*(p.fury>0?.58:1)*120)*1000/120;
   h.next=(h.next&&now-h.next<Math.min(35,delay*.6)?h.next:now)+delay;h.pending.push(now);
   shotFX({voiceId:p.voiceId,aim:p.aim,weapon:id,dual:p.off!=null,hand},true,p)
 }
}
function confirmedShot(e){
 const local=e.owner===state.voiceId;
 const p=shown.get(local?'you':e.owner);
 if(local&&gameSession?.online){
   const cue=room?.shotCues?.hands[e.hand?1:0];
   if(cue?.id===e.weapon&&cue.pending?.length){cue.pending.shift();return}
 }
 if(!p||p.dead||!e.zombie&&(e.hand?p.off:p.weapon)!==e.weapon)return;
 shotFX({...e,voiceId:e.owner},local,p)
}
function shotFX(p,local,body){
 const a=body.aim||0,w=config.weapons[p.weapon],blade=p.zombie;
 if(!w)return;
 const tip=ArenaPhysics.muzzle(body,w,!!p.hand);
 const {x,y}=tip;
 const weight=local?1:Math.max(gameSession?.online ? .32 : 0,perspective(p));
 if(!local&&weight<.08){pan=0;return}
 const heavy=[3,4,9,10,15,16,17].includes(w.base??w.id);
 if(!blade&&![10,13,14,15,19].includes(w.id)&&shells.length<16)
  shells.push({x:tip.ox+tip.dx*8,y:tip.oy+tip.dy*8,vx:-Math.cos(a)*52,vy:-36-Math.random()*18,t:0});
 flashMap.set((local?'you':p.voiceId)+(p.hand?'/off':''),{life:heavy?.115:.078,a,x,y,blade,heavy,tint:w.paint});
 if(!blade)burst(x,y,w.paint,w.delay<.10?2:4,a);
 
 if(local){if($('shake').checked)cameraKick=Math.min(5,cameraKick+Math.min(4,w.delay*5));localShotTime=performance.now()}
 if(!p.zombie)sound('shot',w.id,local ? .87 : .68*weight);
 pan=0
}
let lastAudioSnapshot;
function processFX(){if(!state)return;
 if(gameSession?.online&&room?.latest&&lastAudioSnapshot!==room.latest){
   const prev=lastAudioSnapshot;lastAudioSnapshot=room.latest;
   if(prev&&prev.matchId===state.matchId)for(const p of state.players){
     if(p.id==='you'||p.weapon<0||p.dead||p.zombie)continue;
     const old=prev.players.find(q=>q.voiceId===p.voiceId);
     if(old&&p.shotSeq>old.shotSeq&&!state.effects?.some(e=>e.kind==='shot'&&e.owner===p.voiceId)){
       sound('shot',p.weapon,.68*Math.max(.32,perspective(p)));pan=0
     }
   }
 }
 for(const e of state.effects||[]){
 if(gameSession?.online&&room&&e.id>room.seenFX)room.seenFX=e.id;
 if(seenEffects.has(e.id))continue;seenEffects.add(e.id);if(seenEffects.size>1500){seenEffects.delete(seenEffects.values().next().value)}
 if(e.kind==='shot'){confirmedShot(e)}
 else if(e.kind==='impact'){
  const gain=perspective(e);
  if(gain>.42){burst(e.x,e.y,e.color||'#ffce8e',4);playFoley(0,.08,1.57,gain*.105)}
  pan=0
 }
 else if(e.kind==='hit'){reactHit(e);burst(e.x,e.y,'#fbdfad',5);if(e.owner===state.voiceId){hitMarker=.19;damageNumbers.push({x:e.x,y:e.y-28,damage:e.damage,head:e.head,life:.6});sound('hit',0,.5)}if(e.target===state.voiceId){flashEdge();if($('shake').checked)cameraKick=3}}
 else if(e.kind==='puff'){
   const gain=perspective(e);if(gain>.08){playFoley(12,.35,.47,.5*gain);burst(e.x,e.y,e.color,10)}pan=0
 }
 else if(e.kind==='blast'){const gain=perspective(e);
   playFoley(8,1.42,.78,.73*gain);playFoley(14,.8,1.12,.45*gain,.04);pan=0;
   if(gain>.1)burst(e.x,e.y,e.color,24);if($('shake').checked)cameraKick=5*gain}
 else if(e.kind==='death'){
  const gain=perspective(e);if(cries)playFoley(((e.person||0)%24)*2+.01,.97,e.evo!=null?.85+(e.evo%7)*.08:1,.34+.52*gain,0,cries);elimination(e);
  pan=0;burst(e.x,e.y,e.tint||'#ff9763',e.tint?17:10);
 }else if(e.kind==='bonus'&&e.target===state.voiceId){toast(e.bonus.toUpperCase());playFoley(0,.11,1.6,.53)}
 }
}
function drawGates(gates=[]){
 for(const gate of gates){
  const color=gate.open?'#6cf6ba':'#ff6d61',x=gate.x,y=gate.y,w=gate.w,h=gate.h;
  ctx.save();ctx.shadowColor=color;ctx.shadowBlur=gate.open?9:5;ctx.strokeStyle=color;ctx.lineWidth=4;ctx.strokeRect(x,y,w,h);
  ctx.shadowBlur=0;ctx.fillStyle=gate.open?'#31e9a00e':'#ff564039';ctx.fillRect(x+2,y+2,w-4,h-4);
  if(!gate.open){ctx.lineWidth=2;for(let u=y+7;u<y+h-4;u+=13){ctx.beginPath();ctx.moveTo(x+3,u);ctx.lineTo(x+w-3,Math.min(y+h-3,u+10));ctx.stroke()}}
  ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle=color;ctx.fillText((gate.open?'OPEN ':'CLOSED ')+Math.ceil(gate.seconds)+'s',x+w/2,y-5);
  ctx.restore()
 }
}

function drawEffects(dt,left=-Infinity,top=-Infinity,right=Infinity,bottom=Infinity){
 for(let j=shells.length-1;j>=0;j--){
  const h=shells[j];h.t+=dt;
  if(h.t>.23){shells.splice(j,1);continue}
  h.x+=h.vx*dt;h.vy+=510*dt;h.y+=h.vy*dt;
  line(ctx,h.x,h.y,h.x+Math.cos(h.t*23)*4,h.y+Math.sin(h.t*23)*3,'#b69556',1.4)
 }
 for(const p of particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;if(p.life<=0||p.x<left||p.x>right||p.y<top||p.y>bottom)continue;ctx.globalAlpha=Math.min(1,p.life/.16);line(ctx,p.x,p.y,p.x-p.vx*.025,p.y-p.vy*.025,p.color,p.size);ctx.globalAlpha=1}let live=0;for(const v of particles)if(v.life>0)particles[live++]=v;particles.length=live;
 for(const [key,f]of flashMap){f.life-=dt;if(f.life<=0){flashMap.delete(key);continue;}if(f.x<left||f.x>right||f.y<top||f.y>bottom)continue;ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);if(f.blade){
 ctx.beginPath();ctx.arc(-25,0,30,-1.3,.65);ctx.strokeStyle='#cffeffbe';ctx.lineWidth=3;ctx.stroke()
 }else{
 const size=(f.heavy?1.02:.75)*Math.min(1,f.life*18);
 ctx.scale(size,size);glow(ctx,0,0,27,f.tint||'#ffb75abf');
 poly(ctx,[[-2,0],[14,-7],[11,-3],[24,0],[10,3],[15,7]],f.tint||'#ffa329');
 poly(ctx,[[-2,-3],[15,0],[-2,3],[4,0]],'#fffde1')
 }ctx.restore()}
 for(let i=damageNumbers.length-1;i>=0;i--){let d=damageNumbers[i];d.life-=dt;d.y-=dt*40;if(d.life<=0){damageNumbers.splice(i,1);continue}if(d.x<left||d.x>right||d.y<top||d.y>bottom)continue;ctx.globalAlpha=clip(d.life*3,0,1);ctx.font='900 15px system-ui';ctx.textAlign='center';ctx.strokeStyle='#071825';ctx.lineWidth=3;ctx.strokeText(String(Math.round(d.damage)),d.x,d.y);ctx.fillStyle=d.head?'#b8ff84':'#72ffac';ctx.fillText(String(Math.round(d.damage)),d.x,d.y);ctx.globalAlpha=1}
}
const lootMotion43=new Map();
function dropY43(item,now){
 if(item.kind!=='gun'||!gameSession?.online)return item.y;
 let a=lootMotion43.get(item.id);
 if(!a||Math.abs(a.y-item.y)>140)a={y:item.y,at:now};
 a.y+=Math.min(1,(now-a.at)/36)*(item.y-a.y);a.at=now;
 lootMotion43.set(item.id,a);return a.y
}
function drawGear(left=-Infinity,top=-Infinity,right=Infinity,bottom=Infinity){
 const dropNow=performance.now();for(const [id,v] of lootMotion43)if(dropNow-v.at>350)lootMotion43.delete(id);
 for(const item of state.items||[]){if(item.life===0||item.x<left||item.x>right||item.y<top||item.y>bottom)continue;if(state.rules?.allGuns&&item.kind==='gun')continue;if(item.kind==="gun"&&state.players?.some(q=>!q.dead&&Math.abs(q.x-item.x)<22&&Math.abs(q.y-item.y)<25))continue;if(item.power){
   const [code,col]={boost:['JET','#52ecff'],rush:['RUN','#f3da5a'],armor:['ARM','#65ff9a'],fury:['RPM','#ff7256']}[item.power];
   const {x,y}=item;glow(ctx,x,y,28,col+'66');rounded(ctx,x-16,y-16,32,26,6,'#081b17',col);
   ctx.fillStyle=col;ctx.font='16px Arena,sans-serif';ctx.textAlign='center';ctx.fillText(code,x,y+2);continue
  }
  const color=item.kind==='gun'?config.weapons[item.weapon].paint:item.kind==='health'?'#81ffd9':config.equipment[item.kind]?.color||'#ffffff';ctx.save();ctx.translate(item.x,dropY43(item,dropNow));glow(ctx,0,0,26,color+'44');line(ctx,-15,10,15,10,color,1.8);if(item.kind==='health'){rounded(ctx,-16,-11,32,22,4,'#127e62','#81ffd9');rect(ctx,-3,-8,6,16,'#fff');rect(ctx,-8,-3,16,6,'#fff')}else if(item.kind==='gun'){
   const w=config.weapons[item.weapon];
   drawGun(ctx,w,-(gunBounds[item.weapon][0]+gunBounds[item.weapon][1])*.32,0,.64);
  }else canister(ctx,item.kind,0,0,.65);ctx.restore()}
 for(const d of state.devices||[]){
  if(d.x<left-90||d.x>right+90||d.y<top-90||d.y>bottom+90)continue;
  if(d.cloud){
   const t=performance.now()*.002;
   for(let j=0;j<12;j++){
    const a=2.4*j+t*.35,r=60*Math.sqrt(j/12);
    glow(ctx,d.x+Math.cos(a)*r,d.y+Math.sin(a)*r,50+5*Math.sin(j+t),'#b1f34292')
   }
   ctx.beginPath();ctx.arc(d.x,d.y,d.charged?120:96,0,Math.PI*2);ctx.strokeStyle='#ceff6a99';ctx.lineWidth=1.5;ctx.stroke();continue
  }
  const color=config.equipment[d.kind]?.color||'#ffffff';
  ctx.save();ctx.translate(d.x,d.y);
  if(d.charged||d.time<.35)glow(ctx,0,0,19,color+'99');
  canister(ctx,d.kind,0,0,.4,['mine','timed'].includes(d.kind)?0:d.time*7);
  const digits=d.kind==='mine'&&d.armed?'ARMED':Math.max(0,d.time).toFixed(1);
  const fs=clip(10/(camScale||1),10,19);ctx.font='bold '+fs+'px sans-serif';ctx.textAlign='center';
  ctx.lineWidth=3;ctx.strokeStyle='#0c1429';ctx.strokeText(digits,0,-16);ctx.fillStyle=color;ctx.fillText(digits,0,-16);ctx.restore()
 }
  for(const e of state.effects||[])if(e.kind==='heal'){
  ctx.save();ctx.globalAlpha=Math.min(1,e.life*3);ctx.font='bold 15px sans-serif';ctx.fillStyle='#89ffbf';ctx.fillText('+'+e.heal,e.x-13,e.y-42-(.5-e.life)*60);ctx.restore()
 }else if(e.kind==='puff'){
   const k=clip(1-e.life*2,0,1);
   ctx.save();ctx.globalAlpha=(1-k)*.68;
   for(let j=0;j<6;j++){const a=j*2.4,r=e.radius*k*.65;oval(ctx,e.x+Math.sin(a)*r,e.y+Math.cos(a)*r-k*10,14+22*k,13+20*k,e.color)}
   ctx.restore()
 }else if(e.kind==='blast'){const progress=1-e.life/.55;ctx.save();ctx.globalAlpha=Math.max(0,1-progress);ctx.strokeStyle=e.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(e.x,e.y,Math.max(1,e.radius*progress),0,Math.PI*2);ctx.stroke();glow(ctx,e.x,e.y,e.radius*.7*progress,e.color+'44');
  for(let i=0;i<12;i++){
   const a=i*2.4,k=e.radius*progress*(.25+i*.045);
   glow(ctx,e.x+Math.cos(a)*k,e.y+Math.sin(a)*k-22*progress,12+e.radius*.28*(1-progress),i%2?'#ff7b29ce':'#ffdf80e0')
  }ctx.restore()}
}

const heatHits=new Map();
let nextYell=0;
let attackerCue=null;
function reactHit(e){
 if(e.target===state.voiceId&&e.owner&&e.owner!==e.target){
  const from=state.players.find(a=>a.voiceId===e.owner);
  if(from)attackerCue={x:from.x,y:from.y,id:from.id,until:performance.now()+1100}
 }
 const p=state.players.find(q=>q.voiceId===e.target);if(!p)return;
 const now=performance.now();
 if(e.burn)heatHits.set(p.id,now+530);
 const gain=perspective(e);
 if(p.hp>0&&cries&&now>nextYell&&(e.burn||e.head||e.damage>=14)&&gain>.18){
  nextYell=now+910;playFoley((p.person%24)*2+.03,.48,.97+(p.person%5)*.04,.35*gain,0,cries)
 }
 pan=0
}

function drawPilot(p){
 if(p.dead>0)return;
 ctx.save();ctx.translate(p.x,p.y);
 const f=flashMap.get(p.id);
 if(p.ground)oval(ctx,0,23,18,3,'#07152762');
 if(p.shield>0&&p.id==='you'){
  // Keep temporary invulnerability visible without drawing around the body.
  ctx.save();if(p.id!=='you')ctx.translate(-15,-1);
  poly(ctx,[[-18,-47],[-13,-49],[-8,-47],[-8,-42],[-13,-38],[-18,-42]],'#244a66','#9deaff',1.25);
  line(ctx,-13,-46,-13,-41,'#ccfbff',1.6);ctx.restore()
 }

 const side=pilotSide(p,shown.get('you'),state.mode);
 const teamSkin=p.zombie||side===0?null:side===1?'#82c98a':'#dc7777';
 {const g=config.weapons[p.weapon],aim=p.aim||0;
  ctx.save();
  rangerArt(ctx,{...p,teamSkin,matchLook:true,accent43:null},f?Math.min(2.6,f.life*33):0);ctx.restore();
  if(g&&!p.zombie){
    const m=ArenaPhysics.mount(aim,p.crouch,p.off!=null);
    if(p.id==='you'&&(g.evo||/sniper|marksman/i.test(g.kind))){
     line(ctx,m.x+m.dx*42,m.y+m.dy*42,m.x+m.dx*300,m.y+m.dy*300,g.paint+'88',1.3);
     oval(ctx,m.x+m.dx*300,m.y+m.dy*300,2.5,2.5,g.paint)
    }
    if(p.id==='you'&&touch.tracking){
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(aim);
      line(ctx,43,0,61,0,'#ffffff95',1.2);
      line(ctx,64,-3,67,0,'#ffffcc',1.65);line(ctx,64,3,67,0,'#ffffcc',1.65);ctx.restore()
    }
  }}
 ctx.restore();
}

// Relations are always relative to this phone's pilot. Team B and later
// squads see the same friendly cues as Team A. Outfits are cosmetic only.
function teamGame(mode){
 return mode==='teams'||mode==='tdm'||mode==='teamSurvival'||mode==='royal'
}
function pilotSide(q,self,mode){
 if(q.id==='you')return 0;
 return teamGame(mode)&&self?.team>=0&&q.team===self.team?1:2
}
const sideStyles=[
 {text:'YOU',edge:'#ffdd59',bg:'#422906',fill:'#ffce32'},
 {text:'ALLY',edge:'#64d6ff',bg:'#073574',fill:'#36f78e'},
 {text:'ENEMY',edge:'#ff8083',bg:'#85142c',fill:'#ff384e'}
];
function radarBadge(c,q,self,mode,s){
 const {x,y}=q,side=pilotSide(q,self,mode),color=sideStyles[side].fill;
 const points=side===0?[[x,y-s],[x+s,y],[x,y+s],[x-s,y]]:
   side===1?[[x-s,y-s],[x+s,y-s],[x+s,y+s],[x-s,y+s]]:
   [[x-s*1.16,y-s],[x+s*1.16,y-s],[x,y+s*1.24]];
 poly(c,points,color,'#041123',s*.39);
 if(side===1){line(c,x-s*.65,y,x+s*.65,y,'white',s*.38);line(c,x,y-s*.65,x,y+s*.65,'white',s*.38)}
 if(!side)oval(c,x,y,s*.31,s*.31,'#392405')
}
const labelBoxes=[];
function drawPilotTags(c,roster,self,mode,sc,tx,ty,w,h){
 for(const p of roster.values()){
  if(p.dead||p.zombie||pilotSide(p,self,mode)!==2)continue;
  oval(c,p.x,p.y-42,2.6/sc,2.6/sc,'#ff4657')
 }
}
