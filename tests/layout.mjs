// Run against the locally built fixture. No live HTTP or WebSocket traffic.
import { chromium } from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
if(!process.argv[2])throw Error('Pass the path to the web directory from the patcher');
const browser=await chromium.launch();
try{
  mkdirSync('ui-results',{recursive:true});
  for(const [width,height] of [[320,568],[568,320],[640,360],[812,375],[960,540],[1280,720]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.addInitScript(()=>{window.WebSocket=class{constructor(){throw Error('No network in UI tests')}}});
    await page.goto(pathToFileURL(resolve(process.argv[2],'index.html')).href);
    await page.waitForFunction(()=>window.RiftRate!==undefined,null,{timeout:5000});
    await page.evaluate(()=>{const btn=document.querySelector('.riftRate36');if(!btn)throw Error('Missing settings entry');btn.click()});
    await page.locator('#rift-panel36').waitFor({state:'visible'});
    const controls=page.locator('#rift-panel36').locator('button:visible,input:visible,select:visible');
    const bounds=await controls.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert(bounds.length>=6);
    for(const [i,a] of bounds.entries()){
      assert(a.left>=0&&a.right<=innerLimit(width)&&a.width>=32&&a.height>=40,'Control clipped or too small');
      for(const b of bounds.slice(0,i)){
        assert(a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top,'Controls overlap');
      }
    }
    assert(await page.locator('#rift-panel36').evaluate(d=>d.scrollWidth<=d.clientWidth+1),'Horizontal overflow');
    await page.screenshot({path:'ui-results/'+width+'x'+height+'.png'});
    await page.locator('#rift-panel36').getByText('Done',{exact:true}).click();
    await page.locator('#rift-panel36').waitFor({state:'detached'});
    if(errors.length)throw Error(errors.join('\n'));
    await page.close()
  }
}finally{await browser.close()}
function innerLimit(w){return w+1}
