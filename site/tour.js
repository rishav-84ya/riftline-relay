for(let n=0;n<5;n++){const star=document.createElement("i");star.style.setProperty("--x",(28+n*17)+"%");star.style.setProperty("--delay",(-n*2.6)+"s");document.querySelector(".sky").append(star)}
const slides=[
 ['play','Monastery Run','Use the rooftops for cover and watch the VP meter as you fly.'],
 ['lobby','Pilot lobby','Choose a map, check your active objective or launch a match.'],
 ['practice','World Tour','Travel through 16 arenas. Look for arena modifiers like updrafts before you land.'],
 ['drills','Practice','Pick a drill and adjust match time and health before you start.'],
 ['kit','Character','Choose your outfit, change your callsign and save your look.'],
 ['guns','Armory','Compare damage, ammo and reload times. Choose a finish for each gun.']
]
const $=id=>document.getElementById(id)
let i=0,timer
function show(index){
 i=(index+slides.length)%slides.length
 const [file,title,caption]=slides[i]
 $('full').href=$('screen').src='/pixel/'+file+'.webp'
 $('screen').alt=title+' game screen'
 $('title').textContent=title
 $('caption').textContent=caption
 $('count').textContent='0'+(i+1)+' / 06'
 Array.from($('dots').children).forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
}
function animate(on){
 clearInterval(timer)
 timer=on?setInterval(()=>{if(!document.hidden)show(i+1)},5000):null
 $('auto').textContent=on?'Pause':'Play'
}
function pick(n){animate(false);show(n)}
slides.forEach((s,n)=>{
 const b=document.createElement('button')
 b.setAttribute('aria-label',s[1])
 b.onclick=()=>pick(n)
 $('dots').append(b)
})
$('prev').onclick=()=>pick(i-1)
$('next').onclick=()=>pick(i+1)
$('auto').onclick=()=>animate(!timer)
$('full').onfocus=()=>animate(false)
show(0)
animate(!matchMedia('(prefers-reduced-motion: reduce)').matches)
