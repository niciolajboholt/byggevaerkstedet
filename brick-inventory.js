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
// A single read-only stock lookup is shared across figure openings. A failed
// request is never treated as zero stock; switching difficulty invalidates old results.
let stockPromise=null;
const availabilityGenerations=new WeakMap();
function getStock(){
 if(!stockPromise)stockPromise=Promise.resolve().then(async()=>{
  const response=await (options.fetch||root.fetch)('data/inventory.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Inventory unavailable');
  const data=await response.json();root.InventoryCore.compareCounts({},data);return data;
 }).catch(error=>{stockPromise=null;throw error});
 return stockPromise;
}
function clearAvailability(summary,container){
 availabilityGenerations.set(summary,(availabilityGenerations.get(summary)||0)+1);
 summary.hidden=true;summary.replaceChildren();delete summary.dataset.state;
 if(container)container.querySelectorAll('.figure-stock').forEach(el=>el.remove());
}
function renderAvailability(counts,container,summary){
 const generation=(availabilityGenerations.get(summary)||0)+1;availabilityGenerations.set(summary,generation);
 summary.hidden=false;summary.dataset.state='loading';summary.textContent='Tjekker dine optalte brikker…';
 const slots=new Map([...container.querySelectorAll('[data-stock-color]')].map(el=>[el.dataset.stockColor,el]));
 for(const el of slots.values())el.querySelector('.figure-stock')?.remove();
 getStock().then(data=>{
  if(availabilityGenerations.get(summary)!==generation)return;
  const report=root.InventoryCore.compareCounts(counts,data);summary.dataset.state=report.status;
  const headings={enough:'✓ Du har nok brikker',missing:'Du mangler brikker',unknown:'Kan ikke bekræftes endnu'};
  const details={enough:'Alle nødvendige farver er optalt og dækker figuren.',missing:'Mindst én optalt farve mangler brikker.',unknown:'En eller flere farver har et ukendt eller foreløbigt antal.'};
  summary.innerHTML=`<strong>${headings[report.status]}</strong><span>${details[report.status]} Ét motiv ad gangen.</span>`;
  for(const row of report.rows){
   const label=slots.get(row.code)?.querySelector('.brick-material-label');if(!label)continue;
   const el=document.createElement('span');el.className='figure-stock';el.dataset.state=row.status;
   if(row.count===null)el.textContent='Antal ikke verificeret';
   else if(!row.verified){
    const caveat=row.identification!=='confirmed'?'Farve vurderet':'Foreløbig optælling';
    el.textContent=`${row.estimated?'ca. ':''}${number(row.count)} optalt · ${caveat}${row.missing?` · muligvis ${number(row.missing)} for få`:''}`;
   }else el.textContent=`${number(row.count)} optalt · ${row.missing?`Mangler ${number(row.missing)}`:'✓ Nok'}`;
   label.append(el);
  }
 }).catch(()=>{
  if(availabilityGenerations.get(summary)!==generation)return;
  summary.dataset.state='unknown';summary.textContent='Brikkebeholdningen kunne ikke hentes. Antal ikke verificeret.';
  for(const slot of slots.values()){
   const label=slot.querySelector('.brick-material-label');if(label){const el=document.createElement('span');el.className='figure-stock';el.dataset.state='unknown';el.textContent='Antal ikke verificeret';label.append(el)}
  }
  const retry=document.createElement('button');retry.type='button';retry.className='text-button';retry.textContent='Prøv igen';retry.onclick=()=>renderAvailability(counts,container,summary);summary.append(retry);
 });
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
root.BrickInventory=Object.freeze({init,renderAvailability,clearAvailability});
})(globalThis);
