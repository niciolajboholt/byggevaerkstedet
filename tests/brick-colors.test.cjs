const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const colors=require('../brick-colors.js');
test('every brick in the catalogue and its difficulty variants has an unambiguous product',()=>{
 const data=JSON.parse(fs.readFileSync(require.resolve('../data/motiver.json'),'utf8'));
 const codes=new Set();for(const m of data.models){if(m.kind==='spatial')m.scene.pieces.forEach(p=>codes.add(p.c));else for(const p of [m.p,...Object.values(m.variants||{}).map(v=>v.p)])for(const c of p.join(''))if(c!=='.')codes.add(c)}
 for(const c of codes){const p=colors.product(c);assert.ok(p,c);assert.match(p.sku,/^\d{4}$/);assert.equal(p.packPieces,150);assert.deepEqual(p.sizeMM,[20,12]);assert.equal(new URL(p.url).hostname,'plus-plus.dk');assert.equal(colors.palette[c][0],p.name)}
});
test('blue products stay distinct and ambiguous legacy labels have explicit choices',()=>{
 assert.equal(colors.product('B').sku,'3874');assert.equal(colors.product('b').sku,'4358');
 assert.equal(colors.products['3889'].name,'Neonblå');assert.equal(colors.products['3882'].name,'Pastelblå');
 assert.deepEqual(['A','T','p'].map(c=>[colors.product(c).name,colors.product(c).sku]),[['Guld','3892'],['Fersken','3890'],['Pastellyserød','3880']]);
 assert.equal(colors.product('unknown'),null);assert.throws(()=>colors.material('unknown',1));
});
