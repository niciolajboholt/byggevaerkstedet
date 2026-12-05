const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const Core=require('../inventory-core.js');
const Catalogue=require('../catalogue.js');
const raw=require('../data/motiver.json'),names=require('../data/navne.json'),stock=require('../data/inventory.json');
const models=Catalogue.validate(raw,names).models;
test('one reusable kit covers all 320 motifs and variants with the original 2066 minimum',()=>{
 const before=JSON.stringify([models,stock]),r=Core.compute(models,stock);
 assert.equal(r.modelCount,320);assert.equal(r.requiredTotal,2066);assert.equal(r.countedTotal,1743);
 assert.deepEqual(Object.fromEntries(r.rows.map(x=>[x.code,x.required])),{r:36,A:85,R:135,O:125,Y:140,G:138,g:121,B:166,b:114,P:121,p:139,W:136,K:140,N:136,T:160,S:174});
 assert.equal(r.rows.find(x=>x.code==='B').surplus,2);assert.equal(r.rows.find(x=>x.code==='W').surplus,255);
 assert.equal(JSON.stringify([models,stock]),before);
});
test('requirements take the maximum across base, difficulty and 3D, never their sum',()=>{
 const r=Core.compute([{p:['BB'],variants:{hard:{p:['BBBBBBB']}}},{p:['BBBB']},{kind:'spatial',scene:{pieces:Array.from({length:9},()=>({c:'N'}))}}],{version:1,counts:[{sku:'3874',count:0}]});
 assert.equal(r.requiredTotal,16);assert.equal(r.rows.find(x=>x.code==='B').required,7);
 assert.equal(r.rows.find(x=>x.code==='B').count,0);assert.equal(r.rows.find(x=>x.code==='B').missing,7);
 assert.equal(r.rows.find(x=>x.code==='N').count,null);assert.equal(r.rows.find(x=>x.code==='N').missing,null);
});
test('neon and unidentified light-blue stock never satisfy another SKU demand',()=>{
 const r=Core.compute(models,stock);assert.equal(r.rows.find(x=>x.code==='b').count,19);assert.equal(r.rows.find(x=>x.code==='b').missing,95);
 assert.deepEqual(r.extras.map(x=>[x.sku,x.count]),[['3889',118],['3897',20],['3934',6],['3888',73],['3885',91],['3891',61],['3884',99]]);assert.equal(r.unmatched.length,0);
 const unknown=Core.compute(models,{version:1,counts:[{label:'Uafklaret lyseblå',count:19}]});assert.equal(unknown.rows.find(x=>x.code==='b').count,null);assert.equal(unknown.unmatched[0].count,19);
 assert.equal(r.rows.find(x=>x.code==='B').count,168);
 assert.equal(r.rows.find(x=>x.code==='G').count,131);assert.equal(r.rows.find(x=>x.code==='G').missing,7);assert.equal(r.rows.find(x=>x.code==='g').count,null);
 assert.equal(r.rows.find(x=>x.code==='Y').count,131);assert.equal(r.rows.find(x=>x.code==='Y').missing,9);
 assert.equal(r.rows.find(x=>x.code==='S').count,144);assert.equal(r.rows.find(x=>x.code==='S').missing,30);
 assert.equal(r.rows.find(x=>x.code==='W').count,391);
 assert.equal(r.countedTotalEstimated,true);assert.equal(r.extras.find(x=>x.sku==='3888').countEstimated,true);
 for(const counts of [[{sku:'3874',count:-1}],[{sku:'bad',count:2}],[{sku:'3874',count:1},{sku:'3874',count:2}]])assert.throws(()=>Core.compute(models,{version:1,counts}));
});
const html=fs.readFileSync(require.resolve('../index.html'),'utf8').replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+fs.readFileSync(new URL('../'+src,`file://${__filename}`),'utf8')+'</script>');
function app(){
 let fail=false;const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
 const dom=new JSDOM(html,{url:'https://example.test/#m-tema62-tiny-sailboat',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.fetch=async url=>{
   if(String(url).includes('inventory')&&fail)return{ok:false};
   return {ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../'+url,`file://${__filename}`),'utf8'))};
  };
  w.scrollTo=()=>{};w.requestAnimationFrame=fn=>w.setTimeout(fn,0);
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
  w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:30}):()=>{},set:()=>true});
 }});
 const w=dom.window,d=w.document;return{w,d,errors,fail:v=>fail=v,click:id=>d.getElementById(id).click(),settle:async()=>{for(let i=0;i<5;i++)await new Promise(r=>w.setTimeout(r,0))},close:()=>w.close()};
}
test('inventory dialog shows exact totals, unknown colors, product references and blue exceptions without changing the build',async()=>{
 const a=app();await a.settle();a.click('aloneStart');a.click('next');
 const before={hash:a.w.location.hash,storage:JSON.stringify(a.w.localStorage),step:a.d.getElementById('rowTitle').textContent};
 a.d.getElementById('inventoryOpen').focus();a.click('inventoryOpen');await a.settle();
 assert.equal(a.d.getElementById('inventoryDialog').open,true);assert.equal(a.d.getElementById('inventoryContent').hidden,false);
 assert.match(a.d.getElementById('inventorySummary').textContent,/2\.066/);assert.match(a.d.getElementById('inventorySummary').textContent,/ca\. 1\.743/);
 assert.equal(a.d.querySelectorAll('#inventoryRows tr').length,16);
 const blue=[...a.d.querySelectorAll('#inventoryRows tr')].find(row=>row.textContent.includes('Varenr. 3874'));
 assert.match(blue.textContent,/166168Farve vurderet2 i overskud/);
 const light=[...a.d.querySelectorAll('#inventoryRows tr')].find(row=>row.textContent.includes('Varenr. 4358'));
 assert.match(light.textContent,/11419Mangler 95/);
 assert.match(a.d.getElementById('inventoryExtras').textContent,/NeonblåVarenr\. 3889/);assert.doesNotMatch(a.d.getElementById('inventoryExtras').textContent,/19 stk\./);
 assert.match(a.d.getElementById('inventoryExtras').textContent,/NeongrønVarenr\. 3888ca\. 73 stk\.Foreløbig/);
 a.click('inventoryClose');assert.equal(a.d.getElementById('inventoryDialog').open,false);assert.equal(a.d.activeElement.id,'inventoryOpen');
 assert.deepEqual({hash:a.w.location.hash,storage:JSON.stringify(a.w.localStorage),step:a.d.getElementById('rowTitle').textContent},before);
 assert.deepEqual(a.errors,[]);a.close();
});
test('inventory fetch failure can retry without hiding the usable catalogue',async()=>{
 const a=app();await a.settle();a.fail(true);a.click('inventoryOpen');await a.settle();
 assert.equal(a.d.getElementById('inventoryMessage').getAttribute('role'),'alert');assert.equal(a.d.getElementById('inventoryRetry').hidden,false);
 assert.equal(a.d.getElementById('catalogueStatus').classList.contains('hide'),true);
 a.fail(false);a.click('inventoryRetry');await a.settle();assert.equal(a.d.getElementById('inventoryContent').hidden,false);assert.equal(a.d.getElementById('inventoryRetry').hidden,true);
 assert.deepEqual(a.errors,[]);a.close();
});
