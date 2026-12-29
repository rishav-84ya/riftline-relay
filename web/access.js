'use strict';
let pilotAlias='',playerPrefix='';
const accessStore='rift22.accounts';
async function pinCheck(pin,salt){
 const e=new TextEncoder();
 const base=await crypto.subtle.importKey('raw',e.encode(pin),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:e.encode(salt),iterations:600000,hash:'SHA-256'},base,256);
 return Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,'0')).join('')
}
function accounts(){return JSON.parse(localStorage.getItem(accessStore)||'[]')}
async function authenticate(name,pin,create){
 const list=accounts(),key=name.trim().toLowerCase(),user=list.find(r=>r.name.toLowerCase()===key);
 if(key.length<2||key.length>18)throw Error('Use 2 to 18 characters for your name.');
 if(create&&user)throw Error('That name exists. Sign in instead.');
 if(!create&&!user)throw Error('Choose an existing pilot or create a profile.');
 if(!/^[0-9]{6,12}$/.test(pin))throw Error('Enter a 6 to 12 digit PIN.');
 if(!globalThis.crypto?.subtle)throw Error('PIN support unavailable here. Guest play is available.');
 if(!create&&user.until>Date.now())throw Error('Too many tries. Wait 30 seconds.');
 if(create){
  const id=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const rec={id,name:name.trim(),check:await pinCheck(pin,id)};
  list.push(rec);localStorage.setItem(accessStore,JSON.stringify(list));return rec
 }
 if(await pinCheck(pin,user.id)!==user.check){
  user.tries=(user.tries||0)+1;
  if(user.tries>=5){user.until=Date.now()+30000;user.tries=0}
  localStorage.setItem(accessStore,JSON.stringify(list));throw Error('Incorrect PIN.')
 }
 user.tries=user.until=0;localStorage.setItem(accessStore,JSON.stringify(list));return user
}
async function enterWorld(account){
 pilotAlias=account.name;playerPrefix='rift22.'+account.id+'.';
 const access=document.getElementById('access');
 if(window.restorePilot44){
   window.restorePilot44();access.hidden=true;document.getElementById('lobby').hidden=false;return
 }
 for(const f of ['config','physics','engine','art','dam','operator','career','goals','play','controls','predict','direct','wire','cloud','lan','online','dashboard','interface']){
  await new Promise((ok,no)=>{
   const script=document.createElement('script');script.src='./'+f+'.js?v=290';script.onload=ok;script.onerror=()=>no(Error('Failed to load '+f));document.body.append(script)
  })
 }
 access.hidden=true;document.getElementById('lobby').hidden=false;resize()
}
function loginScreen(){
 const by=id=>document.getElementById(id),form=by('authForm'),message=by('authError'),choice=by('accountList');
 let busy=false;
 const rotate=()=>by('stage').classList.toggle('rotated',innerHeight>innerWidth);rotate();addEventListener('resize',rotate);
 function populate(){
 choice.replaceChildren();message.textContent='';busy=false;by('pilotName').value='';
 try{for(const r of accounts())choice.add(new Option(r.name,r.id))}catch{message.textContent='Local storage unavailable. Guest progress may be lost.'}
 choice.add(new Option('+ Create local profile','new'));choice.onchange=()=>{
  const create=choice.value==='new';
  by('pilotName').hidden=by('pinAgain').hidden=!create;by('authGo').textContent=create?'Create profile':'Sign in';
  by('pin').value=by('pinAgain').value='';by('pin').autocomplete=create?'new-password':'current-password'
 };choice.onchange();
 }
 populate();
 window.pickPilot44=()=>{populate();by('access').hidden=false;by('lobby').hidden=true;choice.focus()};
 async function submit(guest){
  if(busy)return;busy=true;message.textContent='Opening…';
  try{
   const create=choice.value==='new',pin=by('pin').value;
   if(!guest&&create&&pin!==by('pinAgain').value)throw Error('The two PINs must match.');
   const who=guest?{name:'Guest',id:'guest'}:await authenticate(create?by('pilotName').value:choice.selectedOptions[0].text,pin,create);
   by('pin').value=by('pinAgain').value='';await enterWorld(who)
  }catch(e){message.textContent=e.name==='QuotaExceededError'?'Storage full. Free space first.':e.message;busy=false}
 }
 form.onsubmit=e=>{e.preventDefault();submit(false)};by('guest').onclick=()=>submit(true)
}
loginScreen()
