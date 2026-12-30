/* One shared kit: maximum demand per color, never the sum of all models. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./brick-colors.js'));else root.InventoryCore=factory(root.BrickColors);})(typeof globalThis!=='undefined'?globalThis:this,function(Colors){
'use strict';
function readInventory(inventory){
 if(inventory?.version!==1||!Array.isArray(inventory.counts))throw Error('Invalid inventory');
 const owned=new Map(),unmatched=[];let countedTotal=0;
 for(const item of inventory.counts){
  if(!Number.isSafeInteger(item.count)||item.count<0)throw Error('Invalid counted quantity');
  if(item.sku){
   if(!Object.hasOwn(Colors.products,item.sku)||owned.has(item.sku))throw Error('Unknown or duplicate product');
   owned.set(item.sku,item);
  }else if(typeof item.label==='string'&&item.label.trim())unmatched.push({...item});
  else throw Error('Unlabelled inventory');
  countedTotal+=item.count;
 }
 return {owned,unmatched,countedTotal};
}
function compareCounts(counts,inventory){
 const {owned}=readInventory(inventory);
 const rows=Object.entries(counts).filter(([,n])=>n!==0).map(([code,required])=>{
  const product=Colors.product(code);if(!product||!Number.isSafeInteger(required)||required<0)throw Error('Invalid color requirement');
  const entry=owned.get(product.sku),count=entry?entry.count:null;
  const identification=entry?.identification||'unconfirmed',estimated=entry?.countEstimated===true;
  const verified=count!==null&&identification==='confirmed'&&!estimated;
  const missing=count===null?null:Math.max(0,required-count);
  return {code,product,required,count,identification,estimated,verified,missing,status:count===null?'unknown':!verified?'provisional':missing?'missing':'enough'};
 });
 const status=rows.some(r=>r.status==='missing')?'missing':rows.some(r=>r.status==='unknown'||r.status==='provisional')?'unknown':'enough';
 return {rows,status};
}
function compute(models,inventory){
 if(!Array.isArray(models)||!models.length)throw Error('Missing catalogue');
 const {owned,unmatched,countedTotal}=readInventory(inventory);
 const demand=Object.fromEntries(Object.keys(Colors.mapping).map(c=>[c,0]));
 for(const model of models){
  const builds=model.kind==='spatial'?[model.scene.pieces.map(p=>p.c)]:[model.p,...Object.values(model.variants||{}).map(v=>v.p)].map(p=>p.join('').split('').filter(c=>c!=='.'));
  for(const build of builds){
   const counts={};for(const c of build){if(!Object.hasOwn(demand,c))throw Error('Unknown catalogue color');counts[c]=(counts[c]||0)+1}
   for(const [c,n]of Object.entries(counts))demand[c]=Math.max(demand[c],n);
  }
 }
 const usedSKUs=new Set();
 const rows=Object.entries(demand).filter(([,n])=>n>0).map(([code,required])=>{
  const product=Colors.product(code);usedSKUs.add(product.sku);const entry=owned.get(product.sku),count=entry?entry.count:null;
  return {code,product,required,count,identification:entry?.identification||'unconfirmed',missing:count===null?null:Math.max(0,required-count),surplus:count===null?null:Math.max(0,count-required)};
 });
 const extras=[...owned.values()].filter(item=>!usedSKUs.has(item.sku)).map(item=>({...item,product:Colors.products[item.sku]}));
 return {rows,extras,unmatched,countedTotal,requiredTotal:rows.reduce((n,r)=>n+r.required,0),countedTotalEstimated:inventory.counts.some(item=>item.countEstimated===true),modelCount:models.length,countedAt:inventory.countedAt};
}
return Object.freeze({compute,compareCounts});
});
