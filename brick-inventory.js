/* Read-only inventory overview; opening it never changes a build or its progress. */
(function(root){
'use strict';
const $=id=>document.getElementById(id),esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=n=>n.toLocaleString('da-DK');
let options={},request=0,opener=null;
function productHTML(p,code){
 const swatch=code?root.BrickColors.mapping[code].hex:(p.hex||'#4265bc');
 return `<span class="inventory-color"><span class="sw" style="background:${swatch}" aria-hidden="true"></span><span>${esc(p.name)}<a class="brick-product" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(p.name)} – varenr. ${esc(p.sku)}, pose med 150 stk. (åbner i ny fane)">Varenr. ${esc(p.sku)}</a></span></span>`;
}
function render(report){
 $('inventorySummary').innerHTML=`<div><strong>${number(report.requiredTotal)}</strong><span>brikker i minimumssættet</span></div><div><strong>${report.countedTotalEstimated?'ca. ':''}${number(report.countedTotal)}</strong><span>brikker optalt indtil nu</span></div>`;
 $('inventoryScope').textContent=`Dækker alle ${number(report.modelCount)} indbyggede motiver, inklusive alle sværhedsgrader og 3D-figurer. Byg ét motiv ad gangen, og genbrug brikkerne til det næste.`;
 $('inventoryRows').innerHTML=report.rows.map(r=>{
  const status=r.count===null?'Afventer optælling':r.missing?`Mangler ${number(r.missing)}`:r.surplus?`${number(r.surplus)} i overskud`:'Præcis nok';
  return `<tr><th scope="row">${productHTML(r.product,r.code)}</th><td>${number(r.required)}</td><td>${r.count===null?'<span class="inventory-unknown">Ikke optalt</span>':number(r.count)}${r.count!==null&&r.identification!=='confirmed'?'<small class="inventory-identity">Farve vurderet</small>':''}</td><td><span class="inventory-status ${r.count===null?'unknown':r.missing?'missing':'enough'}">${status}</span></td></tr>`;
 }).join('');
 $('inventoryExtras').innerHTML=report.extras.map(item=>`<li>${productHTML(item.product)}<strong>${item.countEstimated?'ca. ':''}${number(item.count)} stk.</strong>${item.countEstimated?'<span class="inventory-identity">Foreløbig fotooptælling – brikker ligger tæt</span>':''}${item.identification!=='confirmed'?'<span class="inventory-identity">Sandsynlig farve</span>':''}<p>Indgår ikke som særskilt farve i de nuværende vejledninger.</p></li>`).join('')+report.unmatched.map(item=>`<li><span>${esc(item.label)}</span><strong>${item.countEstimated?'ca. ':''}${number(item.count)} stk.</strong>${item.countEstimated?'<span class="inventory-identity">Foreløbig fotooptælling – brikker ligger tæt</span>':''}<p>Ikke trukket fra behovet for Himmelblå. Pastelblå og Himmelblå er forskellige farver.</p></li>`).join('');
 $('inventoryExtraSection').hidden=report.extras.length+report.unmatched.length===0;
 $('inventoryCountedAt').textContent=report.countedAt?`Optælling: ${report.countedAt.split('-').reverse().join('.')}. Tallene kommer fra fotooptællinger og dine rettelser.`:'Tallene kommer fra fotooptællinger og dine rettelser.';
 $('inventoryContent').hidden=false;
 $('inventoryMessage').textContent='';
}
async function load(){
 const generation=++request;
 $('inventoryContent').hidden=true;$('inventoryRetry').hidden=true;$('inventoryMessage').setAttribute('role','status');$('inventoryMessage').textContent='Henter brikkeoverblikket…';
 try{
  const response=await (options.fetch||root.fetch)('data/inventory.json',{cache:'no-cache'});if(!response.ok)throw Error('Inventory unavailable');
  const data=await response.json();if(generation!==request)return;
  render(root.InventoryCore.compute(options.getModels(),data));
 }catch{
  if(generation!==request)return;
  $('inventoryMessage').setAttribute('role','alert');$('inventoryMessage').textContent='Brikkeoverblikket kunne ikke hentes. Dine byggerier er bevaret.';$('inventoryRetry').hidden=false;
 }
}
function open(){opener=document.activeElement;$('inventoryDialog').showModal();load()}
function init(next){
 options=next;
 $('inventoryOpen').onclick=open;
 $('inventoryClose').onclick=()=>$('inventoryDialog').close();
 $('inventoryRetry').onclick=load;
 $('inventoryDialog').addEventListener('close',()=>{++request;opener?.focus()});
 $('inventoryProductNote').textContent=root.BrickColors.note;
}
root.BrickInventory=Object.freeze({init});
})(globalThis);
