'use strict';
// Discover and authenticate with the existing room PIN over LAN or Relay. Negotiate
// a data-only connection over that session without external signalling servers.
const DirectLAN=(()=>{
 let guest;
 const hosts=new Map();
 const valid=s=>typeof s==='string'&&s.length<=8192&&s.startsWith('v=0')&&
   s.includes('m=application ')&&!/\nm=(audio|video)/.test(s);
 const ready=link=>link?.dc?.readyState==='open'&&!link.closed;
 function close(link){
   if(!link||link.closed)return;
   link.closed=true;clearTimeout(link.timer);
   try{link.dc?.close();link.pc.close()}catch{}
 }
 function clear(){
   close(guest);guest=null;
   for(const link of hosts.values())close(link);
   hosts.clear()
 }
 function create(wan=false){
   // STUN only helps find a reachable address. No media tracks, TURN
   // credentials, or third-party relay. Local-only matches never use it.
   const iceServers=wan?[{urls:'stun:stun.cloudflare.com:3478'}]:[];
   const pc=new RTCPeerConnection({iceServers,bundlePolicy:'max-bundle'});
   const link={pc,wan};
   link.timer=setTimeout(()=>{if(!ready(link))close(link)},11000);
   pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')close(link)};
   return link
 }
 async function local(link,description){
   const pc=link.pc;
   await pc.setLocalDescription(description);
   if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
     const t=setTimeout(resolve,link.wan?2350:1250);
     pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);resolve()}}
   });
   if(link.closed)return;
   const s=pc.localDescription.sdp;
   if(!valid(s)||!s.includes('a=candidate:'))return close(link);
   link.sdp=s
 }
 async function start(wan=false){
   if(typeof RTCPeerConnection!=='function')return;
   let link;
   try{
     link=guest=create(wan);
     const dc=link.dc=link.pc.createDataChannel('rift38',{ordered:false,maxRetransmits:0});
     dc.onopen=()=>{link.last=performance.now()};
     dc.onmessage=e=>{
       if(link.closed||link!==guest||typeof e.data!=='string')return;
       const i=e.data.indexOf('\n');
       if(i<1)return;
       link.last=performance.now();
       window.lanReply(Number(e.data.slice(0,i)),e.data.slice(i+1))
     };
     await local(link,await link.pc.createOffer())
   }catch{close(link)}
 }
 async function respond(link,key,s){
   const pc=link.pc;
   try{
     pc.ondatachannel=e=>{
       if(link.closed||link.dc||e.channel.label!=='rift38'){e.channel.close();return}
       const dc=link.dc=e.channel;
       dc.onmessage=ev=>{
         if(link.closed||typeof ev.data!=='string'||ev.data.length>3072)return;
         try{
           const i=ev.data.indexOf('\n'),id=ev.data.slice(0,i);
           if(!/^\d{1,14}$/.test(id))return;
           const body=ev.data.slice(i+1),d=JSON.parse(body);
           if(d.key!==key||d.action!=='sync')return;
           const reply=window.receiveLan(body,dc.bufferedAmount>24576);
           if(reply.length<60000)dc.send(id+'\n'+reply)
         }catch{}
       }
     };
     await pc.setRemoteDescription({type:'offer',sdp:s});
     await local(link,await pc.createAnswer())
   }catch{close(link)}
 }
 function signal(key,s,wan=false){
   if(!valid(s)||typeof RTCPeerConnection!=='function')return;
   let link=hosts.get(key);
   if(!link||link.offer!==s&&link.closed){
     try{link=create(wan);link.offer=s;hosts.set(key,link);respond(link,key,s)}catch{return}
   }
   return link.closed?undefined:link.sdp
 }
 function accept(s){
   const link=guest;
   if(link&&!link.closed&&!link.accepted&&valid(s)){
     link.accepted=true;
     link.pc.setRemoteDescription({type:'answer',sdp:s}).catch(()=>close(link))
   }
 }
 function active(){
   if(!ready(guest))return false;
   if(guest.sent&&performance.now()-Math.max(guest.last||0,guest.sent)>(guest.wan?525:365)){
     close(guest);return false
   }
   return true
 }
 function send(id,body){
   if(!active())return false;
   try{
     if(guest.dc.bufferedAmount>8192)throw Error();
     guest.dc.send(id+'\n'+body);
     if(!guest.sent)guest.sent=performance.now();
     return true
   }catch{close(guest);return false}
 }
 return {clear,start,signal,accept,active,send,
   offer:()=>guest&&!guest.closed&&!guest.accepted?guest.sdp:undefined,
   forget:key=>{close(hosts.get(key));hosts.delete(key)}}
})();
