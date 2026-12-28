'use strict';
// Values are local to the selected pilot. Server limits remain unchanged.
window.ArenaTune=(()=>{
 const specs=[
  ['speed','Movement speed',55,140],['response','Stick response',45,170],
  ['flight','Jetpack thrust',65,130],['turn','Aim response',40,170],
  ...[2,4,6,8].map(n=>['aim'+n,n+'× aim',40,170])
 ];
 const values={},inputs=[],saved=read('tuning42',{})||{};
 for(const [key,name,min,max] of specs){
  const row=document.createElement('label'),title=document.createElement('strong'),out=document.createElement('output'),el=document.createElement('input');
  title.textContent=name;el.type='range';el.min=min;el.max=max;el.step=5;
  el.id='tune-'+key;el.setAttribute('aria-label',name);
  el.value=Number.isFinite(saved[key])?saved[key]:100;
  const sync=()=>{values[key]=+el.value;out.value=el.value+'%';el.style.setProperty('--fill',100*(el.value-min)/(max-min)+'%')};
  sync();el.oninput=()=>{sync();save('tuning42',values)};
  row.append(title,out,el);$('sliders42').append(row);inputs.push(el)
 }
 $('reset42').onclick=()=>{for(const el of inputs){el.value=100;el.oninput()}};
 for(const label of all('#settings .prefs label')){
  const field=label.querySelector('input,select'),id=field.id||field.dataset.pref;
  const dest=['bots','skill','infinite','flight','minutes','frags','gunsMax'].includes(id)?'rules42':
    ['quality','motion','look','sfx','voice','shake','fps','meter','zoom'].includes(id)?'video42':'actions42';
  $(dest).append(label)
 }
 $('actions42').prepend($('editSettings'));
 $('info42').append($('installApp'));
 const options=document.createElement('label');
 options.innerHTML='Quick switch<select id="swap42"><option value="last">Last weapon</option><option value="cycle">Next slot</option></select>';
 const swap=options.querySelector('select');
 swap.value=read('swap42','last');swap.onchange=()=>save('swap42',swap.value);
 $('actions42').prepend(options);
 const cap=$('cap42');
 for(const n of [-1,30,45,60,90,120,0])cap.add(new Option(n===-1?'Auto · Adaptive':n?n+' FPS':'Display max',n));
 cap.onchange=()=>RiftRate.setCap(+cap.value);
 const tabs=all('[data-pane]');
 for(const b of tabs)b.onclick=()=>{
  cap.value=RiftRate.getCap();
  for(const t of tabs){$(t.dataset.pane).hidden=t!==b;t.classList.toggle('active',t===b)}
 };
 tabs[0].click();
 document.querySelector('[data-page=settings]').addEventListener('click',()=>cap.value=RiftRate.getCap());
 return {profile(base,step){
  const response=values.response/100,aimGain=values.turn*(values['aim'+step]||100)/10000;
  return {...base,top:Math.min(1,base.top*values.speed/100),
   edge:Math.min(1,base.edge/Math.sqrt(response)),moveTau:base.moveTau/response,
   lift:Math.min(1,base.lift*values.flight/100),tau:clip(base.tau/aimGain,.009,.14),
   slop:clip(base.slop/Math.sqrt(aimGain),.002,.025)}
 },cycle:()=>swap.value==='cycle'}
})();
