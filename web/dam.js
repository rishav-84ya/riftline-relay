'use strict';
const worldSheets=[1,2,3].map(i=>{
 const img=new Image();
 img.onload=()=>{artCache.clear();worldSurface=null;
 if(typeof window.worldReady==='function')window.worldReady()};
 img.src='geo'+i+'.png';return img
});
let worldSurface=null;
function landscape(g,m,i,w=1800,h=960){
 const n=m.theme%8,im=worldSheets[m.theme>>3];g.save();
 if(!im.naturalWidth){rect(g,0,0,w,h,'#193041');g.restore();return}
 const a=im.naturalWidth/2,b=im.naturalHeight/4;
 g.drawImage(im,n%2*a+4,(n>>1)*b+4,a-8,b-8,0,0,w,h);
 g.restore()
}
function pattern(g,k,x,y,w,h){
 const img=worldSheets[2],a=img.naturalWidth/4;
 if(!a){rect(g,x,y,w,h,'#444f58');return}
 const sx=(k%4)*a+6,sy=(k>>2)*a+6,side=a-12;
 const cols=Math.max(1,Math.round(w/(k>=12?215:197))),rows=Math.max(1,Math.round(h/225));
 for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
  let cw=w/cols,ch=h/rows,sh=side;
  if(ch<cw*.54&&k!==13&&k!==15)sh=side*Math.max(.19,ch/cw);
  g.drawImage(img,sx,sy,side,sh,x+j*cw,y+r*ch,cw+.3,ch+.3)
 }
}
function buildScene(m,res=m.width){
 const c=canvasOf(res,res/2),g=c.getContext('2d'),n=m.theme,R=rng(315+n);
 g.scale(res/m.width,res/m.width);const ln=(...a)=>line(g,...a),box=(...a)=>rect(g,...a),shape=(...a)=>poly(g,...a);
 // Structural trim stays behind the collision faces and flight lanes.
 for(const [x,y,w,h,k] of m.structures){
  if(k==='arch'){
   g.beginPath();g.moveTo(x+84,y);g.lineTo(x+w-84,y);g.lineTo(x+w-84,y+h-10);
   g.bezierCurveTo(x+w-84,y-20,x+84,y-20,x+84,y+h-10);g.closePath();
   g.fillStyle=['#872f25','#8d5236','#b84234','#c78c4e'][n%4];g.fill();g.strokeStyle='#251e2e';g.lineWidth=4;g.stroke();
   for(let t=0;t<5;t++)ln(x+w*.5+(t-2)*16,y,x+w*.5+(t-2)*19,y+23,'#f6c686',3)
  }else{
   box(x,y,w,h,'#142337da');for(let j=x+23;j<x+w-15;j+=74){
    ln(j,y,j,y+h,'#435370',5);ln(j,y+15,j+29,y+15,'#edba6f',4);
    ln(j,y+h-10,j+27,y+h-10,'#62e2df',2)
   }
  }
 }
 // Room recesses are passable. Inked foreground edges are solid.
 for(const [x,y,w,h,k] of m.rooms){
  pattern(g,k,x,y,w,h);box(x,y,w,h,'#0a1526a6');
  for(let z=x+55;z<x+w-35;z+=64){box(z,y+52,26,45,'#0a1622');box(z+3,y+55,20,38,'#eebc6f95');box(z+10,y+55,4,38,'#121e29')}
  box(x,y+145,w,20,'#121a299e')
 }
 for(const [x,y,w,h,k] of m.platforms){
  if(y+h>=m.height-60||k===12||k===14||w<100||m.rooms.some(a=>a[0]===x&&a[2]===w))continue;
  if(k===13){for(const a of [x+6,x+w-6]){ln(a,0,a,y,'#242e35',5);ln(a,0,a,y,'#91998f',1.4)}continue}
  if(k===10||k===15){
   for(let a of [x+6,x+w-6])ln(a,y,a,y-31,'#2f2433',6);
   for(let j=0;j<20;j++){
    let at=t=>[x+6+(w-12)*t,y-31+18*Math.sin(t*Math.PI)];
    ln(...at(j/20),...at((j+1)/20),'#292236',3)
   }
  }else if([8,9,11].includes(k)){
   for(let a=x+6;a<x+w-32;a+=37)shape([[a,y+h-4],[a+19,y+h+7+R()*18],[a+38,y+h-5]],k===11?'#67bfe5':'#453442')
  }
 }

 for(const [x,y,w,h,k] of m.platforms){
  if(w===m.width||w<125||y+h<(m.height-60)||k>7)continue;
  const a=x+26;ln(a,y-55,a,y,'#151e22',3);ln(a-9,y-49,a+14,y-49,'#202a30',2);
  if([4,5,6].includes(k)){box(x+w-67,y-22,52,22,'#43474a');for(let b=0;b<4;b++)box(x+w-61,y-19+4*b,41,2,'#24292b')}
 }
 if([0,1,2,3,6,11,12,15].includes(n)){
  const A=m.platforms[1],B=m.platforms.find(a=>a[0]>1150&&a[2]>100)||m.platforms.at(-2);
  const x1=A[0]+26,x2=B[0]+B[2]-21;
  let last;
  for(let j=0;j<=68;j++){
   let t=j/68,x=x1+(x2-x1)*t,y=A[1]*(1-t)+B[1]*t-49+93*Math.sin(t*Math.PI);
   if(last)ln(...last,x,y,'#282223',2);last=[x,y];
   if(n===1||n===3||n===11)shape([[x,y],[x+14,y],[x+12,y+17],[x-3,y+13]],['#e15b34','#e8c447','#25689a','#e2e8df','#148773'][j%5]);
   if(!(j%5)&&[0,2].includes(n)){ln(x,y,x,y+10,'#372322',1);oval(g,x,y+17,7,10,'#ae3826');oval(g,x,y+17,4,9,'#ff8652')}
  }
 }
 for(const [x,y,w,h,k] of m.platforms){
  const rock=[8,9,11].includes(k);
  g.save();
  if(rock&&w<m.width){
   g.beginPath();g.moveTo(x,y+7);g.lineTo(x+9,y);
   for(let a=x+14;a<x+w-12;a+=13)g.lineTo(a,y+R()*3);
   g.lineTo(x+w-10,y);g.lineTo(x+w,y+8);g.lineTo(x+w,y+h-5);g.lineTo(x+w-6,y+h);g.lineTo(x,y+h);g.closePath();g.clip()
  }
  pattern(g,k,x,y,w,h);
  const shadeG=g.createLinearGradient(x,y,x+w,y);shadeG.addColorStop(0,'#090e1b58');shadeG.addColorStop(.06,'#ffffff09');shadeG.addColorStop(.82,'#0000000c');shadeG.addColorStop(1,'#08121c72');box(x,y,w,h,shadeG);
  box(x,y,w,h,shade(g,x,y,w,h,'#07132205','#0413226a'));box(x,y,w,4,k===11?'#edfcff':rock?'#c8ac84':'#c3b49b');
  box(x,y+4,w,5,'#080e18a3');g.restore();
  g.strokeStyle='#192237';g.lineWidth=3;g.strokeRect(x+1,y+1,w-2,h-2);
  if(k<4&&w<900&&w>100){
   const color=['#3e3434','#4f2b22','#242838','#ab753b'][k];
   shape([[x-13,y-6],[x+9,y-3],[x+w-9,y-3],[x+w+13,y-6],[x+w+6,y+6],[x-6,y+6]],color);
   for(let a=x;a<x+w;a+=9)ln(a,y-2,a+2,y+4,'#ffe7bb69',2)
  }
  if(k===9&&n===9)for(let j=0;j<16;j++){
   const a=x+R()*w;for(let q=0;q<3;q++)oval(g,a+R()*9,y+q*7,6,5,'#446133')
  }
  if(k===11)for(let a=x+9;a<x+w-9;a+=12)oval(g,a,y+2,10,2+R()*4,'#deeff5');
 }
 return c
}
function surface(m){
 if(!worldSurface||worldSurface.theme!==m.theme||worldSurface.canvas.width!==Math.min(m.width,3072))worldSurface={theme:m.theme,canvas:buildScene(m,Math.min(m.width,3072))};
 return worldSurface.canvas
}
function makeTerrain(m,i,w=640){
 return buildScene(m,w)
}
function decks(g,m,l,u,w,h){
 const img=surface(m),scale=img.width/m.width;
 g.drawImage(img,l*scale,u*scale,w*scale,h*scale,l,u,w,h);
 for(const [x,y,a,b,k,offset] of m.zones){
  if(x>l+w||y>u+h||x+a<l||y+b<u)continue;
  const beat=ArenaPhysics.pulse(state.time,offset),active=beat<1.35,warning=beat<2.45;
  const c=k==='ice'?'#bffaff':k==='mud'?'#b6db74':k==='sand'?'#ffd778':k==='surge'?(active?'#ff5a47':warning?'#ffcf56':'#94a7c6'):'#60ffda';
  const phase=worldPrefs.motion?(1-beat%1):.5;
  g.save();rect(g,x,y,a,b,c+(k==='surge'&&active?'46':'20'));
  line(g,x,y+b-3,x+a,y+b-3,c,5);
  if(k==='lift'||k==='gust'){
   g.globalAlpha=k==='lift'&&beat>=3.5?.22:.93;
   for(let j=0;j<4;j++){
    let off=(j+phase)/4;
    g.save();g.translate(x+a*(k==='lift'?.5:beat<3?off:1-off),y+b*(k==='lift'?1-off:.5));
    if(k==='gust')g.rotate(beat<3?1.57:-1.57);
    line(g,-11,4,0,-5,c,3);line(g,0,-5,11,4,c,3);g.restore()
   }
  }else if(k==='surge'){
   for(let j=0;j<7;j++){
    let ax=x+j*a/7;
    if(active)line(g,ax,y+b-4,ax+11,y+12+17*Math.sin(phase*6+j*2),c,4);
    line(g,ax,y+b-4,ax+15,y+b-18,c,4)
   }
   g.font='bold 14px Arial';g.fillStyle=c;g.textAlign='center';g.fillText(active?'LIVE':warning?'! ARC !':'ARC  '+Math.ceil(beat-1.35),x+a/2,y-4)
  }else for(let j=0;j<6;j++)line(g,x+7+j*29,y+23,x+21+j*29,y+9,c,2);
  g.restore()
 }
}
function vaultFX(g,now,l,u,w,h){
 if(!worldPrefs.motion)return;
 const n=map.theme,snow=n===13||n===14||n===1;
 if(!snow&&n!==2&&n!==9&&n!==10)return;
 for(let i=1;i<=32;i++){
  let a=(i*367+now*.015+Math.sin(i+now*.001)*18)%map.width,b=(i*239+now*(.025+i%5*.006))%map.height;
  if(a>l&&a<l+w&&b>u&&b<u+h)oval(g,a,b,snow?1.9:4,1.7,snow?'#ffffffb0':n===2?'#ffc6d5bf':'#d5c670b3')
 }
}
function bearing(g,p,cw,ch,sc,x,y){
 if(!worldPrefs.bearing||p.dead)return;
 const now=performance.now(),recent=attackerCue&&now<attackerCue.until?attackerCue:null;
 if(recent){
  const ax=recent.x*sc+x,ay=recent.y*sc+y;
  if(ax<14||ax>cw-14||ay<18||ay>ch-14){
   const dir=Math.atan2(recent.y-p.y,recent.x-p.x);
   const dist=Math.min(cw,ch)*.21;
   const sx=clip(p.x*sc+x+Math.cos(dir)*dist,22,cw-22);
   const sy=clip(p.y*sc+y+Math.sin(dir)*dist,22,ch-22);
   g.save();g.translate(sx,sy);g.rotate(dir);g.globalAlpha=Math.min(1,(recent.until-now)/260);
   for(let j=0;j<2;j++){
    poly(g,[[9,-9],[18,0],[9,9],[3,9],[12,0],[3,-9]],j?'#ff4c36':'#ffce5c','#341624',1.6);g.translate(-10,0)
   }
   g.restore();return
  }
 }
 let q=null,best=Infinity;
 for(const a of state.players){
  if(a.dead||a.id===p.id||p.team>=0&&a.team===p.team&&state.mode!=='solo')continue;
  const d=(a.x-p.x)**2+(a.y-p.y)**2;
  if(d<best){best=d;q=a}
 }
 if(!q)return;
 const sx=q.x*sc+x,sy=q.y*sc+y;
 if(sx>=12&&sx<cw-12&&sy>=12&&sy<ch-12)return;
 const angle=Math.atan2(q.y-p.y,q.x-p.x),v=Math.min(cw,ch)*.17;
 g.save();g.translate(p.x*sc+x,p.y*sc+y);g.rotate(angle);g.translate(v,0);
 poly(g,[[9,0],[-6,-7],[-3,0],[-6,7]],'#ff775f','#300e16',2);g.restore()
}
