'use strict';
const root=require('node:path').resolve(__dirname,'..');
function client(name){return require('node:fs').readFileSync(require('node:path').join(root,'client',name+'.js'),'utf8')}
const netCode=client('sync'),poseCode=client('pose'),uiCode=client('ui');
function patch(files) {
  const [lan,online,play]=['assets/lan.js','assets/online.js','assets/play.js'];
  function swap(file,before,after){
    const src=files[file];
    if(!src||src.split(before).length!==2)throw Error('Expected one v36 anchor in '+file+' for '+before.slice(0,62));
    files[file]=src.replace(before,()=>after)
  }
  swap(lan,"RELAY+pin+'?role=host'","RELAY+pin+'?role=host&wire=2'");
  swap(lan,'const {from,msg}=JSON.parse(e.data),{rid,body}=JSON.parse(msg);',
    "if(e.data[0]==='@'&&e.data[37]==='\\n'){const {rid,body}=JSON.parse(e.data.slice(38));const answer=window.receiveLan(body);ws.send(e.data.slice(0,38)+JSON.stringify({rid,body:answer}));return}\n"+
    'const {from,msg}=JSON.parse(e.data),{rid,body}=JSON.parse(msg);');
  const tag="if(d.action==='sync'){";
  swap(lan,tag,tag+`
   const gated=Number.isSafeInteger(d.riftTag)&&!local&&r.stage==='playing'&&d.round===r.round;
   if(gated&&p.lastRiftTag>=d.riftTag&&p.lastRiftRound===r.round){
     d={...d,round:null,input:{},echo:null}
   }else if(gated){p.lastRiftTag=d.riftTag;p.lastRiftRound=r.round}
   const stamps=p.riftStamps||(p.riftStamps=[]);`);
  swap(lan,'p.stamp&&d.echo===p.stamp','p.stamp&&stamps.includes(d.echo)');
  swap(lan,'now-p.stamp-Math.min(65','now-d.echo-Math.min(65');
  swap(lan,'p.stamp=now;','p.stamp=now;stamps.push(now);if(stamps.length>20)stamps.shift();');
  swap(online,'function arrive(r,v){',`function arrive(r,v){
 if(v.state)window.RiftRate.update();
 if(v.phase==='waiting'){r.net36=null;window.RiftRate.panel($('launch'))}`);
  swap(online,'async function syncRoom(r){',netCode+'\n'+poseCode+`
async function syncRoom(r){`);
  swap(online,'if(r!==room||r.inFlight)return;',`if(r!==room||r.inFlight)return;
 if(gameSession?.online&&!r.host&&!r.starting&&r.latest&&!r.latest.winner){
   return riftTick(r)
 }
 r.net36=null;`);
  swap(online,"if(room.inFlight)room.urgent=true;", "if(room.net36){room.urgent=true;scheduleSync(room,0);return}\n if(room.inFlight)room.urgent=true;");
  const key='const old=r.baseline?.get(q.id)||';
  swap(online,key,`const sample=riftPose(r,q,now);
   if(sample){
     ArenaPhysics.slide(p,sample.x-p.x,sample.y-p.y,map.platforms);
     if((p.x-sample.x)**2+(p.y-sample.y)**2>6400){p.x=q.x;p.y=q.y}
     p.vx=q.vx;p.vy=q.vy;p.ground=q.ground;
     p.stride=sample.stride;p.aim=sample.aim;return p
   }
   `+key);
  files[online]+='\n'+uiCode+'\n';
  const frame=/function frame\(now\)\s*\{\s*requestAnimationFrame\(frame\);/.exec(files[play]);
  if(!frame)throw Error('Unexpected render loop');
  swap(play,frame[0],frame[0]+'\n if(window.RiftRate&&!window.RiftRate.frame(now,gameSession?.online))return;');
  const menu="$('pauseTitle').textContent=remote?";
  swap(play,menu,`if(remote)window.RiftRate?.panel($('pauseTitle'));
 const riftBox=$('pauseTitle').parentElement.querySelector('.riftRate36');
 if(riftBox)riftBox.style.display=remote?'flex':'none';
 `+menu);
  for(const file of [lan,online,play])new (require('node:vm').Script)(files[file],{filename:file});
  return files
}
function probe(){
  if(typeof WebSocket==='undefined')throw Error('Use Node.js 22.4 or newer with WebSocket enabled');
  const random=require('node:crypto'),token=random.randomUUID();
  const url='wss://riftline-relay.officialtips527.workers.dev/room/'+random.randomInt(100000,1000000);
  let host,guest,timer,done=false;
  const samples=[],sent=new Map();
  function stop(reason){
    if(done)return;
    done=true;clearInterval(timer);clearTimeout(timeout);
    for(const connection of [guest,host])if(connection)connection.close();
    if(reason){console.error(reason);process.exitCode=1}
    if(samples.length){
      samples.sort((a,b)=>a-b);
      const percentile=f=>Math.round(samples[Math.ceil(f*samples.length)-1]);
      console.log('Echo replies',samples.length,'/ 60. Median',percentile(.5),'ms. P95',percentile(.95),'ms.')
    }
  }
  const timeout=setTimeout(()=>stop('Test timed out'),20000);
  function monitor(ws){
    ws.onerror=()=>stop('Connection failed. Check connection or retry with a fresh random PIN.');
    ws.onclose=()=>stop('Room closed before the test finished');
    return ws
  }
  host=monitor(new WebSocket(url+'?role=host'));
  host.onmessage=e=>{
    try{
      const {from,msg}=JSON.parse(e.data),q=JSON.parse(msg);
      if(q.token===token&&sent.has(q.id)){
        host.send(JSON.stringify({to:from,msg:JSON.stringify({...q,payload:'0'.repeat(2048)})}))
      }
    }catch{}
  };
  host.onopen=()=>{
    guest=monitor(new WebSocket(url));
    guest.onopen=()=>{
      let id=0;
      timer=setInterval(()=>{
        if(guest.readyState!==1||done)return;
        sent.set(++id,performance.now());
        guest.send(JSON.stringify({token,id}));
        if(id===60)clearInterval(timer)
      },50)
    };
    guest.onmessage=e=>{
      try{
        const m=JSON.parse(e.data);
        if(m.token!==token||!sent.has(m.id)||m.payload?.length!==2048)return;
        samples.push(performance.now()-sent.get(m.id));sent.delete(m.id);
        if(samples.length===60)stop()
      }catch{}
    }
  }
}
if(require.main!==module){module.exports={patch}}else if(process.argv[2]==='--probe'){probe()}else{
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const [apk,buildTools,keystore,alias]=process.argv.slice(2);
if(!apk)throw Error('Pass v36 APK path. Optional signing arguments are Build Tools folder, keystore and alias.');
const dir=fs.mkdtempSync(path.resolve('Riftline36-test-'));
console.log('Working directory',dir);
function run(program,args){
  const r=cp.spawnSync(program,args,{stdio:'inherit',shell:false});
  if(r.error)throw r.error;
  if(r.status!==0)throw Error(program+' failed, stopping')
}
function python(mode){
  const win=process.platform==='win32';
  run(win?'py':'python3',[...(win?['-3']:[]),'-I',path.join(__dirname,'apk.py'),mode,path.resolve(apk),root,dir])
}
python('inspect');
for(const file of ['worker.js','accounts.js'])run(process.execPath,['--check',path.join(root,file)]);
const files={};
for(const name of ['lan.js','online.js','play.js']){
  files['assets/'+name]=fs.readFileSync(path.join(dir,name),'utf8');
}
if(!files['assets/lan.js'].includes('riftline-relay.officialtips527.workers.dev/room/'))throw Error('Review relay endpoint');
patch(files);
for(const [name,src] of Object.entries(files))fs.writeFileSync(path.join(dir,path.basename(name)),src);
python('build');
if(buildTools&&keystore&&alias){
  const align=path.resolve(buildTools,process.platform==='win32'?'zipalign.exe':'zipalign');
  const jar=path.resolve(buildTools,'lib','apksigner.jar');
  const unsigned=path.join(dir,'unsigned.apk'),aligned=path.join(dir,'aligned.apk'),signed=path.join(dir,'Riftline36-network-test.apk');
  run(align,['4',unsigned,aligned]);
  run('java',['-jar',jar,'sign','--ks',path.resolve(keystore),'--ks-key-alias',alias,'--out',signed,aligned]);
  run(align,['-c','4',signed]);
  run('java',['-jar',jar,'verify','--verbose','--print-certs',signed]);
  console.log('Signed test build',signed)
}else console.log('Unsigned test build only. Supply signing arguments for an installable build.');
}
