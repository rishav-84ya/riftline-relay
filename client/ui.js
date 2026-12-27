window.RiftRate=(()=>{
  let cap=60,stats=false,deadline=0,frames=0,updates=0,begin=0,readout;
  try{
    const saved=Number(localStorage.getItem('rift.fps36')||60);
    if([0,30,45,60,90,120].includes(saved))cap=saved;
    stats=localStorage.getItem('rift.stats36')==='1'
  }catch{}
  let pilot=null,busy=false;
  const accountURL="https://riftline-relay.officialtips527.workers.dev/v1/account/";
  function showPanel(){
    if(document.getElementById("rift-panel36"))return;
    const dialog=document.createElement('dialog');
    dialog.id='rift-panel36';
    dialog.style.cssText='color-scheme:dark;position:fixed;inset:0;margin:auto;padding:0;width:min(640px,94vw);height:fit-content;max-width:94vw;max-height:88vh;border:1px solid #3b5366;border-radius:18px;background:#0a1522;color:#fff;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;box-sizing:border-box';
    const root=document.createElement('div');
    dialog.setAttribute('aria-label','Match settings');
    dialog.append(root);
    const view=root.attachShadow({mode:"open"});
    view.innerHTML='<style>'+
      '*{box-sizing:border-box} :host{font:15px/1.45 system-ui,sans-serif;color:#edf5ff;text-align:left;text-transform:none;letter-spacing:0;display:block} '+
      'header,footer,.line{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap} header,section{padding:14px 18px} '+
      'header{border-bottom:1px solid #27384c;background:#102237;position:sticky;top:0;z-index:1} h2,h3,p{margin:0} h2{font-size:19px} h3{font-size:16px} p{color:#b3c6da;font-size:13px;margin:5px 0 10px} '+
      'main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)} section+section{border-left:1px solid #24394e} '+
      '@media(max-width:540px){main{display:block}section+section{border-top:1px solid #24394e;border-left:0}} '+
      'button,input,select{font:inherit;min-height:44px;border-radius:10px;border:1px solid #41546b;background:#14263b;color:inherit;padding:8px 12px;max-width:100%;min-width:0;touch-action:manipulation} '+
      'select,input[type=password],textarea{display:block;width:100%;margin:7px 0 12px} label{display:flex;gap:8px;align-items:center;flex-wrap:wrap} input[type=checkbox]{accent-color:#4fe4d0;width:20px} '+
      'button{font-weight:650;cursor:pointer} button.primary{background:#5ee6c7;color:#052422;border-color:#5ee6c7} button:disabled{opacity:.6} '+
      'textarea{font:14px/1.5 monospace;background:#14263b;color:#fff;resize:none;word-break:break-all;user-select:text;border:1px solid #617c95;border-radius:8px;padding:8px} '+
      '[hidden]{display:none!important}output{display:block;overflow-wrap:anywhere;color:#78e4d3;margin-top:10px;font-size:13px} :focus-visible{outline:2px solid #fbc665;outline-offset:2px} '+
      '</style><header><h2>Match settings</h2><button id="done">Done</button></header><main>'+
      '<section><h3>Frame rate</h3><p>Choose high FPS for better gameplay. Your screen sets the maximum.</p>'+
      '<select id="cap" aria-label="Frame rate"></select><label><input type="checkbox" id="stats">Show match stats</label>'+
      '<p>See FPS, game updates and round-trip time when space is available.</p></section>'+
      '<section><h3>Pilot account</h3><p id="intro">Guest play is always available. Create a pilot or use your private pilot key.</p>'+
      '<div id="signedOut"><input type="password" id="key" placeholder="Pilot key" aria-label="Private pilot key" autocomplete="off" maxlength="64">'+
      '<footer><button class="primary" id="login">Sign in</button><button id="signup">Create pilot</button></footer></div>'+
      '<div id="signedIn" hidden><div id="save" hidden><p>Save this key privately now. It is shown once and gives access to your pilot.</p>'+
      '<textarea id="secret" readonly rows="4" aria-label="New private pilot key"></textarea><button id="copy">Copy key</button></div>'+
      '<footer><button id="use">Use pilot name</button><button id="logout">Sign out</button></footer></div>'+
      '<output id="note" role="status"></output></section></main>';
    const el=id=>view.getElementById(id);
    for(const x of [30,45,60,90,120,0])el('cap').add(new Option(x?x+' FPS':'Display max',String(x)));
    el('cap').value=String(cap);el('stats').checked=stats;
    el('cap').onchange=()=>{cap=+el('cap').value;deadline=0;try{localStorage.setItem('rift.fps36',cap)}catch{}};
    el('stats').onchange=()=>{stats=el('stats').checked;if(readout)readout.hidden=true;try{localStorage.setItem('rift.stats36',stats?'1':'0')}catch{}};
    function render(){
      if(pilot&&pilot.expires<=Date.now())pilot=null;
      el('signedIn').hidden=!pilot;el('signedOut').hidden=!!pilot;
      el('use').disabled=!!gameSession||!!room;
      el('intro').textContent=pilot?'Pilot '+pilot.id.slice(0,8)+' · signed in on this device. Choose your name before joining.':'Guest play is always available. Create a pilot or enter your private pilot key.';
    }
    async function account(action){
      if(busy)return;
      const key=action==='login'?el('key').value.trim():pilot?.session;
      if(action==='login'&&!/^[a-f0-9]{64}$/.test(key)){el('note').textContent='Enter all 64 characters of your pilot key.';return}
      busy=true;el('note').textContent='Connecting…';
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9500);
      try{
        const headers={'X-Rift-Client':'36'};
        if(key)headers.Authorization='Bearer '+key;
        const res=await fetch(accountURL+action,{method:'POST',headers,credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
        if(!res.headers.get('content-type')?.includes('application/json'))throw Error('service');
        const data=await res.json();
        if(!res.ok){el('note').textContent=data.error||'Request failed';return}
        el('key').value='';el('secret').value=data.key||'';el('save').hidden=!data.key;
        pilot=action==='logout'?null:{id:data.id,session:data.session,expires:data.expires};
        render();el('note').textContent=pilot?'Signed in.':'Signed out.';
      }catch{el('note').textContent='Account service unavailable. You can still play as a guest.'}
      finally{clearTimeout(timer);busy=false}
    }
    for(const kind of ['signup','login','logout'])el(kind).onclick=()=>account(kind);
    el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('secret').value);el('note').textContent='Key copied. Keep it private.'}catch{el('secret').select();el('note').textContent='Select and copy the key.'}};
    el('use').onclick=()=>{if(!pilot||room||gameSession)return;const name=document.getElementById('name');if(name){name.value='Pilot-'+pilot.id.slice(0,8);name.dispatchEvent(new Event('input',{bubbles:true}));el('note').textContent='Pilot name applied.'}};
    el('done').onclick=()=>{if(!busy)dialog.close()};
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
    dialog.onclose=()=>{el('secret').value=el('key').value='';dialog.remove()};
    for(const type of ['pointerdown','touchstart','keydown','click'])dialog.addEventListener(type,e=>e.stopPropagation());
    render();document.body.append(dialog);dialog.showModal()
  }
  function panel(target){
    if(!target?.parentElement||target.parentElement.querySelector('.riftRate36'))return;
    const btn=document.createElement('button');
    btn.type='button';btn.className='riftRate36';
    btn.textContent='Pilot · FPS';
    btn.style.cssText='position:static;align-items:center;justify-content:center;display:inline-flex;flex:0 1 auto;align-self:center;min-width:0;max-width:100%;min-height:44px;height:auto;white-space:normal;padding:6px 12px;line-height:1.2;font:600 14px system-ui;color:#74efcf;background:#102539;border:1px solid #447a79;border-radius:12px;box-sizing:border-box;transform:none;touch-action:manipulation';
    btn.onclick=e=>{e.stopPropagation();showPanel()};
    target.before(btn)
  }
  function place(node){
    if(document.getElementById('rift-panel36')||paused){node.hidden=true;return}
    node.hidden=false;
    const w=node.offsetWidth,h=node.offsetHeight;
    const blocks=Array.from(document.querySelectorAll('button,select,input,[role=button],[id*="score" i],[id*="stick" i],[id*="minimap" i],#netStatus,#roundBanner,#mapLabel,[id*="health" i],[id*="timer" i],[id*="ammo" i]'))
      .map(x=>x.getBoundingClientRect()).filter(b=>b.width&&b.height);
    for(const y of [10,innerHeight-h-10,38,innerHeight-h-38]){
      for(const x of [(innerWidth-w)/2,12,innerWidth-w-12]){
        if(x<8||x+w>innerWidth-8||y<8||y+h>innerHeight-8)continue;
        if(blocks.some(b=>b.left<x+w+5&&b.right>x-5&&b.top<y+h+5&&b.bottom>y-5))continue;
        node.style.left=x+'px';node.style.top=y+'px';return
      }
    }
    node.hidden=true
  }
  function frame(now,online){
    if(!online){
      if(readout)readout.hidden=true;
      deadline=begin=frames=updates=0;return true
    }
    if(readout&&(paused||document.getElementById('rift-panel36')))readout.hidden=true;
    if(cap&&now+.8<deadline)return false;
    const step=cap?1000/cap:0;
    deadline=(deadline&&now-deadline<step?deadline:now)+step;
    if(stats){
      if(!begin)begin=now;
      frames++;
      if(now-begin>=1000){
        if(!readout){
          readout=document.createElement('div');
          readout.style.cssText='position:fixed;z-index:9999;top:2px;left:50%;pointer-events:none;color:#acffdc;background:#0d182de0;font:bold 11px monospace;padding:3px 7px;white-space:nowrap;border-radius:6px';
          document.body.append(readout)
        }
        const k=1000/(now-begin);
        readout.hidden=false;
        readout.textContent=Math.round(frames*k)+' FPS | '+Math.round(updates*k)+' updates/s | '+(room?.host?'Host':Math.round(room?.rtt||0)+' ms RTT');
        place(readout);frames=updates=0;begin=now
      }
    }else {begin=frames=updates=0}
    return true
  }
  function mount(){
    const name=document.getElementById('name');
    if(name)panel(name.closest('label')||name);
    window.addEventListener('resize',()=>{if(readout&&!readout.hidden)place(readout)});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  return {panel,frame,update(){updates++}}
})();
