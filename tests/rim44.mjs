import {controller} from './sticks41.mjs';
import assert from 'node:assert/strict';
for(const mode of ['balanced','precision','fast']){
 for(let deg=0;deg<360;deg++){
  const c=controller(mode),a=deg*Math.PI/180;
  for(const r of [.3,.48,.7,.999,1,1.2,.999,.6,0]){
   c.aim(a,r);assert.equal(c.tick().fire,r>=1)
  }
  c.aim(a,1);c.stick(true,0,0,true);assert(!c.tick().fire)
 }
}
console.log('PASS rim only, retraction and release across 360 degrees')
